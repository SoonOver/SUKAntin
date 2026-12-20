// Supabase Edge Function: webhook notifikasi Midtrans.
// Alur: verifikasi signature SHA-512 -> cocokkan gross_amount dengan baris
// payments -> perbarui payments + orders.payment_status -> catat order_events.
// order_id Midtrans adalah payments.id untuk transaksi baru; transaksi lama
// (order_id = orders.id) ditangani lewat fallback dan dicatat di order_events.
// Idempoten: notifikasi berulang tidak menggandakan efek, dan status yang sudah
// PAID/REFUNDED tidak pernah diturunkan oleh notifikasi lama.
// Kembalikan non-200 hanya untuk kegagalan yang memang perlu di-retry Midtrans.

const PAID_STATUSES = new Set(['capture', 'settlement']);
const FAILED_STATUSES = new Set(['deny', 'cancel', 'expire', 'failure']);
const REFUND_STATUSES = new Set(['refund', 'partial_refund', 'chargeback', 'partial_chargeback']);

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

const request = (url: string, init: RequestInit = {}, timeoutMs = 15000) =>
  fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });

const asObject = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;

const sha512Hex = async (value: string) => {
  const digest = await crypto.subtle.digest('SHA-512', new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
};

const safeEqual = (a: string, b: string) => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};

