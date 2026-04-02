import '@/styles/globals.css';
import 'react-toastify/dist/ReactToastify.css';
import Layout from '@/components/Layout';
import { useRouter } from 'next/router';
import { useEffect, useState } from 'react';
import { toast, ToastContainer } from 'react-toastify';
import { TabProvider } from '@/context/TabContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { CartProvider } from '@/context/CartContext';
import NotesContainer from '@/components/NotesContainer';

export default function App({ Component, pageProps }) {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    // Service Worker Registration
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('/sw.js').then(
          function (registration) {
            console.log('Service Worker registration successful with scope: ', registration.scope);
          },
          function (err) {
            console.log('Service Worker registration failed: ', err);
          }
        );
      });
    }

    // Basic Auth Check
    const token = localStorage.getItem('token');
    const publicPaths = ['/login', '/setup'];

    if (!token && !publicPaths.includes(router.pathname)) {
      router.push('/login');
    }
  }, [router.pathname]);

  useEffect(() => {
    const handleOnline = () => {
      toast.success('Internet connection restored.');
    };
    const handleOffline = () => {
      toast.error('You are offline. Please check your internet connection.');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (!mounted) return null; // Prevent hydration mismatch

  // Use the layout defined at the page level, if available
  const getLayout = Component.getLayout || ((page) => <Layout>{page}</Layout>);

  return (
    <ThemeProvider>
      <TabProvider>
        <CartProvider>
          {/* Inject dynamic styles for Toastify to match theme */}
          <style jsx global>{`
            .Toastify__toast--success {
              border-bottom: 3px solid var(--primary-color, #10b981) !important;
            }
            .Toastify__progress-bar--success {
              background: var(--primary-color, #10b981) !important;
            }
            .Toastify__progress-bar--error {
              background: #ef4444 !important;
            }
            .Toastify__progress-bar--warning {
              background: #f59e0b !important;
            }
            .Toastify__progress-bar--info {
              background: #3b82f6 !important;
            }
            .Toastify__progress-bar--theme-light {
                background: var(--primary-color, #3b82f6) !important;
            }
          `}</style>
          <ToastContainer 
            position="bottom-right"
            autoClose={3000}
            hideProgressBar={false}
            newestOnTop
            closeOnClick
            rtl={false}
            pauseOnFocusLoss
            draggable
            pauseOnHover
            theme="colored"
          />
          {getLayout(<Component {...pageProps} />)}
        </CartProvider>
      </TabProvider>
    </ThemeProvider>
  );
}
