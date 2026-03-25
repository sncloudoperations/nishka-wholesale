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
        <div className="p-8 w-full mx-auto" style={{ backgroundColor: 'var(--background)' }}>
            {/* Header / Profile Summary */}
            <div className="rounded-[3rem] p-10 shadow-2xl border mb-8 overflow-hidden relative" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                <div className="absolute top-0 right-0 w-64 h-64 rounded-full -mr-32 -mt-32 blur-3xl opacity-50" style={{ backgroundColor: 'var(--primary-light)' }}></div>
                <div className="relative flex flex-col md:flex-row gap-10 items-center">
                    <div className="w-32 h-32 rounded-[2.5rem] flex items-center justify-center text-4xl font-black text-white shadow-2xl" style={{ backgroundColor: 'var(--primary)' }}>
                        {customer.name?.[0]}
                    </div>
                    <div className="flex-1 text-center md:text-left">
                        <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 mb-2">
                            <h1 className="text-4xl font-black tracking-tighter" style={{ color: 'var(--text-primary)' }}>{customer.name}</h1>
                            <span className="px-4 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border" style={{ backgroundColor: 'var(--background)', color: 'var(--text-secondary)', borderColor: 'var(--border)' }}>
                                {customer.customerType || 'REGULAR'}
                            </span>
                        </div>
                        <div className="flex flex-wrap justify-center md:justify-start gap-6 font-bold text-sm">
                            <div className="flex items-center gap-2" style={{ color: 'var(--text-secondary)' }}><FiPhone style={{ color: 'var(--primary)' }} /> {customer.phone}</div>
                            {customer.email && <div className="flex items-center gap-2" style={{ color: 'var(--text-secondary)' }}><FiMail style={{ color: 'var(--primary)' }} /> {customer.email}</div>}
                            <div className="flex items-center gap-2 px-3 py-1 rounded-full border" style={{ color: 'var(--primary)', backgroundColor: 'var(--primary-light)', borderColor: 'var(--primary-border)' }}><FiUser /> Staff: {customer.accountManager?.name || 'Unassigned'}</div>
                            {customer.lastInteraction && (
                                <div className="flex items-center gap-2 font-medium italic" style={{ color: 'var(--text-secondary)', opacity: 0.7 }}>
                                    <FiClock /> Last Interaction: {new Date(customer.lastInteraction).toLocaleDateString()}
                                </div>
                            )}
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div className="p-6 rounded-3xl border text-center shadow-inner" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                            <p className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: 'var(--text-secondary)' }}>LT Value</p>
                            <p className="text-2xl font-black" style={{ color: 'var(--text-primary)' }}>₹{deals.reduce((acc, d) => acc + (d.status === 'WON' ? parseFloat(d.value) : 0), 0).toLocaleString()}</p>
                        </div>
                        <div className="p-6 rounded-3xl border text-center shadow-inner" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                            <p className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: 'var(--text-secondary)' }}>Conversion</p>
                            <p className="text-2xl font-black" style={{ color: 'var(--primary)' }}>
                                {deals.length ? Math.round((deals.filter(d => d.status === 'WON').length / deals.length) * 100) : 0}%
                            </p>
                        </div>
                    </div>
                </div>
                <div className="mt-8 flex justify-end">
                    <button 
                        onClick={() => setShowInteractionModal(true)}
                        className="px-6 py-3 text-white rounded-2xl font-black uppercase text-[10px] tracking-widest transition-all shadow-xl active:scale-95 flex items-center gap-2"
                        style={{ backgroundColor: 'var(--primary)', boxShadow: `0 10px 15px -3px var(--primary-light)` }}
                    >
                        <FiMessageSquare /> Quick Log Interaction
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                {/* Left Column: Timeline & Interactions */}
                <div className="lg:col-span-8 space-y-8">
                    {/* Interaction Timeline */}
                    <div className="rounded-[2.5rem] p-8 shadow-xl border relative overflow-hidden" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                        <div className="absolute top-0 right-0 w-24 h-24 rounded-full -mr-12 -mt-12 blur-2xl opacity-30" style={{ backgroundColor: 'var(--primary-light)' }}></div>
                        <h2 className="text-xl font-black mb-8 flex items-center gap-3 italic uppercase tracking-tighter relative z-10" style={{ color: 'var(--text-primary)' }}>
                            <FiClock style={{ color: 'var(--primary)' }} /> Interaction History
                        </h2>
                        <div className="space-y-8 relative before:absolute before:left-[17px] before:top-2 before:bottom-2 before:w-0.5 relative z-10" style={{ '--tw-before-bg': 'var(--border)' }}>
                            <div className="absolute left-[17px] top-2 bottom-2 w-0.5" style={{ backgroundColor: 'var(--border)' }}></div>
                            {interactions.map((ix, idx) => (
                                <div key={ix.id} className="relative pl-12">
                                    <div className="absolute left-0 top-1 w-9 h-9 rounded-full border-4 shadow-sm flex items-center justify-center z-10" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--primary)' }}>
                                        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--primary)', opacity: 0.2 }}></div>
                                    </div>
                                    <div className="p-6 rounded-3xl border transition-shadow hover:shadow-md" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                                        <div className="flex justify-between items-start mb-2">
                                            <span className="px-3 py-1 rounded-full text-[10px] font-black border uppercase tracking-widest" style={{ backgroundColor: 'var(--surface)', color: 'var(--primary)', borderColor: 'var(--primary-border)' }}>
                                                {ix.type}
                                            </span>
                                            <span className="text-[10px] font-bold" style={{ color: 'var(--text-secondary)' }}>{new Date(ix.createdAt).toLocaleString()}</span>
                                        </div>
                                        <p className="font-bold mb-2" style={{ color: 'var(--text-primary)' }}>{ix.notes || 'No notes recorded.'}</p>
                                        <div className="text-[10px] font-bold" style={{ color: 'var(--text-secondary)' }}>Logged by: {ix.staff?.name || 'System Analyst'}</div>
                                    </div>
                                </div>
                            ))}
                            {interactions.length === 0 && (
                                <div className="text-center py-10 font-bold italic" style={{ color: 'var(--text-secondary)' }}>No interaction history yet.</div>
                            )}
                        </div>
                    </div>

                    {/* Campaigns Targeted */}
                    <div className="rounded-[2.5rem] p-8 shadow-xl border" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                        <h2 className="text-xl font-black mb-8 flex items-center gap-3 italic uppercase tracking-tighter" style={{ color: 'var(--text-primary)' }}>
                            <FiMessageSquare style={{ color: 'var(--danger)' }} /> Campaign Engagement
                        </h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {campaigns?.map(camp => (
                                <div key={camp.id} className="p-6 rounded-3xl border flex flex-col justify-between" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                                    <div>
                                        <span className="text-[8px] font-black px-2 py-0.5 rounded border uppercase tracking-widest mb-2 inline-block" style={{ backgroundColor: 'var(--surface)', color: 'var(--danger)', borderColor: 'var(--border)' }}>{camp.type}</span>
                                        <h3 className="font-black tracking-tight mb-2" style={{ color: 'var(--text-primary)' }}>{camp.name}</h3>
                                    </div>
                                    <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-widest border-t pt-4 mt-2" style={{ borderColor: 'var(--border)' }}>
                                        <span style={{ color: 'var(--text-secondary)' }}>{camp.status}</span>
                                        <FiExternalLink style={{ color: 'var(--text-secondary)', opacity: 0.5 }} />
                                    </div>
                                </div>
                            ))}
                            {campaigns?.length === 0 && (
                                <div className="col-span-full text-center py-6 font-bold italic border border-dashed rounded-3xl" style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>No campaign records.</div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Right Column: Reminders, Tasks & Insights */}
                <div className="lg:col-span-4 space-y-8">
                    {/* Insights & Preferences */}
                    <div className="rounded-[2.5rem] p-8 shadow-2xl text-white" style={{ backgroundColor: 'var(--primary-dark)' }}>
                        <h2 className="text-lg font-black mb-6 italic uppercase tracking-tighter flex items-center gap-3">
                            <FiTrendingUp style={{ color: 'var(--primary)' }} /> Intelligence Index
                        </h2>
                        <div className="space-y-6">
                            <div>
                                <label className="text-[10px] font-black uppercase tracking-widest mb-2 block" style={{ color: 'var(--text-secondary)', opacity: 0.8 }}>Preferred Category</label>
                                <div className="text-xl font-bold border p-4 rounded-2xl" style={{ backgroundColor: 'rgba(255,255,255,0.05)', borderColor: 'rgba(255,255,255,0.1)' }}>
                                    {customer.preferredCategory || 'Unclassified'}
                                </div>
                            </div>
                            <div>
                                <label className="text-[10px] font-black uppercase tracking-widest mb-2 block" style={{ color: 'var(--text-secondary)', opacity: 0.8 }}>Behavioral Segment</label>
                                <div className="inline-block px-4 py-2 rounded-2xl text-white font-black text-xs uppercase tracking-[0.2em] shadow-lg" style={{ backgroundColor: 'var(--primary)', boxShadow: `0 10px 15px -3px var(--primary-light)` }}>
                                    {customer.customerType === 'VIP' ? 'Platinum Tier' : 'Regular Tier'}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Reminders & Follow-ups */}
                    <div className="rounded-[2.5rem] p-8 shadow-xl border" style={{ backgroundColor: 'var(--warning-light)', borderColor: 'var(--warning-border)' }}>
                        <h2 className="text-xl font-black mb-6 italic uppercase tracking-tighter flex items-center gap-3" style={{ color: 'var(--warning)' }}>
                            <FiClock style={{ color: 'var(--warning)' }} /> Next Follow-ups
                        </h2>
                        <div className="space-y-4">
                            {reminders?.filter(r => r.status === 'PENDING').map(rem => (
                                <div key={rem.id} className="p-4 rounded-2xl border transition-all hover:shadow-md" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--warning-border)' }}>
                                    <h4 className="font-bold text-sm mb-1" style={{ color: 'var(--text-primary)' }}>{rem.title}</h4>
                                    <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest" style={{ color: 'var(--warning)' }}>
                                        <FiCalendar /> {new Date(rem.dueDate).toLocaleDateString()}
                                    </div>
                                </div>
                            ))}
                            {reminders?.filter(r => r.status === 'PENDING').length === 0 && (
                                <p className="text-xs italic" style={{ color: 'var(--text-secondary)' }}>Zero pending reminders.</p>
                            )}
                        </div>
                    </div>

                    {/* Store Activities */}
                    <div className="rounded-[2.5rem] p-8 shadow-xl border" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                        <h2 className="text-xl font-black mb-6 italic uppercase tracking-tighter flex items-center gap-3" style={{ color: 'var(--text-primary)' }}>
                            <FiMapPin style={{ color: 'var(--info)' }} /> Visit Log
                        </h2>
                        <div className="space-y-4">
                            {visits.map(visit => (
                                <div key={visit.id} className="p-4 rounded-2xl border transition-all hover:bg-[var(--surface-light)] hover:shadow-md" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                                    <div className="flex justify-between items-start mb-2">
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-2 mb-1">
                                                <span className="text-[10px] font-black tracking-widest uppercase" style={{ color: 'var(--text-secondary)' }}>{new Date(visit.visitDate).toLocaleDateString()}</span>
                                                <span className={`px-1.5 py-0.5 rounded text-[8px] font-black uppercase ${
                                                    visit.status === 'CONVERTED' ? 'bg-[var(--success-light)] text-[var(--success)] shadow-sm' : 
                                                    visit.status === 'LOST' ? 'bg-[var(--danger-light)] text-[var(--danger)] shadow-sm' : 'bg-[var(--info-light)] text-[var(--info)] shadow-sm'
                                                }`}>{visit.status}</span>
                                            </div>
                                            <h4 className="text-sm font-black leading-tight truncate" style={{ color: 'var(--text-primary)' }}>{visit.purpose}</h4>
                                        </div>
                                    </div>
                                    
                                    {/* Action Timeline */}
                                    <div className="mt-3 space-y-2 pl-3 border-l-2" style={{ borderColor: 'var(--border)' }}>
                                        {visit.logs?.map(log => (
                                            <div key={log.id} className="text-[10px] flex flex-col" style={{ color: 'var(--text-secondary)' }}>
                                                <div className="flex justify-between font-bold">
                                                    <span style={{ color: 'var(--text-primary)' }}>{log.action}</span>
                                                    <span className="text-[8px] opacity-60 underline italic">{new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                                </div>
                                                {log.notes && <p className="mt-0.5 opacity-80">"{log.notes}"</p>}
                                            </div>
                                        ))}
                                    </div>
                                    <div className="mt-3 pt-3 border-t flex items-center gap-2 text-[9px] font-bold italic" style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
                                        <FiUser size={10} /> Handled by {visit.assignedUser?.name || 'Unknown'}
                                    </div>
                                </div>
                            ))}
                            {visits.length === 0 && <p className="text-center py-6 font-bold italic border border-dashed rounded-3xl" style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>No store activities found.</p>}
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
                        className="rounded-[2.5rem] shadow-2xl w-full max-w-lg overflow-hidden border"
                        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                    >
                        <div className="p-8 border-b flex justify-between items-center" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                            <div>
                                <h2 className="text-2xl font-black tracking-tight" style={{ color: 'var(--text-primary)' }}>Log Interaction</h2>
                                <p className="text-[10px] font-black uppercase tracking-widest mt-1" style={{ color: 'var(--text-secondary)' }}>Record contact with {customer.name}</p>
                            </div>
                            <button onClick={() => setShowInteractionModal(false)} className="font-black" style={{ color: 'var(--text-secondary)' }}>X</button>
                        </div>
                        
                        <form onSubmit={handleLogInteraction} className="p-8 space-y-6">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="text-[10px] font-black uppercase tracking-[0.2em] mb-2 block" style={{ color: 'var(--text-secondary)' }}>Channel</label>
                                    <select 
                                        required 
                                        className="w-full border rounded-2xl p-4 font-bold"
                                        style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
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
                                    <label className="text-[10px] font-black uppercase tracking-[0.2em] mb-2 block" style={{ color: 'var(--text-secondary)' }}>Logged By</label>
                                    <select 
                                        required 
                                        className="w-full border rounded-2xl p-4 font-bold"
                                        style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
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
                                <label className="text-[10px] font-black uppercase tracking-[0.2em] mb-2 block" style={{ color: 'var(--text-secondary)' }}>Notes</label>
                                <textarea 
                                    required 
                                    className="w-full border rounded-2xl p-4 font-bold h-32"
                                    style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                                    value={interactionForm.notes}
                                    onChange={e => setInteractionForm({ ...interactionForm, notes: e.target.value })}
                                ></textarea>
                            </div>

                            <button 
                                type="submit" 
                                className="w-full py-5 text-white rounded-2xl font-black uppercase text-xs tracking-[0.3em] transition-all shadow-xl active:scale-95"
                                style={{ backgroundColor: 'var(--primary)', boxShadow: `0 10px 15px -3px var(--primary-light)` }}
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
