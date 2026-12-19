// Supabase Edge Function: buat transaksi Midtrans Snap (QRIS / Virtual Account).
// Mengembalikan { configured: false } bila kunci Midtrans belum diisi, agar aplikasi
// otomatis memakai mode simulasi.

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

const PAYMENTS_BY_METHOD: Record<string, string[]> = {
  QRIS: ['other_qris'],
  TRANSFER_VA: ['bca_va', 'bni_va', 'bri_va', 'permata_va', 'echannel', 'other_va'],
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const serverKey = Deno.env.get('MIDTRANS_SERVER_KEY') ?? '';
  if (!serverKey) {
    return json({ configured: false, mode: 'demo' });
  }

  let payload: { order_id?: string; gross_amount?: number; method?: string; customer_name?: string };
  try {
    payload = await req.json();
  } catch {
    return json({ error: 'Body tidak valid' }, 400);
  }

  const orderId = String(payload.order_id ?? '').trim();
  const grossAmount = Number(payload.gross_amount);
  if (!orderId || !Number.isInteger(grossAmount) || grossAmount < 1) {
    return json({ error: 'order_id dan gross_amount wajib valid' }, 400);
  }

  const isProduction = (Deno.env.get('MIDTRANS_IS_PRODUCTION') ?? 'false') === 'true';
  const snapHost = isProduction ? 'https://app.midtrans.com' : 'https://app.sandbox.midtrans.com';
  const enabledPayments = PAYMENTS_BY_METHOD[String(payload.method ?? '')] ?? undefined;

  const snapResponse = await fetch(`${snapHost}/snap/v1/transactions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Basic ${btoa(`${serverKey}:`)}`,
    },
    body: JSON.stringify({
      transaction_details: { order_id: orderId, gross_amount: grossAmount },
      ...(enabledPayments ? { enabled_payments: enabledPayments } : {}),
      customer_details: payload.customer_name ? { first_name: payload.customer_name } : undefined,
    }),
  });

  const snapData = await snapResponse.json().catch(() => ({}));
  if (!snapResponse.ok || !snapData.token) {
    return json({ error: snapData.error_messages ?? snapData.status_message ?? 'Gagal membuat transaksi Midtrans' }, 502);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  await fetch(`${supabaseUrl}/rest/v1/payments`, {
    method: 'POST',
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal',
    },
    body: JSON.stringify({
      order_id: orderId,
      provider: 'midtrans',
      method: payload.method ?? null,
      gross_amount: grossAmount,
      status: 'PENDING',
      snap_token: snapData.token,
      redirect_url: snapData.redirect_url ?? null,
    }),
  });

  return json({
    configured: true,
    token: snapData.token,
    redirect_url: snapData.redirect_url,
  });
});
