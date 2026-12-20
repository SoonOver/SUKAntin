// Supabase Edge Function: buat transaksi Midtrans Snap (QRIS / Virtual Account).
// Klien hanya mengirim order_id + metode; gross_amount selalu dihitung ulang
// dari data pesanan di server. Service role key dan Midtrans Server Key hanya
// ada di Edge Function ini, tidak pernah dikirim ke aplikasi.
// order_id yang dikirim ke Midtrans adalah id baris payments (bukan orders.id),
// sehingga webhook bisa mengikat notifikasi ke percobaan pembayaran yang tepat.

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

// Semua panggilan jaringan diberi batas waktu agar request tidak menggantung.
const request = (url: string, init: RequestInit = {}, timeoutMs = 15000) =>
  fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });

const asObject = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;

const PAYMENTS_BY_METHOD: Record<string, string[]> = {
  QRIS: ['other_qris'],
  TRANSFER_VA: ['bca_va', 'bni_va', 'bri_va', 'permata_va', 'echannel', 'other_va'],
};

type OrderLine = { price?: unknown; qty?: unknown };

type OrderRow = {
  id: string;
  total: number;
  status: string;
  payment_status: string | null;
  payment_method: string | null;
  buyer_id: string | null;
  stall_id: string | null;
  lines: OrderLine[] | null;
};

