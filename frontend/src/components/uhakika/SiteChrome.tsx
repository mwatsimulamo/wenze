import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { ShoppingBag } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../utils/cart';
import { CATEGORIES } from '../../utils/categories';
import { useReturnState } from '../../utils/returnTo';
import { SoonBadge } from './Badges';
import Logo from './Logo';
import { MenuButton } from './MobileNav';
import SearchBox from './SearchBox';

export const NAV_LINK = 'inline-flex min-h-[44px] items-center font-medium underline-offset-4 hover:underline';
export const NAV_BAR = 'sans-barre mx-auto flex max-w-[1240px] gap-x-6 overflow-x-auto whitespace-nowrap px-5 text-[15px] lg:px-0';

/** Haut de page, le même sur tout le site. Sur téléphone, « Vendre » et le compte sont dans la barre du bas. */
export const TopBar = () => {
  const { user } = useAuth();
  const inCart = useCart().length;
  const returnState = useReturnState();
  const [params] = useSearchParams();
  const query = params.get('q') ?? '';
  return (
    <div className="px-5 py-3 lg:px-16">
      <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-x-5 gap-y-3 md:flex-nowrap md:gap-x-8">
        <Link to="/" aria-label="Uhakika, accueil" className="mr-auto inline-flex min-h-[44px] items-center md:mr-0">
          <Logo onDark />
        </Link>
        <div className="order-last w-full md:order-none md:flex-1"><SearchBox key={query} initial={query} /></div>
        <nav aria-label="Menu principal" className="flex items-center gap-x-3.5 whitespace-nowrap text-base md:gap-x-5">
          <Link to="/products/new" className={`${NAV_LINK} !hidden md:!inline-flex`}>Vendre</Link>
          <Link to={user ? '/dashboard' : '/login'} state={user ? undefined : returnState} className={`${NAV_LINK} !hidden md:!inline-flex`}>{user ? 'Mon espace' : 'Connexion'}</Link>
          <Link to="/panier" aria-label={inCart ? `Panier, ${inCart} produit${inCart > 1 ? 's' : ''}` : 'Panier, vide'} className="relative inline-flex h-11 w-9 items-center justify-center">
            <ShoppingBag className="h-6 w-6" aria-hidden="true" />
            {inCart > 0 && <span aria-hidden="true" className="absolute -right-1 top-0 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-brique px-1 text-[13px] font-bold leading-none">{inCart}</span>}
          </Link>
          <MenuButton />
        </nav>
      </div>
    </div>
  );
};

/** Sur téléphone, seulement dans la liste : ailleurs, les catégories sont dans le menu. */
export const CategoryBar = () => {
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const current = pathname === '/annonces' ? params.get('categorie') : null;
  return (
    <nav aria-label="Catégories du marché" className={`bg-[#232220] lg:px-16 ${pathname === '/annonces' ? '' : 'hidden md:block'}`}>
      <ul className={NAV_BAR}>
        <li><Link to="/annonces" className={NAV_LINK}>Tout voir</Link></li>
        <li><Link to="/boutiques" className={NAV_LINK}>Boutiques</Link></li>
        {CATEGORIES.map(({ id, name }) => (
          <li key={id}><Link to={`/annonces?categorie=${id}`} aria-current={current === id ? 'page' : undefined} className={`${NAV_LINK} ${current === id ? 'underline decoration-brique decoration-[3px]' : ''}`}>{name}</Link></li>
        ))}
      </ul>
    </nav>
  );
};

export const SiteFooter = () => (
  <footer className="bg-basalte px-5 pb-[118px] pt-9 text-white md:pb-9 lg:px-16">
    <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-x-8 gap-y-3">
      <Logo onDark />
      <nav aria-label="Pied de page" className="flex flex-wrap gap-x-6 text-base">
        <Link to="/annonces" className={NAV_LINK}>Annonces</Link>
        <Link to="/#controle" className={NAV_LINK}>Vérifier un produit</Link>
        <Link to="/products/new" className={NAV_LINK}>Vendre</Link>
        <Link to="/ma-boutique" className={NAV_LINK}>Ma boutique</Link>
        <Link to="/cardano" className={`${NAV_LINK} gap-2`}>Cardano <SoonBadge /></Link>
        <Link to="/admin" className={NAV_LINK}>Espace admin</Link>
      </nav>
      <p className="text-[15px] text-[#c9c5bc]">Goma, République démocratique du Congo</p>
    </div>
  </footer>
);
