import { ReactNode, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, Layers, LogOut, LucideIcon, Menu, Plus, Repeat, Settings2, ShieldCheck, Store, User, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useIsAdmin } from '../../hooks/useIsAdmin';
import { useOrderAlerts } from '../../hooks/useOrderAlerts';
import { usePerson } from '../../hooks/usePerson';
import { fetchShopOf, shopOfKey } from '../../utils/shops';
import { useCached } from '../../utils/liveData';
import AccountSettings from './AccountSettings';

/** Les pages de la personne : elles s'ouvrent dans son espace, sans l'en-tête du marché. */
export const isAccountPath = (pathname: string) =>
  /^\/(dashboard|profile|orders|ma-boutique|products\/new|products\/[^/]+\/edit)(\/|$)/.test(pathname);

const FOCUS = 'focus-visible:outline focus-visible:outline-[3px] focus-visible:-outline-offset-2 focus-visible:outline-brique';
const ROW = `flex min-h-[50px] w-full items-center gap-3.5 rounded-xl px-3.5 text-left font-medium transition-colors ${FOCUS}`;
const LIGHT = 'hover:bg-galet dark:hover:bg-gray-700';

const Avatar = ({ name, url, className }: { name: string; url: string | null | undefined; className: string }) => {
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [url]);
  return (
    <span aria-hidden="true" className={`flex flex-none items-center justify-center overflow-hidden bg-brique font-titre font-bold uppercase text-white ${className}`}>
      {url && !failed ? <img src={url} alt="" onError={() => setFailed(true)} className="h-full w-full object-cover" /> : name.charAt(0)}
    </span>
  );
};

const Count = ({ value }: { value: number }) => value > 0
  ? <span className="ml-auto rounded-full bg-brique px-2 text-[14px] font-bold leading-6 text-white">{value > 99 ? '99+' : value}<span className="sr-only"> à traiter</span></span> : null;

