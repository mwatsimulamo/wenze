import { Link } from 'react-router-dom';
import { CATEGORIES, categoryOf } from '../../utils/categories';
import { Listing } from '../../utils/listings';
import { ListingPhoto } from './ListingCard';

/** Les catégories qui ont des annonces passent devant, avec leur dernière photo. */
const CategoryTiles = ({ listings }: { listings: Listing[] }) => {
  const groups = CATEGORIES.map((category) => {
    const items = listings.filter((listing) => categoryOf(listing).id === category.id);
    return { category, count: items.length, cover: items.find((item) => item.image_url) ?? items[0] };
  });
  const filled = groups.filter(({ count }) => count > 0).sort((a, b) => b.count - a.count);
  const empty = groups.filter(({ count }) => count === 0);

  return (
    <>
      {filled.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
          {filled.map(({ category: { id, name, icon: Icon }, count, cover }) => (
            <li key={id}>
              <Link to={`/annonces?categorie=${id}`} className="group block h-full overflow-hidden rounded-[18px] border border-[#e6e3dc] bg-white transition-shadow hover:shadow-[0_10px_30px_rgba(10,10,10,.09)]">
                <ListingPhoto listing={cover} alt="" className="aspect-[16/9]" />
                <span className="relative block px-3 pb-4 sm:px-5 sm:pb-5">
                  <span className="-mt-6 flex h-11 w-11 items-center justify-center rounded-[13px] border-[3px] border-white bg-basalte text-white sm:-mt-7 sm:h-[54px] sm:w-[54px] sm:rounded-[15px]">
                    <Icon className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true" />
                  </span>
                  <span className="mt-2.5 block text-[17px] font-bold leading-tight sm:text-[20px]">{name}</span>
                  <span className="mt-1 block text-[15px] text-gris">{count > 1 ? `${count} annonces` : '1 annonce'}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {empty.length > 0 && (
        <ul className={`flex flex-wrap gap-2.5 ${filled.length ? 'mt-6' : ''}`}>
          {empty.map(({ category: { id, name, icon: Icon } }) => (
            <li key={id}>
              <Link to={`/annonces?categorie=${id}`} className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-sable px-4 text-base font-medium hover:bg-galet">
                <Icon className="h-5 w-5" aria-hidden="true" />{name}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
};

export default CategoryTiles;
