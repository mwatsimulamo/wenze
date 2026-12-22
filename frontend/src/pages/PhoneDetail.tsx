import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Check } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PhonePhoto } from '../components/uhakika/PhoneCard';
import { BUTTON_DARK, BUTTON_OUTLINE, H2, SECTION, TITLE, WRAP } from '../components/uhakika/styles';
import { PHONE_CHECKS } from '../utils/phoneChecks';
import { conditionLabel, fetchPhone, isPhone, Phone, phonePrice, sellerWhatsAppUrl } from '../utils/phones';

const Fact = ({ label, value }: { label: string; value: string }) => (
  <div className="flex justify-between gap-5 border-b border-[#cdd3d1] py-3.5">
    <dt className="text-gris">{label}</dt>
    <dd className="min-w-0 break-words text-right font-semibold">{value}</dd>
  </div>
);

const Message = ({ title, text }: { title: string; text: string }) => (
  <section className={SECTION}>
    <div className={WRAP}>
      <h1 className={`${TITLE} text-[36px] leading-tight`}>{title}</h1>
      <p className="mt-3">{text}</p>
      <Link to="/telephones" className={`${BUTTON_DARK} mt-6`}>Voir les téléphones</Link>
    </div>
  </section>
);

const CheckList = () => {
  const [done, setDone] = useState<boolean[]>(() => PHONE_CHECKS.map(() => false));
  const count = done.filter(Boolean).length;
  const ready = count === PHONE_CHECKS.length;

  return (
    <div className="min-w-0 flex-[1_1_320px]">
      <ul className="flex flex-col gap-2.5">
        {PHONE_CHECKS.map((check, i) => (
          <li key={check.title}>
            <button
              type="button"
              aria-pressed={done[i]}
              onClick={() => setDone(done.map((value, j) => (j === i ? !value : value)))}
              className={`flex w-full items-center gap-3.5 rounded-xl bg-white p-3.5 text-left focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-basalte ${done[i] ? 'shadow-[inset_0_0_0_2px_#0b8a4d]' : 'shadow-[inset_0_0_0_1px_#7a868b]'}`}
            >
              <span className={`flex h-[30px] w-[30px] flex-none items-center justify-center rounded-full ${done[i] ? 'bg-verifie text-white' : 'text-transparent shadow-[inset_0_0_0_2px_#7a868b]'}`}>
                <Check className="h-5 w-5" strokeWidth={3} aria-hidden="true" />
              </span>
              <span>
                <strong className="block font-semibold">{check.title}</strong>
                <span className="text-[15px] text-gris">{check.how}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p aria-live="polite" className="mt-4 font-semibold">
        {ready ? 'Les cinq points sont bons. Vous pouvez payer le vendeur.' : `${count} sur 5. Ne payez pas encore.`}
      </p>
    </div>
  );
};

const PhoneDetail = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const [phone, setPhone] = useState<Phone | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');

  useEffect(() => {
    let current = true;
    setState('loading');
    fetchPhone(id ?? '')
      .then((found) => {
        if (!current) return;
        const shown = found && isPhone(found) ? found : null;
        setPhone(shown);
        setState('ready');
        document.title = shown ? `${shown.title}, Uhakika` : 'Téléphone introuvable, Uhakika';
      })
      .catch((error) => {
        console.error('Chargement du téléphone impossible :', error);
        if (current) setState('failed');
      });
    return () => { current = false; };
  }, [id]);

  if (state === 'loading') return <p className={`${SECTION} text-gris`}>Chargement du téléphone…</p>;
  if (state === 'failed') return <Message title="L’annonce ne se charge pas" text="Vérifiez votre connexion, puis rechargez la page." />;
  if (!phone) return <Message title="Ce téléphone n’est plus en ligne" text="Il a peut-être été vendu ou retiré par le vendeur." />;

  const pageUrl = `${window.location.origin}/telephones/${phone.id}`;
  const isOwner = user?.id === phone.seller_id;
  const available = phone.status === 'available';
  const contactUrl = sellerWhatsAppUrl(phone, pageUrl);
  const shareUrl = `https://wa.me/?text=${encodeURIComponent(`${phone.title}, ${phonePrice(phone)}\n${pageUrl}`)}`;
  const sellerName = phone.seller?.full_name || phone.seller?.username || 'Voir le profil';

  return (
    <>
      <section className="px-5 pb-16 pt-8 lg:px-16">
        <div className={`${WRAP} flex flex-wrap items-start gap-x-16 gap-y-8`}>
          <PhonePhoto src={phone.image_url} alt={`Photo de l’annonce : ${phone.title}`} className="aspect-square min-w-0 flex-[1_1_320px]" />

          <div className="min-w-0 flex-[1_1_320px]">
            <h1 className={`${TITLE} break-words text-[clamp(36px,4.2vw,54px)] leading-[1.05]`}>{phone.title}</h1>
            <p className={`${TITLE} mt-3.5 text-[42px] leading-tight`}>{phonePrice(phone)}</p>
            {phone.price_type === 'negotiable' && <p className="text-gris">Prix à discuter</p>}

            <dl className="mt-6 border-t border-[#cdd3d1]">
              <Fact label="État" value={conditionLabel(phone)} />
              <div className="flex items-center justify-between gap-5 border-b border-[#cdd3d1]">
                <dt className="text-gris">Vendeur</dt>
                <dd className="min-w-0">
                  <Link to={`/seller/${phone.seller_id}`} className="inline-flex min-h-[52px] items-center break-words text-right font-semibold underline underline-offset-4">{sellerName}</Link>
                </dd>
              </div>
            </dl>

            <div className="mt-7 flex flex-wrap gap-3">
              {isOwner ? (
                <Link to={`/products/${phone.id}/edit`} className={`${BUTTON_DARK} flex-[1_1_220px]`}>Modifier mon annonce</Link>
              ) : available && contactUrl ? (
                <a href={contactUrl} target="_blank" rel="noopener noreferrer" className={`${BUTTON_DARK} flex-[1_1_220px]`}>Écrire au vendeur</a>
              ) : null}
              <a href={shareUrl} target="_blank" rel="noopener noreferrer" className={`${BUTTON_OUTLINE} flex-[1_1_220px]`}>Partager sur WhatsApp</a>
            </div>

            {!available ? (
              <p className="mt-4 font-semibold">Ce téléphone n’est plus disponible.</p>
            ) : !contactUrl ? (
              <p className="mt-4 font-medium">
                {isOwner
                  ? 'Ajoutez votre numéro WhatsApp à l’annonce pour que les acheteurs puissent vous écrire.'
                  : 'Le vendeur n’a pas encore indiqué de numéro WhatsApp.'}
              </p>
            ) : (
              !isOwner && <p className="mt-4 font-medium">Ne payez jamais avant d’avoir vu et vérifié le téléphone.</p>
            )}
          </div>
        </div>
      </section>

      {phone.description?.trim() && (
        <section className="px-5 pb-16 lg:px-16">
          <div className={WRAP}>
            <h2 className={`${TITLE} text-[30px] leading-tight`}>Le vendeur explique</h2>
            <p className="mt-3.5 max-w-[65ch] whitespace-pre-line break-words">{phone.description}</p>
          </div>
        </section>
      )}

      <section className={`${SECTION} bg-kivu`}>
        <div className={`${WRAP} flex flex-wrap items-start gap-x-[72px] gap-y-8`}>
          <div className="min-w-0 flex-[1_1_320px]">
            <h2 className={H2}>Le jour du rendez-vous</h2>
            <p className="mt-4 max-w-[40ch] text-[19px] text-[#3d4a50]">
              Ouvrez cette page devant le vendeur et cochez chaque point. S’il refuse un seul contrôle, n’achetez pas.
            </p>
          </div>
          <CheckList />
        </div>
      </section>
    </>
  );
};

export default PhoneDetail;
