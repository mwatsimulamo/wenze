import { directionsUrl, hasPin, Place } from '../../utils/places';
import PlaceMap from './PlaceMap';
import { BUTTON_OUTLINE, TITLE } from './styles';

/** Marché, adresse, carte et itinéraire. */
const PlaceView = ({ place, address, name }: { place: Place; address?: string | null; name: string }) => (
  <section aria-label="Où le voir">
    <h2 className={`${TITLE} text-[24px] leading-tight`}>{place.market ?? 'Où le voir'}</h2>
    {address && <p className="mt-1 text-gris">{address}</p>}
    {hasPin(place) && (
      <>
        <div className="mt-3"><PlaceMap label={`Carte : ${name}`} pins={[{ id: 'lieu', lat: place.lat, lng: place.lng, label: name, detail: place.market ?? undefined }]} className="h-[280px]" /></div>
        <a href={directionsUrl(place)} target="_blank" rel="noopener noreferrer" className={`${BUTTON_OUTLINE} mt-3 w-full sm:w-auto`}>Itinéraire</a>
      </>
    )}
  </section>
);

export default PlaceView;
