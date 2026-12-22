import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Package } from 'lucide-react';
import { Order, orderPrice, orderStatus } from '../../utils/account';

const formatDate = (date: string) => new Date(date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });

const Photo = ({ src }: { src: string | null | undefined }) => {
  const [failed, setFailed] = useState(false);
  return (
    <span className="flex h-16 w-16 flex-none items-center justify-center overflow-hidden rounded-xl bg-sable text-basalte">
      {src && !failed
        ? <img src={src} alt="" loading="lazy" onError={() => setFailed(true)} className="h-full w-full object-cover" />
        : <Package className="h-7 w-7" strokeWidth={1.5} aria-hidden="true" />}
    </span>
  );
};

const OrderRow = ({ order, userId, action }: { order: Order; userId: string; action?: string | null }) => {
  const buying = order.buyer_id === userId;
  const other = (buying ? order.seller : order.buyer)?.full_name;
  return (
    <Link
      to={`/orders/${order.id}`}
      className="flex items-center gap-4 rounded-2xl bg-white p-3.5 transition-colors hover:bg-galet focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-basalte dark:bg-gray-800 dark:hover:bg-gray-700 dark:focus-visible:outline-sable"
    >
      <Photo src={order.products?.image_url} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold text-basalte dark:text-white">{order.products?.title || 'Produit'}</span>
        <span className={`block text-[15px] leading-snug text-gris dark:text-gray-300 ${action ? "" : "truncate"}`}>
          {action ?? `${buying ? 'Achat' : 'Vente'}${other ? `, ${other}` : ''}, ${formatDate(order.created_at)}`}
        </span>
        <span className="block font-semibold text-basalte dark:text-white sm:hidden">{orderPrice(order)}{!action && `, ${orderStatus(order).toLowerCase()}`}</span>
      </span>
      <span className="hidden text-right sm:block">
        <span className="block font-semibold text-basalte dark:text-white">{orderPrice(order)}</span>
        <span className="block text-[15px] text-gris dark:text-gray-300">{orderStatus(order)}</span>
      </span>
      <ChevronRight className="h-5 w-5 flex-none text-gris dark:text-gray-400" aria-hidden="true" />
    </Link>
  );
};

export default OrderRow;
