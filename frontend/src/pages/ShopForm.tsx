import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, X } from 'lucide-react';
import { Dots, PageSkeleton } from '../components/uhakika/Loading';
import TermsFields from '../components/uhakika/TermsFields';
import PlaceFields, { cleanPlace } from '../components/uhakika/PlaceFields';
import { hasColumns } from '../utils/columns';
import { NO_PLACE, Place } from '../utils/places';
import { BUTTON_MAIN, BUTTON_OUTLINE, TITLE } from '../components/uhakika/styles';
import type { User } from '@supabase/supabase-js';
import { withProfile } from '../utils/profile';
import { saveError } from '../utils/saveErrors';
import { useAuth } from '../context/AuthContext';
import { uploadImage } from '../utils/images';
import { LISTINGS_KEY, whatsAppNumber } from '../utils/listings';
import { DEFAULT_TERMS, Terms, termsReady } from '../utils/terms';
import { forget, useCached } from '../utils/liveData';
import { cleanGroupUrl, fetchShopOf, saveShop, Shop, shopOfKey, SHOPS_KEY } from '../utils/shops';

const FIELD = 'mt-1.5 block min-h-[52px] w-full rounded-xl border-2 border-[#85817a] bg-white px-4 py-2.5 font-normal text-basalte placeholder:text-gris focus:border-basalte focus:outline-none';
const LABEL = 'block font-semibold';
const HINT = 'mt-1 text-[15px] text-gris';

/** Liste de lignes de texte : adresses ou téléphones. */
const Lines = ({ legend, hint, values, onChange, max, add, placeholder, type = 'text' }: {
  legend: string; hint?: string; values: string[]; onChange: (values: string[]) => void; max: number; add: string; placeholder: string; type?: string;
}) => (
  <fieldset>
    <legend className={LABEL}>{legend}</legend>
    {hint && <p className={HINT}>{hint}</p>}
    {values.map((value, i) => (
      <div key={i} className="mt-1.5 flex items-center gap-2">
        <input type={type} value={value} maxLength={type === 'tel' ? 20 : 150} aria-label={`${legend} ${i + 1}`} placeholder={placeholder} onChange={(event) => onChange(values.map((old, j) => (j === i ? event.target.value : old)))} className={`${FIELD} !mt-0`} />
        {values.length > 1 && <button type="button" aria-label={`Retirer la ligne ${i + 1}`} onClick={() => onChange(values.filter((_, j) => j !== i))} className="flex h-[52px] w-11 flex-none items-center justify-center rounded-xl hover:bg-sable"><X className="h-5 w-5" aria-hidden="true" /></button>}
      </div>
    ))}
    {values.length < max && <button type="button" onClick={() => onChange([...values, ''])} className="mt-1 inline-flex min-h-[44px] items-center gap-1.5 font-semibold underline underline-offset-4"><Plus className="h-5 w-5" aria-hidden="true" />{add}</button>}
  </fieldset>
);

const orOneEmpty = (values: string[] | undefined) => (values?.length ? values : ['']);
const filled = (values: string[]) => [...new Set(values.map((value) => value.trim()).filter(Boolean))];

