import React, { useState, useEffect, useRef } from 'react';
import { IoNotificationsOutline } from 'react-icons/io5';
import api from '@/lib/api';
import { getSocket } from '@/utils/socket';
import { useRouter } from 'next/router';

import { getServerUrl } from '@/lib/api';

const NotificationBell = ({ variant = 'default', celebrations = [] }) => {
    const [notifications, setNotifications] = useState([]);
    const [showDropdown, setShowDropdown] = useState(false);
    const dropdownRef = useRef(null);
    const router = useRouter();

    useEffect(() => {
        const token = localStorage.getItem('token');
        if (token && token !== 'null' && token !== 'undefined') {
            fetchNotifications();
        }

        // Listen for new notifications via socket
        const socket = getSocket();
        if (socket) {
            socket.on('new_notification', (notification) => {
                setNotifications(prev => [notification, ...prev]);
            });
        }

        // Close dropdown when clicking outside
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setShowDropdown(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);

        // Polling fallback (every 30 seconds)
        // Checks are now inside fetchNotifications
        const interval = setInterval(fetchNotifications, 30000);

        return () => {
            if (socket) socket.off('new_notification');
            document.removeEventListener('mousedown', handleClickOutside);
            clearInterval(interval);
        };
    }, []);

    const fetchNotifications = async () => {
        const token = localStorage.getItem('token');
        if (!token || token === 'null' || token === 'undefined') return;

        try {
            // Use 'alerts' alias to bypass potential AdBlockers that block '/notifications'
            const res = await api.get('/alerts');
            if (res.data) {
                setNotifications(res.data);
            }
        } catch (error) {
            // Detailed logging for Network Error
            if (!error.response) {
                console.group('CRITICAL: Network Error in Alerts');
                console.warn('The request failed before reaching the server.');
                console.log('Possible causes: AdBlocker, Connection Issue, or SSL Mismatch.');
                console.log('URL Attempted:', `${api.defaults.baseURL}/alerts`);
                console.groupEnd();
            } else {
                console.error(`Error ${error.response.status} fetching alerts:`, error.response.data);
            }
        }
    };

    const markAsRead = async (id) => {
        try {
            await api.put(`/alerts/${id}/read`);
            setNotifications(prev => prev.map(n => n.id === id ? { ...n, isRead: true } : n));
        } catch (error) {
            console.error('Error marking as read:', error);
        }
    };

    const handleNotificationClick = (notification) => {
        markAsRead(notification.id);
        if (notification.type === 'MESSAGE') {
            router.push('/chat');
        } else if (notification.link) {
            router.push(notification.link);
        }
        setShowDropdown(false);
    };

    const unreadCount = notifications.filter(n => !n.isRead).length + (celebrations?.length || 0);

    return (
        <div className="relative" ref={dropdownRef}>
            <button
                onClick={() => setShowDropdown(!showDropdown)}
                className={`p-2 rounded-full transition-colors relative ${variant === 'white' ? 'hover:bg-white/10' : 'hover:bg-gray-100 dark:hover:bg-gray-700'}`}
            >
                <IoNotificationsOutline className={`text-2xl ${variant === 'white' ? 'text-white' : 'text-gray-600 dark:text-gray-300'}`} />
                {unreadCount > 0 && (
                    <span className="absolute top-1 right-1 bg-red-500 text-white text-[10px] w-4 h-4 flex items-center justify-center rounded-full font-bold border-2 border-white dark:border-gray-800">
                        {unreadCount}
                    </span>
                )}
            </button>

            {showDropdown && (
                <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-gray-800 rounded-xl shadow-2xl border border-gray-200 dark:border-gray-700 z-50 max-h-96 flex flex-col">
                    <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex justify-between items-center bg-gray-50 dark:bg-gray-800/50 rounded-t-xl">
                        <h3 className="font-bold dark:text-white">Notifications</h3>
                        <span className="text-xs text-blue-500 font-medium">{unreadCount} New</span>
                    </div>

                    <div className="flex-1 overflow-y-auto">
                        {notifications.length > 0 ? (
                            notifications.map((notification) => (
                                <div
                                    key={notification.id}
                                    onClick={() => handleNotificationClick(notification)}
                                    className={`p-4 border-b border-gray-100 dark:border-gray-700 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors ${!notification.isRead ? 'bg-blue-50/50 dark:bg-blue-900/10' : ''}`}
                                >
                                    <h4 className={`text-sm font-semibold mb-1 ${!notification.isRead ? 'text-blue-600 dark:text-blue-400' : 'text-gray-700 dark:text-gray-200'}`}>
                                        {notification.title}
                                    </h4>
                                    <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-2">{notification.message}</p>
                                    <span className="text-[10px] text-gray-400 mt-2 block">
                                        {new Date(notification.createdAt).toLocaleString()}
                                    </span>
                                </div>
                            ))
                        ) : (
                            <div className="p-8 text-center text-gray-400">
                                <p className="text-sm">No notifications yet</p>
                            </div>
                        )}
                    </div>

                    {/* 0. Celebrations Section */}
                    {celebrations && celebrations.length > 0 && (
                        <div className="bg-gradient-to-r from-pink-50 to-purple-50 dark:from-gray-700 dark:to-gray-800 border-b border-gray-100 dark:border-gray-700">
                            <div className="px-4 py-2 text-[10px] font-bold uppercase tracking-wider text-pink-500">
                                Today's Special Moments
                            </div>
                            {celebrations.map((celeb, idx) => (
                                <div key={`celeb-${idx}`} className="px-4 py-3 flex items-center gap-3 hover:bg-white/50 dark:hover:bg-gray-700/50 transition-colors">
                                    <div className="w-8 h-8 rounded-full overflow-hidden flex-shrink-0 ring-2 ring-white shadow-sm">
                                        {celeb.imageUrl ? (
                                            <img src={`${getServerUrl()}${celeb.imageUrl}`} alt={celeb.name} className="w-full h-full object-cover" />
                                        ) : (
                                            <div className="w-full h-full bg-pink-100 flex items-center justify-center text-pink-600 font-bold text-xs">
                                                {(celeb.name || 'U').charAt(0)}
                                            </div>
                                        )}
                                    </div>
                                    <div>
                                        <p className="text-sm font-bold text-gray-800 dark:text-gray-200 leading-tight">
                                            {celeb.name}
                                            <span className="text-[10px] font-normal text-gray-500 ml-1">
                                                {celeb.type === 'BIRTHDAY' ? '🎂 Birthday' :
                                                    celeb.type === 'WEDDING_ANNIVERSARY' ? '💍 Anniversary' : '🏆 Work Anniversary'}
                                            </span>
                                        </p>
                                        <p className="text-xs text-pink-500 font-medium">
                                            {celeb.type === 'BIRTHDAY' ? 'Wish them a Happy Birthday!' :
                                                celeb.type === 'WEDDING_ANNIVERSARY' ? `Celebrating ${celeb.years} Years Together!` :
                                                    `Celebrating ${celeb.years} Years with us!`}
                                        </p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    <button
                        className="p-3 text-center text-xs text-blue-500 font-semibold border-t border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/50 rounded-b-xl"
                        onClick={() => router.push('/notifications')}
                    >
                        View All Notifications
                    </button>
                </div>
            )}
        </div>
    );
};

export default NotificationBell;
