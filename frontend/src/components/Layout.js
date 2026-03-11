import Link from 'next/link';
import { useRouter } from 'next/router';
import { useState, useEffect, useRef, Fragment } from 'react';
import { Dialog, Transition } from '@headlessui/react';
import { useTabs } from '@/context/TabContext';
import Head from 'next/head';
import TopNavigation from './TopNavigation';
import TabBar from './TabBar';
import { FiLogOut, FiMenu, FiX, FiMapPin, FiCalendar, FiTrendingUp, FiGift, FiHeart, FiAward, FiChevronLeft } from 'react-icons/fi';
import api, { getServerUrl } from '@/lib/api';
import { useTheme } from '@/context/ThemeContext';
import NotificationBell from './NotificationBell';
import ChatSidebar from './ChatSidebar';
import { initSocket, disconnectSocket } from '@/utils/socket';
import { IoChatbubbleEllipsesOutline, IoSparkles } from 'react-icons/io5';
import { FiFileText } from 'react-icons/fi';
import NotesContainer from './NotesContainer';
import QuickAccess from './QuickAccess';
import AIWidget from './AIWidget';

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
      const interval = setInterval(() => {
        fetchGlobalData();
      }, 60000); // Refresh every minute
      return () => clearInterval(interval);
    }
  }, [user, showNavigation]);

  // Carousel Effect for Celebrations
  useEffect(() => {
    if (celebrations.length <= 1) return;
    const timer = setInterval(() => {
      setCurrentCelebrationIdx(prev => (prev + 1) % celebrations.length);
    }, 5000); // Cycle every 5 seconds
    return () => clearInterval(timer);
  }, [celebrations]);

  const fetchGlobalData = async () => {
    try {
      const results = await Promise.allSettled([
        api.get('/metal-prices').catch(e => { throw { type: 'METAL_RATES', reason: e }; }),
        api.get('/dashboard/stats').catch(e => { throw { type: 'STATS', reason: e }; })
      ]);

      // Safely handle results[0] - Metal Rates
      if (results[0] && results[0].status === 'fulfilled') {
        setMetalRates(results[0].value.data || []);
      } else if (results[0]) {
        const reason = results[0].reason?.reason || results[0].reason;
        console.error("Failed to fetch metal rates:", reason?.message || reason);
      }

      // Safely handle results[1] - Dashboard Stats / Celebrations
      if (results[1] && results[1].status === 'fulfilled') {
        const statsRes = results[1].value;
        const allCelebrations = [];
        const data = statsRes.data || {};

        if (data.todaysBirthdays) allCelebrations.push(...data.todaysBirthdays.map(c => ({ ...c, type: 'BIRTHDAY' })));
        if (data.weddingAnniversaries) allCelebrations.push(...data.weddingAnniversaries.map(c => ({ ...c, type: 'WEDDING_ANNIVERSARY' })));
        if (data.workAnniversaries) allCelebrations.push(...data.workAnniversaries.map(c => ({ ...c, type: 'WORK_ANNIVERSARY' })));

        setCelebrations(allCelebrations);
      } else if (results[1]) {
        const reason = results[1].reason?.reason || results[1].reason;
        console.error("Failed to fetch dashboard stats:", reason?.message || reason);
      }
    } catch (err) {
      console.error("Unexpected error in fetchGlobalData:", err.message || err);
    }
  };

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const syncUser = () => {
      const storedUser = localStorage.getItem('user');
      const token = localStorage.getItem('token');

      if (storedUser && token && token !== 'null' && token !== 'undefined') {
        const userData = JSON.parse(storedUser);
        setUser(userData);

        // Socket initialization (only if not already connected or if user changed)
        const socket = initSocket(userData.id);
        fetchUnreadCount();

        socket.off('receive_message');
        socket.on('receive_message', () => {
          fetchUnreadCount();
        });

        // Sync branch info
        if (userData.branchId && !userData.branchName && showNavigation) {
          api.get(`/branches/${userData.branchId}`)
            .then(res => {
              setBranch(res.data);
              const updatedUser = { ...userData, branchName: res.data.name };
              localStorage.setItem('user', JSON.stringify(updatedUser));
            })
            .catch(err => console.error("Error fetching branch:", err));
        } else if (userData.branchName) {
          setBranch({ name: userData.branchName });
        }
      } else {
        setUser(null);
        setBranch(null);
      }
    };

    syncUser();

    // Set login time if not set
    if (!loginTime) {
      setLoginTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    }
  }, [router.pathname]); // Re-sync on every route change

  const fetchUnreadCount = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await api.get('/chat/conversations');
      const total = res.data.reduce((sum, c) => sum + (c.unreadCount || 0), 0);
      setTotalUnread(total);
    } catch (error) {
      console.error('Error fetching unread count:', error);
    }
  };

  const handleLogout = () => {
    disconnectSocket();
    closeAllTabs();
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('openTabs'); // Clear open tabs on logout
    location.href = '/login'; // Force full reload to clear any context states if needed
  };

  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef(null);

  const handleProfileImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('image', file);

    setIsUploading(true);
    try {
      const token = localStorage.getItem('token');
      const userId = user.id;
      const res = await api.post(`/users/${userId}/profile-image`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });

      // Update local state and storage
      const updatedUser = { ...user, profileImage: res.data.imageUrl };
      setUser(updatedUser);
      localStorage.setItem('user', JSON.stringify(updatedUser));
      // alert('Profile image updated successfully');
    } catch (error) {
      console.error('Error uploading profile image:', error);
      alert('Failed to upload profile image');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="h-screen bg-gray-50 font-sans flex flex-col relative overflow-hidden">
      {/* Global Screen Layout Wallpaper - Only visible on Main Menu */}
      {(router.pathname === '/' || router.pathname === '/dashboard') && theme.companyProfile?.dashboardImageUrl && theme.companyProfile?.showOnlyLogoOnDashboard && (
        <div className="fixed inset-0 z-0 flex items-center justify-center pointer-events-none mt-24 pb-12 px-6">
          <img
            src={`${getServerUrl()}${theme.companyProfile.dashboardImageUrl}`}
            alt="Layout Background"
            className="h-[500px] w-auto max-w-5xl object-contain opacity-80 shadow-sm"
          />
        </div>
      )}

      <Head>
        <title>{theme.companyProfile?.companyName || 'Jewellery Management System'}</title>
        {theme.companyProfile?.logoUrl ? (
          <>
            <link rel="icon" href={`${getServerUrl()}${theme.companyProfile.logoUrl}`} />
            <link rel="apple-touch-icon" href={`${getServerUrl()}${theme.companyProfile.logoUrl}`} />
          </>
        ) : (
          <link rel="icon" href="/favicon.ico" />
        )}
      </Head>

      {showNavigation && (
        <div className={`flex flex-col bg-white/90 backdrop-blur-sm border-b border-gray-200 sticky top-0 z-50 ${router.pathname === '/chat' ? 'hidden md:flex' : 'flex'}`}>
          {/* 1. Global Header */}
          <header className="h-14 flex items-center justify-between px-4 md:px-6 border-b border-gray-100">
            {/* Left - Logo & Hamburger */}
            <div className="flex items-center gap-3">
              <button
                onClick={() => setIsMobileMenuOpen(true)}
                className="lg:hidden p-2 -ml-2 text-slate-600 hover:bg-gray-100 rounded-lg"
              >
                <FiMenu size={20} />
              </button>

              {tabs.length > 0 && (
                <button
                  onClick={() => router.push('/dashboard')}
                  className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 mr-2 bg-slate-100/50 hover:bg-slate-100 text-slate-600 hover:text-primary rounded-lg text-sm font-semibold transition-all border border-transparent hover:border-slate-200"
                >
                  <FiChevronLeft className="text-lg" />
                  <span>Back</span>
                </button>
              )}

              <Link href="/dashboard" className="flex items-center gap-3 hover:opacity-80 transition-opacity">
                {theme.companyProfile?.logoUrl ? (
                  <img
                    src={`${getServerUrl()}${theme.companyProfile.logoUrl}`}
                    alt="Company Logo"
                    className="h-10 w-auto object-contain"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center text-white font-bold text-lg shadow-sm" style={{ backgroundColor: theme.primaryColor }}>
                    {(theme.companyProfile?.companyName || 'P').charAt(0).toUpperCase()}
                  </div>
                )}
                <h1 className="text-lg md:text-xl font-bold text-slate-800 tracking-tight truncate max-w-[200px] md:max-w-none">
                  {theme.companyProfile?.companyName || 'Inventory'}
                </h1>
              </Link>
            </div>

            {/* Right - Profile & Global Actions */}
            <div className="flex items-center gap-6">
              {branch && (
                <div className="hidden md:flex items-center gap-1.5 px-3 py-1 bg-gray-50 text-slate-600 rounded-full border border-gray-200">
                  <FiMapPin className="text-xs" />
                  <span className="text-[11px] font-bold uppercase tracking-wider">{branch.name}</span>
                </div>
              )}
              {user?.role && (
                <div className="hidden md:flex items-center gap-1.5 px-3 py-1 bg-primary/5 text-primary rounded-full border border-primary/20" title="User Role">
                  <FiAward className="text-xs" />
                  <span className="text-[11px] font-bold uppercase tracking-wider">{user.role}</span>
                </div>
              )}

              {/* Bill Date Badge */}
              {
                theme.companyProfile?.billDate && (
                  <div className="hidden md:flex items-center gap-2 px-3 py-1 bg-slate-100 text-slate-700 rounded-full border border-slate-200" title="Current Business Date & Time">
                    <FiCalendar className="text-xs text-slate-500" />
                    <span className="text-[11px] font-bold uppercase tracking-wider tabular-nums text-slate-700">
                      {new Date(theme.companyProfile.billDate).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' })}
                      <span className="mx-1.5 text-slate-300">|</span>
                      {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })}
                    </span>
                  </div>
                )}


              <div className="flex items-center gap-3 pl-6 border-l border-gray-100">
                <div className="text-right hidden sm:block">
                  <p className="text-sm font-bold text-slate-800 leading-none">{user?.name || user?.username || 'Guest'}</p>
                  <p className="text-slate-400 text-[10px] font-medium mt-0.5">Logged in: {loginTime}</p>
                </div>

                {/* Profile Image Trigger */}
                <button
                  onClick={() => setIsProfileOpen(true)}
                  className="relative group focus:outline-none"
                >
                  <div
                    className="w-9 h-9 rounded-full flex items-center justify-center text-white font-bold text-sm border-2 border-white ring-2 ring-gray-100 overflow-hidden"
                    style={{ backgroundColor: !user?.profileImage ? theme.primaryColor : 'transparent' }}
                  >
                    {user?.profileImage ? (
                      <img
                        src={`${getServerUrl()}${user.profileImage}`}
                        alt="Profile"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      (user?.name || user?.username || 'U').charAt(0).toUpperCase()
                    )}
                  </div>
                  {/* Hover Overlay Icon */}
                  <div className="absolute inset-0 bg-black/30 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <span className="text-xs text-white pb-0.5">+</span>
                  </div>
                </button>

                <div className="flex items-center gap-1 md:gap-2 ml-2 md:ml-4">
                  <button
                    onClick={() => setIsAIWidgetOpen(!isAIWidgetOpen)}
                    className={`p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors relative ${isAIWidgetOpen ? 'text-primary bg-primary/5' : 'text-gray-600 dark:text-gray-300'}`}
                    title="AI Assistant"
                  >
                    <IoSparkles className={`text-2xl ${isAIWidgetOpen ? 'animate-pulse' : ''}`} />
                  </button>

                  <button
                    onClick={() => setIsChatOpen(true)}
                    className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors relative"
                    title="Internal Chat"
                  >
                    <IoChatbubbleEllipsesOutline className="text-2xl text-gray-600 dark:text-gray-300" />
                    {totalUnread > 0 && (
                      <span className="absolute top-1 right-1 bg-blue-500 text-white text-[10px] w-4 h-4 flex items-center justify-center rounded-full font-bold border-2 border-white dark:border-gray-800">
                        {totalUnread}
                      </span>
                    )}
                  </button>
                  <NotificationBell celebrations={celebrations} />

                  {/* Sticky Notes Toggle */}
                  <button
                    onClick={() => setShowNotes(!showNotes)}
                    className={`p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors relative ml-1 ${showNotes ? 'text-yellow-600 bg-yellow-50' : 'text-gray-500'}`}
                    title="Sticky Notes"
                  >
                    <FiFileText className="text-xl" />
                  </button>
                </div>

                <button
                  onClick={handleLogout}
                  className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-full transition-all ml-1 md:ml-2"
                  title="Logout"
                >
                  <FiLogOut className="text-xl" />
                </button>
              </div>
            </div>
          </header>

          <NotesContainer isVisible={showNotes} onClose={() => setShowNotes(false)} />

          {/* 2. Top Navigation Bar (Hidden on Mobile) */}
          <div className="hidden lg:block">
            <TopNavigation />
          </div>

          {/* 3. Open Tabs Bar (Scrollable on Mobile) */}
          <div className="overflow-x-auto no-scrollbar">
            <TabBar />
          </div>
        </div>
      )}

      {/* 4. Main Content Area */}
      <main className={`flex-1 overflow-y-auto overflow-x-hidden ${!showNavigation ? 'p-0' : router.pathname === '/chat' ? 'p-0 md:p-6 pb-20' : router.pathname === '/pos' ? 'p-4 md:p-6 pb-28' : 'p-4 md:p-6 pb-20'} relative`}>
        <div className="max-w-[1920px] mx-auto">
          {children}
        </div>
      </main>

      {/* 5. Mobile Side Drawer Navigation */}
      <Transition.Root show={isMobileMenuOpen} as={Fragment}>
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
            <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" />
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
              <Dialog.Panel className="relative flex w-full max-w-xs flex-1 flex-col bg-white">
                <div className="flex h-14 items-center justify-between px-6 border-b border-gray-100">
                  <span className="text-xl font-bold text-primary-dark">Menu</span>
                  <button
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="p-2 text-gray-500 hover:text-gray-700"
                  >
                    <FiX size={24} />
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto pb-8">
                  <div className="p-4">
                    <TopNavigation isMobile={true} onClose={() => setIsMobileMenuOpen(false)} />
                  </div>
                </div>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </Dialog>
      </Transition.Root>

      {/* 5. Right Sidebar Chat */}
      <ChatSidebar
        isOpen={isChatOpen}
        onClose={() => { setIsChatOpen(false); setTargetChatUser(null); }}
        targetUserId={targetChatUser}
      />

      <AIWidget isOpen={isAIWidgetOpen} onClose={() => setIsAIWidgetOpen(false)} />

      {showNavigation && <QuickAccess />}

      {/* 6. Profile Upload Modal */}
      {isProfileOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-sm relative">
            <button
              onClick={() => setIsProfileOpen(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 p-1"
            >
              <FiX className="text-xl" />
            </button>

            <div className="flex flex-col items-center">
              <h3 className="text-lg font-bold text-gray-800 mb-6">Edit Profile Photo</h3>

              <div className="relative mb-6 group cursor-pointer" onClick={() => fileInputRef.current?.click()}>
                <div
                  className="w-32 h-32 rounded-full flex items-center justify-center text-white font-bold text-4xl border-4 border-white shadow-lg overflow-hidden relative"
                  style={{ backgroundColor: !user?.profileImage ? theme.primaryColor : 'gray' }}
                >
                  {user?.profileImage ? (
                    <img
                      src={`${getServerUrl()}${user.profileImage}`}
                      alt="Profile Large"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    (user?.name || user?.username || 'U').charAt(0).toUpperCase()
                  )}

                  {/* Overlay */}
                  <div className="absolute inset-0 bg-black/40 flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <span className="text-white text-xs font-medium">Change Photo</span>
                  </div>
                </div>

                {isUploading && (
                  <div className="absolute inset-0 flex items-center justify-center bg-white/70 rounded-full">
                    <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                  </div>
                )}
              </div>

              <input
                type="file"
                ref={fileInputRef}
                className="hidden"
                accept="image/*"
                onChange={handleProfileImageUpload}
              />

              <div className="text-center">
                <h4 className="font-bold text-gray-900 text-lg">{user?.name || user?.username}</h4>
                <p className="text-sm text-gray-500 mt-1">{user?.role} - {branch?.name || 'Main Office'}</p>
              </div>

              <button
                onClick={() => setIsProfileOpen(false)}
                className="mt-8 w-full py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium rounded-xl transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}



      {/* 8. Global Metal Rates Footer */}
      {showNavigation && metalRates.length > 0 && (
        <div className="fixed bottom-0 left-0 right-0 z-40 bg-slate-100 border-t border-slate-200 px-6 py-2 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.1)]">
          <div className="max-w-[1920px] mx-auto flex items-center justify-between gap-6">
            <div className="flex items-center gap-2 text-slate-800 font-bold uppercase tracking-wider text-xs whitespace-nowrap">
              <div className="w-8 h-8 rounded-full bg-slate-800 text-white flex items-center justify-center shadow-sm">
                <FiTrendingUp size={14} />
              </div>
              <span className="hidden sm:inline">Live Metal Rates</span>
            </div>

            <div className="h-8 w-px bg-slate-300 hidden md:block"></div>

            <div className="flex flex-wrap items-center gap-3 md:gap-4 flex-1 overflow-x-auto no-scrollbar mask-gradient justify-center md:justify-start">
              {metalRates.map((rate, idx) => (
                <div key={idx} className="flex items-center gap-0 bg-white shadow-sm rounded-md overflow-hidden group hover:scale-105 transition-transform duration-200 border border-slate-200">
                  <div className="bg-slate-200 text-[9px] md:text-[10px] font-bold text-slate-600 px-2 md:px-3 py-1 uppercase tracking-wide border-r border-slate-200">
                    {rate.metalType || rate.metal} {rate.purity}
                  </div>
                  <div className="px-2 md:px-3 py-1 font-bold text-slate-800 text-xs md:text-sm flex items-center">
                    ₹{Number(rate.rate).toLocaleString()}
                    <span className="text-[8px] md:text-[9px] text-slate-400 font-medium ml-1">/g</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="text-[10px] text-slate-400 font-medium whitespace-nowrap hidden lg:block">
              Updated: {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </div>
          </div>
        </div>
      )}
    </div >
  );
}