type PaymentRow = { id: string; order_id: string; status: string; gross_amount: number };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const handle = async (req: Request): Promise<Response> => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const serverKey = Deno.env.get('MIDTRANS_SERVER_KEY') ?? '';
  if (!serverKey) return json({ error: 'Midtrans belum dikonfigurasi' }, 503);

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return json({ error: 'Body tidak valid' }, 400);
  }
  const body = asObject(rawBody);
  if (!body) return json({ error: 'Body tidak valid' }, 400);

  const midtransOrderId = String(body.order_id ?? '');
  const statusCode = String(body.status_code ?? '');
  const grossAmountRaw = String(body.gross_amount ?? '');
  const signature = String(body.signature_key ?? '');
  if (!midtransOrderId || !statusCode || !grossAmountRaw || !signature) {
    return json({ error: 'Notifikasi tidak lengkap' }, 400);
  }

  // Verifikasi tanda tangan sebelum menyentuh database.
  const expected = await sha512Hex(`${midtransOrderId}${statusCode}${grossAmountRaw}${serverKey}`);
  if (!safeEqual(expected, signature)) {
    return json({ error: 'Tanda tangan tidak cocok' }, 401);
  }

  const supabaseUrl = (Deno.env.get('SUPABASE_URL') ?? '').replace(/\/+$/, '');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!supabaseUrl || !serviceKey) {
    return json({ error: 'Konfigurasi server tidak lengkap' }, 500);
  }

  const headers = {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    'Content-Type': 'application/json',
  };

  // 1. Transaksi baru memakai payments.id sebagai order_id Midtrans; transaksi
  //    lama memakai orders.id, jadi fallback hanya dilakukan bila lookup id
  //    tidak menemukan baris.
  let payment: PaymentRow | undefined;
  let usedLegacyOrderId = false;

  if (UUID_PATTERN.test(midtransOrderId)) {
    const byIdResponse = await request(
      `${supabaseUrl}/rest/v1/payments?id=eq.${encodeURIComponent(midtransOrderId)}&select=id,order_id,status,gross_amount&limit=1`,
      { headers: { ...headers, Accept: 'application/json' } },
    );
    if (!byIdResponse.ok) return json({ error: 'Gagal membaca pembayaran' }, 502);
    const byIdRows = await byIdResponse.json().catch(() => []);
    payment = Array.isArray(byIdRows) ? byIdRows[0] : undefined;
  }

  if (!payment) {
    const legacyResponse = await request(
      `${supabaseUrl}/rest/v1/payments?order_id=eq.${encodeURIComponent(midtransOrderId)}&select=id,order_id,status,gross_amount&order=created_at.desc,id.desc&limit=1`,
      { headers: { ...headers, Accept: 'application/json' } },
    );
    if (!legacyResponse.ok) return json({ error: 'Gagal membaca pembayaran' }, 502);
    const legacyRows = await legacyResponse.json().catch(() => []);
    payment = Array.isArray(legacyRows) ? legacyRows[0] : undefined;
    usedLegacyOrderId = payment !== undefined;
  }

  if (!payment) {
    // Tidak ada yang bisa di-retry: Midtrans tidak perlu mengulang notifikasi.
    return json({ ok: true, ignored: true, reason: 'pembayaran tidak ditemukan', order_id: midtransOrderId });
  }

  // order_id aplikasi (dipakai orders dan order_events) selalu dari baris payment.
  const orderId = String(payment.order_id || midtransOrderId);

  // Status pesanan dibaca sekali: dipakai untuk guard pembatalan dan event.
  const orderResponse = await request(
    `${supabaseUrl}/rest/v1/orders?id=eq.${encodeURIComponent(orderId)}&select=id,status,payment_status&limit=1`,
    { headers: { ...headers, Accept: 'application/json' } },
  );
  if (!orderResponse.ok) return json({ error: 'Gagal memuat pesanan' }, 502);
  const orderRows = await orderResponse.json().catch(() => []);
  const order: { id: string; status: string; payment_status: string | null } | undefined =
    Array.isArray(orderRows) ? orderRows[0] : undefined;
  const orderCancelled = order?.status === 'DIBATALKAN';

  // 2. Nominal webhook harus sama dengan nominal yang disimpan saat membuat transaksi.
  const grossAmount = Number.parseFloat(grossAmountRaw);
  if (!Number.isFinite(grossAmount) || Math.abs(grossAmount - Number(payment.gross_amount)) > 0.005) {
    return json({ error: 'gross_amount tidak cocok dengan data pembayaran' }, 400);
  }

  const transactionStatus = String(body.transaction_status ?? '').toLowerCase();
  const fraudStatus = String(body.fraud_status ?? '').toLowerCase();
  const isPaid =
    PAID_STATUSES.has(transactionStatus) &&
    (transactionStatus !== 'capture' || fraudStatus === 'accept');
  const isRefund = REFUND_STATUSES.has(transactionStatus);
  const isPartialRefund = transactionStatus === 'partial_refund'
    || transactionStatus === 'partial_chargeback';
  const isFailed = FAILED_STATUSES.has(transactionStatus);
  const paymentStatus = isPaid
    ? 'PAID'
    : isRefund
      ? (isPartialRefund ? 'PARTIAL_REFUND' : 'REFUNDED')
      : isFailed
        ? 'FAILED'
        : 'PENDING';
  const orderPaymentStatus = isPaid
    ? 'LUNAS'
    : isRefund && !isPartialRefund
      ? 'DIKEMBALIKAN'
      : isFailed
        ? 'BELUM_LUNAS'
        : null;

  // 3. Jangan turunkan status karena notifikasi lama/berulang. Urutan:
  //    PENDING < FAILED < PAID < PARTIAL_REFUND < REFUNDED.
  const statusRank = (status: string) =>
    status === 'REFUNDED' ? 4
      : status === 'PARTIAL_REFUND' ? 3
        : status === 'PAID' ? 2
          : status === 'FAILED' ? 1
            : 0;
  const currentStatus = String(payment.status ?? '');
  if (statusRank(currentStatus) > statusRank(paymentStatus)) {
    return json({
      ok: true,
      ignored: true,
      order_id: orderId,
      midtrans_order_id: midtransOrderId,
      payment_status: currentStatus,
    });
  }
  // Baris yang sudah SUPERSEDED/PAID tidak boleh "hidup lagi" sebagai PENDING.
  if (paymentStatus === 'PENDING' && currentStatus !== 'PENDING') {
    return json({ ok: true, ignored: true, order_id: orderId, payment_status: currentStatus });
  }

  // 4. Perbarui payments dengan compare-and-set pada status yang tadi dibaca,
  //    supaya dua notifikasi bersamaan tidak saling menimpa.
  const paymentType = typeof body.payment_type === 'string' ? body.payment_type : null;
  const paymentUpdate = await request(
    `${supabaseUrl}/rest/v1/payments?id=eq.${encodeURIComponent(payment.id)}&status=eq.${encodeURIComponent(currentStatus)}`,
    {
      method: 'PATCH',
      headers: { ...headers, Prefer: 'return=representation' },
      body: JSON.stringify({
        status: paymentStatus,
        ...(paymentType ? { payment_type: paymentType } : {}),
        updated_at: new Date().toISOString(),
      }),
    },
  );
  if (!paymentUpdate.ok) return json({ error: 'Gagal memperbarui pembayaran' }, 502);
  const updatedRows = await paymentUpdate.json().catch(() => []);
  if (!Array.isArray(updatedRows) || updatedRows.length === 0) {
    // Notifikasi lain sudah memperbarui baris ini lebih dulu.
    return json({ ok: true, ignored: true, order_id: orderId, payment_status: currentStatus });
  }

  // 5. Perbarui orders.payment_status secara eksplisit. Jangan menurunkan
  //    pesanan yang sudah LUNAS/DIKEMBALIKAN karena notifikasi gagal terlambat.
  if (orderPaymentStatus) {
    const filter =
      orderPaymentStatus === 'LUNAS'
        ? ''
        : orderPaymentStatus === 'BELUM_LUNAS'
          ? '&payment_status=not.in.(LUNAS,DIKEMBALIKAN)'
          : '';
    const orderUpdate = await request(
      `${supabaseUrl}/rest/v1/orders?id=eq.${encodeURIComponent(orderId)}${filter}`,
      {
        method: 'PATCH',
        headers: { ...headers, Prefer: 'return=minimal' },
        body: JSON.stringify({ payment_status: orderPaymentStatus }),
      },
    );
    if (!orderUpdate.ok) return json({ error: 'Gagal memperbarui status pesanan' }, 502);
  }

  // 6. Catat order_events sekali per status pembayaran. Pengecekan dilakukan
  //    ulang tiap retry; unique index (order_id, status) WHERE action='pembayaran'
  //    menutup race dua notifikasi identik yang datang bersamaan.
  //    Pembayaran yang settle setelah pesanan dibatalkan ditandai PERLU_REFUND.
  const eventStatus = isPaid && orderCancelled ? 'PERLU_REFUND' : paymentStatus;

  if (order) {
    const eventQuery = `${supabaseUrl}/rest/v1/order_events?order_id=eq.${encodeURIComponent(orderId)}&action=eq.pembayaran&status=eq.${encodeURIComponent(eventStatus)}&select=id&limit=1`;
    const eventCheck = await request(eventQuery, { headers: { ...headers, Accept: 'application/json' } });
    if (!eventCheck.ok) return json({ error: 'Gagal memeriksa riwayat pembayaran' }, 502);
    const eventRows = await eventCheck.json().catch(() => []);

    if (!Array.isArray(eventRows) || eventRows.length === 0) {
      const eventInsert = await request(`${supabaseUrl}/rest/v1/order_events`, {
        method: 'POST',
        headers: { ...headers, Prefer: 'return=minimal' },
        body: JSON.stringify({
          order_id: orderId,
          actor_role: 'system',
          action: 'pembayaran',
          status: eventStatus,
          note: `Midtrans ${transactionStatus}${fraudStatus ? ` (fraud: ${fraudStatus})` : ''}${
            isPaid && orderCancelled ? ' - pesanan sudah dibatalkan, perlu refund manual' : ''
          }${usedLegacyOrderId ? ` [fallback order_id lama: ${midtransOrderId}]` : ''}`,
        }),
      });
      // 409 = unique index menolak duplikat: event sudah tercatat, bukan error.
      if (!eventInsert.ok && eventInsert.status !== 409) {
        return json({ error: 'Gagal mencatat riwayat pembayaran' }, 502);
      }
    }
  }

  return json({ ok: true, order_id: orderId, payment_status: paymentStatus });
};

Deno.serve(async (req) => {
  try {
    return await handle(req);
  } catch (error) {
    // Kegagalan tak terduga (timeout/jaringan): non-200 agar Midtrans retry.
    console.error('midtrans-webhook:', error instanceof Error ? error.message : String(error));
    return json({ error: 'Terjadi kesalahan server' }, 500);
  }
});
