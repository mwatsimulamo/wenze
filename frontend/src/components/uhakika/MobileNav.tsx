import { ReactNode, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronRight, Home, LucideIcon, Menu, Plus, Search, Store, User, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useIsAdmin } from '../../hooks/useIsAdmin';
import { useCart } from '../../utils/cart';
import { CATEGORIES } from '../../utils/categories';
import { useReturnState } from '../../utils/returnTo';
import { SoonBadge } from './Badges';
import Logo from './Logo';
import { BUTTON_MAIN, TITLE } from './styles';

const FOCUS = 'focus-visible:outline focus-visible:outline-[3px] focus-visible:-outline-offset-2 focus-visible:outline-brique';

const Tab = ({ to, state, name, icon: Icon, active }: { to: string; state?: unknown; name: string; icon: LucideIcon; active: boolean }) => (
  <li>
    <Link to={to} state={state} aria-current={active ? 'page' : undefined} className={`relative flex h-full flex-col items-center justify-center gap-1 whitespace-nowrap text-[13px] leading-none ${FOCUS} ${active ? 'font-bold text-brique dark:text-[#ff8a4c]' : 'font-medium text-basalte dark:text-white'}`}>
      {active && <span aria-hidden="true" className="absolute top-0 h-[3px] w-9 rounded-b-full bg-brique dark:bg-[#ff8a4c]" />}
      <Icon className="h-6 w-6" strokeWidth={active ? 2.5 : 2} aria-hidden="true" />{name}
    </Link>
  </li>
);

/** Le clavier du téléphone laisse peu de place : la barre s'efface pendant la saisie. */
const useTyping = () => {
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const isField = (target: EventTarget | null) => target instanceof HTMLElement
      && target.matches('textarea, input:not([type=checkbox]):not([type=radio]):not([type=file]):not([type=button]):not([type=submit])');
    const enter = (event: FocusEvent) => setTyping(isField(event.target));
    const leave = (event: FocusEvent) => { if (!isField(event.relatedTarget)) setTyping(false); };
    document.addEventListener('focusin', enter);
    document.addEventListener('focusout', leave);
    return () => {
      document.removeEventListener('focusin', enter);
      document.removeEventListener('focusout', leave);
    };
  }, []);
  return typing;
};

/** Boutons du bas, sur téléphone seulement. « Vendre » reste au centre, sous le pouce. */
export const BottomBar = () => {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const returnState = useReturnState();
  const typing = useTyping();
  const inside = (...paths: string[]) => paths.some((path) => pathname === path || pathname.startsWith(`${path}/`));
  return (
    <nav aria-label="Navigation rapide" className={`fixed inset-x-0 bottom-0 z-40 h-[70px] border-t border-[#dedbd4] bg-white font-texte shadow-[0_-8px_28px_rgba(10,10,10,.10)] dark:border-gray-700 dark:bg-gray-900 md:hidden ${typing ? 'hidden' : ''}`}>
      <ul className="mx-auto grid h-full max-w-[560px] grid-cols-5">
        <Tab to="/" name="Accueil" icon={Home} active={pathname === '/'} />
        <Tab to="/annonces" name="Acheter" icon={Search} active={inside('/annonces')} />
        <li>
          <Link to="/products/new" aria-current={pathname === '/products/new' ? 'page' : undefined} className={`relative flex h-full flex-col items-center justify-end pb-[13px] text-[13px] font-bold leading-none text-basalte dark:text-white ${FOCUS}`}>
            <span className="absolute -top-5 flex h-[58px] w-[58px] items-center justify-center rounded-[20px] border-4 border-white bg-brique text-white shadow-[0_8px_20px_rgba(194,65,12,.35)] dark:border-gray-900"><Plus className="h-7 w-7" strokeWidth={2.75} aria-hidden="true" /></span>
            Vendre
          </Link>
        </li>
        <Tab to="/boutiques" name="Boutiques" icon={Store} active={inside('/boutiques', '/boutique')} />
        <Tab to={user ? '/dashboard' : '/login'} state={user ? undefined : returnState} name={user ? 'Espace' : 'Connexion'} icon={User} active={inside('/dashboard', '/profile', '/orders', '/ma-boutique', '/login')} />
      </ul>
    </nav>
  );
};

const Row = ({ to, onClose, children }: { to: string; onClose: () => void; children: ReactNode }) => (
  <li><Link to={to} onClick={onClose} className={`flex min-h-[54px] items-center gap-3 border-b border-[#e6e3dc] text-[18px] font-semibold ${FOCUS}`}>{children}<ChevronRight className="ml-auto h-5 w-5 flex-none text-gris" aria-hidden="true" /></Link></li>
);

