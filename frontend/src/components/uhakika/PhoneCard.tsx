import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Smartphone } from 'lucide-react';
import { conditionLabel, Phone, phonePrice } from '../../utils/phones';

export const PhonePhoto = ({ src, alt, className = '' }: { src: string | null; alt: string; className?: string }) => {
  const [failed, setFailed] = useState(false);
  return (
    <div className={`flex items-center justify-center overflow-hidden rounded-2xl bg-kivu ${className}`}>
      {src && !failed ? (
        <img src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} className="h-full w-full object-cover" />
      ) : (
        <Smartphone className="h-16 w-16 text-basalte" strokeWidth={1.25} aria-label="Pas de photo" />
      )}
    </div>
  );
};

const PhoneCard = ({ phone }: { phone: Phone }) => (
  <Link to={`/telephones/${phone.id}`} className="group flex flex-col gap-3.5">
    <PhonePhoto src={phone.image_url} alt="" className="h-60" />
    <div>
      <h3 className="font-titre text-[22px] font-bold leading-tight tracking-tight underline-offset-4 group-hover:underline">{phone.title}</h3>
      <p className="mt-1 text-base text-gris">{conditionLabel(phone)}</p>
      <p className="mt-1.5 font-titre text-[28px] font-bold leading-tight tracking-tight">{phonePrice(phone)}</p>
    </div>
  </Link>
);

export default PhoneCard;
