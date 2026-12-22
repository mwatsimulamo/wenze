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
        <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-4">
          {filled.map(({ category, count, cover }) => (
            <li key={category.id}>
              <Link to={`/annonces?categorie=${category.id}`} className="group flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-3.5">
                <ListingPhoto listing={cover} alt="" className="h-[104px] w-full flex-none sm:h-[92px] sm:w-[92px]" />
                <span className="min-w-0">
                  <span className="block font-titre text-[18px] font-bold leading-tight tracking-tight underline-offset-4 group-hover:underline lg:text-[21px]">{category.name}</span>
                  <span className="mt-1 block text-[15px] text-gris">{count > 1 ? `${count} annonces` : '1 annonce'}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {empty.length > 0 && (
        <ul className={`flex flex-wrap gap-2.5 ${filled.length ? 'mt-8' : ''}`}>
          {empty.map(({ category: { id, name, icon: Icon } }) => (
            <li key={id}>
              <Link to={`/annonces?categorie=${id}`} className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-brume px-4 text-base font-medium hover:bg-kivu">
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
