import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/router';
import axios from 'axios';
import { initSocket, getSocket } from '@/utils/socket';
import { IoSend, IoPersonCircleOutline, IoSearch, IoAttach, IoDocumentTextOutline, IoSearchOutline } from 'react-icons/io5';
import moment from 'moment';
import { useTheme } from '@/context/ThemeContext';
import { getServerUrl } from '@/lib/api';

const ChatPage = () => {
    const router = useRouter();
    const { userId } = router.query;
    const [conversations, setConversations] = useState([]);
    const [selectedUser, setSelectedUser] = useState(null);
    const [messages, setMessages] = useState([]);
    const [newMessage, setNewMessage] = useState('');
    const [user, setUser] = useState(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [searchMsg, setSearchMsg] = useState('');
    const [isSearching, setIsSearching] = useState(false);
    const [searchResults, setSearchResults] = useState([]);
    const fileInputRef = useRef(null);
    const messagesEndRef = useRef(null);
    const { theme } = useTheme();

    // Mobile view state
    const [showChatOnMobile, setShowChatOnMobile] = useState(false);

    useEffect(() => {
        const storedUser = JSON.parse(localStorage.getItem('user'));
        setUser(storedUser);
        if (storedUser) {
            initSocket(storedUser.id);
            fetchConversations();
        }

        const socket = getSocket();
        if (socket) {
            socket.on('receive_message', (data) => {
                // If it's from the currently selected user, add it to messages
                if (selectedUser && selectedUser.id === data.senderId) {
                    setMessages(prev => [...prev, data]);
                }
                // Update conversation list
                fetchConversations();
            });

            socket.on('user_status_update', ({ userId, isOnline, lastSeen }) => {
                setConversations(prev => prev.map(c => {
                    if (c.id === userId) {
                        return { ...c, isOnline, lastSeen };
                    }
                    return c;
                }));

                if (selectedUser && selectedUser.id === userId) {
                    setSelectedUser(prev => ({ ...prev, isOnline, lastSeen }));
                }
            });
        }

        return () => {
            if (socket) {
                socket.off('receive_message');
                socket.off('user_status_update');
            }
        };
    }, [selectedUser]);

    useEffect(() => {
        scrollToBottom();
    }, [messages, showChatOnMobile]);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    const fetchConversations = async () => {
        try {
            const token = localStorage.getItem('token');
            const res = await axios.get(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/chat/conversations`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            setConversations(res.data);

            // Check for userId query and select user if available
            if (userId && res.data.length > 0) {
                const targetUser = res.data.find(c => c.id == userId);
                if (targetUser) {
                    handleSelectUser(targetUser);
                }
            }
        } catch (error) {
            console.error('Error fetching conversations:', error);
        }
    };

    const fetchMessages = async (userId) => {
        try {
            const token = localStorage.getItem('token');
            const res = await axios.get(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/chat/messages/${userId}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            setMessages(res.data);
        } catch (error) {
            console.error('Error fetching messages:', error);
        }
    };

    const handleSelectUser = (user) => {
        setSelectedUser(user);
        setShowChatOnMobile(true);
        fetchMessages(user.id);
        markAsRead(user.id);
    };

    const handleBackToConversations = () => {
        setShowChatOnMobile(false);
        // Optional: setSelectedUser(null) if you want to clear selection, 
        // but keeping it might be better for state persistence until another is selected.
    };

    const markAsRead = async (senderId) => {
        if (!senderId) return;
        try {
            const token = localStorage.getItem('token');
            await axios.put(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/chat/messages/read/${senderId}`, {}, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            fetchConversations();
        } catch (error) {
            console.error('Error marking messages as read:', error);
        }
    };

    const handleSendMessage = async (e, file = null) => {
        if (e) e.preventDefault();
        if (!newMessage.trim() && !file) return;

        const formData = new FormData();
        formData.append('receiverId', selectedUser.id);
        if (newMessage.trim()) formData.append('message', newMessage);
        if (file) formData.append('attachment', file);

        try {
            const token = localStorage.getItem('token');
            const res = await axios.post(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/chat/messages`, formData, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'multipart/form-data'
                }
            });

            const socket = getSocket();
            if (socket) {
                socket.emit('send_message', res.data);
            }

            setMessages(prev => [...prev, res.data]);
            setNewMessage('');
            fetchConversations();
        } catch (error) {
            console.error('Error sending message:', error);
        }
    };

    const handleFileChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            handleSendMessage(null, file);
        }
    };

    const handleSearchMessages = async (query) => {
        setSearchMsg(query);
        if (!query.trim()) {
            setIsSearching(false);
            return;
        }
        setIsSearching(true);
        try {
            const token = localStorage.getItem('token');
            const res = await axios.get(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/chat/messages/${selectedUser.id}/search?query=${query}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            setSearchResults(res.data);
        } catch (error) {
            console.error('Error searching messages:', error);
        }
    };

    const filteredConversations = conversations.filter(c =>
        (c.name || c.username).toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <>
            <div className="flex bg-white md:rounded-xl md:shadow-lg md:border border-gray-200 h-[100dvh] md:h-[calc(100vh-140px)] overflow-hidden relative">

                {/* Sidebar - Users List */}
                <div className={`
                    w-full md:w-80 border-r border-gray-200 flex flex-col bg-white
                    absolute md:relative inset-0 z-10 md:z-auto transition-transform duration-300 ease-in-out
                    ${showChatOnMobile ? '-translate-x-full md:translate-x-0' : 'translate-x-0'}
                `}>
                    <div className="p-4 border-b border-gray-200 sticky top-0 bg-white z-10">
                        <h2 className="text-xl font-bold mb-4 text-gray-800">Messages</h2>
                        <div className="relative">
                            <IoSearch className="absolute left-3 top-3 text-gray-400" />
                            <input
                                type="text"
                                placeholder="Search users..."
                                className="w-full pl-10 pr-4 py-2.5 bg-gray-100 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                        </div>
                    </div>

                    <div className="flex-1 overflow-y-auto custom-scrollbar">
                        {filteredConversations.map((convUser) => (
                            <div
                                key={convUser.id}
                                className={`p-4 flex items-center cursor-pointer hover:bg-gray-50 transition-all border-b border-gray-50 
                                    ${selectedUser?.id === convUser.id ? 'bg-blue-50/50' : ''}`}
                                onClick={() => handleSelectUser(convUser)}
                            >
                                <div className="relative">
                                    <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center overflow-hidden">
                                        {convUser.profileImage ? (
                                            <img
                                                src={`${getServerUrl()}${convUser.profileImage}`}
                                                alt="Profile"
                                                className="w-full h-full object-cover"
                                            />
                                        ) : (
                                            <IoPersonCircleOutline className="text-5xl text-gray-400" />
                                        )}
                                    </div>
                                    {convUser.unreadCount > 0 && (
                                        <span className="absolute -top-1 -right-1 bg-blue-600 text-white text-[10px] min-w-[20px] h-5 flex items-center justify-center rounded-full font-bold border-2 border-white shadow-sm px-1">
                                            {convUser.unreadCount}
                                        </span>
                                    )}
                                    {/* Online Indicator */}
                                    {convUser.isOnline && (
                                        <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-white rounded-full"></span>
                                    )}
                                </div>
                                <div className="ml-4 flex-1 min-w-0">
                                    <div className="flex justify-between items-baseline mb-0.5">
                                        <h3 className="font-semibold text-gray-900 truncate">{convUser.name || convUser.username}</h3>
                                        <span className="text-[11px] text-gray-400">{moment().format('HH:mm')}</span> {/* Replace with actual last msg time if available */}
                                    </div>
                                    <p className="text-xs text-gray-500 truncate flex items-center">
                                        {convUser.role} <span className="mx-1">•</span> {convUser.branch?.name || 'Main Office'}
                                    </p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Main View - Chat Area */}
                <div className={`
                    flex-1 flex flex-col bg-[#f0f2f5] md:static absolute inset-0 z-20 transition-transform duration-300 ease-in-out
                    ${showChatOnMobile ? 'translate-x-0' : 'translate-x-full md:translate-x-0'}
                `}>
                    {selectedUser ? (
                        <>
                            {/* Chat Header */}
                            <div
                                className="px-4 py-3 shadow-sm flex items-center justify-between z-10"
                                style={{ backgroundColor: theme.primaryColor || '#2563eb' }}
                            >
                                <div className="flex items-center text-white">
                                    {/* Back Button for Mobile */}
                                    <button
                                        onClick={handleBackToConversations}
                                        className="mr-3 md:hidden p-1 hover:bg-white/10 rounded-full transition-colors"
                                    >
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                                        </svg>
                                    </button>

                                    <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center overflow-hidden mr-3">
                                        {selectedUser.profileImage ? (
                                            <img
                                                src={`${getServerUrl()}${selectedUser.profileImage}`}
                                                alt="Profile"
                                                className="w-full h-full object-cover"
                                            />
                                        ) : (
                                            <IoPersonCircleOutline className="text-4xl text-white" />
                                        )}
                                    </div>
                                    <div>
                                        <h3 className="font-bold text-white leading-tight">{selectedUser.name || selectedUser.username}</h3>
                                        <p className="text-[11px] text-white/80">
                                            {selectedUser.isOnline ? (
                                                'Online'
                                            ) : (
                                                selectedUser.lastSeen ? `Last seen ${moment(selectedUser.lastSeen).fromNow()}` : 'Tap for info'
                                            )}
                                        </p>
                                    </div>
                                </div>

                                {/* Header Actions */}
                                <div className="flex items-center space-x-1">
                                    <div className="relative group">
                                        <button className="p-2 hover:bg-white/10 rounded-full text-white transition-colors">
                                            <IoSearchOutline className="text-xl" />
                                        </button>
                                        <div className="absolute right-0 top-full mt-2 w-64 bg-white rounded-lg shadow-xl p-2 hidden group-hover:block hover:block z-50">
                                            <input
                                                type="text"
                                                placeholder="Search in chat..."
                                                className="w-full px-3 py-2 bg-gray-50 rounded-md text-sm border-none focus:ring-1 focus:ring-blue-500 text-gray-800"
                                                value={searchMsg}
                                                onChange={(e) => handleSearchMessages(e.target.value)}
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Messages Area - with background pattern usually */}
                            <div className="flex-1 overflow-y-auto p-4 space-y-2 bg-[#efeae2] relative">
                                {/* Optional: Background pattern overlay */}
                                <div className="absolute inset-0 opacity-[0.06] pointer-events-none"
                                    style={{ backgroundImage: "url('https://user-images.githubusercontent.com/15075759/28719144-86dc0f70-73b1-11e7-911d-60d70fcded21.png')" }}
                                ></div>

                                <div className="relative z-0 flex flex-col space-y-2 pb-2">
                                    {(isSearching ? searchResults : messages).map((msg, idx) => {
                                        const isMe = msg.senderId === user?.id;
                                        return (
                                            <div
                                                key={idx}
                                                className={`flex ${isMe ? 'justify-end' : 'justify-start'} group`}
                                            >
                                                <div
                                                    className={`
                                                        max-w-[85%] md:max-w-[65%] px-3 py-2 rounded-lg shadow-sm relative text-sm
                                                        ${isMe
                                                            ? 'bg-[#d9fdd3] text-gray-900 rounded-tr-none'
                                                            : 'bg-white text-gray-900 rounded-tl-none'
                                                        }
                                                    `}
                                                >
                                                    {/* Tail SVG could go here for extra polish */}

                                                    {msg.attachmentUrl && (
                                                        <div className="mb-2 -mx-1 -mt-1">
                                                            {msg.attachmentType === 'IMAGE' ? (
                                                                <img
                                                                    src={`${getServerUrl()}${msg.attachmentUrl}`}
                                                                    alt="attachment"
                                                                    className="rounded-lg max-w-full h-auto cursor-pointer border border-black/5"
                                                                    onClick={() => window.open(`${getServerUrl()}${msg.attachmentUrl}`, '_blank')}
                                                                />
                                                            ) : (
                                                                <a
                                                                    href={`${getServerUrl()}${msg.attachmentUrl}`}
                                                                    target="_blank"
                                                                    rel="noopener noreferrer"
                                                                    className={`flex items-center p-3 rounded-lg bg-black/5 hover:bg-black/10 transition-colors`}
                                                                >
                                                                    <div className="w-8 h-8 bg-white rounded-full flex items-center justify-center mr-3 shadow-sm text-blue-500">
                                                                        <IoDocumentTextOutline className="text-lg" />
                                                                    </div>
                                                                    <div className="overflow-hidden">
                                                                        <p className="text-xs font-semibold truncate text-gray-700">{msg.attachmentName || 'Document'}</p>
                                                                        <p className="text-[10px] text-gray-500 uppercase">{msg.attachmentType?.split('/')[1] || 'FILE'}</p>
                                                                    </div>
                                                                </a>
                                                            )}
                                                        </div>
                                                    )}

                                                    <div className="relative break-words min-w-[60px]">
                                                        {msg.message && <p className="leading-5 whitespace-pre-wrap">{msg.message}</p>}
                                                        <span className={`text-[10px] float-right mt-1 ml-2 ${isMe ? 'text-gray-500' : 'text-gray-400'} flex items-center`}>
                                                            {moment(msg.createdAt).format('HH:mm')}
                                                            {/* Read/Delivered Ticks could act here */}
                                                            {isMe && <span className="ml-1 text-blue-500">✓✓</span>}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                    <div ref={messagesEndRef} />
                                </div>
                            </div>

                            {/* Input Area */}
                            <div className="p-3 bg-[#f0f2f5] border-t border-gray-200">
                                <form
                                    className="flex items-end space-x-2 max-w-4xl mx-auto"
                                    onSubmit={(e) => handleSendMessage(e)}
                                >
                                    {/* Attachment Button */}
                                    <div className="mb-1">
                                        <button
                                            type="button"
                                            onClick={() => fileInputRef.current.click()}
                                            className="p-2 text-gray-500 hover:bg-gray-200 rounded-full transition-colors"
                                        >
                                            <IoAttach className="text-2xl transform rotate-45" />
                                        </button>
                                        <input
                                            type="file"
                                            className="hidden"
                                            ref={fileInputRef}
                                            onChange={handleFileChange}
                                        />
                                    </div>

                                    {/* Message Input */}
                                    <div className="flex-1 bg-white rounded-2xl border-none focus-within:bg-white transition-all">
                                        <textarea
                                            placeholder="Type a message"
                                            className="w-full px-4 py-3 bg-transparent border-none focus:ring-0 text-sm max-h-32 resize-none custom-scrollbar"
                                            rows={1}
                                            value={newMessage}
                                            onChange={(e) => setNewMessage(e.target.value)}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter' && !e.shiftKey) {
                                                    e.preventDefault();
                                                    handleSendMessage(e);
                                                }
                                            }}
                                            style={{ minHeight: '44px' }}
                                        />
                                    </div>

                                    {/* Send Button */}
                                    <button
                                        type="submit"
                                        className="mb-1 p-3 rounded-full text-white shadow-md hover:shadow-lg transition-all active:scale-95 disabled:opacity-50 disabled:shadow-none"
                                        disabled={!newMessage.trim() && !fileInputRef.current?.files[0]}
                                        style={{ backgroundColor: theme.primaryColor || '#2563eb' }}
                                    >
                                        <IoSend className="text-lg translate-x-0.5" />
                                    </button>
                                </form>
                            </div>
                        </>
                    ) : (
                        <div className="flex-1 flex flex-col items-center justify-center text-gray-400 bg-[#f0f2f5] border-l border-gray-200/50">
                            <div className="w-32 h-32 bg-gray-200 rounded-full flex items-center justify-center mb-6 animate-pulse">
                                <IoPersonCircleOutline className="text-8xl text-gray-400" />
                            </div>
                            <h3 className="text-2xl font-light text-gray-600 mb-2">Internal Chat</h3>
                            <p className="text-sm text-gray-500 bg-gray-200 px-4 py-1 rounded-full">Select a conversation to start messaging</p>
                        </div>
                    )}
                </div>
            </div>

            <style jsx global>{`
                .custom-scrollbar::-webkit-scrollbar {
                    width: 6px;
                }
                .custom-scrollbar::-webkit-scrollbar-track {
                    background: transparent;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb {
                    background-color: rgba(0, 0, 0, 0.1);
                    border-radius: 20px;
                }
            `}</style>
        </>
    );
};

export default ChatPage;
