import React, { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useSearchParams } from 'react-router-dom';
import { AdminLogin, AdminRefused, AdminUnavailable } from '../components/uhakika/AdminLogin';
import AdminShell from '../components/uhakika/AdminShell';
import { ListingPhoto } from '../components/uhakika/ListingCard';
import { Dots, PageSkeleton, RowsSkeleton } from '../components/uhakika/Loading';
import { ShopLogo } from '../components/uhakika/ShopCard';
import { BUTTON_MAIN, TITLE } from '../components/uhakika/styles';
import { useAuth } from '../context/AuthContext';
import { useAdminRight } from '../hooks/useIsAdmin';
import { Advice, findSuspicious, marketAdvice, markNormal, readNormal, Suspicion } from '../utils/adminChecks';
import { Listing, listingPrice } from '../utils/listings';
import {
  actionText, AdminListing, AdminUser, dismissReports, fetchAdminListings, fetchJournal, fetchLastWeek, fetchOverview, fetchReports,
  fetchUsers, hideListings, isMissingModeration, ListingView, Overview, reasonName, ReportGroup, setListingHidden, setSuspended, Trend,
} from '../utils/moderation';
import { saveError } from '../utils/saveErrors';
import { fetchShops, setShopVisited, Shop } from '../utils/shops';

const AdminRewards = lazy(() => import('./AdminRewards'));
const BlockchainProvider = lazy(() => import('../context/BlockchainContext').then((module) => ({ default: module.BlockchainProvider })));

const HEADING = `${TITLE} text-[26px] leading-tight text-basalte dark:text-white`;
const LINK = 'inline-flex min-h-[44px] items-center text-left font-semibold text-basalte underline underline-offset-4 disabled:opacity-60 dark:text-white';
const CARD = 'rounded-2xl bg-white p-4 dark:bg-gray-800';
const PANEL = 'mt-6 rounded-[20px] bg-sable p-4 dark:bg-gray-800/60 sm:p-6';
const SOFT = 'text-[15px] text-gris dark:text-gray-300';
const FIELD = 'min-h-[52px] w-full rounded-xl border-2 border-[#85817a] bg-white px-4 text-basalte focus:border-basalte focus:outline-none dark:bg-gray-900 dark:text-white dark:focus:border-white';

const day = (date: string) => new Date(date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
const many = (count: number, one: string, more = `${one}s`) => `${count} ${count > 1 ? more : one}`;

/** Page du marché, dans un autre onglet : l'admin garde sa place. */
const Market = ({ to, className, children }: { to: string; className: string; children: React.ReactNode }) => (
  <a href={to} target="_blank" rel="noopener" className={className}>{children}<span className="sr-only"> (nouvel onglet)</span></a>
);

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
        <Market to={`/annonces/${listing.id}`} className="block break-words font-semibold text-basalte underline-offset-4 hover:underline dark:text-white">{listing.title}</Market>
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
      <p className={SOFT}>{group.urgent && <strong className="mr-2 rounded-lg bg-brique px-2 py-0.5 text-white">Urgent</strong>}{many(group.reports.length, 'signalement')}, le premier le {day(first.created_at)}</p>
      {first.product_id
        ? <Market to={`/annonces/${first.product_id}`} className="mt-0.5 block break-words text-[19px] font-bold text-basalte underline underline-offset-4 dark:text-white">{first.product_title}</Market>
        : <p className="mt-0.5 break-words text-[19px] font-bold text-basalte dark:text-white">{first.product_title} (annonce supprimée)</p>}
      <p className={SOFT}>Vendeur : <Market to={`/seller/${first.seller_id}`} className="underline underline-offset-4">{first.seller?.full_name || 'sans nom'}</Market></p>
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
      <Market to={`/boutique/${shop.slug}`} className="block break-words font-semibold text-basalte underline-offset-4 hover:underline dark:text-white">{shop.name}</Market>
      <p className={`${SOFT} break-words`}>{[shop.market, shop.addresses[0]].filter(Boolean).join(', ') || 'Adresse non indiquée'}</p>
      <p className={SOFT}>{shop.visited_at ? `Visitée le ${day(shop.visited_at)}` : 'Pas encore visitée'}</p>
    </div>
    <Simple label={shop.visited_at ? 'Retirer le badge' : 'Je l’ai visitée'} onClick={() => decide(() => setShopVisited(shop.id, !shop.visited_at))} />
  </li>
);

