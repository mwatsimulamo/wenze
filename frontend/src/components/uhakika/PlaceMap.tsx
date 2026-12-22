import { Component, lazy, ReactNode, Suspense, useEffect, useRef, useState } from 'react';
import type { MapProps } from './LeafletMap';

const LeafletMap = lazy(() => import('./LeafletMap'));

/** La carte est un complément : si elle ne se charge pas, la page reste utile. */
class MapBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    return this.state.failed ? <p className="rounded-[18px] bg-sable p-5">La carte ne se charge pas. Vérifiez votre connexion.</p> : this.props.children;
  }
}

/** Carte chargée seulement quand elle approche de l'écran, pour économiser les mégas. */
const PlaceMap = (props: MapProps) => {
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (near) return;
    const check = () => {
      const rect = box.current?.getBoundingClientRect();
      if (rect && rect.top < window.innerHeight + 200 && rect.bottom > -200) setNear(true);
    };
    check();
    window.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', check);
    return () => {
      window.removeEventListener('scroll', check);
      window.removeEventListener('resize', check);
    };
  }, [near]);
  const empty = <div className={`rounded-[18px] bg-sable ${props.className ?? ''}`} />;
  return <div ref={box}>{near ? <MapBoundary><Suspense fallback={empty}><LeafletMap {...props} /></Suspense></MapBoundary> : empty}</div>;
};

export default PlaceMap;
