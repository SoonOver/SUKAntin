// Supabase Edge Function: webhook notifikasi Midtrans.
// Verifikasi tanda tangan SHA512, lalu perbarui payments dan orders.payment_status.

const PAID_STATUSES = new Set(['capture', 'settlement']);
const FAILED_STATUSES = new Set(['deny', 'cancel', 'expire', 'failure']);

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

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

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const serverKey = Deno.env.get('MIDTRANS_SERVER_KEY') ?? '';
  if (!serverKey) return json({ error: 'Midtrans belum dikonfigurasi' }, 503);

  let body: Record<string, string>;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Body tidak valid' }, 400);
  }

  const orderId = String(body.order_id ?? '');
  const statusCode = String(body.status_code ?? '');
  const grossAmount = String(body.gross_amount ?? '');
  const signature = String(body.signature_key ?? '');
  const expected = await sha512Hex(`${orderId}${statusCode}${grossAmount}${serverKey}`);
  if (!orderId || !signature || !safeEqual(expected, signature)) {
    return json({ error: 'Tanda tangan tidak cocok' }, 401);
  }

  const transactionStatus = String(body.transaction_status ?? '').toLowerCase();
  const fraudStatus = String(body.fraud_status ?? '').toLowerCase();
  const isPaid = PAID_STATUSES.has(transactionStatus) && (transactionStatus !== 'capture' || fraudStatus === 'accept');
  const paymentStatus = isPaid ? 'PAID' : FAILED_STATUSES.has(transactionStatus) ? 'FAILED' : 'PENDING';

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const headers = {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    'Content-Type': 'application/json',
    Prefer: 'return=minimal',
  };

  await fetch(`${supabaseUrl}/rest/v1/payments?order_id=eq.${encodeURIComponent(orderId)}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({
      status: paymentStatus,
      payment_type: body.payment_type ?? null,
      updated_at: new Date().toISOString(),
    }),
  });

  if (isPaid) {
    await fetch(`${supabaseUrl}/rest/v1/orders?id=eq.${encodeURIComponent(orderId)}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ payment_status: 'LUNAS' }),
    });
  }

  return json({ ok: true, order_id: orderId, payment_status: paymentStatus });
});