/** L'espace personnel : ses pages, ses réglages, et une sortie toujours visible vers le marché. */
const AccountShell = ({ children }: { children: ReactNode }) => {
  const user = useAuth().user!;
  const { pathname } = useLocation();
  const admin = useIsAdmin(user.id);
  const waiting = useOrderAlerts();
  const person = usePerson(user.id);
  const { data: shop } = useCached(shopOfKey(user.id), () => fetchShopOf(user.id));
  const [more, setMore] = useState(false);
  const [settings, setSettings] = useState(false);
  const name = person?.full_name?.trim() || user.email?.split('@')[0] || 'Moi';

  useEffect(() => { setMore(false); setSettings(false); }, [pathname]);
  useEffect(() => {
    if (!more) return;
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') setMore(false); };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [more]);

  const active = (to: string) => pathname === to || (to === '/orders' && pathname.startsWith('/orders/'));
  const openSettings = () => { setMore(false); setSettings(true); };

  const link = (to: string, label: string, Icon: LucideIcon, dark: boolean, count = 0) => (
    <li key={to}>
      <Link to={to} aria-current={active(to) ? 'page' : undefined} className={`${ROW} ${dark ? 'hover:bg-white/10' : active(to) ? 'bg-basalte text-white dark:bg-white dark:text-basalte' : LIGHT}`}>
        <Icon className="h-5 w-5 flex-none" aria-hidden="true" />{label}<Count value={count} />
      </Link>
    </li>
  );
  const extras = (dark: boolean) => (
    <>
      {shop && link('/ma-boutique/collections', 'Mes collections', Layers, dark)}
      {link('/profile', 'Mon profil', User, dark)}
      {admin && link('/admin', 'Administration', ShieldCheck, dark)}
      <li><button type="button" onClick={openSettings} className={`${ROW} ${dark ? 'hover:bg-white/10' : LIGHT}`}><Settings2 className="h-5 w-5 flex-none" aria-hidden="true" />Réglages</button></li>
    </>
  );

  const tab = (to: string, label: string, Icon: LucideIcon, count = 0) => (
    <li key={to}>
      <Link to={to} aria-current={active(to) ? 'page' : undefined} className={`relative flex h-full flex-col items-center justify-center gap-1 text-[13px] font-medium leading-none ${FOCUS}`}>
        <span className={`flex h-8 w-12 items-center justify-center rounded-full ${active(to) ? 'bg-white text-basalte' : ''}`}><Icon className="h-[22px] w-[22px]" aria-hidden="true" /></span>{label}
        {count > 0 && <span className="absolute right-[12%] top-1 min-w-[20px] rounded-full bg-brique px-1 text-center text-[13px] font-bold leading-5 text-white">{count > 99 ? '99+' : count}<span className="sr-only"> à traiter</span></span>}
      </Link>
    </li>
  );

  return (
    <div className="min-h-screen bg-white font-texte text-[17px] leading-normal text-basalte dark:bg-gray-900 dark:text-white lg:grid lg:grid-cols-[276px_minmax(0,1fr)]">
      <aside className="hidden bg-sable dark:bg-gray-800 lg:block">
        <div className="sticky top-0 flex h-screen flex-col overflow-y-auto p-4">
          <Link to="/dashboard" className={`flex items-center gap-3.5 rounded-xl p-2 ${FOCUS}`}>
            <Avatar name={name} url={person?.avatar_url} className="h-14 w-14 rounded-[17px] text-[24px]" />
            <span className="min-w-0"><span className="block text-[15px] text-gris dark:text-gray-300">Mon espace</span><span className="block truncate font-titre text-[19px] font-bold leading-tight">{name}</span></span>
          </Link>
          <Link to="/products/new" className="mt-5 flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-brique font-semibold text-white transition-colors hover:bg-[#a33608] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-basalte dark:focus-visible:outline-white"><Plus className="h-5 w-5" strokeWidth={2.75} aria-hidden="true" />Publier une annonce</Link>
          <nav aria-label="Mon espace" className="mt-5"><ul className="grid grid-cols-1 gap-1">
            {link('/dashboard', 'Accueil', Home, false)}
            {link('/orders', 'Mes échanges', Repeat, false, waiting)}
            {link('/ma-boutique', 'Ma boutique', Store, false)}
            {extras(false)}
          </ul></nav>
          <div className="mt-auto pt-6">
            <Link to="/" className={`${ROW} justify-center border-2 border-basalte font-semibold hover:bg-galet dark:border-white dark:hover:bg-gray-700`}><LogOut className="h-5 w-5 flex-none" aria-hidden="true" />Quitter mon espace</Link>
            <p className="mt-2 text-center text-[15px] text-gris dark:text-gray-300">Retour au marché. Votre compte reste ouvert.</p>
          </div>
        </div>
      </aside>

      <div className="min-w-0 pb-[92px] lg:pb-0">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-[#dedbd4] bg-sable px-5 py-2.5 dark:border-gray-700 dark:bg-gray-800 lg:hidden">
          <Link to="/dashboard" className={`flex min-w-0 items-center gap-3 rounded-xl ${FOCUS}`}>
            <Avatar name={name} url={person?.avatar_url} className="h-11 w-11 rounded-[14px] text-[19px]" />
            <span className="min-w-0"><span className="block text-[14px] leading-tight text-gris dark:text-gray-300">Mon espace</span><span className="block truncate font-titre text-[18px] font-bold leading-tight">{name}</span></span>
          </Link>
          <Link to="/" aria-label="Quitter mon espace" className={`inline-flex min-h-[44px] flex-none items-center gap-2 rounded-xl border-2 border-basalte px-3.5 text-base font-semibold dark:border-white ${FOCUS}`}><LogOut className="h-5 w-5" aria-hidden="true" />Quitter</Link>
        </header>
        <main className="mx-auto max-w-[1160px] px-5 py-7 lg:px-10 lg:py-10">{children}</main>
      </div>

      {more && (
        <div id="plus-espace" className="fixed inset-x-0 bottom-[72px] z-40 max-h-[70vh] overflow-y-auto rounded-t-[22px] bg-basalte p-4 text-white shadow-[0_-20px_50px_rgba(0,0,0,.4)] lg:hidden">
          <ul className="grid grid-cols-1 gap-1">{extras(true)}<li><Link to="/" className={`${ROW} hover:bg-white/10`}><LogOut className="h-5 w-5 flex-none" aria-hidden="true" />Quitter mon espace</Link></li></ul>
        </div>
      )}
      <nav aria-label="Mon espace, téléphone" className="fixed inset-x-0 bottom-0 z-40 h-[72px] bg-basalte text-white lg:hidden">
        <ul className="mx-auto grid h-full max-w-[560px] grid-cols-5">
          {tab('/dashboard', 'Accueil', Home)}
          {tab('/orders', 'Échanges', Repeat, waiting)}
          <li>
            <Link to="/products/new" aria-current={active('/products/new') ? 'page' : undefined} className={`flex h-full flex-col items-center justify-center gap-1 text-[13px] font-bold leading-none ${FOCUS}`}>
              <span className="flex h-8 w-12 items-center justify-center rounded-full bg-brique"><Plus className="h-6 w-6" strokeWidth={2.75} aria-hidden="true" /></span>Publier
            </Link>
          </li>
          {tab('/ma-boutique', 'Boutique', Store)}
          <li>
            <button type="button" aria-expanded={more} aria-controls="plus-espace" onClick={() => setMore(!more)} className={`flex h-full w-full flex-col items-center justify-center gap-1 text-[13px] font-medium leading-none ${FOCUS}`}>
              <span className={`flex h-8 w-12 items-center justify-center rounded-full ${more ? 'bg-white/20' : ''}`}>{more ? <X className="h-[22px] w-[22px]" aria-hidden="true" /> : <Menu className="h-[22px] w-[22px]" aria-hidden="true" />}</span>Plus
            </button>
          </li>
        </ul>
      </nav>

      <AccountSettings open={settings} onClose={() => setSettings(false)} panel />
    </div>
  );
};

export default AccountShell;