const UserRow = ({ person, decide }: { person: AdminUser; decide: Decide }) => (
  <li className={CARD}>
    <Market to={`/seller/${person.id}`} className="block break-words font-semibold text-basalte underline-offset-4 hover:underline dark:text-white">{person.full_name || 'Sans nom'}{person.is_admin && ' (admin)'}</Market>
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

const Heading = ({ title, intro }: { title: string; intro?: string }) => (
  <>
    <h1 className={`${TITLE} text-[clamp(32px,3.6vw,44px)] leading-[1.05]`}>{title}</h1>
    {intro && <p className="mt-2 text-[19px] text-gris dark:text-gray-300">{intro}</p>}
  </>
);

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
  if (view.error && view.data === undefined) return <p role="alert" className="mt-4 text-basalte dark:text-white">Cette liste ne se charge pas. Rechargez la page.</p>;
  if (view.data === undefined) return <div className="mt-6"><RowsSkeleton /></div>;
  return <>{children(view.data)}</>;
};

interface ViewProps { version: number; decide: Decide }

const SuspicionRow = ({ item, checked, onCheck, onNormal }: { item: Suspicion; checked: boolean; onCheck: () => void; onNormal: () => void }) => (
  <li className={`${CARD} sm:flex sm:items-start sm:gap-5`}>
    <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3.5">
      <input type="checkbox" checked={checked} onChange={onCheck} className="mt-1 h-6 w-6 flex-none accent-[#C2410C]" />
      <ListingPhoto listing={item.listing as unknown as Listing} alt="" className="h-14 w-14 flex-none rounded-[12px]" />
      <span className="min-w-0">
        <span className="block break-words font-semibold">{item.listing.title}</span>
        <span className={`${SOFT} block`}>{listingPrice(item.listing)} · {item.listing.seller?.full_name || 'Sans nom'}</span>
        <span className="block">{item.reasons.join(', ')}</span>
      </span>
    </label>
    <span className="mt-1 flex flex-none gap-x-5 pl-[38px] sm:mt-0 sm:pl-0">
      <Market to={`/annonces/${item.listing.id}`} className={LINK}>Voir</Market>
      <button type="button" onClick={onNormal} className={LINK}>C’est normal</button>
    </span>
  </li>
);

const Suspicious = ({ items, decide }: { items: Suspicion[]; decide: Decide }) => {
  const [normal, setNormal] = useState(readNormal);
  const [chosen, setChosen] = useState<string[]>([]);
  const shown = items.filter(({ listing }) => !normal.includes(listing.id));
  const ids = shown.map(({ listing }) => listing.id).filter((id) => chosen.includes(id));
  if (!shown.length) return null;
  return (
    <section className={PANEL}>
      <h2 className={HEADING}>Repérées automatiquement</h2>
      <p className={`${SOFT} mt-1`}>Ces annonces ressemblent à des essais ou à des erreurs. Cochez celles à masquer. Rien ne part sans vous.</p>
      <div className="mt-2 flex flex-wrap gap-x-5">
        <button type="button" onClick={() => setChosen(ids.length === shown.length ? [] : shown.map(({ listing }) => listing.id))} className={LINK}>{ids.length === shown.length ? 'Tout décocher' : 'Tout cocher'}</button>
        {ids.length > 0 && <WithReason label={`Masquer ${many(ids.length, 'annonce')}`} confirm="Masquer" hint="Chaque vendeur lira cette raison et pourra corriger son annonce." suggestions={['Cette annonce semble être un test', 'L’annonce est incomplète']} onConfirm={(reason) => decide(() => hideListings(ids, reason))} />}
      </div>
      <List items={shown.slice(0, 20)} empty="">{(item) => (
        <SuspicionRow key={item.listing.id} item={item} checked={ids.includes(item.listing.id)} onNormal={() => setNormal(markNormal(item.listing.id))}
          onCheck={() => setChosen((old) => (old.includes(item.listing.id) ? old.filter((id) => id !== item.listing.id) : [...old, item.listing.id]))} />
      )}</List>
    </section>
  );
};

const AdviceList = ({ items }: { items: Advice[] }) => items.length === 0 ? null : (
  <section className="mt-10">
    <h2 className={HEADING}>Pour faire grandir le marché</h2>
    <ul className="mt-4 grid gap-x-10 gap-y-6 sm:grid-cols-2">
      {items.map(({ title, text, to, link }) => (
        <li key={title}>
          <strong className="block text-[19px] leading-snug">{title}</strong>
          <span className="mt-1 block text-gris dark:text-gray-300">{text}</span>
          {to && <Link to={to} className={LINK}>{link}</Link>}
        </li>
      ))}
    </ul>
  </section>
);

