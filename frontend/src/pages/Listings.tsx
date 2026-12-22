import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import ListingCard from '../components/uhakika/ListingCard';
import { BUTTON_DARK, GRID, SECTION, TITLE, WRAP } from '../components/uhakika/styles';
import { CATEGORIES, categoryOf } from '../utils/categories';
import { fetchListings, Listing, listingPriceFC } from '../utils/listings';
import { closestListings, parseQuery, searchListings } from '../utils/search';
import { formatFC } from '../utils/currencyConverter';

const FIELD = 'mt-1.5 min-h-[52px] w-full rounded-xl border-2 border-[#7a868b] bg-white px-4 placeholder:text-gris focus:border-basalte focus:outline-none';

const Listings = () => {
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const category = CATEGORIES.find(({ id }) => id === params.get('categorie'));
  const condition = params.get('etat') ?? '';
  const sort = params.get('tri') ?? '';
  const [listings, setListings] = useState<Listing[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    fetchListings()
      .then(setListings)
      .catch((error) => {
        console.error('Chargement des annonces impossible :', error);
        setFailed(true);
      });
  }, []);

  const heading = category?.name ?? 'Toutes les annonces';
  useEffect(() => { document.title = `${heading} à Goma, Uhakika`; }, [heading]);

  const setFilter = (name: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    setParams(next, { replace: true });
  };

  const results = useMemo(() => {
    const found = searchListings(listings ?? [], query).filter((item) =>
      (!category || categoryOf(item).id === category.id)
      && (!condition || item.condition === condition));
    if (sort === 'prix') found.sort((a, b) => listingPriceFC(a) - listingPriceFC(b));
    if (sort === 'prix-haut') found.sort((a, b) => listingPriceFC(b) - listingPriceFC(a));
    return found;
  }, [listings, query, category, condition, sort]);

  const { min, max } = parseQuery(query);
  const closest = results.length === 0 && query ? closestListings(listings ?? [], query) : [];
  const filtered = Boolean(query || category || condition);

  return (
    <section className={SECTION}>
      <div className={WRAP}>
        <h1 className={`${TITLE} text-[clamp(36px,4.2vw,54px)] leading-[1.05]`}>{heading}</h1>

        <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block font-medium">
            Recherche
            <input type="search" value={query} onChange={(event) => setFilter('q', event.target.value)} placeholder="Tecno, chaussures…" className={FIELD} />
          </label>
          <label className="block font-medium">
            Catégorie
            <select value={category?.id ?? ''} onChange={(event) => setFilter('categorie', event.target.value)} className={FIELD}>
              <option value="">Toutes</option>
              {CATEGORIES.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
          <label className="block font-medium">
            État
            <select value={condition} onChange={(event) => setFilter('etat', event.target.value)} className={FIELD}>
              <option value="">Tous</option>
              <option value="new">Neuf</option>
              <option value="used">Occasion</option>
            </select>
          </label>
          <label className="block font-medium">
            Trier par
            <select value={sort} onChange={(event) => setFilter('tri', event.target.value)} className={FIELD}>
              <option value="">Plus récentes</option>
              <option value="prix">Prix le plus bas</option>
              <option value="prix-haut">Prix le plus haut</option>
            </select>
          </label>
        </div>

        {failed ? (
          <p role="alert" className="mt-8">Les annonces ne se chargent pas. Vérifiez votre connexion, puis rechargez la page.</p>
        ) : listings === null ? (
          <p className="mt-8 text-gris">Chargement des annonces…</p>
        ) : results.length > 0 ? (
          <>
            <p aria-live="polite" className="mt-6 text-gris">{results.length > 1 ? `${results.length} annonces` : '1 annonce'}{min && ` à plus de ${formatFC(min)} FC`}{max && ` à moins de ${formatFC(max)} FC`}</p>
            <div className={`${GRID} mt-5`}>
              {results.map((listing) => <ListingCard key={listing.id} listing={listing} />)}
            </div>
          </>
        ) : (
          <>
          <div className="mt-8 rounded-2xl bg-kivu p-7">
            <h2 className={`${TITLE} break-words text-[28px] leading-tight`}>
              {query ? `Aucune annonce pour « ${query} »` : 'Pas encore d’annonce ici'}
            </h2>
            <p className="mt-2">
              {filtered ? 'Essayez un autre mot, ou regardez toutes les annonces.' : 'Soyez la première personne à publier. C’est gratuit.'}
            </p>
            {filtered ? (
              <button type="button" onClick={() => setParams({}, { replace: true })} className={`${BUTTON_DARK} mt-5`}>Voir toutes les annonces</button>
            ) : (
              <Link to="/products/new" className={`${BUTTON_DARK} mt-5`}>Publier une annonce</Link>
            )}
          </div>
          {closest.length > 0 && (
            <>
              <h2 className={`${TITLE} mt-12 text-[30px] leading-tight`}>Cela s’en approche</h2>
              <div className={`${GRID} mt-6`}>{closest.map((listing) => <ListingCard key={listing.id} listing={listing} />)}</div>
            </>
          )}
          </>
        )}
      </div>
    </section>
  );
};

export default Listings;
