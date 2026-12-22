import { Coins, MapPin } from 'lucide-react';

export const CryptoBadge = ({ className = '' }: { className?: string }) => (
  <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-basalte px-2 py-1 text-[13px] sm:gap-1.5 sm:px-2.5 sm:text-[14px] font-semibold text-white ${className}`}><Coins className="h-4 w-4 flex-none" aria-hidden="true" />Crypto acceptée</span>
);

/** Fonction gardée, mais pas encore ouverte à tous. */
export const SoonBadge = ({ className = '' }: { className?: string }) => (
  <span className={`inline-flex items-center whitespace-nowrap rounded-lg bg-galet px-2 py-0.5 text-[13px] font-semibold text-basalte ${className}`}>Bientôt</span>
);

export const MarketLine = ({ market, className = '' }: { market: string; className?: string }) => (
  <span className={`flex min-w-0 items-center gap-1.5 text-[15px] font-semibold ${className}`}><MapPin className="h-[18px] w-[18px] flex-none text-brique" aria-hidden="true" /><span className="truncate">{market}</span></span>
);
