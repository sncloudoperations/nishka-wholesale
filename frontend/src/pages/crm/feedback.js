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
        <div className="p-8 h-[calc(100vh-64px)] overflow-hidden flex flex-col bg-slate-50/30">
            <header className="flex justify-between items-end mb-10 flex-shrink-0 animate-in fade-in slide-in-from-top-4 duration-700">
                <div>
                    <h1 className="text-4xl font-black text-slate-900 tracking-tightest">Customer Feed</h1>
                    <div className="flex items-center gap-3 mt-2">
                        <p className="text-slate-400 font-bold text-[11px] uppercase tracking-widest pl-1">
                            <span className="animate-pulse mr-2" style={{ color: theme.primaryColor }}>●</span>
                            Real-time Purchase Insights & Callback List
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-4 bg-white/50 p-2 rounded-[2rem] border border-slate-200/50 backdrop-blur-sm shadow-sm">
                    {/* Date Filters */}
                    <div className="flex items-center gap-2 px-4 border-r border-slate-100">
                        <input
                            type="date"
                            className="text-[10px] font-black uppercase text-slate-500 bg-transparent outline-none cursor-pointer"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                        />
                        <span className="text-slate-300 text-xs">to</span>
                        <input
                            type="date"
                            className="text-[10px] font-black uppercase text-slate-500 bg-transparent outline-none cursor-pointer"
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                        />
                    </div>

                    <div className="relative">
                        <FiSearch className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            placeholder="Search feedback..."
                            className="bg-white/80 border-slate-100 rounded-[1.5rem] pl-14 pr-6 py-3 w-64 text-sm font-bold focus:ring-4 outline-none transition-all shadow-inner"
                            style={{ '--tw-ring-color': `${theme.primaryColor}1a` }}
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                </div>
            </header>

            {/* Tabs and Views Row */}
            <div className="flex justify-between items-center mb-8 bg-white/40 p-2 rounded-3xl border border-slate-200/50 backdrop-blur-sm">
                <div className="flex gap-2">
                    <button
                        onClick={() => setActiveTab('feed')}
                        className={`px-8 py-3 rounded-2xl font-black text-[10px] uppercase tracking-widest transition-all ${activeTab === 'feed' ? 'text-white shadow-lg' : 'hover:bg-slate-100 text-slate-400'}`}
                        style={activeTab === 'feed' ? { backgroundColor: theme.primaryColor } : {}}
                    >
                        Pending Feed
                    </button>
                    <button
                        onClick={() => setActiveTab('history')}
                        className={`px-8 py-3 rounded-2xl font-black text-[10px] uppercase tracking-widest transition-all ${activeTab === 'history' ? 'text-white shadow-lg' : 'hover:bg-slate-100 text-slate-400'}`}
                        style={activeTab === 'history' ? { backgroundColor: theme.primaryColor } : {}}
                    >
                        Feedback History
                    </button>
                </div>

                <div className="flex bg-slate-100/50 p-1.5 rounded-2xl border border-slate-200/50">
                    <button
                        onClick={() => setViewMode('card')}
                        className={`p-2 rounded-xl transition-all ${viewMode === 'card' ? 'bg-white shadow-sm' : 'text-slate-400'}`}
                        style={viewMode === 'card' ? { color: theme.primaryColor } : {}}
                        title="Card View"
                    >
                        <FiGrid size={18} />
                    </button>
                    <button
                        onClick={() => setViewMode('grid')}
                        className={`p-2 rounded-xl transition-all ${viewMode === 'grid' ? 'bg-white shadow-sm' : 'text-slate-400'}`}
                        style={viewMode === 'grid' ? { color: theme.primaryColor } : {}}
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
                        <div className="w-24 h-24 rounded-[3rem] bg-slate-100 border-2 border-dashed border-slate-300 flex items-center justify-center text-slate-400 mb-6">
                            <FiMessageSquare size={40} />
                        </div>
                        <h3 className="font-black text-xl text-slate-900">No results found</h3>
                        <p className="text-xs font-black uppercase tracking-widest text-slate-500 mt-2">Try adjusting your search or filters.</p>
                    </div>
                ) : viewMode === 'grid' ? (
                    <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm overflow-hidden">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50/50 border-b border-slate-100">
                                    <th className="px-8 py-5 text-[10px] font-black uppercase tracking-widest text-slate-400">Customer</th>
                                    <th className="px-8 py-5 text-[10px] font-black uppercase tracking-widest text-slate-400">{activeTab === 'feed' ? 'Date' : 'Collected'}</th>
                                    <th className="px-8 py-5 text-[10px] font-black uppercase tracking-widest text-slate-400">Reference</th>
                                    {activeTab === 'feed' ? (
                                        <th className="px-8 py-5 text-[10px] font-black uppercase tracking-widest text-slate-400">Amount/Status</th>
                                    ) : (
                                        <>
                                            <th className="px-8 py-5 text-[10px] font-black uppercase tracking-widest text-slate-400">Rating</th>
                                            <th className="px-8 py-5 text-[10px] font-black uppercase tracking-widest text-slate-400">Salesman</th>
                                        </>
                                    )}
                                    <th className="px-8 py-5 text-[10px] font-black uppercase tracking-widest text-slate-400 text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filteredData.map((item) => (
                                    <tr key={item.feedId || item.id} className="hover:bg-slate-50/50 transition-colors group">
                                        <td className="px-8 py-5">
                                            <div className="flex items-center gap-3">
                                                <div className="w-8 h-8 rounded-xl bg-slate-50 flex items-center justify-center font-black text-xs border border-slate-100" style={{ color: theme.primaryColor }}>
                                                    {(item.customer?.name || 'C')[0]}
                                                </div>
                                                <div>
                                                    <p className="text-sm font-black text-slate-800">{item.customer?.name}</p>
                                                    <p className="text-[10px] font-bold text-slate-400">{item.customer?.phone}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-8 py-5">
                                            <p className="text-xs font-bold text-slate-600">{new Date(item.saleDate || item.collectedAt).toLocaleDateString()}</p>
                                            <p className="text-[10px] text-slate-400 uppercase font-black">{new Date(item.saleDate || item.collectedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                                        </td>
                                        <td className="px-8 py-5">
                                            <span className="text-xs font-black text-slate-500">{item.invoiceNumber || item.sale?.invoiceNumber || '-'}</span>
                                        </td>
                                        {activeTab === 'feed' ? (
                                            <td className="px-8 py-5">
                                                <span className={`text-xs font-black ${item.isSale ? 'text-emerald-600' : 'text-blue-600'}`}>
                                                    {item.isSale ? formatCurrency(item.totalAmount) : 'Active'}
                                                </span>
                                            </td>
                                        ) : (
                                            <>
                                                <td className="px-8 py-5">
                                                    <div className="flex items-center gap-1">
                                                        <FiCheckCircle className="text-amber-400" size={12} />
                                                        <span className="text-xs font-black text-slate-700">{item.rating}/5</span>
                                                    </div>
                                                </td>
                                                <td className="px-8 py-5">
                                                    <span className="text-xs font-bold text-slate-500">{item.salesman?.name || 'N/A'}</span>
                                                </td>
                                            </>
                                        )}
                                        <td className="px-8 py-5 text-right">
                                            <button
                                                onClick={() => activeTab === 'feed' ? setSelectedSale(item) : setEditingFeedback(item)}
                                                className="px-4 py-2 text-white rounded-xl font-black text-[9px] uppercase tracking-widest transition-all shadow-sm"
                                                style={{ backgroundColor: theme.primaryColor }}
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
                                className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm hover:shadow-xl transition-all duration-300 group overflow-hidden"
                            >
                                <div className="p-8">
                                    <div className="flex justify-between items-start mb-6">
                                        <div className="flex items-center gap-3">
                                            <div className="w-12 h-12 rounded-[1.25rem] bg-slate-50 flex items-center justify-center font-black text-lg border border-slate-100 shadow-sm transition-transform group-hover:scale-110" style={{ color: theme.primaryColor }}>
                                                {(item.customer?.name || 'C')[0]}
                                            </div>
                                            <div>
                                                <h3 className="font-black text-slate-900 text-lg tracking-tight transition-colors group-hover:text-amber-600" style={{ '--tw-text-opacity': '1' }}>{item.customer?.name}</h3>
                                                <div className="flex items-center gap-1.5 text-slate-400">
                                                    <FiPhone size={10} />
                                                    <span className="text-[10px] font-black uppercase tracking-widest">{item.customer?.phone}</span>
                                                </div>
                                            </div>
                                        </div>
                                        <div className={`px-3 py-1 border rounded-full text-[9px] font-black uppercase tracking-widest 
                                            ${activeTab === 'feed'
                                                ? (item.isSale ? 'bg-amber-50 text-amber-600 border-amber-100' : 'bg-blue-50 text-blue-600 border-blue-100')
                                                : 'bg-emerald-50 text-emerald-600 border-emerald-100'}`}>
                                            {activeTab === 'feed' ? (item.isSale ? 'Purchase Feedback' : 'New Registration') : 'Collected Feedback'}
                                        </div>
                                    </div>

                                    {activeTab === 'feed' ? (
                                        <>
                                            <div className="space-y-4 mb-8">
                                                <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100/50">
                                                    <div>
                                                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{item.isSale ? 'Transaction' : 'Ref No.'}</p>
                                                        <p className="text-sm font-black text-slate-800">{item.invoiceNumber}</p>
                                                    </div>
                                                    <div className="text-right">
                                                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{item.isSale ? 'Amount' : 'Status'}</p>
                                                        <p className={`text-sm font-black ${item.isSale ? 'text-emerald-600' : 'text-blue-600'}`}>
                                                            {item.isSale ? formatCurrency(item.totalAmount) : 'Active'}
                                                        </p>
                                                    </div>
                                                </div>

                                                <div className="grid grid-cols-2 gap-3 px-1">
                                                    <div className="flex items-center gap-2">
                                                        <FiCalendar className="text-slate-300" size={14} />
                                                        <span className="text-[10px] font-bold text-slate-500">{new Date(item.saleDate).toLocaleDateString()}</span>
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        <FiClock className="text-slate-300" size={14} />
                                                        <span className="text-[10px] font-bold text-slate-500">{new Date(item.saleDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                                    </div>
                                                </div>
                                            </div>

                                            <button
                                                onClick={() => setSelectedSale(item)}
                                                className="w-full text-white py-4 rounded-3xl font-black text-[10px] uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-3 group/btn shadow-lg active:scale-95"
                                                style={{ backgroundColor: theme.primaryColor, boxShadow: `0 10px 15px -3px ${theme.primaryColor}33` }}
                                            >
                                                <FiPhone className="text-md group-hover/btn:rotate-12 transition-transform" />
                                                Launch Feedback Call
                                            </button>
                                        </>
                                    ) : (
                                        <>
                                            <div className="space-y-4 mb-8">
                                                <div className="p-5 bg-slate-50 rounded-[2rem] border border-slate-100 relative">
                                                    <div className="flex justify-between items-center mb-3">
                                                        <div className="flex items-center gap-1">
                                                            {[1, 2, 3, 4, 5].map(star => (
                                                                <FiCheckCircle key={star} size={14} className={star <= item.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-200'} />
                                                            ))}
                                                        </div>
                                                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{new Date(item.collectedAt).toLocaleDateString()}</span>
                                                    </div>
                                                    <p className="text-sm text-slate-600 font-medium italic">"{item.feedback || 'No comments provided.'}"</p>

                                                    {item.salesman?.name && (
                                                        <div className="mt-4 pt-4 border-t border-slate-200/50 flex items-center gap-2">
                                                            <FiUser className="text-slate-400" size={12} />
                                                            <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Served by: {item.salesman.name}</span>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>

                                            <button
                                                onClick={() => setEditingFeedback(item)}
                                                className="w-full bg-white border-2 border-slate-100 text-slate-900 py-4 rounded-3xl font-black text-[10px] uppercase tracking-[0.2em] hover:bg-slate-50 transition-all flex items-center justify-center gap-3 group/btn hover:border-slate-300"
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
