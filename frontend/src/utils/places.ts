/** Où voir le produit. La position est choisie par le vendeur, jamais devinée. */
export interface Place { market: string | null; lat: number | null; lng: number | null }

export const NO_PLACE: Place = { market: null, lat: null, lng: null };
export const GOMA: [number, number] = [-1.6792, 29.2228];

export const MARKETS = ['Virunga', 'Birere', 'Alanine', 'Kituku', 'Katindo', 'Majengo', 'Mikeno', 'Katoyi', 'Kahembe', 'Ki-30', 'Mugunga'].map((name) => `Marché ${name}`);

type Located = Partial<Place> | null | undefined;
export const hasPin = <T extends NonNullable<Located>>(place: T | null | undefined): place is T & { lat: number; lng: number } =>
  typeof place?.lat === 'number' && typeof place.lng === 'number';

/** Lieu d'une annonce : le sien, sinon celui de la boutique. Null si le vendeur n'a rien indiqué. */
export const placeOf = (listing: Located, shop: Located): Place | null => {
  const source = [listing, shop].find((one) => one?.market || hasPin(one));
  return source ? { market: source.market ?? null, lat: source.lat ?? null, lng: source.lng ?? null } : null;
};

/** Même limite que la base : la RDC et ses abords. */
export const isNearby = (lat: number, lng: number): boolean => lat >= -14 && lat <= 6 && lng >= 11 && lng <= 32;

export const directionsUrl = ({ lat, lng }: { lat: number; lng: number }): string =>
  `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;

/** Marchés cités, du plus fourni au moins fourni. */
export const countMarkets = (places: Located[]): { market: string; count: number }[] => {
  const counts = new Map<string, number>();
  places.forEach((place) => { if (place?.market) counts.set(place.market, (counts.get(place.market) ?? 0) + 1); });
  return [...counts].map(([market, count]) => ({ market, count })).sort((a, b) => b.count - a.count || a.market.localeCompare(b.market));
};
