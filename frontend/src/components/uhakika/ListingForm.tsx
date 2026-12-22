import { FormEvent, ReactNode, useEffect, useState } from 'react';
import { Camera } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { CATEGORIES, guessCategory, storedCategory } from '../../utils/categories';
import { withProfile } from '../../utils/profile';
import { saveError } from '../../utils/saveErrors';
import { hasColumns } from '../../utils/columns';
import { cleanDetails, Details, FORMS, missingFields } from '../../utils/details';
import { uploadImage } from '../../utils/images';
import { whatsAppNumber } from '../../utils/listings';
import { useCached } from '../../utils/liveData';
import { NO_PLACE, Place } from '../../utils/places';
import { fetchShopOf, shopOfKey } from '../../utils/shops';
import { checkStock, STOCK_KEY } from '../../utils/stock';
import { canDeliver, DEFAULT_TERMS, Terms, termsOf, termsReady } from '../../utils/terms';
import DetailFields, { ErrorText, INPUT } from './DetailFields';
import { Dots, PageSkeleton } from './Loading';
import PlaceFields, { cleanPlace } from './PlaceFields';
import PriceFields, { EMPTY_PRICE, isPriceValid, Price, priceColumns } from './PriceFields';
import { QuantityField } from './StockActions';
import { SoonBadge } from './Badges';
import { BUTTON_MAIN, TITLE } from './styles';
import { choiceClass, ListingTerms } from './TermsFields';

export interface ListingDraft {
  category: string | null;
  title: string;
  description: string;
  condition: 'new' | 'used';
  answers: Details;
  price: Price;
  quantity: string;
  place: Place;
  /** Vide : comme la boutique. */
  terms: Terms | null;
  whatsapp: string;
  email: string;
  photo: string | null;
}

export const EMPTY_DRAFT: ListingDraft = {
  category: null, title: '', description: '', condition: 'new', answers: {}, price: EMPTY_PRICE, quantity: '1', place: NO_PLACE, terms: null, whatsapp: '', email: '', photo: null,
};

// Pas de livraison ni de panier : l'acheteur doit pouvoir écrire au vendeur.
const NEEDS_CONTACT = ['services', 'immobilier', 'auto'];
const numberKey = (userId: string) => `uhakika-whatsapp-${userId}`;

const Box = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="rounded-[18px] border border-[#e6e3dc] bg-white p-5 dark:border-gray-700 dark:bg-gray-800 sm:p-6">
    <h2 className={`${TITLE} mb-4 text-[22px] leading-tight`}>{title}</h2>
    {children}
  </section>
);

