import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { SoonBadge } from '../components/uhakika/Badges';
import { ListingPhoto } from '../components/uhakika/ListingCard';
import { Dots, PageSkeleton } from '../components/uhakika/Loading';
import { ShopLogo } from '../components/uhakika/ShopCard';
import { BUTTON_MAIN, TITLE } from '../components/uhakika/styles';
import { useAuth } from '../context/AuthContext';
import { useIsAdmin } from '../hooks/useIsAdmin';
import { Listing, listingPrice } from '../utils/listings';
import {
  actionText, AdminListing, AdminUser, dismissReports, fetchAdminListings, fetchJournal, fetchOverview, fetchReports, fetchUsers,
  isMissingModeration, ListingView, Overview, reasonName, ReportGroup, setListingHidden, setSuspended,
} from '../utils/moderation';
import { saveError } from '../utils/saveErrors';
import { fetchShops, setShopVisited, Shop } from '../utils/shops';

const HEADING = `${TITLE} text-[26px] leading-tight text-basalte dark:text-white`;
const LINK = 'inline-flex min-h-[44px] items-center text-left font-semibold text-basalte underline underline-offset-4 disabled:opacity-60 dark:text-white';
const CARD = 'rounded-2xl bg-white p-4 dark:bg-gray-800';
const PANEL = 'mt-6 rounded-[20px] bg-sable p-4 dark:bg-gray-800/60 sm:p-6';
const SOFT = 'text-[15px] text-gris dark:text-gray-300';
const FIELD = 'min-h-[52px] w-full rounded-xl border-2 border-[#85817a] bg-white px-4 text-basalte focus:border-basalte focus:outline-none dark:bg-gray-900 dark:text-white dark:focus:border-white';

const day = (date: string) => new Date(date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
const many = (count: number, one: string, more = `${one}s`) => `${count} ${count > 1 ? more : one}`;

/** Lance une décision, puis recharge la page. */
type Decide = (run: () => Promise<unknown>) => Promise<string | null>;

/** Bouton qui demande une raison avant d'agir. La personne concernée lira cette raison. */
const WithReason = ({ label, confirm, hint, suggestions, onConfirm }: { label: string; confirm: string; hint: string; suggestions: string[]; onConfirm: (reason: string) => Promise<string | null> }) => {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const id = React.useId();
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!reason.trim()) { setError('Écrivez une raison.'); return; }
    setBusy(true);
    const failed = await onConfirm(reason.trim());
    // En cas de réussite, la liste se recharge et ce formulaire disparaît.
    setBusy(false);
    if (failed) setError(failed); else setOpen(false);
  };
  if (!open) return <button type="button" onClick={() => setOpen(true)} className={LINK}>{label}</button>;
  return (
    <form onSubmit={submit} className="w-full rounded-xl bg-sable p-4 dark:bg-gray-900">
      <label htmlFor={id} className="block font-semibold text-basalte dark:text-white">{label} : pourquoi ?</label>
      <p className={SOFT}>{hint}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {suggestions.map((text) => <button key={text} type="button" onClick={() => { setReason(text); setError(''); }} className="min-h-[44px] rounded-xl border-2 border-[#85817a] bg-white px-3.5 text-left text-[15px] font-medium text-basalte hover:border-basalte dark:bg-gray-800 dark:text-white dark:hover:border-white">{text}</button>)}
      </div>
      <input id={id} autoFocus maxLength={300} value={reason} onChange={(event) => { setReason(event.target.value); setError(''); }} className={`${FIELD} mt-3`} />
      {error && <p role="alert" className="mt-2 font-semibold text-basalte dark:text-white">{error}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
        <button type="submit" disabled={busy} className={`${BUTTON_MAIN} disabled:opacity-60`}>{busy ? <Dots /> : confirm}</button>
        <button type="button" onClick={() => setOpen(false)} className={LINK}>Annuler</button>
      </div>
    </form>
  );
};

const Simple = ({ label, onClick }: { label: string; onClick: () => Promise<string | null> }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const click = async () => {
    setBusy(true);
    setError((await onClick()) ?? '');
    setBusy(false);
  };
  return <>
    <button type="button" disabled={busy} onClick={click} className={LINK}>{label}</button>
    {error && <span role="alert" className="w-full font-semibold text-basalte dark:text-white">{error}</span>}
  </>;
};

