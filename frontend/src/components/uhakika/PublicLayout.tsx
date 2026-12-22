import { Suspense, useEffect } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { PageSkeleton } from './Loading';
import Logo from './Logo';

const NAV_LINK = 'inline-flex min-h-[44px] items-center font-medium underline-offset-4 hover:underline';

/** Mise en page des pages publiques : accueil, annonces et option Cardano. */
const PublicLayout = () => {
  const { user } = useAuth();
  const { pathname, hash } = useLocation();

  useEffect(() => {
    const target = hash ? document.getElementById(hash.slice(1)) : null;
    if (target) target.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [pathname, hash]);

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-white font-texte text-[17px] leading-normal tracking-normal text-basalte">
      <header className="bg-basalte px-5 py-3 text-white lg:px-16">
        <div className="mx-auto flex max-w-[1160px] flex-wrap items-center justify-between gap-x-6">
          <Link to="/" aria-label="Uhakika, accueil" className="inline-flex min-h-[44px] items-center">
            <Logo onDark />
          </Link>
          <nav aria-label="Menu principal" className="order-last flex w-full flex-wrap items-center gap-x-6 text-base sm:order-none sm:ml-auto sm:w-auto">
            <Link to="/annonces" className={NAV_LINK}>Annonces</Link>
            <Link to="/#controle" className={NAV_LINK}>Vérifier</Link>
            <Link to="/products/new" className={NAV_LINK}>Vendre</Link>
          </nav>
          <Link to={user ? '/dashboard' : '/login'} className={`${NAV_LINK} text-base`}>{user ? 'Mon compte' : 'Connexion'}</Link>
        </div>
      </header>

      <main className="flex-grow">
        <Suspense fallback={<PageSkeleton />}><Outlet /></Suspense>
      </main>

      <footer className="bg-brume px-5 py-8 lg:px-16">
        <div className="mx-auto flex max-w-[1160px] flex-wrap items-center justify-between gap-x-8 gap-y-3">
          <Logo />
          <nav aria-label="Pied de page" className="flex flex-wrap gap-x-6 text-base">
            <Link to="/annonces" className={NAV_LINK}>Annonces</Link>
            <Link to="/products/new" className={NAV_LINK}>Vendre</Link>
            <Link to="/cardano" className={NAV_LINK}>Option Cardano</Link>
          </nav>
          <p className="text-[15px] text-gris">Goma, République démocratique du Congo</p>
        </div>
      </footer>
    </div>
  );
};

export default PublicLayout;