/** Formulaire d'annonce, pour publier et pour modifier. Les questions dépendent de la catégorie. */
const ListingForm = ({ initial, button, onSave }: {
  initial: ListingDraft; button: string; onSave: (columns: Record<string, unknown>) => Promise<void>;
}) => {
  const { user } = useAuth();
  const [draft, setDraft] = useState<ListingDraft>(() => {
    if (initial !== EMPTY_DRAFT) return initial;
    const known = (user?.user_metadata as { whatsapp?: string } | undefined)?.whatsapp;
    return { ...initial, whatsapp: localStorage.getItem(numberKey(user!.id)) ?? known ?? '' };
  });
  const [choosing, setChoosing] = useState(initial.category === null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState(initial.photo);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState('');

  const { data: hasStock } = useCached(STOCK_KEY, checkStock);
  const { data: shop } = useCached(shopOfKey(user!.id), () => fetchShopOf(user!.id));

  const set = (change: Partial<ListingDraft>) => setDraft((old) => ({ ...old, ...change }));
  const clear = (id: string) => setErrors(({ [id]: _, ...rest }) => rest);

  // Montre la première erreur, où qu'elle soit dans la page.
  useEffect(() => {
    if (!Object.keys(errors).length) return;
    const first = document.querySelector<HTMLElement>('main form [role=alert]');
    first?.parentElement?.scrollIntoView({ block: 'center' });
    first?.parentElement?.querySelector<HTMLElement>('input, textarea, button')?.focus({ preventScroll: true });
  }, [errors.at]);

  // Il faut savoir quelles questions la base accepte avant de les poser.
  if (hasStock === undefined) return <PageSkeleton />;

  const id = draft.category;
  const category = CATEGORIES.find((one) => one.id === id);
  const form = id ? FORMS[id] : null;
  const stored = id ? storedCategory(id) : '';
  const delivers = canDeliver(stored);
  const withDetails = hasColumns('details');
  // « Autres » garde son nom libre même sans les nouvelles colonnes.
  const asksDetails = withDetails || id === 'autres' || id === 'mode';
  const withPlace = hasColumns('place') && shop === null;
  const shopTerms = shop ? termsOf({ category: '' }, shop) : null;
  const guess = draft.title.trim().length > 3 ? guessCategory(draft.title) : null;
  const other = guess && guess !== id ? CATEGORIES.find((one) => one.id === guess) : null;
  const unit = typeof draft.answers.unite === 'string' ? draft.answers.unite : '';
  const priceLabel = draft.answers.offre === 'À louer' ? `Loyer${unit && ` par ${unit}`}` : unit ? `${id === 'services' ? 'Tarif' : 'Prix'} par ${unit}` : id === 'services' ? 'Tarif' : 'Prix';

  const chooseCategory = (next: string) => {
    // Les réponses communes, comme la marque, restent. Les autres sont retirées à l'enregistrement.
    set({ category: next });
    setChoosing(false);
    setErrors({});
  };

  const termColumns = () => {
    // La boutique n'a pas fini de charger : on n'écrit rien, l'annonce la suivra.
    if (!termsReady() || shop === undefined) return {};
    const terms = draft.terms ?? (shopTerms ? null : DEFAULT_TERMS);
    return terms ? { ...terms, delivery: terms.delivery && delivers } : { payments: null, delivery: false, delivery_fee_fc: null, delivery_area: null };
  };

  const check = (): Record<string, string> => {
    const found: Record<string, string> = {};
    if (asksDetails) missingFields(id!, draft.answers).forEach(({ id: field, kind }) => { found[field] = kind === 'choice' ? 'Choisissez une réponse.' : 'Répondez à cette question.'; });
    if (draft.title.trim().length < 3) found.titre = 'Écrivez un titre, par exemple le nom du produit.';
    if (!isPriceValid(draft.price)) found.prix = 'Écrivez un prix plus grand que zéro.';
    if (draft.whatsapp.trim() && !whatsAppNumber(draft.whatsapp)) found.whatsapp = 'Ce numéro est incomplet. Exemple : 099 123 45 67.';
    else if (NEEDS_CONTACT.includes(id!) && !draft.whatsapp.trim() && !draft.email.trim() && !shop?.whatsapp) found.whatsapp = 'Ajoutez un numéro WhatsApp ou un email pour que les clients vous écrivent.';
    if (draft.terms && !draft.terms.payments?.length) found.paiement = 'Choisissez au moins un moyen de paiement.';
    return found;
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!id || saving) return;
    setFailure('');
    const found = check();
    if (Object.keys(found).length) {
      setErrors({ ...found, at: String(Date.now()) });
      return;
    }
    setSaving(true);
    try {
      const answers = cleanDetails(id, draft.answers);
      const text = (key: string) => (typeof answers[key] === 'string' ? answers[key] as string : null);
      const columns = {
        title: draft.title.trim(),
        description: draft.description.trim(),
        category: id === 'autres' ? text('nature') : stored,
        condition: form!.condition ? draft.condition : null,
        ...priceColumns(draft.price),
        // Anciennes colonnes de la mode, encore lues par les pages.
        fashion_type: text('type') === 'Vêtement' && id === 'mode' ? 'habit' : text('type') === 'Chaussures' && id === 'mode' ? 'soulier' : null,
        size: text('taille'),
        shoe_number: text('pointure'),
        contact_whatsapp: draft.whatsapp.trim() || null,
        contact_email: draft.email.trim() || null,
        ...(withDetails && { details: answers }),
        ...termColumns(),
        ...(withPlace && cleanPlace(draft.place)),
        ...(hasStock && delivers && { quantity: Math.min(9999, Math.max(1, Math.round(Number(draft.quantity)) || 1)) }),
        ...(file && { image_url: await uploadImage(file) }),
      };
      await withProfile(user!, () => onSave(columns));
      if (draft.whatsapp.trim()) localStorage.setItem(numberKey(user!.id), draft.whatsapp.trim());
    } catch (error) {
      console.error('Annonce non enregistrée :', error);
      setFailure(`${saveError(error)} Vos réponses sont gardées sur cette page.`);
      setSaving(false);
    }
  };

  if (choosing || !category || !form) {
    return (
      <section>
        <h2 className={`${TITLE} text-[24px] leading-tight`}>Que vendez-vous ?</h2>
        <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {CATEGORIES.map(({ id: one, name, icon: Icon }) => (
            <li key={one}>
              <button type="button" aria-pressed={one === id} onClick={() => chooseCategory(one)} className="flex h-full min-h-[104px] w-full flex-col justify-between gap-3 rounded-[18px] border-2 border-transparent bg-sable p-4 text-left font-semibold leading-tight text-basalte transition-colors hover:bg-galet focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-brique aria-pressed:border-basalte dark:bg-gray-800 dark:text-white dark:hover:bg-gray-700 dark:aria-pressed:border-white">
                <Icon className="h-7 w-7 text-brique dark:text-[#ff9a6b]" aria-hidden="true" />{name}
              </button>
            </li>
          ))}
        </ul>
        {category && <button type="button" onClick={() => setChoosing(false)} className="mt-4 inline-flex min-h-[44px] items-center font-semibold underline underline-offset-4">Garder {category.name}</button>}
      </section>
    );
  }

  const Icon = category.icon;
  return (
    <form onSubmit={submit} noValidate className="grid gap-5">
      <div className="flex items-center gap-4 rounded-[18px] bg-sable p-4 dark:bg-gray-800">
        <Icon className="h-8 w-8 flex-none text-brique dark:text-[#ff9a6b]" aria-hidden="true" />
        <p className="min-w-0 flex-1 text-[19px] font-bold leading-tight">{category.name}</p>
        <button type="button" onClick={() => setChoosing(true)} className="inline-flex min-h-[44px] items-center font-semibold underline underline-offset-4">Changer</button>
      </div>

      <Box title="Photo">
        <label className="group relative flex min-h-[200px] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-[16px] bg-sable p-5 text-center focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-brique dark:bg-gray-900">
          <input type="file" accept="image/*" className="sr-only" onChange={(event) => { const next = event.target.files?.[0]; if (next) { setFile(next); setPreview(URL.createObjectURL(next)); } }} />
          {preview ? (
            <>
              <img src={preview} alt="Votre photo" className="max-h-[320px] w-full rounded-xl object-contain" />
              <span className="mt-3 font-semibold underline underline-offset-4">Changer la photo</span>
            </>
          ) : (
            <>
              <Camera className="h-9 w-9 text-brique dark:text-[#ff9a6b]" aria-hidden="true" />
              <span className="mt-3 text-[19px] font-bold">Ajouter une photo</span>
              <span className="mt-1 max-w-[38ch] opacity-80">{form.photo}</span>
            </>
          )}
        </label>
      </Box>

      <Box title={id === 'services' ? 'Votre service' : id === 'immobilier' ? 'Le bien' : 'Le produit'}>
        <div className="grid gap-6">
          <div>
            <label htmlFor="titre" className="block font-semibold">Titre</label>
            <input id="titre" value={draft.title} maxLength={90} onChange={(event) => { set({ title: event.target.value }); clear('titre'); }} placeholder={form.title} aria-invalid={Boolean(errors.titre)} aria-describedby={errors.titre ? 'titre-erreur' : undefined} className={INPUT} />
            {other && <p aria-live="polite" className="mt-1.5">Ce titre ressemble à « {other.name} ». <button type="button" onClick={() => chooseCategory(other.id)} className="inline-flex min-h-[44px] items-center font-semibold underline underline-offset-4">Changer de catégorie</button></p>}
            <ErrorText id="titre-erreur" text={errors.titre} />
          </div>
          {form.condition && (
            <fieldset>
              <legend className="font-semibold">État</legend>
              <div className="mt-2 flex gap-2">
                {(['new', 'used'] as const).map((one) => (
                  <label key={one} className={choiceClass(draft.condition === one)}>
                    <input type="radio" name="etat" checked={draft.condition === one} onChange={() => set({ condition: one })} className="sr-only" />{one === 'new' ? 'Neuf' : 'Occasion'}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          {asksDetails && <DetailFields category={id!} answers={draft.answers} errors={errors} onAnswer={(field, value) => { set({ answers: { ...draft.answers, [field]: value } }); clear(field); }} />}
          <div>
            <label htmlFor="description" className="block font-semibold">Description <span className="font-normal opacity-75">(facultatif)</span></label>
            <textarea id="description" rows={4} maxLength={2000} value={draft.description} onChange={(event) => set({ description: event.target.value })} placeholder={form.about} className={`${INPUT} py-3`} />
          </div>
        </div>
      </Box>

      <Box title={draft.answers.offre === 'À louer' ? 'Loyer' : id === 'services' ? 'Tarif' : 'Prix'}>
        <div>
          <PriceFields value={draft.price} onChange={(price) => { set({ price }); clear('prix'); }} dollars={hasColumns('usd')} label={priceLabel} />
          <ErrorText id="prix-erreur" text={errors.prix} />
        </div>
      </Box>

      {hasStock && delivers && <QuantityField value={draft.quantity} onChange={(quantity) => set({ quantity })} />}

      {withPlace && <Box title="Lieu"><PlaceFields value={draft.place} onChange={(place) => set({ place })} label={id === 'immobilier' ? 'Où se trouve le bien ?' : id === 'services' ? 'Où peut-on vous trouver ?' : undefined} /></Box>}

      {termsReady() && shop !== undefined && (
        <div>
          <ListingTerms value={draft.terms} onChange={(terms) => { set({ terms }); clear('paiement'); }} shop={shopTerms} delivery={delivers} />
          <ErrorText id="paiement-erreur" text={errors.paiement} />
          <p className="mt-3 flex flex-wrap items-center gap-2 px-1 text-[15px]"><SoonBadge />Paiement protégé sur Cardano</p>
        </div>
      )}

      <Box title="Contact">
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="whatsapp" className="block font-semibold">Numéro WhatsApp</label>
            <input id="whatsapp" type="tel" autoComplete="tel" value={draft.whatsapp} onChange={(event) => { set({ whatsapp: event.target.value }); clear('whatsapp'); }} placeholder="099 123 45 67" aria-invalid={Boolean(errors.whatsapp)} aria-describedby={errors.whatsapp ? 'whatsapp-erreur' : undefined} className={INPUT} />
            <ErrorText id="whatsapp-erreur" text={errors.whatsapp} />
            {!errors.whatsapp && <p className="mt-1.5 text-[15px] opacity-80">{shop?.whatsapp ? 'Vide : le numéro de votre boutique.' : 'Les acheteurs vous écrivent directement. Tout le monde peut voir ce numéro.'}</p>}
          </div>
          <div>
            <label htmlFor="contact-email" className="block font-semibold">Email <span className="font-normal opacity-75">(facultatif)</span></label>
            <input id="contact-email" type="email" value={draft.email} onChange={(event) => { set({ email: event.target.value }); clear('whatsapp'); }} placeholder="nom@exemple.com" className={INPUT} />
          </div>
        </div>
      </Box>

      {failure && <p role="alert" className="rounded-[14px] bg-sable p-4 font-semibold text-basalte">{failure}</p>}
      <button type="submit" disabled={saving} className={`${BUTTON_MAIN} w-full disabled:opacity-60`}>{saving ? <><Dots /><span className="ml-2">Enregistrement</span></> : button}</button>
    </form>
  );
};

export default ListingForm;
