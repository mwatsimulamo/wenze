import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CardsSkeleton } from '../components/uhakika/Loading';
import ListingCard from '../components/uhakika/ListingCard';
import { SoonBadge } from '../components/uhakika/Badges';
import { BUTTON_MAIN, GRID, H2, SECTION, TITLE, WRAP } from '../components/uhakika/styles';
import { fetchDemos, Listing } from '../utils/listings';

const STEPS = [
  { title: 'L’acheteur bloque les ADA', text: 'Un contrat sur Cardano les garde. Uhakika ne peut pas les prendre.' },
  { title: 'Le vendeur remet le produit', text: 'L’acheteur vérifie tout avant de confirmer.' },
  { title: 'L’acheteur libère le paiement', text: 'Les ADA partent vers le vendeur. Sans confirmation, l’acheteur peut être remboursé après la date limite.' },
];

const CardanoOption = () => {
  const [demos, setDemos] = useState<Listing[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    document.title = 'Paiement protégé sur Cardano, Uhakika';
    fetchDemos()
      .then(setDemos)
      .catch((error) => {
        console.error('Chargement des démonstrations impossible :', error);
        setFailed(true);
      });
  }, []);

  return (
    <>
      <section className={SECTION}>
        <div className={WRAP}>
          <p className="mb-4"><SoonBadge className="!px-3 !py-1 !text-[16px]" /></p>
          <h1 className={`${TITLE} max-w-[18ch] text-[clamp(36px,4.2vw,54px)] leading-[1.05]`}>Le paiement protégé sur Cardano</h1>
          <p className="mt-5 max-w-[60ch] text-[19px]">
            Cette option arrive bientôt. Vous pouvez déjà l’essayer, sans argent réel. Vous n’en avez pas besoin pour acheter ou vendre sur Uhakika.
          </p>
          <p className="mt-5 max-w-[60ch] rounded-2xl bg-sable p-5 font-semibold">
            La démonstration utilise des ADA de test, qui ne valent rien. Ne remettez jamais un vrai produit contre ces ADA.
          </p>
          <ol className="mt-10 grid grid-cols-[repeat(auto-fit,minmax(min(100%,240px),1fr))] gap-7">
            {STEPS.map((step, i) => (
              <li key={step.title} className="border-t-[3px] border-basalte pt-4">
                <h2 className={`${TITLE} text-[23px] leading-tight`}>{i + 1}. {step.title}</h2>
                <p className="mt-2.5 text-gris">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className={`${SECTION} bg-galet`}>
        <div className={WRAP}>
          <h2 className={H2}>Essayer la démonstration</h2>
          <p className="mt-4 max-w-[60ch]">
            Il faut un wallet Cardano réglé sur le réseau de test Preprod. Pour créer une annonce de démonstration, commencez son titre par « Démo ».
          </p>
          {failed ? (
            <p role="alert" className="mt-6">Les démonstrations ne se chargent pas. Vérifiez votre connexion, puis rechargez la page.</p>
          ) : demos === null ? (
            <div className="mt-8"><CardsSkeleton count={4} /></div>
          ) : demos.length > 0 ? (
            <div className={`${GRID} mt-8`}>
              {demos.map((demo) => <ListingCard key={demo.id} listing={demo} to={`/annonces/${demo.id}/cardano`} />)}
            </div>
          ) : (
            <p className="mt-6 font-semibold">Aucune annonce de démonstration pour le moment.</p>
          )}
          <Link to="/products/new" className={`${BUTTON_MAIN} mt-8`}>Créer une démonstration</Link>
        </div>
      </section>
    </>
  );
};

export default CardanoOption;
