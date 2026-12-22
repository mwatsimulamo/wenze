import { Suspense, useEffect } from 'react';
import { Link, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { CATEGORIES } from '../../utils/categories';
import { takeReturn, useReturnState } from '../../utils/returnTo';
import { PageSkeleton } from './Loading';
import Logo from './Logo';
import SearchBox from './SearchBox';

const NAV_LINK = 'inline-flex min-h-[44px] items-center font-medium underline-offset-4 hover:underline';

/** Mise en page des pages publiques : accueil, annonces et option Cardano. */
const PublicLayout = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const returnState = useReturnState();
  const { pathname, hash } = useLocation();
  const [params] = useSearchParams();
  const query = params.get('q') ?? '';
  const current = pathname === '/annonces' ? params.get('categorie') : null;

  useEffect(() => {
    const target = hash ? document.getElementById(hash.slice(1)) : null;
    if (target) target.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [pathname, hash]);

  // Retour de la connexion Google : on rouvre la page que la personne regardait.
  useEffect(() => {
    const path = user ? takeReturn() : null;
    if (path) navigate(path, { replace: true });
  }, [user, navigate]);

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-white font-texte text-[17px] leading-normal tracking-normal text-basalte">
      <header className="z-40 bg-basalte text-white lg:sticky lg:top-0">
        <div className="px-5 py-3 lg:px-16">
          <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-x-5 gap-y-3 md:flex-nowrap md:gap-x-8">
            <Link to="/" aria-label="Uhakika, accueil" className="mr-auto inline-flex min-h-[44px] items-center md:mr-0">
              <Logo onDark />
            </Link>
            <div className="order-last w-full md:order-none md:flex-1"><SearchBox key={query} initial={query} /></div>
            <nav aria-label="Menu principal" className="flex items-center gap-x-5 whitespace-nowrap text-base">
              <Link to="/products/new" className={NAV_LINK}>Vendre</Link>
              <Link to={user ? '/dashboard' : '/login'} state={user ? undefined : returnState} className={NAV_LINK}>{user ? 'Mon compte' : 'Connexion'}</Link>
            </nav>
          </div>
        </div>
        <nav aria-label="Catégories du marché" className="bg-[#232220] lg:px-16">
          <ul className="sans-barre mx-auto flex max-w-[1240px] gap-x-6 overflow-x-auto whitespace-nowrap px-5 text-[15px] lg:px-0">
            <li><Link to="/annonces" className={NAV_LINK}>Tout voir</Link></li>
            <li><Link to="/boutiques" className={NAV_LINK}>Boutiques</Link></li>
            {CATEGORIES.map(({ id, name }) => (
              <li key={id}><Link to={`/annonces?categorie=${id}`} aria-current={current === id ? 'page' : undefined} className={`${NAV_LINK} ${current === id ? 'underline decoration-brique decoration-[3px]' : ''}`}>{name}</Link></li>
            ))}
          </ul>
        </nav>
      </header>

      <main className="flex-grow">
        <Suspense fallback={<PageSkeleton />}><Outlet /></Suspense>
      </main>

      <footer className="bg-basalte px-5 py-9 text-white lg:px-16">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-x-8 gap-y-3">
          <Logo onDark />
          <nav aria-label="Pied de page" className="flex flex-wrap gap-x-6 text-base">
            <Link to="/annonces" className={NAV_LINK}>Annonces</Link>
            <Link to="/#controle" className={NAV_LINK}>Vérifier un produit</Link>
            <Link to="/products/new" className={NAV_LINK}>Vendre</Link>
            <Link to="/ma-boutique" className={NAV_LINK}>Ma boutique</Link>
            <Link to="/cardano" className={NAV_LINK}>Option Cardano</Link>
          </nav>
          <p className="text-[15px] text-[#c9c5bc]">Goma, République démocratique du Congo</p>
        </div>
      </footer>
    </div>
  );
};

export default PublicLayout;