const Form = ({ shop, user }: { shop: Shop | null; user: User }) => {
  const userId = user.id;
  const navigate = useNavigate();
  const [name, setName] = useState(shop?.name ?? '');
  const [description, setDescription] = useState(shop?.description ?? '');
  const [hours, setHours] = useState(shop?.hours ?? '');
  const [whatsapp, setWhatsapp] = useState(shop?.whatsapp ?? '');
  const [email, setEmail] = useState(shop?.email ?? '');
  const [addresses, setAddresses] = useState(orOneEmpty(shop?.addresses));
  const [phones, setPhones] = useState(orOneEmpty(shop?.phones));
  const [groups, setGroups] = useState(shop?.whatsapp_groups.length ? shop.whatsapp_groups : [{ name: '', url: '' }]);
  const [logo, setLogo] = useState<{ file: File; url: string } | null>(null);
  const [terms, setTerms] = useState<Terms>(shop?.payments
    ? { payments: shop.payments, delivery: shop.delivery, delivery_fee_fc: shop.delivery_fee_fc, delivery_area: shop.delivery_area }
    : DEFAULT_TERMS);
  const [place, setPlace] = useState<Place>(shop ? { market: shop.market ?? null, lat: shop.lat ?? null, lng: shop.lng ?? null } : NO_PLACE);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => () => { if (logo) URL.revokeObjectURL(logo.url); }, [logo]);

  const setGroup = (i: number, change: Partial<{ name: string; url: string }>) =>
    setGroups(groups.map((group, j) => (j === i ? { ...group, ...change } : group)));

  const check = (): string => {
    if (name.trim().length < 2) return 'Écrivez le nom de la boutique.';
    if (!filled(addresses).length) return 'Ajoutez au moins une adresse : les acheteurs doivent savoir où voir les produits.';
    if (!whatsAppNumber(whatsapp) || !/^[0-9+ ]{9,20}$/.test(whatsapp.trim())) return 'Vérifiez le numéro WhatsApp. Exemple : 0991 234 567.';
    if (filled(phones).some((phone) => !/^[0-9+ ]{9,20}$/.test(phone))) return 'Un numéro de téléphone n’est pas correct. Écrivez seulement des chiffres.';
    if (!terms.payments?.length) return 'Choisissez au moins un moyen de paiement.';
    const wrong = groups.find((group) => group.url.trim() && !cleanGroupUrl(group.url));
    if (wrong) return 'Un lien de groupe n’est pas correct. Il doit commencer par https://chat.whatsapp.com/';
    if (groups.some((group) => group.name.trim() && !group.url.trim())) return 'Ajoutez le lien d’invitation du groupe, ou effacez son nom.';
    return '';
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const problem = check();
    setError(problem);
    if (problem) return;
    setSaving(true);
    try {
      const logoUrl = logo ? await uploadImage(logo.file, 'boutiques/') : shop?.logo_url ?? null;
      const saved = await withProfile(user, () => saveShop({
        name: name.trim(),
        description: description.trim() || null,
        logo_url: logoUrl,
        addresses: filled(addresses),
        phones: filled(phones),
        whatsapp: whatsapp.trim(),
        email: email.trim() || null,
        whatsapp_groups: groups.filter((group) => group.url.trim()).map((group, i) => ({ name: group.name.trim() || `le groupe ${i + 1}`, url: cleanGroupUrl(group.url)! })),
        hours: hours.trim() || null,
        ...terms,
        ...cleanPlace(place),
      }, shop));
      [SHOPS_KEY, LISTINGS_KEY, shopOfKey(userId), `boutique-${saved.slug}`].forEach(forget);
      navigate(`/boutique/${saved.slug}`);
    } catch (cause) {
      console.error('Boutique non enregistrée :', cause);
      const code = (cause as { code?: string }).code;
      setError(code === 'PGRST205' || code === '42P01'
        ? 'Les boutiques ne sont pas encore activées sur le site.'
        : saveError(cause));
      setSaving(false);
    }
  };

  const logoUrl = logo?.url ?? shop?.logo_url;

  return (
    <form onSubmit={handleSubmit} className="mt-8 grid gap-7">
      <label className={LABEL}>Nom de la boutique
        <input value={name} onChange={(event) => setName(event.target.value)} maxLength={60} required className={FIELD} />
        {shop?.visited_at && <span className="mt-1 block text-[15px] font-normal text-gris">Changer le nom ou les adresses retire le badge « Boutique visitée » jusqu’à la prochaine visite.</span>}
      </label>
      <div>
        <p className={LABEL}>Logo ou photo de la boutique</p>
        <label className="mt-2 inline-flex cursor-pointer items-center gap-4 focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-4 focus-within:outline-brique">
          <span className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-[20px] bg-sable">{logoUrl ? <img src={logoUrl} alt="" className="h-full w-full object-cover" /> : <Plus className="h-7 w-7" aria-hidden="true" />}</span>
          <span className="font-semibold underline underline-offset-4">{logoUrl ? 'Changer l’image' : 'Choisir une image'}</span>
          <input type="file" accept="image/*" className="sr-only" onChange={(event) => { const file = event.target.files?.[0]; if (file) setLogo({ file, url: URL.createObjectURL(file) }); }} />
        </label>
      </div>
      <label className={LABEL}>Que vendez-vous ? <span className="font-normal text-gris">(facultatif)</span>
        <textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={500} rows={3} placeholder="Chaussures et sacs pour femmes, neufs et occasion" className={FIELD} />
      </label>
      <Lines legend="Adresses" hint="Écrivez l’avenue, le quartier et un repère connu." values={addresses} onChange={setAddresses} max={5} add="Ajouter une adresse" placeholder="Av. du Commerce, à côté de la pharmacie" />
      {hasColumns('place') && <PlaceFields value={place} onChange={setPlace} />}
      {termsReady() && <TermsFields value={terms} onChange={setTerms} />}
      <label className={LABEL}>Horaires <span className="font-normal text-gris">(facultatif)</span>
        <input value={hours} onChange={(event) => setHours(event.target.value)} maxLength={120} placeholder="Lundi à samedi, 8 h à 18 h" className={FIELD} />
      </label>
      <label className={LABEL}>Numéro WhatsApp
        <input type="tel" value={whatsapp} onChange={(event) => setWhatsapp(event.target.value)} maxLength={20} required placeholder="0991 234 567" className={FIELD} />
      </label>
      <Lines legend="Autres téléphones" values={phones} onChange={setPhones} max={4} add="Ajouter un téléphone" placeholder="0991 234 567" type="tel" />
      <label className={LABEL}>Email <span className="font-normal text-gris">(facultatif)</span>
        <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={120} className={FIELD} />
      </label>
      <fieldset>
        <legend className={LABEL}>Groupes WhatsApp <span className="font-normal text-gris">(facultatif)</span></legend>
        <p className={HINT}>Dans le groupe, touchez « Inviter via un lien », puis copiez le lien ici. Tout le monde pourra le voir et rejoindre le groupe. N’ajoutez que les groupes que vous gérez.</p>
        {groups.map((group, i) => (
          <div key={i} className="mt-2.5 flex items-start gap-2">
            <div className="grid flex-1 gap-2 sm:grid-cols-[1fr_1.6fr]">
              <input value={group.name} onChange={(event) => setGroup(i, { name: event.target.value })} maxLength={60} aria-label={`Nom du groupe ${i + 1}`} placeholder="Nom du groupe" className={`${FIELD} !mt-0`} />
              <input value={group.url} onChange={(event) => setGroup(i, { url: event.target.value })} maxLength={200} aria-label={`Lien du groupe ${i + 1}`} placeholder="https://chat.whatsapp.com/…" className={`${FIELD} !mt-0`} />
            </div>
            {groups.length > 1 && <button type="button" aria-label={`Retirer le groupe ${i + 1}`} onClick={() => setGroups(groups.filter((_, j) => j !== i))} className="flex h-[52px] w-11 flex-none items-center justify-center rounded-xl hover:bg-sable"><X className="h-5 w-5" aria-hidden="true" /></button>}
          </div>
        ))}
        {groups.length < 5 && <button type="button" onClick={() => setGroups([...groups, { name: '', url: '' }])} className="mt-1 inline-flex min-h-[44px] items-center gap-1.5 font-semibold underline underline-offset-4"><Plus className="h-5 w-5" aria-hidden="true" />Ajouter un groupe</button>}
      </fieldset>
      {error && <p role="alert" className="rounded-xl bg-sable p-4 font-semibold">{error}</p>}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={saving} className={BUTTON_MAIN}>{saving ? <Dots /> : shop ? 'Enregistrer' : 'Ouvrir ma boutique'}</button>
        <button type="button" onClick={() => navigate(-1)} className={BUTTON_OUTLINE}>Annuler</button>
      </div>
    </form>
  );
};

const ShopForm = () => {
  const user = useAuth().user!;
  const userId = user.id;
  const { data: shop, failed } = useCached(shopOfKey(userId), () => fetchShopOf(userId));

  useEffect(() => { document.title = 'Ma boutique, Uhakika'; }, []);

  if (failed) return <p role="alert" className="px-5 py-16 lg:px-16">Votre boutique ne se charge pas. Vérifiez votre connexion, puis rechargez la page.</p>;
  if (shop === undefined) return <PageSkeleton />;
  return (
    <section className="px-5 pb-16 pt-8 lg:pt-10">
      <div className="mx-auto max-w-[680px]">
        <h1 className={`${TITLE} text-[clamp(30px,3.4vw,44px)] leading-[1.05]`}>{shop ? 'Modifier ma boutique' : 'Ouvrir ma boutique'}</h1>
        {!shop && <p className="mt-3 text-[19px] text-gris">C’est gratuit. Les annonces que vous avez déjà publiées y seront rangées automatiquement.</p>}
        <Form key={shop?.id ?? 'nouvelle'} shop={shop} user={user} />
      </div>
    </section>
  );
};

export default ShopForm;
