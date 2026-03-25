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
            case 'CALL': return <FiPhone style={{ color: 'var(--info)' }} />;
            case 'EMAIL': return <FiMail style={{ color: 'var(--warning)' }} />;
            case 'VISIT': return <FiMapPin style={{ color: 'var(--danger)' }} />;
            case 'WHATSAPP': return <FiMessageSquare style={{ color: 'var(--success)' }} />;
            default: return <FiClock style={{ color: 'var(--text-secondary)' }} />;
        }
    };

    const ViewToggle = () => (
        <div className="flex p-1 rounded-xl items-center" style={{ backgroundColor: 'var(--background)' }}>
            <button 
                onClick={() => setViewMode('card')}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${viewMode === 'card' ? 'shadow-sm' : ''}`}
                style={viewMode === 'card' 
                    ? { backgroundColor: 'var(--surface)', color: 'var(--primary)' } 
                    : { color: 'var(--text-secondary)' }
                }
            >
                Card
            </button>
            <button 
                onClick={() => setViewMode('grid')}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${viewMode === 'grid' ? 'shadow-sm' : ''}`}
                style={viewMode === 'grid' 
                    ? { backgroundColor: 'var(--surface)', color: 'var(--primary)' } 
                    : { color: 'var(--text-secondary)' }
                }
            >
                Grid
            </button>
        </div>
    );

    const FilterSection = () => (
        <div className="p-4 rounded-xl border shadow-sm mb-6" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
            <div className="grid grid-cols-1 md:grid-cols-6 gap-4 items-end">
                <div className="col-span-1 md:col-span-2 relative">
                    <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-secondary)' }} />
                    <input 
                        type="text" 
                        placeholder="Search notes or customer..." 
                        className="w-full border rounded-xl pl-9 p-2.5 text-xs font-bold focus:outline-none focus:ring-2" 
                        style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)', '--tw-ring-color': 'var(--primary-light)' }}
                        value={filters.searchTerm} 
                        onChange={e => setFilters({ ...filters, searchTerm: e.target.value })} 
                    />
                </div>
                <div>
                    <label className="text-[10px] font-black uppercase tracking-widest mb-2 block" style={{ color: 'var(--text-secondary)' }}>Staff</label>
                    <select className="w-full border rounded-xl p-2.5 text-xs font-bold" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)' }} value={filters.staffId} onChange={e => setFilters({ ...filters, staffId: e.target.value })}>
                        <option value="">All Staff</option>
                        {staff.map(s => <option key={s.id} value={s.id}>{s.name || s.username}</option>)}
                    </select>
                </div>
                <div>
                    <label className="text-[10px] font-black uppercase tracking-widest mb-2 block" style={{ color: 'var(--text-secondary)' }}>Channel</label>
                    <select className="w-full border rounded-xl p-2.5 text-xs font-bold" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)' }} value={filters.type} onChange={e => setFilters({ ...filters, type: e.target.value })}>
                        <option value="ALL">All Channels</option>
                        <option value="CALL">Call</option>
                        <option value="EMAIL">Email</option>
                        <option value="WHATSAPP">WhatsApp</option>
                        <option value="VISIT">Store Visit</option>
                    </select>
                </div>
                <div>
                    <label className="text-[10px] font-black uppercase tracking-widest mb-2 block" style={{ color: 'var(--text-secondary)' }}>Date</label>
                    <input type="date" className="w-full border rounded-xl p-2.5 text-xs font-bold" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)' }} value={filters.fromDate} onChange={e => setFilters({ ...filters, fromDate: e.target.value, toDate: e.target.value })} />
                </div>
                <button 
                    onClick={() => setFilters({ fromDate: today, toDate: today, staffId: '', type: 'ALL', searchTerm: '' })} 
                    className="px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all border"
                    style={{ backgroundColor: 'var(--background)', color: 'var(--text-secondary)', borderColor: 'var(--border)' }}
                >
                    Reset
                </button>
            </div>
        </div>
    );

    return (
        <div className={`p-6 w-full mx-auto max-w-full min-h-screen ${isFullScreen ? 'fixed inset-0 z-[1000] overflow-y-auto' : ''}`} style={{ backgroundColor: 'var(--background)' }}>
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                <div>
                    <h1 className="text-2xl font-black tracking-tightest" style={{ color: 'var(--text-primary)' }}>Interaction <span className="italic font-light" style={{ color: 'var(--primary)' }}>Audit</span></h1>
                    <p className="text-sm font-medium uppercase tracking-widest text-[10px]" style={{ color: 'var(--text-secondary)' }}>Communication touchpoint tracking system</p>
                </div>
                <div className="flex items-center gap-3">
                    <button 
                        onClick={() => setIsFullScreen(!isFullScreen)}
                        className="p-3 border rounded-xl transition shadow-sm"
                        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
                        onMouseEnter={e => e.currentTarget.style.color = 'var(--primary)'}
                        onMouseLeave={e => e.currentTarget.style.color = 'var(--text-secondary)'}
                    >
                        {isFullScreen ? <FiMinimize size={20} /> : <FiMaximize size={20} />}
                    </button>
                    <ViewToggle />
                    <button
                        onClick={() => setShowModal(true)}
                        className="px-5 py-2.5 text-white font-bold rounded-xl shadow-lg transition-all active:scale-95 border-none"
                        style={{ backgroundColor: 'var(--primary)', boxShadow: `0 10px 15px -3px var(--primary-light)` }}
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
                                    className="rounded-[1.5rem] border shadow-sm transition-all overflow-hidden flex flex-col group"
                                    style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                                    onMouseEnter={e => e.currentTarget.style.boxShadow = 'var(--shadow-lg)'}
                                    onMouseLeave={e => e.currentTarget.style.boxShadow = 'var(--shadow-sm)'}
                                >
                                    <div className="p-4 flex-1">
                                        <div className="flex justify-between items-start mb-4">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 rounded-2xl flex items-center justify-center shadow-inner transition-colors" style={{ backgroundColor: 'var(--background)' }}>
                                                    {getTypeIcon(ix.type)}
                                                </div>
                                                <div className="min-w-0">
                                                    <h3 className="font-black text-sm truncate tracking-tight" style={{ color: 'var(--text-primary)' }}>{ix.customer?.name || 'Walk-in'}</h3>
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded border" style={{ color: 'var(--text-secondary)', backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>{ix.type}</span>
                                                    </div>
                                                </div>
                                            </div>
                                            <button 
                                                onClick={() => handleDelete(ix.id)}
                                                className="p-2 transition-all opacity-0 group-hover:opacity-100 rounded-xl"
                                                style={{ color: 'var(--danger-light)' }}
                                                onMouseEnter={e => {
                                                    e.currentTarget.style.color = 'var(--danger)';
                                                    e.currentTarget.style.backgroundColor = 'var(--danger-light)';
                                                }}
                                                onMouseLeave={e => {
                                                    e.currentTarget.style.color = 'var(--danger-light)';
                                                    e.currentTarget.style.backgroundColor = 'transparent';
                                                }}
                                            >
                                                <FiTrash2 size={14} />
                                            </button>
                                        </div>

                                        <p className="text-xs font-medium leading-relaxed mb-4 line-clamp-3" style={{ color: 'var(--text-secondary)' }}>
                                            {ix.notes || 'No notes recorded.'}
                                        </p>

                                        <div className="grid grid-cols-2 gap-2 pt-4 border-t text-[9px] font-black uppercase tracking-widest" style={{ borderColor: 'var(--border)' }}>
                                            <div>
                                                <p className="mb-1" style={{ color: 'var(--text-secondary)', opacity: 0.6 }}>Staff</p>
                                                <p className="truncate" style={{ color: 'var(--text-primary)' }}>{ix.staff?.name || 'System'}</p>
                                            </div>
                                            <div>
                                                <p className="mb-1" style={{ color: 'var(--text-secondary)', opacity: 0.6 }}>Timestamp</p>
                                                <p style={{ color: 'var(--text-primary)' }}>{new Date(ix.createdAt).toLocaleDateString()}</p>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="px-4 py-3 border-t flex items-center justify-end" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                                        {ix.customerId && (
                                            <button 
                                                onClick={() => window.open(`/crm/customer-360/${ix.customerId}`, '_blank')}
                                                className="p-2 transition rounded-xl"
                                                style={{ color: 'var(--info)' }}
                                                onMouseEnter={e => e.currentTarget.style.backgroundColor = 'var(--info-light)'}
                                                onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}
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
                        <div className="rounded-[2rem] border shadow-xl overflow-hidden" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="border-b" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                                            <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>Customer</th>
                                            <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>Channel</th>
                                            <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>Staff</th>
                                            <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>Notes</th>
                                            <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>Date</th>
                                            <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-right" style={{ color: 'var(--text-secondary)' }}>Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y" style={{ divideColor: 'var(--border)' }}>
                                        {interactions.map(ix => (
                                            <tr key={ix.id} className="transition-colors group hover:opacity-80" style={{ backgroundColor: 'transparent' }}>
                                                <td className="px-6 py-4 font-bold text-sm whitespace-nowrap" style={{ color: 'var(--text-primary)' }}>{ix.customer?.name || 'N/A'}</td>
                                                <td className="px-6 py-4 whitespace-nowrap"><span className="text-[10px] font-black px-2 py-0.5 rounded-full border" style={{ backgroundColor: 'var(--background)', color: 'var(--text-primary)', borderColor: 'var(--border)' }}>{ix.type}</span></td>
                                                <td className="px-6 py-4 text-sm font-bold whitespace-nowrap" style={{ color: 'var(--text-secondary)' }}>{ix.staff?.name || 'System'}</td>
                                                <td className="px-6 py-4 text-xs font-medium max-w-[300px] truncate" style={{ color: 'var(--text-secondary)' }}>{ix.notes}</td>
                                                <td className="px-6 py-4 text-xs font-bold whitespace-nowrap" style={{ color: 'var(--text-secondary)' }}>{new Date(ix.createdAt).toLocaleString()}</td>
                                                <td className="px-6 py-4 text-right">
                                                    <div className="flex justify-end gap-2">
                                                        {ix.customerId && (
                                                            <button 
                                                                onClick={() => window.open(`/crm/customer-360/${ix.customerId}`, '_blank')}
                                                                className="p-2 transition rounded-xl"
                                                                style={{ color: 'var(--info)' }}
                                                                onMouseEnter={e => e.currentTarget.style.backgroundColor = 'var(--info-light)'}
                                                                onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}
                                                            >
                                                                <FiActivity size={16} />
                                                            </button>
                                                        )}
                                                        <button 
                                                            onClick={() => handleDelete(ix.id)}
                                                            className="p-2 transition rounded-xl"
                                                            style={{ color: 'var(--danger-light)' }}
                                                            onMouseEnter={e => {
                                                                e.currentTarget.style.color = 'var(--danger)';
                                                                e.currentTarget.style.backgroundColor = 'var(--danger-light)';
                                                            }}
                                                            onMouseLeave={e => {
                                                                e.currentTarget.style.color = 'var(--danger-light)';
                                                                e.currentTarget.style.backgroundColor = 'transparent';
                                                            }}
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
                            className="rounded-[2.5rem] shadow-2xl w-full max-w-lg overflow-hidden border"
                            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                        >
                            <div className="p-8 border-b flex justify-between items-center" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                                <div>
                                    <h2 className="text-2xl font-black tracking-tight" style={{ color: 'var(--text-primary)' }}>Log Interaction</h2>
                                    <p className="text-[10px] font-black uppercase tracking-widest mt-1" style={{ color: 'var(--text-secondary)' }}>Record a new communication touchpoint</p>
                                </div>
                                <button onClick={() => setShowModal(false)} className="w-10 h-10 rounded-xl flex items-center justify-center transition-all shadow-sm border" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
                                    X
                                </button>
                            </div>
                            
                            <form onSubmit={handleSubmit} className="p-8 space-y-6">
                                <div>
                                    <label className="text-[10px] font-black uppercase tracking-[0.2em] mb-2 block" style={{ color: 'var(--text-secondary)' }}>Customer</label>
                                    <select 
                                        required 
                                        className="w-full border rounded-2xl p-4 font-bold focus:outline-none focus:ring-4 transition-all appearance-none"
                                        style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)', '--tw-ring-color': 'var(--primary-light)' }}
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
                                        <label className="text-[10px] font-black uppercase tracking-[0.2em] mb-2 block" style={{ color: 'var(--text-secondary)' }}>Channel</label>
                                        <select 
                                            required 
                                            className="w-full border rounded-2xl p-4 font-bold focus:outline-none focus:ring-4 transition-all text-sm"
                                            style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)', '--tw-ring-color': 'var(--primary-light)' }}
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
                                        <label className="text-[10px] font-black uppercase tracking-[0.2em] mb-2 block" style={{ color: 'var(--text-secondary)' }}>Logged By</label>
                                        <select 
                                            required 
                                            className="w-full border rounded-2xl p-4 font-bold focus:outline-none focus:ring-4 transition-all text-sm"
                                            style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)', '--tw-ring-color': 'var(--primary-light)' }}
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
                                    <label className="text-[10px] font-black uppercase tracking-[0.2em] mb-2 block" style={{ color: 'var(--text-secondary)' }}>Interaction Notes</label>
                                    <textarea 
                                        required 
                                        placeholder="Add details about the conversation..."
                                        className="w-full border rounded-2xl p-4 font-bold focus:outline-none focus:ring-4 transition-all h-32"
                                        style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)', '--tw-ring-color': 'var(--primary-light)' }}
                                        value={form.notes}
                                        onChange={e => setForm({ ...form, notes: e.target.value })}
                                    ></textarea>
                                </div>

                                <button 
                                    type="submit" 
                                    className="w-full py-5 text-white rounded-2xl font-black uppercase text-xs tracking-[0.3em] shadow-2xl transition-all active:scale-95 mt-4 border-none"
                                    style={{ backgroundColor: 'var(--primary)', boxShadow: `0 10px 15px -3px var(--primary-light)` }}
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
