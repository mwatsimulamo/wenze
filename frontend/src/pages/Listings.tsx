import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { SlidersHorizontal } from 'lucide-react';
import { CardsSkeleton } from '../components/uhakika/Loading';
import ListingCard from '../components/uhakika/ListingCard';
import { BUTTON_MAIN, GRID, SECTION, TITLE, WRAP } from '../components/uhakika/styles';
import { CATEGORIES, categoryOf, storedCategory } from '../utils/categories';
import { fetchListings, LISTINGS_KEY, listingPriceFC } from '../utils/listings';
import { filtersOf, FORMS } from '../utils/details';
import { countMarkets } from '../utils/places';
import { useCached } from '../utils/liveData';
import { closestListings, parseQuery, searchListings } from '../utils/search';
import { canDeliver, PAYMENTS } from '../utils/terms';
import { formatFC } from '../utils/currencyConverter';

const FIELD = 'mt-1.5 min-h-[52px] w-full rounded-xl border-2 border-[#85817a] bg-white px-4 placeholder:text-gris focus:border-basalte focus:outline-none';

const Listings = () => {
  const [params, setParams] = useSearchParams();
  const { data: listings, failed } = useCached(LISTINGS_KEY, fetchListings);
  const query = params.get('q') ?? '';
  const category = CATEGORIES.find(({ id }) => id === params.get('categorie'));
  const condition = params.get('etat') ?? '';
  const payment = PAYMENTS.find(({ id }) => id === params.get('paiement'))?.id;
  const delivery = params.get('livraison') === 'oui';
  const market = params.get('marche') ?? '';
  // Filtres propres à la catégorie, par exemple « À louer » ou « 128 Go ».
  const filters = useMemo(() => (category ? filtersOf(category.id, (listings ?? []).filter((item) => categoryOf(item).id === category.id)) : []), [category, listings]);
  const answers = filters.map(({ id }) => params.get(`q-${id}`) ?? '');
  const sort = params.get('tri') ?? '';
  const markets = useMemo(() => countMarkets((listings ?? []).map((item) => item.place)), [listings]);

  const heading = category?.name ?? (market || null) ?? (query ? `« ${query} »` : 'Toutes les annonces');
  useEffect(() => { document.title = `${heading} à Goma, Uhakika`; }, [heading]);

  const setFilter = (name: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    // Une question d'une catégorie n'a pas de sens dans une autre.
    if (name === 'categorie') [...next.keys()].filter((key) => key.startsWith('q-')).forEach((key) => next.delete(key));
    setParams(next, { replace: true });
  };

  const results = useMemo(() => {
    const found = searchListings(listings ?? [], query).filter((item) =>
      (!category || categoryOf(item).id === category.id)
      && (!condition || item.condition === condition)
      && (!payment || item.terms?.payments?.includes(payment))
      && (!market || item.place?.market === market)
      && filters.every(({ id }, i) => !answers[i] || item.details?.[id] === answers[i])
      && (!delivery || item.terms?.delivery));
    if (sort === 'prix') found.sort((a, b) => listingPriceFC(a) - listingPriceFC(b));
    if (sort === 'prix-haut') found.sort((a, b) => listingPriceFC(b) - listingPriceFC(a));
    return found;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listings, query, filters, answers.join('|'), category, condition, payment, delivery, market, sort]);

  // Sur téléphone, les filtres restent fermés : les produits doivent se voir tout de suite.
  const [filtersOpen, setFiltersOpen] = useState(false);
  const activeFilters = [category, condition, payment, delivery, market, ...answers].filter(Boolean).length;
  const sortOptions = <><option value="">Plus récentes</option><option value="prix">Prix le plus bas</option><option value="prix-haut">Prix le plus haut</option></>;

  const { min, max } = parseQuery(query);
  const closest = results.length === 0 && query ? closestListings(listings ?? [], query) : [];
  const filtered = Boolean(query || category || condition || payment || delivery || market);

  return (
    <section className={SECTION}>
      <div className={WRAP}>
        <h1 className={`${TITLE} text-[clamp(30px,3.4vw,44px)] leading-[1.05]`}>{heading}</h1>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:hidden">
          <button type="button" aria-expanded={filtersOpen} aria-controls="filtres" onClick={() => setFiltersOpen(!filtersOpen)} className={`flex min-h-[52px] items-center justify-center gap-2.5 rounded-xl border-2 font-semibold focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-brique ${filtersOpen ? 'border-basalte bg-basalte text-white' : 'border-[#85817a]'}`}>
            <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />Filtrer
            {activeFilters > 0 && <span className="rounded-full bg-brique px-2 text-[14px] font-bold leading-6 text-white">{activeFilters}<span className="sr-only"> actifs</span></span>}
          </button>
          <select aria-label="Trier par" value={sort} onChange={(event) => setFilter('tri', event.target.value)} className={`${FIELD} !mt-0 !px-3 font-semibold`}>{sortOptions}</select>
        </div>

        <div id="filtres" className={`mt-5 grid-cols-2 gap-4 sm:mt-7 sm:grid sm:grid-cols-3 ${filtersOpen ? 'grid' : 'hidden'} lg:grid-cols-[repeat(auto-fit,minmax(170px,1fr))]`}>
          <label className="col-span-2 block font-medium sm:col-span-1">
            Catégorie
            <select value={category?.id ?? ''} onChange={(event) => setFilter('categorie', event.target.value)} className={FIELD}>
              <option value="">Toutes</option>
              {CATEGORIES.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
          {filters.map(({ id, label, options }, i) => (
            <label key={id} className="block font-medium">
              {label}
              <select value={answers[i]} onChange={(event) => setFilter(`q-${id}`, event.target.value)} className={FIELD}>
                <option value="">Tous</option>
                {options.map((option) => <option key={option} value={option}>{option}</option>)}
              </select>
            </label>
          ))}
          {(!category || FORMS[category.id].condition) && <label className="block font-medium">
            État
            <select value={condition} onChange={(event) => setFilter('etat', event.target.value)} className={FIELD}>
              <option value="">Tous</option>
              <option value="new">Neuf</option>
              <option value="used">Occasion</option>
            </select>
          </label>}
          <label className="block font-medium">
            Paiement
            <select value={payment ?? ''} onChange={(event) => setFilter('paiement', event.target.value)} className={FIELD}>
              <option value="">Tous</option>
              {PAYMENTS.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
          {(!category || canDeliver(storedCategory(category.id))) && <label className="block font-medium">
            Livraison
            <select value={delivery ? 'oui' : ''} onChange={(event) => setFilter('livraison', event.target.value)} className={FIELD}>
              <option value="">Avec ou sans</option>
              <option value="oui">Possible</option>
            </select>
          </label>}
          {(markets.length > 0 || market) && (
            <label className="block font-medium">
              Marché
              <select value={market} onChange={(event) => setFilter('marche', event.target.value)} className={FIELD}>
                <option value="">Tous</option>
                {[...new Set([...markets.map((item) => item.market), ...(market ? [market] : [])])].map((name) => <option key={name} value={name}>{name}</option>)}
              </select>
            </label>
          )}
          <label className="hidden font-medium sm:block">
            Trier par
            <select value={sort} onChange={(event) => setFilter('tri', event.target.value)} className={FIELD}>
              {sortOptions}
            </select>
          </label>
        </div>

        {failed ? (
          <p role="alert" className="mt-8">Les annonces ne se chargent pas. Vérifiez votre connexion, puis rechargez la page.</p>
        ) : listings === undefined ? (
          <div className="mt-8"><CardsSkeleton /></div>
        ) : results.length > 0 ? (
          <>
            <p aria-live="polite" className="mt-6 text-gris">{results.length > 1 ? `${results.length} annonces` : '1 annonce'}{min && ` à plus de ${formatFC(min)} FC`}{max && ` à moins de ${formatFC(max)} FC`}</p>
            <div className={`${GRID} mt-5`}>
              {results.map((listing) => <ListingCard key={listing.id} listing={listing} />)}
            </div>
          </>
        ) : (
          <>
          <div className="mt-8 rounded-[18px] bg-sable p-7">
            <h2 className={`${TITLE} break-words text-[28px] leading-tight`}>
              {query ? `Aucune annonce pour « ${query} »` : 'Pas encore d’annonce ici'}
            </h2>
            <p className="mt-2">
              {filtered ? 'Essayez un autre mot, ou regardez toutes les annonces.' : 'Soyez la première personne à publier. C’est gratuit.'}
            </p>
            {filtered ? (
              <button type="button" onClick={() => setParams({}, { replace: true })} className={`${BUTTON_MAIN} mt-5`}>Voir toutes les annonces</button>
            ) : (
              <Link to="/products/new" className={`${BUTTON_MAIN} mt-5`}>Publier une annonce</Link>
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
