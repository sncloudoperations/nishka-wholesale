import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { FiPlus, FiCheckCircle, FiCircle, FiCalendar, FiUser, FiLink } from 'react-icons/fi';
import { useTheme } from '@/context/ThemeContext';

export default function CRMTasks() {
    const [tasks, setTasks] = useState([]);
    const [loading, setLoading] = useState(true);
    const [leads, setLeads] = useState([]);
    const [deals, setDeals] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [visits, setVisits] = useState([]);
    const [users, setUsers] = useState([]);
    const { theme } = useTheme();
    const [showModal, setShowModal] = useState(false);
    const [form, setForm] = useState({ title: '', dueDate: '', priority: 'MEDIUM', description: '', leadId: '', dealId: '', customerId: '', visitId: '', reminderDate: '', assignedTo: '', status: 'PENDING' });
    const [editingId, setEditingId] = useState(null);

    useEffect(() => {
        fetchTasks();
        fetchLeads();
        fetchDeals();
        fetchCustomers();
        fetchVisits();
        fetchUsers();
    }, []);

    const fetchTasks = async () => {
        try {
            const res = await api.get('/crm/tasks');
            setTasks(res.data);
        } catch (err) { console.error(err); }
        finally { setLoading(false); }
    };

    const fetchLeads = async () => {
        try {
            const res = await api.get('/crm/leads');
            setLeads(res.data);
        } catch (err) { console.error(err); }
    }

    const fetchDeals = async () => {
        try {
            const res = await api.get('/crm/deals');
            setDeals(res.data);
        } catch (err) { console.error(err); }
    }

    const fetchUsers = async () => {
        try {
            const res = await api.get('/users');
            setUsers(res.data);
        } catch (err) { console.error(err); }
    }

    const fetchCustomers = async () => {
        try {
            const res = await api.get('/customers');
            setCustomers(res.data);
        } catch (err) { console.error(err); }
    }

    const fetchVisits = async () => {
        try {
            const res = await api.get('/crm/visits');
            setVisits(res.data);
        } catch (err) { console.error(err); }
    }

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            if (editingId) {
                await api.put(`/crm/tasks/${editingId}`, form);
                toast.success("Task updated");
            } else {
                await api.post('/crm/tasks', form);
                toast.success("Task created");
            }
            setShowModal(false);
            setEditingId(null);
            setForm({ title: '', dueDate: '', priority: 'MEDIUM', description: '', leadId: '', dealId: '', customerId: '', visitId: '', reminderDate: '', assignedTo: '', status: 'PENDING' });
            fetchTasks();
        } catch (err) {
            toast.error("Failed to save task");
        }
    };

    const handleEdit = (task) => {
        setForm({
            title: task.title,
            dueDate: task.dueDate ? new Date(task.dueDate).toISOString().split('T')[0] : '',
            priority: task.priority,
            description: task.description || '',
            leadId: task.leadId || '',
            dealId: task.dealId || '',
            customerId: task.customerId || '',
            visitId: task.visitId || '',
            reminderDate: task.reminderDate ? new Date(task.reminderDate).toISOString().split('T')[0] : '',
            assignedTo: task.assignedTo || '',
            status: task.status
        });
        setEditingId(task.id);
        setShowModal(true);
    };

    const toggleStatus = async (task) => {
        try {
            const newStatus = task.status === 'PENDING' ? 'COMPLETED' : 'PENDING';
            await api.put(`/crm/tasks/${task.id}`, { status: newStatus });
            toast.success(`Task marked as ${newStatus.toLowerCase()}`);
            fetchTasks();
        } catch (err) {
            toast.error("Failed to update status");
        }
    };

    const priorityColors = {
        'HIGH': 'var(--danger)',
        'MEDIUM': 'var(--warning)',
        'LOW': 'var(--primary)'
    };
    
    const priorityBg = {
        'HIGH': 'var(--danger-light)',
        'MEDIUM': 'var(--warning-light)',
        'LOW': 'var(--primary-light)'
    };

    const priorityBorder = {
        'HIGH': 'var(--danger-border)',
        'MEDIUM': 'var(--warning-border)',
        'LOW': 'var(--primary-border)'
    };

    return (
        <div className="p-8 w-full mx-auto min-h-screen" style={{ backgroundColor: 'var(--background)' }}>
            <div className="flex justify-between items-center mb-8">
                <div>
                    <h1 className="text-3xl font-black tracking-tight" style={{ color: 'var(--text-primary)' }}>Tasks</h1>
                    <p className="mt-1 font-medium" style={{ color: 'var(--text-secondary)' }}>Manage your activities</p>
                </div>
                <button
                    onClick={() => {
                        setEditingId(null);
                        setForm({ title: '', dueDate: '', priority: 'MEDIUM', description: '', leadId: '', dealId: '', customerId: '', visitId: '', reminderDate: '', assignedTo: '', status: 'PENDING' });
                        setShowModal(true);
                    }}
                    className="flex items-center gap-2 text-white px-5 py-3 rounded-xl font-bold transition shadow-lg active:scale-95 border-none"
                    style={{ backgroundColor: 'var(--primary)', boxShadow: `0 10px 15px -3px var(--primary-light)` }}
                >
                    <FiPlus /> Add Task
                </button>
            </div>

            <div className="rounded-3xl shadow-sm border overflow-hidden divide-y" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', divideColor: 'var(--border)' }}>
                {tasks.map(task => (
                    <div key={task.id} className={`p-4 transition-colors flex items-start gap-4 group ${task.status === 'COMPLETED' ? 'opacity-70' : ''}`} style={{ backgroundColor: task.status === 'COMPLETED' ? 'var(--background)' : 'transparent' }}>
                        <button
                            onClick={() => toggleStatus(task)}
                            className="mt-1 flex-shrink-0 w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all"
                            style={task.status === 'COMPLETED'
                                ? { backgroundColor: 'var(--primary)', borderColor: 'var(--primary)', color: 'white' }
                                : { borderColor: 'var(--border)', color: 'transparent' }
                                }
                        >
                            <FiCheckCircle className="text-sm" />
                        </button>

                        <div className="flex-1 cursor-pointer" onClick={() => handleEdit(task)}>
                            <div className="flex justify-between items-start">
                                <h3 className={`font-bold transition-all ${task.status === 'COMPLETED' ? 'line-through opacity-50' : ''}`} style={{ color: 'var(--text-primary)' }}>{task.title}</h3>
                                <span 
                                    className="text-[10px] font-bold px-2 py-0.5 rounded border uppercase tracking-wider"
                                    style={{ 
                                        color: priorityColors[task.priority], 
                                        backgroundColor: priorityBg[task.priority], 
                                        borderColor: priorityBorder[task.priority]
                                    }}
                                >
                                    {task.priority}
                                </span>
                            </div>

                            {task.description && <p className="text-sm mt-1 line-clamp-1" style={{ color: 'var(--text-secondary)' }}>{task.description}</p>}

                            <div className="flex gap-4 mt-3">
                                {task.dueDate && (
                                    <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: new Date(task.dueDate) < new Date() && task.status !== 'COMPLETED' ? 'var(--danger)' : 'var(--text-secondary)' }}>
                                        <FiCalendar /> {new Date(task.dueDate).toLocaleDateString()}
                                    </div>
                                )}
                                {(task.lead || task.deal || task.customer) && (
                                    <div className="flex items-center gap-1.5 text-xs font-semibold px-2 py-0.5 rounded border" style={{ color: 'var(--info)', backgroundColor: 'var(--info-light)', borderColor: 'var(--info-border)' }}>
                                        <FiLink />
                                        {task.lead ? `Lead: ${task.lead.name}` : task.deal ? `Deal: ${task.deal.title}` : task.customer ? `Customer: ${task.customer.name}` : ''}
                                    </div>
                                )}

                                {task.reminderDate && (
                                    <div className="flex items-center gap-1.5 text-xs font-bold px-2 py-0.5 rounded border" style={{ color: 'var(--danger)', backgroundColor: 'var(--danger-light)', borderColor: 'var(--danger-border)' }}>
                                        Reminder: {new Date(task.reminderDate).toLocaleDateString()}
                                    </div>
                                )}

                                {task.assignedUser && (
                                    <div className="flex items-center gap-1.5 text-xs font-semibold ml-auto" style={{ color: 'var(--text-secondary)' }}>
                                        <FiUser /> {task.assignedUser.name}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                ))}
                {tasks.length === 0 && !loading && (
                    <div className="p-12 text-center" style={{ color: 'var(--text-secondary)' }}>No tasks found.</div>
                )}
            </div>

            {showModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
                    <div className="rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in duration-200 border" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                        <div className="p-6 border-b flex justify-between items-center" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                            <h2 className="text-xl font-black" style={{ color: 'var(--text-primary)' }}>{editingId ? 'Edit Task' : 'New Task'}</h2>
                            <button onClick={() => setShowModal(false)} className="font-bold border rounded-lg px-2 py-1" style={{ color: 'var(--text-secondary)', borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}>Close</button>
                        </div>
                        <form onSubmit={handleSubmit} className="p-6 space-y-4">
                            <div>
                                <label className="block text-xs font-bold uppercase mb-1" style={{ color: 'var(--text-secondary)' }}>Task Title</label>
                                <input required className="input w-full border-none focus:ring-2 focus:ring-[var(--primary-light)]" style={{ backgroundColor: 'var(--background)', color: 'var(--text-primary)' }} value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="e.g. Call Client" />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold uppercase mb-1" style={{ color: 'var(--text-secondary)' }}>Due Date</label>
                                    <input type="date" className="input w-full border-none focus:ring-2 focus:ring-[var(--primary-light)]" style={{ backgroundColor: 'var(--background)', color: 'var(--text-primary)' }} value={form.dueDate} onChange={e => setForm({ ...form, dueDate: e.target.value })} />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold uppercase mb-1" style={{ color: 'var(--text-secondary)' }}>Priority</label>
                                    <select className="input w-full border-none focus:ring-2 focus:ring-[var(--primary-light)]" style={{ backgroundColor: 'var(--background)', color: 'var(--text-primary)' }} value={form.priority} onChange={e => setForm({ ...form, priority: e.target.value })}>
                                        <option value="LOW">Low</option>
                                        <option value="MEDIUM">Medium</option>
                                        <option value="HIGH">High</option>
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold uppercase mb-1" style={{ color: 'var(--text-secondary)' }}>Related To</label>
                                <div className="grid grid-cols-2 gap-4">
                                    <select className="input w-full border-none focus:ring-2 focus:ring-[var(--primary-light)] text-sm" style={{ backgroundColor: 'var(--background)', color: 'var(--text-primary)' }} value={form.leadId} onChange={e => setForm({ ...form, leadId: e.target.value, dealId: '', customerId: '' })}>
                                        <option value="">Select Lead</option>
                                        {leads.map(l => (
                                            <option key={l.id} value={l.id}>{l.name}</option>
                                        ))}
                                    </select>
                                    <select className="input w-full border-none focus:ring-2 focus:ring-[var(--primary-light)] text-sm" style={{ backgroundColor: 'var(--background)', color: 'var(--text-primary)' }} value={form.dealId} onChange={e => setForm({ ...form, dealId: e.target.value, leadId: '', customerId: '' })}>
                                        <option value="">Select Deal</option>
                                        {deals.map(d => (
                                            <option key={d.id} value={d.id}>{d.title}</option>
                                        ))}
                                    </select>
                                    <select className="input w-full border-none focus:ring-2 focus:ring-[var(--primary-light)] text-sm" style={{ backgroundColor: 'var(--background)', color: 'var(--text-primary)' }} value={form.customerId} onChange={e => setForm({ ...form, customerId: e.target.value, leadId: '', dealId: '' })}>
                                        <option value="">Select Customer</option>
                                        {customers.map(c => (
                                            <option key={c.id} value={c.id}>{c.name}</option>
                                        ))}
                                    </select>
                                    <select className="input w-full border-none focus:ring-2 focus:ring-[var(--primary-light)] text-sm" style={{ backgroundColor: 'var(--background)', color: 'var(--text-primary)' }} value={form.visitId} onChange={e => setForm({ ...form, visitId: e.target.value })}>
                                        <option value="">Link Visit (Optional)</option>
                                        {visits.map(v => (
                                            <option key={v.id} value={v.id}>{v.visitorName || v.customer?.name} ({new Date(v.createdAt).toLocaleDateString()})</option>
                                        ))}
                                    </select>
                                </div>
                                <p className="text-[10px] mt-1" style={{ color: 'var(--text-secondary)' }}>*Select Lead, Deal, OR Customer</p>
                            </div>

                            <div>
                                <label className="block text-xs font-bold uppercase mb-1" style={{ color: 'var(--text-secondary)' }}>Reminder Date</label>
                                <input type="date" className="input w-full border-none focus:ring-2 focus:ring-[var(--primary-light)] font-bold" style={{ backgroundColor: 'var(--background)', color: 'var(--danger)' }} value={form.reminderDate} onChange={e => setForm({ ...form, reminderDate: e.target.value })} />
                            </div>

                            <div>
                                <label className="block text-xs font-bold uppercase mb-1" style={{ color: 'var(--text-secondary)' }}>Assigned To</label>
                                <select className="input w-full border-none focus:ring-2 focus:ring-[var(--primary-light)]" style={{ backgroundColor: 'var(--background)', color: 'var(--text-primary)' }} value={form.assignedTo} onChange={e => setForm({ ...form, assignedTo: e.target.value })}>
                                    <option value="">Unassigned</option>
                                    {users.map(u => (
                                        <option key={u.id} value={u.id}>{u.name || u.username}</option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-bold uppercase mb-1" style={{ color: 'var(--text-secondary)' }}>Description</label>
                                <textarea className="input w-full border-none focus:ring-2 focus:ring-[var(--primary-light)] h-20" style={{ backgroundColor: 'var(--background)', color: 'var(--text-primary)' }} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })}></textarea>
                            </div>

                            <button type="submit" className="w-full text-white py-3 rounded-xl font-bold transition shadow-lg active:scale-95 border-none" style={{ backgroundColor: 'var(--primary)', boxShadow: `0 10px 15px -3px var(--primary-light)` }}>
                                {editingId ? 'Update Task' : 'Create Task'}
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
