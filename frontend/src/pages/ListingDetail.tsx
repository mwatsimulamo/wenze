import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import CheckList from '../components/uhakika/CheckList';
import { PageSkeleton } from '../components/uhakika/Loading';
import ListingCard, { ListingPhoto } from '../components/uhakika/ListingCard';
import OfferForm from '../components/uhakika/OfferForm';
import { BUTTON_DARK, BUTTON_OUTLINE, GRID, H2, SECTION, TITLE, WRAP } from '../components/uhakika/styles';
import { supabase } from '../lib/supabase';
import { accountKey } from '../utils/account';
import { categoryOf } from '../utils/categories';
import { conditionLabel, fetchListing, fetchListings, isDemo, Listing, LISTINGS_KEY, listingPrice, sellerWhatsAppUrl, similarListings } from '../utils/listings';
import { forget, load, peek } from '../utils/liveData';
import { rememberViewed } from '../utils/recentlyViewed';

const Fact = ({ label, value }: { label: string; value: string | null }) =>
  value ? (
    <div className="flex justify-between gap-5 border-b border-[#cdd3d1] py-3.5">
      <dt className="text-gris">{label}</dt>
      <dd className="min-w-0 break-words text-right font-semibold">{value}</dd>
    </div>
  ) : null;

const Message = ({ title, text }: { title: string; text: string }) => (
  <section className={SECTION}>
    <div className={WRAP}>
      <h1 className={`${TITLE} text-[36px] leading-tight`}>{title}</h1>
      <p className="mt-3">{text}</p>
      <Link to="/annonces" className={`${BUTTON_DARK} mt-6`}>Voir les annonces</Link>
    </div>
  </section>
);

const OwnerActions = ({ listing }: { listing: Listing }) => {
  const navigate = useNavigate();
  const [error, setError] = useState('');

  const handleDelete = async () => {
    if (!window.confirm(`Supprimer définitivement « ${listing.title} » ?`)) return;
    const { data, error: cause } = await supabase.from('products').delete().eq('id', listing.id).select('id');
    if (!cause && data?.length) {
      forget(LISTINGS_KEY);
      forget(accountKey(listing.seller_id));
      navigate('/annonces', { replace: true });
      return;
    }
    console.error('Suppression impossible :', cause);
    // 23503 : une commande ou une conversation dépend encore de cette annonce.
    setError(cause?.code === '23503'
      ? 'Un acheteur vous a déjà écrit pour cette annonce. Elle ne peut pas être supprimée.'
      : 'L’annonce n’a pas été supprimée. Vérifiez votre connexion, puis réessayez.');
  };

  return (
    <>
      <Link to={`/products/${listing.id}/edit`} className={`${BUTTON_DARK} flex-[1_1_220px]`}>Modifier mon annonce</Link>
      <button type="button" onClick={handleDelete} className={`${BUTTON_OUTLINE} flex-[1_1_220px]`}>Supprimer</button>
      {error && <p role="alert" className="w-full font-semibold">{error}</p>}
    </>
  );
};

