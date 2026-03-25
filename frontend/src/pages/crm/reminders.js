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
        <span 
            className="px-2 py-0.5 rounded-full border text-[9px] font-black uppercase tracking-widest shadow-sm"
            style={{ 
                backgroundColor: status === 'COMPLETED' ? 'var(--success-light)' : 'var(--warning-light)',
                color: status === 'COMPLETED' ? 'var(--success)' : 'var(--warning)',
                borderColor: status === 'COMPLETED' ? 'var(--success-border)' : 'var(--warning-border)'
            }}
        >
            {status}
        </span>
    );

    const isOverdue = (date) => {
        return new Date(date) < new Date() && filters.status === 'PENDING';
    };

    const ViewToggle = () => (
        <div className="flex p-1 rounded-xl items-center" style={{ backgroundColor: 'var(--background)' }}>
            <button 
                onClick={() => setViewMode('card')}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all"
                style={{ 
                    backgroundColor: viewMode === 'card' ? 'var(--surface)' : 'transparent',
                    color: viewMode === 'card' ? 'var(--primary)' : 'var(--text-secondary)',
                    boxShadow: viewMode === 'card' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none'
                }}
            >
                Card
            </button>
            <button 
                onClick={() => setViewMode('grid')}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all"
                style={{ 
                    backgroundColor: viewMode === 'grid' ? 'var(--surface)' : 'transparent',
                    color: viewMode === 'grid' ? 'var(--primary)' : 'var(--text-secondary)',
                    boxShadow: viewMode === 'grid' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none'
                }}
            >
                Grid
            </button>
        </div>
    );

    const FilterSection = () => (
        <div className="p-4 rounded-xl border shadow-sm mb-6" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4 items-end">
                <div>
                    <label className="text-[10px] font-black uppercase tracking-widest mb-2 block" style={{ color: 'var(--text-secondary)' }}>From Date</label>
                    <input type="date" className="w-full border rounded-xl p-2.5 text-xs font-bold" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)' }} value={filters.fromDate} onChange={e => setFilters({ ...filters, fromDate: e.target.value })} />
                </div>
                <div>
                    <label className="text-[10px] font-black uppercase tracking-widest mb-2 block" style={{ color: 'var(--text-secondary)' }}>To Date</label>
                    <input type="date" className="w-full border rounded-xl p-2.5 text-xs font-bold" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)' }} value={filters.toDate} onChange={e => setFilters({ ...filters, toDate: e.target.value })} />
                </div>
                <div>
                    <label className="text-[10px] font-black uppercase tracking-widest mb-2 block" style={{ color: 'var(--text-secondary)' }}>Staff</label>
                    <select className="w-full border rounded-xl p-2.5 text-xs font-bold" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)' }} value={filters.staffId} onChange={e => setFilters({ ...filters, staffId: e.target.value })}>
                        <option value="">All Staff</option>
                        {staff.map(s => <option key={s.id} value={s.id}>{s.name || s.username}</option>)}
                    </select>
                </div>
                <div>
                    <label className="text-[10px] font-black uppercase tracking-widest mb-2 block" style={{ color: 'var(--text-secondary)' }}>Status</label>
                    <select className="w-full border rounded-xl p-2.5 text-xs font-bold" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)' }} value={filters.status} onChange={e => setFilters({ ...filters, status: e.target.value })}>
                        <option value="ALL">All Status</option>
                        <option value="PENDING">Pending</option>
                        <option value="COMPLETED">Completed</option>
                    </select>
                </div>
                <div className="flex gap-2">
                    <button onClick={() => setFilters({ fromDate: today, toDate: today, staffId: '', status: 'PENDING' })} className="flex-1 px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all" style={{ backgroundColor: 'var(--background)', color: 'var(--text-secondary)' }}>Reset</button>
                </div>
            </div>
        </div>
    );

    return (
        <div className={`p-6 w-full mx-auto max-w-full min-h-screen ${isFullScreen ? 'fixed inset-0 z-[1000] overflow-y-auto' : ''}`} style={{ backgroundColor: 'var(--background)' }}>
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                <div>
                    <h1 className="text-2xl font-black tracking-tight" style={{ color: 'var(--text-primary)' }}>Reminder Center</h1>
                    <p className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>Follow-up scheduling and action tracking</p>
                </div>
                <div className="flex items-center gap-3">
                    <button 
                        onClick={() => setIsFullScreen(!isFullScreen)}
                        className="p-3 border rounded-xl transition shadow-sm"
                        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
                    >
                        {isFullScreen ? <FiMinimize size={20} /> : <FiMaximize size={20} />}
                    </button>
                    <ViewToggle />
                    <button
                        onClick={() => setShowModal(true)}
                        className="btn shadow-lg text-white font-bold transition-all active:scale-95 px-6 py-2.5 rounded-xl border-none"
                        style={{ backgroundColor: 'var(--primary)' }}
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
                                    className={`rounded-[1.5rem] border shadow-sm transition-all overflow-hidden flex flex-col ${reminder.status === 'COMPLETED' ? 'opacity-75' : ''}`}
                                    style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                                >
                                    <div className="p-4 flex-1">
                                        <div className="flex justify-between items-start mb-3">
                                            <div className="flex items-center gap-3">
                                                <div 
                                                    className="w-10 h-10 rounded-2xl flex items-center justify-center text-white text-sm font-black shadow-lg"
                                                    style={{ backgroundColor: isOverdue(reminder.dueDate) ? 'var(--danger)' : 'var(--warning)' }}
                                                >
                                                    <FiBell />
                                                </div>
                                                <div className="min-w-0">
                                                    <h3 className={`font-black text-sm truncate tracking-tight ${reminder.status === 'COMPLETED' ? 'line-through opacity-50' : ''}`} style={{ color: 'var(--text-primary)' }}>{reminder.title}</h3>
                                                    <p className="text-[10px] font-bold uppercase tracking-widest truncate" style={{ color: 'var(--text-secondary)' }}>{reminder.customer?.name || 'Quick Reminder'}</p>
                                                </div>
                                            </div>
                                            <div className="flex flex-col items-end gap-1">
                                                <StatusBadge status={reminder.status} />
                                                {isOverdue(reminder.dueDate) && <span className="text-[8px] font-black uppercase tracking-tighter" style={{ color: 'var(--danger)' }}>Overdue</span>}
                                            </div>
                                        </div>

                                        <p className="text-xs font-medium line-clamp-2 p-2 rounded-xl border mb-4" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
                                            {reminder.description || 'No description provided.'}
                                        </p>

                                        <div className="space-y-2">
                                            <div className="flex items-center justify-between">
                                                <p className="text-[8px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>Assigned To</p>
                                                <p className="text-[10px] font-bold" style={{ color: 'var(--text-primary)' }}>{reminder.staff?.name || 'System'}</p>
                                            </div>
                                            <div className="flex items-center justify-between">
                                                <p className="text-[8px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>Due Date</p>
                                                <p className="text-[10px] font-bold" style={{ color: isOverdue(reminder.dueDate) ? 'var(--danger)' : 'var(--text-primary)' }}>
                                                    {new Date(reminder.dueDate).toLocaleDateString([], { day: '2-digit', month: 'short' })}
                                                </p>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="px-4 py-3 border-t flex items-center justify-between" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                                        <button 
                                            onClick={() => reminder.customerId && window.open(`/crm/customer-360/${reminder.customerId}`, '_blank')}
                                            disabled={!reminder.customerId}
                                            className="p-2 rounded-xl transition disabled:opacity-30 disabled:cursor-not-allowed"
                                            style={{ color: 'var(--info)' }}
                                            title="View 360"
                                        >
                                            <FiUser size={14} />
                                        </button>
                                        
                                        <button 
                                            onClick={() => handleToggleStatus(reminder)}
                                            className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 ${reminder.status === 'COMPLETED' ? '' : 'text-white shadow-lg active:scale-95'}`}
                                            style={reminder.status === 'COMPLETED' 
                                                ? { backgroundColor: 'var(--border)', color: 'var(--text-secondary)' }
                                                : { backgroundColor: 'var(--primary)' }
                                            }
                                        >
                                            {reminder.status === 'COMPLETED' ? 'Re-open' : <><FiCheckCircle /> Complete</>}
                                        </button>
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
                                            <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>Reminder</th>
                                            <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>Customer</th>
                                            <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>Assigned Staff</th>
                                            <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>Due Date</th>
                                            <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>Status</th>
                                            <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-right" style={{ color: 'var(--text-secondary)' }}>Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
                                        {reminders.map(reminder => (
                                            <tr key={reminder.id} className="transition-colors group hover:bg-[var(--background)]">
                                                <td className="px-6 py-4">
                                                    <div className={`font-bold ${reminder.status === 'COMPLETED' ? 'line-through opacity-50' : ''}`} style={{ color: 'var(--text-primary)' }}>{reminder.title}</div>
                                                    <div className="text-[10px] truncate max-w-[200px]" style={{ color: 'var(--text-secondary)' }}>{reminder.description}</div>
                                                </td>
                                                <td className="px-6 py-4 text-sm font-bold" style={{ color: 'var(--text-secondary)' }}>{reminder.customer?.name || 'N/A'}</td>
                                                <td className="px-6 py-4 text-sm font-bold" style={{ color: 'var(--text-secondary)' }}>{reminder.staff?.name || 'System'}</td>
                                                <td className="px-6 py-4">
                                                    <div className={`text-sm font-bold ${isOverdue(reminder.dueDate) ? 'text-[var(--danger)]' : 'text-[var(--text-secondary)]'}`}>
                                                        {new Date(reminder.dueDate).toLocaleDateString()}
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4"><StatusBadge status={reminder.status} /></td>
                                                <td className="px-6 py-4 text-right">
                                                    <div className="flex justify-end gap-2">
                                                        <button 
                                                            onClick={() => handleToggleStatus(reminder)}
                                                            className="p-2 rounded-xl transition hover:bg-[var(--background)]"
                                                            style={{ color: reminder.status === 'COMPLETED' ? 'var(--warning)' : 'var(--success)' }}
                                                        >
                                                            {reminder.status === 'COMPLETED' ? <FiClock size={16} /> : <FiCheckCircle size={16} />}
                                                        </button>
                                                        {reminder.customerId && (
                                                            <button 
                                                                onClick={() => window.open(`/crm/customer-360/${reminder.customerId}`, '_blank')}
                                                                className="p-2 rounded-xl"
                                                                style={{ color: 'var(--info)' }}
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
                            <FiBell className="mx-auto text-7xl mb-6 opacity-10" style={{ color: 'var(--text-primary)' }} />
                            <p className="font-black uppercase tracking-[0.3em]" style={{ color: 'var(--text-secondary)', opacity: 0.5 }}>No target reminders found</p>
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
                            className="rounded-[3rem] shadow-2xl w-full max-w-xl overflow-hidden border"
                            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                        >
                            <div className="p-10 border-b flex justify-between items-center" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                                <div>
                                    <h2 className="text-3xl font-black tracking-tight" style={{ color: 'var(--text-primary)' }}>Schedule Action</h2>
                                    <p className="text-[10px] font-black uppercase tracking-widest mt-1" style={{ color: 'var(--warning)' }}>Set a new follow-up reminder</p>
                                </div>
                                <button onClick={() => setShowModal(false)} className="w-12 h-12 rounded-2xl flex items-center justify-center transition-all shadow-sm font-black border" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
                                    X
                                </button>
                            </div>
                            
                            <form onSubmit={handleSubmit} className="p-10 space-y-8">
                                <div className="space-y-6">
                                    <div>
                                        <label className="text-[10px] font-black uppercase tracking-[0.2em] mb-2 block" style={{ color: 'var(--text-secondary)' }}>Quick Title</label>
                                        <input 
                                            required 
                                            className="w-full border rounded-2xl p-4 font-bold focus:outline-none focus:ring-4 transition-all"
                                            style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)', '--tw-ring-color': 'var(--warning-light)' }}
                                            placeholder="e.g. Call for collection"
                                            value={form.title}
                                            onChange={e => setForm({ ...form, title: e.target.value })}
                                        />
                                    </div>

                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="text-[10px] font-black uppercase tracking-[0.2em] mb-2 block" style={{ color: 'var(--text-secondary)' }}>Due Date</label>
                                            <input 
                                                required 
                                                type="date"
                                                className="w-full border rounded-2xl p-4 font-bold text-sm"
                                                style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                                                value={form.dueDate}
                                                onChange={e => setForm({ ...form, dueDate: e.target.value })}
                                            />
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-black uppercase tracking-[0.2em] mb-2 block" style={{ color: 'var(--text-secondary)' }}>Assigned Staff</label>
                                            <select 
                                                required 
                                                className="w-full border rounded-2xl p-4 font-bold text-sm"
                                                style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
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
                                        <label className="text-[10px] font-black uppercase tracking-[0.2em] mb-2 block" style={{ color: 'var(--text-secondary)' }}>Related Customer</label>
                                        <select 
                                            className="w-full border rounded-2xl p-4 font-bold"
                                            style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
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
                                        <label className="text-[10px] font-black uppercase tracking-[0.2em] mb-2 block" style={{ color: 'var(--text-secondary)' }}>Brief Description</label>
                                        <textarea 
                                            className="w-full border rounded-2xl p-4 font-bold h-24"
                                            style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                                            placeholder="Add context to the reminder..."
                                            value={form.description}
                                            onChange={e => setForm({ ...form, description: e.target.value })}
                                        />
                                    </div>
                                </div>

                                <button 
                                    type="submit" 
                                    className="w-full py-6 text-white rounded-[1.5rem] font-black uppercase text-xs tracking-[0.3em] shadow-2xl transition-all active:scale-95 border-none"
                                    style={{ backgroundColor: 'var(--primary)', boxShadow: `0 10px 15px -3px var(--primary-light)` }}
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
