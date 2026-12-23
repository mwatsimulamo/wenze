// Colonnes ajoutées par des scripts Supabase à exécuter à la main. Sans elles, le site marche comme avant.
const GROUPS = {
  /** add_payment_and_delivery.sql */
  terms: { columns: 'payments, delivery, delivery_fee_fc, delivery_area', ready: true },
  /** add_stock_and_collections.sql */
  stock: { columns: 'quantity, online_until', ready: true },
  /** add_dollar_price_and_places.sql */
  usd: { columns: 'price_usd', ready: true },
  place: { columns: 'market, lat, lng', ready: true },
  /** add_listing_details.sql */
  details: { columns: 'details', ready: true },
  /** add_shop_cover.sql */
  cover: { columns: 'cover_url', ready: true },
  /** create_moderation.sql */
  moderation: { columns: 'hidden_at, hidden_reason, review_requested_at', ready: true },
};
export type ColumnGroup = keyof typeof GROUPS;

export const hasColumns = (group: ColumnGroup) => GROUPS[group].ready;

export const withColumns = (columns: string, ...groups: ColumnGroup[]): string =>
  [columns, ...groups.filter(hasColumns).map((group) => GROUPS[group].columns)].join(', ');

/** Lit avec les colonnes facultatives, et recommence sans celles que la base n'a pas encore. */
export const selectWith = async <T extends { error: { code?: string; message?: string } | null }>(
  columns: string, groups: ColumnGroup[], run: (columns: string) => PromiseLike<T>,
): Promise<T> => {
  for (;;) {
    const asked = groups.filter(hasColumns);
    const result = await run(withColumns(columns, ...asked));
    if (result.error?.code !== '42703' || !asked.length) return result;
    const name = result.error.message?.match(/(\w+)"? does not exist/)?.[1] ?? '';
    const missing = asked.find((group) => GROUPS[group].columns.split(', ').includes(name)) ?? asked[0];
    GROUPS[missing].ready = false;
  }
};
