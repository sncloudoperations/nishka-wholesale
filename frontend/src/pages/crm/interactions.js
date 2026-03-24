import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { FiMessageSquare, FiPhone, FiMail, FiMapPin, FiCalendar, FiClock, FiTrash2, FiSearch, FiFilter, FiPlus } from 'react-icons/fi';
import { useTheme } from '@/context/ThemeContext';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'react-toastify';

export default function InteractionLogs() {
    const { theme } = useTheme();
    const [interactions, setInteractions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [typeFilter, setTypeFilter] = useState('ALL');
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
        fetchInteractions();
        fetchMetadata();
    }, []);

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
            const res = await api.get('/crm/interactions');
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

    const filtered = interactions.filter(ix => {
        const matchesSearch = (ix.customer?.name || '').toLowerCase().includes(searchTerm.toLowerCase()) || 
                             (ix.notes || '').toLowerCase().includes(searchTerm.toLowerCase());
        const matchesType = typeFilter === 'ALL' || ix.type === typeFilter;
        return matchesSearch && matchesType;
    });

    return (
        <div className="p-8 w-full max-w-[1920px] mx-auto min-h-screen bg-[#f8fafc]">
            <header className="mb-12 flex flex-col md:flex-row md:items-end justify-between gap-6">
                <div>
                    <div className="flex items-center gap-3 mb-2">
                        <div className="w-10 h-10 rounded-2xl bg-primary/10 flex items-center justify-center text-primary">
                            <FiMessageSquare className="text-xl" />
                        </div>
                        <span className="text-[10px] font-black text-primary uppercase tracking-[0.4em]">CRM Intelligence</span>
                    </div>
                    <h1 className="text-5xl font-black text-slate-900 tracking-tightest mb-4">
                        Interaction <span className="text-primary italic font-light" style={{ color: theme.primaryColor }}>Logs</span>
                    </h1>
                    <p className="text-slate-400 font-bold text-xs uppercase tracking-widest max-w-2xl">
                        A comprehensive audit trail of every customer touchpoint across all communication channels.
                    </p>
                </div>
                
                <div className="flex flex-wrap gap-4">
                    <button 
                        onClick={() => setShowModal(true)}
                        className="flex items-center gap-3 px-6 py-3 bg-primary text-white rounded-xl font-black uppercase text-[10px] tracking-widest hover:bg-primary/90 transition-all shadow-lg active:scale-95"
                        style={{ backgroundColor: theme.primaryColor }}
                    >
                        <FiPlus /> Log Interaction
                    </button>
                    <div className="relative">
                        <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input 
                            type="text"
                            placeholder="Search logs..."
                            className="pl-10 pr-4 py-3 bg-white border border-slate-100 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/20 font-bold text-sm text-slate-700"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                    <select 
                        className="px-4 py-3 bg-white border border-slate-100 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/20 font-bold text-sm text-slate-700"
                        value={typeFilter}
                        onChange={(e) => setTypeFilter(e.target.value)}
                    >
                        <option value="ALL">All Channels</option>
                        <option value="CALL">Calls</option>
                        <option value="EMAIL">Email</option>
                        <option value="WHATSAPP">WhatsApp</option>
                        <option value="VISIT">Store Visit</option>
                    </select>
                </div>
            </header>

            {loading ? (
                <div className="py-20 text-center font-black text-slate-300 uppercase tracking-widest animate-pulse">Syncing Communication Data...</div>
            ) : (
                <div className="grid grid-cols-1 gap-6">
                    <AnimatePresence>
                        {filtered.map((ix, idx) => (
                            <motion.div
                                key={ix.id}
                                initial={{ opacity: 0, x: -20 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: 20 }}
                                transition={{ delay: idx * 0.05 }}
                                className="bg-white rounded-[2rem] p-6 border border-slate-100 shadow-xl shadow-slate-200/40 flex flex-col md:flex-row items-center gap-6 group hover:border-primary/20 transition-all"
                            >
                                <div className="w-16 h-16 rounded-2xl bg-slate-50 flex items-center justify-center text-2xl shadow-inner group-hover:bg-primary/5 transition-colors">
                                    {getTypeIcon(ix.type)}
                                </div>
                                
                                <div className="flex-1">
                                    <div className="flex items-center gap-3 mb-1">
                                        <h3 className="font-black text-slate-900 text-lg tracking-tight">{ix.customer?.name || 'Walk-in Customer'}</h3>
                                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-2 py-0.5 bg-slate-50 rounded italic border border-slate-100">{ix.type}</span>
                                    </div>
                                    <p className="text-slate-600 font-bold text-sm leading-relaxed mb-3">{ix.notes || 'No detailed logs provided for this interaction.'}</p>
                                    <div className="flex flex-wrap items-center gap-6 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                        <div className="flex items-center gap-2 px-3 py-1 bg-slate-50 rounded-full border border-slate-100">
                                            <FiClock className="text-primary" /> {new Date(ix.createdAt).toLocaleString()}
                                        </div>
                                        <div className="flex items-center gap-2 px-3 py-1 bg-slate-50 rounded-full border border-slate-100">
                                            <FiCalendar /> Logged by: {ix.staff?.name || 'System Analyst'}
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center gap-3 opacity-0 group-hover:opacity-100 transition-opacity">
                                    <button 
                                        onClick={() => handleDelete(ix.id)}
                                        className="p-3 rounded-xl bg-rose-50 text-rose-500 hover:bg-rose-500 hover:text-white transition-all shadow-sm"
                                        title="Delete Log"
                                    >
                                        <FiTrash2 />
                                    </button>
                                </div>
                            </motion.div>
                        ))}
                    </AnimatePresence>
                    {!loading && filtered.length === 0 && (
                        <div className="py-32 text-center">
                            <FiMessageSquare className="mx-auto text-6xl text-slate-100 mb-6" />
                            <p className="font-black text-slate-300 uppercase tracking-[0.2em]">No interaction records found</p>
                        </div>
                    )}
                </div>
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
