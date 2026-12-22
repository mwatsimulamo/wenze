const MARK = 'M14 25V35C14 46 20 52 28 52C37 52 42 46 45 37L54 11';

/** Le U de Uhakika, qui est aussi une coche. Le vert reste réservé aux contrôles réussis. */
export const Mark = ({ className = '' }: { className?: string }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <path d={MARK} fill="none" stroke="currentColor" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const Logo = ({ onDark = false }: { onDark?: boolean }) => (
  <span className={`inline-flex items-center gap-2.5 font-titre text-[25px] font-extrabold leading-none tracking-tight ${onDark ? 'text-white' : 'text-basalte'}`}>
    <span className="flex h-9 w-9 flex-none items-center justify-center rounded-[11px] bg-brique text-white"><Mark className="h-[26px] w-[26px]" /></span>
    Uhakika
  </span>
);

export default Logo;