const HideListing = ({ id, decide }: { id: string; decide: Decide }) => (
  <WithReason label="Masquer l’annonce" confirm="Masquer" hint="Le vendeur lira cette raison et pourra corriger son annonce."
    suggestions={['La photo ne montre pas le produit', 'Le prix n’est pas le vrai prix', 'Ce produit n’est pas autorisé', 'Cette annonce semble être un test']}
    onConfirm={(reason) => decide(() => setListingHidden(id, true, reason))} />
);
const Suspend = ({ id, decide }: { id: string; decide: Decide }) => (
  <WithReason label="Suspendre le compte" confirm="Suspendre" hint="Ses annonces et sa boutique quitteront le marché. Cette personne lira la raison."
    suggestions={['Demande d’argent avant le rendez-vous', 'Plusieurs acheteurs ont signalé une arnaque', 'Fausses annonces répétées']}
    onConfirm={(reason) => decide(() => setSuspended(id, true, reason))} />
);

const Fact = ({ label, value, detail }: { label: string; value: number; detail?: string }) => (
  <div>
    <dt className={SOFT}>{label}</dt>
    <dd className={`${TITLE} mt-0.5 text-[28px] leading-tight text-basalte dark:text-white`}>{value.toLocaleString('fr-FR')}</dd>
    {detail && <dd className={SOFT}>{detail}</dd>}
  </div>
);

const ListingRow = ({ listing, decide }: { listing: AdminListing; decide: Decide }) => (
  <li className={CARD}>
    <div className="flex items-start gap-4">
      <ListingPhoto listing={listing as unknown as Listing} alt="" className="h-16 w-16 flex-none rounded-[13px]" />
      <div className="min-w-0 flex-1">
        <Link to={`/annonces/${listing.id}`} className="block break-words font-semibold text-basalte underline-offset-4 hover:underline dark:text-white">{listing.title}</Link>
        <p className={`${SOFT} break-words`}>{listingPrice(listing)} · {listing.seller?.full_name || listing.seller?.username || 'Sans nom'} · {day(listing.created_at)}</p>
        {listing.hidden_at && <p className="mt-1 break-words text-basalte dark:text-gray-200">Masquée : {listing.hidden_reason}</p>}
        {listing.review_requested_at && <p className="mt-1 font-semibold text-basalte dark:text-white">Le vendeur dit avoir corrigé.</p>}
      </div>
    </div>
    <div className="mt-1 flex flex-wrap gap-x-5">
      {listing.hidden_at
        ? <Simple label="Remettre en ligne" onClick={() => decide(() => setListingHidden(listing.id, false))} />
        : <HideListing id={listing.id} decide={decide} />}
      {listing.review_requested_at && <WithReason label="Refuser encore" confirm="Garder masquée" hint="Le vendeur lira ce qu’il reste à corriger." suggestions={['La correction n’est pas suffisante']} onConfirm={(reason) => decide(() => setListingHidden(listing.id, true, reason))} />}
    </div>
  </li>
);

const ReportCard = ({ group, decide }: { group: ReportGroup; decide: Decide }) => {
  const [first] = group.reports;
  return (
    <li className={CARD}>
      <p className={SOFT}>{many(group.reports.length, 'signalement')}, le premier le {day(first.created_at)}</p>
      {first.product_id
        ? <Link to={`/annonces/${first.product_id}`} className="mt-0.5 block break-words text-[19px] font-bold text-basalte underline underline-offset-4 dark:text-white">{first.product_title}</Link>
        : <p className="mt-0.5 break-words text-[19px] font-bold text-basalte dark:text-white">{first.product_title} (annonce supprimée)</p>}
      <p className={SOFT}>Vendeur : <Link to={`/seller/${first.seller_id}`} className="underline underline-offset-4">{first.seller?.full_name || 'sans nom'}</Link></p>
      <ul className="mt-3 grid gap-2 text-basalte dark:text-gray-200">
        {group.reports.map((report) => (
          <li key={report.id} className="break-words">
            <strong>{reasonName(report.reason)}</strong>{report.details && ` : « ${report.details} »`}
            <span className={SOFT}> {report.reporter_id ? 'Personne connectée' : 'Visiteur sans compte'}</span>
          </li>
        ))}
      </ul>
      <div className="mt-2 flex flex-wrap gap-x-5">
        {first.product_id && <HideListing id={first.product_id} decide={decide} />}
        <Suspend id={first.seller_id} decide={decide} />
        <Simple label="Classer sans suite" onClick={() => decide(() => dismissReports(group.reports.map(({ id }) => id)))} />
      </div>
    </li>
  );
};

