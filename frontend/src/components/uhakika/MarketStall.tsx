import { ReactNode, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CATEGORIES } from '../../utils/categories';
import { TITLE } from './styles';

const DARK = '#0b0d0e';
const LAKE = '#2f5d73';
const DEEP = '#264c5f';
const PALE = '#cfe3ea';
const MIST = '#a9c9d5';
const LINE = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

// Chaque dessin est posé sur le bas d'un cadre de 160 × 130.
const ITEMS: { id: string; label: string; art: ReactNode }[] = [
  {
    id: 'electromenager', label: 'Frigo',
    art: (
      <>
        <rect x="46" y="6" width="68" height="120" rx="8" fill={PALE} />
        <path d="M94 6h12a8 8 0 0 1 8 8v104a8 8 0 0 1-8 8H94Z" fill={MIST} />
        <path d="M46 48h68" stroke={LAKE} strokeWidth="3" />
        <path d="M56 24v14M56 58v24" stroke={LAKE} strokeWidth="5" {...LINE} />
        <path d="M54 126v4M106 126v4" stroke={PALE} strokeWidth="6" />
      </>
    ),
  },
  {
    id: 'mode', label: 'Chemise',
    art: (
      <>
        <path d="M80 22c0-8 10-7 10-14 0-5-8-7-11-2" stroke={MIST} strokeWidth="4" {...LINE} />
        <path d="M62 24 80 40 98 24 136 44 124 72 110 66V126H50V66L36 72 24 44Z" fill="#fff" />
        <path d="M80 40v86" stroke={MIST} strokeWidth="3" />
        <path d="M62 24 80 40 66 52 54 29ZM98 24 80 40 94 52 106 29Z" fill={PALE} />
        <circle cx="80" cy="62" r="2.6" fill={LAKE} /><circle cx="80" cy="82" r="2.6" fill={LAKE} /><circle cx="80" cy="102" r="2.6" fill={LAKE} />
        <path d="M90 66h14v16l-7 5-7-5Z" fill={PALE} />
      </>
    ),
  },
  {
    id: 'auto', label: 'Moto',
    art: (
      <>
        <circle cx="34" cy="104" r="23" fill={DARK} stroke={MIST} strokeWidth="6" />
        <circle cx="126" cy="104" r="23" fill={DARK} stroke={MIST} strokeWidth="6" />
        <circle cx="34" cy="104" r="6" fill={PALE} /><circle cx="126" cy="104" r="6" fill={PALE} />
        <path d="M34 104 58 74H100L126 104M112 44l14 60M100 40h16" stroke={PALE} strokeWidth="6" {...LINE} />
        <path d="M58 88h38l-6 22H66Z" fill={LAKE} />
        <path d="M70 54h32l12 8-12 20H72Z" fill="#fff" />
        <path d="M22 60h46l6 14H48c-10 0-20-6-26-14Z" fill={DEEP} />
      </>
    ),
  },
  {
    id: 'aliments', label: 'Haricots',
    art: (
      <>
        <path d="M44 48C30 78 26 126 40 130H120C134 126 130 78 116 48Z" fill={MIST} />
        <path d="M94 48h22c14 30 18 78 4 82h-24c12-20 10-56-2-82Z" fill="#8fb5c4" />
        <ellipse cx="80" cy="46" rx="42" ry="14" fill={PALE} />
        <ellipse cx="80" cy="42" rx="34" ry="12" fill={DEEP} />
        {[[60, 40], [74, 34], [90, 36], [101, 42], [68, 46], [84, 45]].map(([x, y]) => (
          <ellipse key={`${x}`} cx={x} cy={y} rx="7" ry="4.5" fill="#fff" transform={`rotate(-20 ${x} ${y})`} />
        ))}
      </>
    ),
  },
  {
    id: 'telephones', label: 'Téléphone',
    art: (
      <>
        <rect x="52" y="18" width="56" height="112" rx="12" fill={PALE} />
        <rect x="57" y="23" width="46" height="102" rx="8" fill={LAKE} />
        <path d="M57 96 103 50V31a8 8 0 0 0-8-8H65a8 8 0 0 0-8 8Z" fill={DEEP} />
        <circle cx="80" cy="30" r="3" fill={DARK} />
        <path d="M70 118h20" stroke={PALE} strokeWidth="3.5" {...LINE} />
      </>
    ),
  },
  {
    id: 'ordinateurs', label: 'Ordinateur',
    art: (
      <>
        <rect x="28" y="36" width="104" height="74" rx="8" fill={PALE} />
        <rect x="35" y="43" width="90" height="60" rx="3" fill={LAKE} />
        <path d="M35 103 95 43h27a3 3 0 0 1 3 3v57Z" fill={DEEP} />
        <path d="M14 112h132l-6 14a6 6 0 0 1-6 4H26a6 6 0 0 1-6-4Z" fill="#fff" />
        <path d="M66 112h28v5H66Z" fill={MIST} />
      </>
    ),
  },
];