const ListingDetail = () => {
  const { id } = useParams();
  const { user, loading: authLoading } = useAuth();
  const [listing, setListing] = useState<Listing | null>(() => peek<Listing[]>(LISTINGS_KEY)?.find((item) => item.id === id) ?? null);
  const [similar, setSimilar] = useState<Listing[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>(listing ? 'ready' : 'loading');

  useEffect(() => {
    let current = true;
    // L'annonce déjà vue dans la liste s'affiche tout de suite, puis se met à jour.
    const known = peek<Listing[]>(LISTINGS_KEY)?.find((item) => item.id === id) ?? null;
    setListing(known);
    setSimilar(known ? similarListings(known, peek<Listing[]>(LISTINGS_KEY) ?? []) : []);
    setState(known ? 'ready' : 'loading');
    fetchListing(id ?? '')
      .then((found) => {
        if (!current) return;
        setListing(found);
        setState('ready');
        if (found) {
          rememberViewed(found.id);
          // Les annonces proches sont un bonus : leur absence ne doit pas gêner la page.
          load(LISTINGS_KEY, fetchListings).then((all) => current && setSimilar(similarListings(found, all))).catch(console.error);
        }
        document.title = found ? `${found.title}, Uhakika` : 'Annonce introuvable, Uhakika';
      })
      .catch((error) => {
        console.error('Chargement de l’annonce impossible :', error);
        if (current && !known) setState('failed');
      });
    return () => { current = false; };
  }, [id]);

  if (state === 'loading') return <PageSkeleton />;
  if (state === 'failed') return <Message title="L’annonce ne se charge pas" text="Vérifiez votre connexion, puis rechargez la page." />;
  if (!listing) return <Message title="Cette annonce n’est plus en ligne" text="Elle a peut-être été retirée par le vendeur." />;

  const isOwner = user?.id === listing.seller_id;
  if (isDemo(listing) && authLoading) return <PageSkeleton />;
  if (isDemo(listing) && !isOwner) return <Navigate to={`/annonces/${listing.id}/cardano`} replace />;

  const pageUrl = `${window.location.origin}/annonces/${listing.id}`;
  const available = listing.status === 'available';
  const contactUrl = sellerWhatsAppUrl(listing, pageUrl);
  const shareUrl = `https://wa.me/?text=${encodeURIComponent(`${listing.title}, ${listingPrice(listing)}\n${pageUrl}`)}`;
  const sellerName = listing.seller?.full_name || listing.seller?.username || 'Voir le profil';
  const category = categoryOf(listing);
  const canContact = available && !isOwner;

  return (
    <>
      <section className="px-5 pb-16 pt-8 lg:px-16">
        <div className={`${WRAP} flex flex-wrap items-start gap-x-16 gap-y-8`}>
          <ListingPhoto listing={listing} alt={`Photo de l’annonce : ${listing.title}`} className="aspect-square min-w-0 flex-[1_1_320px]" />

          <div className="min-w-0 flex-[1_1_320px]">
            <h1 className={`${TITLE} break-words text-[clamp(34px,4.2vw,54px)] leading-[1.05]`}>{listing.title}</h1>
            <p className={`${TITLE} mt-3.5 text-[clamp(30px,3.4vw,42px)] leading-tight`}>{listingPrice(listing)}</p>
            {listing.price_type === 'negotiable' && <p className="text-gris">Prix à discuter</p>}

            <dl className="mt-6 border-t border-[#cdd3d1]">
              <Fact label="Catégorie" value={category.name} />
              <Fact label="État" value={conditionLabel(listing)} />
              <Fact label="Taille" value={listing.size} />
              <Fact label="Pointure" value={listing.shoe_number} />
              <div className="flex items-center justify-between gap-5 border-b border-[#cdd3d1]">
                <dt className="text-gris">Vendeur</dt>
                <dd className="min-w-0">
                  <Link to={`/seller/${listing.seller_id}`} className="inline-flex min-h-[52px] items-center break-words text-right font-semibold underline underline-offset-4">{sellerName}</Link>
                </dd>
              </div>
            </dl>

            {!available && <p className="mt-6 text-[19px] font-semibold">Cette annonce n’est plus disponible.</p>}

            <div className="mt-7 flex flex-wrap gap-3">
              {isOwner && <OwnerActions listing={listing} />}
              {canContact && contactUrl && (
                <a href={contactUrl} target="_blank" rel="noopener noreferrer" className={`${BUTTON_DARK} flex-[1_1_220px]`}>Écrire sur WhatsApp</a>
              )}
              {canContact && listing.contact_email && (
                <a href={`mailto:${encodeURIComponent(listing.contact_email)}?subject=${encodeURIComponent(listing.title)}`} className={`${BUTTON_OUTLINE} flex-[1_1_220px]`}>Écrire par email</a>
              )}
              <a href={shareUrl} target="_blank" rel="noopener noreferrer" className={`${BUTTON_OUTLINE} flex-[1_1_220px]`}>Partager l’annonce</a>
            </div>

            {isOwner && !contactUrl && (
              <p className="mt-4 font-medium">Ajoutez votre numéro WhatsApp à l’annonce pour que les acheteurs puissent vous écrire.</p>
            )}
            {canContact && (
              <>
                <OfferForm key={listing.id} listing={listing} />
                <p className="mt-5 font-medium">Ne payez jamais avant d’avoir vu et vérifié. Ensuite, payez le vendeur en cash ou par mobile money.</p>
                <p className="mt-4 text-[15px] text-gris">
                  En développement : <Link to="/cardano" className="underline underline-offset-4">le paiement protégé sur Cardano</Link>.
                </p>
              </>
            )}
          </div>
        </div>
      </section>

      {listing.description?.trim() && (
        <section className="px-5 pb-16 lg:px-16">
          <div className={WRAP}>
            <h2 className={`${TITLE} text-[30px] leading-tight`}>Le vendeur explique</h2>
            <p className="mt-3.5 max-w-[65ch] whitespace-pre-line break-words">{listing.description}</p>
          </div>
        </section>
      )}

      <section className={`${SECTION} bg-kivu`}>
        <div className={`${WRAP} flex flex-wrap items-start gap-x-[72px] gap-y-8`}>
          <div className="min-w-0 flex-[1_1_320px]">
            <h2 className={H2}>Le jour du rendez-vous</h2>
            <p className="mt-4 max-w-[42ch] text-[19px] text-[#3d4a50]">
              Choisissez un lieu public, en journée. Ouvrez cette page devant le vendeur et cochez chaque point. S’il refuse un contrôle, ne payez pas.
            </p>
          </div>
          <CheckList key={listing.id} checks={category.checks} />
        </div>
      </section>

      {similar.length > 0 && (
        <section className={SECTION}>
          <div className={WRAP}>
            <h2 className={H2}>À voir aussi</h2>
            <div className={`${GRID} mt-8`}>{similar.map((item) => <ListingCard key={item.id} listing={item} />)}</div>
          </div>
        </section>
      )}
    </>
  );
};

export default ListingDetail;
