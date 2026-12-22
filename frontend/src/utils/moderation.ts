import { supabase } from '../lib/supabase';
import { selectWith } from './columns';
import { LISTINGS_KEY } from './listings';
import { forget } from './liveData';
import { SHOPS_KEY } from './shops';

export const REASONS = [
  { id: 'scam', name: 'Arnaque ou demande d’argent avant le rendez-vous' },
  { id: 'price', name: 'Faux prix' },
  { id: 'sold', name: 'Déjà vendu ou n’existe pas' },
  { id: 'forbidden', name: 'Produit interdit ou dangereux' },
  { id: 'stolen', name: 'Produit peut-être volé' },
  { id: 'other', name: 'Autre raison' },
];
export const reasonName = (id: string): string => REASONS.find((reason) => reason.id === id)?.name ?? id;

const call = async (name: string, args?: Record<string, unknown>) => {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw error;
  return data;
};

export const reportListing = (productId: string, reason: string, details: string) =>
  call('report_listing', { p_product_id: productId, p_reason: reason, p_details: details.trim() || null });
export const requestReview = (productId: string) => call('request_listing_review', { p_product_id: productId });

/** Raison de la suspension de cette personne, ou null. */
export const fetchSuspension = async (userId: string): Promise<string | null> => {
  const { data } = await supabase.from('suspensions').select('reason').eq('user_id', userId).maybeSingle();
  return data?.reason ?? null;
};

/** create_moderation.sql n'a pas encore été exécuté. */
export const isMissingModeration = (error: unknown): boolean =>
  ['PGRST202', 'PGRST205', '42P01', '42883', '42703'].includes((error as { code?: string } | null)?.code ?? '');

export interface Overview {
  users: number; users_week: number; listings: number; listings_week: number; shops: number;
  shops_to_visit: number; orders_week: number; open_reports: number; reviews: number; suspended: number;
}
export const fetchOverview = () => call('admin_overview') as Promise<Overview>;

export interface Report {
  id: string; product_id: string | null; product_title: string; seller_id: string;
  reporter_id: string | null; reason: string; details: string | null; created_at: string;
  seller: { full_name: string | null } | null;
}
export interface ReportGroup { key: string; reports: Report[]; urgent: boolean }

// Une arnaque ou un vol coûte plus à un acheteur qu'une annonce déjà vendue.
const WEIGHT: Record<string, number> = { scam: 3, stolen: 3, forbidden: 3, price: 2 };
const weightOf = (reports: Report[]) => reports.reduce((sum, { reason }) => sum + (WEIGHT[reason] ?? 1), 0);

/** Plusieurs personnes peuvent signaler la même annonce : une seule décision suffit. Le plus grave d'abord. */
export const groupReports = (reports: Report[]): ReportGroup[] => {
  const groups = new Map<string, Report[]>();
  for (const report of reports) {
    const key = report.product_id ?? report.id;
    groups.set(key, [...(groups.get(key) ?? []), report]);
  }
  return [...groups]
    .map(([key, all]) => ({ key, reports: all, urgent: weightOf(all) >= 5 }))
    .sort((a, b) => weightOf(b.reports) - weightOf(a.reports));
};

export const fetchReports = async (): Promise<ReportGroup[]> => {
  const { data, error } = await supabase
    .from('reports')
    .select('id, product_id, product_title, seller_id, reporter_id, reason, details, created_at, seller:seller_id(full_name)')
    .is('closed_at', null)
    .order('created_at', { ascending: true })
    .limit(300);
  if (error) throw error;
  return groupReports(data as unknown as Report[]);
};

export type ListingView = 'online' | 'hidden' | 'review' | 'all';
export interface AdminListing {
  id: string; title: string; status: string; image_url: string | null; category: string; seller_id: string; created_at: string;
  price_ada: number; price_fc: number | null; price_usd?: number | null; price_type: 'fixed' | 'negotiable' | null; price_max: number | null;
  description: string | null; contact_whatsapp: string | null;
  hidden_at: string | null; hidden_reason: string | null; review_requested_at: string | null;
  seller: { full_name: string | null; username: string | null } | null;
}

