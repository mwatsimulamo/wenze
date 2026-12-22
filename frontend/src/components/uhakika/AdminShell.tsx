import { FormEvent, ReactNode, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Coins, ExternalLink, History, Home, LogOut, LucideIcon, Menu, Moon, Package, Search, Store, Sun, Users, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { SoonBadge } from './Badges';
import { Mark } from './Logo';

interface Item { to: string; name: string; icon: LucideIcon; soon?: boolean }
const MAIN: Item[] = [
  { to: '/admin', name: 'Accueil', icon: Home },
  { to: '/admin/annonces', name: 'Annonces', icon: Package },
  { to: '/admin/comptes', name: 'Comptes', icon: Users },
  { to: '/admin/boutiques', name: 'Boutiques', icon: Store },
];
const MORE: Item[] = [
  { to: '/admin/journal', name: 'Journal', icon: History },
  { to: '/admin/rewards', name: 'Récompenses', icon: Coins, soon: true },
];
const ROW = 'flex min-h-[48px] w-full items-center gap-3.5 rounded-xl px-3.5 text-left font-medium text-white transition-colors hover:bg-white/10 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-white';

const Count = ({ value }: { value: number }) => value > 0
  ? <span className="ml-auto rounded-full bg-brique px-2 text-[14px] font-bold leading-6 text-white">{value}<span className="sr-only"> à traiter</span></span> : null;

const Brand = () => (
  <Link to="/admin" className="inline-flex min-h-[44px] items-center gap-3 text-white">
    <span className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-brique"><Mark className="h-[26px] w-[26px]" /></span>
    <span className="font-titre text-[21px] font-extrabold leading-none tracking-tight">Uhakika <span className="font-medium text-[#c9c5bc]">admin</span></span>
  </Link>
);

const Links = ({ items, waiting }: { items: Item[]; waiting: number }) => {
  const { pathname } = useLocation();
  return <>{items.map(({ to, name, icon: Icon, soon }) => (
    <li key={to}>
      <Link to={to} aria-current={pathname === to ? 'page' : undefined} className={`${ROW} ${pathname === to ? 'bg-white/[.14]' : ''}`}>
        <Icon className="h-5 w-5 flex-none" aria-hidden="true" />{name}{soon && <SoonBadge />}{to === '/admin' && <Count value={waiting} />}
      </Link>
    </li>
  ))}</>;
};

const Tools = () => {
  const { user, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  return (
    <>
      <li><a href="/" target="_blank" rel="noopener" className={ROW}><ExternalLink className="h-5 w-5 flex-none" aria-hidden="true" />Voir le marché</a></li>
      <li><button type="button" onClick={toggleTheme} className={ROW}>{theme === 'dark' ? <Sun className="h-5 w-5 flex-none" aria-hidden="true" /> : <Moon className="h-5 w-5 flex-none" aria-hidden="true" />}{theme === 'dark' ? 'Fond clair' : 'Fond sombre'}</button></li>
      <li><button type="button" onClick={signOut} className={ROW}><LogOut className="h-5 w-5 flex-none" aria-hidden="true" />Se déconnecter</button></li>
      <li className="break-all px-3.5 pt-2 text-[15px] text-[#c9c5bc]">{user?.email}</li>
    </>
  );
};

const GlobalSearch = () => {
  const [params] = useSearchParams();
  const { pathname } = useLocation();
  const query = pathname === '/admin/recherche' ? params.get('q') ?? '' : '';
  const [text, setText] = useState(query);
  const navigate = useNavigate();
  useEffect(() => { setText(query); }, [query]);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (text.trim()) navigate(`/admin/recherche?q=${encodeURIComponent(text.trim())}`);
  };
  return (
    <form role="search" onSubmit={submit} className="relative min-w-0 flex-1">
      <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gris dark:text-gray-300" aria-hidden="true" />
      <input type="search" value={text} onChange={(event) => setText(event.target.value)} aria-label="Chercher une annonce, une personne ou une boutique" placeholder="Annonce, personne, boutique" className="min-h-[50px] w-full rounded-xl border-2 border-transparent bg-sable pl-12 pr-4 text-basalte placeholder:text-gris focus:border-basalte focus:outline-none dark:bg-gray-800 dark:text-white dark:placeholder:text-gray-300 dark:focus:border-white" />
    </form>
  );
};

/** Poste de travail de l'équipe : aucun élément du marché, tout sert à gérer le site. */
const AdminShell = ({ waiting, children }: { waiting: number; children: ReactNode }) => {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [open]);

  return (
    <div className="min-h-screen bg-white font-texte text-[17px] leading-normal text-basalte dark:bg-gray-900 dark:text-white lg:grid lg:grid-cols-[264px_minmax(0,1fr)]">
      <aside className="hidden bg-basalte lg:block">
        <div className="sticky top-0 flex h-screen flex-col overflow-y-auto p-4">
          <div className="px-2 py-1.5"><Brand /></div>
          <nav aria-label="Administration" className="mt-5"><ul className="grid grid-cols-1 gap-1"><Links items={[...MAIN, ...MORE]} waiting={waiting} /></ul></nav>
          <ul className="mt-auto grid grid-cols-1 gap-1 pt-6"><Tools /></ul>
        </div>
      </aside>

      <div className="min-w-0 pb-[92px] lg:pb-0">
        <header className="flex items-center justify-between bg-basalte px-5 py-2.5 lg:hidden"><Brand /></header>
        <div className="sticky top-0 z-20 border-b border-[#dedbd4] bg-white px-5 py-3 dark:border-gray-700 dark:bg-gray-900 lg:px-0"><div className="mx-auto flex max-w-[1160px] lg:px-10"><GlobalSearch /></div></div>
        <main className="mx-auto max-w-[1160px] px-5 py-8 lg:px-10 lg:py-10">{children}</main>
      </div>

      {open && (
        <div id="plus-admin" className="fixed inset-x-0 bottom-[72px] z-30 max-h-[70vh] overflow-y-auto rounded-t-[22px] border-t border-[#3a3835] bg-basalte p-4 shadow-[0_-20px_50px_rgba(0,0,0,.4)] lg:hidden">
          <ul className="grid grid-cols-1 gap-1"><Links items={MORE} waiting={0} /><Tools /></ul>
        </div>
      )}
      <nav aria-label="Administration, téléphone" className="fixed inset-x-0 bottom-0 z-30 h-[72px] bg-basalte px-1 lg:hidden">
        <ul className="mx-auto grid h-full max-w-[560px] grid-cols-5">
          {MAIN.map(({ to, name, icon: Icon }) => (
            <li key={to}>
              <Link to={to} aria-current={pathname === to ? 'page' : undefined} className={`relative flex h-full flex-col items-center justify-center gap-1 text-[13px] font-medium text-white ${pathname === to ? '' : 'opacity-80'}`}>
                <span className={`flex h-8 w-14 items-center justify-center rounded-full ${pathname === to ? 'bg-brique' : ''}`}><Icon className="h-[22px] w-[22px]" aria-hidden="true" /></span>{name}
                {to === '/admin' && waiting > 0 && <span className="absolute right-[14%] top-1.5 min-w-[20px] rounded-full bg-white px-1 text-center text-[13px] font-bold leading-5 text-basalte">{waiting}<span className="sr-only"> à traiter</span></span>}
              </Link>
            </li>
          ))}
          <li>
            <button type="button" aria-expanded={open} aria-controls="plus-admin" onClick={() => setOpen(!open)} className="flex h-full w-full flex-col items-center justify-center gap-1 text-[13px] font-medium text-white">
              <span className={`flex h-8 w-14 items-center justify-center rounded-full ${open ? 'bg-white/20' : ''}`}>{open ? <X className="h-[22px] w-[22px]" aria-hidden="true" /> : <Menu className="h-[22px] w-[22px]" aria-hidden="true" />}</span>Plus
            </button>
          </li>
        </ul>
      </nav>
    </div>
  );
};

export default AdminShell;
