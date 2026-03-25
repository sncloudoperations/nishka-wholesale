import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import api from '@/lib/api';
import { FiUser, FiPhone, FiMail, FiMapPin, FiCalendar, FiBriefcase, FiTrendingUp, FiClock, FiMessageSquare, FiExternalLink } from 'react-icons/fi';
import { useTheme } from '@/context/ThemeContext';
import { motion } from 'framer-motion';

export default function Customer360() {
    const router = useRouter();
    const { id } = router.query;
    const { theme } = useTheme();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [showInteractionModal, setShowInteractionModal] = useState(false);
    const [staff, setStaff] = useState([]);
    const [interactionForm, setInteractionForm] = useState({
        type: 'CALL',
        notes: '',
        staffId: ''
    });

    useEffect(() => {
        if (id) {
            fetchCustomerData();
            fetchStaff();
        }
    }, [id]);

    const fetchStaff = async () => {
        try {
            const res = await api.get('/users');
            setStaff(res.data);
        } catch (err) { console.error(err); }
    };

    const fetchCustomerData = async () => {
        try {
            const res = await api.get(`/crm/customer-360/${id}`);
            setData(res.data);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const handleLogInteraction = async (e) => {
        e.preventDefault();
        try {
            await api.post('/crm/interactions', {
                ...interactionForm,
                customerId: parseInt(id),
                staffId: parseInt(interactionForm.staffId)
            });
            import('react-toastify').then(({ toast }) => toast.success('Interaction logged'));
            setShowInteractionModal(false);
            setInteractionForm({ type: 'CALL', notes: '', staffId: '' });
            fetchCustomerData(); // Refresh history
        } catch (err) {
            import('react-toastify').then(({ toast }) => toast.error('Failed to log interaction'));
        }
    };

    if (loading) return <div className="p-20 text-center font-bold text-slate-400">Loading Sales Intelligence...</div>;
    if (!data) return <div className="p-20 text-center font-bold text-rose-400">Customer profile not found.</div>;

    const { customer, leads, deals, tasks, visits, interactions, reminders, campaigns } = data;

    return (
        <div className="p-8 w-full mx-auto">
            {/* Header / Profile Summary */}
            <div className="bg-white rounded-[3rem] p-10 shadow-2xl border border-slate-100 mb-8 overflow-hidden relative">
                <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full -mr-32 -mt-32 blur-3xl"></div>
                <div className="relative flex flex-col md:flex-row gap-10 items-center">
                    <div className="w-32 h-32 rounded-[2.5rem] bg-slate-900 flex items-center justify-center text-4xl font-black text-white shadow-2xl">
                        {customer.name?.[0]}
                    </div>
                    <div className="flex-1 text-center md:text-left">
                        <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 mb-2">
                            <h1 className="text-4xl font-black text-slate-900 tracking-tighter">{customer.name}</h1>
                            <span className="px-4 py-1 rounded-full bg-slate-100 text-slate-500 text-xs font-black uppercase tracking-widest border border-slate-200">
                                {customer.customerType || 'REGULAR'}
                            </span>
                        </div>
                        <div className="flex flex-wrap justify-center md:justify-start gap-6 text-slate-500 font-bold text-sm">
                            <div className="flex items-center gap-2"><FiPhone className="text-primary" /> {customer.phone}</div>
                            {customer.email && <div className="flex items-center gap-2"><FiMail className="text-primary" /> {customer.email}</div>}
                            <div className="flex items-center gap-2 text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full"><FiUser /> Staff: {customer.accountManager?.name || 'Unassigned'}</div>
                            {customer.lastInteraction && (
                                <div className="flex items-center gap-2 text-slate-400 font-medium italic">
                                    <FiClock /> Last Interaction: {new Date(customer.lastInteraction).toLocaleDateString()}
                                </div>
                            )}
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100 text-center shadow-inner">
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">LT Value</p>
                            <p className="text-2xl font-black text-slate-900">₹{deals.reduce((acc, d) => acc + (d.status === 'WON' ? parseFloat(d.value) : 0), 0).toLocaleString()}</p>
                        </div>
                        <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100 text-center shadow-inner">
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Conversion</p>
                            <p className="text-2xl font-black text-primary">
                                {deals.length ? Math.round((deals.filter(d => d.status === 'WON').length / deals.length) * 100) : 0}%
                            </p>
                        </div>
                    </div>
                </div>
                <div className="mt-8 flex justify-end">
                    <button 
                        onClick={() => setShowInteractionModal(true)}
                        className="px-6 py-3 bg-slate-900 text-white rounded-2xl font-black uppercase text-[10px] tracking-widest hover:bg-primary transition-all shadow-xl shadow-slate-900/10 active:scale-95 flex items-center gap-2"
                        style={{ backgroundColor: theme.primaryColor }}
                    >
                        <FiMessageSquare /> Quick Log Interaction
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                {/* Left Column: Timeline & Interactions */}
                <div className="lg:col-span-8 space-y-8">
                    {/* Interaction Timeline */}
                    <div className="bg-white rounded-[2.5rem] p-8 shadow-xl border border-slate-100 relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-24 h-24 bg-primary/5 rounded-full -mr-12 -mt-12 blur-2xl"></div>
                        <h2 className="text-xl font-black text-slate-900 mb-8 flex items-center gap-3 italic uppercase tracking-tighter relative z-10">
                            <FiClock className="text-primary" /> Interaction History
                        </h2>
                        <div className="space-y-8 relative before:absolute before:left-[17px] before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-100 relative z-10">
                            {interactions.map((ix, idx) => (
                                <div key={ix.id} className="relative pl-12">
                                    <div className="absolute left-0 top-1 w-9 h-9 rounded-full bg-white border-4 border-primary shadow-sm flex items-center justify-center z-10">
                                        <div className="w-2 h-2 rounded-full bg-primary/20"></div>
                                    </div>
                                    <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100 hover:shadow-md transition-shadow">
                                        <div className="flex justify-between items-start mb-2">
                                            <span className="px-3 py-1 bg-white rounded-full text-[10px] font-black text-primary border border-primary/20 uppercase tracking-widest">
                                                {ix.type}
                                            </span>
                                            <span className="text-[10px] font-bold text-slate-400">{new Date(ix.createdAt).toLocaleString()}</span>
                                        </div>
                                        <p className="text-slate-700 font-bold mb-2">{ix.notes || 'No notes recorded.'}</p>
                                        <div className="text-[10px] font-bold text-slate-400">Logged by: {ix.staff?.name || 'System Analyst'}</div>
                                    </div>
                                </div>
                            ))}
                            {interactions.length === 0 && (
                                <div className="text-center py-10 text-slate-400 font-bold italic">No interaction history yet.</div>
                            )}
                        </div>
                    </div>

                    {/* Campaigns Targeted */}
                    <div className="bg-white rounded-[2.5rem] p-8 shadow-xl border border-slate-100">
                        <h2 className="text-xl font-black text-slate-900 mb-8 flex items-center gap-3 italic uppercase tracking-tighter">
                            <FiMessageSquare className="text-rose-500" /> Campaign Engagement
                        </h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {campaigns?.map(camp => (
                                <div key={camp.id} className="p-6 rounded-3xl border border-slate-100 bg-slate-50/50 flex flex-col justify-between">
                                    <div>
                                        <span className="text-[8px] font-black px-2 py-0.5 rounded bg-white border border-slate-100 uppercase tracking-widest mb-2 inline-block text-rose-500">{camp.type}</span>
                                        <h3 className="font-black text-slate-800 tracking-tight mb-2">{camp.name}</h3>
                                    </div>
                                    <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-widest border-t border-slate-100 pt-4 mt-2">
                                        <span className="text-slate-400">{camp.status}</span>
                                        <FiExternalLink className="text-slate-300" />
                                    </div>
                                </div>
                            ))}
                            {campaigns?.length === 0 && (
                                <div className="col-span-full text-center py-6 text-slate-400 font-bold italic border border-dashed border-slate-100 rounded-3xl">No campaign records.</div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Right Column: Reminders, Tasks & Insights */}
                <div className="lg:col-span-4 space-y-8">
                    {/* Insights & Preferences */}
                    <div className="bg-slate-900 rounded-[2.5rem] p-8 shadow-2xl text-white">
                        <h2 className="text-lg font-black mb-6 italic uppercase tracking-tighter flex items-center gap-3">
                            <FiTrendingUp className="text-primary" /> Intelligence Index
                        </h2>
                        <div className="space-y-6">
                            <div>
                                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 block">Preferred Category</label>
                                <div className="text-xl font-bold bg-white/5 border border-white/10 p-4 rounded-2xl">
                                    {customer.preferredCategory || 'Unclassified'}
                                </div>
                            </div>
                            <div>
                                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 block">Behavioral Segment</label>
                                <div className="inline-block px-4 py-2 rounded-2xl bg-primary text-white font-black text-xs uppercase tracking-[0.2em] shadow-lg shadow-primary/20">
                                    {customer.customerType === 'VIP' ? 'Platinum Tier' : 'Regular Tier'}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Reminders & Follow-ups */}
                    <div className="bg-amber-50 rounded-[2.5rem] p-8 shadow-xl border border-amber-100">
                        <h2 className="text-xl font-black text-amber-600 mb-6 italic uppercase tracking-tighter flex items-center gap-3">
                            <FiClock className="text-amber-500" /> Next Follow-ups
                        </h2>
                        <div className="space-y-4">
                            {reminders?.filter(r => r.status === 'PENDING').map(rem => (
                                <div key={rem.id} className="p-4 rounded-2xl border border-amber-200 bg-white hover:shadow-md transition-all">
                                    <h4 className="font-bold text-slate-800 text-sm mb-1">{rem.title}</h4>
                                    <div className="flex items-center gap-2 text-[10px] font-black text-amber-500 uppercase tracking-widest">
                                        <FiCalendar /> {new Date(rem.dueDate).toLocaleDateString()}
                                    </div>
                                </div>
                            ))}
                            {reminders?.filter(r => r.status === 'PENDING').length === 0 && (
                                <p className="text-xs text-slate-400 italic">Zero pending reminders.</p>
                            )}
                        </div>
                    </div>

                    {/* Store Activities */}
                    <div className="bg-white rounded-[2.5rem] p-8 shadow-xl border border-slate-100">
                        <h2 className="text-xl font-black text-slate-900 mb-6 italic uppercase tracking-tighter flex items-center gap-3">
                            <FiMapPin className="text-blue-500" /> Visit Log
                        </h2>
                        <div className="space-y-4">
                            {visits.map(visit => (
                                <div key={visit.id} className="p-4 rounded-2xl border border-slate-100 bg-slate-50 transition-all hover:bg-white hover:shadow-md">
                                    <div className="flex justify-between items-start mb-2">
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-2 mb-1">
                                                <span className="text-[10px] font-black text-slate-400 tracking-widest uppercase">{new Date(visit.visitDate).toLocaleDateString()}</span>
                                                <span className={`px-1.5 py-0.5 rounded text-[8px] font-black uppercase ${
                                                    visit.status === 'CONVERTED' ? 'bg-emerald-100 text-emerald-600' : 
                                                    visit.status === 'LOST' ? 'bg-rose-100 text-rose-600' : 'bg-blue-100 text-blue-600'
                                                }`}>{visit.status}</span>
                                            </div>
                                            <h4 className="text-sm font-black text-slate-800 leading-tight truncate">{visit.purpose}</h4>
                                        </div>
                                    </div>
                                    
                                    {/* Action Timeline */}
                                    <div className="mt-3 space-y-2 pl-3 border-l-2 border-slate-200">
                                        {visit.logs?.map(log => (
                                            <div key={log.id} className="text-[10px] text-slate-500 flex flex-col">
                                                <div className="flex justify-between font-bold text-slate-600">
                                                    <span>{log.action}</span>
                                                    <span className="text-[8px] opacity-60 underline italic">{new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                                </div>
                                                {log.notes && <p className="mt-0.5 opacity-80">"{log.notes}"</p>}
                                            </div>
                                        ))}
                                    </div>
                                    <div className="mt-3 pt-3 border-t border-slate-100 flex items-center gap-2 text-[9px] font-bold text-slate-400 italic">
                                        <FiUser size={10} /> Handled by {visit.assignedUser?.name || 'Unknown'}
                                    </div>
                                </div>
                            ))}
                            {visits.length === 0 && <p className="text-center py-6 text-slate-400 font-bold italic border border-dashed border-slate-100 rounded-3xl">No store activities found.</p>}
                        </div>
                    </div>
                </div>
            </div>

            {/* Interaction Modal */}
            {showInteractionModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
                    <motion.div 
                        initial={{ opacity: 0, scale: 0.9, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-lg overflow-hidden border border-slate-100"
                    >
                        <div className="p-8 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
                            <div>
                                <h2 className="text-2xl font-black text-slate-900 tracking-tight">Log Interaction</h2>
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">Record contact with {customer.name}</p>
                            </div>
                            <button onClick={() => setShowInteractionModal(false)} className="text-slate-400 font-black">X</button>
                        </div>
                        
                        <form onSubmit={handleLogInteraction} className="p-8 space-y-6">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-2 block">Channel</label>
                                    <select 
                                        required 
                                        className="w-full bg-slate-50 border border-slate-100 rounded-2xl p-4 font-bold text-slate-700"
                                        value={interactionForm.type}
                                        onChange={e => setInteractionForm({ ...interactionForm, type: e.target.value })}
                                    >
                                        <option value="CALL">Call</option>
                                        <option value="EMAIL">Email</option>
                                        <option value="WHATSAPP">WhatsApp</option>
                                        <option value="VISIT">Store Visit</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-2 block">Logged By</label>
                                    <select 
                                        required 
                                        className="w-full bg-slate-50 border border-slate-100 rounded-2xl p-4 font-bold text-slate-700"
                                        value={interactionForm.staffId}
                                        onChange={e => setInteractionForm({ ...interactionForm, staffId: e.target.value })}
                                    >
                                        <option value="">Select Staff</option>
                                        {staff.map(s => (
                                            <option key={s.id} value={s.id}>{s.name || s.username}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-2 block">Notes</label>
                                <textarea 
                                    required 
                                    className="w-full bg-slate-50 border border-slate-100 rounded-2xl p-4 font-bold text-slate-700 h-32"
                                    value={interactionForm.notes}
                                    onChange={e => setInteractionForm({ ...interactionForm, notes: e.target.value })}
                                ></textarea>
                            </div>

                            <button 
                                type="submit" 
                                className="w-full py-5 text-white rounded-2xl font-black uppercase text-xs tracking-[0.3em]"
                                style={{ backgroundColor: theme.primaryColor }}
                            >
                                Save Log
                            </button>
                        </form>
                    </motion.div>
                </div>
            )}
        </div>
    );
}
