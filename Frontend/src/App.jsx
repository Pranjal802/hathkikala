import { lazy, Suspense } from 'react';
import { Routes, Route, useLocation, Link } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import Footer from './components/Footer.jsx';
import WelcomePopup from './components/WelcomePopup.jsx';
import CartDrawer from './components/CartDrawer.jsx';
import LoginModal from './components/LoginModal.jsx';
import QuickViewModal from './components/QuickViewModal.jsx';
import SearchModal from './components/SearchModal.jsx';
import CheckoutModal from './components/CheckoutModal.jsx';
import Notification from './components/Notification.jsx';
import ChatWidget from './components/ChatWidget.jsx';

// Eager load HomePage for fastest first paint; lazy-load secondary/admin pages
import HomePage from './pages/HomePage.jsx';
const ProductsPage = lazy(() => import('./pages/ProductsPage.jsx'));
const ProductDetailPage = lazy(() => import('./pages/ProductDetailPage.jsx'));
const CollectionsPage = lazy(() => import('./pages/CollectionsPage.jsx'));
const AboutPage = lazy(() => import('./pages/AboutPage.jsx'));
const ContactPage = lazy(() => import('./pages/ContactPage.jsx'));
const OrdersPage = lazy(() => import('./pages/OrdersPage.jsx'));
const ProfilePage = lazy(() => import('./pages/ProfilePage.jsx'));
const AdminStudioPage = lazy(() => import('./pages/AdminStudioPage.jsx'));
const GuestOrderTrackingPage = lazy(() => import('./pages/GuestOrderTrackingPage.jsx'));
const WishlistPage = lazy(() => import('./pages/WishlistPage.jsx'));
const VerifyEmailPage = lazy(() => import('./pages/VerifyEmailPage.jsx'));

function PageFallback() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center bg-[#FFF8F2]">
      <div className="w-10 h-10 border-4 border-[#F5E6DA] border-t-[#C97C5D] rounded-full animate-spin" />
    </div>
  );
}

function NotFoundPage() {
  return (
    <div className="min-h-[65vh] bg-[#FFF8F2] flex flex-col items-center justify-center px-4 py-16 text-center space-y-4">
      <span className="text-xs font-bold uppercase tracking-[4px] text-[#C97C5D]">404</span>
      <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#3E2C23]">Page Not Found</h1>
      <p className="text-sm text-[#5C4033]/75 max-w-md">
        The page you are looking for does not exist or may have been moved.
      </p>
      <div className="flex flex-wrap justify-center gap-3 pt-2">
        <Link
          to="/"
          className="px-6 py-3 rounded-2xl bg-[#C97C5D] hover:bg-[#b0674a] text-white font-bold text-sm shadow transition"
        >
          Go to Home
        </Link>
        <Link
          to="/products"
          className="px-6 py-3 rounded-2xl bg-[#F5E6DA] hover:bg-[#E8DDD0] text-[#3E2C23] font-bold text-sm transition"
        >
          Browse Shop
        </Link>
      </div>
    </div>
  );
}

function App() {
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith('/admin');

  return (
    <div className="bg-[#FFF8F2] min-h-screen flex flex-col justify-between overflow-x-clip">
      <Notification />

      {!isAdminRoute && (
        <>
          <WelcomePopup />
          <Navbar />
        </>
      )}

      <main className="flex-1">
        <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/products" element={<ProductsPage />} />
            <Route path="/shop" element={<ProductsPage />} />
            <Route path="/product/:slug" element={<ProductDetailPage />} />
            <Route path="/collections" element={<CollectionsPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/orders" element={<OrdersPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/track-order" element={<GuestOrderTrackingPage />} />
            <Route path="/wishlist" element={<WishlistPage />} />
            <Route path="/verify-email" element={<VerifyEmailPage />} />
            <Route path="/admin" element={<AdminStudioPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </main>

      {!isAdminRoute && <Footer />}

      {/* Customer Modals & Portals */}
      {!isAdminRoute && (
        <>
          <CartDrawer />
          <LoginModal />
          <QuickViewModal />
          <SearchModal />
          <CheckoutModal />
          <ChatWidget />
        </>
      )}
    </div>
  );
}

export default App;
