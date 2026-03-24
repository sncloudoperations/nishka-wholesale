import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { 
    FiPlus, FiUser, FiCalendar, FiClock, FiCheckCircle, 
    FiXCircle, FiPlay, FiBriefcase, FiAlertCircle, 
    FiRotateCcw, FiCornerUpRight, FiSearch 
} from 'react-icons/fi';
import { useTheme } from '@/context/ThemeContext';
import SearchableSelect from '@/components/SearchableSelect';

export default function CRMVisits() {
    const [visits, setVisits] = useState([]);
    const [loading, setLoading] = useState(true);
    const [categories, setCategories] = useState([]);
    const [users, setUsers] = useState([]);
    const { theme } = useTheme();
    
    const [showModal, setShowModal] = useState(false);
    const [showLogsModal, setShowLogsModal] = useState(false);
    const [showLostModal, setShowLostModal] = useState(false);
    const [selectedVisitLogs, setSelectedVisitLogs] = useState([]);
    const [activeVisitId, setActiveVisitId] = useState(null);
    const [lostReason, setLostReason] = useState('');

    const [form, setForm] = useState({ 
        customerId: '', 
        visitorName: '', 
        visitorPhone: '', 
        purpose: '', 
        status: 'ASSIGNED', 
        notes: '', 
        assignedTo: '',
        categoryId: ''
    });
    const [editingId, setEditingId] = useState(null);

    useEffect(() => {
        fetchVisits();
        fetchCategories();
        fetchUsers();
    }, []);

    const fetchVisits = async () => {
        try {
            const res = await api.get('/crm/visits');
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
            categoryId: ''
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
            categoryId: visit.categoryId || ''
        });
        setEditingId(visit.id);
        setShowModal(true);
    };

    const updateStatus = async (id, newStatus, remarks = '') => {
        try {
            await api.put(`/crm/visits/${id}`, { status: newStatus, remarks });
            toast.success(`Visit ${newStatus.replace('_', ' ')}`);
            fetchVisits();
            setShowLostModal(false);
            setLostReason('');
        } catch (err) {
            toast.error("Failed to update status");
        }
    }

    const statusColors = {
        'ASSIGNED': 'bg-blue-100 text-blue-800',
        'ACCEPTED': 'bg-indigo-100 text-indigo-800',
        'IN_PROGRESS': 'bg-amber-100 text-amber-800',
        'CONVERTED': 'bg-emerald-100 text-emerald-800 border border-emerald-200',
        'LOST': 'bg-rose-100 text-rose-800 border border-rose-200'
    };

    const StatusBadge = ({ status }) => (
        <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider ${statusColors[status] || 'bg-slate-100 text-slate-800'}`}>
            {status?.replace('_', ' ')}
        </span>
    );

    return (
        <div className="p-8 w-full mx-auto max-w-7xl">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
                <div>
                    <h1 className="text-4xl font-black text-slate-900 tracking-tight italic uppercase">
                        Visit Pipeline <span className="text-primary" style={{ color: theme.primaryColor }}>/ CRM</span>
                    </h1>
                    <p className="text-slate-500 mt-1 font-bold text-sm tracking-wide">Manage customer walk-ins and sales conversions</p>
                </div>
                <button
                    onClick={() => {
                        resetForm();
                        setShowModal(true);
                    }}
                    className="flex items-center gap-2 text-white px-6 py-4 rounded-2xl font-black text-xs uppercase tracking-[0.2em] transition-all shadow-xl hover:scale-[1.02] active:scale-95"
                    style={{ backgroundColor: theme.primaryColor, boxShadow: `0 15px 25px -5px ${theme.primaryColor}44` }}
                >
                    <FiPlus size={18} /> Log New Visit
                </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {visits.map(visit => (
                    <div key={visit.id} className="group bg-white rounded-[2rem] border border-slate-200 shadow-sm hover:shadow-2xl transition-all duration-300 overflow-hidden flex flex-col">
                        <div className="p-6 pb-4">
                            <div className="flex justify-between items-start mb-6">
                                <div className="flex items-center gap-4">
                                    <div className="w-14 h-14 rounded-2xl flex items-center justify-center font-black text-2xl shadow-inner" style={{ backgroundColor: `${theme.primaryColor}1a`, color: theme.primaryColor }}>
                                        {(visit.visitorName || visit.customer?.name)?.[0] || 'V'}
                                    </div>
                                    <div className="min-w-0">
                                        <h3 className="font-black text-slate-800 text-lg truncate leading-tight">{visit.visitorName || visit.customer?.name}</h3>
                                        <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-0.5">{visit.visitorPhone || visit.customer?.phone}</p>
                                    </div>
                                </div>
                                <StatusBadge status={visit.status} />
                            </div>

                            <div className="grid grid-cols-2 gap-3 mb-6">
                                <div className="bg-slate-50 p-3 rounded-2xl">
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Category</p>
                                    <div className="flex items-center gap-2 text-xs font-black text-slate-700">
                                        <FiBriefcase className="text-primary" style={{ color: theme.primaryColor }} />
                                        {visit.category?.name || 'N/A'}
                                    </div>
                                </div>
                                <div className="bg-slate-50 p-3 rounded-2xl">
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Assigned To</p>
                                    <div className="flex items-center gap-2 text-xs font-black text-slate-700 truncate">
                                        <div className="w-4 h-4 rounded-full bg-slate-200 flex items-center justify-center text-[8px]">
                                            <FiUser size={8} />
                                        </div>
                                        {visit.assignedUser?.name || 'Unassigned'}
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-3 mb-4">
                                <div className="flex items-start gap-3 text-xs text-slate-600 font-bold leading-relaxed">
                                    <div className="mt-0.5 p-1 bg-slate-100 rounded-lg text-slate-400">
                                        <FiSearch size={12} />
                                    </div>
                                    <div>
                                        <span className="text-slate-400 font-black uppercase text-[10px] tracking-widest block mb-1">Purpose</span>
                                        {visit.purpose}
                                    </div>
                                </div>
                                {visit.notes && (
                                    <div className="p-4 bg-slate-50 rounded-2xl border-l-4 border-slate-200">
                                        <p className="text-[11px] text-slate-500 font-medium italic line-clamp-2">"{visit.notes}"</p>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="mt-auto p-4 bg-slate-50/50 border-t border-slate-100 flex flex-wrap gap-2 items-center justify-between">
                            <div className="flex gap-1">
                                {visit.status === 'ASSIGNED' && (
                                    <button 
                                        onClick={() => updateStatus(visit.id, 'ACCEPTED')} 
                                        className="flex items-center gap-1.5 px-3 py-2 bg-indigo-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-indigo-700 transition shadow-lg shadow-indigo-200"
                                    >
                                        <FiPlay size={12} /> Accept
                                    </button>
                                )}
                                {(visit.status === 'ACCEPTED' || visit.status === 'IN_PROGRESS') && (
                                    <>
                                        <button 
                                            onClick={() => updateStatus(visit.id, 'CONVERTED')} 
                                            className="flex items-center gap-1.5 px-3 py-2 bg-emerald-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-emerald-700 transition shadow-lg shadow-emerald-200"
                                        >
                                            <FiCheckCircle size={12} /> Win
                                        </button>
                                        <button 
                                            onClick={() => {
                                                setActiveVisitId(visit.id);
                                                setShowLostModal(true);
                                            }} 
                                            className="flex items-center gap-1.5 px-3 py-2 bg-rose-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-rose-700 transition shadow-lg shadow-rose-200"
                                        >
                                            <FiXCircle size={12} /> Lost
                                        </button>
                                    </>
                                )}
                                <button 
                                    onClick={() => fetchLogs(visit.id)}
                                    className="p-2.5 text-slate-400 hover:text-primary hover:bg-white rounded-xl transition shadow-sm border border-transparent hover:border-slate-100" 
                                    title="View History"
                                >
                                    <FiRotateCcw size={16} />
                                </button>
                                <button 
                                    onClick={() => handleEdit(visit)}
                                    className="p-2.5 text-slate-400 hover:text-slate-600 hover:bg-white rounded-xl transition shadow-sm border border-transparent hover:border-slate-100" 
                                    title="Edit Visit"
                                >
                                    <FiCornerUpRight size={16} />
                                </button>
                            </div>
                            <div className="text-[10px] font-black text-slate-400 uppercase tracking-tight">
                                {new Date(visit.createdAt).toLocaleDateString()}
                            </div>
                        </div>
                    </div>
                ))}
            </div>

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
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md animate-in fade-in duration-300">
                    <div className="bg-white rounded-[3rem] shadow-2xl w-full max-w-2xl overflow-hidden animate-in zoom-in-95 duration-300 border border-white/20">
                        <div className="p-10 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
                            <div>
                                <h2 className="text-3xl font-black text-slate-900 italic uppercase tracking-tighter">
                                    {editingId ? 'Reassign / Update Visit' : 'New Visit Log'}
                                </h2>
                                <p className="text-xs font-bold text-slate-400 uppercase tracking-[0.2em] mt-1">
                                    {editingId ? 'Change assignment or status' : 'Visit Information & Assignment'}
                                </p>
                            </div>
                            <button onClick={() => setShowModal(false)} className="w-12 h-12 rounded-2xl bg-white shadow-lg flex items-center justify-center text-slate-400 hover:text-rose-600 transition-all hover:rotate-90">×</button>
                        </div>
                        <form onSubmit={handleSubmit} className="p-10 space-y-8 overflow-y-auto max-h-[70vh] custom-scrollbar">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                {editingId ? (
                                    <div className="col-span-full bg-slate-50 p-6 rounded-[2rem] border border-slate-100 flex items-center justify-between">
                                        <div>
                                            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1">Customer / Visitor</label>
                                            <h4 className="text-xl font-black text-slate-800">{form.visitorName || 'Linked Customer'}</h4>
                                            <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-0.5">{form.visitorPhone}</p>
                                        </div>
                                        <div className="px-4 py-2 bg-white rounded-xl shadow-sm border border-slate-100 text-[10px] font-black uppercase text-slate-400">Locked for Reassignment</div>
                                    </div>
                                ) : (
                                    <div className="space-y-6">
                                        <div>
                                            <label className="block text-[10px] font-black text-primary uppercase tracking-[0.2em] ml-1 mb-2" style={{ color: theme.primaryColor }}>Link Existing Customer</label>
                                            <SearchableSelect
                                                apiEndpoint="/crm/customers/search"
                                                searchParam="q"
                                                placeholder="Search by Name or Phone"
                                                value={form.customerId}
                                                onChange={(val, opt) => {
                                                    setForm({ 
                                                        ...form, 
                                                        customerId: val,
                                                        // Only keep visitorName/Phone if no customer selected
                                                        visitorName: val ? '' : (opt ? opt.name : form.visitorName),
                                                        visitorPhone: val ? '' : (opt ? opt.phone : form.visitorPhone)
                                                    });
                                                }}
                                                labelField="label"
                                                className="w-full"
                                                valueField="id"
                                            />
                                        </div>

                                        {!form.customerId && (
                                            <div className="space-y-6 animate-in slide-in-from-top-4 duration-300 bg-blue-50/30 p-4 rounded-[1.5rem] border border-blue-100/50">
                                                <div>
                                                    <label className="block text-[10px] font-black text-blue-500 uppercase tracking-widest ml-1 mb-1">New Visitor Name</label>
                                                    <input 
                                                        required 
                                                        className="w-full px-6 py-4 bg-white border border-slate-200 rounded-[1.5rem] focus:outline-none focus:ring-4 focus:ring-primary/10 transition-all font-bold text-slate-700 placeholder:text-slate-300 shadow-sm" 
                                                        value={form.visitorName} 
                                                        onChange={e => setForm({ ...form, visitorName: e.target.value })} 
                                                        placeholder="Enter Full Name" 
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-[10px] font-black text-blue-500 uppercase tracking-widest ml-1 mb-1">New Visitor Phone</label>
                                                    <input 
                                                        required 
                                                        className="w-full px-6 py-4 bg-white border border-slate-200 rounded-[1.5rem] focus:outline-none focus:ring-4 focus:ring-primary/10 transition-all font-bold text-slate-700 placeholder:text-slate-300 shadow-sm" 
                                                        value={form.visitorPhone} 
                                                        onChange={e => setForm({ ...form, visitorPhone: e.target.value })} 
                                                        placeholder="Contact Number" 
                                                    />
                                                </div>
                                                <p className="text-[9px] font-bold text-blue-400 px-2 leading-tight">* This will create a new customer record in the Sales module.</p>
                                            </div>
                                        )}
                                    </div>
                                )}

                                 <div className={editingId ? "grid grid-cols-1 md:grid-cols-2 gap-8 col-span-full w-full" : "space-y-6"}>
                                    <div>
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-2">Requirement Category</label>
                                        <select 
                                            required
                                            className="w-full px-6 py-4 bg-slate-100 border border-slate-200 rounded-[1.5rem] focus:outline-none focus:ring-4 focus:ring-primary/10 transition-all font-bold text-slate-700" 
                                            value={form.categoryId} 
                                            onChange={e => setForm({ ...form, categoryId: e.target.value })}
                                        >
                                            <option value="">Select Category</option>
                                            {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-2">Assign to Sales Staff</label>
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
                            </div>

                            <div>
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-2">Purpose / Requirment Details</label>
                                <input 
                                    required 
                                    className="w-full px-6 py-4 bg-slate-50 border border-slate-200 rounded-[1.5rem] focus:outline-none focus:ring-4 focus:ring-primary/10 transition-all font-bold text-slate-700 shadow-inner" 
                                    value={form.purpose} 
                                    onChange={e => setForm({ ...form, purpose: e.target.value })} 
                                    placeholder="e.g. Bangles Purchase - 22K Gold" 
                                />
                            </div>

                            <div>
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-2">Internal Notes</label>
                                <textarea 
                                    className="w-full px-6 py-5 bg-slate-50 border border-slate-200 rounded-[2rem] focus:outline-none focus:ring-4 focus:ring-primary/10 transition-all font-bold text-slate-700 h-32 shadow-inner" 
                                    value={form.notes} 
                                    onChange={e => setForm({ ...form, notes: e.target.value })} 
                                    placeholder="Add any specific details or customer preferences..."
                                ></textarea>
                            </div>

                             <button 
                                 type="submit" 
                                 disabled={!form.assignedTo || (!form.customerId && (!form.visitorName || !form.visitorPhone)) || !form.purpose}
                                 className="w-full text-white py-6 rounded-[2rem] font-black text-xs uppercase tracking-[0.3em] transition-all shadow-2xl active:scale-[0.98] mt-6 flex items-center justify-center gap-2 disabled:opacity-50 disabled:grayscale disabled:cursor-not-allowed" 
                                 style={{ backgroundColor: theme.primaryColor, boxShadow: `0 20px 30px -10px ${theme.primaryColor}55` }}
                             >
                                 <FiCheckCircle size={18} /> 
                                 {!form.assignedTo ? 'Select Employee First' : (editingId ? 'Update Information' : 'Confirm & Assign Visit')}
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
                                    <div className="absolute left-0 top-1 w-6 h-6 rounded-full bg-white border-4 border-slate-100 flex items-center justify-center z-10 shadow-sm" style={{ borderColor: idx === 0 ? theme.primaryColor : '#f1f5f9' }}>
                                        <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: idx === 0 ? theme.primaryColor : '#94a3b8' }} />
                                    </div>
                                    <div className="flex justify-between items-center bg-slate-50/50 p-4 rounded-2xl border border-slate-100 translate-x-1 group hover:border-primary/20 transition-all">
                                        <div className="min-w-0">
                                            <p className="text-[10px] font-black text-slate-400 tracking-widest uppercase mb-1">{log.action}</p>
                                            <p className="text-sm font-bold text-slate-700 leading-snug">{log.notes}</p>
                                            {log.from && log.to && (
                                                <p className="text-[10px] text-slate-400 font-bold mt-1">
                                                    {log.from} <FiCornerUpRight className="inline mx-1" /> {log.to}
                                                </p>
                                            )}
                                        </div>
                                        <div className="text-[9px] font-black text-slate-400 text-right whitespace-nowrap ml-4">
                                            {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                            <span className="block">{new Date(log.timestamp).toLocaleDateString()}</span>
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
