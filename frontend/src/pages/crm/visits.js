import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { FiPlus, FiUser, FiCalendar, FiClock, FiCheckCircle, FiXCircle } from 'react-icons/fi';
import { useTheme } from '@/context/ThemeContext';

export default function CRMVisits() {
    const [visits, setVisits] = useState([]);
    const [loading, setLoading] = useState(true);
    const [customers, setCustomers] = useState([]);
    const [users, setUsers] = useState([]);
    const { theme } = useTheme();
    const [showModal, setShowModal] = useState(false);
    const [form, setForm] = useState({ 
        customerId: '', 
        visitorName: '', 
        visitorPhone: '', 
        purpose: '', 
        status: 'PENDING', 
        notes: '', 
        assignedTo: '' 
    });
    const [editingId, setEditingId] = useState(null);

    useEffect(() => {
        fetchVisits();
        fetchCustomers();
        fetchUsers();
    }, []);

    const fetchVisits = async () => {
        try {
            const res = await api.get('/crm/visits');
            setVisits(res.data);
        } catch (err) { console.error(err); }
        finally { setLoading(false); }
    };

    const fetchCustomers = async () => {
        try {
            const res = await api.get('/customers');
            setCustomers(res.data);
        } catch (err) { console.error(err); }
    }

    const fetchUsers = async () => {
        try {
            const res = await api.get('/users');
            setUsers(res.data);
        } catch (err) { console.error(err); }
    }

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            if (editingId) {
                await api.put(`/crm/visits/${editingId}`, form);
                toast.success("Visit updated");
            } else {
                await api.post('/crm/visits', form);
                toast.success("Visit logged");
            }
            setShowModal(false);
            setEditingId(null);
            setForm({ customerId: '', visitorName: '', visitorPhone: '', purpose: '', status: 'PENDING', notes: '', assignedTo: '' });
            fetchVisits();
        } catch (err) {
            toast.error("Failed to save visit");
        }
    };

    const handleEdit = (visit) => {
        setForm({
            customerId: visit.customerId || '',
            visitorName: visit.visitorName || '',
            visitorPhone: visit.visitorPhone || '',
            purpose: visit.purpose || '',
            status: visit.status,
            notes: visit.notes || '',
            assignedTo: visit.assignedTo || ''
        });
        setEditingId(visit.id);
        setShowModal(true);
    };

    const updateStatus = async (id, newStatus) => {
        try {
            await api.put(`/crm/visits/${id}`, { status: newStatus });
            toast.success(`Status updated to ${newStatus}`);
            fetchVisits();
        } catch (err) {
            toast.error("Failed to update status");
        }
    }

    const statusColors = {
        'PENDING': 'bg-amber-100 text-amber-800',
        'COMPLETED': 'bg-emerald-100 text-emerald-800',
        'CANCELLED': 'bg-slate-100 text-slate-800'
    };

    return (
        <div className="p-8 w-full mx-auto">
            <div className="flex justify-between items-center mb-8">
                <div>
                    <h1 className="text-3xl font-black text-slate-800 tracking-tight">Visit Management</h1>
                    <p className="text-slate-500 mt-1 font-medium">Track walk-ins and appointments</p>
                </div>
                <button
                    onClick={() => {
                        setEditingId(null);
                        setForm({ customerId: '', visitorName: '', visitorPhone: '', purpose: '', status: 'PENDING', notes: '', assignedTo: '' });
                        setShowModal(true);
                    }}
                    className="flex items-center gap-2 text-white px-5 py-3 rounded-xl font-bold transition shadow-lg active:scale-95"
                    style={{ backgroundColor: theme.primaryColor, boxShadow: `0 10px 15px -3px ${theme.primaryColor}33` }}
                >
                    <FiPlus /> Log New Visit
                </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {visits.map(visit => (
                    <div key={visit.id} className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
                        <div className="flex justify-between items-start mb-4">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-2xl flex items-center justify-center font-bold text-lg" style={{ backgroundColor: `${theme.primaryColor}1a`, color: theme.primaryColor }}>
                                    {(visit.visitorName || visit.customer?.name)?.[0] || 'V'}
                                </div>
                                <div>
                                    <h3 className="font-bold text-slate-800">{visit.visitorName || visit.customer?.name}</h3>
                                    <p className="text-xs text-slate-400 font-medium">{visit.visitorPhone || visit.customer?.phone}</p>
                                </div>
                            </div>
                            <span className={`px-2 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${statusColors[visit.status]}`}>
                                {visit.status}
                            </span>
                        </div>

                        <div className="space-y-3 mb-6">
                            <div className="flex items-center gap-2 text-xs text-slate-600 font-medium">
                                <FiClock className="text-slate-400" />
                                {new Date(visit.createdAt).toLocaleString()}
                            </div>
                            <div className="flex items-center gap-2 text-xs text-slate-600 font-medium">
                                <FiCalendar className="text-slate-400" />
                                Purpose: {visit.purpose}
                            </div>
                            {visit.notes && (
                                <p className="text-xs text-slate-500 bg-slate-50 p-3 rounded-xl italic">"{visit.notes}"</p>
                            )}
                        </div>

                        <div className="flex justify-between items-center pt-4 border-t border-slate-100">
                            <div className="flex gap-2">
                                {visit.status === 'PENDING' && (
                                    <>
                                        <button onClick={() => updateStatus(visit.id, 'COMPLETED')} className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-lg transition" title="Complete">
                                            <FiCheckCircle size={18} />
                                        </button>
                                        <button onClick={() => updateStatus(visit.id, 'CANCELLED')} className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg transition" title="Cancel">
                                            <FiXCircle size={18} />
                                        </button>
                                    </>
                                )}
                            </div>
                            <button onClick={() => handleEdit(visit)} className="text-xs font-bold text-slate-400 hover:text-slate-600 underline">
                                Edit Details
                            </button>
                        </div>
                    </div>
                ))}
                {visits.length === 0 && !loading && (
                    <div className="col-span-full py-20 bg-slate-50 rounded-3xl border-2 border-dashed border-slate-200 text-center text-slate-400 font-bold">
                        No visits recorded yet.
                    </div>
                )}
            </div>

            {/* Modal */}
            {showModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
                    <div className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-lg overflow-hidden">
                        <div className="p-8 border-b border-slate-100 bg-slate-50 flex justify-between items-center">
                            <h2 className="text-2xl font-black text-slate-800 italic uppercase tracking-tighter">
                                {editingId ? 'Edit Visit' : 'Log Visit'}
                            </h2>
                            <button onClick={() => setShowModal(false)} className="w-10 h-10 rounded-full bg-white shadow-sm flex items-center justify-center text-slate-400 hover:text-slate-600 transition">×</button>
                        </div>
                        <form onSubmit={handleSubmit} className="p-8 space-y-5">
                            <div>
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1">Existing Customer (Record Link)</label>
                                <select className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-primary/10 transition-all font-bold text-slate-700" value={form.customerId} onChange={e => setForm({ ...form, customerId: e.target.value })}>
                                    <option value="">New / Anonymous Visitor</option>
                                    {customers.map(c => (
                                        <option key={c.id} value={c.id}>{c.name} ({c.phone})</option>
                                    ))}
                                </select>
                            </div>

                            {!form.customerId && (
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1">Visitor Name</label>
                                        <input required className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-primary/10 transition-all font-bold text-slate-700" value={form.visitorName} onChange={e => setForm({ ...form, visitorName: e.target.value })} placeholder="Full Name" />
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1">Visitor Phone</label>
                                        <input required className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-primary/10 transition-all font-bold text-slate-700" value={form.visitorPhone} onChange={e => setForm({ ...form, visitorPhone: e.target.value })} placeholder="Phone Number" />
                                    </div>
                                </div>
                            )}

                            <div>
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1">Purpose of Visit</label>
                                <input required className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-primary/10 transition-all font-bold text-slate-700" value={form.purpose} onChange={e => setForm({ ...form, purpose: e.target.value })} placeholder="e.g. Bangles Purchase, Repair" />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1">Staff Attended</label>
                                    <select className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-primary/10 transition-all font-bold text-slate-700" value={form.assignedTo} onChange={e => setForm({ ...form, assignedTo: e.target.value })}>
                                        <option value="">Select Staff</option>
                                        {users.map(u => (
                                            <option key={u.id} value={u.id}>{u.name || u.username}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1">Initial Status</label>
                                    <select className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-primary/10 transition-all font-bold text-slate-700 font-bold" value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}>
                                        <option value="PENDING">Pending</option>
                                        <option value="COMPLETED">Completed</option>
                                        <option value="CANCELLED">Cancelled</option>
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1">Notes</label>
                                <textarea className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-primary/10 transition-all font-bold text-slate-700 h-24" value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} placeholder="Details about the visit..."></textarea>
                            </div>

                            <button type="submit" className="w-full text-white py-5 rounded-[1.5rem] font-black text-xs uppercase tracking-[0.2em] transition-all shadow-xl active:scale-[0.98] mt-2" style={{ backgroundColor: theme.primaryColor, boxShadow: `0 20px 25px -5px ${theme.primaryColor}33` }}>
                                {editingId ? 'Update Log' : 'Save Visit Entry'}
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