export const fetchAdminListings = async (view: ListingView, search = '', limit = 60): Promise<AdminListing[]> => {
  const columns = 'id, title, description, contact_whatsapp, status, image_url, category, seller_id, created_at, price_ada, price_fc, price_type, price_max, hidden_at, hidden_reason, review_requested_at, seller:seller_id(full_name, username)';
  const { data, error } = await selectWith(columns, ['usd'], (all) => {
    let request = supabase.from('products').select(all);
    if (view === 'online') request = request.eq('status', 'available').is('hidden_at', null);
    else if (view === 'hidden') request = request.not('hidden_at', 'is', null);
    else if (view === 'review') request = request.not('review_requested_at', 'is', null);
    // % et _ sont des jokers pour la base : on cherche le texte tel quel.
    if (search.trim()) request = request.ilike('title', `%${search.trim().replace(/[\\%_]/g, '\\$&')}%`);
    return request.order('created_at', { ascending: false }).limit(limit);
  });
  if (error) throw error;
  return data as unknown as AdminListing[];
};

export interface Trend { listings: number; users: number }
/** Nouveautés de la semaine d'avant, pour savoir si le marché monte ou descend. */
export const fetchLastWeek = async (): Promise<Trend> => {
  const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
  const count = async (table: string) => {
    const { count: total, error } = await supabase.from(table).select('id', { count: 'exact', head: true }).gte('created_at', ago(14)).lt('created_at', ago(7));
    if (error) throw error;
    return total ?? 0;
  };
  const [listings, users] = await Promise.all([count('products'), count('profiles')]);
  return { listings, users };
};

export interface AdminUser {
  id: string; full_name: string | null; email: string | null; created_at: string; is_admin: boolean;
  listings: number; reports: number; suspended_reason: string | null;
}
export const fetchUsers = (search: string) => call('admin_list_users', { p_search: search }) as Promise<AdminUser[]>;

export interface AdminAction { id: number; action: string; target_name: string | null; reason: string | null; created_at: string; admin: { full_name: string | null } | null }
export const fetchJournal = async (): Promise<AdminAction[]> => {
  const { data, error } = await supabase
    .from('admin_actions')
    .select('id, action, target_name, reason, created_at, admin:admin_id(full_name)')
    .order('id', { ascending: false })
    .limit(100);
  if (error) throw error;
  return data as unknown as AdminAction[];
};
const ACTIONS: Record<string, string> = {
  listing_hidden: 'a masqué l’annonce',
  listing_shown: 'a remis en ligne l’annonce',
  user_suspended: 'a suspendu le compte',
  user_restored: 'a rétabli le compte',
  reports_dismissed: 'a classé sans suite les signalements sur',
  shop_visited: 'a donné le badge « visitée » à',
  shop_unvisited: 'a retiré le badge « visitée » à',
};
export const actionText = (action: string): string => ACTIONS[action] ?? action;

// Une décision change ce que le marché affiche : les listes gardées en mémoire ne sont plus bonnes.
const decide = async (name: string, args: Record<string, unknown>) => {
  await call(name, args);
  forget(LISTINGS_KEY);
  forget(SHOPS_KEY);
};
export const setListingHidden = (id: string, hidden: boolean, reason?: string) =>
  decide('admin_set_listing_hidden', { p_product_id: id, p_hidden: hidden, p_reason: reason ?? null });
export const setSuspended = (id: string, suspended: boolean, reason?: string) =>
  decide('admin_set_suspended', { p_user_id: id, p_suspended: suspended, p_reason: reason ?? null });
/** Masque plusieurs annonces. S'arrête à la première erreur : celles d'avant restent masquées. */
export const hideListings = async (ids: string[], reason: string) => {
  for (const id of ids) await setListingHidden(id, true, reason);
};
export const dismissReports = (ids: string[]) => call('admin_dismiss_reports', { p_report_ids: ids });
