import React from "react";
import { useLocation } from "react-router-dom";
import Navbar from "./Navbar";
import Footer from "./Footer";
import CardanoChatBot from "./CardanoChatBot";

const Layout = ({ children }: { children: React.ReactNode }) => {
  // L'assistant répond sur Cardano : il accompagne seulement les pages de démonstration.
  const isCardanoPage = useLocation().pathname.endsWith("/cardano");

  return (
    <div className="min-h-screen bg-gray-50/50 dark:bg-gray-900 flex flex-col transition-colors">
      <Navbar />
      <main className="flex-grow container mx-auto px-4 py-8 max-w-7xl">
        {children}
      </main>
      <Footer />
      {isCardanoPage && <CardanoChatBot />}
    </div>
  );
};

export default Layout;