const VisitRow = ({ shop, decide }: { shop: Shop; decide: Decide }) => (
  <li className={`${CARD} flex flex-wrap items-center gap-x-4 gap-y-2`}>
    <ShopLogo shop={shop} className="h-14 w-14 flex-none rounded-[14px] text-[22px]" />
    <div className="min-w-0 flex-[1_1_200px]">
      <Link to={`/boutique/${shop.slug}`} className="block break-words font-semibold text-basalte underline-offset-4 hover:underline dark:text-white">{shop.name}</Link>
      <p className={`${SOFT} break-words`}>{[shop.market, shop.addresses[0]].filter(Boolean).join(', ') || 'Adresse non indiquée'}</p>
      <p className={SOFT}>{shop.visited_at ? `Visitée le ${day(shop.visited_at)}` : 'Pas encore visitée'}</p>
    </div>
    <Simple label={shop.visited_at ? 'Retirer le badge' : 'Je l’ai visitée'} onClick={() => decide(() => setShopVisited(shop.id, !shop.visited_at))} />
  </li>
);

const UserRow = ({ person, decide }: { person: AdminUser; decide: Decide }) => (
  <li className={CARD}>
    <Link to={`/seller/${person.id}`} className="block break-words font-semibold text-basalte underline-offset-4 hover:underline dark:text-white">{person.full_name || 'Sans nom'}{person.is_admin && ' (admin)'}</Link>
    <p className={`${SOFT} break-all`}>{person.email}</p>
    <p className={SOFT}>Depuis le {day(person.created_at)} · {many(person.listings, 'annonce')} en ligne{person.reports > 0 && ` · ${many(person.reports, 'signalement')}`}</p>
    {person.suspended_reason && <p className="mt-1 break-words font-semibold text-basalte dark:text-white">Suspendu : {person.suspended_reason}</p>}
    {!person.is_admin && (
      <div className="flex flex-wrap">
        {person.suspended_reason
          ? <Simple label="Rétablir le compte" onClick={() => decide(() => setSuspended(person.id, false))} />
          : <Suspend id={person.id} decide={decide} />}
      </div>
    )}
  </li>
);

const List = <T,>({ items, empty, children }: { items: T[]; empty: string; children: (item: T) => React.ReactNode }) =>
  items.length ? <ul className="mt-4 grid grid-cols-1 gap-2.5">{items.map(children)}</ul> : <p className="mt-2 text-basalte dark:text-gray-200">{empty}</p>;

/** Charge une vue. `version` change après chaque décision. */
const useView = <T,>(fetcher: () => Promise<T>, version: number) => {
  const [state, setState] = useState<{ data?: T; error?: unknown }>({});
  useEffect(() => {
    let current = true;
    fetcher().then((data) => current && setState({ data })).catch((error) => {
      console.error('Administration :', error);
      if (current) setState((old) => ({ ...old, error }));
    });
    return () => { current = false; };
  }, [fetcher, version]);
  return state;
};
const Loaded = <T,>({ view, children }: { view: { data?: T; error?: unknown }; children: (data: T) => React.ReactNode }) => {
  if (view.error) return <p role="alert" className="mt-4 text-basalte dark:text-white">Cette liste ne se charge pas. Rechargez la page.</p>;
  if (view.data === undefined) return <p className="mt-6"><Dots /></p>;
  return <>{children(view.data)}</>;
};

interface ViewProps { version: number; decide: Decide }

