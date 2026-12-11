import React, { useState, useEffect, Suspense, lazy } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { toast, Toaster } from 'sonner';
import Navbar from './components/Navbar.jsx';
import Footer from './components/Footer.jsx';
import CartSidebar from './components/CartSidebar.jsx';
import LoadingScreen from './components/LoadingScreen.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import AlertModal from './components/AlertModal.jsx';
import { CartProvider } from './context/CartContext.jsx';
import { useAuth } from './context/AuthContext.jsx';
import { getMenuItems, getSettings } from './services/db.js';
import { buildSessionExpiredMessage } from './utils/orderUtils.js';

// Carga perezosa (Lazy Loading) de las páginas principales
const Home = lazy(() => import('./pages/Home.jsx'));
const Admin = lazy(() => import('./pages/Admin.jsx'));
const Menu = lazy(() => import('./pages/Menu.jsx'));
const Login = lazy(() => import('./pages/Login.jsx'));

const preloadAndDecodeImage = (src) => {
  if (!src) return Promise.resolve();
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {}).finally(resolve);
      } else {
        resolve();
      }
    };
    img.onerror = () => resolve();
    img.src = src;
  });
};

// Ruta Protegida
const ProtectedRoute = ({ children }) => {
  const { user, isAdmin, loading, sessionExpiredMinutes } = useAuth();
  
  if (loading) return <LoadingScreen />;
  
  if (!user) {
    if (sessionExpiredMinutes) {
      return <div style={{ minHeight: '100vh', background: 'var(--bg-primary)' }} />;
    }
    return <Navigate to="/login" replace />;
  }
  
  if (!isAdmin) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-primary)', padding: '1rem' }}>
        <div 
          className="glass"
          style={{ maxWidth: '400px', width: '100%', padding: '3rem 2rem', borderRadius: '16px', border: '1px solid var(--accent-pink)', position: 'relative', overflow: 'hidden', textAlign: 'center' }}
        >
          <div style={{ position: 'absolute', top: '-50px', right: '-50px', width: '150px', height: '150px', background: 'var(--accent-pink)', filter: 'blur(80px)', opacity: 0.2, zIndex: 0 }} />
          
          <div style={{ position: 'relative', zIndex: 1 }}>
            <h1 style={{ color: 'var(--accent-pink)', marginBottom: '1rem', fontSize: '2rem', fontWeight: '900', textTransform: 'uppercase', letterSpacing: '1px' }}>Acceso Denegado</h1>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '2.5rem', lineHeight: '1.6' }}>
              Tu cuenta ha iniciado sesión correctamente, pero no cuentas con permisos para entrar al Panel de Administrador.
            </p>
            <button 
              className="cta-button" 
              onClick={() => window.location.href = '/'}
              style={{ width: '100%', display: 'flex', justifyContent: 'center', alignItems: 'center' }}
            >
              Volver a la Tienda
            </button>
          </div>
        </div>
      </div>
    );
  }
  
  return children;
};

const NetworkStatus = () => {
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      toast.success('¡Conexión restaurada! Todo vuelve a funcionar normal.', { duration: 4000 });
    };
    const handleOffline = () => {
      setIsOnline(false);
      toast.error('⚠️ Estás sin conexión. Algunas funciones no estarán disponibles.', { 
        duration: Infinity, 
        action: {
          label: 'Recargar',
          onClick: () => window.location.reload()
        }
      });
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div style={{
      position: 'fixed', bottom: 0, left: 0, right: 0, 
      backgroundColor: '#ef4444', color: 'white', padding: '0.75rem', 
      textAlign: 'center', fontWeight: 'bold', zIndex: 9999,
      display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '1rem',
      flexWrap: 'wrap'
    }}>
      <span>⚠️ Sin conexión a internet. Revisa tu red.</span>
      <button 
        onClick={() => window.location.reload()} 
        style={{ padding: '0.4rem 1rem', borderRadius: '4px', border: '1px solid white', background: 'rgba(255,255,255,0.2)', color: 'white', cursor: 'pointer' }}>
        Recargar
      </button>
    </div>
  );
};

