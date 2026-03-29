import { useState, useEffect } from 'react';
import api, { getServerUrl } from '@/lib/api';
import { toast } from 'react-toastify';
import { 
    FiPlus, FiUser, FiCalendar, FiClock, FiCheckCircle, 
    FiXCircle, FiPlay, FiBriefcase, FiAlertCircle, 
    FiRotateCcw, FiCornerUpRight, FiSearch, FiMapPin,
    FiActivity, FiMaximize, FiMinimize, FiEdit2
} from 'react-icons/fi';
import { useTheme } from '@/context/ThemeContext';
import SearchableSelect from '@/components/SearchableSelect';

export default function CRMVisits() {
    const [visits, setVisits] = useState([]);
    const [loading, setLoading] = useState(true);
    const [categories, setCategories] = useState([]);
    const [users, setUsers] = useState([]);
    const [groupedStaff, setGroupedStaff] = useState({});
    const [counters, setCounters] = useState([]);
    const { theme } = useTheme();
    
    const [showModal, setShowModal] = useState(false);
    const [showReassignModal, setShowReassignModal] = useState(false);
    const [reassignForm, setReassignForm] = useState({ assignedTo: '', reassignNote: '' });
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
        visitDate: new Date().toISOString().split('T')[0],
        location: ''
    });
    const [editingId, setEditingId] = useState(null);
    const [phoneValidation, setPhoneValidation] = useState({ available: true, message: '', type: null, data: null });
    const [phoneChecking, setPhoneChecking] = useState(false);

    useEffect(() => {
        fetchVisits();
        fetchCategories();
        fetchUsers();
        fetchCounters();
        fetchGroupedStaff();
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
    
    const fetchGroupedStaff = async () => {
        try {
            const res = await api.get('/crm/visits/grouped-staff');
            setGroupedStaff(res.data);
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
    const checkPhoneAvailability = async (phone) => {
        if (!phone || phone.length < 5) {
            setPhoneValidation({ available: true, message: '', type: null, data: null });
            return;
        }
        setPhoneChecking(true);
        try {
            const res = await api.get(`/crm/leads/validate-phone?phone=${encodeURIComponent(phone)}`);
            setPhoneValidation({
                available: res.data.available,
                message: res.data.message || '',
                type: res.data.type || null,
                data: res.data.data || null
            });
            
            // AUTOFILL: If a match is found (either Lead or Customer)
            if (res.data.data) {
                setForm(prev => ({
                    ...prev,
                    visitorName: res.data.data.name || prev.visitorName,
                    customerId: res.data.type === 'CUSTOMER' ? res.data.data.id : prev.customerId
                }));
            }
        } catch (err) {
            console.error('Phone validation error', err);
        } finally {
            setPhoneChecking(false);
        }
    };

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
        setPhoneValidation({ available: true, message: '', type: null, data: null });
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
            visitDate: new Date().toISOString().split('T')[0],
            location: ''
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
            visitDate: visit.visitDate ? new Date(visit.visitDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
            location: visit.location || ''
        });
        setEditingId(visit.id);
        setShowModal(true);
    };

    const handleReassign = async (e) => {
        e.preventDefault();
        if (!reassignForm.reassignNote) {
            toast.error("Reassignment note is required");
            return;
        }
        try {
            await api.put(`/crm/visits/${activeVisitId}`, { 
                assignedTo: reassignForm.assignedTo, 
                reassignNote: reassignForm.reassignNote 
            });
            toast.success("Visit reassigned");
            setShowReassignModal(false);
            setReassignForm({ assignedTo: '', reassignNote: '' });
            fetchVisits();
        } catch (err) {
            toast.error(err.response?.data?.error || "Failed to reassign visit");
        }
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
        'PENDING': { bg: 'var(--warning-light)', text: 'var(--warning)', border: 'var(--warning-border)' },
        'ATTENDING': { bg: 'var(--info-light)', text: 'var(--info)', border: 'var(--info-border)' },
        'ASSIGNED': { bg: 'var(--info-light)', text: 'var(--info)', border: 'var(--info-border)' },
        'ACCEPTED': { bg: 'var(--primary-light)', text: 'var(--primary)', border: 'var(--primary-border)' },
        'IN_PROGRESS': { bg: 'var(--primary-light)', text: 'var(--primary)', border: 'var(--primary-border)' },
        'CONVERTED': { bg: 'var(--success-light)', text: 'var(--success)', border: 'var(--success-border)' },
        'LOST': { bg: 'var(--danger-light)', text: 'var(--danger)', border: 'var(--danger-border)' },
        'REASSIGNED': { bg: 'var(--warning-light)', text: 'var(--warning)', border: 'var(--warning-border)' },
        'COMPLETED': { bg: 'var(--success-light)', text: 'var(--success)', border: 'var(--success-border)' }
    };

    const StatusBadge = ({ status }) => {
        const colors = statusColors[status] || { bg: 'var(--surface)', text: 'var(--text-secondary)', border: 'var(--border)' };
        return (
            <span 
                className="px-2 py-0.5 rounded-full border text-[9px] font-black uppercase tracking-widest shadow-sm"
                style={{ backgroundColor: colors.bg, color: colors.text, borderColor: colors.border }}
            >
                {status === 'REASSIGNED' ? 'REASSIGNED (PENDING ACCEPTANCE)' : status?.replace('_', ' ')}
            </span>
        );
    };

    const ViewToggle = () => (
        <div className="flex p-1 rounded-xl items-center" style={{ backgroundColor: 'var(--background)', border: '1px solid var(--border)' }}>
            <button 
                onClick={() => setViewMode('card')}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${viewMode === 'card' ? 'shadow-sm' : 'opacity-50 hover:opacity-100'}`}
                style={{ 
                    backgroundColor: viewMode === 'card' ? 'var(--surface)' : 'transparent', 
                    color: viewMode === 'card' ? 'var(--primary)' : 'var(--text-secondary)' 
                }}
            >
                Card
            </button>
            <button 
                onClick={() => setViewMode('grid')}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${viewMode === 'grid' ? 'shadow-sm' : 'opacity-50 hover:opacity-100'}`}
                style={{ 
                    backgroundColor: viewMode === 'grid' ? 'var(--surface)' : 'transparent', 
                    color: viewMode === 'grid' ? 'var(--primary)' : 'var(--text-secondary)' 
                }}
            >
                Grid
            </button>
        </div>
    );

    const FilterSection = () => (
        <div className="p-4 rounded-xl border shadow-sm mb-6" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
            <div className="grid grid-cols-1 md:grid-cols-7 gap-4 items-end">
                {/* Date Range Grouped (2 Columns wide) */}
                <div className="md:col-span-2 space-y-1">
                    <label className="text-[11px] font-bold uppercase tracking-wider ml-1" style={{ color: 'var(--text-secondary)' }}>Date Range</label>
                    <div className="flex flex-nowrap gap-1">
                        <input
                            type="date"
                            className="input text-xs py-2 h-[38px] flex-1 min-w-0"
                            style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                            value={filters.fromDate}
                            onChange={e => setFilters({ ...filters, fromDate: e.target.value })}
                        />
                        <input
                            type="date"
                            className="input text-xs py-2 h-[38px] flex-1 min-w-0"
                            style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                            value={filters.toDate}
                            onChange={e => setFilters({ ...filters, toDate: e.target.value })}
                        />
                    </div>
                </div>

                {/* Staff */}
                <div className="md:col-span-1 space-y-1">
                    <label className="text-[11px] font-bold uppercase tracking-wider ml-1" style={{ color: 'var(--text-secondary)' }}>Staff</label>
                    <select
                        className="input text-xs py-2 h-[38px]"
                        style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                        value={filters.employeeId}
                        onChange={e => setFilters({ ...filters, employeeId: e.target.value })}
                    >
                        <option value="">All Staff</option>
                        {users.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
                    </select>
                </div>

                {/* Status */}
                <div className="md:col-span-1 space-y-1">
                    <label className="text-[11px] font-bold uppercase tracking-wider ml-1" style={{ color: 'var(--text-secondary)' }}>Status</label>
                    <select
                        className="input text-xs py-2 h-[38px]"
                        style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                        value={filters.status}
                        onChange={e => setFilters({ ...filters, status: e.target.value })}
                    >
                        <option value="">All Statuses</option>
                        {Object.keys(statusColors).map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
                    </select>
                </div>

                {/* Counter */}
                <div className="md:col-span-1 space-y-1">
                    <label className="text-[11px] font-bold uppercase tracking-wider ml-1" style={{ color: 'var(--text-secondary)' }}>Counter</label>
                    <select
                        className="input text-xs py-2 h-[38px]"
                        style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                        value={filters.counterId}
                        onChange={e => setFilters({ ...filters, counterId: e.target.value })}
                    >
                        <option value="">All Counters</option>
                        {counters.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                </div>

                {/* Search Customer */}
                <div className="md:col-span-1 space-y-1">
                    <label className="text-[11px] font-bold uppercase tracking-wider ml-1" style={{ color: 'var(--text-secondary)' }}>Search Customer</label>
                    <div className="relative">
                        <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-secondary)' }} size={14} />
                        <input
                            type="text"
                            placeholder="Name or Phone..."
                            className="input pl-9 text-xs py-2 h-[38px]"
                            style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                            value={filters.customerSearch}
                            onChange={e => setFilters({ ...filters, customerSearch: e.target.value })}
                        />
                    </div>
                </div>

                {/* Reset Button */}
                <div className="md:col-span-1 flex items-end">
                    <button
                        onClick={() => setFilters({ fromDate: today, toDate: today, employeeId: '', status: '', counterId: '', customerSearch: '', visitType: '' })}
                        className="btn w-full px-4 py-2 border text-[11px] font-bold uppercase tracking-widest transition-all rounded-xl h-[38px]"
                        style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
                    >
                        Reset Filters
                    </button>
                </div>
            </div>
        </div>
    );

    return (
        <div className={`p-6 w-full mx-auto max-w-full min-h-screen ${isFullScreen ? 'fixed inset-0 z-[1000] overflow-y-auto' : ''}`} style={{ backgroundColor: 'var(--background)' }}>
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                <div>
                    <h1 className="text-2xl font-black tracking-tight" style={{ color: 'var(--text-primary)' }}>Visit Pipeline</h1>
                    <p className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>Manage walk-ins and conversions in real-time</p>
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
                        <div key={visit.id} id={`visit-card-${visit.id}`} className="rounded-[1.5rem] border shadow-sm hover:shadow-md transition-all overflow-hidden flex flex-col group" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                            <div className="p-4 flex-1">
                                <div className="flex justify-between items-start mb-3">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-2xl flex items-center justify-center text-[var(--primary)] text-sm font-black shadow-lg" style={{ backgroundColor: 'var(--primary-light)' }}>
                                            {(visit.visitorName || visit.customer?.name)?.[0] || 'V'}
                                        </div>
                                        <div className="min-w-0">
                                            <h3 className="font-black text-sm truncate tracking-tight" style={{ color: 'var(--text-primary)' }}>{visit.visitorName || visit.customer?.name}</h3>
                                            <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>{visit.visitorPhone || visit.customer?.phone}</p>
                                        </div>
                                    </div>
                                    <StatusBadge status={visit.status} />
                                </div>

                                <div className="grid grid-cols-2 gap-2 mb-3">
                                    <div className="p-2 rounded-xl border col-span-2" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                                        <p className="text-[8px] font-black uppercase tracking-widest mb-0.5" style={{ color: 'var(--text-secondary)' }}>Assigned Staff</p>
                                        <div className="flex items-center gap-2">
                                            <div className="w-6 h-6 rounded-full flex items-center justify-center overflow-hidden border border-slate-200 shadow-sm" style={{ backgroundColor: 'var(--primary-light)', color: 'var(--primary)' }}>
                                                {visit.assignedUser?.profileImage ? (
                                                    <img src={getServerUrl(visit.assignedUser.profileImage)} alt={visit.assignedUser.name} className="w-full h-full object-cover" />
                                                ) : (
                                                    <span className="text-[10px] font-black uppercase">{visit.assignedUser?.name?.[0]}</span>
                                                )}
                                            </div>
                                            <p className="text-xs font-black truncate" style={{ color: 'var(--text-primary)' }}>{visit.assignedUser?.name || 'Unassigned'}</p>
                                        </div>
                                    </div>
                                    <div className="p-2 rounded-xl border col-span-2" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                                        <p className="text-[8px] font-black uppercase tracking-widest mb-0.5" style={{ color: 'var(--text-secondary)' }}>Location</p>
                                        <div className="flex items-center gap-2">
                                            <FiMapPin className="text-[var(--primary)]" size={10} />
                                            <p className="text-xs font-black truncate" style={{ color: 'var(--text-primary)' }}>{visit.location || 'Not Specified'}</p>
                                        </div>
                                    </div>
                                    <div className="p-2 rounded-xl border" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                                        <p className="text-[8px] font-black uppercase tracking-widest mb-0.5" style={{ color: 'var(--text-secondary)' }}>Category</p>
                                        <p className="text-[11px] font-bold truncate" style={{ color: 'var(--text-primary)' }}>{visit.category?.name || 'N/A'}</p>
                                    </div>
                                    <div className="p-2 rounded-xl border" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                                        <p className="text-[8px] font-black uppercase tracking-widest mb-0.5" style={{ color: 'var(--text-secondary)' }}>Counter</p>
                                        <p className="text-[11px] font-bold truncate" style={{ color: 'var(--text-primary)' }}>{visit.counter?.name || 'Main'}</p>
                                    </div>
                                </div>

                                <div className="mb-3">
                                    <p className="text-xs font-medium line-clamp-2 p-2 rounded-xl border" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}>
                                        {visit.purpose}
                                    </p>
                                </div>

                                {/* Inline Notes Input (Shows when active) */}
                                {(visit.status === 'PENDING' || visit.status === 'IN_PROGRESS' || visit.status === 'ACCEPTED') && (currentUser?.role === 'admin' || visit.assignedTo === currentUser?.id) && (
                                    <div className="mb-4 animate-in fade-in slide-in-from-top-1 duration-300">
                                        <textarea 
                                            className="w-full border rounded-xl p-2.5 text-[11px] focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all h-16 placeholder:text-slate-400 font-medium"
                                            style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                                            placeholder="Add notes for this interaction..."
                                            value={actionNotes[visit.id] || ''}
                                            onFocus={() => {
                                                setExpandedVisitId(visit.id);
                                            }}
                                            onChange={(e) => setActionNotes({ ...actionNotes, [visit.id]: e.target.value })}
                                        ></textarea>
                                    </div>
                                )}

                                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-widest mb-1" style={{ color: 'var(--text-secondary)' }}>
                                    <div className="flex items-center gap-1.5"><FiCalendar /> {new Date(visit.visitDate || visit.createdAt).toLocaleDateString()}</div>
                                    {visit.lastInteraction && <div className="flex items-center gap-1.5 italic" style={{ color: 'var(--info)' }}>Last {new Date(visit.lastInteraction).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>}
                                </div>
                            </div>

                            {/* Direct Actions Footer */}
                            <div className="px-4 py-3 border-t flex items-center justify-between" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                                <div className="flex gap-0.5">
                                    <button onClick={() => fetchLogs(visit.id)} className="p-2 transition" style={{ color: 'var(--text-secondary)' }} title="History"><FiRotateCcw size={14} /></button>
                                    {visit.customerId && (
                                        <button onClick={() => window.open(`/crm/customer-360/${visit.customerId}`, '_blank')} className="p-2 transition" style={{ color: 'var(--primary)' }} title="Customer 360"><FiActivity size={14} /></button>
                                    )}
                                    <button 
                                        onClick={() => {
                                            setActiveVisitId(visit.id);
                                            setReassignForm({ assignedTo: visit.assignedTo || '', reassignNote: '' });
                                            setShowReassignModal(true);
                                        }}
                                        disabled={['COMPLETED', 'LOST', 'CONVERTED'].includes(visit.status)}
                                        className={`p-2 rounded-xl transition ${['COMPLETED', 'LOST', 'CONVERTED'].includes(visit.status) ? 'opacity-20 cursor-not-allowed' : 'hover:text-primary'}`}
                                        style={{ color: 'var(--text-secondary)' }}
                                        title="Reassign Staff"
                                    >
                                        <FiCornerUpRight size={14} />
                                    </button>
                                    <button 
                                        onClick={() => handleEdit(visit)}
                                        disabled={['COMPLETED', 'LOST', 'CONVERTED'].includes(visit.status)}
                                        className={`p-2 rounded-xl transition ${['COMPLETED', 'LOST', 'CONVERTED'].includes(visit.status) ? 'opacity-20 cursor-not-allowed' : 'hover:text-primary'}`}
                                        style={{ color: 'var(--text-secondary)' }}
                                        title="Edit Visit"
                                    >
                                        <FiEdit2 size={14} />
                                    </button>
                                </div>

                                <div className="flex gap-2">
                                    {(currentUser?.role === 'admin' || visit.assignedTo === currentUser?.id) && (
                                        <>
                                            {(visit.status === 'PENDING' || visit.status === 'REASSIGNED') && (
                                                <button 
                                                    onClick={() => updateStatus(visit.id, 'IN_PROGRESS')} 
                                                    className="btn btn-sm px-4 py-2 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg active:scale-95 transition-all flex items-center gap-2"
                                                    style={{ backgroundColor: 'var(--primary)' }}
                                                >
                                                    <FiPlay /> Accept
                                                </button>
                                            )}
                                            {(visit.status === 'IN_PROGRESS' || visit.status === 'ACCEPTED') && (
                                                <div className="flex gap-1.5">
                                                    <button 
                                                        onClick={() => updateStatus(visit.id, 'CONVERTED')} 
                                                        className="px-3 py-2 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg active:scale-95 transition-all flex items-center gap-1.5"
                                                        style={{ backgroundColor: 'var(--success)' }}
                                                    >
                                                        <FiCheckCircle /> Won
                                                    </button>
                                                    <button 
                                                        onClick={() => {
                                                            setActiveVisitId(visit.id);
                                                            setShowLostModal(true);
                                                        }} 
                                                        className="px-3 py-2 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg active:scale-95 transition-all flex items-center gap-1.5"
                                                        style={{ backgroundColor: 'var(--danger)' }}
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
                <div className="rounded-[2rem] border shadow-xl overflow-hidden" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="border-b" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>Customer</th>
                                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>Phone</th>
                                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>Staff</th>
                                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>Category</th>
                                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>Date</th>
                                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>Status</th>
                                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>Location</th>
                                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-right" style={{ color: 'var(--text-secondary)' }}>Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y" style={{ divideColor: 'var(--border)' }}>
                                {visits.map(visit => (
                                    <tr key={visit.id} className="transition-colors group" style={{ hoverBackgroundColor: 'var(--background)' }}>
                                        <td className="px-6 py-4">
                                            <div className="font-bold" style={{ color: 'var(--text-primary)' }}>{visit.visitorName || visit.customer?.name}</div>
                                            <div className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>{visit.counter?.name}</div>
                                        </td>
                                        <td className="px-6 py-4 text-sm font-bold" style={{ color: 'var(--text-secondary)' }}>{visit.visitorPhone || visit.customer?.phone}</td>
                                        <td className="px-6 py-4 text-sm font-bold" style={{ color: 'var(--text-secondary)' }}>
                                            <div className="flex items-center gap-2">
                                                <div className="w-7 h-7 rounded-full flex items-center justify-center overflow-hidden border border-slate-100 shadow-sm" style={{ backgroundColor: 'var(--primary-light)', color: 'var(--primary)' }}>
                                                    {visit.assignedUser?.profileImage ? (
                                                        <img src={getServerUrl(visit.assignedUser.profileImage)} alt={visit.assignedUser.name} className="w-full h-full object-cover" />
                                                    ) : (
                                                        <span className="text-[11px] font-black uppercase">{visit.assignedUser?.name?.[0]}</span>
                                                    )}
                                                </div>
                                                <span>{visit.assignedUser?.name || 'Unassigned'}</span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className="text-[10px] font-black px-2 py-1 rounded uppercase" style={{ backgroundColor: 'var(--background)', color: 'var(--text-secondary)', border: '1px solid var(--border)' }}>{visit.category?.name || 'N/A'}</span>
                                        </td>
                                        <td className="px-6 py-4 text-sm font-bold" style={{ color: 'var(--text-secondary)' }}>{new Date(visit.visitDate || visit.createdAt).toLocaleDateString()}</td>
                                        <td className="px-6 py-4"><StatusBadge status={visit.status} /></td>
                                        <td className="px-6 py-4 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>{visit.location || '-'}</td>
                                        <td className="px-6 py-4 text-right">
                                            <div className="flex justify-end gap-1">
                                                {(currentUser?.role === 'admin' || visit.assignedTo === currentUser?.id) && !['CONVERTED', 'COMPLETED', 'LOST'].includes(visit.status) && (
                                                    <div className="flex gap-1">
                                                        {(visit.status === 'PENDING' || visit.status === 'REASSIGNED') && (
                                                            <button 
                                                                onClick={() => updateStatus(visit.id, 'IN_PROGRESS')} 
                                                                className="p-2 rounded-xl transition"
                                                                style={{ color: 'var(--text-primary)', hoverBackgroundColor: 'var(--background)' }}
                                                                title="Accept Visit"
                                                            >
                                                                <FiPlay size={14} />
                                                            </button>
                                                        )}
                                                        {(visit.status === 'IN_PROGRESS' || visit.status === 'ACCEPTED') && (
                                                            <>
                                                                <button 
                                                                    onClick={() => updateStatus(visit.id, 'CONVERTED')} 
                                                                    className="p-2 rounded-xl transition"
                                                                    style={{ color: 'var(--success)', hoverBackgroundColor: 'var(--success-light)' }}
                                                                    title="Mark Won"
                                                                >
                                                                    <FiCheckCircle size={14} />
                                                                </button>
                                                                <button 
                                                                    onClick={() => {
                                                                        setActiveVisitId(visit.id);
                                                                        setShowLostModal(true);
                                                                    }} 
                                                                    className="p-2 rounded-xl transition"
                                                                    style={{ color: 'var(--danger)', hoverBackgroundColor: 'var(--danger-light)' }}
                                                                    title="Mark Lost"
                                                                >
                                                                    <FiXCircle size={14} />
                                                                </button>
                                                            </>
                                                        )}
                                                    </div>
                                                )}
                                                {!['COMPLETED', 'LOST', 'CONVERTED'].includes(visit.status) && (
                                                    <button 
                                                        onClick={() => handleEdit(visit)} 
                                                        className="p-2 rounded-xl transition" 
                                                        style={{ color: 'var(--primary)', hoverBackgroundColor: 'var(--primary-light)' }} 
                                                        title="Edit Visit"
                                                    >
                                                        <FiEdit2 size={14} />
                                                    </button>
                                                )}
                                                <button onClick={() => fetchLogs(visit.id)} className="p-2 transition" style={{ color: 'var(--text-secondary)' }} title="History"><FiRotateCcw size={14} /></button>
                                                {visit.customerId && (
                                                    <button onClick={() => window.open(`/crm/customer-360/${visit.customerId}`, '_blank')} className="p-2 transition" style={{ color: 'var(--info)' }} title="View 360"><FiActivity size={14} /></button>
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
                <div className="py-32 rounded-[3rem] border-4 border-dashed text-center flex flex-col items-center" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                    <div className="w-20 h-20 rounded-full flex items-center justify-center mb-4" style={{ backgroundColor: 'var(--surface)', color: 'var(--text-secondary)' }}>
                        <FiUser size={40} />
                    </div>
                    <h3 className="text-xl font-black italic" style={{ color: 'var(--text-secondary)' }}>No Sales Prospects Yet</h3>
                    <p className="text-sm font-bold mt-2" style={{ color: 'var(--text-secondary)' }}>Start by logging your first customer visit.</p>
                </div>
            )}

            {/* Entry/Edit Modal */}
            {showModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
                    <div className="rounded-2xl shadow-xl w-full max-w-2xl overflow-hidden border" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                        <div className="px-6 py-4 border-b flex justify-between items-center" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                            <div>
                                <h2 className="text-xl font-bold uppercase" style={{ color: 'var(--text-primary)' }}>
                                    {editingId ? 'Edit Visit Details' : 'New Visit Log'}
                                </h2>
                                <p className="text-[10px] font-bold uppercase tracking-wider mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                                    {editingId ? 'Update visit information' : 'Master Data Control'}
                                </p>
                            </div>
                            <button onClick={() => setShowModal(false)} className="w-8 h-8 rounded-lg border shadow-sm flex items-center justify-center transition-all" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>×</button>
                        </div>
                        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto max-h-[80vh] custom-scrollbar">
                            {/* ROW 1: Existing Customer & Visit Date */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="md:col-span-1">
                                    <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: 'var(--text-secondary)' }}>Link Existing Customer</label>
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
                                    <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: 'var(--text-secondary)' }}>Visit Date</label>
                                    <input
                                        type="date"
                                        required
                                        className="input"
                                        style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                                        value={form.visitDate}
                                        onChange={e => setForm({ ...form, visitDate: e.target.value })}
                                    />
                                </div>
                            </div>

                            {/* ROW 2: New Visitor Name & Phone */}
                            {!form.customerId && (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-in fade-in duration-300">
                                    <div className="md:col-span-1">
                                        <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: 'var(--text-secondary)' }}>New Visitor Name</label>
                                        <input 
                                            required 
                                            className="input" 
                                            style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                                            value={form.visitorName} 
                                            onChange={e => setForm({ ...form, visitorName: e.target.value })} 
                                            placeholder="Enter Full Name" 
                                        />
                                    </div>
                                    <div className="md:col-span-1">
                                        <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: 'var(--text-secondary)' }}>New Visitor Phone</label>
                                        <input 
                                            required 
                                            className="input" 
                                            style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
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
                                    <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: 'var(--text-secondary)' }}>Counter</label>
                                    <select
                                        required
                                        className="input"
                                        style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                                        value={form.counterId}
                                        onChange={e => setForm({ ...form, counterId: e.target.value })}
                                    >
                                        <option value="">Select Counter</option>
                                        {counters.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                                    </select>
                                </div>
                                <div className="md:col-span-1">
                                    <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: 'var(--text-secondary)' }}>Requirement Category</label>
                                    <select 
                                        required
                                        className="input" 
                                        style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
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
                                    <div className="flex items-center justify-between mb-1">
                                        <label className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>Assign to Sales Staff</label>
                                        {form.assignedTo && users.find(u => u.id == form.assignedTo)?.profileImage && (
                                            <div className="w-5 h-5 rounded-full overflow-hidden border border-slate-200">
                                                <img src={getServerUrl(users.find(u => u.id == form.assignedTo).profileImage)} className="w-full h-full object-cover" />
                                            </div>
                                        )}
                                    </div>
                                    <select
                                        required
                                        className="input w-full"
                                        style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                                        value={form.assignedTo}
                                        onChange={(e) => setForm({ ...form, assignedTo: e.target.value })}
                                    >
                                        <option value="">Select Staff</option>
                                        {Object.entries(groupedStaff).map(([grade, staffList]) => (
                                            <optgroup key={grade} label={grade}>
                                                {staffList.map(staff => (
                                                    <option key={staff.id} value={staff.id} disabled={staff.status === 'ATTENDING'}>
                                                        {staff.name} {staff.status === 'ATTENDING' ? '(Busy)' : '(Available)'}
                                                    </option>
                                                ))}
                                            </optgroup>
                                        ))}
                                    </select>
                                </div>
                                <div className="md:col-span-1">
                                    <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: 'var(--text-secondary)' }}>Purpose / Details</label>
                                    <input 
                                        required 
                                        className="input" 
                                        style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                                        value={form.purpose} 
                                        onChange={e => setForm({ ...form, purpose: e.target.value })} 
                                        placeholder="e.g. Bangles Purchase" 
                                    />
                                </div>
                            </div>

                            {/* ROW 5: Location & Notes */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="md:col-span-1">
                                    <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: 'var(--text-secondary)' }}>Visit Location</label>
                                    <input 
                                        className="input" 
                                        style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                                        value={form.location} 
                                        onChange={e => setForm({ ...form, location: e.target.value })} 
                                        placeholder="e.g. In-store, Home Visit, Client Office" 
                                    />
                                </div>
                                <div className="md:col-span-1">
                                    <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: 'var(--text-secondary)' }}>Internal Notes</label>
                                    <textarea 
                                        className="input h-12" 
                                        style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                                        value={form.notes} 
                                        onChange={e => setForm({ ...form, notes: e.target.value })} 
                                        placeholder="Customer preferences..."
                                    ></textarea>
                                </div>
                            </div>

                            <button 
                                type="submit" 
                                disabled={!form.assignedTo || (!editingId && (!form.customerId && (!form.visitorName || !form.visitorPhone))) || (!editingId && !form.purpose)}
                                className="w-full btn shadow-lg text-white font-bold py-3 mt-4" 
                                style={{ backgroundColor: theme.primaryColor || 'var(--primary)' }}
                            >
                                <FiCheckCircle size={18} className="mr-2" /> 
                                {editingId ? 'Update Visit Details' : 'Save & Assign Visit'}
                            </button>
                        </form>

                    </div>
                </div>
            )}

            {/* Logs Modal */}
            {showLogsModal && (
                <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
                    <div className="rounded-[2.5rem] shadow-2xl w-full max-w-lg overflow-hidden border" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                        <div className="p-8 flex justify-between items-center border-b" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                            <h3 className="text-xl font-black italic uppercase tracking-tight" style={{ color: 'var(--text-primary)' }}>Visit Life-Cycle History</h3>
                            <button onClick={() => setShowLogsModal(false)} style={{ color: 'var(--text-secondary)' }}>×</button>
                        </div>
                        <div className="p-8 space-y-6 max-h-[60vh] overflow-y-auto custom-scrollbar">
                            {selectedVisitLogs.map((log, idx) => (
                                <div key={log.id} className="relative pl-8 flex flex-col gap-1">
                                    {idx !== selectedVisitLogs.length - 1 && (
                                        <div className="absolute left-[11px] top-6 bottom-0 w-[2px]" style={{ backgroundColor: 'var(--border)' }} />
                                    )}
                                    <div className="absolute left-0 top-1 w-6 h-6 rounded-full border-4 flex items-center justify-center z-10 shadow-sm" 
                                         style={{ backgroundColor: 'var(--surface)', borderColor: log.actionType === 'CREATED' ? 'var(--info)' : log.toStatus === 'CONVERTED' ? 'var(--success)' : log.toStatus === 'LOST' ? 'var(--danger)' : 'var(--border)' }}>
                                        <div className="w-1.5 h-1.5 rounded-full" 
                                             style={{ backgroundColor: log.actionType === 'CREATED' ? 'var(--info)' : log.toStatus === 'CONVERTED' ? 'var(--success)' : log.toStatus === 'LOST' ? 'var(--danger)' : 'var(--text-secondary)' }} />
                                    </div>
                                    <div className="p-4 rounded-2xl border translate-x-1 group transition-all shadow-sm" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                                        <div className="flex justify-between items-start mb-2">
                                            <div className="min-w-0 flex-1">
                                                <p className="text-[10px] font-black tracking-widest uppercase mb-0.5" style={{ color: 'var(--text-secondary)' }}>{log.actionType?.replace('_', ' ') || 'ACTION'}</p>
                                                <p className="text-sm font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>{log.action}</p>
                                            </div>
                                            <div className="text-[9px] font-black text-right whitespace-nowrap ml-4" style={{ color: 'var(--text-secondary)' }}>
                                                {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                <span className="block opacity-60 font-medium">{new Date(log.timestamp).toLocaleDateString()}</span>
                                            </div>
                                        </div>
                                        
                                        <div className="flex flex-wrap gap-3 mt-2 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
                                            {log.fromStatus && (
                                                <div className="flex items-center gap-1 px-2 py-0.5 rounded-full border" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                                                    <span className="text-[8px] font-black uppercase" style={{ color: 'var(--text-secondary)' }}>From</span>
                                                    <span className="text-[10px] font-black" style={{ color: 'var(--text-primary)' }}>{log.fromStatus}</span>
                                                </div>
                                            )}
                                            {log.toStatus && (
                                                <div className="flex items-center gap-1 px-2 py-0.5 rounded-full border" style={{ backgroundColor: 'var(--primary-light)', borderColor: 'var(--primary-border)' }}>
                                                    <span className="text-[8px] font-black uppercase" style={{ color: 'var(--primary)' }}>To</span>
                                                    <span className="text-[10px] font-black" style={{ color: 'var(--primary)' }}>{log.toStatus}</span>
                                                </div>
                                            )}
                                            {log.notes && (
                                                <div className="w-full mt-1">
                                                    <p className="text-[11px] italic p-2 rounded-xl border" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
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

            {/* Reassign Staff Modal */}
            {showReassignModal && (
                <div className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
                    <div className="rounded-[2.5rem] shadow-2xl w-full max-w-lg overflow-hidden border" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                        <div className="p-8 flex justify-between items-center border-b" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                            <div className="flex items-center gap-3">
                                <div className="w-12 h-12 rounded-2xl flex items-center justify-center shadow-inner bg-primary/10 text-primary">
                                    <FiCornerUpRight size={24} />
                                </div>
                                <h3 className="text-xl font-black italic uppercase tracking-tight" style={{ color: 'var(--text-primary)' }}>Reassign Staff</h3>
                            </div>
                            <button onClick={() => setShowReassignModal(false)} style={{ color: 'var(--text-secondary)' }}>×</button>
                        </div>
                        <form onSubmit={handleReassign} className="p-8 space-y-6">
                            <div>
                                <div className="flex items-center justify-between mb-2">
                                    <label className="text-[10px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>Assign to New Sales Staff</label>
                                    {reassignForm.assignedTo && users.find(u => u.id == reassignForm.assignedTo)?.profileImage && (
                                        <div className="w-6 h-6 rounded-full overflow-hidden border border-slate-200">
                                            <img src={getServerUrl(users.find(u => u.id == reassignForm.assignedTo).profileImage)} className="w-full h-full object-cover" />
                                        </div>
                                    )}
                                </div>
                                <select
                                    required
                                    className="input w-full px-5 py-4 rounded-2xl font-bold h-14"
                                    style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                                    value={reassignForm.assignedTo}
                                    onChange={(e) => setReassignForm({ ...reassignForm, assignedTo: e.target.value })}
                                >
                                    <option value="">Select Staff</option>
                                    {Object.entries(groupedStaff).map(([grade, staffList]) => (
                                        <optgroup key={grade} label={grade}>
                                            {staffList.map(staff => (
                                                <option key={staff.id} value={staff.id} disabled={staff.status === 'ATTENDING'}>
                                                    {staff.name} {staff.status === 'ATTENDING' ? '(Busy)' : '(Available)'}
                                                </option>
                                            ))}
                                        </optgroup>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="text-[10px] font-black uppercase tracking-widest block mb-2" style={{ color: 'var(--text-secondary)' }}>Reassignment Note / Reason</label>
                                <textarea 
                                    required
                                    className="w-full px-5 py-4 border rounded-2xl focus:outline-none focus:ring-4 focus:ring-primary/10 transition-all font-bold h-32 shadow-inner" 
                                    style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                                    placeholder="Why are you reassigning this visit? (Mandatory)"
                                    value={reassignForm.reassignNote}
                                    onChange={(e) => setReassignForm({ ...reassignForm, reassignNote: e.target.value })}
                                ></textarea>
                            </div>
                            <div className="flex gap-4">
                                <button 
                                    type="button"
                                    onClick={() => setShowReassignModal(false)}
                                    className="flex-1 px-4 py-4 rounded-[1.5rem] font-black text-[10px] uppercase tracking-widest transition shadow-sm"
                                    style={{ backgroundColor: 'var(--background)', color: 'var(--text-secondary)' }}
                                >
                                    Cancel
                                </button>
                                <button 
                                    type="submit" 
                                    disabled={!reassignForm.assignedTo || !reassignForm.reassignNote.trim()}
                                    className="flex-1 px-4 py-4 rounded-[1.5rem] text-white font-black text-[10px] uppercase tracking-widest transition shadow-xl shadow-primary/20 disabled:opacity-50 disabled:cursor-not-allowed"
                                    style={{ backgroundColor: 'var(--primary)' }}
                                >
                                    Confirm Reassign
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
            
            {/* Lost Reason Modal */}
            {showLostModal && (
                <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
                    <div className="rounded-[2rem] shadow-2xl w-full max-w-md p-8 border" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--danger-border)' }}>
                        <div className="flex items-center gap-3 mb-6">
                            <div className="w-12 h-12 rounded-2xl flex items-center justify-center shadow-inner" style={{ backgroundColor: 'var(--danger-light)', color: 'var(--danger)' }}>
                                <FiAlertCircle size={24} />
                            </div>
                            <div>
                                <h3 className="text-xl font-black italic uppercase" style={{ color: 'var(--text-primary)' }}>Mark as Lost Case</h3>
                                <p className="text-xs font-bold tracking-wide" style={{ color: 'var(--danger)' }}>Please provide a reason for closure</p>
                            </div>
                        </div>
                        <textarea 
                            className="w-full px-5 py-4 border rounded-2xl focus:outline-none focus:ring-4 focus:ring-rose-500/10 transition-all font-bold h-32 mb-6 shadow-inner" 
                            style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                            placeholder="Why was the visit not converted? (e.g. Price mismatch, Out of stock...)"
                            value={lostReason}
                            onChange={(e) => setLostReason(e.target.value)}
                        ></textarea>
                        <div className="flex gap-4">
                            <button 
                                onClick={() => setShowLostModal(false)}
                                className="flex-1 px-4 py-4 rounded-[1.5rem] font-black text-[10px] uppercase tracking-widest transition"
                                style={{ backgroundColor: 'var(--background)', color: 'var(--text-secondary)' }}
                            >
                                Back
                            </button>
                            <button 
                                disabled={!lostReason.trim()}
                                onClick={() => updateStatus(activeVisitId, 'LOST', lostReason)}
                                className="flex-1 px-4 py-4 rounded-[1.5rem] text-white font-black text-[10px] uppercase tracking-widest transition disabled:opacity-50 disabled:cursor-not-allowed shadow-xl shadow-rose-200"
                                style={{ backgroundColor: 'var(--danger)' }}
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