const fetchHome = () => Promise.all([
  fetchReports(), fetchAdminListings('review'), fetchShops(), fetchAdminListings('online', '', 500),
  // La comparaison est un complément : sans elle, l'accueil reste utile.
  fetchLastWeek().catch((): Trend | null => null),
]);
const compare = (now: number, before: number | undefined) => `${now} en 7 jours${before === undefined ? '' : `, ${before} la semaine d’avant`}`;

const AdminHome = ({ version, decide, overview }: ViewProps & { overview: Overview }) => {
  const view = useView(fetchHome, version);
  const waiting = overview.open_reports + overview.reviews;
  const trend = view.data?.[4];
  return (
    <>
      <Heading title="Accueil" intro={waiting ? `${many(waiting, 'point')} à traiter.` : 'Rien d’urgent. Aucun signalement en attente.'} />
      <dl className="mt-7 grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-4">
        <Fact label="Annonces en ligne" value={overview.listings} detail={compare(overview.listings_week, trend?.listings)} />
        <Fact label="Comptes" value={overview.users} detail={compare(overview.users_week, trend?.users)} />
        <Fact label="Boutiques" value={overview.shops} detail={overview.shops_to_visit ? `${overview.shops_to_visit} à visiter` : 'Toutes visitées'} />
        <Fact label="Offres en 7 jours" value={overview.orders_week} detail={overview.suspended ? many(overview.suspended, 'compte suspendu', 'comptes suspendus') : undefined} />
      </dl>
      <Loaded view={view}>{([reports, reviews, shops, online]) => (
        <>
          {reports.length > 0 && <section className={PANEL}>
            <h2 className={HEADING}>Signalements</h2>
            <List items={reports} empty="">{(group) => <ReportCard key={group.key} group={group} decide={decide} />}</List>
          </section>}
          {reviews.length > 0 && <section className={PANEL}>
            <h2 className={HEADING}>Annonces corrigées à revoir</h2>
            <List items={reviews} empty="">{(listing) => <ListingRow key={listing.id} listing={listing} decide={decide} />}</List>
          </section>}
          <Suspicious items={findSuspicious(online)} decide={decide} />
          <AdviceList items={marketAdvice(online, shops)} />
        </>
      )}</Loaded>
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
    <>
      <Heading title="Annonces" />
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
    </>
  );
};

const UsersView = ({ version, decide }: ViewProps) => {
  const [search, setSearch] = useState('');
  const view = useView(useCallback(() => fetchUsers(search), [search]), version);
  return (
    <>
      <Heading title="Comptes" />
      <SearchForm label="Nom ou email" onSearch={setSearch} />
      <Loaded view={view}>{(items) => <>
        <List items={items} empty="Aucun compte trouvé.">{(person) => <UserRow key={person.id} person={person} decide={decide} />}</List>
        {items.length === 100 && <p className={`${SOFT} mt-3`}>Les 100 plus récents. Cherchez un nom pour trouver les autres.</p>}
      </>}</Loaded>
    </>
  );
};

const ShopsView = ({ version, decide }: ViewProps) => {
  const view = useView(fetchShops, version);
  return (
    <>
      <Heading title="Boutiques" intro="Donnez le badge seulement après une vraie visite sur place." />
      <Loaded view={view}>{(shops) => <List items={shops} empty="Aucune boutique pour l’instant.">{(shop) => <VisitRow key={shop.id} shop={shop} decide={decide} />}</List>}</Loaded>
    </>
  );
};

