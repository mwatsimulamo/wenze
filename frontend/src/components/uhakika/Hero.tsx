import { Link } from 'react-router-dom';
import { CATEGORIES } from '../../utils/categories';
import { BUTTON_MAIN, BUTTON_OUTLINE, TITLE } from './styles';

const { checks } = CATEGORIES.find(({ id }) => id === 'mode')!;

/** L'accueil : le cercle vert de la photo montre le produit que l'on vérifie avant de payer. */
const Hero = () => (
  <section className="accueil relative -mt-px overflow-x-clip text-basalte lg:flex lg:h-[clamp(520px,42vw,640px)] lg:items-center">
    <div className="relative z-10 px-5 pt-7 sm:pt-9 lg:pointer-events-none lg:w-full lg:px-16 lg:pt-0">
      <div className="mx-auto max-w-[1240px]">
        <div className="lg:pointer-events-auto lg:max-w-[min(34vw,500px)]">
          <h1 className={`${TITLE} text-[clamp(38px,10.6vw,48px)] sm:text-[clamp(40px,4.6vw,62px)] leading-[1.04]`}>
            <span className="whitespace-nowrap">Voyez-le,</span>{' '}
            <span className="whitespace-nowrap">vérifiez-le,</span>{' '}
            <span className="whitespace-nowrap">puis payez.</span>
          </h1>
          <p className="mt-3.5 max-w-[36ch] text-lg sm:mt-5 lg:text-xl">
            Tous les produits, près de chez vous.<span className="hidden sm:inline"> Rencontrez le vendeur, vérifiez, puis payez en cash ou par mobile money.</span><span className="sm:hidden"> Payez en cash ou par mobile money.</span>
          </p>
          <div className="mt-5 grid grid-cols-2 gap-3 sm:mt-7 sm:flex sm:flex-wrap">
            <Link to="/annonces" className={`${BUTTON_MAIN} !px-3 sm:!px-7`}><span className="sm:hidden">Acheter</span><span className="hidden sm:inline">Voir les annonces</span></Link>
            <Link to="/products/new" className={`${BUTTON_OUTLINE} !px-3 sm:!px-7`}><span className="sm:hidden">Vendre</span><span className="hidden sm:inline">Vendre un produit</span></Link>
          </div>
          <Link to="/annonces?q=chaussures%20moins%20de%2050%20000" className="mt-3 hidden min-h-[44px] items-center underline sm:inline-flex underline-offset-4">Essayez « chaussures moins de 50 000 »</Link>
        </div>
      </div>
    </div>

    <div className="relative -mt-16 aspect-[895/1120] sm:mt-0 sm:aspect-[16/9] lg:absolute lg:inset-y-0 lg:right-0 lg:mt-0">
      <picture>
        <source media="(min-width: 640px)" srcSet="/accueil-large.webp" width={1344} height={756} />
        <img
          src="/accueil-mobile.webp"
          width={895}
          height={1120}
          alt="Une femme examine une chaussure en cuir avant de l’acheter, entourée d’un sac, d’un casque, d’un fauteuil et d’autres produits."
          className="accueil-photo h-full w-full object-cover"
        />
      </picture>
      <a
        href="#controle"
        className="absolute bottom-[55%] left-5 rounded-xl bg-white/90 px-3 py-2.5 text-[14px] leading-snug shadow-[0_8px_30px_rgba(22,25,27,.10)] hover:bg-white focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-basalte sm:bottom-[64%] sm:left-auto sm:right-[43%] sm:px-4 sm:py-3 sm:text-[15px]"
      >
        <strong className="font-semibold">Avant de payer</strong>
        <ul className="mt-1.5 grid gap-1">
          {checks.map(({ title }) => (
            <li key={title} className="flex items-center gap-1.5 whitespace-nowrap">
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 flex-none">
                <circle cx="12" cy="12" r="12" fill="#0b8a4d" />
                <path d="M7 12.5l3.5 3.5L17 8.5" fill="none" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {title}
            </li>
          ))}
        </ul>
      </a>
    </div>
  </section>
);

export default Hero;
