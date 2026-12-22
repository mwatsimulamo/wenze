import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { fetchListings, Listing, LISTINGS_KEY, listingPrice } from '../../utils/listings';
import { load, peek } from '../../utils/liveData';
import { searchListings, suggestCategories } from '../../utils/search';
import { ListingPhoto } from './ListingCard';

/** Recherche de l'en-tête, avec propositions pendant la frappe : catégories et annonces. */
const SearchBox = ({ initial = '' }: { initial?: string }) => {
  const navigate = useNavigate();
  const [query, setQuery] = useState(initial);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [listings, setListings] = useState<Listing[]>(() => peek<Listing[]>(LISTINGS_KEY) ?? []);

  // Les annonces ne se chargent que si la personne veut chercher.
  const prepare = () => {
    setOpen(true);
    const known = peek<Listing[]>(LISTINGS_KEY);
    if (known) setListings(known);
    else load(LISTINGS_KEY, fetchListings).then(setListings).catch(() => {});
  };

  const options = useMemo(() => {
    if (query.trim().length < 2) return [];
    return [
      ...suggestCategories(query).map(({ id, name, icon: Icon }) => ({
        key: `c-${id}`, to: `/annonces?categorie=${id}`, label: name, detail: 'Catégorie', picture: <Icon className="h-6 w-6" aria-hidden="true" />,
      })),
      ...searchListings(listings, query).slice(0, 5).map((listing) => ({
        key: listing.id, to: `/annonces/${listing.id}`, label: listing.title, detail: listingPrice(listing), picture: <ListingPhoto listing={listing} alt="" className="h-full w-full" />,
      })),
    ];
  }, [listings, query]);

  const expanded = open && options.length > 0;

  const go = (to: string) => {
    setOpen(false);
    navigate(to);
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (expanded && options[active]) go(options[active].to);
    else go(query.trim() ? `/annonces?q=${encodeURIComponent(query.trim())}` : '/annonces');
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') setOpen(false);
    if (!options.length || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) return;
    event.preventDefault();
    setOpen(true);
    const step = event.key === 'ArrowDown' ? 1 : -1;
    setActive((current) => (current + step + options.length + (current < 0 && step < 0 ? 1 : 0)) % options.length);
  };

  return (
    <form onSubmit={handleSubmit} role="search" className="relative w-full font-texte text-[17px]">
      <div className="flex rounded-[14px] bg-white focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-brique">
        <input
          type="search"
          role="combobox"
          aria-label="Que cherchez-vous ?"
          autoComplete="off"
          aria-expanded={expanded}
          aria-controls="propositions"
          aria-autocomplete="list"
          aria-activedescendant={expanded && active >= 0 ? `proposition-${active}` : undefined}
          value={query}
          onChange={(event) => { setQuery(event.target.value); setOpen(true); setActive(-1); }}
          onFocus={prepare}
          onBlur={() => setOpen(false)}
          onKeyDown={handleKeyDown}
          placeholder="Viatu, frigo, robe…"
          className="min-h-[48px] min-w-0 flex-1 rounded-l-[14px] bg-transparent px-4 text-basalte outline-none placeholder:text-gris"
        />
        <button type="submit" aria-label="Chercher" className="flex w-14 flex-none items-center justify-center rounded-r-[14px] bg-brique text-white transition-colors hover:bg-[#a33608]">
          <Search className="h-6 w-6" strokeWidth={2.5} aria-hidden="true" />
        </button>
      </div>
      {expanded && (
        <ul id="propositions" role="listbox" aria-label="Propositions" className="absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-[14px] bg-white py-1.5 text-basalte shadow-xl">
          {options.map((option, i) => (
            <li
              key={option.key}
              id={`proposition-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => go(option.to)}
              onMouseEnter={() => setActive(i)}
              className={`flex min-h-[56px] cursor-pointer items-center gap-3 px-3 py-1.5 ${i === active ? 'bg-sable' : ''}`}
            >
              <span className="flex h-11 w-11 flex-none items-center justify-center overflow-hidden rounded-[11px] bg-galet">{option.picture}</span>
              <span className="min-w-0">
                <span className="block truncate font-semibold leading-tight">{option.label}</span>
                <span className="block text-[15px] leading-tight text-gris">{option.detail}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
};

export default SearchBox;
