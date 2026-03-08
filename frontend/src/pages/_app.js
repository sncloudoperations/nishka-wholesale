import '@/styles/globals.css';
import 'react-toastify/dist/ReactToastify.css';
import Layout from '@/components/Layout';
import { useRouter } from 'next/router';
import { useEffect, useState } from 'react';
import { ToastContainer } from 'react-toastify';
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

  if (!mounted) return null; // Prevent hydration mismatch

  // Use the layout defined at the page level, if available
  const getLayout = Component.getLayout || ((page) => <Layout>{page}</Layout>);

  return (
    <ThemeProvider>
      <TabProvider>
        <CartProvider>
          {getLayout(<Component {...pageProps} />)}
          <ToastContainer
            position="top-center"
            autoClose={3000}
            hideProgressBar={false}
            newestOnTop={false}
            closeOnClick
            rtl={false}
            pauseOnFocusLoss
            draggable
            pauseOnHover
            theme="light"
            style={{ zIndex: 99999 }}
          />
        </CartProvider>
      </TabProvider>
    </ThemeProvider>
  );
}
