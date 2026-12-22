import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { RowsSkeleton } from '../components/uhakika/Loading';
import OrderRow from '../components/uhakika/OrderRow';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { fetchOrders, nextAction, Order, ordersKey } from '../utils/account';
import { useCached } from '../utils/liveData';

const NONE: Order[] = [];

const Orders = () => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const userId = user!.id;
  const { data, failed } = useCached(ordersKey(userId), () => fetchOrders(userId));
  const [filter, setFilter] = useState<'all' | 'buyer' | 'seller'>('all');
  const orders = data ?? NONE;

  const filteredOrders = orders.filter(order => {
    if (filter === 'buyer') return order.buyer_id === user?.id;
    if (filter === 'seller') return order.seller_id === user?.id;
    return true;
  });

  return (
    <div className="max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold text-dark dark:text-white">{t('orders.title')}</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">
            {data && orders.length} {data && (t('orders.title') === 'Mes activités' ? `activité${orders.length !== 1 ? 's' : ''} au total` : `agizo${orders.length !== 1 ? 's' : ''} jumla`)}
          </p>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center bg-gray-100 rounded-xl p-1 dark:bg-gray-700">
          <button
            onClick={() => setFilter('all')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
              filter === 'all' ? 'bg-white shadow text-dark dark:bg-gray-800 dark:text-white' : 'text-gray-500 hover:text-dark dark:text-gray-400 dark:hover:text-white'
            }`}
          >
            {t('orders.title') === 'Mes activités' ? 'Toutes' : 'Zote'}
          </button>
          <button
            onClick={() => setFilter('buyer')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
              filter === 'buyer' ? 'bg-white dark:bg-gray-800 shadow text-dark dark:text-white' : 'text-gray-500 dark:text-gray-400 hover:text-dark dark:hover:text-white'
            }`}
          >
            {t('orders.title') === 'Mes activités' ? 'Achats' : 'Kununua'}
          </button>
          <button
            onClick={() => setFilter('seller')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
              filter === 'seller' ? 'bg-white dark:bg-gray-800 shadow text-dark dark:text-white' : 'text-gray-500 dark:text-gray-400 hover:text-dark dark:hover:text-white'
            }`}
          >
            {t('orders.title') === 'Mes activités' ? 'Ventes' : 'Kuuzwa'}
          </button>
        </div>
      </div>

      {/* Orders List */}
      {failed ? (
        <p role="alert" className="text-basalte dark:text-white">Vos commandes ne se chargent pas. Vérifiez votre connexion, puis rechargez la page.</p>
      ) : !data ? (
        <RowsSkeleton />
      ) : filteredOrders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center dark:bg-gray-800 dark:border-gray-700">
          <h3 className="text-xl font-bold text-dark dark:text-white mb-2">{t('orders.empty')}</h3>
          <p className="text-gray-500 dark:text-gray-400 mb-6">
            {filter === 'buyer' 
              ? (t('orders.title') === 'Mes activités' ? "Vous n'avez pas encore effectué d'achat." : "Hujanunua chochote bado.")
              : filter === 'seller'
              ? (t('orders.title') === 'Mes activités' ? "Vous n'avez pas encore reçu de commande." : "Hujapokea agizo lolote bado.")
              : t('orders.empty')
            }
          </p>
          <Link 
            to="/products" 
            className="inline-flex items-center gap-2 btn-primary"
          >
            {t('products.title')}
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-2.5">
          {filteredOrders.map((order) => (
            <li key={order.id}><OrderRow order={order} userId={userId} action={nextAction(order, userId)} /></li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default Orders;
