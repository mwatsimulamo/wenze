const POINTS = ['IMEI vérifié', 'Comptes retirés', 'Écran testé', 'Batterie testée', 'Appel réussi'];
const TICK = { fill: 'none', stroke: '#fff', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export const Volcano = () => (
  <svg aria-hidden="true" viewBox="0 0 1280 420" preserveAspectRatio="xMidYMax slice" className="absolute inset-x-0 bottom-0 h-[62%] w-full">
    <path d="M0 330C190 300 330 215 452 112L486 74C500 84 520 84 540 72L584 118C700 224 850 290 1280 318V420H0Z" fill="#24292c" />
    <path d="M452 112L486 74C500 84 520 84 540 72L584 118C640 170 700 210 770 240C660 236 560 200 512 120Z" fill="#2d3438" />
    <path d="M0 372C260 330 420 352 640 346C880 340 1040 300 1280 338V420H0Z" fill="#1c2022" />
  </svg>
);

const HeroPhone = () => (
  <svg role="img" aria-label="Un téléphone dont les cinq points de contrôle sont validés" viewBox="0 0 520 600" className="mx-auto block h-auto w-full max-w-[520px] font-texte">
    <path d="M150 560H470L520 600H90Z" fill="#0b0d0e" />
    <rect x="152" y="40" width="250" height="520" rx="42" fill="#050607" />
    <rect x="146" y="36" width="250" height="520" rx="42" fill="#3d454a" />
    <rect x="150" y="40" width="242" height="512" rx="38" fill="#0b0d0e" />
    <rect x="160" y="50" width="222" height="492" rx="29" fill="#fff" />
    <path d="M160 79a29 29 0 0 1 29-29H353a29 29 0 0 1 29 29V190H160Z" fill="#cfe3ea" />
    <circle cx="271" cy="68" r="6" fill="#0b0d0e" />
    <rect x="243" y="92" width="56" height="86" rx="11" fill="#2f5d73" />
    <path d="M271 92H288a11 11 0 0 1 11 11V167a11 11 0 0 1-11 11H271Z" fill="#264c5f" />
    <rect x="249" y="98" width="20" height="27" rx="7" fill="#16191b" />
    <circle cx="259" cy="106" r="4.5" fill="#6f95a6" />
    <circle cx="259" cy="117" r="4.5" fill="#6f95a6" />
    {POINTS.map((point, i) => (
      <g key={point} transform={`translate(0 ${i * 50})`}>
        <circle cx="206" cy="232" r="13" fill="#0b8a4d" />
        <path d="M200 232.5l4.5 4.5l8-9.5" strokeWidth="2.8" {...TICK} />
        <text x="230" y="238" fontSize="17" fontWeight="600" fill="#16191b">{point}</text>
      </g>
    ))}
    <rect x="178" y="474" width="186" height="46" rx="12" fill="#16191b" />
    <text x="271" y="503" textAnchor="middle" fontSize="17" fontWeight="600" fill="#fff">Payer le vendeur</text>
    <g transform="translate(398 150)">
      <circle cx="4" cy="8" r="80" fill="#050607" opacity=".45" />
      <circle r="80" fill="#0b8a4d" />
      <circle r="67" fill="none" stroke="#fff" strokeWidth="2.5" />
      <path transform="translate(-49 -46) scale(1.44)" d="M14 25V35C14 46 20 52 28 52C37 52 42 46 45 37L54 11" strokeWidth="11" {...TICK} />
    </g>
  </svg>
);

export default HeroPhone;
