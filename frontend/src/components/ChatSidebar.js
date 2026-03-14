import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import api from '@/lib/api';
import { getSocket } from '@/utils/socket';
import { IoSend, IoPersonCircleOutline, IoClose, IoChevronBack, IoAttach, IoImageOutline, IoDocumentTextOutline, IoSearchOutline, IoCheckmarkCircleSharp, IoCloseCircleSharp } from 'react-icons/io5';
import { MdEditNote } from 'react-icons/md';
import { FiTrash2 } from 'react-icons/fi';
import moment from 'moment';
import { motion, AnimatePresence } from 'framer-motion';
import { useTheme } from '@/context/ThemeContext';
import { getServerUrl } from '@/lib/api';
import { toast } from 'react-toastify';

// ──────────────────────────────────────────────────────────────────────
// EditRequestCard — shown to admins for EDIT_REQUEST chat messages
// ──────────────────────────────────────────────────────────────────────
function EditRequestCard({ payload, currentUserId }) {
    const [status, setStatus] = useState('PENDING'); // local visual state
    const [loading, setLoading] = useState(null); // 'APPROVED' | 'REJECTED'
    const { theme } = useTheme();

    const respond = async (decision) => {
        setLoading(decision);
        try {
            await api.post(`/sales/edit-request/${payload.requestId}/respond`, { decision });
            setStatus(decision);
            toast.success(`Edit request ${decision.toLowerCase()} for ${payload.invoiceNumber}`);
        } catch (err) {
            toast.error(err.response?.data?.error || `Failed to ${decision.toLowerCase()} request`);
        } finally {
            setLoading(null);
        }
    };

    useEffect(() => {
        const fetchStatus = async () => {
            try {
                const { data } = await api.get(`/sales/edit-request/${payload.requestId}/status`);
                if (data.status) setStatus(data.status);
            } catch (err) {
                console.error("Failed to fetch edit request status:", err);
            }
        };
        fetchStatus();
    }, [payload.requestId]);

    return (
        <div className="my-1 p-3.5 bg-white border border-slate-200 rounded-2xl min-w-[230px] shadow-sm">
            <div className="flex items-center gap-1.5 mb-2.5 pb-2 border-b border-slate-100">
                <div className="w-5 h-5 rounded-md flex items-center justify-center" style={{ backgroundColor: `${theme.primaryColor}15` }}>
                    <MdEditNote style={{ color: theme.primaryColor }} className="text-sm" />
                </div>
                <span className="text-[10px] font-extrabold uppercase tracking-widest" style={{ color: theme.primaryColor }}>Edit Request</span>
            </div>
            <p className="text-xs font-bold text-slate-800 mb-1">Invoice: <span className="text-slate-600 font-semibold">{payload.invoiceNumber}</span></p>
            <p className="text-xs text-slate-500 mb-0.5">Customer: <span className="text-slate-700 font-medium">{payload.customerName}</span></p>
            <p className="text-xs text-slate-500 mb-0.5">By: <span className="text-slate-700 font-medium">{payload.requestedBy}</span></p>
            {payload.reason && <p className="text-[10px] text-slate-400 italic mt-1 mb-2 bg-slate-50 rounded-lg px-2 py-1">&quot;{payload.reason}&quot;</p>}
            {status === 'PENDING' ? (
                <div className="flex gap-2 mt-3">
                    <button
                        onClick={() => respond('APPROVED')}
                        disabled={!!loading}
                        className="flex-1 py-2 bg-green-600 hover:bg-green-700 active:bg-green-800 text-white text-[11px] font-bold rounded-xl shadow-sm hover:shadow-md transition-all duration-150 disabled:opacity-50 flex items-center justify-center gap-1.5"
                    >
                        {loading === 'APPROVED'
                            ? <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin inline-block" />
                            : <IoCheckmarkCircleSharp className="text-sm" />}
                        Approve
                    </button>
                    <button
                        onClick={() => respond('REJECTED')}
                        disabled={!!loading}
                        className="flex-1 py-2 bg-red-600 hover:bg-red-700 active:bg-red-800 text-white text-[11px] font-bold rounded-xl shadow-sm hover:shadow-md transition-all duration-150 disabled:opacity-50 flex items-center justify-center gap-1.5"
                    >
                        {loading === 'REJECTED'
                            ? <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin inline-block" />
                            : <IoCloseCircleSharp className="text-sm" />}
                        Reject
                    </button>
                </div>
            ) : (
                <div className={`mt-3 py-2 rounded-xl text-[11px] font-bold text-center flex items-center justify-center gap-1.5 ${status === 'APPROVED'
                    ? 'bg-green-50 text-green-700 border border-green-200'
                    : 'bg-red-50 text-red-700 border border-red-200'
                    }`}>
                    {status === 'APPROVED' ? <IoCheckmarkCircleSharp className="text-sm" /> : <IoCloseCircleSharp className="text-sm" />}
                    {status === 'APPROVED' ? 'Approved' : 'Rejected'}
                </div>
            )}
        </div>
    );
}

