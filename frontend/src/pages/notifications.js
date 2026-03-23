import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { 
  FiBell, 
  FiCheckCircle, 
  FiTrash2, 
  FiCalendar, 
  FiInfo, 
  FiAlertCircle,
  FiMessageSquare,
  FiArrowLeft,
  FiClock
} from 'react-icons/fi';
import api from '@/lib/api';
import { useTheme } from '@/context/ThemeContext';
import Layout from '@/components/Layout';

const NotificationsPage = () => {
  const { theme } = useTheme();
  const router = useRouter();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchNotifications();
  }, []);

  const fetchNotifications = async () => {
    try {
      setLoading(true);
      const res = await api.get('/alerts');
      if (res.data) {
        setNotifications(res.data);
      }
    } catch (error) {
      console.error('Error fetching notifications:', error);
    } finally {
      setLoading(false);
    }
  };

  const markAsRead = async (id) => {
    try {
      await api.put(`/alerts/${id}/read`);
      setNotifications(prev => 
        prev.map(n => n.id === id ? { ...n, isRead: true } : n)
      );
    } catch (error) {
      console.error('Error marking as read:', error);
    }
  };

  const markAllAsRead = async () => {
    const unreadIds = notifications.filter(n => !n.isRead).map(n => n.id);
    if (unreadIds.length === 0) return;

    try {
      // Loop through unread and mark as read (since there's no bulk endpoint yet)
      await Promise.all(unreadIds.map(id => api.put(`/alerts/${id}/read`)));
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
    } catch (error) {
      console.error('Error marking all as read:', error);
    }
  };

  const handleNotificationClick = (notification) => {
    if (!notification.isRead) {
      markAsRead(notification.id);
    }
    
    if (notification.type === 'MESSAGE') {
      router.push('/chat');
    } else if (notification.link) {
      router.push(notification.link);
    }
  };

  const getNotificationIcon = (type) => {
    switch (type) {
      case 'MESSAGE':
        return <FiMessageSquare className="text-blue-500" />;
      case 'ALERT':
      case 'WARNING':
        return <FiAlertCircle className="text-amber-500" />;
      case 'SUCCESS':
        return <FiCheckCircle className="text-green-500" />;
      default:
        return <FiInfo className="text-slate-400" />;
    }
  };

  return (
    <div className="w-full py-6 px-4 md:px-8">
      <Head>
        <title>Notifications | {theme.companyProfile?.companyName || 'ERP'}</title>
      </Head>

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div className="flex items-center gap-4">
          <button 
            onClick={() => router.back()}
            className="p-2 hover:bg-slate-100 rounded-full transition-colors"
          >
            <FiArrowLeft size={20} className="text-slate-500" />
          </button>
          <div>
            <h1 className="text-2xl font-black text-slate-800 tracking-tight">System Notifications</h1>
            <p className="text-sm text-slate-500 font-medium">Manage your alerts and activities</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={markAllAsRead}
            disabled={!notifications.some(n => !n.isRead)}
            className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 text-slate-600 rounded-xl text-xs font-bold uppercase tracking-widest hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-sm"
          >
            <FiCheckCircle />
            Mark all as read
          </button>
          <button
            onClick={fetchNotifications}
            className="p-2 bg-white border border-slate-200 text-slate-600 rounded-xl hover:bg-slate-50 transition-all shadow-sm"
            title="Refresh"
          >
            <FiClock />
          </button>
        </div>
      </div>

      {/* Notifications List */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        {loading ? (
          <div className="p-12 text-center">
            <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4" style={{ borderColor: `${theme.primaryColor} transparent ${theme.primaryColor} ${theme.primaryColor}` }}></div>
            <p className="text-slate-400 font-medium italic">Syncing notifications...</p>
          </div>
        ) : notifications.length > 0 ? (
          <div className="divide-y divide-slate-50">
            {notifications.map((notification) => (
              <div
                key={notification.id}
                onClick={() => handleNotificationClick(notification)}
                className={`p-6 flex gap-4 cursor-pointer transition-all hover:bg-slate-50/80 group ${!notification.isRead ? 'bg-slate-50/30' : ''}`}
              >
                <div 
                  className={`w-12 h-12 rounded-xl flex items-center justify-center text-xl shrink-0 transition-transform group-hover:scale-110 ${!notification.isRead ? 'bg-white shadow-md' : 'bg-slate-100'}`}
                >
                  {getNotificationIcon(notification.type)}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <h3 className={`text-sm font-bold truncate ${!notification.isRead ? 'text-slate-900' : 'text-slate-600'}`}>
                      {notification.title}
                    </h3>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider shrink-0 bg-slate-100 px-2 py-0.5 rounded-full">
                      {new Date(notification.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className={`text-sm leading-relaxed mb-3 ${!notification.isRead ? 'text-slate-600 font-medium' : 'text-slate-500'}`}>
                    {notification.message}
                  </p>
                  
                  <div className="flex items-center gap-4 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                    <span className="flex items-center gap-1">
                      <FiCalendar size={12} />
                      {new Date(notification.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                    {!notification.isRead && (
                      <span className="flex items-center gap-1 text-primary" style={{ color: theme.primaryColor }}>
                        <div className="w-1.5 h-1.5 rounded-full bg-current animate-pulse"></div>
                        New Activity
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-col items-end gap-2 shrink-0">
                  {!notification.isRead && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        markAsRead(notification.id);
                      }}
                      className="p-2 text-slate-300 hover:text-green-500 hover:bg-green-50 rounded-lg transition-all"
                      title="Mark as Read"
                    >
                      <FiCheckCircle size={16} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-20 text-center">
            <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-6">
              <FiBell size={32} className="text-slate-200" />
            </div>
            <h3 className="text-lg font-bold text-slate-800 mb-1">All Caught Up!</h3>
            <p className="text-slate-400 max-w-xs mx-auto">You don't have any notifications at the moment. We'll let you know when something important happens.</p>
          </div>
        )}
      </div>

      <style jsx>{`
        .text-primary { color: ${theme.primaryColor}; }
      `}</style>
    </div>
  );
};

NotificationsPage.getLayout = (page) => <Layout>{page}</Layout>;

export default NotificationsPage;