export const Volcano = () => (
  <svg aria-hidden="true" viewBox="0 0 1280 420" preserveAspectRatio="xMidYMax slice" className="absolute inset-x-0 bottom-0 h-[62%] w-full">
    <path d="M0 330C190 300 330 215 452 112L486 74C500 84 520 84 540 72L584 118C700 224 850 290 1280 318V420H0Z" fill="#24292c" />
    <path d="M452 112L486 74C500 84 520 84 540 72L584 118C640 170 700 210 770 240C660 236 560 200 512 120Z" fill="#2d3438" />
    <path d="M0 372C260 330 420 352 640 346C880 340 1040 300 1280 338V420H0Z" fill="#1c2022" />
  </svg>
);

const Seal = () => (
  <svg aria-hidden="true" viewBox="0 0 64 64" className="absolute right-1 top-1 h-9 w-9 sm:h-12 sm:w-12">
    <circle cx="32" cy="32" r="31" fill="#0b8a4d" />
    <circle cx="32" cy="32" r="26" fill="none" stroke="#fff" strokeWidth="1.8" />
    <path transform="translate(13 13) scale(.58)" d="M14 25V35C14 46 20 52 28 52C37 52 42 46 45 37L54 11" stroke="#fff" strokeWidth="11" {...LINE} />
  </svg>
);

/** L'étal : on touche un produit et on voit ce qu'il faut contrôler avant de payer. */
const MarketStall = () => {
  const [selected, setSelected] = useState(0);
  const [touched, setTouched] = useState(false);

  // L'étal se présente seul, jusqu'au premier geste de la personne.
  useEffect(() => {
    if (touched || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => setSelected((current) => (current + 1) % ITEMS.length), 3500);
    return () => window.clearInterval(timer);
  }, [touched]);

  const category = CATEGORIES.find(({ id }) => id === ITEMS[selected].id)!;

  return (
    <div className="mx-auto w-full max-w-[560px]" onPointerEnter={() => setTouched(true)} onFocus={() => setTouched(true)}>
      <div className="grid grid-cols-3 gap-y-4" role="group" aria-label="Que faut-il vérifier ? Choisissez un produit">
        {ITEMS.map(({ id, label, art }, i) => {
          const active = i === selected;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={active}
              onClick={() => { setTouched(true); setSelected(i); }}
              className="group relative min-w-0 rounded-t-xl focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-kivu"
            >
              <svg aria-hidden="true" viewBox="0 0 160 130" className={`mx-auto block w-[84%] transition-[transform,opacity] duration-300 motion-reduce:transition-none ${active ? '-translate-y-1' : 'opacity-70 group-hover:opacity-100'}`}>{art}</svg>
              {active && <Seal />}
              <span className={`block border-t-[6px] py-2 text-[15px] font-semibold ${active ? 'border-kivu text-white' : 'border-[#3d454a] text-[#b9c6ca]'}`}>{label}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-3 min-h-[212px] rounded-2xl bg-white p-5 text-basalte">
        <p className={`${TITLE} text-[21px] leading-tight`}>Avant de payer, vérifiez</p>
        <ul className="mt-3 grid gap-x-5 gap-y-2 sm:grid-cols-2">
          {category.checks.map(({ title }) => (
            <li key={title} className="flex items-center gap-2.5 text-base">
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 flex-none"><circle cx="12" cy="12" r="12" fill="#0b8a4d" /><path d="M7 12.5l3.5 3.5L17 8.5" stroke="#fff" strokeWidth="2.6" {...LINE} /></svg>
              {title}
            </li>
          ))}
        </ul>
        <Link to={`/annonces?categorie=${category.id}`} className="mt-2 inline-flex min-h-[44px] items-center font-semibold underline underline-offset-4">Voir : {category.name}</Link>
      </div>
    </div>
  );
};

export default MarketStall;
