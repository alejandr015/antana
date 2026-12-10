import crypto from 'node:crypto';

/**
 * Endpoint Serverless de Keep-Alive para evitar hibernación/pausa de Supabase.
 * Protegido mediante CRON_SECRET (enviado automáticamente por Vercel Cron en Authorization: Bearer <CRON_SECRET>).
 */
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');

  if (req.method !== 'GET') {
    return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
  }

  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers?.authorization || '';
  const expectedAuth = cronSecret ? `Bearer ${cronSecret}` : '';

  if (
    !cronSecret ||
    authHeader.length !== expectedAuth.length ||
    !crypto.timingSafeEqual(Buffer.from(authHeader), Buffer.from(expectedAuth))
  ) {
    return res.status(401).json({ ok: false, error: 'Unauthorized' });
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return res.status(500).json({ ok: false, error: 'Missing configuration' });
  }

  try {
    const response = await fetch(`${supabaseUrl}/rest/v1/settings?select=id&limit=1`, {
      method: 'GET',
      headers: {
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${supabaseAnonKey}`
      },
      signal: AbortSignal.timeout(25000)
    });

    if (!response.ok) {
      return res.status(502).json({ ok: false, status: response.status });
    }

    return res.status(200).json({ ok: true, checkedAt: new Date().toISOString() });
  } catch {
    return res.status(504).json({ ok: false, error: 'Upstream timeout' });
  }
}
