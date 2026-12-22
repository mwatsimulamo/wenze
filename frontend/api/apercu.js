// Aperçu des liens partagés (WhatsApp, Facebook, Telegram…). Ces robots ne lisent pas le JavaScript :
// sans cette page, tous les liens montreraient la même image. Voir la règle « user-agent » de vercel.json.

const esc = (text) =>
  String(text ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fc = (value) => `${Math.round(value).toString().replace(/\B(?=(\d{3})+$)/g, ' ')} FC`;
const short = (text, max) => {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
};

const read = async (table, columns, filter) => {
  const key = process.env.VITE_SUPABASE_ANON_KEY;
  const response = await fetch(`${process.env.VITE_SUPABASE_URL}/rest/v1/${table}?select=${columns}&${filter}&limit=1`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(4000),
  });
  if (!response.ok) throw new Error(`Supabase ${response.status}`);
  return (await response.json())[0];
};

const price = ({ price_type: type, price_min: min, price_max: max, price_fc: fixed }) =>
  type === 'negotiable' && min && max && min < max ? `${fc(min)} à ${fc(max)}` : fixed ? fc(fixed) : '';

const describe = async (kind, id) => {
  if (kind === 'annonces' && /^[0-9a-f-]{36}$/i.test(id)) {
    const item = await read('products', 'title,description,image_url,price_fc,price_type,price_min,price_max,status', `id=eq.${id}`);
    if (item) {
      return {
        title: [short(item.title, 70), item.status === 'available' ? price(item) : 'plus disponible'].filter(Boolean).join(', '),
        text: short(item.description, 120) || 'Voyez-le, vérifiez-le, puis payez.',
        image: item.image_url,
      };
    }
  }
  if (kind === 'boutique' && /^[a-z0-9-]{3,50}$/.test(id)) {
    const shop = await read('shops', 'name,description,logo_url,addresses', `slug=eq.${id}`);
    if (shop) return { title: shop.name, text: [shop.addresses?.[0], short(shop.description, 120)].filter(Boolean).join('. ') || 'Boutique à Goma', image: shop.logo_url };
  }
  return null;
};

export async function GET(request) {
  const url = new URL(request.url);
  const path = url.pathname.match(/^\/(annonces|boutique)\/([^/]+)/);
  const kind = url.searchParams.get('page') ?? path?.[1] ?? '';
  const id = url.searchParams.get('id') ?? path?.[2] ?? '';
  let found = null;
  try {
    found = await describe(kind, id);
  } catch (error) {
    console.error('Aperçu impossible :', error);
  }
  const host = request.headers.get('x-forwarded-host') ?? url.host;
  const origin = `https://${host}`;
  const page = found ? `${origin}/${kind}/${id}` : origin;
  const title = found?.title ?? 'Uhakika, acheter et vendre à Goma';
  const text = found?.text ?? 'Voyez-le, vérifiez-le, puis payez.';
  const image = /^https:\/\//.test(found?.image ?? '') ? found.image : `${origin}/partage.jpg`;

  return new Response(`<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><title>${esc(title)}</title>
<meta name="description" content="${esc(text)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Uhakika"><meta property="og:locale" content="fr_FR">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(text)}">
<meta property="og:url" content="${esc(page)}"><meta property="og:image" content="${esc(image)}">
<meta name="twitter:card" content="summary_large_image">
</head><body><h1>${esc(title)}</h1><p>${esc(text)}</p></body></html>`, {
    // Même adresse que la vraie page : cette version ne doit jamais être gardée pour un visiteur.
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, no-store', Vary: 'User-Agent' },
  });
}