// ──────────────────────────────────────────────────────────────────────
// BarcodeEditRequestCard — shown to admins for BARCODE_EDIT_REQUEST chat messages
// ──────────────────────────────────────────────────────────────────────
function BarcodeEditRequestCard({ payload, currentUserId }) {
    const [status, setStatus] = useState('PENDING'); // local visual state
    const [loading, setLoading] = useState(null); // 'APPROVED' | 'REJECTED'
    const { theme } = useTheme();

    const respond = async (decision) => {
        setLoading(decision);
        try {
            const endpoint = decision === 'APPROVED' ? 'approve' : 'reject';
            await api.post(`/barcodes/${payload.barcodeId}/edit-request/${payload.requestId}/${endpoint}`);
            setStatus(decision);
            toast.success(`Barcode edit request ${decision.toLowerCase()} for ${payload.barcodeNo}`);
        } catch (err) {
            toast.error(err.response?.data?.error || `Failed to ${decision === 'APPROVED' ? 'approve' : 'reject'} request`);
        } finally {
            setLoading(null);
        }
    };

    useEffect(() => {
        const fetchStatus = async () => {
            try {
                const { data } = await api.get(`/barcodes/${payload.barcodeId}/edit-request/status`);
                if (data.status) setStatus(data.status);
            } catch (err) {
                console.error("Failed to fetch barcode edit request status:", err);
            }
        };
        fetchStatus();
    }, [payload.requestId, payload.barcodeId]);

    return (
        <div className="my-1 p-3.5 bg-white border border-slate-200 rounded-2xl min-w-[230px] shadow-sm">
            <div className="flex items-center gap-1.5 mb-2.5 pb-2 border-b border-slate-100">
                <div className="w-5 h-5 rounded-md flex items-center justify-center" style={{ backgroundColor: `${theme.primaryColor}15` }}>
                    <MdEditNote style={{ color: theme.primaryColor }} className="text-sm" />
                </div>
                <span className="text-[10px] font-extrabold uppercase tracking-widest" style={{ color: theme.primaryColor }}>Barcode Edit Request</span>
            </div>
            <p className="text-xs font-bold text-slate-800 mb-0.5">SKU: <span className="text-slate-600 font-semibold">{payload.barcodeNo || payload.barcodeId}</span></p>
            <p className="text-[11px] text-slate-500 mb-1 border-b border-slate-50 pb-1">{payload.productName}</p>
            <p className="text-xs text-slate-500 mb-0.5">By: <span className="text-slate-700 font-medium">{payload.requestedBy}</span></p>
            {payload.reason && <p className="text-[10px] text-slate-400 italic mt-1 mb-2 bg-slate-50 rounded-lg px-2 py-1">&quot;{payload.reason}&quot;</p>}
            {status === 'PENDING' ? (
                <div className="flex gap-2 mt-3">
                    <button
                        onClick={() => respond('APPROVED')}
                        disabled={!!loading}
                        className="flex-1 py-2 text-white text-[11px] font-bold rounded-xl shadow-sm hover:shadow-md transition-all duration-150 disabled:opacity-50 flex items-center justify-center gap-1.5"
                        style={{ backgroundColor: theme.primaryColor }}
                    >
                        {loading === 'APPROVED'
                            ? <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin inline-block" />
                            : <IoCheckmarkCircleSharp className="text-sm" />}
                        Approve
                    </button>
                    <button
                        onClick={() => respond('REJECTED')}
                        disabled={!!loading}
                        className="flex-1 py-2 bg-slate-600 hover:bg-slate-700 text-white text-[11px] font-bold rounded-xl shadow-sm transition-all duration-150 disabled:opacity-50 flex items-center justify-center gap-1.5"
                    >
                        {loading === 'REJECTED'
                            ? <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin inline-block" />
                            : <IoCloseCircleSharp className="text-sm" />}
                        Reject
                    </button>
                </div>
            ) : (
                <div className={`mt-3 py-2 rounded-xl text-[11px] font-bold text-center flex items-center justify-center gap-1.5 ${status === 'APPROVED'
                    ? 'bg-green-50 text-green-700 border border-green-200'
                    : 'bg-red-50 text-red-700 border border-red-200'
                    }`}>
                    {status === 'APPROVED' ? <IoCheckmarkCircleSharp className="text-sm" /> : <IoCloseCircleSharp className="text-sm" />}
                    {status === 'APPROVED' ? 'Approved' : 'Rejected'}
                </div>
            )}
        </div>
    );
}

