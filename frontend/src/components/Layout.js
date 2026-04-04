import Link from 'next/link';
import { useRouter } from 'next/router';
import { useState, useEffect, useRef, Fragment } from 'react';
import { Dialog, Transition, Menu } from '@headlessui/react';
import { createPortal } from 'react-dom';
import { ToastContainer } from 'react-toastify';
import { useTabs } from '@/context/TabContext';
import Head from 'next/head';
import TopNavigation from './TopNavigation';
import TabBar from './TabBar';
import { FiLogOut, FiMenu, FiX, FiMapPin, FiCalendar, FiTrendingUp, FiGift, FiHeart, FiAward, FiChevronLeft, FiMaximize, FiMinimize, FiUser, FiSettings } from 'react-icons/fi';
import api, { getServerUrl } from '@/lib/api';
import { useTheme } from '@/context/ThemeContext';
import NotificationBell from './NotificationBell';
import ChatSidebar from './ChatSidebar';
import { initSocket, disconnectSocket } from '@/utils/socket';
import { IoChatbubbleEllipsesOutline, IoSparkles } from 'react-icons/io5';
import { FiFileText } from 'react-icons/fi';
import MetalRatePulse from './MetalRatePulse';
import NotesContainer from './NotesContainer';
import QuickAccess from './QuickAccess';
import AIWidget from './AIWidget';
import useFullScreen from '@/hooks/useFullScreen';

