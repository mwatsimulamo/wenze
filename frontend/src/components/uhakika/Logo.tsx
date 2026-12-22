const MARK = 'M14 25V35C14 46 20 52 28 52C37 52 42 46 45 37L54 11';

/** Le U de Uhakika, qui est aussi une coche. Prend la couleur du texte. */
export const Mark = ({ className = '' }: { className?: string }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <path d={MARK} fill="none" stroke="currentColor" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const Logo = ({ onDark = false }: { onDark?: boolean }) => (
  <span className={`inline-flex items-center gap-1.5 font-titre text-[28px] font-bold leading-none tracking-tight ${onDark ? 'text-white' : 'text-basalte'}`}>
    <Mark className={`h-8 w-8 ${onDark ? 'text-verifie-clair' : 'text-verifie-texte'}`} />
    Uhakika
  </span>
);

export default Logo;