// ──────────────────────────────────────────────────────────────────────
// SchemeCancelCard — shown to admins for SCHEME_CANCEL_REQUEST
// ──────────────────────────────────────────────────────────────────────
function SchemeCancelCard({ payload, currentUserId }) {
    const [status, setStatus] = useState('PENDING');
    const [loading, setLoading] = useState(null);

    const respond = async (decision) => {
        setLoading(decision);
        try {
            await api.put(`/schemes/registrations/emi/cancel-request/${payload.requestId}`, { decision });
            setStatus(decision);
            toast.success(`Scheme receipt cancellation ${decision.toLowerCase()} for ${payload.receiptNumber}`);
        } catch (err) {
            toast.error(err.response?.data?.error || `Failed to ${decision.toLowerCase()} request`);
        } finally {
            setLoading(null);
        }
    };

    useEffect(() => {
        const fetchStatus = async () => {
            try {
                const { data } = await api.get(`/schemes/registrations/emi/${payload.emiId}/cancel-status`);
                if (data.status) setStatus(data.status);
            } catch (err) {
                console.error("Failed to fetch cancel request status:", err);
            }
        };
        fetchStatus();
    }, [payload.requestId, payload.emiId]);

    return (
        <div className="my-1 p-3.5 bg-white border border-slate-200 rounded-2xl min-w-[230px] shadow-sm">
            <div className="flex items-center gap-1.5 mb-2.5 pb-2 border-b border-slate-100">
                <div className="w-5 h-5 bg-rose-100 rounded-md flex items-center justify-center">
                    <FiTrash2 className="text-rose-600 text-sm" />
                </div>
                <span className="text-[10px] font-extrabold text-rose-700 uppercase tracking-widest">Receipt Cancellation</span>
            </div>
            <p className="text-xs font-bold text-slate-800 mb-1">Receipt: <span className="text-slate-600 font-semibold">{payload.receiptNumber}</span></p>
            <p className="text-xs text-slate-500 mb-0.5">Customer: <span className="text-slate-700 font-medium">{payload.customerName}</span></p>
            <p className="text-xs text-slate-500 mb-0.5">Amount: <span className="text-slate-900 font-black">₹{payload.amount}</span></p>
            <p className="text-xs text-slate-500 mb-0.5">By: <span className="text-slate-700 font-medium">{payload.requestedBy}</span></p>
            {payload.reason && <p className="text-[10px] text-slate-400 italic mt-1 mb-2 bg-slate-50 rounded-lg px-2 py-1">&quot;{payload.reason}&quot;</p>}

            {status === 'PENDING' ? (
                <div className="flex gap-2 mt-3">
                    <button
                        onClick={() => respond('APPROVED')}
                        disabled={!!loading}
                        className="flex-1 py-2 bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold rounded-xl shadow-sm transition-all disabled:opacity-50 flex items-center justify-center gap-1.5"
                    >
                        {loading === 'APPROVED' ? <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <IoCheckmarkCircleSharp />}
                        Approve
                    </button>
                    <button
                        onClick={() => respond('REJECTED')}
                        disabled={!!loading}
                        className="flex-1 py-2 bg-slate-600 hover:bg-slate-700 text-white text-[11px] font-bold rounded-xl shadow-sm transition-all disabled:opacity-50 flex items-center justify-center gap-1.5"
                    >
                        {loading === 'REJECTED' ? <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <IoCloseCircleSharp />}
                        Reject
                    </button>
                </div>
            ) : (
                <div className={`mt-3 py-2 rounded-xl text-[11px] font-bold text-center flex items-center justify-center gap-1.5 ${status === 'APPROVED'
                    ? 'bg-rose-50 text-rose-700 border border-rose-200'
                    : 'bg-slate-50 text-slate-700 border border-slate-200'
                    }`}>
                    {status === 'APPROVED' ? <IoCheckmarkCircleSharp /> : <IoCloseCircleSharp />}
                    {status === 'APPROVED' ? 'Approved & Reversed' : 'Rejected'}
                </div>
            )}
        </div>
    );
}