const fetchTodo = () => Promise.all([fetchReports(), fetchAdminListings('review'), fetchShops()]);
const Todo = ({ version, decide, overview }: ViewProps & { overview: Overview }) => {
  const view = useView(fetchTodo, version);
  return (
    <>
      <Loaded view={view}>{([reports, reviews, shops]) => {
        const toVisit = shops.filter((shop) => !shop.visited_at);
        return (
          <>
            <section className={PANEL}>
              <h2 className={HEADING}>Signalements</h2>
              <List items={reports} empty="Aucun signalement à traiter.">{(group) => <ReportCard key={group.key} group={group} decide={decide} />}</List>
            </section>
            {reviews.length > 0 && <section className={PANEL}>
              <h2 className={HEADING}>Annonces corrigées à revoir</h2>
              <List items={reviews} empty="">{(listing) => <ListingRow key={listing.id} listing={listing} decide={decide} />}</List>
            </section>}
            {toVisit.length > 0 && <section className={PANEL}>
              <h2 className={HEADING}>Boutiques à visiter</h2>
              <p className={`${SOFT} mt-1`}>Donnez le badge seulement après une vraie visite sur place.</p>
              <List items={toVisit.slice(0, 5)} empty="">{(shop) => <VisitRow key={shop.id} shop={shop} decide={decide} />}</List>
              {toVisit.length > 5 && <Link to="/admin?vue=boutiques" className={`${LINK} mt-2`}>Voir les {toVisit.length} boutiques</Link>}
            </section>}
          </>
        );
      }}</Loaded>
      <section className="mt-12">
        <h2 className={HEADING}>Le marché aujourd’hui</h2>
        <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-4">
          <Fact label="Annonces en ligne" value={overview.listings} detail={`${overview.listings_week} publiées en 7 jours`} />
          <Fact label="Comptes" value={overview.users} detail={`${overview.users_week} créés en 7 jours`} />
          <Fact label="Boutiques" value={overview.shops} detail={`${overview.shops_to_visit} à visiter`} />
          <Fact label="Offres en 7 jours" value={overview.orders_week} detail={overview.suspended ? many(overview.suspended, 'compte suspendu', 'comptes suspendus') : undefined} />
        </dl>
      </section>
    </>
  );
};

const SearchForm = ({ label, onSearch }: { label: string; onSearch: (text: string) => void }) => {
  const [text, setText] = useState('');
  return (
    <form role="search" onSubmit={(event) => { event.preventDefault(); onSearch(text); }} className="mt-4 flex flex-wrap gap-2.5">
      <input type="search" aria-label={label} placeholder={label} value={text} onChange={(event) => setText(event.target.value)} className={`${FIELD} !w-auto min-w-0 flex-[1_1_220px]`} />
      <button type="submit" className={BUTTON_MAIN}>Chercher</button>
    </form>
  );
};

const ListingsView = ({ version, decide }: ViewProps) => {
  const [kind, setKind] = useState<ListingView>('online');
  const [search, setSearch] = useState('');
  const view = useView(useCallback(() => fetchAdminListings(kind, search), [kind, search]), version);
  return (
    <section className={PANEL}>
      <h2 className={HEADING}>Annonces</h2>
      <div role="group" aria-label="Quelles annonces" className="mt-3 flex flex-wrap gap-2.5">
        {([['online', 'En ligne'], ['hidden', 'Masquées']] as const).map(([id, name]) => (
          <button key={id} type="button" aria-pressed={kind === id} onClick={() => setKind(id)} className={`min-h-[44px] rounded-xl border-2 px-4 font-semibold ${kind === id ? 'border-basalte bg-basalte text-white dark:border-white dark:bg-white dark:text-basalte' : 'border-[#85817a] bg-white text-basalte dark:bg-gray-800 dark:text-white'}`}>{name}</button>
        ))}
      </div>
      <SearchForm label="Mot dans le titre" onSearch={setSearch} />
      <Loaded view={view}>{(items) => <>
        <List items={items} empty="Aucune annonce ici.">{(listing) => <ListingRow key={listing.id} listing={listing} decide={decide} />}</List>
        {items.length === 60 && <p className={`${SOFT} mt-3`}>Les 60 plus récentes. Cherchez un mot pour trouver les autres.</p>}
      </>}</Loaded>
    </section>
  );
};

const UsersView = ({ version, decide }: ViewProps) => {
  const [search, setSearch] = useState('');
  const view = useView(useCallback(() => fetchUsers(search), [search]), version);
  return (
    <section className={PANEL}>
      <h2 className={HEADING}>Comptes</h2>
      <SearchForm label="Nom ou email" onSearch={setSearch} />
      <Loaded view={view}>{(items) => <>
        <List items={items} empty="Aucun compte trouvé.">{(person) => <UserRow key={person.id} person={person} decide={decide} />}</List>
        {items.length === 100 && <p className={`${SOFT} mt-3`}>Les 100 plus récents. Cherchez un nom pour trouver les autres.</p>}
      </>}</Loaded>
    </section>
  );
};

const ShopsView = ({ version, decide }: ViewProps) => {
  const view = useView(fetchShops, version);
  return (
    <section className={PANEL}>
      <h2 className={HEADING}>Boutiques</h2>
      <p className={`${SOFT} mt-1`}>Donnez le badge seulement après une vraie visite sur place.</p>
      <Loaded view={view}>{(shops) => <List items={shops} empty="Aucune boutique pour l’instant.">{(shop) => <VisitRow key={shop.id} shop={shop} decide={decide} />}</List>}</Loaded>
    </section>
  );
};

