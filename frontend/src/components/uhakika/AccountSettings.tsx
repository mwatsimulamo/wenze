import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import { X } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useBlockchain } from "../../context/BlockchainContext";
import { useLanguage } from "../../context/LanguageContext";
import { useTheme } from "../../context/ThemeContext";
import { supabase } from "../../lib/supabase";
import ExchangeOperators from "../ExchangeOperators";
import WalletModal, { WalletData } from "../WalletModal";
import { SoonBadge } from "./Badges";

const PANEL_BUTTON = "inline-flex min-h-[48px] items-center justify-center rounded-xl border-2 px-4 font-semibold";
const pressed = (on: boolean) => `${PANEL_BUTTON} ${on ? "border-white bg-white text-basalte" : "border-[#85817a] hover:border-white"}`;

/** Langue, thème, déconnexion et wallet. `panel` : fenêtre à droite de l'écran ; sinon, contenu à placer dans un menu. */
const AccountSettings = ({ open, onClose, panel = false }: { open: boolean; onClose: () => void; panel?: boolean }) => {
  const { user, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { language, setLanguage } = useLanguage();
  const { wallet: connectedWallet, connectWallet, disconnectWallet } = useBlockchain();
  const navigate = useNavigate();
  const [isWalletModalOpen, setIsWalletModalOpen] = useState(false);
  const [showExchange, setShowExchange] = useState(false);
  const [addressCopied, setAddressCopied] = useState(false);
  const box = useRef<HTMLDialogElement>(null);

  useEffect(() => { if (panel && open && !box.current?.open) box.current?.showModal(); }, [panel, open]);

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

  const content = (
        <div className={`mx-auto grid max-w-[1240px] gap-9 ${panel ? "" : "md:grid-cols-2"}`}>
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
                <button type="button" onClick={() => { onClose(); setIsWalletModalOpen(true); }} className={pressed(false)}>Connecter un wallet</button>
              )}
              <button type="button" onClick={() => { onClose(); setShowExchange(true); }} className={pressed(false)}>Échanger ADA et FC</button>
              <Link to="/leaderboard" className={pressed(false)}>Points WZP</Link>
              <Link to="/cardano" className={pressed(false)}>Voir la démonstration</Link>
            </div>
          </section>
        </div>
  );

  return (
    <>
      {open && !panel && content}
      {open && panel && (
        <dialog ref={box} aria-label="Réglages" onClose={onClose} onClick={(event) => { if (event.target === box.current) onClose(); }} className="menu-mobile m-0 ml-auto h-dvh max-h-none w-[min(100%,440px)] max-w-none overflow-y-auto overscroll-contain bg-basalte p-0 font-texte text-[17px] leading-normal text-white backdrop:bg-basalte/60">
          <div className="px-6 pb-10 pt-4">
            <div className="mb-4 flex justify-end"><button type="button" onClick={onClose} className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-white/[.14] px-3.5 font-semibold"><X className="h-5 w-5" aria-hidden="true" />Fermer</button></div>
            {content}
          </div>
        </dialog>
      )}
      {/* Hors de l'en-tête et des barres fixes, qui passeraient par-dessus. */}
      {createPortal(
        <>
          <WalletModal isOpen={isWalletModalOpen} onClose={() => setIsWalletModalOpen(false)} onConnect={handleWalletConnect} />
          <ExchangeOperators variant="card" externalOpen={showExchange} onExternalOpenChange={setShowExchange} />
        </>, document.body)}
    </>
  );
};

export default AccountSettings;