// ──────────────────────────────────────────────────────────────────────
// PosEditRequestCard — shown to admins for POS_EDIT_REQUEST chat messages
// ──────────────────────────────────────────────────────────────────────
function PosEditRequestCard({ payload, currentUserId }) {
    const [status, setStatus] = useState('PENDING');
    const [loading, setLoading] = useState(null);
    const { theme } = useTheme();

    const respond = async (decision) => {
        setLoading(decision);
        try {
            await api.post(`/pos/edit-request/${payload.requestId}/respond`, { decision });
            setStatus(decision);
            toast.success(`POS edit request ${decision.toLowerCase()} for ${payload.barcodeNo}`);
        } catch (err) {
            toast.error(err.response?.data?.error || `Failed to ${decision.toLowerCase()} request`);
        } finally {
            setLoading(null);
        }
    };

    useEffect(() => {
        const fetchStatus = async () => {
            try {
                const { data } = await api.get(`/pos/edit-request/status/${payload.barcodeNo}`);
                if (data.status) setStatus(data.status);
            } catch (err) {
                console.error("Failed to fetch POS edit request status:", err);
            }
        };
        fetchStatus();
    }, [payload.requestId, payload.barcodeNo]);

    return (
        <div className="my-1 p-3.5 bg-white border border-slate-200 rounded-2xl min-w-[230px] shadow-sm">
            <div className="flex items-center gap-1.5 mb-2.5 pb-2 border-b border-slate-100">
                <div className="w-5 h-5 rounded-md flex items-center justify-center" style={{ backgroundColor: `${theme.primaryColor}15` }}>
                    <MdEditNote style={{ color: theme.primaryColor }} className="text-sm" />
                </div>
                <span className="text-[10px] font-extrabold uppercase tracking-widest" style={{ color: theme.primaryColor }}>POS Edit Request</span>
            </div>
            <p className="text-xs font-bold text-slate-800 mb-0.5">Barcode: <span className="text-slate-600 font-semibold">{payload.barcodeNo}</span></p>
            {payload.proposedRate && <p className="text-xs text-slate-500 mb-0.5">Proposed Rate: <span className="text-slate-900 font-bold">₹{payload.proposedRate}</span></p>}
            <p className="text-xs text-slate-500 mb-0.5">By: <span className="text-slate-700 font-medium">{payload.requestedBy}</span></p>
            {payload.reason && <p className="text-[10px] text-slate-400 italic mt-1 mb-2 bg-slate-50 rounded-lg px-2 py-1">&quot;{payload.reason}&quot;</p>}

            {status === 'PENDING' ? (
                <div className="flex gap-2 mt-3">
                    <button
                        onClick={() => respond('APPROVED')}
                        disabled={!!loading}
                        className="flex-1 py-2 bg-green-600 hover:bg-green-700 active:bg-green-800 text-white text-[11px] font-bold rounded-xl shadow-sm hover:shadow-md transition-all duration-150 disabled:opacity-50 flex items-center justify-center gap-1.5"
                    >
                        {loading === 'APPROVED' ? <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin inline-block" /> : <IoCheckmarkCircleSharp className="text-sm" />}
                        Approve
                    </button>
                    <button
                        onClick={() => respond('REJECTED')}
                        disabled={!!loading}
                        className="flex-1 py-2 bg-red-600 hover:bg-red-700 active:bg-red-800 text-white text-[11px] font-bold rounded-xl shadow-sm hover:shadow-md transition-all duration-150 disabled:opacity-50 flex items-center justify-center gap-1.5"
                    >
                        {loading === 'REJECTED' ? <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin inline-block" /> : <IoCloseCircleSharp className="text-sm" />}
                        Reject
                    </button>
                </div>
            ) : (
                <div className={`mt-3 py-2 rounded-xl text-[11px] font-bold text-center flex items-center justify-center gap-1.5 ${status === 'APPROVED'
                    ? 'bg-green-50 text-green-700 border border-green-200'
                    : 'bg-red-50 text-red-700 border border-red-200'
                    }`}>
                    {status === 'APPROVED' ? <IoCheckmarkCircleSharp className="text-sm" /> : <IoCloseCircleSharp className="text-sm" />}
                    {status === 'APPROVED' ? 'Approved' : 'Rejected'}
                </div>
            )}
        </div>
    );
}

const ChatSidebar = ({ isOpen, onClose, targetUserId }) => {
    const [conversations, setConversations] = useState([]);
    const [selectedUser, setSelectedUser] = useState(null);
    const [messages, setMessages] = useState([]);
    const [newMessage, setNewMessage] = useState('');
    const [user, setUser] = useState(null);
    const [searchMsg, setSearchMsg] = useState('');
    const [searchConv, setSearchConv] = useState(''); // New state for searching conversations
    const [isSearching, setIsSearching] = useState(false);
    const [searchResults, setSearchResults] = useState([]);
    const [isUploading, setIsUploading] = useState(false);
    const fileInputRef = useRef(null);
    const messagesEndRef = useRef(null);
    const { theme } = useTheme();

    // List of conversations sorted by unread first, then by last message time
    const sortedConversations = [...conversations].sort((a, b) => {
        if (a.unreadCount > 0 && b.unreadCount === 0) return -1;
        if (a.unreadCount === 0 && b.unreadCount > 0) return 1;

        const timeA = a.lastMessageAt ? new Date(a.lastMessageAt).getTime() : 0;
        const timeB = b.lastMessageAt ? new Date(b.lastMessageAt).getTime() : 0;
        return timeB - timeA;
    });

    // Filtered conversations based on search
    const filteredConversations = sortedConversations.filter(c =>
        (c.name || c.username || '').toLowerCase().includes(searchConv.toLowerCase())
    );

    useEffect(() => {
        if (isOpen && targetUserId && conversations.length > 0) {
            const target = conversations.find(c => c.id === parseInt(targetUserId));
            if (target && (!selectedUser || selectedUser.id !== target.id)) {
                handleSelectUser(target);
            }
        }
    }, [isOpen, targetUserId, conversations, selectedUser]);

    useEffect(() => {
        if (!isOpen) return;

        const storedUser = JSON.parse(localStorage.getItem('user'));
        setUser(storedUser);
        fetchConversations();

        const socket = getSocket();
        if (socket) {
            socket.on('receive_message', (data) => {
                if (selectedUser && selectedUser.id === data.senderId) {
                    setMessages(prev => [...prev, data]);
                }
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
    }, [isOpen, selectedUser]);

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    const fetchConversations = async () => {
        try {
            const token = localStorage.getItem('token');
            const res = await axios.get(`${getServerUrl()}/api/chat/conversations`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            setConversations(res.data);
        } catch (error) {
            console.error('Error fetching conversations:', error);
        }
    };

    const fetchMessages = async (userId) => {
        try {
            const token = localStorage.getItem('token');
            const res = await axios.get(`${getServerUrl()}/api/chat/messages/${userId}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            setMessages(res.data);
        } catch (error) {
            console.error('Error fetching messages:', error);
        }
    };

    const handleSelectUser = (user) => {
        if (selectedUser?.id === user.id) return;
        setSelectedUser(user);
        fetchMessages(user.id);
        markAsRead(user.id);
    };

    const markAsRead = async (senderId) => {
        try {
            const token = localStorage.getItem('token');
            await axios.put(`${getServerUrl()}/api/chat/messages/read/${senderId}`, {}, {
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
            const res = await axios.post(`${getServerUrl()}/api/chat/messages`, formData, {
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
            const res = await axios.get(`${getServerUrl()}/api/chat/messages/${selectedUser.id}/search?query=${query}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            setSearchResults(res.data);
        } catch (error) {
            console.error('Error searching messages:', error);
        }
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <>
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={onClose}
                        className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[60]"
                    />

                    {/* Sidebar */}
                    <motion.div
                        initial={{ x: '100%' }}
                        animate={{ x: 0 }}
                        exit={{ x: '100%' }}
                        transition={{ type: 'spring', damping: 30, stiffness: 300 }}
                        className="fixed top-0 right-0 h-full w-full md:w-[400px] bg-white shadow-2xl z-[70] flex flex-col md:rounded-l-3xl overflow-hidden"
                    >
                        {/* Header */}
                        <div
                            className="p-4 flex items-center justify-between sticky top-0 z-10 border-b border-gray-100 bg-white"
                        >
                            {selectedUser ? (
                                <button onClick={() => setSelectedUser(null)} className="flex items-center text-gray-700 hover:text-gray-900 transition-colors">
                                    <IoChevronBack className="text-xl" />
                                    <div className="flex items-center ml-2">
                                        <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center overflow-hidden mr-2">
                                            {selectedUser.profileImage ? (
                                                <img
                                                    src={`${getServerUrl()}${selectedUser.profileImage}`}
                                                    alt="Profile"
                                                    className="w-full h-full object-cover"
                                                />
                                            ) : (
                                                <IoPersonCircleOutline className="text-3xl text-gray-400" />
                                            )}
                                        </div>
                                        <div className="flex flex-col ml-2">
                                            <span className="text-sm font-bold leading-none">{selectedUser.name || selectedUser.username}</span>
                                            <span className={`text-[10px] items-center gap-1 ${selectedUser.isOnline ? 'text-green-500 font-medium' : 'text-gray-400'}`}>
                                                {selectedUser.isOnline ? (
                                                    'Online'
                                                ) : (
                                                    selectedUser.lastSeen ? `Last seen ${moment(selectedUser.lastSeen).fromNow()}` : 'Offline'
                                                )}
                                            </span>
                                        </div>
                                    </div>
                                </button>
                            ) : (
                                <h2 className="text-lg font-bold text-gray-800">Internal Chat</h2>
                            )}
                            <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
                                <IoClose className="text-2xl text-gray-500" />
                            </button>
                        </div>

                        {/* Content */}
                        <div className="flex-1 overflow-hidden flex flex-col bg-[#f0f2f5]">
                            {!selectedUser ? (
                                // Conversation List
                                <div className="flex-1 overflow-y-auto bg-white">
                                    {/* Search Box */}
                                    <div className="p-3 border-b border-gray-100 bg-white sticky top-0 z-10 transition-all">
                                        <div className="relative">
                                            <IoSearchOutline className="absolute left-3 top-2.5 text-gray-400 text-lg" />
                                            <input
                                                type="text"
                                                placeholder="Search users..."
                                                className="w-full pl-10 pr-4 py-2 bg-gray-100 rounded-full text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:bg-white transition-all"
                                                value={searchConv}
                                                onChange={(e) => setSearchConv(e.target.value)}
                                            />
                                        </div>
                                    </div>
                                    {filteredConversations.length > 0 ? (
                                        filteredConversations.map((convUser) => (
                                            <div
                                                key={convUser.id}
                                                className="p-4 flex items-center cursor-pointer hover:bg-gray-50 transition-colors border-b border-gray-50"
                                                onClick={() => handleSelectUser(convUser)}
                                            >
                                                <div className="relative">
                                                    <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center overflow-hidden border border-gray-100">
                                                        {convUser.profileImage ? (
                                                            <img
                                                                src={`${getServerUrl()}${convUser.profileImage}`}
                                                                alt={convUser.username}
                                                                className="w-full h-full object-cover"
                                                            />
                                                        ) : (
                                                            <IoPersonCircleOutline className="text-5xl text-gray-400" />
                                                        )}
                                                    </div>
                                                    {convUser.unreadCount > 0 && (
                                                        <span className="absolute -top-1 -right-1 bg-blue-600 text-white text-[10px] w-5 h-5 flex items-center justify-center rounded-full font-bold border-2 border-white shadow-sm">
                                                            {convUser.unreadCount}
                                                        </span>
                                                    )}
                                                    {convUser.isOnline && (
                                                        <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-white rounded-full"></span>
                                                    )}
                                                </div>
                                                <div className="ml-4 flex-1 overflow-hidden">
                                                    <div className="flex justify-between items-start mb-0.5">
                                                        <h3 className="font-semibold text-gray-800 truncate">{convUser.name || convUser.username}</h3>
                                                        <span className="text-[10px] text-gray-400">
                                                            {convUser.lastMessageAt ? moment(convUser.lastMessageAt).format('HH:mm') : ''}
                                                        </span>
                                                    </div>
                                                    <div className="flex justify-between items-center">
                                                        <p className="text-xs text-gray-500 truncate">{convUser.branch?.name || 'Main Office'}</p>
                                                        <span className="text-[10px] bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded">{convUser.role}</span>
                                                    </div>
                                                </div>
                                            </div>
                                        ))
                                    ) : (
                                        <div className="flex flex-col items-center justify-center h-full text-gray-400 p-8 text-center">
                                            <IoPersonCircleOutline className="text-6xl mb-4 opacity-20" />
                                            <p className="text-sm">No other users found</p>
                                        </div>
                                    )}
                                </div>
                            ) : (
                                // Chat Messages
                                <>
                                    <div className="p-2 bg-white flex items-center justify-between border-b border-gray-100 shadow-sm z-10">
                                        {/* Optional Sub-header for search in chat */}
                                        <div className="relative w-full">
                                            <IoSearchOutline className="absolute left-3 top-2.5 text-gray-400 text-sm" />
                                            <input
                                                type="text"
                                                placeholder="Search in conversation..."
                                                className="w-full pl-9 pr-3 py-1.5 bg-gray-100 rounded-lg text-xs focus:outline-none focus:bg-white focus:ring-1 focus:ring-blue-500 transition-all"
                                                value={searchMsg}
                                                onChange={(e) => handleSearchMessages(e.target.value)}
                                            />
                                        </div>
                                    </div>

                                    <div className="flex-1 overflow-y-auto p-4 space-y-2 bg-[#efeae2] relative" style={{ backgroundImage: "url('https://user-images.githubusercontent.com/15075759/28719144-86dc0f70-73b1-11e7-911d-60d70fcded21.png')", backgroundBlendMode: 'overlay' }}>
                                        {(isSearching ? searchResults : messages).map((msg, idx) => {
                                            const isMe = msg.senderId === user?.id;
                                            return (
                                                <div
                                                    key={idx}
                                                    className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}
                                                >
                                                    <div className={`max-w-[85%] px-3 py-2 rounded-lg shadow-sm relative text-sm ${isMe
                                                        ? 'bg-[#d9fdd3] text-gray-900 rounded-tr-none'
                                                        : 'bg-white text-gray-900 rounded-tl-none'
                                                        }`}
                                                    >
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
                                                                        className={`flex items-center p-2 rounded-lg bg-black/5 hover:bg-black/10 transition-colors`}
                                                                    >
                                                                        <div className="w-8 h-8 bg-white rounded-full flex items-center justify-center mr-2 shadow-sm text-blue-500">
                                                                            <IoDocumentTextOutline className="text-lg" />
                                                                        </div>
                                                                        <div className="overflow-hidden">
                                                                            <p className="text-xs font-semibold truncate text-gray-700">{msg.attachmentName || 'Document'}</p>
                                                                            <p className="text-[9px] text-gray-500 uppercase">FILE</p>
                                                                        </div>
                                                                    </a>
                                                                )}
                                                            </div>
                                                        )}
                                                        <div className="relative break-words min-w-[60px]">
                                                            {msg.message && (() => {
                                                                // Try to parse as EDIT_REQUEST payload
                                                                let parsed = null;
                                                                try {
                                                                    const j = JSON.parse(msg.message);
                                                                    if (j.__type === 'EDIT_REQUEST' || j.__type === 'BARCODE_EDIT_REQUEST' || j.__type === 'SCHEME_CANCEL_REQUEST' || j.__type === 'POS_EDIT_REQUEST') parsed = j;
                                                                } catch { /* plain text */ }

                                                                if (parsed && user?.role === 'admin') {
                                                                    // Admin action card
                                                                    if (parsed.__type === 'EDIT_REQUEST') {
                                                                        return (
                                                                            <EditRequestCard
                                                                                key={msg.id}
                                                                                payload={parsed}
                                                                                currentUserId={user.id}
                                                                            />
                                                                        );
                                                                    }
                                                                    if (parsed.__type === 'BARCODE_EDIT_REQUEST') {
                                                                        return (
                                                                            <BarcodeEditRequestCard
                                                                                key={msg.id}
                                                                                payload={parsed}
                                                                                currentUserId={user.id}
                                                                            />
                                                                        );
                                                                    }
                                                                    if (parsed.__type === 'SCHEME_CANCEL_REQUEST') {
                                                                        return (
                                                                            <SchemeCancelCard
                                                                                key={msg.id}
                                                                                payload={parsed}
                                                                                currentUserId={user.id}
                                                                            />
                                                                        );
                                                                    }
                                                                    if (parsed.__type === 'POS_EDIT_REQUEST') {
                                                                        return (
                                                                            <PosEditRequestCard
                                                                                key={msg.id}
                                                                                payload={parsed}
                                                                                currentUserId={user.id}
                                                                            />
                                                                        );
                                                                    }
                                                                }
                                                                // Regular user or non-edit message
                                                                const displayText = parsed
                                                                    ? (parsed.__type === 'EDIT_REQUEST'
                                                                        ? `Edit request for Invoice ${parsed.invoiceNumber} — ${parsed.reason || ''}`
                                                                        : parsed.__type === 'BARCODE_EDIT_REQUEST'
                                                                            ? `Edit request for Barcode ${parsed.barcodeNo || parsed.barcodeId} — ${parsed.reason || ''}`
                                                                            : parsed.__type === 'POS_EDIT_REQUEST'
                                                                                ? `Edit request for POS Item ${parsed.barcodeNo} — ${parsed.reason || ''}`
                                                                                : `Cancellation request for Receipt ${parsed.receiptNumber} — ${parsed.reason || ''}`)
                                                                    : msg.message;
                                                                return <p className="leading-5 whitespace-pre-wrap">{displayText}</p>;
                                                            })()}
                                                            <span className={`text-[10px] float-right mt-1 ml-2 ${isMe ? 'text-gray-500' : 'text-gray-400'} flex items-center`}>
                                                                {moment(msg.createdAt).format('HH:mm')}
                                                                {isMe && <span className="ml-1 text-blue-500">✓✓</span>}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                        <div ref={messagesEndRef} />
                                    </div>

                                    {/* Input Area */}
                                    <form className="p-3 bg-white border-t border-gray-100" onSubmit={(e) => handleSendMessage(e)}>
                                        <div className="flex items-end space-x-2">
                                            <button
                                                type="button"
                                                onClick={() => fileInputRef.current.click()}
                                                className="p-2 mb-1 text-gray-400 hover:text-blue-500 hover:bg-blue-50 rounded-full transition-colors"
                                            >
                                                <IoAttach className="text-xl transform rotate-45" />
                                            </button>
                                            <input
                                                type="file"
                                                className="hidden"
                                                ref={fileInputRef}
                                                onChange={handleFileChange}
                                            />
                                            <div className="flex-1 bg-gray-100 rounded-2xl border-none focus-within:bg-white transition-all">
                                                <input
                                                    type="text"
                                                    autoFocus
                                                    placeholder="Type message..."
                                                    className="w-full px-4 py-2.5 bg-transparent border-none focus:ring-0 text-sm"
                                                    value={newMessage}
                                                    onChange={(e) => setNewMessage(e.target.value)}
                                                />
                                            </div>
                                            <button
                                                type="submit"
                                                className="mb-1 p-2.5 text-white rounded-full transition-all shadow-md active:scale-95 disabled:opacity-50 disabled:shadow-none"
                                                disabled={!newMessage.trim()}
                                                style={{ backgroundColor: theme.primaryColor || '#2563eb' }}
                                            >
                                                <IoSend className="text-sm translate-x-0.5" />
                                            </button>
                                        </div>
                                    </form>
                                </>
                            )}
                        </div>
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
};

export default ChatSidebar;
