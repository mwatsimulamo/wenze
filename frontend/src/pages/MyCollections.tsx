import React, { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Check } from 'lucide-react';
import { ListingPhoto } from '../components/uhakika/ListingCard';
import { Dots, PageSkeleton } from '../components/uhakika/Loading';
import { CopyLink } from '../components/uhakika/ShareBox';
import { BUTTON_MAIN, BUTTON_OUTLINE, TITLE } from '../components/uhakika/styles';
import { useAuth } from '../context/AuthContext';
import { Collection, collectionListings, collectionMessage, collectionsKey, collectionUrl, deleteCollection, fetchCollections, MAX_COLLECTIONS, saveCollection } from '../utils/collections';
import { fetchListings, Listing, LISTINGS_KEY, listingPrice } from '../utils/listings';
import { forget, load, useCached } from '../utils/liveData';
import { whatsAppShareUrl } from '../utils/share';
import { fetchShopOf, Shop, shopOfKey } from '../utils/shops';

const LINK = 'inline-flex min-h-[44px] items-center font-semibold underline underline-offset-4';

const CollectionForm = ({ shop, listings, existing, onSaved, onCancel }: {
  shop: Shop; listings: Listing[]; existing: Collection | null; onSaved: (saved: Collection) => void; onCancel?: () => void;
}) => {
  const [name, setName] = useState(existing?.name ?? '');
  const [chosen, setChosen] = useState<string[]>(() => (existing ? collectionListings(existing, listings).map(({ id }) => id) : []));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const problem = name.trim().length < 2 ? 'Donnez un nom à la collection.' : chosen.length ? '' : 'Choisissez au moins un produit.';
    setError(problem);
    if (problem) return;
    setSaving(true);
    try {
      // Les produits vendus restent dans la collection : ils y reviennent s'ils sont remis en vente.
      const hidden = existing?.product_ids.filter((id) => !listings.some((listing) => listing.id === id)) ?? [];
      onSaved(await saveCollection(shop, name.trim(), [...chosen, ...hidden].slice(0, 200), existing));
    } catch (cause) {
      console.error('Collection non enregistrée :', cause);
      setError('La collection n’a pas été enregistrée. Vérifiez votre connexion, puis réessayez.');
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="mt-6 rounded-[20px] border border-[#dedbd4] p-5 sm:p-7">
      <h2 className={`${TITLE} text-[24px] leading-tight`}>{existing ? 'Modifier la collection' : 'Nouvelle collection'}</h2>
      <label className="mt-4 block font-semibold">Nom
        <input value={name} onChange={(event) => setName(event.target.value)} maxLength={50} placeholder="Rentrée scolaire" className="mt-1.5 block min-h-[52px] w-full rounded-xl border-2 border-[#85817a] bg-white px-4 text-basalte font-normal placeholder:text-gris focus:border-basalte focus:outline-none" />
      </label>
      <fieldset className="mt-6">
        <legend className="font-semibold">Produits <span className="font-normal text-gris dark:text-gray-300">({chosen.length} choisi{chosen.length > 1 ? 's' : ''})</span></legend>
        <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {listings.map((listing) => {
            const checked = chosen.includes(listing.id);
            return (
              <label key={listing.id} className={`relative block cursor-pointer overflow-hidden rounded-[16px] border-2 focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-brique ${checked ? 'border-basalte' : 'border-[#dedbd4]'}`}>
                <input type="checkbox" checked={checked} onChange={() => setChosen(checked ? chosen.filter((id) => id !== listing.id) : [...chosen, listing.id])} className="sr-only" />
                <ListingPhoto listing={listing} alt="" className="aspect-[4/3]" />
                {checked && <span className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-basalte text-white"><Check className="h-5 w-5" strokeWidth={3} aria-hidden="true" /></span>}
                <span className="block p-3"><span className="line-clamp-2 break-words font-semibold leading-tight">{listing.title}</span><span className="mt-1 block text-[15px]">{listingPrice(listing)}</span></span>
              </label>
            );
          })}
        </div>
      </fieldset>
      {error && <p role="alert" className="mt-5 font-semibold">{error}</p>}
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="submit" disabled={saving} className={BUTTON_MAIN}>{saving ? <Dots /> : existing ? 'Enregistrer' : 'Créer la collection'}</button>
        {onCancel && <button type="button" onClick={onCancel} className={BUTTON_OUTLINE}>Annuler</button>}
      </div>
    </form>
  );
};

const Manager = ({ shop, listings, initial }: { shop: Shop; listings: Listing[]; initial: Collection[] }) => {
  const [collections, setCollections] = useState(initial);
  const [editing, setEditing] = useState<string | 'new' | null>(initial.length ? null : 'new');
  const [error, setError] = useState('');

  const changed = (next: Collection[]) => {
    setCollections(next);
    setEditing(null);
    forget(collectionsKey(shop.id));
    forget(`boutique-${shop.slug}/collections`);
  };
  const remove = async (collection: Collection) => {
    if (!window.confirm(`Supprimer la collection « ${collection.name} » ? Vos produits restent en ligne, mais le lien partagé ne marchera plus.`)) return;
    setError('');
    try {
      await deleteCollection(collection.id);
      changed(collections.filter(({ id }) => id !== collection.id));
    } catch (cause) {
      console.error('Collection non supprimée :', cause);
      setError('La collection n’a pas été supprimée. Vérifiez votre connexion, puis réessayez.');
    }
  };

  if (!listings.length) {
    return (
      <div className="mt-7 rounded-[18px] bg-sable dark:bg-gray-800 p-7">
        <p>Publiez d’abord un produit. Vous pourrez ensuite le ranger dans une collection.</p>
        <Link to="/products/new" className={`${BUTTON_MAIN} mt-5`}>Ajouter un produit</Link>
      </div>
    );
  }
  return (
    <>
      {error && <p role="alert" className="mt-5 font-semibold">{error}</p>}
      {editing === 'new'
        ? <CollectionForm shop={shop} listings={listings} existing={null} onSaved={(saved) => changed([saved, ...collections])} onCancel={collections.length ? () => setEditing(null) : undefined} />
        : collections.length < MAX_COLLECTIONS && <button type="button" onClick={() => setEditing('new')} className={`${BUTTON_MAIN} mt-6`}>Nouvelle collection</button>}
      <ul className="mt-6 grid gap-4">
        {collections.map((collection) => {
          const inside = collectionListings(collection, listings);
          if (editing === collection.id) {
            return <li key={collection.id}><CollectionForm shop={shop} listings={listings} existing={collection} onCancel={() => setEditing(null)} onSaved={(saved) => changed(collections.map((item) => (item.id === saved.id ? saved : item)))} /></li>;
          }
          return (
            <li key={collection.id} className="rounded-[20px] border border-[#dedbd4] p-5 sm:p-6">
              <div className="flex items-center gap-4">
                {inside[0] && <ListingPhoto listing={inside[0]} alt="" className="h-[72px] w-[72px] flex-none rounded-[16px]" />}
                <div className="min-w-0">
                  <h2 className={`${TITLE} break-words text-[22px] leading-tight`}><Link to={`/boutique/${shop.slug}/${collection.slug}`} className="underline-offset-4 hover:underline">{collection.name}</Link></h2>
                  <p className="text-gris dark:text-gray-300">{inside.length ? `${inside.length} en vente` : 'Plus rien en vente : ajoutez des produits'}</p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
                <a href={whatsAppShareUrl(collectionMessage(shop, collection))} target="_blank" rel="noopener noreferrer" className={BUTTON_MAIN}>Partager sur WhatsApp</a>
                <CopyLink text={collectionUrl(shop, collection)} />
                <button type="button" onClick={() => setEditing(collection.id)} className={LINK}>Modifier</button>
                <button type="button" onClick={() => remove(collection)} className={LINK}>Supprimer</button>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
};

const MyCollections = () => {
  const userId = useAuth().user!.id;
  const { data, failed } = useCached(`mes-collections-${userId}`, async () => {
    const shop = await load(shopOfKey(userId), () => fetchShopOf(userId));
    if (!shop) return { shop: null, collections: null, listings: [] };
    const [collections, all] = await Promise.all([fetchCollections(shop.id), load(LISTINGS_KEY, fetchListings)]);
    return { shop, collections, listings: all.filter((item) => item.seller_id === userId) };
  });
  // Relu à chaque visite : une liste gardée en mémoire effacerait un changement récent.
  useEffect(() => { document.title = 'Mes collections, Uhakika'; return () => forget(`mes-collections-${userId}`); }, [userId]);

  if (failed) return <p role="alert" className="py-8">Vos collections ne se chargent pas. Vérifiez votre connexion, puis rechargez la page.</p>;
  if (!data) return <PageSkeleton />;
  if (!data.shop) return <Navigate to="/ma-boutique" replace />;
  return (
    <section>
      <div className="mx-auto max-w-[760px]">
        <Link to={`/boutique/${data.shop.slug}`} className={LINK}>{data.shop.name}</Link>
        <h1 className={`${TITLE} mt-2 text-[clamp(30px,3.4vw,44px)] leading-[1.05]`}>Mes collections</h1>
        <p className="mt-3 text-[19px] text-gris dark:text-gray-300">Rangez vos produits par thème. Chaque collection a son lien, à partager en groupe ou en statut.</p>
        {data.collections
          ? <Manager shop={data.shop} listings={data.listings} initial={data.collections} />
          : <p className="mt-6 rounded-[16px] bg-sable dark:bg-gray-800 p-5">Les collections ne sont pas encore activées sur le site.</p>}
      </div>
    </section>
  );
};

export default MyCollections;
