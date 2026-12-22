import { GRID } from './styles';

const Block = ({ className }: { className: string }) => <div className={`squelette rounded-2xl ${className}`} />;

/** Points discrets, pour un bouton pendant l'envoi. */
export const Dots = () => (
  <span className="points" role="status">
    <i /><i /><i />
    <span className="sr-only">En cours</span>
  </span>
);

export const CardsSkeleton = ({ count = 8 }: { count?: number }) => (
  <div role="status" className={GRID}>
    <span className="sr-only">Chargement des annonces</span>
    {Array.from({ length: count }, (_, i) => (
      <div key={i}>
        <Block className="h-40 sm:h-60" />
        <Block className="mt-3 h-5 w-3/4 !rounded-md" />
        <Block className="mt-2.5 h-5 w-1/2 !rounded-md" />
      </div>
    ))}
  </div>
);

export const RowsSkeleton = ({ count = 3 }: { count?: number }) => (
  <div role="status" className="grid gap-3">
    <span className="sr-only">Chargement</span>
    {Array.from({ length: count }, (_, i) => <Block key={i} className="h-[92px]" />)}
  </div>
);

/** Aperçu d'une page entière : la forme arrive d'abord, le contenu ensuite. */
export const PageSkeleton = () => (
  <div role="status" className="apparait mx-auto w-full max-w-[1160px] px-5 py-10">
    <span className="sr-only">Chargement de la page</span>
    <Block className="h-11 w-2/3 max-w-[380px]" />
    <Block className="mt-4 h-5 w-1/2 max-w-[260px] !rounded-md" />
    <div className="mt-9 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      <Block className="h-52" />
      <Block className="h-52" />
      <Block className="hidden h-52 lg:block" />
    </div>
  </div>
);

/** Première ouverture : l'en-tête reste en place pendant que la page arrive. */
export const AppSkeleton = () => (
  <div className="min-h-screen bg-white dark:bg-gray-900">
    <div className="h-16 bg-basalte" />
    <PageSkeleton />
  </div>
);
