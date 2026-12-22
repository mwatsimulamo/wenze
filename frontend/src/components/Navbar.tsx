import { useState, useEffect, useCallback, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { useLanguage } from "../context/LanguageContext";
import { useBlockchain } from "../context/BlockchainContext";
import { supabase } from "../lib/supabase";
import { Settings2 } from "lucide-react";
import WalletModal, { WalletData } from "./WalletModal";
import { CategoryBar, NAV_BAR, NAV_LINK, TopBar } from "./uhakika/SiteChrome";
import { SoonBadge } from "./uhakika/Badges";
import ExchangeOperators from "./ExchangeOperators";
import { logger } from "../utils/logger";
import { useIsAdmin } from "../hooks/useIsAdmin";
import { useMessageNotifications } from "../hooks/useMessageNotifications";

const PANEL_BUTTON = "inline-flex min-h-[48px] items-center justify-center rounded-xl border-2 px-4 font-semibold";
const pressed = (on: boolean) => `${PANEL_BUTTON} ${on ? "border-white bg-white text-basalte" : "border-[#85817a] hover:border-white"}`;

/** Haut de page du compte : le même que le marché, avec les liens de la personne et ses réglages. */
const Navbar = () => {
  const { user, signOut } = useAuth();
  const admin = useIsAdmin(user?.id);
  const { theme, toggleTheme } = useTheme();
  const { language, setLanguage } = useLanguage();
  const { wallet: connectedWallet, connectWallet, disconnectWallet } = useBlockchain();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [isWalletModalOpen, setIsWalletModalOpen] = useState(false);
  const [showExchange, setShowExchange] = useState(false);
  const header = useRef<HTMLElement>(null);
  const { pathname } = useLocation();
  const [addressCopied, setAddressCopied] = useState(false);
  const [notificationCount, setNotificationCount] = useState(0);

  const fetchNotificationCount = useCallback(async () => {
    if (!user) return;

    try {
      // Récupérer uniquement les NOUVELLES commandes de l'utilisateur (acheteur ou vendeur)
      // Nouvelles = créées dans les dernières 24 heures
      const oneDayAgo = new Date();
      oneDayAgo.setHours(oneDayAgo.getHours() - 24);
      const oneDayAgoISO = oneDayAgo.toISOString();

      const { data: orders, error: ordersError } = await supabase
        .from("orders")
        .select(
          "id, buyer_id, seller_id, status, created_at, updated_at, order_mode, proposed_price, final_price, escrow_status"
        )
        .or(`buyer_id.eq.${user.id},seller_id.eq.${user.id}`)
        .neq("status", "completed")
        .neq("status", "disputed")
        .gte("created_at", oneDayAgoISO); // Uniquement les commandes créées dans les dernières 24h

      if (ordersError) {
        logger.error("Error fetching orders for notifications:", ordersError);
        return;
      }

      let count = 0;

      if (orders && orders.length > 0) {
        // Compter uniquement les NOUVELLES commandes nécessitant une action
        for (const order of orders) {
          const isBuyer = order.buyer_id === user.id;
          const isSeller = order.seller_id === user.id;

          // Pour le vendeur : uniquement les NOUVELLES commandes (créées dans les dernières 24h)
          if (isSeller) {
            // Nouvelle commande en attente
            if (order.status === "pending") {
              count++;
            }
            // Nouvelle commande payée (escrow ouvert)
            else if (order.status === "escrow_web2") {
              count++;
            }
            // Nouvelle négociation en attente d'acceptation par le vendeur
            else if (
              order.order_mode === "negotiation" &&
              order.proposed_price &&
              !order.final_price &&
              order.status === "pending"
            ) {
              count++;
            }
          }

          // Pour l'acheteur : commande confirmée (mais seulement si la commande est nouvelle)
          if (isBuyer) {
            if (order.status === "shipped") {
              count++;
            }
            // Négociation acceptée, paiement en attente (nouvelle)
            if (
              order.order_mode === "negotiation" &&
              order.final_price &&
              order.escrow_status !== "open" &&
              order.status === "pending"
            ) {
              count++;
            }
          }
        }
      }

      // Détecter si le compteur a augmenté (nouvelle notification)
      setNotificationCount(prevCount => {
        if (count > prevCount && prevCount > 0) {
          // Jouer un son de notification si le compteur augmente
          import('../utils/notificationSound').then(({ playNotificationSound, shouldPlayNotificationSound }) => {
            if (shouldPlayNotificationSound()) {
              playNotificationSound();
            }
          });
        }
        return count;
      });
    } catch (error) {
      logger.error("Error fetching notification count:", error);
    }
  }, [user]);

  // Écouter les nouveaux messages en temps réel (même si l'utilisateur n'est pas dans le chat)
  useMessageNotifications(user?.id);

  useEffect(() => {
    if (user) {
      fetchNotificationCount();
      // Polling toutes les 30 secondes pour les nouvelles notifications (optimisé)
      const interval = setInterval(() => {
        fetchNotificationCount();
      }, 30000);
      return () => clearInterval(interval);
    } else {
      setNotificationCount(0);
    }
  }, [user, fetchNotificationCount]);

  // Écouter l'événement pour ouvrir automatiquement le modal wallet
  useEffect(() => {
    const handleOpenWalletModal = () => {
      setIsWalletModalOpen(true);
    };

    window.addEventListener('open-wallet-modal', handleOpenWalletModal);
    return () => {
      window.removeEventListener('open-wallet-modal', handleOpenWalletModal);
    };
  }, []);

  // Le panneau se ferme en touchant ailleurs, avec Échap, ou en changeant de page.
  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const outside = (event: MouseEvent) => { if (!header.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  const handleWalletConnect = async (walletData: WalletData) => {
    connectWallet(walletData);
    
    // Sauvegarder automatiquement l'adresse wallet dans le profil
    if (user && walletData.addressBech32) {
      try {
        await supabase
          .from('profiles')
          .update({ wallet_address: walletData.addressBech32 })
          .eq('id', user.id);
        console.log('✅ Adresse wallet sauvegardée dans le profil');
      } catch (error) {
        console.warn('⚠️ Erreur lors de la sauvegarde de l\'adresse wallet:', error);
      }
    }
  };

  const copyWalletAddress = () => {
    if (connectedWallet?.addressBech32) {
      navigator.clipboard.writeText(connectedWallet.addressBech32);
      setAddressCopied(true);
      setTimeout(() => setAddressCopied(false), 2000);
    }
  };

  const handleDisconnectWallet = () => {
    disconnectWallet();
  };

  const handleSignOut = async () => {
    await signOut();
    disconnectWallet();
    navigate("/");
  };

  const formatAddress = (address: string) => {
    if (address.length > 16) {
      return `${address.slice(0, 6)}...${address.slice(-4)}`;
    }
    return address;
  };

  const links = [
    { to: "/dashboard", name: "Mon compte" },
    { to: "/orders", name: "Mes échanges", count: notificationCount },
    { to: "/ma-boutique", name: "Ma boutique" },
    { to: "/profile", name: "Mon profil" },
    ...(admin ? [{ to: "/admin", name: "Administration" }] : []),
  ];

  return (
    <>
      <header ref={header} className="relative z-40 bg-basalte font-texte text-white lg:sticky lg:top-0">
        <TopBar />
        {user ? (
          <div className="bg-[#232220] lg:px-16">
            <div className="mx-auto flex max-w-[1240px] items-center">
              <nav aria-label="Mon compte" className="min-w-0 flex-1">
                <ul className={NAV_BAR}>
                  {links.map(({ to, name, count }) => (
                    <li key={to}>
                      <Link to={to} aria-current={pathname === to ? "page" : undefined} className={`${NAV_LINK} gap-2 ${pathname === to ? "underline decoration-brique decoration-[3px]" : ""}`}>
                        {name}
                        {Boolean(count) && <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-brique px-1 text-[13px] font-bold leading-none">{count! > 99 ? "99+" : count}<span className="sr-only"> à traiter</span></span>}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
              <button type="button" aria-expanded={open} aria-controls="reglages" onClick={() => setOpen(!open)} className="inline-flex min-h-[44px] flex-none items-center gap-2 px-5 text-[15px] font-medium underline-offset-4 hover:underline lg:pr-0">
                <Settings2 className="h-5 w-5" aria-hidden="true" /><span className="sr-only sm:not-sr-only">Réglages</span>
              </button>
            </div>
          </div>
        ) : <CategoryBar />}

        {user && open && (
          <div id="reglages" className="absolute inset-x-0 top-full max-h-[75vh] overflow-y-auto border-t border-[#3a3835] bg-basalte px-5 py-6 text-[17px] shadow-[0_24px_40px_rgba(0,0,0,.35)] lg:px-16">
            <div className="mx-auto grid max-w-[1240px] gap-9 md:grid-cols-2">
              <section>
                <h2 className="font-titre text-[21px] font-bold">Réglages</h2>
                <div className="mt-4 flex flex-wrap gap-2.5" role="group" aria-label="Langue">
                  <button type="button" aria-pressed={language === "fr"} onClick={() => setLanguage("fr")} className={pressed(language === "fr")}>Français</button>
                  <button type="button" aria-pressed={language === "sw"} onClick={() => setLanguage("sw")} className={pressed(language === "sw")}>Kiswahili</button>
                </div>
                <div className="mt-3 flex flex-wrap gap-2.5">
                  <button type="button" onClick={toggleTheme} className={pressed(false)}>{theme === "dark" ? "Fond clair" : "Fond sombre"}</button>
                  <button type="button" onClick={handleSignOut} className={pressed(false)}>Se déconnecter</button>
                </div>
              </section>
              <section>
                <h2 className="flex items-center gap-3 font-titre text-[21px] font-bold">Cardano <SoonBadge /></h2>
                <p className="mt-1.5 text-[#c9c5bc]">En test. Vous n’en avez pas besoin pour acheter ou vendre.</p>
                {connectedWallet && (
                  <p className="mt-3">
                    <strong>{connectedWallet.name}</strong>, {connectedWallet.balance.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} ADA de test. {formatAddress(connectedWallet.addressBech32)}
                  </p>
                )}
                <div className="mt-4 flex flex-wrap gap-2.5">
                  {connectedWallet ? (
                    <>
                      <button type="button" onClick={copyWalletAddress} className={pressed(false)}>{addressCopied ? "Adresse copiée" : "Copier l’adresse"}</button>
                      <button type="button" onClick={handleDisconnectWallet} className={pressed(false)}>Déconnecter le wallet</button>
                    </>
                  ) : (
                    <button type="button" onClick={() => { setOpen(false); setIsWalletModalOpen(true); }} className={pressed(false)}>Connecter un wallet</button>
                  )}
                  <button type="button" onClick={() => { setOpen(false); setShowExchange(true); }} className={pressed(false)}>Échanger ADA et FC</button>
                  <Link to="/leaderboard" className={pressed(false)}>Points WZP</Link>
                  <Link to="/cardano" className={pressed(false)}>Voir la démonstration</Link>
                </div>
              </section>
            </div>
          </div>
        )}
      </header>

      <WalletModal
        isOpen={isWalletModalOpen}
        onClose={() => setIsWalletModalOpen(false)}
        onConnect={handleWalletConnect}
      />
      <ExchangeOperators variant="card" externalOpen={showExchange} onExternalOpenChange={setShowExchange} />
    </>
  );
};

export default Navbar;
