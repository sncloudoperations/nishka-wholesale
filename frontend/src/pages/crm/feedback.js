import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { FiPhone, FiMapPin, FiCalendar, FiDollarSign, FiMessageSquare, FiClock, FiCheckCircle, FiSearch, FiFilter, FiUser, FiGrid, FiList } from 'react-icons/fi';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import FeedbackModal from '@/components/crm/FeedbackModal';
import { useTheme } from '@/context/ThemeContext';

export default function CustomerFeedbackFeed() {
    const [feed, setFeed] = useState([]);
    const [history, setHistory] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedSale, setSelectedSale] = useState(null);
    const [editingFeedback, setEditingFeedback] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [activeTab, setActiveTab] = useState('feed'); // 'feed' | 'history'
    const [viewMode, setViewMode] = useState('card'); // 'card' | 'grid'
    const { theme } = useTheme();

    // Date Filters
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');

    useEffect(() => {
        fetchData();
    }, [activeTab, startDate, endDate]);

    const fetchData = async () => {
        setLoading(true);
        try {
            const params = { startDate, endDate };
            if (activeTab === 'feed') {
                const res = await api.get('/crm/feedback/feed', { params });
                setFeed(res.data);
            } else {
                const res = await api.get('/crm/feedback/history', { params });
                setHistory(res.data);
            }
        } catch (err) {
            toast.error(`Failed to load ${activeTab}`);
        } finally {
            setLoading(false);
        }
    };

    const formatCurrency = (val) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(val);

    const filteredData = (activeTab === 'feed' ? feed : history).filter(f => {
        const name = f.customer?.name || '';
        const phone = f.customer?.phone || '';
        const inv = f.invoiceNumber || f.sale?.invoiceNumber || '';
        return name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            phone.includes(searchTerm) ||
            inv.toLowerCase().includes(searchTerm.toLowerCase());
    });

    return (
        <div className="p-8 h-[calc(100vh-64px)] overflow-hidden flex flex-col" style={{ backgroundColor: 'var(--background)' }}>
            <header className="flex justify-between items-end mb-10 flex-shrink-0 animate-in fade-in slide-in-from-top-4 duration-700">
                <div>
                    <h1 className="text-4xl font-black tracking-tightest" style={{ color: 'var(--text-primary)' }}>Customer Feed</h1>
                    <div className="flex items-center gap-3 mt-2">
                        <p className="font-bold text-[11px] uppercase tracking-widest pl-1" style={{ color: 'var(--text-secondary)' }}>
                            <span className="animate-pulse mr-2" style={{ color: 'var(--primary)' }}>●</span>
                            Real-time Purchase Insights & Callback List
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-4 p-2 rounded-[2rem] border backdrop-blur-sm shadow-sm" style={{ backgroundColor: 'var(--surface-light)', borderColor: 'var(--border)' }}>
                    {/* Date Filters */}
                    <div className="flex items-center gap-2 px-4 border-r" style={{ borderColor: 'var(--border)' }}>
                        <input
                            type="date"
                            className="text-[10px] font-black uppercase bg-transparent outline-none cursor-pointer"
                            style={{ color: 'var(--text-secondary)' }}
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                        />
                        <span className="text-xs" style={{ color: 'var(--text-secondary)', opacity: 0.5 }}>to</span>
                        <input
                            type="date"
                            className="text-[10px] font-black uppercase bg-transparent outline-none cursor-pointer"
                            style={{ color: 'var(--text-secondary)' }}
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                        />
                    </div>

                    <div className="relative">
                        <FiSearch className="absolute left-6 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-secondary)' }} />
                        <input
                            type="text"
                            placeholder="Search feedback..."
                            className="rounded-[1.5rem] pl-14 pr-6 py-3 w-64 text-sm font-bold focus:ring-4 outline-none transition-all shadow-inner"
                            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text-primary)', '--tw-ring-color': 'var(--primary-light)' }}
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                </div>
            </header>

            {/* Tabs and Views Row */}
            <div className="flex justify-between items-center mb-8 p-2 rounded-3xl border backdrop-blur-sm" style={{ backgroundColor: 'var(--surface-light)', borderColor: 'var(--border)' }}>
                <div className="flex gap-2">
                    <button
                        onClick={() => setActiveTab('feed')}
                        className={`px-8 py-3 rounded-2xl font-black text-[10px] uppercase tracking-widest transition-all ${activeTab === 'feed' ? 'text-white shadow-lg' : 'hover:opacity-80'}`}
                        style={activeTab === 'feed' ? { backgroundColor: 'var(--primary)' } : { color: 'var(--text-secondary)' }}
                    >
                        Pending Feed
                    </button>
                    <button
                        onClick={() => setActiveTab('history')}
                        className={`px-8 py-3 rounded-2xl font-black text-[10px] uppercase tracking-widest transition-all ${activeTab === 'history' ? 'text-white shadow-lg' : 'hover:opacity-80'}`}
                        style={activeTab === 'history' ? { backgroundColor: 'var(--primary)' } : { color: 'var(--text-secondary)' }}
                    >
                        Feedback History
                    </button>
                </div>

                <div className="flex p-1.5 rounded-2xl border" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                    <button
                        onClick={() => setViewMode('card')}
                        className={`p-2 rounded-xl transition-all ${viewMode === 'card' ? 'shadow-sm' : ''}`}
                        style={viewMode === 'card' ? { color: 'var(--primary)', backgroundColor: 'var(--surface)' } : { color: 'var(--text-secondary)' }}
                        title="Card View"
                    >
                        <FiGrid size={18} />
                    </button>
                    <button
                        onClick={() => setViewMode('grid')}
                        className={`p-2 rounded-xl transition-all ${viewMode === 'grid' ? 'shadow-sm' : ''}`}
                        style={viewMode === 'grid' ? { color: 'var(--primary)', backgroundColor: 'var(--surface)' } : { color: 'var(--text-secondary)' }}
                        title="List View"
                    >
                        <FiList size={18} />
                    </button>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto pr-4 -mr-4 scrollbar-hide">
                {loading ? (
                    <div className="flex items-center justify-center h-64">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2" style={{ borderColor: theme.primaryColor }}></div>
                    </div>
                ) : filteredData.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-96 opacity-30 select-none">
                        <div className="w-24 h-24 rounded-[3rem] border-2 border-dashed flex items-center justify-center mb-6" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
                            <FiMessageSquare size={40} />
                        </div>
                        <h3 className="font-black text-xl" style={{ color: 'var(--text-primary)' }}>No results found</h3>
                        <p className="text-xs font-black uppercase tracking-widest mt-2" style={{ color: 'var(--text-secondary)' }}>Try adjusting your search or filters.</p>
                    </div>
                ) : viewMode === 'grid' ? (
                    <div className="rounded-[2.5rem] border shadow-sm overflow-hidden" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="border-b" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                                    <th className="px-8 py-5 text-[10px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>Customer</th>
                                    <th className="px-8 py-5 text-[10px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>{activeTab === 'feed' ? 'Date' : 'Collected'}</th>
                                    <th className="px-8 py-5 text-[10px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>Reference</th>
                                    {activeTab === 'feed' ? (
                                        <th className="px-8 py-5 text-[10px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>Amount/Status</th>
                                    ) : (
                                        <>
                                            <th className="px-8 py-5 text-[10px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>Rating</th>
                                            <th className="px-8 py-5 text-[10px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>Salesman</th>
                                        </>
                                    )}
                                    <th className="px-8 py-5 text-[10px] font-black uppercase tracking-widest text-right" style={{ color: 'var(--text-secondary)' }}>Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
                                {filteredData.map((item) => (
                                    <tr key={item.feedId || item.id} className="transition-colors group hover:opacity-80" style={{ backgroundColor: 'var(--surface)' }}>
                                        <td className="px-8 py-5">
                                            <div className="flex items-center gap-3">
                                                <div className="w-8 h-8 rounded-xl flex items-center justify-center font-black text-xs border" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--primary)' }}>
                                                    {(item.customer?.name || 'C')[0]}
                                                </div>
                                                <div>
                                                    <p className="text-sm font-black" style={{ color: 'var(--text-primary)' }}>{item.customer?.name}</p>
                                                    <p className="text-[10px] font-bold" style={{ color: 'var(--text-secondary)' }}>{item.customer?.phone}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-8 py-5">
                                            <p className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>{new Date(item.saleDate || item.collectedAt).toLocaleDateString()}</p>
                                            <p className="text-[10px] uppercase font-black" style={{ color: 'var(--text-secondary)' }}>{new Date(item.saleDate || item.collectedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                                        </td>
                                        <td className="px-8 py-5">
                                            <span className="text-xs font-black" style={{ color: 'var(--text-secondary)' }}>{item.invoiceNumber || item.sale?.invoiceNumber || '-'}</span>
                                        </td>
                                        {activeTab === 'feed' ? (
                                            <td className="px-8 py-5">
                                                <span className={`text-xs font-black ${item.isSale ? 'text-[var(--success)]' : 'text-[var(--info)]'}`}>
                                                    {item.isSale ? formatCurrency(item.totalAmount) : 'Active'}
                                                </span>
                                            </td>
                                        ) : (
                                            <>
                                                <td className="px-8 py-5">
                                                    <div className="flex items-center gap-1">
                                                        <FiCheckCircle size={12} style={{ color: 'var(--warning)' }} />
                                                        <span className="text-xs font-black" style={{ color: 'var(--text-primary)' }}>{item.rating}/5</span>
                                                    </div>
                                                </td>
                                                <td className="px-8 py-5">
                                                    <span className="text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>{item.salesman?.name || 'N/A'}</span>
                                                </td>
                                            </>
                                        )}
                                        <td className="px-8 py-5 text-right">
                                            <button
                                                onClick={() => activeTab === 'feed' ? setSelectedSale(item) : setEditingFeedback(item)}
                                                className="px-4 py-2 text-white rounded-xl font-black text-[9px] uppercase tracking-widest transition-all shadow-sm"
                                                style={{ backgroundColor: 'var(--primary)' }}
                                            >
                                                {activeTab === 'feed' ? 'Callback' : 'Edit'}
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {filteredData.map((item) => (
                            <motion.div
                                layout
                                key={item.feedId || item.id}
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="rounded-[2.5rem] border shadow-sm hover:shadow-xl transition-all duration-300 group overflow-hidden"
                                style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                            >
                                <div className="p-8">
                                    <div className="flex justify-between items-start mb-6">
                                        <div className="flex items-center gap-3">
                                            <div className="w-12 h-12 rounded-[1.25rem] flex items-center justify-center font-black text-lg border shadow-sm transition-transform group-hover:scale-110" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--primary)' }}>
                                                {(item.customer?.name || 'C')[0]}
                                            </div>
                                            <div>
                                                <h3 className="font-black text-lg tracking-tight transition-colors" style={{ color: 'var(--text-primary)' }}>{item.customer?.name}</h3>
                                                <div className="flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
                                                    <FiPhone size={10} />
                                                    <span className="text-[10px] font-black uppercase tracking-widest">{item.customer?.phone}</span>
                                                </div>
                                            </div>
                                        </div>
                                        <div className={`px-3 py-1 border rounded-full text-[9px] font-black uppercase tracking-widest 
                                            ${activeTab === 'feed'
                                                ? (item.isSale ? 'bg-[var(--warning-light)] text-[var(--warning)] border-[var(--warning-border)]' : 'bg-[var(--info-light)] text-[var(--info)] border-[var(--info-border)]')
                                                : 'bg-[var(--success-light)] text-[var(--success)] border-[var(--success-border)]'}`}>
                                            {activeTab === 'feed' ? (item.isSale ? 'Purchase Feedback' : 'New Registration') : 'Collected Feedback'}
                                        </div>
                                    </div>

                                    {activeTab === 'feed' ? (
                                        <>
                                            <div className="space-y-4 mb-8">
                                                <div className="flex items-center justify-between p-4 rounded-2xl border" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                                                    <div>
                                                        <p className="text-[9px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>{item.isSale ? 'Transaction' : 'Ref No.'}</p>
                                                        <p className="text-sm font-black" style={{ color: 'var(--text-primary)' }}>{item.invoiceNumber}</p>
                                                    </div>
                                                    <div className="text-right">
                                                        <p className="text-[9px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>{item.isSale ? 'Amount' : 'Status'}</p>
                                                        <p className={`text-sm font-black ${item.isSale ? 'text-[var(--success)]' : 'text-[var(--info)]'}`}>
                                                            {item.isSale ? formatCurrency(item.totalAmount) : 'Active'}
                                                        </p>
                                                    </div>
                                                </div>

                                                <div className="grid grid-cols-2 gap-3 px-1">
                                                    <div className="flex items-center gap-2">
                                                        <FiCalendar style={{ color: 'var(--text-secondary)', opacity: 0.5 }} size={14} />
                                                        <span className="text-[10px] font-bold" style={{ color: 'var(--text-secondary)' }}>{new Date(item.saleDate).toLocaleDateString()}</span>
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        <FiClock style={{ color: 'var(--text-secondary)', opacity: 0.5 }} size={14} />
                                                        <span className="text-[10px] font-bold" style={{ color: 'var(--text-secondary)' }}>{new Date(item.saleDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                                    </div>
                                                </div>
                                            </div>

                                            <button
                                                onClick={() => setSelectedSale(item)}
                                                className="w-full text-white py-4 rounded-3xl font-black text-[10px] uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-3 group/btn shadow-lg active:scale-95"
                                                style={{ backgroundColor: 'var(--primary)', boxShadow: `0 10px 15px -3px var(--primary-light)` }}
                                            >
                                                <FiPhone className="text-md group-hover/btn:rotate-12 transition-transform" />
                                                Launch Feedback Call
                                            </button>
                                        </>
                                    ) : (
                                        <>
                                            <div className="space-y-4 mb-8">
                                                <div className="p-5 rounded-[2rem] border relative" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                                                    <div className="flex justify-between items-center mb-3">
                                                        <div className="flex items-center gap-1">
                                                            {[1, 2, 3, 4, 5].map(star => (
                                                                <FiCheckCircle key={star} size={14} className={star <= item.rating ? 'text-[var(--warning)] fill-[var(--warning)]' : ''} style={star > item.rating ? { color: 'var(--text-secondary)', opacity: 0.2 } : {}} />
                                                            ))}
                                                        </div>
                                                        <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>{new Date(item.collectedAt).toLocaleDateString()}</span>
                                                    </div>
                                                    <p className="text-sm font-medium italic" style={{ color: 'var(--text-secondary)' }}>"{item.feedback || 'No comments provided.'}"</p>

                                                    {item.salesman?.name && (
                                                        <div className="mt-4 pt-4 border-t flex items-center gap-2" style={{ borderColor: 'var(--border)' }}>
                                                            <FiUser style={{ color: 'var(--text-secondary)' }} size={12} />
                                                            <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>Served by: {item.salesman.name}</span>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>

                                            <button
                                                onClick={() => setEditingFeedback(item)}
                                                className="w-full border-2 py-4 rounded-3xl font-black text-[10px] uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-3 group/btn hover:opacity-80"
                                                style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                                            >
                                                <FiMessageSquare className="text-md" />
                                                Edit Feedback
                                            </button>
                                        </>
                                    )}
                                </div>
                            </motion.div>
                        ))}
                    </div>
                )}
            </div>

            {(selectedSale || editingFeedback) && (
                <FeedbackModal
                    isOpen={!!(selectedSale || editingFeedback)}
                    onClose={() => {
                        setSelectedSale(null);
                        setEditingFeedback(null);
                    }}
                    sale={selectedSale}
                    editingFeedback={editingFeedback}
                    onSave={fetchData}
                />
            )}
        </div>
    );
}
