/**
 * Endpoint público de solo-lectura para consultar el catálogo visible de la carta y configuración visual.
 * Utiliza exclusivamente la clave pública anónima (RLS activo) desde variables de entorno.
 */
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=300');

  if (req.method !== 'GET') {
    return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return res.status(500).json({ ok: false, error: 'Missing configuration' });
  }

  const headers = {
    apikey: supabaseAnonKey,
    Authorization: `Bearer ${supabaseAnonKey}`
  };

  try {
    const [itemsRes, settingsRes] = await Promise.all([
      fetch(`${supabaseUrl}/rest/v1/menu_items?select=*&order=created_at.asc`, {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(15000)
      }),
      fetch(`${supabaseUrl}/rest/v1/settings?select=config&id=eq.1`, {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(15000)
      })
    ]);

    if (!itemsRes.ok) {
      return res.status(502).json({ ok: false, status: itemsRes.status });
    }

    const rawItems = await itemsRes.json();
    const rawSettings = settingsRes.ok ? await settingsRes.json() : [];

    const items = Array.isArray(rawItems)
      ? rawItems.map((item) => ({
          id: item.id,
          category: item.category,
          name: item.name,
          description: item.description,
          price: item.price,
          imageUrl: item.image_url,
          isOutofStock: item.is_out_of_stock
        }))
      : [];

    const settings = Array.isArray(rawSettings) && rawSettings[0]?.config ? rawSettings[0].config : null;

    return res.status(200).json({ ok: true, items, settings });
  } catch {
    return res.status(504).json({ ok: false, error: 'Upstream timeout' });
  }
}
