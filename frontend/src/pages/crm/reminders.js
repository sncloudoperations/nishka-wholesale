import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { FiBell, FiCalendar, FiUser, FiCheckCircle, FiClock, FiPlus, FiFilter, FiSearch, FiAlertCircle } from 'react-icons/fi';
import { useTheme } from '@/context/ThemeContext';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'react-toastify';

export default function ReminderCenter() {
    const { theme } = useTheme();
    const [reminders, setReminders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('PENDING');
    const [showModal, setShowModal] = useState(false);
    const [customers, setCustomers] = useState([]);
    const [staff, setStaff] = useState([]);
    const [form, setForm] = useState({
        title: '',
        description: '',
        dueDate: '',
        customerId: '',
        staffId: '',
        status: 'PENDING'
    });

    useEffect(() => {
        fetchReminders();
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
        } catch (err) { console.error(err); }
    };

    const fetchReminders = async () => {
        try {
            const res = await api.get('/crm/reminders');
            setReminders(res.data);
        } catch (err) {
            toast.error('Failed to fetch reminders');
        } finally {
            setLoading(false);
        }
    };

    const handleToggleStatus = async (reminder) => {
        const newStatus = reminder.status === 'PENDING' ? 'COMPLETED' : 'PENDING';
        try {
            await api.put(`/crm/reminders/${reminder.id}`, { status: newStatus });
            toast.success(`Marked as ${newStatus.toLowerCase()}`);
            fetchReminders();
        } catch (err) {
            toast.error('Update failed');
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            await api.post('/crm/reminders', {
                ...form,
                customerId: form.customerId ? parseInt(form.customerId) : null,
                staffId: form.staffId ? parseInt(form.staffId) : null
            });
            toast.success('Reminder scheduled');
            setShowModal(false);
            setForm({ title: '', description: '', dueDate: '', customerId: '', staffId: '', status: 'PENDING' });
            fetchReminders();
        } catch (err) {
            toast.error('Failed to schedule reminder');
        }
    };

    const filtered = reminders.filter(r => filter === 'ALL' || r.status === filter);

    const isOverdue = (date) => {
        return new Date(date) < new Date() && filter === 'PENDING';
    };

    return (
        <div className="p-8 w-full max-w-[1920px] mx-auto min-h-screen bg-[#f8fafc]">
            <header className="mb-12 flex flex-col md:flex-row md:items-end justify-between gap-6">
                <div>
                    <div className="flex items-center gap-3 mb-2">
                        <div className="w-10 h-10 rounded-2xl bg-amber-100 flex items-center justify-center text-amber-600">
                            <FiBell className="text-xl" />
                        </div>
                        <span className="text-[10px] font-black text-amber-600 uppercase tracking-[0.4em]">Action Center</span>
                    </div>
                    <h1 className="text-5xl font-black text-slate-900 tracking-tightest mb-4">
                        Reminder <span className="text-amber-500 italic font-light">Hub</span>
                    </h1>
                    <p className="text-slate-400 font-bold text-xs uppercase tracking-widest max-w-2xl">
                        Intelligent follow-up scheduling and notification system to ensure zero customer touchpoint leakage.
                    </p>
                </div>
                
                <div className="flex gap-2 p-1.5 bg-white rounded-2xl shadow-xl shadow-slate-200/50 border border-slate-100">
                    {['PENDING', 'COMPLETED', 'ALL'].map(f => (
                        <button
                            key={f}
                            onClick={() => setFilter(f)}
                            className={`px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${filter === f ? 'bg-amber-500 text-white shadow-lg shadow-amber-200' : 'text-slate-400 hover:bg-slate-50'}`}
                        >
                            {f}
                        </button>
                    ))}
                </div>

                <button 
                    onClick={() => setShowModal(true)}
                    className="flex items-center gap-3 px-8 py-4 bg-slate-900 border border-slate-800 text-white rounded-[1.5rem] font-black uppercase text-[10px] tracking-widest hover:bg-amber-500 hover:border-amber-400 transition-all shadow-xl active:scale-95"
                >
                    <FiPlus /> New Reminder
                </button>
            </header>

            {loading ? (
                <div className="py-20 text-center font-black text-slate-300 uppercase tracking-widest animate-pulse">Syncing Scheduled Follow-ups...</div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                    <AnimatePresence>
                        {filtered.map((reminder, idx) => (
                            <motion.div
                                key={reminder.id}
                                initial={{ opacity: 0, scale: 0.95 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.95 }}
                                transition={{ delay: idx * 0.05 }}
                                className={`bg-white rounded-[2.5rem] p-8 border border-slate-100 shadow-xl shadow-slate-200/40 relative overflow-hidden group hover:border-amber-200 transition-all ${reminder.status === 'COMPLETED' ? 'opacity-60' : ''}`}
                            >
                                <div className={`absolute top-0 right-0 w-24 h-24 rounded-full -mr-12 -mt-12 blur-2xl transition-all ${isOverdue(reminder.dueDate) ? 'bg-rose-500/10' : 'bg-amber-500/10'}`}></div>
                                
                                <div className="flex justify-between items-start mb-6">
                                    <div className={`p-3 rounded-2xl ${isOverdue(reminder.dueDate) ? 'bg-rose-50 text-rose-500' : 'bg-amber-50 text-amber-500'}`}>
                                        {isOverdue(reminder.dueDate) ? <FiAlertCircle size={20} /> : <FiClock size={20} />}
                                    </div>
                                    <button 
                                        onClick={() => handleToggleStatus(reminder)}
                                        className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${reminder.status === 'COMPLETED' ? 'bg-emerald-500 text-white' : 'bg-slate-50 text-slate-300 hover:text-emerald-500 hover:bg-emerald-50 shadow-inner'}`}
                                    >
                                        <FiCheckCircle size={20} />
                                    </button>
                                </div>

                                <div className="mb-6">
                                    <h3 className={`font-black text-xl tracking-tight leading-tight mb-2 ${reminder.status === 'COMPLETED' ? 'line-through text-slate-400' : 'text-slate-900'}`}>{reminder.title}</h3>
                                    <p className="text-slate-500 font-bold text-sm line-clamp-2">{reminder.description || 'Quick follow-up reminder for assigned staff.'}</p>
                                </div>

                                <div className="flex flex-col gap-4 pt-6 border-t border-slate-50">
                                    <div className="flex items-center gap-3">
                                        <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
                                            <FiUser size={14} />
                                        </div>
                                        <div>
                                            <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Customer</p>
                                            <p className="text-xs font-black text-slate-700">{reminder.customer?.name || 'Unassigned Customer'}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <div className={`w-8 h-8 rounded-full flex items-center justify-center ${isOverdue(reminder.dueDate) ? 'bg-rose-50 text-rose-500' : 'bg-slate-100 text-slate-400'}`}>
                                            <FiCalendar size={14} />
                                        </div>
                                        <div>
                                            <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Due Date</p>
                                            <p className={`text-xs font-black ${isOverdue(reminder.dueDate) ? 'text-rose-500' : 'text-slate-700'}`}>
                                                {new Date(reminder.dueDate).toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' })}
                                                {isOverdue(reminder.dueDate) && <span className="ml-2 text-[9px] uppercase tracking-tighter">Overdue</span>}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </motion.div>
                        ))}
                    </AnimatePresence>
                    {!loading && filtered.length === 0 && (
                        <div className="col-span-full py-40 text-center">
                            <FiBell className="mx-auto text-7xl text-slate-100 mb-6" />
                            <p className="font-black text-slate-300 uppercase tracking-[0.3em]">No {filter.toLowerCase()} reminders</p>
                        </div>
                    )}
                </div>
            )}

            {/* Modal */}
            <AnimatePresence>
                {showModal && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm px-4">
                        <motion.div 
                            initial={{ opacity: 0, scale: 0.9, y: 30 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            className="bg-white rounded-[3rem] shadow-2xl w-full max-w-xl overflow-hidden border border-slate-100"
                        >
                            <div className="p-10 border-b border-slate-100 bg-amber-50/30 flex justify-between items-center">
                                <div>
                                    <h2 className="text-3xl font-black text-slate-900 tracking-tight">Schedule Action</h2>
                                    <p className="text-[10px] font-black text-amber-600 uppercase tracking-widest mt-1">Set a new follow-up reminder</p>
                                </div>
                                <button onClick={() => setShowModal(false)} className="w-12 h-12 rounded-2xl bg-white border border-slate-100 flex items-center justify-center text-slate-400 hover:text-rose-500 transition-all shadow-sm font-black">
                                    X
                                </button>
                            </div>
                            
                            <form onSubmit={handleSubmit} className="p-10 space-y-8">
                                <div className="space-y-6">
                                    <div>
                                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-2 block">Quick Title</label>
                                        <input 
                                            required 
                                            className="w-full bg-slate-50 border border-slate-100 rounded-2xl p-4 font-bold text-slate-700 focus:outline-none focus:ring-4 focus:ring-amber-500/5 transition-all"
                                            placeholder="e.g. Call for collection"
                                            value={form.title}
                                            onChange={e => setForm({ ...form, title: e.target.value })}
                                        />
                                    </div>

                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-2 block">Due Date</label>
                                            <input 
                                                required 
                                                type="date"
                                                className="w-full bg-slate-50 border border-slate-100 rounded-2xl p-4 font-bold text-slate-700 text-sm"
                                                value={form.dueDate}
                                                onChange={e => setForm({ ...form, dueDate: e.target.value })}
                                            />
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-2 block">Assigned Staff</label>
                                            <select 
                                                required 
                                                className="w-full bg-slate-50 border border-slate-100 rounded-2xl p-4 font-bold text-slate-700 text-sm"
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
                                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-2 block">Related Customer</label>
                                        <select 
                                            className="w-full bg-slate-50 border border-slate-100 rounded-2xl p-4 font-bold text-slate-700"
                                            value={form.customerId}
                                            onChange={e => setForm({ ...form, customerId: e.target.value })}
                                        >
                                            <option value="">No customer linked</option>
                                            {customers.map(c => (
                                                <option key={c.id} value={c.id}>{c.name} ({c.phone})</option>
                                            ))}
                                        </select>
                                    </div>

                                    <div>
                                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-2 block">Brief Description</label>
                                        <textarea 
                                            className="w-full bg-slate-50 border border-slate-100 rounded-2xl p-4 font-bold text-slate-700 h-24"
                                            placeholder="Add context to the reminder..."
                                            value={form.description}
                                            onChange={e => setForm({ ...form, description: e.target.value })}
                                        />
                                    </div>
                                </div>

                                <button 
                                    type="submit" 
                                    className="w-full py-6 bg-slate-900 text-white rounded-[1.5rem] font-black uppercase text-xs tracking-[0.3em] shadow-2xl shadow-slate-900/40 hover:bg-amber-500 transition-all active:scale-95"
                                >
                                    Activate Reminder
                                </button>
                            </form>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
}
