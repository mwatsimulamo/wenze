import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Listing, listingPrice } from '../../utils/listings';
import { searchListings, suggestCategories } from '../../utils/search';
import { BUTTON_LIGHT } from './styles';

/** Recherche avec propositions : catégories et annonces, pendant la frappe. */
const SearchBox = ({ listings }: { listings: Listing[] }) => {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const options = useMemo(() => {
    if (query.trim().length < 2) return [];
    return [
      ...suggestCategories(query).map(({ id, name, icon: Icon }) => ({
        key: `c-${id}`, to: `/annonces?categorie=${id}`, label: name, detail: 'Catégorie', image: null as string | null, icon: <Icon className="h-6 w-6" aria-hidden="true" />,
      })),
      ...searchListings(listings, query).slice(0, 4).map((listing) => ({
        key: listing.id, to: `/annonces/${listing.id}`, label: listing.title, detail: listingPrice(listing), image: listing.image_url, icon: null,
      })),
    ];
  }, [listings, query]);

  const expanded = open && options.length > 0;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (expanded && options[active]) navigate(options[active].to);
    else navigate(query.trim() ? `/annonces?q=${encodeURIComponent(query.trim())}` : '/annonces');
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
    <form onSubmit={handleSubmit} role="search" className="mt-7 flex max-w-[520px] flex-wrap gap-2.5">
      <label htmlFor="recherche" className="w-full font-medium">Que cherchez-vous ?</label>
      <div className="relative min-w-0 flex-[1_1_180px]">
        <input
          id="recherche"
          type="search"
          role="combobox"
          autoComplete="off"
          aria-expanded={expanded}
          aria-controls="propositions"
          aria-autocomplete="list"
          aria-activedescendant={expanded && active >= 0 ? `proposition-${active}` : undefined}
          value={query}
          onChange={(event) => { setQuery(event.target.value); setOpen(true); setActive(-1); }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={handleKeyDown}
          placeholder="Viatu, frigo…"
          className="min-h-[52px] w-full rounded-xl bg-white px-4 text-basalte placeholder:text-gris focus:outline focus:outline-[3px] focus:outline-offset-2 focus:outline-kivu"
        />
        {expanded && (
          <ul id="propositions" role="listbox" aria-label="Propositions" className="absolute left-0 top-full w-[min(calc(100vw-40px),520px)] z-20 mt-2 overflow-hidden rounded-xl bg-white py-1.5 text-basalte shadow-xl">
            {options.map((option, i) => (
              <li
                key={option.key}
                id={`proposition-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => navigate(option.to)}
                onMouseEnter={() => setActive(i)}
                className={`flex min-h-[56px] cursor-pointer items-center gap-3 px-3 py-1.5 ${i === active ? 'bg-kivu' : ''}`}
              >
                <span className="flex h-11 w-11 flex-none items-center justify-center overflow-hidden rounded-lg bg-brume">
                  {option.image ? <img src={option.image} alt="" className="h-full w-full object-cover" /> : option.icon}
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-semibold leading-tight">{option.label}</span>
                  <span className="block text-[15px] leading-tight text-gris">{option.detail}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <button type="submit" className={`${BUTTON_LIGHT} !bg-kivu hover:!bg-white`}>Chercher</button>
      <p className="w-full text-[15px] text-[#b9c6ca]">Essayez « chaussures moins de 50 000 ».</p>
    </form>
  );
};

export default SearchBox;