export default function Layout({ children }) {
  const router = useRouter();
  const { theme } = useTheme();
  const { tabs, closeAllTabs } = useTabs();
  const noLauncher = ['/login', '/setup', '/_error'];
  const showNavigation = !noLauncher.includes(router.pathname);
  const [user, setUser] = useState(null);
  const [loginTime, setLoginTime] = useState('');
  const [branch, setBranch] = useState(null);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [totalUnread, setTotalUnread] = useState(0);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [metalRates, setMetalRates] = useState([]);
  const [celebrations, setCelebrations] = useState([]);
  const [currentCelebrationIdx, setCurrentCelebrationIdx] = useState(0);
  const [targetChatUser, setTargetChatUser] = useState(null);
  const [showNotes, setShowNotes] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isAIWidgetOpen, setIsAIWidgetOpen] = useState(false);
  const { isFullscreen, fullscreenElement, toggleFullScreen } = useFullScreen();
  const isModuleFullscreen = isFullscreen && !!fullscreenElement && fullscreenElement !== document.documentElement;
  const mainRef = useRef(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const handleOpenChat = (e) => {
      if (e.detail?.userId) {
        setTargetChatUser(e.detail.userId);
        setIsChatOpen(true);
      }
    };
    window.addEventListener('open-chat', handleOpenChat);
    return () => window.removeEventListener('open-chat', handleOpenChat);
  }, []);

  useEffect(() => {
    if (user && showNavigation) {
      fetchGlobalData();
      const interval = setInterval(() => fetchGlobalData(), 60000);
      return () => clearInterval(interval);
    }
  }, [user, showNavigation]);

  const fetchGlobalData = async () => {
    try {
      const results = await Promise.allSettled([
        api.get('/metal-prices'),
        api.get('/dashboard/stats')
      ]);
      if (results[0].status === 'fulfilled') setMetalRates(results[0].value.data || []);
      if (results[1].status === 'fulfilled') {
        const data = results[1].value.data || {};
        const all = [];
        if (data.todaysBirthdays) all.push(...data.todaysBirthdays.map(c => ({ ...c, type: 'BIRTHDAY' })));
        if (data.weddingAnniversaries) all.push(...data.weddingAnniversaries.map(c => ({ ...c, type: 'WEDDING_ANNIVERSARY' })));
        setCelebrations(all);
      }
    } catch (err) { console.error(err); }
  };

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    const token = localStorage.getItem('token');
    if (storedUser && token) {
      const userData = JSON.parse(storedUser);
      setUser(userData);
      initSocket(userData.id);
      fetchUnreadCount();
      if (userData.branchName) setBranch({ name: userData.branchName });
      if (!loginTime) setLoginTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    }
  }, [router.pathname]);

  const fetchUnreadCount = async () => {
    try {
      const res = await api.get('/chat/conversations');
      setTotalUnread(res.data.reduce((sum, c) => sum + (c.unreadCount || 0), 0));
    } catch (error) { console.error(error); }
  };

  // Global socket listener for OTP notifications
  useEffect(() => {
    const socket = initSocket(user?.id);
    if (socket && user) {
      const handleReceiveMessage = (data) => {
        try {
          // If it's an OTP message and I am the receiver
          if (data.message && data.receiverId == user.id) {
            const parsed = JSON.parse(data.message);
            if (parsed.__type === 'VOUCHER_REDEMPTION_OTP') {
              // toast.info(`New Redemption OTP Request for ${parsed.customerName}`, {
              //   onClick: () => setIsChatOpen(true)
              // });
              // Using a cleaner toast
              const toastId = `otp_${parsed.requestId}_${Date.now()}`;
              toast.info(
                <div onClick={() => { setIsChatOpen(true); setTargetChatUser(data.senderId); }}>
                  <p className="font-bold text-xs uppercase tracking-tight">Redemption OTP Request</p>
                  <p className="text-[10px] opacity-80">Customer: {parsed.customerName}</p>
                  <p className="text-[9px] mt-1 text-blue-600 font-bold underline">Open Chat to Approve</p>
                </div>,
                { toastId, className: 'cursor-pointer' }
              );
            }
          }
        } catch (e) {
          // Not a JSON message or other error, ignore
        }
        fetchUnreadCount(); // Refresh unread count globally
      };

      socket.on('receive_message', handleReceiveMessage);
      return () => socket.off('receive_message', handleReceiveMessage);
    }
  }, [user]);

  const handleLogout = () => {
    disconnectSocket();
    closeAllTabs();
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    location.href = '/login';
  };

  return (
    <div className={`h-screen bg-gray-50 font-sans flex flex-col relative overflow-hidden`}>
      <Head>
        <title>{theme.companyProfile?.companyName || 'Jewellery Management System'}</title>
      </Head>

      {/* Global Theme Styles */}
      <style jsx global>{`
        :root {
          --primary: ${theme.primaryColor || '#0f172a'};
          --secondary: ${theme.secondaryColor || '#334155'};
          --accent: ${theme.accent || '#6366f1'};
          
          --success: ${theme.success || '#10b981'};
          --warning: ${theme.warning || '#f59e0b'};
          --danger: ${theme.danger || '#ef4444'};
          --info: ${theme.info || '#3b82f6'};
          
          --background: ${theme.background || '#fafafa'};
          --surface: ${theme.surface || '#ffffff'};
          
          --text-primary: ${theme.textPrimary || '#0f172a'};
          --text-secondary: ${theme.textSecondary || '#64748b'};
          
          --border: ${theme.border || '#f1f5f9'};
          --hover: ${theme.hover || '#f8fafc'};
          --active: ${theme.active || '#f1f5f9'};
          
          --primary-light: ${theme.primaryColor}20;
        }
      `}</style>


      {showNavigation && (
        <div className={`flex flex-col bg-white/95 backdrop-blur-md border-b border-gray-200 sticky top-0 z-50 transition-all duration-500 
          ${isModuleFullscreen ? 'h-0 overflow-hidden opacity-0 pointer-events-none' : 'translate-y-0 opacity-100 flex'}`}>
          <header className="h-14 flex items-center justify-between px-4 md:px-6 border-b border-gray-100 bg-white">
            <div className="flex items-center gap-4 lg:gap-8">
              <div className="flex items-center gap-3">
                <button onClick={() => setIsMobileMenuOpen(true)} className="lg:hidden p-2 text-slate-600 rounded-lg focus:bg-slate-50 transition-colors"><FiMenu size={20} /></button>
                <Link href="/dashboard" className="flex items-center gap-3 group transition-transform hover:scale-[1.02]">
                  <div className="flex items-center gap-3">
                    <div className="h-11 xl:h-12 min-w-[48px] px-1 rounded-xl flex items-center justify-center bg-white shadow-sm transform transition-all group-hover:rotate-1 overflow-hidden border border-slate-100">
                      {theme.companyProfile?.logoUrl ? (
                        <img src={getServerUrl(theme.companyProfile.logoUrl)} alt="Logo" className="h-full w-auto max-w-[150px] object-contain" />
                      ) : (
                        <div className="w-11 h-11 xl:w-12 xl:h-12 rounded-lg flex items-center justify-center text-white font-black text-xl" style={{ backgroundColor: theme.primaryColor }}>
                          {(theme.companyProfile?.companyName || 'J').charAt(0).toUpperCase()}
                        </div>
                      )}
                    </div>
                    <div className="flex flex-col">
                      <h1 className="text-base xl:text-xl font-black text-slate-800 tracking-tight leading-none group-hover:text-primary transition-colors">
                        {theme.companyProfile?.companyName || 'Jewellery ERP Store'}
                      </h1>
                    </div>
                  </div>
                </Link>
              </div>

            </div>

            <div className="flex items-center gap-4 xl:gap-6">
              {/* Header Pills Hub */}
              <div className="hidden lg:flex items-center gap-3">
                {/* Location Pill */}
                <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-50 border border-slate-100 rounded-full shadow-sm hover:shadow-md transition-all group cursor-default">
                  <div className="p-1 rounded-full bg-white text-slate-400 group-hover:text-primary transition-colors shadow-sm">
                    <FiMapPin size={12} />
                  </div>
                  <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider">{branch?.name || 'Head Office'}</span>
                </div>

                {/* Role Pill */}
                <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-50 border border-slate-100 rounded-full shadow-sm hover:shadow-md transition-all group cursor-default">
                  <div className="p-1 rounded-full bg-white text-slate-400 group-hover:text-primary transition-colors shadow-sm">
                    <FiAward size={12} />
                  </div>
                  <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider">{user?.role || 'Admin'}</span>
                </div>

                {/* Date-Time Pill */}
                <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-50 border border-slate-100 rounded-full shadow-sm hover:shadow-md transition-all group cursor-default whitespace-nowrap">
                  <div className="p-1 rounded-full bg-white text-slate-400 group-hover:text-primary transition-colors shadow-sm">
                    <FiCalendar size={12} />
                  </div>
                  <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider tabular-nums">
                    {currentTime.toLocaleDateString([], { day: '2-digit', month: '2-digit', year: 'numeric' })}
                    <span className="mx-2 text-slate-300">|</span>
                    {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })}
                  </span>
                </div>
              </div>

              {/* User Profile Dropdown */}
              <Menu as="div" className="relative hidden sm:block">
                <Menu.Button className={`flex items-center gap-4 ${isFullscreen ? 'pr-2' : 'pr-6 border-r border-slate-100'} hover:opacity-80 transition-all outline-none group`}>
                  {!isModuleFullscreen && (
                    <div className="flex flex-col items-end">
                      <span className="text-sm font-black text-slate-800 leading-none group-hover:text-primary transition-colors">{user?.name || 'Administrator'}</span>
                      <span className="text-[10px] font-bold text-slate-400 mt-1">Logged in: {loginTime || '09:00 AM'}</span>
                    </div>
                  )}
                  <div className={`${isFullscreen ? 'w-8 h-8' : 'w-10 h-10'} rounded-full bg-gradient-to-br from-slate-700 to-slate-900 border-2 border-white shadow-lg flex items-center justify-center overflow-hidden transform transition-all group-hover:scale-110`}>
                    {user?.profileImage ? (
                      <img src={getServerUrl(user.profileImage)} alt={user.name} className="w-full h-full object-cover" />
                    ) : (
                      <span className={`${isFullscreen ? 'text-xs' : 'text-sm'} text-white font-black uppercase tracking-widest`}>{user?.name?.charAt(0) || 'A'}</span>
                    )}
                  </div>
                </Menu.Button>
                <Transition
                  as={Fragment}
                  enter="transition ease-out duration-100"
                  enterFrom="transform opacity-0 scale-95"
                  enterTo="transform opacity-100 scale-100"
                  leave="transition ease-in duration-75"
                  leaveFrom="transform opacity-100 scale-100"
                  leaveTo="transform opacity-0 scale-95"
                >
                  <Menu.Items className="absolute right-0 mt-2 w-48 origin-top-right divide-y divide-gray-100 rounded-xl bg-white shadow-xl ring-1 ring-black ring-opacity-5 focus:outline-none z-[60]">
                    <div className="px-1 py-1">
                      <Menu.Item>
                        {({ active }) => (
                          <button onClick={() => router.push('/hrms/profile')} className={`${active ? 'bg-slate-50' : ''} group flex w-full items-center gap-2 rounded-lg px-3 py-2 text-[11px] font-bold text-slate-700 transition-colors`}>
                            <FiUser className="text-slate-400" />
                            My Profile
                          </button>
                        )}
                      </Menu.Item>
                      <Menu.Item>
                        {({ active }) => (
                          <button onClick={() => router.push('/settings/theme')} className={`${active ? 'bg-slate-50' : ''} group flex w-full items-center gap-2 rounded-lg px-3 py-2 text-[11px] font-bold text-slate-700 transition-colors`}>
                            <FiSettings className="text-slate-400" />
                            Theme Settings
                          </button>
                        )}
                      </Menu.Item>
                    </div>
                    <div className="px-1 py-1">
                      <Menu.Item>
                        {({ active }) => (
                          <button onClick={handleLogout} className={`${active ? 'bg-red-50 text-red-700' : 'text-slate-700'} group flex w-full items-center gap-2 rounded-lg px-3 py-2 text-[11px] font-bold transition-colors`}>
                            <FiLogOut className={active ? 'text-red-500' : 'text-slate-400'} />
                            Sign Out
                          </button>
                        )}
                      </Menu.Item>
                    </div>
                  </Menu.Items>
                </Transition>
              </Menu>

              <div className="flex items-center gap-2 md:gap-3">
                {!isModuleFullscreen && (
                  <>
                    <button onClick={() => setIsAIWidgetOpen(!isAIWidgetOpen)} className="p-2 text-slate-400 hover:text-primary hover:bg-slate-50 rounded-xl transition-all" title="AI Assistant"><IoSparkles size={22} /></button>
                    <button onClick={() => setIsChatOpen(true)} className="p-2 text-slate-400 hover:text-primary hover:bg-slate-50 rounded-xl transition-all relative" title="Internal Chat">
                      <IoChatbubbleEllipsesOutline size={22} />
                      {totalUnread > 0 && (
                        <span className="absolute top-2 right-2 px-1 min-w-[14px] h-[14px] bg-red-500 text-white text-[8px] font-bold rounded-full flex items-center justify-center border-2 border-white shadow-sm">
                          {totalUnread}
                        </span>
                      )}
                    </button>
                    <NotificationBell celebrations={celebrations} />
                    <button onClick={() => setShowNotes(!showNotes)} className="p-2 text-slate-400 hover:text-primary hover:bg-slate-50 rounded-xl transition-all" title="Notes">
                      <FiFileText size={20} />
                    </button>
                  </>
                )}
                <button onClick={() => toggleFullScreen()} className="p-2 text-slate-400 hover:text-primary hover:bg-slate-50 rounded-xl transition-all" title={isFullscreen ? 'Exit Full Screen' : 'Enter Full Screen'}>
                  {isFullscreen ? <FiMinimize size={20} /> : <FiMaximize size={20} />}
                </button>
                <button onClick={handleLogout} className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all" title="Logout">
                  <FiLogOut size={20} />
                </button>
              </div>
            </div>
          </header>
          <div className="hidden lg:block"><TopNavigation /></div>
          <TabBar />
        </div>
      )}

      <main className={`flex-1 overflow-y-auto thin-scrollbar transition-all duration-300 relative ${isFullscreen ? 'bg-white' : ''}`}>
        <div className={`${isFullscreen ? (isModuleFullscreen ? 'p-0 h-full' : 'p-0 pb-10 h-full') : (router.pathname === '/dashboard' && theme.companyProfile?.showOnlyLogoOnDashboard ? 'p-0 h-full flex-1 w-full max-w-none' : 'p-4 md:p-6 pb-12 w-full max-w-none')} mx-auto min-h-full flex flex-col`}>
          {children}
        </div>
      </main>

      <AIWidget isOpen={isAIWidgetOpen} onClose={() => setIsAIWidgetOpen(false)} />

      {/* Mobile Menu Overlay */}
      <Transition show={isMobileMenuOpen} as={Fragment}>
        <Dialog as="div" className="relative z-[100] lg:hidden" onClose={setIsMobileMenuOpen}>
          <Transition.Child
            as={Fragment}
            enter="transition-opacity ease-linear duration-300"
            enterFrom="opacity-0"
            enterTo="opacity-100"
            leave="transition-opacity ease-linear duration-300"
            leaveFrom="opacity-100"
            leaveTo="opacity-0"
          >
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm" />
          </Transition.Child>

          <div className="fixed inset-0 flex">
            <Transition.Child
              as={Fragment}
              enter="transition ease-in-out duration-300 transform"
              enterFrom="-translate-x-full"
              enterTo="translate-x-0"
              leave="transition ease-in-out duration-300 transform"
              leaveFrom="translate-x-0"
              leaveTo="-translate-x-full"
            >
              <Dialog.Panel className="relative flex w-full max-w-xs flex-1 flex-col bg-white pt-5 pb-4 shadow-2xl">
                <div className="absolute top-0 right-0 -mr-12 pt-4">
                  <button
                    type="button"
                    className="ml-1 flex h-10 w-10 items-center justify-center rounded-full focus:outline-none focus:ring-2 focus:ring-inset focus:ring-white"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    <span className="sr-only">Close sidebar</span>
                    <FiX className="h-6 w-6 text-white" aria-hidden="true" />
                  </button>
                </div>
                <div className="px-4 flex items-center gap-3 mb-8">
                  <div className="h-10 w-10 rounded-xl bg-primary flex items-center justify-center text-white font-black">
                    {(theme.companyProfile?.companyName || 'J').charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h2 className="text-sm font-black text-slate-800 uppercase tracking-tight line-clamp-1">{theme.companyProfile?.companyName}</h2>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{user?.role || 'Admin'}</p>
                  </div>
                </div>
                <div className="mt-5 flex-1 h-0 overflow-y-auto px-2 thin-scrollbar">
                  <TopNavigation isMobile={true} onClose={() => setIsMobileMenuOpen(false)} />
                </div>
                <div className="border-t border-slate-100 p-4 space-y-3">
                   <button onClick={handleLogout} className="flex items-center gap-3 w-full px-4 py-3 text-sm font-black text-rose-500 bg-rose-50 rounded-xl hover:bg-rose-100 transition-colors">
                      <FiLogOut size={18} />
                      Sign Out
                   </button>
                </div>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </Dialog>
      </Transition>

      {showNavigation && (
        <>
          <QuickAccess />
          {/* Bottom Live Rate Bar - Show in normal and global FS, hide in module focus mode */}
          {!isModuleFullscreen && (
            <div className="fixed bottom-0 left-0 right-0 z-40 bg-white/80 backdrop-blur-md border-t border-slate-200 h-10 flex items-center justify-center px-4 overflow-hidden pointer-events-none sm:pointer-events-auto">
              <div className="flex-1 max-w-7xl mx-auto flex items-center justify-center pointer-events-auto">
                  <MetalRatePulse rates={metalRates} />
              </div>
            </div>
          )}
        </>
      )}
      <ChatSidebar isOpen={isChatOpen} onClose={() => setIsChatOpen(false)} />
      <NotesContainer isVisible={showNotes} onClose={() => setShowNotes(false)} />

      {/* Global Toast Container with Fullscreen Support via Portals */}
      {mounted && createPortal(
        <ToastContainer
          position="top-center"
          autoClose={3000}
          hideProgressBar={false}
          newestOnTop={false}
          closeOnClick
          rtl={false}
          pauseOnFocusLoss={false}
          draggable
          pauseOnHover
          theme="light"
          style={{ zIndex: 9999999 }}
        />,
        fullscreenElement || document.body
      )}
    </div>
  );
}
