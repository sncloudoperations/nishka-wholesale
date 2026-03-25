import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { 
    FiBell, FiCalendar, FiUser, FiCheckCircle, FiClock, FiPlus, FiFilter, FiSearch, FiAlertCircle,
    FiMaximize, FiMinimize
} from 'react-icons/fi';
import { useTheme } from '@/context/ThemeContext';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'react-toastify';

export default function ReminderCenter() {
    const { theme } = useTheme();
    const [reminders, setReminders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [viewMode, setViewMode] = useState('card');
    const [isFullScreen, setIsFullScreen] = useState(false);
    
    const today = new Date().toISOString().split('T')[0];
    const [filters, setFilters] = useState({
        fromDate: today,
        toDate: today,
        staffId: '',
        status: 'PENDING'
    });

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
        const savedView = localStorage.getItem('reminderViewMode');
        if (savedView) setViewMode(savedView);
        fetchMetadata();
    }, []);

    useEffect(() => {
        fetchReminders();
    }, [filters]);

    useEffect(() => {
        localStorage.setItem('reminderViewMode', viewMode);
    }, [viewMode]);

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
            setLoading(true);
            const res = await api.get('/crm/reminders', { params: filters });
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

    const StatusBadge = ({ status }) => (
        <span className={`px-2 py-0.5 rounded-full border text-[9px] font-black uppercase tracking-widest shadow-sm ${status === 'COMPLETED' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 'bg-amber-50 text-amber-600 border-amber-100'}`}>
            {status}
        </span>
    );

    const isOverdue = (date) => {
        return new Date(date) < new Date() && filters.status === 'PENDING';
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
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4 items-end">
                <div>
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">From Date</label>
                    <input type="date" className="w-full bg-slate-50 border border-slate-100 rounded-xl p-2.5 text-xs font-bold" value={filters.fromDate} onChange={e => setFilters({ ...filters, fromDate: e.target.value })} />
                </div>
                <div>
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">To Date</label>
                    <input type="date" className="w-full bg-slate-50 border border-slate-100 rounded-xl p-2.5 text-xs font-bold" value={filters.toDate} onChange={e => setFilters({ ...filters, toDate: e.target.value })} />
                </div>
                <div>
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Staff</label>
                    <select className="w-full bg-slate-50 border border-slate-100 rounded-xl p-2.5 text-xs font-bold" value={filters.staffId} onChange={e => setFilters({ ...filters, staffId: e.target.value })}>
                        <option value="">All Staff</option>
                        {staff.map(s => <option key={s.id} value={s.id}>{s.name || s.username}</option>)}
                    </select>
                </div>
                <div>
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Status</label>
                    <select className="w-full bg-slate-50 border border-slate-100 rounded-xl p-2.5 text-xs font-bold" value={filters.status} onChange={e => setFilters({ ...filters, status: e.target.value })}>
                        <option value="ALL">All Status</option>
                        <option value="PENDING">Pending</option>
                        <option value="COMPLETED">Completed</option>
                    </select>
                </div>
                <div className="flex gap-2">
                    <button onClick={() => setFilters({ fromDate: today, toDate: today, staffId: '', status: 'PENDING' })} className="flex-1 px-4 py-2.5 bg-slate-50 text-slate-400 hover:bg-slate-100 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all">Reset</button>
                </div>
            </div>
        </div>
    );

    return (
        <div className={`p-6 w-full mx-auto max-w-full bg-slate-50 min-h-screen ${isFullScreen ? 'fixed inset-0 z-[1000] overflow-y-auto' : ''}`}>
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                <div>
                    <h1 className="text-2xl font-black text-slate-800 tracking-tight">Reminder Center</h1>
                    <p className="text-slate-500 text-sm font-medium">Follow-up scheduling and action tracking</p>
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
                        <FiPlus size={18} /> New Reminder
                    </button>
                </div>
            </div>

            <FilterSection />

            {loading ? (
                <div className="py-20 text-center font-black text-slate-300 uppercase tracking-widest animate-pulse">Syncing reminders...</div>
            ) : (
                <>
                    {viewMode === 'card' ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                            {reminders.map((reminder, idx) => (
                                <motion.div
                                    key={reminder.id}
                                    initial={{ opacity: 0, scale: 0.95 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    className={`bg-white rounded-[1.5rem] border border-slate-100 shadow-sm hover:shadow-md transition-all overflow-hidden flex flex-col ${reminder.status === 'COMPLETED' ? 'opacity-75' : ''}`}
                                >
                                    <div className="p-4 flex-1">
                                        <div className="flex justify-between items-start mb-3">
                                            <div className="flex items-center gap-3">
                                                <div className={`w-10 h-10 rounded-2xl flex items-center justify-center text-white text-sm font-black shadow-lg ${isOverdue(reminder.dueDate) ? 'bg-rose-500' : 'bg-amber-500'}`}>
                                                    <FiBell />
                                                </div>
                                                <div className="min-w-0">
                                                    <h3 className={`font-black text-slate-900 text-sm truncate tracking-tight ${reminder.status === 'COMPLETED' ? 'line-through' : ''}`}>{reminder.title}</h3>
                                                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest truncate">{reminder.customer?.name || 'Quick Reminder'}</p>
                                                </div>
                                            </div>
                                            <div className="flex flex-col items-end gap-1">
                                                <StatusBadge status={reminder.status} />
                                                {isOverdue(reminder.dueDate) && <span className="text-[8px] font-black text-rose-500 uppercase tracking-tighter">Overdue</span>}
                                            </div>
                                        </div>

                                        <p className="text-xs text-slate-600 font-medium line-clamp-2 bg-slate-50 p-2 rounded-xl border border-slate-100 mb-4">
                                            {reminder.description || 'No description provided.'}
                                        </p>

                                        <div className="space-y-2">
                                            <div className="flex items-center justify-between">
                                                <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Assigned To</p>
                                                <p className="text-[10px] font-bold text-slate-700">{reminder.staff?.name || 'System'}</p>
                                            </div>
                                            <div className="flex items-center justify-between">
                                                <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Due Date</p>
                                                <p className={`text-[10px] font-bold ${isOverdue(reminder.dueDate) ? 'text-rose-500' : 'text-slate-700'}`}>
                                                    {new Date(reminder.dueDate).toLocaleDateString([], { day: '2-digit', month: 'short' })}
                                                </p>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="px-4 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
                                        <button 
                                            onClick={() => reminder.customerId && window.open(`/crm/customer-360/${reminder.customerId}`, '_blank')}
                                            disabled={!reminder.customerId}
                                            className={`p-2 rounded-xl transition ${reminder.customerId ? 'text-blue-500 hover:bg-blue-50' : 'text-slate-200 cursor-not-allowed'}`}
                                            title="View 360"
                                        >
                                            <FiUser size={14} />
                                        </button>
                                        
                                        <button 
                                            onClick={() => handleToggleStatus(reminder)}
                                            className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 ${reminder.status === 'COMPLETED' ? 'bg-slate-200 text-slate-500' : 'bg-slate-900 text-white shadow-lg active:scale-95'}`}
                                        >
                                            {reminder.status === 'COMPLETED' ? 'Re-open' : <><FiCheckCircle /> Complete</>}
                                        </button>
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
                                            <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Reminder</th>
                                            <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Customer</th>
                                            <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Assigned Staff</th>
                                            <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Due Date</th>
                                            <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Status</th>
                                            <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-50">
                                        {reminders.map(reminder => (
                                            <tr key={reminder.id} className="hover:bg-slate-50/50 transition-colors group">
                                                <td className="px-6 py-4">
                                                    <div className={`font-bold text-slate-800 ${reminder.status === 'COMPLETED' ? 'line-through opacity-50' : ''}`}>{reminder.title}</div>
                                                    <div className="text-[10px] text-slate-400 truncate max-w-[200px]">{reminder.description}</div>
                                                </td>
                                                <td className="px-6 py-4 text-sm font-bold text-slate-600">{reminder.customer?.name || 'N/A'}</td>
                                                <td className="px-6 py-4 text-sm font-bold text-slate-600">{reminder.staff?.name || 'System'}</td>
                                                <td className="px-6 py-4">
                                                    <div className={`text-sm font-bold ${isOverdue(reminder.dueDate) ? 'text-rose-500' : 'text-slate-600'}`}>
                                                        {new Date(reminder.dueDate).toLocaleDateString()}
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4"><StatusBadge status={reminder.status} /></td>
                                                <td className="px-6 py-4 text-right">
                                                    <div className="flex justify-end gap-2">
                                                        <button 
                                                            onClick={() => handleToggleStatus(reminder)}
                                                            className={`p-2 rounded-xl transition ${reminder.status === 'COMPLETED' ? 'text-amber-500 hover:bg-amber-50' : 'text-emerald-500 hover:bg-emerald-50'}`}
                                                        >
                                                            {reminder.status === 'COMPLETED' ? <FiClock size={16} /> : <FiCheckCircle size={16} />}
                                                        </button>
                                                        {reminder.customerId && (
                                                            <button 
                                                                onClick={() => window.open(`/crm/customer-360/${reminder.customerId}`, '_blank')}
                                                                className="p-2 text-blue-400 hover:text-blue-600 rounded-xl"
                                                            >
                                                                <FiUser size={16} />
                                                            </button>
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
                    
                    {reminders.length === 0 && (
                        <div className="py-40 text-center">
                            <FiBell className="mx-auto text-7xl text-slate-100 mb-6" />
                            <p className="font-black text-slate-300 uppercase tracking-[0.3em]">No target reminders found</p>
                        </div>
                    )}
                </>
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
