import { lazy } from 'react';

const loaders = {
  Home: () => import('../pages/Home'),
  Listings: () => import('../pages/Listings'),
  ListingDetail: () => import('../pages/ListingDetail'),
  Shops: () => import('../pages/Shops'),
  ShopPage: () => import('../pages/ShopPage'),
  ShopForm: () => import('../pages/ShopForm'),
  Cart: () => import('../pages/Cart'),
  CollectionPage: () => import('../pages/CollectionPage'),
  MyCollections: () => import('../pages/MyCollections'),
  CardanoOption: () => import('../pages/CardanoOption'),
  Login: () => import('../pages/Login'),
  Signup: () => import('../pages/Signup'),
  ForgotPassword: () => import('../pages/ForgotPassword'),
  ResetPassword: () => import('../pages/ResetPassword'),
  Dashboard: () => import('../pages/Dashboard'),
  Profile: () => import('../pages/Profile'),
  CreateProduct: () => import('../pages/CreateProduct'),
  ProductDetail: () => import('../pages/ProductDetail'),
  SellerProfile: () => import('../pages/SellerProfile'),
  Orders: () => import('../pages/Orders'),
  OrderDetail: () => import('../pages/OrderDetail'),
  AdminProducts: () => import('../pages/AdminProducts'),
  AdminRewards: () => import('../pages/AdminRewards'),
  EditProduct: () => import('../pages/EditProduct'),
  Leaderboard: () => import('../pages/Leaderboard'),
  RewardsClaim: () => import('../pages/RewardsClaim'),
};

const loadLayout = () => import('../components/Layout');
const loadBlockchain = () =>
  import('../context/BlockchainContext').then((module) => ({ default: module.BlockchainProvider }));

export const Home = lazy(loaders.Home);
export const Listings = lazy(loaders.Listings);
export const ListingDetail = lazy(loaders.ListingDetail);
export const Shops = lazy(loaders.Shops);
export const ShopPage = lazy(loaders.ShopPage);
export const ShopForm = lazy(loaders.ShopForm);
export const Cart = lazy(loaders.Cart);
export const CollectionPage = lazy(loaders.CollectionPage);
export const MyCollections = lazy(loaders.MyCollections);
export const CardanoOption = lazy(loaders.CardanoOption);
export const Login = lazy(loaders.Login);
export const Signup = lazy(loaders.Signup);
export const ForgotPassword = lazy(loaders.ForgotPassword);
export const ResetPassword = lazy(loaders.ResetPassword);
export const Dashboard = lazy(loaders.Dashboard);
export const Profile = lazy(loaders.Profile);
export const CreateProduct = lazy(loaders.CreateProduct);
export const ProductDetail = lazy(loaders.ProductDetail);
export const SellerProfile = lazy(loaders.SellerProfile);
export const Orders = lazy(loaders.Orders);
export const OrderDetail = lazy(loaders.OrderDetail);
export const AdminProducts = lazy(loaders.AdminProducts);
export const AdminRewards = lazy(loaders.AdminRewards);
export const EditProduct = lazy(loaders.EditProduct);
export const Leaderboard = lazy(loaders.Leaderboard);
export const RewardsClaim = lazy(loaders.RewardsClaim);
export const Layout = lazy(loadLayout);
export const BlockchainProvider = lazy(loadBlockchain);

const PUBLIC: [RegExp, () => Promise<unknown>][] = [
  [/^\/$/, loaders.Home],
  [/^\/annonces$/, loaders.Listings],
  [/^\/annonces\/[^/]+$/, loaders.ListingDetail],
  [/^\/boutiques$/, loaders.Shops],
  [/^\/boutique\/[^/]+$/, loaders.ShopPage],
  [/^\/boutique\/[^/]+\/[^/]+$/, loaders.CollectionPage],
  [/^\/ma-boutique$/, loaders.ShopForm],
  [/^\/ma-boutique\/collections$/, loaders.MyCollections],
  [/^\/panier$/, loaders.Cart],
  [/^\/cardano$/, loaders.CardanoOption],
  [/^\/login$/, loaders.Login],
  [/^\/signup$/, loaders.Signup],
];
const ACCOUNT: [RegExp, () => Promise<unknown>][] = [
  [/^\/dashboard$/, loaders.Dashboard],
  [/^\/orders$/, loaders.Orders],
  [/^\/orders\/[^/]+$/, loaders.OrderDetail],
  [/^\/profile$/, loaders.Profile],
  [/^\/products\/new$/, loaders.CreateProduct],
  [/^\/products\/[^/]+\/edit$/, loaders.EditProduct],
  [/^\/seller\/[^/]+$/, loaders.SellerProfile],
  [/^\/leaderboard$/, loaders.Leaderboard],
];

/** Prépare une page dès que le doigt ou la souris touche son lien, avant même le clic. */
export const preloadPage = (pathname: string) => {
  const find = (pages: typeof PUBLIC) => pages.find(([pattern]) => pattern.test(pathname))?.[1];
  const account = find(ACCOUNT);
  const wanted = account ? [account, loadLayout, loadBlockchain] : [find(PUBLIC)];
  // Hors connexion, le vrai clic affichera l'erreur : ici on n'insiste pas.
  wanted.forEach((loader) => loader?.().catch(() => {}));
};
