import React, { lazy, Suspense, useEffect } from "react";
import { useLocation } from "react-router-dom";
import Navbar from "./Navbar";
import Footer from "./Footer";
import SearchBox from "./uhakika/SearchBox";

const CardanoChatBot = lazy(() => import("./CardanoChatBot"));

const Layout = ({ children }: { children: React.ReactNode }) => {
  // L'assistant répond sur Cardano : il accompagne seulement les pages de démonstration.
  const { pathname } = useLocation();
  const isCardanoPage = pathname.endsWith("/cardano");

  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  return (
    <div className="min-h-screen bg-gray-50/50 dark:bg-gray-900 flex flex-col transition-colors">
      <Navbar />
      <div className="bg-basalte px-4 py-3 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-[1240px]"><SearchBox /></div>
      </div>
      <main className="flex-grow container mx-auto px-4 py-8 max-w-7xl">
        {children}
      </main>
      <Footer />
      {isCardanoPage && <Suspense fallback={null}><CardanoChatBot /></Suspense>}
    </div>
  );
};

export default Layout;