const Journal = ({ version }: ViewProps) => {
  const view = useView(fetchJournal, version);
  return (
    <section className={PANEL}>
      <h2 className={HEADING}>Journal</h2>
      <p className={`${SOFT} mt-1`}>Chaque décision est notée ici. Personne ne peut l’effacer depuis le site.</p>
      <Loaded view={view}>{(items) => <List items={items} empty="Aucune décision pour l’instant.">{(item) => (
        <li key={item.id} className={`${CARD} break-words text-basalte dark:text-gray-200`}>
          <strong>{item.admin?.full_name || 'Admin'}</strong> {actionText(item.action)} <strong>{item.target_name || 'sans nom'}</strong>
          {item.reason && <span className="block">Raison : {item.reason}</span>}
          <span className={`${SOFT} block`}>{new Date(item.created_at).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' })}</span>
        </li>
      )}</List>}</Loaded>
    </section>
  );
};

const VIEWS = [
  { id: 'a-traiter', name: 'À traiter' },
  { id: 'annonces', name: 'Annonces' },
  { id: 'comptes', name: 'Comptes' },
  { id: 'boutiques', name: 'Boutiques' },
  { id: 'journal', name: 'Journal' },
];

const AdminContent = () => {
  const [params] = useSearchParams();
  const current = VIEWS.find(({ id }) => id === params.get('vue'))?.id ?? VIEWS[0].id;
  const [version, setVersion] = useState(0);
  const { data: overview, error } = useView(fetchOverview, version);
  const decide = useCallback<Decide>(async (run) => {
    try {
      await run();
      setVersion((old) => old + 1);
      return null;
    } catch (cause) {
      console.error('Décision non enregistrée :', cause);
      return saveError(cause);
    }
  }, []);

  if (error && !overview) {
    return (
      <p role="alert" className="mt-6 max-w-[60ch] rounded-2xl bg-sable p-5 text-basalte dark:bg-gray-800 dark:text-white">
        {isMissingModeration(error)
          ? 'L’administration n’est pas encore installée. Exécutez le script create_moderation.sql dans Supabase, puis rechargez cette page.'
          : 'L’administration ne se charge pas. Vérifiez votre connexion, puis rechargez la page.'}
      </p>
    );
  }
  if (!overview) return <PageSkeleton />;

  const waiting = overview.open_reports + overview.reviews;
  return (
    <>
      <nav aria-label="Administration" className="sans-barre -mx-5 mt-5 overflow-x-auto px-5">
        <ul className="flex gap-x-6 whitespace-nowrap">
          {VIEWS.map(({ id, name }, index) => (
            <li key={id}>
              <Link to={index ? `/admin?vue=${id}` : '/admin'} aria-current={current === id ? 'page' : undefined} className={`inline-flex min-h-[48px] items-center gap-2 border-b-[3px] font-semibold text-basalte dark:text-white ${current === id ? 'border-brique' : 'border-transparent hover:border-[#85817a]'}`}>
                {name}{!index && waiting > 0 && <span className="rounded-full bg-brique px-2 text-[14px] font-bold leading-6 text-white">{waiting}</span>}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {current === 'a-traiter' && <Todo version={version} decide={decide} overview={overview} />}
      {current === 'annonces' && <ListingsView version={version} decide={decide} />}
      {current === 'comptes' && <UsersView version={version} decide={decide} />}
      {current === 'boutiques' && <ShopsView version={version} decide={decide} />}
      {current === 'journal' && <Journal version={version} decide={decide} />}
      <p className="mt-10"><Link to="/admin/rewards" className={`${LINK} gap-2`}>Récompenses WZP, Cardano <SoonBadge /></Link></p>
    </>
  );
};

const Admin = () => {
  const { user } = useAuth();
  const admin = useIsAdmin(user?.id);
  useEffect(() => { document.title = 'Administration, Uhakika'; }, []);
  if (admin === undefined) return <PageSkeleton />;
  return (
    <div className="mx-auto max-w-[1000px] text-[17px]">
      <h1 className={`${TITLE} text-[clamp(34px,4.2vw,50px)] leading-[1.05] text-basalte dark:text-white`}>Administration</h1>
      {admin ? <AdminContent /> : <p className="mt-4 text-basalte dark:text-white">Cette page est réservée à l’équipe d’Uhakika. <Link to="/dashboard" className={LINK}>Mon compte</Link></p>}
    </div>
  );
};

export default Admin;
