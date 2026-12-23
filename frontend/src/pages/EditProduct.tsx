import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import ListingForm, { ListingDraft } from '../components/uhakika/ListingForm';
import { PageSkeleton } from '../components/uhakika/Loading';
import { BUTTON_MAIN, TITLE } from '../components/uhakika/styles';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { accountKey } from '../utils/account';
import { editableCategory } from '../utils/categories';
import { Details } from '../utils/details';
import { listingPriceFC, LISTINGS_KEY } from '../utils/listings';
import { forget } from '../utils/liveData';
import { hasColumns } from '../utils/columns';
import { termsOf } from '../utils/terms';

const LEGACY_TYPES: Record<string, string> = { habit: 'Vêtement', soulier: 'Chaussures' };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const toDraft = (item: any): ListingDraft => {
  const category = editableCategory(item);
  const { rayon: _, ...answers } = (item.details ?? {}) as Details;
  // Annonce d'avant les questions par catégorie : on reprend ce que les anciennes colonnes savent.
  if (category === 'mode') {
    if (!answers.type && LEGACY_TYPES[item.fashion_type]) answers.type = LEGACY_TYPES[item.fashion_type];
    if (!answers.taille && item.size) answers.taille = item.size;
    if (!answers.pointure && item.shoe_number) answers.pointure = item.shoe_number;
  }
  if (category === 'autres' && !answers.nature) answers.nature = item.category;
  return {
    category, answers,
    title: item.title ?? '', description: item.description ?? '', condition: item.condition === 'used' ? 'used' : 'new',
    price: { amount: String(item.price_usd ?? Math.round(listingPriceFC(item))), usd: Boolean(item.price_usd), negotiable: item.price_type === 'negotiable' },
    quantity: String(item.quantity || 1),
    place: { market: item.market ?? null, lat: item.lat ?? null, lng: item.lng ?? null },
    terms: termsOf(item, null),
    whatsapp: item.contact_whatsapp ?? '', email: item.contact_email ?? '', photo: item.image_url ?? null,
  };
};

const EditProduct = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [draft, setDraft] = useState<ListingDraft | null>(null);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    let current = true;
    document.title = 'Modifier mon annonce, Uhakika';
    supabase.from('products').select('*').eq('id', id).maybeSingle().then(({ data, error }) => {
      if (!current) return;
      if (error) {
        console.error('Annonce non chargée :', error);
        setProblem('L’annonce ne se charge pas. Vérifiez votre connexion, puis rechargez la page.');
      } else if (!data || data.seller_id !== user!.id) setProblem('Cette annonce n’existe plus, ou elle appartient à une autre personne.');
      else setDraft(toDraft(data));
    });
    return () => { current = false; };
  }, [id, user]);

  const save = async (columns: Record<string, unknown>) => {
    const { data, error } = await supabase.from('products')
      .update({ ...columns, ...(hasColumns('stock') && { online_until: new Date().toISOString() }) })
      .eq('id', id).eq('seller_id', user!.id).select('id');
    if (error) throw error;
    if (!data?.length) throw new Error('Aucune annonce modifiée');
    forget(LISTINGS_KEY);
    forget(accountKey(user!.id));
    navigate(`/annonces/${id}`);
  };

  if (problem) return <div className="mx-auto max-w-[760px] py-6 text-[17px] text-basalte dark:text-white"><p role="alert">{problem}</p><Link to="/dashboard" className={`${BUTTON_MAIN} mt-5`}>Mon espace</Link></div>;
  if (!draft) return <PageSkeleton />;

  return (
    <div className="mx-auto max-w-[760px] text-[17px] text-basalte dark:text-white">
      <h1 className={`${TITLE} mb-7 text-[clamp(30px,4vw,42px)] leading-[1.05]`}>Modifier mon annonce</h1>
      <ListingForm initial={draft} button="Enregistrer" onSave={save} />
    </div>
  );
};

export default EditProduct;
