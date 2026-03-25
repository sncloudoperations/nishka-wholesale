import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { 
    FiPlus, FiUser, FiCalendar, FiClock, FiCheckCircle, 
    FiXCircle, FiPlay, FiBriefcase, FiAlertCircle, 
    FiRotateCcw, FiCornerUpRight, FiSearch, FiMapPin,
    FiActivity, FiMaximize, FiMinimize
} from 'react-icons/fi';
import { useTheme } from '@/context/ThemeContext';
import SearchableSelect from '@/components/SearchableSelect';

export default function CRMVisits() {
    const [visits, setVisits] = useState([]);
    const [loading, setLoading] = useState(true);
    const [categories, setCategories] = useState([]);
    const [users, setUsers] = useState([]);
    const [counters, setCounters] = useState([]);
    const { theme } = useTheme();
    
    const [showModal, setShowModal] = useState(false);
    const [showLogsModal, setShowLogsModal] = useState(false);
    const [showLostModal, setShowLostModal] = useState(false);
    const [selectedVisitLogs, setSelectedVisitLogs] = useState([]);
    const [activeVisitId, setActiveVisitId] = useState(null);
    const [lostReason, setLostReason] = useState('');
    const [currentUser, setCurrentUser] = useState(null);
    const [viewMode, setViewMode] = useState('card'); // 'card' or 'grid'
    const [expandedVisitId, setExpandedVisitId] = useState(null);
    const [actionNotes, setActionNotes] = useState({}); // id-based notes
    const [isFullScreen, setIsFullScreen] = useState(false);

    const today = new Date().toISOString().split('T')[0];

    useEffect(() => {
        const savedView = localStorage.getItem('visitViewMode');
        if (savedView) setViewMode(savedView);
    }, []);

    useEffect(() => {
        localStorage.setItem('visitViewMode', viewMode);
    }, [viewMode]);

    useEffect(() => {
        const userData = localStorage.getItem('user');
        if (userData) setCurrentUser(JSON.parse(userData));
    }, []);
    const [filters, setFilters] = useState({
        fromDate: today,
        toDate: today,
        employeeId: '',
        status: '',
        counterId: '',
        customerSearch: '',
        visitType: ''
    });

    const [form, setForm] = useState({ 
        customerId: '', 
        visitorName: '', 
        visitorPhone: '', 
        purpose: '', 
        status: 'ASSIGNED', 
        notes: '', 
        assignedTo: '',
        categoryId: '',
        counterId: '',
        visitDate: new Date().toISOString().split('T')[0]
    });
    const [editingId, setEditingId] = useState(null);

    useEffect(() => {
        fetchVisits();
        fetchCategories();
        fetchUsers();
        fetchCounters();
    }, [filters]);

    const fetchVisits = async () => {
        try {
            const params = new URLSearchParams();
            Object.entries(filters).forEach(([key, val]) => {
                if (val) params.append(key, val);
            });
            const res = await api.get(`/crm/visits?${params.toString()}`);
            setVisits(res.data);
        } catch (err) { console.error(err); }
        finally { setLoading(false); }
    };

    const fetchCategories = async () => {
        try {
            const res = await api.get('/categories');
            setCategories(res.data);
        } catch (err) { console.error(err); }
    }

    const fetchUsers = async () => {
        try {
            const res = await api.get('/users');
            setUsers(res.data);
        } catch (err) { console.error(err); }
    }

    const fetchCounters = async () => {
        try {
            const res = await api.get('/counters');
            setCounters(res.data);
        } catch (err) { console.error(err); }
    }

    const fetchLogs = async (id) => {
        try {
            const res = await api.get(`/crm/visits/${id}/logs`);
            setSelectedVisitLogs(res.data);
            setShowLogsModal(true);
        } catch (err) {
            toast.error("Failed to fetch logs");
        }
    }

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            if (editingId) {
                await api.put(`/crm/visits/${editingId}`, form);
                toast.success("Visit updated");
            } else {
                await api.post('/crm/visits', form);
                toast.success("Visit logged and assigned");
            }
            setShowModal(false);
            resetForm();
            fetchVisits();
        } catch (err) {
            toast.error(err.response?.data?.error || "Failed to save visit");
        }
    };

    const resetForm = () => {
        setEditingId(null);
        setForm({ 
            customerId: '', 
            visitorName: '', 
            visitorPhone: '', 
            purpose: '', 
            status: 'ASSIGNED', 
            notes: '', 
            assignedTo: '',
            categoryId: '',
            counterId: '',
            visitDate: new Date().toISOString().split('T')[0]
        });
    }

    const handleEdit = (visit) => {
        setForm({
            customerId: visit.customerId || '',
            visitorName: visit.visitorName || visit.customer?.name || '',
            visitorPhone: visit.visitorPhone || visit.customer?.phone || '',
            purpose: visit.purpose || '',
            status: visit.status,
            notes: visit.notes || '',
            assignedTo: visit.assignedTo || '',
            categoryId: visit.categoryId || '',
            counterId: visit.counterId || '',
            visitDate: visit.visitDate ? new Date(visit.visitDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]
        });
        setEditingId(visit.id);
        setShowModal(true);
    };

    const updateStatus = async (id, newStatus, remarks = '') => {
        try {
            const finalRemarks = remarks || actionNotes[id] || '';
            await api.put(`/crm/visits/${id}`, { status: newStatus, remarks: finalRemarks });
            toast.success(`Visit ${newStatus.replace('_', ' ')}`);
            fetchVisits();
            setShowLostModal(false);
            setLostReason('');
            setExpandedVisitId(null);
            setActionNotes(prev => {
                const next = { ...prev };
                delete next[id];
                return next;
            });
        } catch (err) {
            toast.error("Failed to update status");
        }
    }

    const statusColors = {
        'PENDING': 'bg-amber-50 text-amber-700 border-amber-200',
        'ASSIGNED': 'bg-indigo-50 text-indigo-700 border-indigo-200',
        'ACCEPTED': 'bg-blue-50 text-blue-700 border-blue-200',
        'IN_PROGRESS': 'bg-blue-50 text-blue-700 border-blue-200',
        'CONVERTED': 'bg-emerald-50 text-emerald-700 border-emerald-200',
        'LOST': 'bg-rose-50 text-rose-700 border-rose-200',
        'COMPLETED': 'bg-emerald-50 text-emerald-700 border-emerald-200'
    };

    const StatusBadge = ({ status }) => (
        <span className={`px-2 py-0.5 rounded-full border text-[9px] font-black uppercase tracking-widest shadow-sm ${statusColors[status] || 'bg-slate-50 text-slate-700 border-slate-200'}`}>
            {status?.replace('_', ' ')}
        </span>
    );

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
            <div className="grid grid-cols-1 md:grid-cols-7 gap-4 items-end">
                {/* Date Range Grouped (2 Columns wide) */}
                <div className="md:col-span-2 space-y-1">
                    <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider ml-1">Date Range</label>
                    <div className="flex flex-nowrap gap-1">
                        <input
                            type="date"
                            className="input text-xs py-2 h-[38px] flex-1 min-w-0"
                            value={filters.fromDate}
                            onChange={e => setFilters({ ...filters, fromDate: e.target.value })}
                        />
                        <input
                            type="date"
                            className="input text-xs py-2 h-[38px] flex-1 min-w-0"
                            value={filters.toDate}
                            onChange={e => setFilters({ ...filters, toDate: e.target.value })}
                        />
                    </div>
                </div>

                {/* Staff */}
                <div className="md:col-span-1 space-y-1">
                    <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider ml-1">Staff</label>
                    <select
                        className="input text-xs py-2 h-[38px]"
                        value={filters.employeeId}
                        onChange={e => setFilters({ ...filters, employeeId: e.target.value })}
                    >
                        <option value="">All Staff</option>
                        {users.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
                    </select>
                </div>

                {/* Status */}
                <div className="md:col-span-1 space-y-1">
                    <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider ml-1">Status</label>
                    <select
                        className="input text-xs py-2 h-[38px]"
                        value={filters.status}
                        onChange={e => setFilters({ ...filters, status: e.target.value })}
                    >
                        <option value="">All Statuses</option>
                        {Object.keys(statusColors).map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
                    </select>
                </div>

                {/* Counter */}
                <div className="md:col-span-1 space-y-1">
                    <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider ml-1">Counter</label>
                    <select
                        className="input text-xs py-2 h-[38px]"
                        value={filters.counterId}
                        onChange={e => setFilters({ ...filters, counterId: e.target.value })}
                    >
                        <option value="">All Counters</option>
                        {counters.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                </div>

                {/* Search Customer */}
                <div className="md:col-span-1 space-y-1">
                    <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider ml-1">Search Customer</label>
                    <div className="relative">
                        <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                        <input
                            type="text"
                            placeholder="Name or Phone..."
                            className="input pl-9 text-xs py-2 h-[38px]"
                            value={filters.customerSearch}
                            onChange={e => setFilters({ ...filters, customerSearch: e.target.value })}
                        />
                    </div>
                </div>

                {/* Reset Button */}
                <div className="md:col-span-1 flex items-end">
                    <button
                        onClick={() => setFilters({ fromDate: today, toDate: today, employeeId: '', status: '', counterId: '', customerSearch: '', visitType: '' })}
                        className="btn w-full px-4 py-2 border border-slate-200 text-[11px] font-bold uppercase tracking-widest text-slate-500 bg-slate-50 hover:bg-slate-100 transition-all rounded-xl h-[38px]"
                    >
                        Reset Filters
                    </button>
                </div>
            </div>
        </div>
    );

    return (
        <div className={`p-6 w-full mx-auto max-w-full bg-slate-50 min-h-screen ${isFullScreen ? 'fixed inset-0 z-[1000] overflow-y-auto' : ''}`}>
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                <div>
                    <h1 className="text-2xl font-black text-slate-800 tracking-tight">Visit Pipeline</h1>
                    <p className="text-slate-500 text-sm font-medium">Manage walk-ins and conversions in real-time</p>
                </div>
                <div className="flex items-center gap-3">
                    <button 
                        onClick={() => setIsFullScreen(!isFullScreen)}
                        className="p-3 bg-white border border-slate-200 rounded-xl text-slate-500 hover:text-primary transition shadow-sm"
                        title={isFullScreen ? "Exit Full Screen" : "Enter Full Screen"}
                    >
                        {isFullScreen ? <FiMinimize size={20} /> : <FiMaximize size={20} />}
                    </button>
                    <ViewToggle />
                    <button
                        onClick={() => {
                            resetForm();
                            setShowModal(true);
                        }}
                        className="btn shadow-lg text-white font-bold"
                        style={{ backgroundColor: theme.primaryColor }}
                    >
                        <FiPlus size={18} /> New Visit
                    </button>
                </div>
            </div>

            <FilterSection />

            {viewMode === 'card' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {visits.map(visit => (
                        <div key={visit.id} id={`visit-card-${visit.id}`} className="bg-white rounded-[1.5rem] border border-slate-100 shadow-sm hover:shadow-md transition-all overflow-hidden flex flex-col group">
                            <div className="p-4 flex-1">
                                <div className="flex justify-between items-start mb-3">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-2xl bg-slate-900 flex items-center justify-center text-white text-sm font-black shadow-lg">
                                            {(visit.visitorName || visit.customer?.name)?.[0] || 'V'}
                                        </div>
                                        <div className="min-w-0">
                                            <h3 className="font-black text-slate-900 text-sm truncate tracking-tight">{visit.visitorName || visit.customer?.name}</h3>
                                            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">{visit.visitorPhone || visit.customer?.phone}</p>
                                        </div>
                                    </div>
                                    <StatusBadge status={visit.status} />
                                </div>

                                <div className="grid grid-cols-2 gap-2 mb-3">
                                    <div className="bg-slate-50/50 p-2 rounded-xl border border-slate-100 col-span-2">
                                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Assigned Staff</p>
                                        <div className="flex items-center gap-2">
                                            <div className="w-5 h-5 rounded-full bg-primary/10 flex items-center justify-center text-[9px] font-black text-primary uppercase">
                                                {visit.assignedUser?.name?.[0]}
                                            </div>
                                            <p className="text-xs font-black text-slate-700 truncate">{visit.assignedUser?.name || 'Unassigned'}</p>
                                        </div>
                                    </div>
                                    <div className="bg-slate-50/50 p-2 rounded-xl border border-slate-100">
                                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Category</p>
                                        <p className="text-[11px] font-bold text-slate-700 truncate">{visit.category?.name || 'N/A'}</p>
                                    </div>
                                    <div className="bg-slate-50/50 p-2 rounded-xl border border-slate-100">
                                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Counter</p>
                                        <p className="text-[11px] font-bold text-slate-700 truncate">{visit.counter?.name || 'Main'}</p>
                                    </div>
                                </div>

                                <div className="mb-3">
                                    <p className="text-xs text-slate-600 font-medium line-clamp-2 bg-slate-50 p-2 rounded-xl border border-slate-100">
                                        {visit.purpose}
                                    </p>
                                </div>

                                {/* Inline Notes Input (Shows when active) */}
                                {(visit.status === 'PENDING' || visit.status === 'IN_PROGRESS' || visit.status === 'ACCEPTED') && (currentUser?.role === 'admin' || visit.assignedTo === currentUser?.id) && (
                                    <div className="mb-4 animate-in fade-in slide-in-from-top-1 duration-300">
                                        <textarea 
                                            className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-[11px] focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all h-16 placeholder:text-slate-400 font-medium"
                                            placeholder="Add notes for this interaction..."
                                            value={actionNotes[visit.id] || ''}
                                            onFocus={() => {
                                                setExpandedVisitId(visit.id);
                                            }}
                                            onChange={(e) => setActionNotes({ ...actionNotes, [visit.id]: e.target.value })}
                                        ></textarea>
                                    </div>
                                )}

                                <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">
                                    <div className="flex items-center gap-1.5"><FiCalendar /> {new Date(visit.visitDate || visit.createdAt).toLocaleDateString()}</div>
                                    {visit.lastInteraction && <div className="flex items-center gap-1.5 text-blue-400 italic">Last {new Date(visit.lastInteraction).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>}
                                </div>
                            </div>

                            {/* Direct Actions Footer */}
                            <div className="px-4 py-3 bg-slate-50/50 border-t border-slate-100 flex items-center justify-between">
                                <div className="flex gap-0.5">
                                    <button onClick={() => fetchLogs(visit.id)} className="p-2 text-slate-400 hover:text-slate-600 rounded-xl transition" title="History"><FiRotateCcw size={14} /></button>
                                    {visit.customerId && (
                                        <button onClick={() => window.open(`/crm/customer-360/${visit.customerId}`, '_blank')} className="p-2 text-blue-500 rounded-xl transition" title="Customer 360"><FiActivity size={14} /></button>
                                    )}
                                    <button 
                                        onClick={() => handleEdit(visit)}
                                        disabled={['CONVERTED', 'COMPLETED', 'LOST'].includes(visit.status)}
                                        className={`p-2 rounded-xl transition ${['CONVERTED', 'COMPLETED', 'LOST'].includes(visit.status) ? 'text-slate-200 cursor-not-allowed' : 'text-slate-400 hover:text-primary'}`}
                                    >
                                        <FiCornerUpRight size={14} />
                                    </button>
                                </div>

                                <div className="flex gap-2">
                                    {(currentUser?.role === 'admin' || visit.assignedTo === currentUser?.id) && (
                                        <>
                                            {visit.status === 'PENDING' && (
                                                <button 
                                                    onClick={() => updateStatus(visit.id, 'IN_PROGRESS')} 
                                                    className="btn btn-sm px-4 py-2 bg-slate-900 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg active:scale-95 transition-all flex items-center gap-2"
                                                >
                                                    <FiPlay /> Accept
                                                </button>
                                            )}
                                            {(visit.status === 'IN_PROGRESS' || visit.status === 'ACCEPTED') && (
                                                <div className="flex gap-1.5">
                                                    <button 
                                                        onClick={() => updateStatus(visit.id, 'CONVERTED')} 
                                                        className="px-3 py-2 bg-emerald-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg active:scale-95 transition-all flex items-center gap-1.5"
                                                    >
                                                        <FiCheckCircle /> Won
                                                    </button>
                                                    <button 
                                                        onClick={() => {
                                                            setActiveVisitId(visit.id);
                                                            setShowLostModal(true);
                                                        }} 
                                                        className="px-3 py-2 bg-rose-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg active:scale-95 transition-all flex items-center gap-1.5"
                                                    >
                                                        <FiXCircle /> Lost
                                                    </button>
                                                </div>
                                            )}
                                        </>
                                    )}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            ) : (
                <div className="bg-white rounded-[2rem] border border-slate-100 shadow-xl overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50 border-b border-slate-100">
                                    <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Customer</th>
                                    <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Phone</th>
                                    <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Staff</th>
                                    <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Category</th>
                                    <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Date</th>
                                    <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Status</th>
                                    <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50">
                                {visits.map(visit => (
                                    <tr key={visit.id} className="hover:bg-slate-50/50 transition-colors group">
                                        <td className="px-6 py-4">
                                            <div className="font-bold text-slate-800">{visit.visitorName || visit.customer?.name}</div>
                                            <div className="text-[10px] text-slate-400">{visit.counter?.name}</div>
                                        </td>
                                        <td className="px-6 py-4 text-sm font-bold text-slate-600">{visit.visitorPhone || visit.customer?.phone}</td>
                                        <td className="px-6 py-4 text-sm font-bold text-slate-600">{visit.assignedUser?.name || 'Unassigned'}</td>
                                        <td className="px-6 py-4">
                                            <span className="text-[10px] font-black bg-slate-100 px-2 py-1 rounded text-slate-500 uppercase">{visit.category?.name || 'N/A'}</span>
                                        </td>
                                        <td className="px-6 py-4 text-sm font-bold text-slate-600">{new Date(visit.visitDate || visit.createdAt).toLocaleDateString()}</td>
                                        <td className="px-6 py-4"><StatusBadge status={visit.status} /></td>
                                        <td className="px-6 py-4 text-right">
                                            <div className="flex justify-end gap-1">
                                                {(currentUser?.role === 'admin' || visit.assignedTo === currentUser?.id) && !['CONVERTED', 'COMPLETED', 'LOST'].includes(visit.status) && (
                                                    <div className="flex gap-1">
                                                        {visit.status === 'PENDING' && (
                                                            <button 
                                                                onClick={() => updateStatus(visit.id, 'IN_PROGRESS')} 
                                                                className="p-2 text-slate-800 hover:bg-slate-100 rounded-xl"
                                                                title="Accept Visit"
                                                            >
                                                                <FiPlay size={14} />
                                                            </button>
                                                        )}
                                                        {(visit.status === 'IN_PROGRESS' || visit.status === 'ACCEPTED') && (
                                                            <>
                                                                <button 
                                                                    onClick={() => updateStatus(visit.id, 'CONVERTED')} 
                                                                    className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-xl"
                                                                    title="Mark Won"
                                                                >
                                                                    <FiCheckCircle size={14} />
                                                                </button>
                                                                <button 
                                                                    onClick={() => {
                                                                        setActiveVisitId(visit.id);
                                                                        setShowLostModal(true);
                                                                    }} 
                                                                    className="p-2 text-rose-600 hover:bg-rose-50 rounded-xl"
                                                                    title="Mark Lost"
                                                                >
                                                                    <FiXCircle size={14} />
                                                                </button>
                                                            </>
                                                        )}
                                                    </div>
                                                )}
                                                <button onClick={() => fetchLogs(visit.id)} className="p-2 text-slate-400 hover:text-slate-600 rounded-xl" title="History"><FiRotateCcw size={14} /></button>
                                                {visit.customerId && (
                                                    <button onClick={() => window.open(`/crm/customer-360/${visit.customerId}`, '_blank')} className="p-2 text-blue-400 hover:text-blue-600 rounded-xl" title="View 360"><FiActivity size={14} /></button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {visits.length === 0 && !loading && (
                <div className="py-32 bg-slate-50 rounded-[3rem] border-4 border-dashed border-slate-200 text-center flex flex-col items-center">
                    <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center text-slate-300 mb-4">
                        <FiUser size={40} />
                    </div>
                    <h3 className="text-xl font-black text-slate-400 italic">No Sales Prospects Yet</h3>
                    <p className="text-slate-400 text-sm font-bold mt-2">Start by logging your first customer visit.</p>
                </div>
            )}

            {/* Entry/Edit Modal */}
            {showModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl overflow-hidden border border-slate-100">
                        <div className="px-6 py-4 border-b border-slate-100 bg-slate-50 flex justify-between items-center">
                            <div>
                                <h2 className="text-xl font-bold text-slate-800 uppercase">
                                    {editingId ? 'Reassign Visit' : 'New Visit Log'}
                                </h2>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-0.5">
                                    {editingId ? 'Change assigned staff' : 'Master Data Control'}
                                </p>
                            </div>
                            <button onClick={() => setShowModal(false)} className="w-8 h-8 rounded-lg bg-white border border-slate-200 shadow-sm flex items-center justify-center text-slate-400 hover:text-rose-600 transition-all">×</button>
                        </div>
                        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto max-h-[80vh] custom-scrollbar">
                            {/* IF REASSIGNING: Show simple view */}
                            {editingId ? (
                                <div className="space-y-4 animate-in fade-in duration-300">
                                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 block">Selected Visit</label>
                                        <h4 className="font-bold text-slate-800">{form.visitorName || 'Linked Customer'}</h4>
                                        <p className="text-xs text-slate-500">{form.visitorPhone}</p>
                                    </div>

                                    <div className="space-y-1">
                                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">Reassign to Sales Staff</label>
                                        <SearchableSelect
                                            apiEndpoint="/hrms/employees/search"
                                            searchParam="q"
                                            placeholder="Search Staff by Name or Code"
                                            value={form.assignedTo}
                                            onChange={(val) => setForm({ ...form, assignedTo: val })}
                                            labelField="label"
                                            className="w-full"
                                            valueField="id"
                                        />
                                    </div>
                                </div>
                            ) : (
                                <>
                                    {/* ROW 1: Existing Customer & Visit Date */}
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div className="md:col-span-1">
                                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">Link Existing Customer</label>
                                            <SearchableSelect
                                                apiEndpoint="/crm/customers/search"
                                                searchParam="q"
                                                placeholder="Search by Name or Phone"
                                                value={form.customerId}
                                                onChange={(val, opt) => {
                                                    setForm({ 
                                                        ...form, 
                                                        customerId: val,
                                                        visitorName: val ? '' : (opt ? opt.name : form.visitorName),
                                                        visitorPhone: val ? '' : (opt ? opt.phone : form.visitorPhone)
                                                    });
                                                }}
                                                labelField="label"
                                                className="w-full"
                                                valueField="id"
                                            />
                                        </div>
                                        <div className="md:col-span-1">
                                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">Visit Date</label>
                                            <input
                                                type="date"
                                                required
                                                className="input"
                                                value={form.visitDate}
                                                onChange={e => setForm({ ...form, visitDate: e.target.value })}
                                            />
                                        </div>
                                    </div>

                                    {/* ROW 2: New Visitor Name & Phone */}
                                    {!form.customerId && (
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-in fade-in duration-300">
                                            <div className="md:col-span-1">
                                                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">New Visitor Name</label>
                                                <input 
                                                    required 
                                                    className="input" 
                                                    value={form.visitorName} 
                                                    onChange={e => setForm({ ...form, visitorName: e.target.value })} 
                                                    placeholder="Enter Full Name" 
                                                />
                                            </div>
                                            <div className="md:col-span-1">
                                                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">New Visitor Phone</label>
                                                <input 
                                                    required 
                                                    className="input" 
                                                    value={form.visitorPhone} 
                                                    onChange={e => setForm({ ...form, visitorPhone: e.target.value })} 
                                                    placeholder="Contact Number" 
                                                />
                                            </div>
                                        </div>
                                    )}

                                    {/* ROW 3: Counter & Category */}
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div className="md:col-span-1">
                                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">Counter</label>
                                            <select
                                                required
                                                className="input"
                                                value={form.counterId}
                                                onChange={e => setForm({ ...form, counterId: e.target.value })}
                                            >
                                                <option value="">Select Counter</option>
                                                {counters.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                                            </select>
                                        </div>
                                        <div className="md:col-span-1">
                                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">Requirement Category</label>
                                            <select 
                                                required
                                                className="input" 
                                                value={form.categoryId} 
                                                onChange={e => setForm({ ...form, categoryId: e.target.value })}
                                            >
                                                <option value="">Select Category</option>
                                                {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                                            </select>
                                        </div>
                                    </div>

                                    {/* ROW 4: Staff & Purpose */}
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div className="md:col-span-1">
                                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">Assign to Sales Staff</label>
                                            <SearchableSelect
                                                apiEndpoint="/hrms/employees/search"
                                                searchParam="q"
                                                placeholder="Search Staff by Name or Code"
                                                value={form.assignedTo}
                                                onChange={(val) => setForm({ ...form, assignedTo: val })}
                                                labelField="label"
                                                className="w-full"
                                                valueField="id"
                                            />
                                        </div>
                                        <div className="md:col-span-1">
                                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">Purpose / Details</label>
                                            <input 
                                                required 
                                                className="input" 
                                                value={form.purpose} 
                                                onChange={e => setForm({ ...form, purpose: e.target.value })} 
                                                placeholder="e.g. Bangles Purchase" 
                                            />
                                        </div>
                                    </div>

                                    {/* ROW 5: Notes */}
                                    <div>
                                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">Internal Notes</label>
                                        <textarea 
                                            className="input h-24" 
                                            value={form.notes} 
                                            onChange={e => setForm({ ...form, notes: e.target.value })} 
                                            placeholder="Customer preferences..."
                                        ></textarea>
                                    </div>
                                </>
                            )}

                            <button 
                                type="submit" 
                                disabled={!form.assignedTo || (!editingId && (!form.customerId && (!form.visitorName || !form.visitorPhone))) || (!editingId && !form.purpose)}
                                className="w-full btn shadow-lg text-white font-bold py-3 mt-4" 
                                style={{ backgroundColor: theme.primaryColor }}
                            >
                                <FiCheckCircle size={18} className="mr-2" /> 
                                {editingId ? 'Confirm Reassignment' : 'Save & Assign Visit'}
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Logs Modal */}
            {showLogsModal && (
                <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
                    <div className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-lg overflow-hidden border border-slate-100">
                        <div className="p-8 bg-slate-50 flex justify-between items-center border-b border-slate-100">
                            <h3 className="text-xl font-black italic uppercase text-slate-800 tracking-tight">Visit Life-Cycle History</h3>
                            <button onClick={() => setShowLogsModal(false)} className="text-slate-400 hover:text-slate-600 transition">×</button>
                        </div>
                        <div className="p-8 space-y-6 max-h-[60vh] overflow-y-auto custom-scrollbar">
                            {selectedVisitLogs.map((log, idx) => (
                                <div key={log.id} className="relative pl-8 flex flex-col gap-1">
                                    {idx !== selectedVisitLogs.length - 1 && (
                                        <div className="absolute left-[11px] top-6 bottom-0 w-[2px] bg-slate-100" />
                                    )}
                                    <div className="absolute left-0 top-1 w-6 h-6 rounded-full bg-white border-4 border-slate-100 flex items-center justify-center z-10 shadow-sm" 
                                         style={{ borderColor: log.actionType === 'CREATED' ? '#3b82f6' : log.toStatus === 'CONVERTED' ? '#10b981' : log.toStatus === 'LOST' ? '#f43f5e' : '#f1f5f9' }}>
                                        <div className="w-1.5 h-1.5 rounded-full" 
                                             style={{ backgroundColor: log.actionType === 'CREATED' ? '#3b82f6' : log.toStatus === 'CONVERTED' ? '#10b981' : log.toStatus === 'LOST' ? '#f43f5e' : '#94a3b8' }} />
                                    </div>
                                    <div className="bg-slate-50/50 p-4 rounded-2xl border border-slate-100 translate-x-1 group hover:border-slate-200 transition-all shadow-sm">
                                        <div className="flex justify-between items-start mb-2">
                                            <div className="min-w-0 flex-1">
                                                <p className="text-[10px] font-black text-slate-400 tracking-widest uppercase mb-0.5">{log.actionType?.replace('_', ' ') || 'ACTION'}</p>
                                                <p className="text-sm font-bold text-slate-800 leading-snug">{log.action}</p>
                                            </div>
                                            <div className="text-[9px] font-black text-slate-400 text-right whitespace-nowrap ml-4">
                                                {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                <span className="block opacity-60 font-medium">{new Date(log.timestamp).toLocaleDateString()}</span>
                                            </div>
                                        </div>
                                        
                                        <div className="flex flex-wrap gap-3 mt-2 pt-2 border-t border-slate-100">
                                            {log.fromStatus && (
                                                <div className="flex items-center gap-1 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200">
                                                    <span className="text-[8px] font-black text-slate-400 uppercase">From</span>
                                                    <span className="text-[10px] font-black text-slate-600">{log.fromStatus}</span>
                                                </div>
                                            )}
                                            {log.toStatus && (
                                                <div className="flex items-center gap-1 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-100">
                                                    <span className="text-[8px] font-black text-blue-400 uppercase">To</span>
                                                    <span className="text-[10px] font-black text-blue-700">{log.toStatus}</span>
                                                </div>
                                            )}
                                            {log.notes && (
                                                <div className="w-full mt-1">
                                                    <p className="text-[11px] text-slate-500 italic bg-white/50 p-2 rounded-xl border border-slate-100/50">
                                                        "{log.notes}"
                                                    </p>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* Lost Reason Modal */}
            {showLostModal && (
                <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
                    <div className="bg-white rounded-[2rem] shadow-2xl w-full max-w-md p-8 border border-rose-100">
                        <div className="flex items-center gap-3 mb-6">
                            <div className="w-12 h-12 bg-rose-100 rounded-2xl flex items-center justify-center text-rose-600 shadow-inner">
                                <FiAlertCircle size={24} />
                            </div>
                            <div>
                                <h3 className="text-xl font-black text-slate-800 italic uppercase">Mark as Lost Case</h3>
                                <p className="text-xs font-bold text-rose-400 tracking-wide">Please provide a reason for closure</p>
                            </div>
                        </div>
                        <textarea 
                            className="w-full px-5 py-4 bg-rose-50/30 border border-rose-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-rose-500/10 transition-all font-bold text-slate-700 h-32 mb-6 shadow-inner" 
                            placeholder="Why was the visit not converted? (e.g. Price mismatch, Out of stock...)"
                            value={lostReason}
                            onChange={(e) => setLostReason(e.target.value)}
                        ></textarea>
                        <div className="flex gap-4">
                            <button 
                                onClick={() => setShowLostModal(false)}
                                className="flex-1 px-4 py-4 rounded-[1.5rem] bg-slate-100 text-slate-500 font-black text-[10px] uppercase tracking-widest hover:bg-slate-200 transition"
                            >
                                Back
                            </button>
                            <button 
                                disabled={!lostReason.trim()}
                                onClick={() => updateStatus(activeVisitId, 'LOST', lostReason)}
                                className="flex-1 px-4 py-4 rounded-[1.5rem] bg-rose-600 text-white font-black text-[10px] uppercase tracking-widest hover:bg-rose-700 transition disabled:opacity-50 disabled:cursor-not-allowed shadow-xl shadow-rose-200"
                            >
                                Confirm Loss
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
