import React, { lazy, Suspense, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Navbar from "./Navbar";
import AccountShell, { isAccountPath } from "./uhakika/AccountShell";
import { BottomBar } from "./uhakika/MobileNav";
import { SiteFooter } from "./uhakika/SiteChrome";

const CardanoChatBot = lazy(() => import("./CardanoChatBot"));

const Layout = ({ children }: { children: React.ReactNode }) => {
  // L'assistant répond sur Cardano : il accompagne seulement les pages de démonstration.
  const { pathname } = useLocation();
  const { user } = useAuth();
  const isCardanoPage = pathname.endsWith("/cardano");

  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  if (user && isAccountPath(pathname)) return <AccountShell>{children}</AccountShell>;

  return (
    <div className="min-h-screen bg-white font-texte dark:bg-gray-900 flex flex-col transition-colors">
      <Navbar />
      <main className="flex-grow container mx-auto max-w-[1280px] px-5 py-9">
        {children}
      </main>
      <SiteFooter />
      <BottomBar />
      {isCardanoPage && <Suspense fallback={null}><CardanoChatBot /></Suspense>}
    </div>
  );
};

export default Layout;