const Journal = ({ version }: ViewProps) => {
  const view = useView(fetchJournal, version);
  return (
    <>
      <Heading title="Journal" intro="Chaque décision est notée ici. Personne ne peut l’effacer depuis le site." />
      <Loaded view={view}>{(items) => <List items={items} empty="Aucune décision pour l’instant.">{(item) => (
        <li key={item.id} className={`${CARD} break-words text-basalte dark:text-gray-200`}>
          <strong>{item.admin?.full_name || 'Admin'}</strong> {actionText(item.action)} <strong>{item.target_name || 'sans nom'}</strong>
          {item.reason && <span className="block">Raison : {item.reason}</span>}
          <span className={`${SOFT} block`}>{new Date(item.created_at).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' })}</span>
        </li>
      )}</List>}</Loaded>
    </>
  );
};

const SearchView = ({ version, decide }: ViewProps) => {
  const query = useSearchParams()[0].get('q') ?? '';
  const view = useView(useCallback(() => Promise.all([fetchAdminListings('all', query, 20), fetchUsers(query), fetchShops()]), [query]), version);
  return (
    <>
      <Heading title={`« ${query} »`} />
      <Loaded view={view}>{([listings, users, all]) => {
        const shops = all.filter((shop) => shop.name.toLowerCase().includes(query.trim().toLowerCase()));
        return listings.length + users.length + shops.length === 0
          ? <p className="mt-4">Rien trouvé. Essayez un autre mot, un nom ou un email.</p>
          : <>
            {users.length > 0 && <section className={PANEL}><h2 className={HEADING}>Comptes</h2><List items={users.slice(0, 10)} empty="">{(person) => <UserRow key={person.id} person={person} decide={decide} />}</List></section>}
            {shops.length > 0 && <section className={PANEL}><h2 className={HEADING}>Boutiques</h2><List items={shops} empty="">{(shop) => <VisitRow key={shop.id} shop={shop} decide={decide} />}</List></section>}
            {listings.length > 0 && <section className={PANEL}><h2 className={HEADING}>Annonces</h2><List items={listings} empty="">{(listing) => <ListingRow key={listing.id} listing={listing} decide={decide} />}</List></section>}
          </>;
      }}</Loaded>
    </>
  );
};

const AdminContent = () => {
  const [version, setVersion] = useState(0);
  const { data: overview, error } = useView(fetchOverview, version);
  const decide = useCallback<Decide>(async (run) => {
    try {
      await run();
      return null;
    } catch (cause) {
      console.error('Décision non enregistrée :', cause);
      return saveError(cause);
    } finally {
      // Même après une erreur : une partie d'un lot a pu être enregistrée.
      setVersion((old) => old + 1);
    }
  }, []);

  // Un signalement peut arriver pendant que la page reste ouverte.
  useEffect(() => {
    const refresh = () => { if (document.visibilityState === 'visible') setVersion((old) => old + 1); };
    const timer = window.setInterval(refresh, 120_000);
    document.addEventListener('visibilitychange', refresh);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', refresh); };
  }, []);

  const waiting = overview ? overview.open_reports + overview.reviews : 0;
  useEffect(() => { document.title = `${waiting ? `(${waiting}) ` : ''}Administration, Uhakika`; }, [waiting]);

  const props = { version, decide };
  return (
    <AdminShell waiting={waiting}>
      {error && !overview ? (
        <p role="alert" className="max-w-[60ch] rounded-2xl bg-sable p-5 dark:bg-gray-800">
          {isMissingModeration(error)
            ? 'L’administration n’est pas encore installée. Exécutez le script create_moderation.sql dans Supabase, puis rechargez cette page.'
            : 'L’administration ne se charge pas. Vérifiez votre connexion, puis rechargez la page.'}
        </p>
      ) : !overview ? <RowsSkeleton count={5} /> : (
        <Suspense fallback={<PageSkeleton />}>
          <Routes>
            <Route index element={<AdminHome {...props} overview={overview} />} />
            <Route path="annonces" element={<ListingsView {...props} />} />
            <Route path="comptes" element={<UsersView {...props} />} />
            <Route path="boutiques" element={<ShopsView {...props} />} />
            <Route path="journal" element={<Journal {...props} />} />
            <Route path="recherche" element={<SearchView {...props} />} />
            <Route path="rewards" element={<BlockchainProvider><AdminRewards /></BlockchainProvider>} />
            <Route path="products" element={<Navigate to="/admin/annonces" replace />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Routes>
        </Suspense>
      )}
    </AdminShell>
  );
};

/** Décor derrière la fenêtre de connexion. */
const Backdrop = ({ children }: { children?: React.ReactNode }) => (
  <div className="min-h-screen bg-[#232220]"><div className="h-16 bg-basalte" />{children}</div>
);

const Admin = () => {
  const { user, loading } = useAuth();
  const { admin, failed } = useAdminRight(user?.id);
  const { pathname } = useLocation();
  useEffect(() => { document.title = 'Administration, Uhakika'; }, []);
  if (loading) return <Backdrop />;
  if (!user) return <Backdrop><AdminLogin returnPath={pathname} /></Backdrop>;
  if (failed) return <Backdrop><AdminUnavailable /></Backdrop>;
  if (admin === undefined) return <Backdrop />;
  return admin ? <AdminContent /> : <Backdrop><AdminRefused /></Backdrop>;
};

export default Admin;
