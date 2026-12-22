import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import ListingForm, { EMPTY_DRAFT } from '../components/uhakika/ListingForm';
import { TITLE } from '../components/uhakika/styles';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { accountKey } from '../utils/account';
import { LISTINGS_KEY } from '../utils/listings';
import { forget } from '../utils/liveData';

const CreateProduct = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  useEffect(() => { document.title = 'Publier une annonce, Uhakika'; }, []);

  const publish = async (columns: Record<string, unknown>) => {
    const { data, error } = await supabase.from('products').insert([{ ...columns, seller_id: user!.id, status: 'available' }]).select('id').single();
    if (error) throw error;
    forget(LISTINGS_KEY);
    forget(accountKey(user!.id));
    navigate(`/annonces/${data.id}`, { state: { published: true } });
  };

  return (
    <div className="mx-auto max-w-[760px] text-[17px] text-basalte dark:text-white">
      <h1 className={`${TITLE} text-[clamp(30px,4vw,42px)] leading-[1.05]`}>Publier une annonce</h1>
      <p className="mb-7 mt-2 opacity-80">C’est gratuit. L’acheteur vient voir, vérifie, puis vous paie.</p>
      <ListingForm initial={EMPTY_DRAFT} button="Publier l’annonce" onSave={publish} />
    </div>
  );
};

export default CreateProduct;
