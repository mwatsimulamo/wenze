import React, { Suspense, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useParams } from 'react-router-dom';
import { useReturnPath, useReturnState } from './utils/returnTo';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppSkeleton, PageSkeleton } from './components/uhakika/Loading';
import PublicLayout from './components/uhakika/PublicLayout';
import {
  Admin, AdminRewards, BlockchainProvider, CardanoOption, Cart, CollectionPage, CreateProduct, Dashboard, EditProduct, ForgotPassword,
  Home, Layout, Leaderboard, ListingDetail, Listings, Login, MyCollections, OrderDetail, Orders, preloadPage, ProductDetail, Profile,
  ResetPassword, RewardsClaim, SellerProfile, ShopForm, ShopPage, Shops, Signup,
} from './utils/pages';
import { ToastProvider } from './components/Toast';
import { ExchangeRateProvider } from './context/ExchangeRateContext';

// Un lien touché ou survolé prépare sa page.
const useLinkPreload = () => {
  useEffect(() => {
    const prepare = (event: Event) => {
      const link = (event.target as Element | null)?.closest?.('a[href^="/"]');
      if (link) preloadPage(new URL((link as HTMLAnchorElement).href).pathname);
    };
    const events = ['pointerover', 'touchstart', 'focusin'] as const;
    events.forEach((name) => document.addEventListener(name, prepare, { passive: true }));
    return () => events.forEach((name) => document.removeEventListener(name, prepare));
  }, []);
};

/** Attend de savoir qui est connecté, sans bloquer les pages publiques. */
const WaitForAuth = ({ children }: { children: React.ReactNode }) =>
  useAuth().loading ? <AppSkeleton /> : <>{children}</>;

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, loading } = useAuth();
  const returnState = useReturnState();
  if (loading) return <PageSkeleton />;
  return user ? <>{children}</> : <Navigate to="/login" state={returnState} replace />;
};

// Redirect authenticated users away from auth pages
const AuthRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, loading } = useAuth();
  const returnPath = useReturnPath();
  if (loading) return <AppSkeleton />;
  return user ? <Navigate to={returnPath} replace /> : <>{children}</>;
};

// Les anciens liens déjà partagés continuent de marcher.
const ToListing = () => <Navigate to={`/annonces/${useParams().id}`} replace />;

function App() {
  useLinkPreload();

  return (
    <AuthProvider>
        <ExchangeRateProvider>
          <ToastProvider>
            <Router>
            <Suspense fallback={<AppSkeleton />}>
              <Routes>
                {/* Auth pages - Full screen without Layout */}
                <Route path="/login" element={
                  <AuthRoute>
                    <Login />
                  </AuthRoute>
                } />
                <Route path="/signup" element={
                  <AuthRoute>
                    <Signup />
                  </AuthRoute>
                } />
                <Route path="/forgot-password" element={
                  <AuthRoute>
                    <ForgotPassword />
                  </AuthRoute>
                } />
                <Route path="/reset-password" element={<WaitForAuth><ResetPassword /></WaitForAuth>} />

                {/* Pages publiques Uhakika */}
                <Route element={<PublicLayout />}>
                  <Route path="/" element={<Home />} />
                  <Route path="/annonces" element={<Listings />} />
                  <Route path="/annonces/:id" element={<ListingDetail />} />
                  <Route path="/boutiques" element={<Shops />} />
                  <Route path="/boutique/:slug" element={<ShopPage />} />
                  <Route path="/boutique/:slug/:collection" element={<CollectionPage />} />
                  <Route path="/panier" element={<Cart />} />
                  <Route path="/ma-boutique/collections" element={<ProtectedRoute><MyCollections /></ProtectedRoute>} />
                  <Route path="/ma-boutique" element={<ProtectedRoute><ShopForm /></ProtectedRoute>} />
                  <Route path="/cardano" element={<CardanoOption />} />
                </Route>

                <Route path="/telephones" element={<Navigate to="/annonces?categorie=telephones" replace />} />
                <Route path="/telephones/:id" element={<ToListing />} />
                <Route path="/products" element={<Navigate to="/annonces" replace />} />
                {/* All other pages with Layout */}
                <Route path="/*" element={
                  <WaitForAuth>
                  <BlockchainProvider>
                  <Layout>
                    <Suspense fallback={<PageSkeleton />}>
                      <Routes>
                        <Route path="/products/:id" element={<ToListing />} />
                        <Route path="/annonces/:id/cardano" element={<ProductDetail />} />
                        <Route path="/seller/:id" element={<SellerProfile />} />
                        <Route path="/leaderboard" element={<Leaderboard />} />
                        <Route path="/rewards/claim" element={
                          <ProtectedRoute>
                            <RewardsClaim />
                          </ProtectedRoute>
                        } />
                        <Route path="/products/new" element={
                          <ProtectedRoute>
                            <CreateProduct />
                          </ProtectedRoute>
                        } />
                        <Route path="/products/:id/edit" element={
                          <ProtectedRoute>
                            <EditProduct />
                          </ProtectedRoute>
                        } />
                        
                        {/* Protected Routes */}
                        <Route path="/dashboard" element={
                          <ProtectedRoute>
                            <Dashboard />
                          </ProtectedRoute>
                        } />
                        <Route path="/profile" element={
                          <ProtectedRoute>
                            <Profile />
                          </ProtectedRoute>
                        } />
                        <Route path="/orders" element={
                          <ProtectedRoute>
                            <Orders />
                          </ProtectedRoute>
                        } />
                        <Route path="/orders/:id" element={
                          <ProtectedRoute>
                            <OrderDetail />
                          </ProtectedRoute>
                        } />
                        <Route path="/admin" element={
                          <ProtectedRoute>
                            <Admin />
                          </ProtectedRoute>
                        } />
                        <Route path="/admin/products" element={<Navigate to="/admin?vue=annonces" replace />} />
                        <Route path="/admin/rewards" element={
                          <ProtectedRoute>
                            <AdminRewards />
                          </ProtectedRoute>
                        } />
                      </Routes>
                    </Suspense>
                  </Layout>
                  </BlockchainProvider>
                  </WaitForAuth>
                } />
              </Routes>
            </Suspense>
          </Router>
        </ToastProvider>
      </ExchangeRateProvider>
    </AuthProvider>
  );
}

export default App;