const MenuPanel = ({ onClose }: { onClose: () => void }) => {
  const box = useRef<HTMLDialogElement>(null);
  const { user, signOut } = useAuth();
  const admin = useIsAdmin(user?.id);
  const inCart = useCart().length;
  const returnState = useReturnState();
  useEffect(() => {
    const dialog = box.current;
    // showModal garde le clavier et les lecteurs d'écran dans le menu.
    if (dialog && !dialog.open) dialog.showModal();
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = overflow; };
  }, []);

  return (
    <dialog ref={box} aria-label="Menu" onClose={onClose} onClick={(event) => { if (event.target === box.current) onClose(); }} className="menu-mobile m-0 whitespace-normal ml-auto h-dvh max-h-none w-[min(100%,420px)] max-w-none overflow-y-auto overscroll-contain bg-white p-0 font-texte text-[17px] leading-normal text-basalte backdrop:bg-basalte/60">
      <div className="sticky top-0 z-10 flex items-center justify-between bg-basalte px-5 py-3 text-white">
        <Logo onDark />
        <button type="button" onClick={onClose} className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-white/[.14] px-3.5 font-semibold"><X className="h-5 w-5" aria-hidden="true" />Fermer</button>
      </div>
      <div className="px-5 pb-10 pt-6">
        {!user && (
          <div className="mb-7 rounded-[20px] bg-sable p-5">
            <p className={`${TITLE} text-[22px] leading-tight`}>Vendez et suivez vos échanges</p>
            <Link to="/login" state={returnState} onClick={onClose} className={`${BUTTON_MAIN} mt-4 w-full`}>Se connecter</Link>
            <Link to="/signup" state={returnState} onClick={onClose} className="mt-2 flex min-h-[44px] items-center justify-center font-semibold underline underline-offset-4">Créer un compte gratuit</Link>
          </div>
        )}
        <h2 className={`${TITLE} text-[22px]`}>Catégories</h2>
        <CategoryGrid onChoose={onClose} className="mt-4" />
        <ul className="mt-8 border-t border-[#e6e3dc]">
          {user && <><Row to="/dashboard" onClose={onClose}>Mon espace</Row><Row to="/orders" onClose={onClose}>Mes échanges</Row></>}
          <Row to="/panier" onClose={onClose}>Mon panier{inCart > 0 && <span className="rounded-full bg-brique px-2 text-[14px] font-bold leading-6 text-white">{inCart}</span>}</Row>
          <Row to="/ma-boutique" onClose={onClose}>{user ? 'Ma boutique' : 'Ouvrir une boutique'}</Row>
          <Row to="/#controle" onClose={onClose}>Vérifier un produit</Row>
          <Row to="/cardano" onClose={onClose}>Cardano <SoonBadge /></Row>
          {admin && <Row to="/admin" onClose={onClose}>Administration</Row>}
        </ul>
        {user && <button type="button" onClick={() => { signOut(); onClose(); }} className="mt-3 inline-flex min-h-[48px] items-center font-semibold underline underline-offset-4">Se déconnecter</button>}
      </div>
    </dialog>
  );
};

export const MenuButton = () => {
  const [open, setOpen] = useState(false);
  const { pathname, search } = useLocation();
  useEffect(() => { setOpen(false); }, [pathname, search]);
  return (
    <>
      <button type="button" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)} className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-white/[.14] px-3.5 text-base font-semibold text-white hover:bg-white/20 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-white md:hidden">
        <Menu className="h-6 w-6" aria-hidden="true" />Menu
      </button>
      {open && <MenuPanel onClose={() => setOpen(false)} />}
    </>
  );
};

// Le trait d'union invisible dit où couper un mot trop long pour sa case.
const SHORT: Record<string, string> = { telephones: 'Télé\u00ADphones', ordinateurs: 'Ordi\u00ADnateurs', immobilier: 'Immo\u00ADbilier', electromenager: 'Électro\u00ADménager', beaute: 'Beauté', bricolage: 'Bricolage', auto: 'Auto, moto', electronique: 'Électro\u00ADnique' };

/** Toutes les catégories en icônes, pour choisir d'un coup de pouce. */
export const CategoryGrid = ({ onChoose, className = '' }: { onChoose?: () => void; className?: string }) => (
  <ul className={`grid grid-cols-4 gap-x-2 gap-y-4 ${className}`}>
    {CATEGORIES.map(({ id, name, icon: Icon }) => (
      <li key={id} className="min-w-0">
        <Link to={`/annonces?categorie=${id}`} onClick={onChoose} className="flex flex-col items-center gap-2 text-center focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-brique">
          <span className="flex h-[60px] w-[60px] items-center justify-center rounded-[20px] bg-sable text-basalte"><Icon className="h-7 w-7" aria-hidden="true" /></span>
          <span className="w-full text-[14px] font-medium leading-tight">{SHORT[id] ?? name}</span>
        </Link>
      </li>
    ))}
  </ul>
);
