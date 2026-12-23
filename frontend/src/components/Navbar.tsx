import { useState, useEffect, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Settings2 } from "lucide-react";
import { CategoryBar, NAV_BAR, NAV_LINK, TopBar } from "./uhakika/SiteChrome";
import AccountSettings from "./uhakika/AccountSettings";
import { useIsAdmin } from "../hooks/useIsAdmin";
import { useOrderAlerts } from "../hooks/useOrderAlerts";

/** Haut de page du compte : le même que le marché, avec les liens de la personne et ses réglages. */
const Navbar = () => {
  const { user } = useAuth();
  const admin = useIsAdmin(user?.id);
  const [open, setOpen] = useState(false);
  const notificationCount = useOrderAlerts();
  const header = useRef<HTMLElement>(null);
  const { pathname } = useLocation();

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

  const links = [
    { to: "/dashboard", name: "Mon espace" },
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
              <nav aria-label="Mon espace" className="min-w-0 flex-1">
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

        <div id="reglages" className={user && open ? "absolute inset-x-0 top-full max-h-[75vh] overflow-y-auto border-t border-[#3a3835] bg-basalte px-5 py-6 text-[17px] shadow-[0_24px_40px_rgba(0,0,0,.35)] lg:px-16" : "hidden"}>
          <AccountSettings open={Boolean(user) && open} onClose={() => setOpen(false)} />
        </div>
      </header>
    </>
  );
};

export default Navbar;
