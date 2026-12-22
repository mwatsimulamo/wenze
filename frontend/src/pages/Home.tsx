import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ShieldCheck,
  ArrowRight,
  ShoppingBag,
  Zap,
  CheckCircle,
  Star,
  TrendingUp,
  Smartphone,
  Shirt,
  UtensilsCrossed,
  Wand2,
  Hammer,
  Briefcase,
} from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import { supabase } from "../lib/supabase";
import ProductCard from "../components/ProductCard";

interface HomeStats {
  users: number;
  orders: number;
  completedOrders: number;
}

const Home = () => {
  const { t } = useLanguage();
  const [stats, setStats] = useState<HomeStats | null>(null);
  const [loadingStats, setLoadingStats] = useState<boolean>(true);
  const [trendingProducts, setTrendingProducts] = useState<any[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const [{ count: usersCount }, { count: ordersCount }, { count: completedCount }] =
          await Promise.all([
            supabase.from("profiles").select("id", { count: "exact", head: true }),
            supabase.from("orders").select("*", { count: "exact", head: true }),
            supabase
              .from("orders")
              .select("*", { count: "exact", head: true })
              .eq("status", "completed"),
          ]);

        setStats({
          users: usersCount || 0,
          orders: ordersCount || 0,
          completedOrders: completedCount || 0,
        });
      } catch (e) {
        console.warn("Impossible de charger les statistiques:", e);
        setStats({ users: 0, orders: 0, completedOrders: 0 });
      } finally {
        setLoadingStats(false);
      }
    };

    const fetchTrendingProducts = async () => {
      try {
        const { data, error } = await supabase
          .from("products")
          .select(`
            *,
            profiles:seller_id(full_name, avatar_url, reputation_score, is_verified)
          `)
          .in("status", ["available", "escrow_web2"])
          .order("created_at", { ascending: false })
          .limit(8);

        if (error) throw error;
        setTrendingProducts(data || []);
      } catch (error) {
        console.error("Error fetching trending products:", error);
      } finally {
        setLoadingProducts(false);
      }
    };

    fetchStats();
    fetchTrendingProducts();
  }, []);

  const formatStat = (value: number): string => {
    if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M+`;
    if (value >= 1000) return `${(value / 1000).toFixed(1)}K+`;
    return value.toString();
  };

  const categories = [
    { id: "electronics", name: "Électronique", icon: Smartphone, color: "bg-blue-500" },
    { id: "fashion", name: "Mode", icon: Shirt, color: "bg-pink-500" },
    { id: "food", name: "Aliments", icon: UtensilsCrossed, color: "bg-orange-500" },
    { id: "beauty", name: "Beauté", icon: Wand2, color: "bg-purple-500" },
    { id: "diy", name: "Bricolage", icon: Hammer, color: "bg-yellow-500" },
    { id: "service", name: "Services", icon: Briefcase, color: "bg-green-500" },
  ];

  return (
    <div className="space-y-16 pb-12">
      {/* 1. HERO SECTION AMÉLIORÉ */}
      <div className="relative bg-gradient-to-br from-primary/10 via-white to-cyan-50/50 dark:from-slate-900 dark:via-slate-950 dark:to-slate-900 min-h-[85vh] flex items-center overflow-hidden pt-8 lg:pt-12">
        {/* Background Pattern */}
        <div className="absolute inset-0 opacity-[0.03] dark:opacity-[0.05]">
          <div className="absolute inset-0" style={{
            backgroundImage: `radial-gradient(circle at 2px 2px, currentColor 1px, transparent 0)`,
            backgroundSize: '40px 40px',
          }} />
        </div>
        
        {/* Background Image avec overlay amélioré */}
        <div className="absolute inset-0 opacity-[0.08] dark:opacity-[0.03]">
          <img
            src="/image.png"
            alt="Wenze Marketplace"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-primary/30 via-transparent to-cyan-50/60 dark:from-slate-900/60 dark:via-transparent dark:to-slate-950/60" />
        </div>
        
        <div className="container mx-auto px-4 lg:px-8 relative z-10 py-12 lg:py-16 max-w-7xl">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-center">
            {/* Text Content - Design amélioré */}
            <div className="text-center lg:text-left space-y-5">
              {/* Badge amélioré */}
              <div className="inline-flex items-center gap-3 px-5 py-2.5 rounded-full bg-gradient-to-r from-primary/15 to-blue-500/10 border border-primary/30 text-primary text-sm font-bold mb-2 hover:from-primary/25 hover:to-blue-500/20 hover:scale-105 transition-all duration-300 shadow-lg shadow-primary/10">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-primary"></span>
                </span>
                {t("home.badge") || "Marketplace N°1 en RDC"}
              </div>

              {/* Titre amélioré avec couleurs - Taille réduite */}
              <h1 className="text-3xl sm:text-4xl lg:text-5xl xl:text-[3.5rem] font-bold tracking-wide leading-[1.2] mb-5">
                <span className="block animate-fade-in">
                  {t("home.title") ? (
                    <>
                      <span className="bg-gradient-to-r from-primary via-blue-600 to-cyan-500 bg-clip-text text-transparent font-black">
                        Wenze:
                      </span>
                      <span className="text-slate-700 dark:text-slate-200 ml-2">
                        Soko ya kwetu,
                      </span>
                      <br className="hidden sm:block" />
                      <span className="bg-gradient-to-r from-emerald-600 via-green-500 to-teal-500 bg-clip-text text-transparent font-black">
                        usalama ya biashara yetu
                      </span>
                    </>
                  ) : (
                    <span className="bg-gradient-to-r from-primary via-blue-600 to-cyan-500 bg-clip-text text-transparent">
                      {t("home.title")}
                    </span>
                  )}
                </span>
              </h1>

              {/* Description améliorée avec couleurs - Taille réduite */}
              <p className="text-base sm:text-lg lg:text-xl max-w-xl mx-auto lg:mx-0 leading-relaxed font-medium text-justify lg:text-left">
                {t("home.description") ? (
                  <>
                    <span className="text-slate-700 dark:text-slate-300">
                      Achetez, vendez, échangez avec une{' '}
                    </span>
                    <span className="text-primary font-semibold">
                      garantie de sécurité totale
                    </span>
                    <span className="text-slate-700 dark:text-slate-300">
                      {' '}grâce à la{' '}
                    </span>
                    <span className="bg-gradient-to-r from-blue-600 to-cyan-500 bg-clip-text text-transparent font-semibold">
                      technologie Blockchain
                    </span>
                    <span className="text-slate-700 dark:text-slate-300">.</span>
                  </>
                ) : (
                  <span className="text-slate-600 dark:text-slate-300">
                    {t("home.description")}
                  </span>
                )}
              </p>

              {/* CTA Principal amélioré */}
              <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4">
                <Link
                  to="/products"
                  className="group inline-flex items-center gap-3 bg-gradient-to-r from-primary via-blue-600 to-cyan-500 text-white px-10 py-5 rounded-2xl font-bold text-lg hover:shadow-2xl hover:shadow-primary/50 hover:scale-105 hover:-translate-y-1 transition-all duration-300 relative overflow-hidden"
                >
                  <span className="relative z-10 flex items-center gap-3">
                    <ShoppingBag className="w-6 h-6 group-hover:rotate-12 transition-transform duration-300" />
                    Explorer le marché
                    <ArrowRight className="w-5 h-5 group-hover:translate-x-2 transition-transform duration-300" />
                  </span>
                  <div className="absolute inset-0 bg-gradient-to-r from-cyan-500 to-primary opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                </Link>
                
                <Link
                  to="/signup"
                  className="inline-flex items-center gap-2 px-8 py-5 rounded-2xl font-bold text-lg border-2 border-primary text-primary hover:bg-primary hover:text-white transition-all duration-300 hover:scale-105"
                >
                  Créer un compte
                </Link>
              </div>

              {/* Trust Indicators améliorés - Centrés */}
              <div className="flex flex-wrap items-center justify-center gap-6 pt-4">
                <div className="flex items-center gap-2.5 bg-white/60 dark:bg-slate-800/60 backdrop-blur-sm px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700">
                  <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0" />
                  <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">Escrow Blockchain</span>
                </div>
                <div className="flex items-center gap-2.5 bg-white/60 dark:bg-slate-800/60 backdrop-blur-sm px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700">
                  <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0" />
                  <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">Vendeurs Vérifiés</span>
                </div>
                <div className="flex items-center gap-2.5 bg-white/60 dark:bg-slate-800/60 backdrop-blur-sm px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700">
                  <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0" />
                  <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">Support 24/7</span>
                </div>
              </div>
            </div>

            {/* Image Section améliorée - Taille ajustée pour ne pas dépasser */}
            <div className="hidden lg:block relative overflow-hidden">
              <div className="relative rounded-3xl overflow-hidden shadow-2xl border-4 border-white dark:border-slate-800 transform hover:scale-[1.02] transition-transform duration-500">
                <img
                  src="/image.png"
                  alt="Wenze Marketplace - Commerce sécurisé en RDC"
                  className="w-full h-auto object-cover max-h-[650px]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-900/70 via-slate-900/20 to-transparent" />
                <div className="absolute bottom-6 left-6 right-6">
                  <div className="bg-white/15 backdrop-blur-xl border border-white/30 p-5 rounded-2xl shadow-2xl">
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-4">
                        <div className="bg-gradient-to-br from-green-500 to-emerald-600 p-3 rounded-xl shadow-lg">
                          <ShieldCheck className="w-6 h-6 text-white" />
                        </div>
                        <div>
                          <p className="font-bold text-white text-base mb-1">
                            Sécurisé par Cardano
                          </p>
                          <p className="text-xs text-slate-200">
                            Fonds protégés en escrow
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center justify-center bg-white/10 p-2 rounded-xl">
                        <img
                          src="/cardano-logo.png"
                          alt="Cardano"
                          className="h-14 w-auto object-contain"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              
              {/* Badge flottant amélioré */}
              <div className="absolute -top-4 -right-4 bg-gradient-to-br from-primary to-blue-600 text-white px-6 py-3 rounded-2xl shadow-2xl transform rotate-6 hover:rotate-0 transition-transform duration-300 z-10">
                <p className="text-sm font-bold">Made in Goma 🌋</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. STATS AMÉLIORÉES */}
      <div className="container mx-auto px-4 lg:px-8 -mt-12 relative z-20">
        <div className="bg-white dark:bg-slate-800 rounded-3xl border-2 border-slate-200 dark:border-slate-700 shadow-2xl p-10 backdrop-blur-xl">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="text-center group">
              <div className="text-5xl font-black bg-gradient-to-r from-primary to-blue-600 bg-clip-text text-transparent mb-3 group-hover:scale-110 transition-transform duration-300">
                {loadingStats ? "…" : formatStat(stats?.users ?? 0)}
              </div>
              <div className="text-sm font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                {t("home.stats.users") || "Utilisateurs"}
              </div>
            </div>
            <div className="text-center border-l border-r border-slate-200 dark:border-slate-700 group">
              <div className="text-5xl font-black bg-gradient-to-r from-primary to-blue-600 bg-clip-text text-transparent mb-3 group-hover:scale-110 transition-transform duration-300">
                {loadingStats ? "…" : formatStat(stats?.orders ?? 0)}
              </div>
              <div className="text-sm font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                {t("home.stats.transactions") || "Transactions"}
              </div>
            </div>
            <div className="text-center group">
              <div className="text-5xl font-black bg-gradient-to-r from-primary to-blue-600 bg-clip-text text-transparent mb-3 group-hover:scale-110 transition-transform duration-300">
                {loadingStats ? "…" : formatStat(stats?.completedOrders ?? 0)}
              </div>
              <div className="text-sm font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                Escrow complétés
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. CATÉGORIES POPULAIRES - Design amélioré */}
      <div className="container mx-auto px-4 lg:px-8">
        <div className="text-center mb-12">
          <h2 className="text-4xl md:text-5xl font-black text-slate-900 dark:text-white mb-4 bg-gradient-to-r from-slate-900 to-slate-700 dark:from-white dark:to-slate-200 bg-clip-text text-transparent">
            Parcourir par catégorie
          </h2>
          <p className="text-lg text-slate-600 dark:text-slate-400 font-medium">
            Trouvez exactement ce que vous cherchez
          </p>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-5">
          {categories.map((category, index) => (
            <Link
              key={category.id}
              to={`/products?category=${category.id}`}
              className="group bg-white dark:bg-slate-800 rounded-2xl border-2 border-slate-200 dark:border-slate-700 p-8 text-center hover:border-primary hover:shadow-2xl hover:shadow-primary/20 hover:-translate-y-2 transition-all duration-300 animate-scale-in"
              style={{ animationDelay: `${index * 0.1}s` }}
            >
              <div className={`w-20 h-20 ${category.color} rounded-2xl flex items-center justify-center mx-auto mb-4 group-hover:scale-110 group-hover:rotate-6 transition-all duration-300 shadow-xl group-hover:shadow-2xl`}>
                <category.icon className="w-10 h-10 text-white" />
              </div>
              <div className="font-bold text-base text-slate-900 dark:text-white group-hover:text-primary transition-colors">
                {category.name}
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* 4. PRODUITS TENDANCES */}
      {!loadingProducts && trendingProducts.length > 0 && (
        <div className="container mx-auto px-4 lg:px-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-3xl md:text-4xl font-bold text-slate-900 dark:text-white mb-2">
                Produits tendances
              </h2>
              <p className="text-slate-500 dark:text-slate-400">
                Les produits les plus populaires en ce moment
              </p>
            </div>
            <Link
              to="/products"
              className="hidden md:flex items-center gap-2 text-primary font-semibold hover:gap-3 transition-all"
            >
              Voir tout
              <ArrowRight className="w-5 h-5" />
            </Link>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 md:gap-6">
            {trendingProducts.slice(0, 8).map((product) => (
              <ProductCard
                key={product.id}
                id={product.id}
                title={product.title}
                image_url={product.image_url}
                price_ada={product.price_ada}
                price_fc={product.price_fc}
                location={product.location}
                category={product.category}
                created_at={product.created_at}
                seller={product.profiles}
                isTrending={true}
              />
            ))}
          </div>
          <div className="text-center mt-8 md:hidden">
            <Link
              to="/products"
              className="inline-flex items-center gap-2 text-primary font-semibold"
            >
              Voir tout
              <ArrowRight className="w-5 h-5" />
            </Link>
          </div>
        </div>
      )}

      {/* 5. COMMENT ÇA MARCHE */}
      <div className="container mx-auto px-4 lg:px-8">
        <div className="bg-gradient-to-br from-primary/5 to-cyan-50 dark:from-slate-800 dark:to-slate-900 rounded-3xl p-8 md:p-12">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-slate-900 dark:text-white mb-3">
              Comment ça marche ?
            </h2>
            <p className="text-slate-500 dark:text-slate-400 max-w-2xl mx-auto">
              Trois étapes simples pour acheter et vendre en toute sécurité
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="text-center group hover-lift">
              <div className="w-20 h-20 bg-gradient-to-br from-primary to-blue-600 rounded-2xl flex items-center justify-center text-white text-3xl font-bold mx-auto mb-4 shadow-lg group-hover:scale-110 group-hover:shadow-xl group-hover:shadow-primary/30 transition-all duration-300">
                1
              </div>
              <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
                Choisissez un produit
              </h3>
              <p className="text-slate-500 dark:text-slate-400">
                Parcourez notre marketplace et trouvez ce qui vous intéresse
              </p>
            </div>
            <div className="text-center group hover-lift">
              <div className="w-20 h-20 bg-gradient-to-br from-primary to-blue-600 rounded-2xl flex items-center justify-center text-white text-3xl font-bold mx-auto mb-4 shadow-lg group-hover:scale-110 group-hover:shadow-xl group-hover:shadow-primary/30 transition-all duration-300">
                2
              </div>
              <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
                Paiement sécurisé
              </h3>
              <p className="text-slate-500 dark:text-slate-400">
                Les fonds sont bloqués en escrow blockchain jusqu'à la livraison
              </p>
            </div>
            <div className="text-center group hover-lift">
              <div className="w-20 h-20 bg-gradient-to-br from-primary to-blue-600 rounded-2xl flex items-center justify-center text-white text-3xl font-bold mx-auto mb-4 shadow-lg group-hover:scale-110 group-hover:shadow-xl group-hover:shadow-primary/30 transition-all duration-300">
                3
              </div>
              <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
                Confirmez la réception
              </h3>
              <p className="text-slate-500 dark:text-slate-400">
                Validez votre commande et les fonds sont libérés automatiquement
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 6. CTA FINAL */}
      <div className="container mx-auto px-4 lg:px-8">
        <div className="bg-gradient-to-r from-primary to-blue-600 rounded-3xl p-12 text-center text-white">
          <h2 className="text-3xl md:text-4xl font-bold mb-4">
            Prêt à commencer ?
          </h2>
          <p className="text-xl text-white/90 mb-8 max-w-2xl mx-auto">
            Rejoignez des milliers d'utilisateurs qui font confiance à WENZE
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              to="/products"
              className="bg-white text-primary px-8 py-4 rounded-xl font-bold hover:bg-slate-100 hover:scale-105 hover:shadow-xl transition-all duration-300"
            >
              Explorer le marché
            </Link>
            <Link
              to="/signup"
              className="bg-white/10 backdrop-blur-sm border-2 border-white/30 text-white px-8 py-4 rounded-xl font-bold hover:bg-white/20 hover:scale-105 hover:shadow-xl transition-all duration-300"
            >
              Créer un compte
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Home;