function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    user,
    isAdmin,
    isRecoveringPassword,
    sessionExpiredMinutes,
    clearSessionExpiredNotice,
    recordPresence
  } = useAuth();
  const isAdminRoute = location.pathname.startsWith('/admin') || isRecoveringPassword;

  useEffect(() => {
    if (user && isAdmin) {
      recordPresence(true);
    }
  }, [location.pathname, user, isAdmin, recordPresence]);

  const handleExpiredModalGoToLogin = () => {
    clearSessionExpiredNotice();
    navigate('/login', { replace: true });
  };

  const handleExpiredModalSecondary = () => {
    clearSessionExpiredNotice();
    if (location.pathname.startsWith('/admin')) {
      navigate('/menu', { replace: true });
    }
  };

  const [showInitialLoader, setShowInitialLoader] = useState(() => {
    const path = window.location.pathname;
    return path === '/' || path === '/menu';
  });
  const [isLoaderExiting, setIsLoaderExiting] = useState(false);

  useEffect(() => {
    if (!showInitialLoader) return;
    let cancelled = false;

    const prepareInitialPage = async () => {
      const maxWait = new Promise((resolve) => setTimeout(resolve, 2500));

      const loadWork = (async () => {
        const isHome = window.location.pathname === '/';
        const [, settingsData, menuData] = await Promise.all([
          isHome
            ? Promise.all([import('./pages/Home.jsx'), import('./pages/Menu.jsx')])
            : import('./pages/Menu.jsx'),
          getSettings(),
          getMenuItems()
        ]);

        const logoSrc = settingsData?.branding?.logoUrl || '/antana-logo-oficial.png';
        const firstProductImages = (menuData || [])
          .filter((item) => !item.category?.startsWith('Extras - ') && item.imageUrl)
          .slice(0, 4)
          .map((item) => item.imageUrl);

        const criticalImages = [
          ...(isHome ? ['/hero-burger.webp'] : []),
          logoSrc,
          ...firstProductImages
        ];

        await Promise.all(criticalImages.map(preloadAndDecodeImage));
      })();

      await Promise.race([loadWork, maxWait]);

      if (!cancelled) {
        setIsLoaderExiting(true);
        setTimeout(() => {
          if (!cancelled) {
            setShowInitialLoader(false);
          }
        }, 280);
      }
    };

    prepareInitialPage();
    return () => {
      cancelled = true;
    };
  }, [showInitialLoader]);

  // Si el usuario está recuperando su contraseña, forzamos a mostrar Login
  // para que pueda ingresar su nueva clave.
  if (isRecoveringPassword && location.pathname !== '/login') {
    return <Navigate to="/login" replace />;
  }

  return (
    <CartProvider>
      {showInitialLoader && <LoadingScreen isExiting={isLoaderExiting} />}
      <Toaster position="top-right" theme="dark" richColors toastOptions={{ style: { background: 'rgba(8,8,8,0.95)', border: '1px solid var(--accent-yellow)', backdropFilter: 'blur(10px)' } }} />
      <NetworkStatus />
      {!isAdminRoute && <Navbar />}
      {!isAdminRoute && <CartSidebar />}
      <div style={{ flex: 1 }}>
        <ErrorBoundary>
          <Suspense fallback={showInitialLoader ? null : <LoadingScreen />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/menu" element={<Menu />} />
              <Route path="/login" element={<Login />} />
              <Route path="/admin" element={
                <ProtectedRoute>
                  <Admin />
                </ProtectedRoute>
              } />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </div>
      {!isAdminRoute && <Footer />}
      <AlertModal
        isOpen={Boolean(sessionExpiredMinutes)}
        title="Sesión cerrada por inactividad"
        message={sessionExpiredMinutes ? buildSessionExpiredMessage(sessionExpiredMinutes) : ''}
        confirmText="Ir al Login"
        cancelText={location.pathname === '/login' ? 'Entendido' : 'Ir a la Tienda'}
        onConfirm={handleExpiredModalGoToLogin}
        onClose={handleExpiredModalSecondary}
      />
    </CartProvider>
  );
}

export default App;
