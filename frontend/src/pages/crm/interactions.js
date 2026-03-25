import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { 
    FiMessageSquare, FiPhone, FiMail, FiMapPin, FiCalendar, FiClock, FiTrash2, FiSearch, FiFilter, FiPlus,
    FiMaximize, FiMinimize, FiUser, FiActivity
} from 'react-icons/fi';
import { useTheme } from '@/context/ThemeContext';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'react-toastify';

export default function InteractionLogs() {
    const { theme } = useTheme();
    const [interactions, setInteractions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [viewMode, setViewMode] = useState('card');
    const [isFullScreen, setIsFullScreen] = useState(false);
    
    const today = new Date().toISOString().split('T')[0];
    const [filters, setFilters] = useState({
        fromDate: today,
        toDate: today,
        staffId: '',
        type: 'ALL',
        searchTerm: ''
    });

    const [showModal, setShowModal] = useState(false);
    const [customers, setCustomers] = useState([]);
    const [staff, setStaff] = useState([]);
    const [form, setForm] = useState({
        customerId: '',
        type: 'CALL',
        notes: '',
        staffId: ''
    });

    useEffect(() => {
        const savedView = localStorage.getItem('interactionViewMode');
        if (savedView) setViewMode(savedView);
        fetchMetadata();
    }, []);

    useEffect(() => {
        fetchInteractions();
    }, [filters]);

    useEffect(() => {
        localStorage.setItem('interactionViewMode', viewMode);
    }, [viewMode]);

    const fetchMetadata = async () => {
        try {
            const [custRes, staffRes] = await Promise.all([
                api.get('/customers'),
                api.get('/users')
            ]);
            setCustomers(custRes.data);
            setStaff(staffRes.data);
        } catch (err) {
            console.error('Metadata fetch failed', err);
        }
    };

    const fetchInteractions = async () => {
        try {
            setLoading(true);
            const res = await api.get('/crm/interactions', { params: filters });
            setInteractions(res.data);
        } catch (err) {
            toast.error('Failed to fetch interactions');
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (id) => {
        if (!confirm('Are you sure you want to delete this log?')) return;
        try {
            await api.delete(`/crm/interactions/${id}`);
            toast.success('Log deleted');
            fetchInteractions();
        } catch (err) {
            toast.error('Delete failed');
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            await api.post('/crm/interactions', {
                ...form,
                customerId: parseInt(form.customerId),
                staffId: parseInt(form.staffId)
            });
            toast.success('Interaction logged successfully');
            setShowModal(false);
            setForm({ customerId: '', type: 'CALL', notes: '', staffId: '' });
            fetchInteractions();
        } catch (err) {
            toast.error('Failed to log interaction');
        }
    };

    const getTypeIcon = (type) => {
        switch (type) {
            case 'CALL': return <FiPhone className="text-blue-500" />;
            case 'EMAIL': return <FiMail className="text-amber-500" />;
            case 'VISIT': return <FiMapPin className="text-rose-500" />;
            case 'WHATSAPP': return <FiMessageSquare className="text-emerald-500" />;
            default: return <FiClock className="text-slate-400" />;
        }
    };

    const ViewToggle = () => (
        <div className="flex bg-slate-100 p-1 rounded-xl items-center">
            <button 
                onClick={() => setViewMode('card')}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${viewMode === 'card' ? 'bg-white text-primary shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
            >
                Card
            </button>
            <button 
                onClick={() => setViewMode('grid')}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${viewMode === 'grid' ? 'bg-white text-primary shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
            >
                Grid
            </button>
        </div>
    );

    const FilterSection = () => (
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm mb-6">
            <div className="grid grid-cols-1 md:grid-cols-6 gap-4 items-end">
                <div className="col-span-1 md:col-span-2 relative">
                    <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input 
                        type="text" 
                        placeholder="Search notes or customer..." 
                        className="w-full bg-slate-50 border border-slate-100 rounded-xl pl-9 p-2.5 text-xs font-bold" 
                        value={filters.searchTerm} 
                        onChange={e => setFilters({ ...filters, searchTerm: e.target.value })} 
                    />
                </div>
                <div>
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Staff</label>
                    <select className="w-full bg-slate-50 border border-slate-100 rounded-xl p-2.5 text-xs font-bold" value={filters.staffId} onChange={e => setFilters({ ...filters, staffId: e.target.value })}>
                        <option value="">All Staff</option>
                        {staff.map(s => <option key={s.id} value={s.id}>{s.name || s.username}</option>)}
                    </select>
                </div>
                <div>
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Channel</label>
                    <select className="w-full bg-slate-50 border border-slate-100 rounded-xl p-2.5 text-xs font-bold" value={filters.type} onChange={e => setFilters({ ...filters, type: e.target.value })}>
                        <option value="ALL">All Channels</option>
                        <option value="CALL">Call</option>
                        <option value="EMAIL">Email</option>
                        <option value="WHATSAPP">WhatsApp</option>
                        <option value="VISIT">Store Visit</option>
                    </select>
                </div>
                <div>
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Date</label>
                    <input type="date" className="w-full bg-slate-50 border border-slate-100 rounded-xl p-2.5 text-xs font-bold" value={filters.fromDate} onChange={e => setFilters({ ...filters, fromDate: e.target.value, toDate: e.target.value })} />
                </div>
                <button onClick={() => setFilters({ fromDate: today, toDate: today, staffId: '', type: 'ALL', searchTerm: '' })} className="px-4 py-2.5 bg-slate-50 text-slate-400 hover:bg-slate-100 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all">Reset</button>
            </div>
        </div>
    );

    return (
        <div className={`p-6 w-full mx-auto max-w-full bg-slate-50 min-h-screen ${isFullScreen ? 'fixed inset-0 z-[1000] overflow-y-auto' : ''}`}>
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                <div>
                    <h1 className="text-2xl font-black text-slate-800 tracking-tightest">Interaction <span className="text-primary italic font-light" style={{ color: theme.primaryColor }}>Audit</span></h1>
                    <p className="text-slate-500 text-sm font-medium uppercase tracking-widest text-[10px]">Communication touchpoint tracking system</p>
                </div>
                <div className="flex items-center gap-3">
                    <button 
                        onClick={() => setIsFullScreen(!isFullScreen)}
                        className="p-3 bg-white border border-slate-200 rounded-xl text-slate-500 hover:text-primary transition shadow-sm"
                    >
                        {isFullScreen ? <FiMinimize size={20} /> : <FiMaximize size={20} />}
                    </button>
                    <ViewToggle />
                    <button
                        onClick={() => setShowModal(true)}
                        className="btn shadow-lg text-white font-bold"
                        style={{ backgroundColor: theme.primaryColor }}
                    >
                        <FiPlus size={18} /> Log Interaction
                    </button>
                </div>
            </div>

            <FilterSection />

            {loading ? (
                <div className="py-20 text-center font-black text-slate-300 uppercase tracking-widest animate-pulse">Syncing logs...</div>
            ) : (
                <>
                    {viewMode === 'card' ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                            {interactions.map((ix, idx) => (
                                <motion.div
                                    key={ix.id}
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className="bg-white rounded-[1.5rem] border border-slate-100 shadow-sm hover:shadow-md transition-all overflow-hidden flex flex-col group"
                                >
                                    <div className="p-4 flex-1">
                                        <div className="flex justify-between items-start mb-4">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 rounded-2xl bg-slate-50 flex items-center justify-center shadow-inner group-hover:bg-primary/5 transition-colors">
                                                    {getTypeIcon(ix.type)}
                                                </div>
                                                <div className="min-w-0">
                                                    <h3 className="font-black text-slate-900 text-sm truncate tracking-tight">{ix.customer?.name || 'Walk-in'}</h3>
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest px-1.5 py-0.5 bg-slate-50 rounded border border-slate-100">{ix.type}</span>
                                                    </div>
                                                </div>
                                            </div>
                                            <button 
                                                onClick={() => handleDelete(ix.id)}
                                                className="p-2 text-rose-300 hover:text-rose-500 hover:bg-rose-50 rounded-xl transition-all opacity-0 group-hover:opacity-100"
                                            >
                                                <FiTrash2 size={14} />
                                            </button>
                                        </div>

                                        <p className="text-xs text-slate-600 font-medium leading-relaxed mb-4 line-clamp-3">
                                            {ix.notes || 'No notes recorded.'}
                                        </p>

                                        <div className="grid grid-cols-2 gap-2 pt-4 border-t border-slate-50 text-[9px] font-black text-slate-400 uppercase tracking-widest">
                                            <div>
                                                <p className="mb-1 text-slate-300">Staff</p>
                                                <p className="text-slate-600 truncate">{ix.staff?.name || 'System'}</p>
                                            </div>
                                            <div>
                                                <p className="mb-1 text-slate-300">Timestamp</p>
                                                <p className="text-slate-600">{new Date(ix.createdAt).toLocaleDateString()}</p>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="px-4 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-end">
                                        {ix.customerId && (
                                            <button 
                                                onClick={() => window.open(`/crm/customer-360/${ix.customerId}`, '_blank')}
                                                className="p-2 text-blue-500 hover:bg-blue-50 rounded-xl transition"
                                                title="View 360"
                                            >
                                                <FiActivity size={16} />
                                            </button>
                                        )}
                                    </div>
                                </motion.div>
                            ))}
                        </div>
                    ) : (
                        <div className="bg-white rounded-[2rem] border border-slate-100 shadow-xl overflow-hidden">
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="bg-slate-50 border-b border-slate-100">
                                            <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Customer</th>
                                            <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Channel</th>
                                            <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Staff</th>
                                            <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Notes</th>
                                            <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Date</th>
                                            <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-50">
                                        {interactions.map(ix => (
                                            <tr key={ix.id} className="hover:bg-slate-50/50 transition-colors group">
                                                <td className="px-6 py-4 font-bold text-slate-800 text-sm whitespace-nowrap">{ix.customer?.name || 'N/A'}</td>
                                                <td className="px-6 py-4 whitespace-nowrap"><span className="text-[10px] font-black px-2 py-0.5 bg-slate-100 rounded-full border border-slate-200">{ix.type}</span></td>
                                                <td className="px-6 py-4 text-sm font-bold text-slate-600 whitespace-nowrap">{ix.staff?.name || 'System'}</td>
                                                <td className="px-6 py-4 text-xs font-medium text-slate-500 max-w-[300px] truncate">{ix.notes}</td>
                                                <td className="px-6 py-4 text-xs font-bold text-slate-600 whitespace-nowrap">{new Date(ix.createdAt).toLocaleString()}</td>
                                                <td className="px-6 py-4 text-right">
                                                    <div className="flex justify-end gap-2">
                                                        {ix.customerId && (
                                                            <button 
                                                                onClick={() => window.open(`/crm/customer-360/${ix.customerId}`, '_blank')}
                                                                className="p-2 text-blue-400 hover:text-blue-600 rounded-xl"
                                                            >
                                                                <FiActivity size={16} />
                                                            </button>
                                                        )}
                                                        <button 
                                                            onClick={() => handleDelete(ix.id)}
                                                            className="p-2 text-rose-300 hover:text-rose-500 rounded-xl"
                                                        >
                                                            <FiTrash2 size={16} />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {interactions.length === 0 && (
                        <div className="py-40 text-center">
                            <FiMessageSquare className="mx-auto text-7xl text-slate-100 mb-6" />
                            <p className="font-black text-slate-300 uppercase tracking-[0.3em]">No target interactions found</p>
                        </div>
                    )}
                </>
            )}

            {/* Modal */}
            <AnimatePresence>
                {showModal && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
                        <motion.div 
                            initial={{ opacity: 0, scale: 0.9, y: 20 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.9, y: 20 }}
                            className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-lg overflow-hidden border border-slate-100"
                        >
                            <div className="p-8 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
                                <div>
                                    <h2 className="text-2xl font-black text-slate-900 tracking-tight">Log Interaction</h2>
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">Record a new communication touchpoint</p>
                                </div>
                                <button onClick={() => setShowModal(false)} className="w-10 h-10 rounded-xl bg-white border border-slate-100 flex items-center justify-center text-slate-400 hover:text-rose-500 transition-all shadow-sm">
                                    X
                                </button>
                            </div>
                            
                            <form onSubmit={handleSubmit} className="p-8 space-y-6">
                                <div>
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-2 block">Customer</label>
                                    <select 
                                        required 
                                        className="w-full bg-slate-50 border border-slate-100 rounded-2xl p-4 font-bold text-slate-700 focus:outline-none focus:ring-4 focus:ring-primary/5 transition-all appearance-none"
                                        value={form.customerId}
                                        onChange={e => setForm({ ...form, customerId: e.target.value })}
                                    >
                                        <option value="">Select Customer</option>
                                        {customers.map(c => (
                                            <option key={c.id} value={c.id}>{c.name} ({c.phone})</option>
                                        ))}
                                    </select>
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-2 block">Channel</label>
                                        <select 
                                            required 
                                            className="w-full bg-slate-50 border border-slate-100 rounded-2xl p-4 font-bold text-slate-700 focus:outline-none focus:ring-4 focus:ring-primary/5 transition-all text-sm"
                                            value={form.type}
                                            onChange={e => setForm({ ...form, type: e.target.value })}
                                        >
                                            <option value="CALL">Call</option>
                                            <option value="EMAIL">Email</option>
                                            <option value="WHATSAPP">WhatsApp</option>
                                            <option value="VISIT">Store Visit</option>
                                            <option value="OTHER">Other</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-2 block">Logged By</label>
                                        <select 
                                            required 
                                            className="w-full bg-slate-50 border border-slate-100 rounded-2xl p-4 font-bold text-slate-700 focus:outline-none focus:ring-4 focus:ring-primary/5 transition-all text-sm"
                                            value={form.staffId}
                                            onChange={e => setForm({ ...form, staffId: e.target.value })}
                                        >
                                            <option value="">Select Staff</option>
                                            {staff.map(s => (
                                                <option key={s.id} value={s.id}>{s.name || s.username}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>

                                <div>
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-2 block">Interaction Notes</label>
                                    <textarea 
                                        required 
                                        placeholder="Add details about the conversation..."
                                        className="w-full bg-slate-50 border border-slate-100 rounded-2xl p-4 font-bold text-slate-700 focus:outline-none focus:ring-4 focus:ring-primary/5 transition-all h-32"
                                        value={form.notes}
                                        onChange={e => setForm({ ...form, notes: e.target.value })}
                                    ></textarea>
                                </div>

                                <button 
                                    type="submit" 
                                    className="w-full py-5 bg-slate-900 text-white rounded-2xl font-black uppercase text-xs tracking-[0.3em] shadow-2xl shadow-slate-900/40 hover:bg-primary transition-all active:scale-95 mt-4"
                                    style={{ backgroundColor: theme.primaryColor }}
                                >
                                    Save Interaction Log
                                </button>
                            </form>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
}