const handle = async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const supabaseUrl = (Deno.env.get('SUPABASE_URL') ?? '').replace(/\/+$/, '');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!supabaseUrl || !anonKey || !serviceKey) {
    return json({ error: 'Konfigurasi server tidak lengkap' }, 500);
  }

  // 1. Verifikasi JWT pemanggil (sesi anonim Supabase tetap menghasilkan JWT).
  const authHeader = req.headers.get('Authorization') ?? '';
  const jwt = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
  if (!jwt) return json({ error: 'Tidak terautentikasi' }, 401);

  const userResponse = await request(
    `${supabaseUrl}/auth/v1/user`,
    { headers: { apikey: anonKey, Authorization: `Bearer ${jwt}` } },
    10000,
  );
  if (!userResponse.ok) return json({ error: 'Sesi tidak valid' }, 401);
  const user = await userResponse.json().catch(() => null) as { id?: unknown } | null;
  const userId = typeof user?.id === 'string' ? user.id : '';
  if (!userId) return json({ error: 'Sesi tidak valid' }, 401);

  let rawPayload: unknown;
  try {
    rawPayload = await req.json();
  } catch {
    return json({ error: 'Body tidak valid' }, 400);
  }
  const payload = asObject(rawPayload);
  if (!payload) return json({ error: 'Body tidak valid' }, 400);

  const orderId = String(payload.order_id ?? '').trim();
  if (!orderId || orderId.length > 100) return json({ error: 'order_id tidak valid' }, 400);

  const serviceHeaders = {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    'Content-Type': 'application/json',
  };

  // 2. Muat pesanan dengan service role dan pastikan pemanggil pemiliknya.
  const orderResponse = await request(
    `${supabaseUrl}/rest/v1/orders?id=eq.${encodeURIComponent(orderId)}&select=id,total,status,payment_status,payment_method,buyer_id,stall_id,lines`,
    { headers: { ...serviceHeaders, Accept: 'application/json' } },
  );
  if (!orderResponse.ok) return json({ error: 'Gagal memuat pesanan' }, 502);

  const orderRows = await orderResponse.json().catch(() => []);
  const order: OrderRow | undefined = Array.isArray(orderRows) ? orderRows[0] : undefined;
  if (!order) return json({ error: 'Pesanan tidak ditemukan' }, 404);
  if (order.buyer_id !== userId) return json({ error: 'Pesanan ini bukan milikmu' }, 403);
  if (order.status === 'DIBATALKAN') return json({ error: 'Pesanan sudah dibatalkan' }, 409);
  if (order.payment_status === 'LUNAS') return json({ error: 'Pesanan sudah lunas' }, 409);
  if (order.payment_method === 'TUNAI') {
    return json({ error: 'Pesanan tunai tidak memakai pembayaran digital' }, 409);
  }

  // 3. gross_amount dihitung ulang dari baris pesanan di database, bukan dari
  //    klien. Baris lama tanpa harga memakai total yang tersimpan.
  const lines = Array.isArray(order.lines) ? order.lines : [];
  const numericLines = lines.map((line) => ({
    price: Number(line?.price),
    qty: Number(line?.qty),
  }));
  const hasPricedLines = numericLines.length > 0
    && numericLines.every((line) => Number.isFinite(line.price) && Number.isFinite(line.qty));

  if (hasPricedLines && numericLines.some((line) =>
    !Number.isInteger(line.price) || line.price < 0
    || !Number.isInteger(line.qty) || line.qty < 1
  )) {
    return json({ error: 'Rincian pesanan tidak valid' }, 409);
  }

  const linesTotal = hasPricedLines
    ? numericLines.reduce((sum, line) => sum + line.price * line.qty, 0)
    : 0;
  const storedTotal = Number(order.total);

  if (hasPricedLines && linesTotal !== storedTotal) {
    return json({ error: 'Total pesanan tidak konsisten dengan rincian' }, 409);
  }

  const grossAmount = hasPricedLines ? linesTotal : storedTotal;
  if (!Number.isSafeInteger(grossAmount) || grossAmount < 1) {
    return json({ error: 'Total pesanan tidak valid' }, 400);
  }

  const serverKey = Deno.env.get('MIDTRANS_SERVER_KEY') ?? '';
  if (!serverKey) {
    // Mode demo: aplikasi memakai simulasi pembayaran lokal.
    return json({ configured: false, mode: 'demo', gross_amount: grossAmount });
  }

  const method = String(payload.method ?? '').trim().toUpperCase();
  const enabledPayments = PAYMENTS_BY_METHOD[method];
  if (!enabledPayments) {
    return json({ error: 'Metode pembayaran tidak didukung Midtrans' }, 400);
  }

  // 4. Get-or-create atomik satu baris payment PENDING per pesanan lewat RPC
  //    prepare_payment (service role). Index unik parsial + advisory lock
  //    menjamin dua request bersamaan tidak membuat dua transaksi Midtrans.
  const prepareResponse = await request(`${supabaseUrl}/rest/v1/rpc/prepare_payment`, {
    method: 'POST',
    headers: { ...serviceHeaders, Accept: 'application/json' },
    body: JSON.stringify({
      p_order_id: orderId,
      p_method: method,
      p_gross_amount: grossAmount,
    }),
  });
  if (!prepareResponse.ok) {
    const prepareError = await prepareResponse.json().catch(() => null) as { message?: unknown } | null;
    const prepareMessage = typeof prepareError?.message === 'string' ? prepareError.message : '';
    if (prepareMessage.includes('SUDAH_LUNAS')) return json({ error: 'Pembayaran sudah lunas' }, 409);
    if (prepareMessage.includes('PESANAN_DIBATALKAN')) return json({ error: 'Pesanan sudah dibatalkan' }, 409);
    if (prepareMessage.includes('BUKAN_PEMBAYARAN_DIGITAL')) return json({ error: 'Pesanan tunai tidak memakai pembayaran digital' }, 409);
    if (prepareMessage.includes('NOMINAL_TIDAK_COCOK')) return json({ error: 'Total pesanan berubah, muat ulang pesanan' }, 409);
    return json({ error: 'Gagal menyiapkan pembayaran' }, 502);
  }

  const prepared = await prepareResponse.json().catch(() => null) as {
    id?: unknown;
    snap_token?: unknown;
    redirect_url?: unknown;
  } | null;
  const paymentId = typeof prepared?.id === 'string' ? prepared.id : '';
  if (!paymentId) return json({ error: 'Gagal menyiapkan pembayaran' }, 502);

  // Retry: transaksi Snap untuk baris payment ini sudah pernah dibuat, dan
  // Midtrans menolak order_id yang sama, jadi kembalikan tautan lama.
  if (typeof prepared?.snap_token === 'string' && prepared.snap_token) {
    return json({
      configured: true,
      token: prepared.snap_token,
      redirect_url: typeof prepared?.redirect_url === 'string' ? prepared.redirect_url : null,
      gross_amount: grossAmount,
      reused: true,
    });
  }

  // 5. Buat transaksi Snap. custom_field1 menyimpan order_id aplikasi agar
  //    transaksi tetap mudah ditelusuri di dashboard Midtrans.
  const isProduction = (Deno.env.get('MIDTRANS_IS_PRODUCTION') ?? 'false') === 'true';
  const snapHost = (
    Deno.env.get('MIDTRANS_SNAP_URL')
      ?? (isProduction ? 'https://app.midtrans.com' : 'https://app.sandbox.midtrans.com')
  ).replace(/\/+$/, '');
  const customerName = typeof payload.customer_name === 'string'
    ? payload.customer_name.trim().slice(0, 50)
    : '';

  const snapResponse = await request(
    `${snapHost}/snap/v1/transactions`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Basic ${btoa(`${serverKey}:`)}`,
      },
      body: JSON.stringify({
        transaction_details: { order_id: paymentId, gross_amount: grossAmount },
        custom_field1: orderId,
        enabled_payments: enabledPayments,
        customer_details: customerName ? { first_name: customerName } : undefined,
      }),
    },
    20000,
  );

  const snapData = await snapResponse.json().catch(() => ({}));
  if (!snapResponse.ok || !snapData.token) {
    // Tandai baris FAILED supaya percobaan berikutnya memakai payments.id baru;
    // Midtrans menolak order_id yang transaksinya sudah pernah dibuat.
    await request(
      `${supabaseUrl}/rest/v1/payments?id=eq.${encodeURIComponent(paymentId)}&status=eq.PENDING`,
      {
        method: 'PATCH',
        headers: { ...serviceHeaders, Prefer: 'return=minimal' },
        body: JSON.stringify({ status: 'FAILED', updated_at: new Date().toISOString() }),
      },
    ).catch(() => undefined);
    // Jangan teruskan pesan mentah dari Midtrans ke klien.
    return json({ error: 'Gagal membuat transaksi pembayaran' }, 502);
  }

  // 6. Simpan token pada baris payment yang sama. Kalau langkah ini gagal, token
  //    tetap dikembalikan ke klien dan webhook tetap menemukan baris lewat id.
  const saveTokenResponse = await request(
    `${supabaseUrl}/rest/v1/payments?id=eq.${encodeURIComponent(paymentId)}`,
    {
      method: 'PATCH',
      headers: { ...serviceHeaders, Prefer: 'return=minimal' },
      body: JSON.stringify({
        snap_token: snapData.token,
        redirect_url: snapData.redirect_url ?? null,
        updated_at: new Date().toISOString(),
      }),
    },
  );
  if (!saveTokenResponse.ok) {
    // Jangan log isi respons: bisa memuat data pembayaran.
    console.error('Gagal menyimpan snap_token, status:', saveTokenResponse.status);
  }

  return json({
    configured: true,
    token: snapData.token,
    redirect_url: snapData.redirect_url,
    gross_amount: grossAmount,
  });
};

Deno.serve(async (req) => {
  try {
    return await handle(req);
  } catch (error) {
    // Timeout / gangguan jaringan / body rusak: balas JSON, jangan bocorkan detail.
    console.error('midtrans-create:', error instanceof Error ? error.message : String(error));
    return json({ error: 'Terjadi kesalahan server' }, 500);
  }
});
