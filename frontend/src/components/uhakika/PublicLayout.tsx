import { Suspense, useEffect } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { takeReturn } from '../../utils/returnTo';
import { PageSkeleton } from './Loading';
import { BottomBar } from './MobileNav';
import { CategoryBar, SiteFooter, TopBar } from './SiteChrome';

/** Mise en page des pages publiques : accueil, annonces et option Cardano. */
const PublicLayout = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { pathname, hash } = useLocation();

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
        <TopBar />
        <CategoryBar />
      </header>

      <main className="flex-grow">
        <Suspense fallback={<PageSkeleton />}><Outlet /></Suspense>
      </main>

      <SiteFooter />
      <BottomBar />
    </div>
  );
};

export default PublicLayout;
