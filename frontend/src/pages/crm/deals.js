import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { motion } from 'framer-motion';
import { useTheme } from '@/context/ThemeContext';
import { useRouter } from 'next/router';
import { FiPlus, FiMoreHorizontal, FiDollarSign, FiCalendar, FiUser, FiArrowRight, FiBriefcase, FiExternalLink, FiActivity, FiLayout, FiTrendingUp } from 'react-icons/fi';

export default function Deals() {
    const router = useRouter();
    const [deals, setDeals] = useState([]);
    const [stages, setStages] = useState([]);
    const [loading, setLoading] = useState(true);
    const { theme } = useTheme();
    const [leads, setLeads] = useState([]);
    const [users, setUsers] = useState([]);
    const [showModal, setShowModal] = useState(false);
    const [form, setForm] = useState({ title: '', value: '', stage: '', leadId: '', assignedTo: '', probability: 50, closeDate: '' });
    const [editingId, setEditingId] = useState(null);

    useEffect(() => {
        fetchDeals();
        fetchLeads();
        fetchUsers();
        fetchStages();
    }, []);

    const fetchStages = async () => {
        try {
            const res = await api.get('/crm/stages');
            setStages(res.data);
            if (res.data.length > 0) {
                setForm(prev => ({ ...prev, stage: prev.stage || res.data[0].name }));
            }
        } catch (err) { console.error(err); }
    }

    const fetchDeals = async () => {
        try {
            const res = await api.get('/crm/deals');
            setDeals(res.data);
        } catch (err) { console.error(err); }
        finally { setLoading(false); }
    };

    const fetchLeads = async () => {
        try { const res = await api.get('/crm/leads'); setLeads(res.data); } catch (err) { console.error(err); }
    }

    const fetchUsers = async () => {
        try { const res = await api.get('/users'); setUsers(res.data); } catch (err) { console.error(err); }
    }

    const onDragEnd = async (result) => {
        if (!result.destination) return;
        const { source, destination, draggableId } = result;

        if (source.droppableId !== destination.droppableId) {
            // Optimistic Update
            const updatedDeals = deals.map(d =>
                d.id.toString() === draggableId ? { ...d, stage: destination.droppableId } : d
            );
            setDeals(updatedDeals);

            // API Call
            try {
                await api.put(`/crm/deals/${draggableId}`, { stage: destination.droppableId });
                toast.success(`Moved to ${destination.droppableId}`, { icon: '🚀' });
            } catch (err) {
                toast.error("Failed to move deal");
                fetchDeals(); // Revert on fail
            }
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            if (editingId) {
                await api.put(`/crm/deals/${editingId}`, form);
                toast.success("Deal updated");
            } else {
                await api.post('/crm/deals', form);
                toast.success("Deal created");
            }
            setShowModal(false);
            fetchDeals();
        } catch (err) { toast.error("Failed to save deal"); }
    };

    const handleEdit = (deal) => {
        setForm({
            title: deal.title,
            value: deal.value,
            stage: deal.stage,
            leadId: deal.leadId || '',
            assignedTo: deal.assignedTo || '',
            probability: deal.probability,
            closeDate: deal.closeDate ? new Date(deal.closeDate).toISOString().split('T')[0] : ''
        });
        setEditingId(deal.id);
        setShowModal(true);
    };

    const formatCurrency = (val) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumSignificantDigits: 3 }).format(val);

    return (
        <div className="p-8 w-full h-[calc(100vh-64px)] overflow-hidden flex flex-col bg-[#f8fafc] font-sans relative">
            {/* Mesh Gradient Background */}
            <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-primary/5 rounded-full blur-[120px] -mr-64 -mt-64 pointer-events-none opacity-50"></div>
            <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-blue-500/5 rounded-full blur-[100px] -ml-48 -mb-48 pointer-events-none opacity-30"></div>

            <header className="flex justify-between items-end mb-10 flex-shrink-0 animate-in fade-in slide-in-from-top-4 duration-1000 relative z-10">
                <div className="space-y-1">
                    <div className="flex items-center gap-3 mb-1">
                        <div className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center text-primary group transition-all cursor-default hover:bg-primary hover:text-white" style={{ transition: 'all 0.3s ease' }}>
                            <FiBriefcase className="text-sm" />
                        </div>
                        <span className="text-[10px] font-black text-primary uppercase tracking-[0.3em]">Opportunity Hub</span>
                    </div>
                    <h1 className="text-5xl font-black text-slate-900 tracking-tightest leading-none">
                        Deals <span className="text-primary font-light italic" style={{ color: theme.primaryColor }}>Pipeline</span>
                    </h1>
                    <p className="text-slate-400 font-bold text-xs uppercase tracking-widest mt-4 flex items-center gap-2">
                        <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span>
                        Tracking {deals.length} active opportunities across {stages.length} stages
                    </p>
                </div>

                <div className="flex items-center gap-6 bg-white/50 backdrop-blur-xl p-3 rounded-[2.5rem] border border-white shadow-2xl shadow-slate-200/50">
                    <div className="flex items-center gap-8 px-6 border-r border-slate-100">
                        <div className="flex flex-col">
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Est. Revenue</span>
                            <span className="text-2xl font-black text-slate-900 tracking-tighter tabular-nums leading-none">
                                {formatCurrency(deals.reduce((sum, d) => sum + Number(d.value), 0))}
                            </span>
                        </div>
                        <div className="flex flex-col">
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Win Rate</span>
                            <span className="text-2xl font-black text-emerald-600 tracking-tighter leading-none">
                                {Math.round(deals.reduce((sum, d) => sum + d.probability, 0) / (deals.length || 1))}%
                            </span>
                        </div>
                    </div>
                    
                    <button
                        onClick={() => {
                            setEditingId(null);
                            setForm({ title: '', value: '', stage: stages[0]?.name || '', leadId: '', assignedTo: '', probability: 50, closeDate: '' });
                            setShowModal(true);
                        }}
                        className="group relative flex items-center gap-3 text-white px-10 py-5 rounded-[2rem] font-black transition-all shadow-[0_20px_40px_-10px_rgba(0,0,0,0.1)] active:scale-95 overflow-hidden"
                        style={{ backgroundColor: theme.primaryColor }}
                    >
                        <div className="absolute inset-0 bg-gradient-to-tr from-white/20 to-transparent opacity-0 group-hover:opacity-100 transition-all duration-500"></div>
                        <div className="absolute -inset-1 opacity-0 group-hover:opacity-20 bg-white blur-xl transition-all duration-700"></div>
                        <FiPlus size={20} className="relative z-10 group-hover:rotate-90 transition-transform duration-500" />
                        <span className="text-xs uppercase tracking-[0.2em] relative z-10">New Opportunity</span>
                    </button>
                </div>
            </header>
            {/* Kanban Board */}
            <DragDropContext onDragEnd={onDragEnd}>
                <div className="flex-1 overflow-x-auto overflow-y-hidden pb-4 scrollbar-hide">
                    <div className="flex gap-6 h-full min-w-max px-1">
                        {stages.map((stage) => {
                            const stageDeals = deals.filter(d => d.stage === stage.name);
                            const stageValue = stageDeals.reduce((sum, d) => sum + Number(d.value), 0);

                            const colorBase = stage.color.replace('bg-', '').split('-')[0];
                            const config = {
                                label: stage.name,
                                color: `bg-${colorBase}-50/50 border-${colorBase}-200 text-${colorBase}-700`,
                                bar: stage.color
                            };

                            return (
                                <div key={stage.id} className="w-[340px] flex flex-col h-full rounded-[3rem] bg-[#edf2f7]/40 border border-white/40 flex-shrink-0 backdrop-blur-md animate-in fade-in slide-in-from-right-4 duration-700 shadow-[0_8px_32px_0_rgba(31,38,135,0.07)] transition-all hover:shadow-xl hover:bg-[#edf2f7]/60">
                                    {/* Header */}
                                    <div className="p-8 pb-4 rounded-t-[3rem] sticky top-0 z-20">
                                        <div className="flex justify-between items-center mb-6">
                                            <div className="flex items-center gap-2">
                                                <div className={`h-3 w-3 rounded-full ${config.bar} shadow-[0_0_12px_rgba(0,0,0,0.1)] animate-pulse`}></div>
                                                <h3 className="font-black text-[10px] uppercase tracking-[0.3em] text-slate-500/80">{config.label}</h3>
                                            </div>
                                            <div className="flex items-center gap-1.5 px-3 py-1 bg-white/60 rounded-full border border-white/50 shadow-sm backdrop-blur-md">
                                                <span className="text-[10px] font-black text-slate-600 tabular-nums">{stageDeals.length}</span>
                                            </div>
                                        </div>
                                        <div className="flex items-baseline justify-between">
                                            <div className="flex items-baseline gap-1">
                                                <span className="text-2xl font-black text-slate-900 tracking-tighter tabular-nums">{formatCurrency(stageValue).split('.')[0]}</span>
                                                <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest pl-0.5">Vol.</span>
                                            </div>
                                            <div className="flex items-center gap-1 text-[9px] font-black text-emerald-500 uppercase tracking-widest bg-emerald-50/50 px-2 py-0.5 rounded-full border border-emerald-100/50">
                                                <FiTrendingUp size={10} />
                                                High
                                            </div>
                                        </div>
                                    </div>

                                    {/* Droppable Area */}
                                    <Droppable droppableId={stage.name}>
                                        {(provided, snapshot) => (
                                            <div
                                                {...provided.droppableProps}
                                                ref={provided.innerRef}
                                                className={`flex-1 overflow-y-auto px-5 pb-8 space-y-5 transition-all duration-500 scrollbar-hide ${snapshot.isDraggingOver ? 'bg-primary/5 rounded-b-[3rem]' : ''}`}
                                            >
                                                {stageDeals.length === 0 && !snapshot.isDraggingOver && (
                                                    <div className="py-20 text-center space-y-4 opacity-20 select-none group/empty">
                                                        <div className="w-16 h-16 rounded-[2rem] bg-white border-2 border-dashed border-slate-200 mx-auto flex items-center justify-center text-slate-300 group-hover/empty:scale-110 transition-transform duration-500">
                                                            <FiLayout size={24} />
                                                        </div>
                                                        <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Resting Phase</p>
                                                    </div>
                                                )}
                                                {stageDeals.map((deal, index) => (
                                                    <Draggable key={deal.id} draggableId={deal.id.toString()} index={index}>
                                                        {(provided, snapshot) => (
                                                            <motion.div
                                                                layout
                                                                ref={provided.innerRef}
                                                                {...provided.draggableProps}
                                                                {...provided.dragHandleProps}
                                                                onClick={() => handleEdit(deal)}
                                                                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                                                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                                                whileHover={{ y: -5, scale: 1.02 }}
                                                                className={`bg-white/80 p-6 rounded-[2.5rem] border border-white/60 cursor-grab active:cursor-grabbing group transition-all duration-500 backdrop-blur-sm ${snapshot.isDragging ? 'shadow-[0_40px_80px_-15px_rgba(0,0,0,0.2)] rotate-2 scale-105 z-50 ring-8 ring-primary/5 border-primary/20 bg-white' : 'shadow-[0_10px_30px_-10px_rgba(0,0,0,0.05)] hover:shadow-[0_25px_50px_-12px_rgba(0,0,0,0.1)]'}`}
                                                            >
                                                                <div className="flex justify-between items-start mb-5">
                                                                    <div className={`text-[8px] font-black px-4 py-1.5 rounded-full uppercase tracking-[0.2em] border shadow-sm ${config.color.includes('blue') ? 'bg-blue-50/50 border-blue-100 text-blue-600' : config.color.includes('indigo') ? 'bg-indigo-50/50 border-indigo-100 text-indigo-600' : config.color.includes('green') ? 'bg-emerald-50/50 border-emerald-100 text-emerald-600' : 'bg-slate-50 border-slate-100 text-slate-500'}`}>
                                                                        {config.label}
                                                                    </div>
                                                                    <div className="w-9 h-9 rounded-2xl bg-slate-50/50 border border-slate-100 flex items-center justify-center text-slate-300 group-hover:text-primary transition-all cursor-pointer opacity-0 group-hover:opacity-100 hover:bg-white hover:shadow-md">
                                                                        <FiMoreHorizontal size={14} />
                                                                    </div>
                                                                </div>

                                                                <h4 className="font-black text-slate-800 mb-2 leading-tight text-lg tracking-tighter group-hover:text-primary transition-colors cursor-pointer flex items-center gap-2" onClick={(e) => { e.stopPropagation(); deal.customerId && router.push(`/crm/customer-360/${deal.customerId}`); }}>
                                                                    {deal.title}
                                                                    {deal.customerId && <FiExternalLink size={14} className="opacity-0 group-hover:opacity-100 transition-opacity text-primary" />}
                                                                </h4>
                                                                
                                                                <div className="flex items-center gap-2 mb-6">
                                                                    <span className="text-xl font-black text-slate-900 tracking-tight tabular-nums">{formatCurrency(deal.value)}</span>
                                                                    <div className="w-1.5 h-1.5 rounded-full bg-slate-200" />
                                                                    <div className="flex items-center gap-1 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                                                        <FiActivity size={10} className="text-primary/50" />
                                                                        {deal.probability}%
                                                                    </div>
                                                                </div>

                                                                {/* Interactive Probability Bar */}
                                                                <div className="relative w-full h-1.5 bg-slate-100/50 rounded-full mb-7 overflow-hidden border border-slate-200/20">
                                                                    <motion.div
                                                                        initial={{ width: 0 }}
                                                                        animate={{ width: `${deal.probability}%` }}
                                                                        transition={{ duration: 1.5, ease: 'circOut' }}
                                                                        className="absolute inset-y-0 left-0 rounded-full shadow-[0_0_15px_rgba(0,0,0,0.1)]"
                                                                        style={{ 
                                                                            background: `linear-gradient(90deg, ${deal.probability > 75 ? theme.primaryColor : deal.probability > 40 ? '#f59e0b' : '#ef4444'} 0%, #fff 200%)`,
                                                                            boxShadow: `0 0 10px ${deal.probability > 75 ? theme.primaryColor : deal.probability > 40 ? '#f59e0b' : '#ef4444'}66`
                                                                        }}
                                                                    ></motion.div>
                                                                </div>

                                                                <div className="grid grid-cols-2 gap-4 pt-5 border-t border-slate-100/50">
                                                                    {deal.assignedUser ? (
                                                                        <div className="flex items-center gap-2.5 group/user cursor-pointer overflow-hidden">
                                                                            <div className="w-8 h-8 rounded-2xl bg-gradient-to-br from-slate-100 to-slate-200 border border-slate-200 flex items-center justify-center font-black text-slate-500 text-[10px] shadow-sm transform group-hover/user:scale-110 group-hover/user:rotate-3 transition-all duration-300">
                                                                                {deal.assignedUser.name[0]}
                                                                            </div>
                                                                            <div className="flex flex-col">
                                                                                <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Owner</span>
                                                                                <span className="text-[10px] font-black text-slate-600 truncate group-hover/user:text-primary transition-colors">{deal.assignedUser.name.split(' ')[0]}</span>
                                                                            </div>
                                                                        </div>
                                                                    ) : (
                                                                        <div className="flex items-center gap-3 grayscale group-hover:grayscale-0 transition-all opacity-30">
                                                                            <div className="w-8 h-8 rounded-2xl bg-slate-50 border-2 border-dashed border-slate-200 flex items-center justify-center text-slate-300">
                                                                                <FiUser size={12} />
                                                                            </div>
                                                                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Open</span>
                                                                        </div>
                                                                    )}

                                                                    <div className="flex flex-col items-end">
                                                                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1 leading-none">Created</span>
                                                                        <div className="flex items-center gap-1.5 text-[10px] font-black text-slate-500 tabular-nums uppercase tracking-widest">
                                                                            <FiCalendar size={10} className="mb-0.5 text-slate-300" />
                                                                            {new Date(deal.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                                                                        </div>
                                                                    </div>
                                                                </div>

                                                                {deal.closeDate && (
                                                                    <div className="mt-4 flex items-center justify-center gap-2 text-[10px] font-black text-rose-500 uppercase tracking-[0.1em] bg-rose-50/50 px-4 py-2 rounded-2xl border border-rose-100/50 shadow-inner">
                                                                        <FiCalendar size={12} className="animate-pulse" />
                                                                        Target Closure: {new Date(deal.closeDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                                                                    </div>
                                                                )}
                                                            </motion.div>
                                                        )}
                                                    </Draggable>
                                                ))}
                                                {provided.placeholder}
                                            </div>
                                        )}
                                    </Droppable>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </DragDropContext>

            {/* Modal */}
            {showModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-md">
                    <motion.div
                        initial={{ opacity: 0, scale: 0.9, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        className="bg-white rounded-[3rem] shadow-2xl w-full max-w-lg overflow-hidden border border-slate-100"
                    >
                        <div className="p-8 border-b border-slate-100 bg-slate-50/30 flex justify-between items-center">
                            <div>
                                <h2 className="text-2xl font-black text-slate-900 tracking-tight">{editingId ? 'Edit Deal' : 'Create New Deal'}</h2>
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">Opportunity Management</p>
                            </div>
                            <button onClick={() => setShowModal(false)} className="w-10 h-10 rounded-2xl bg-white border border-slate-100 flex items-center justify-center text-slate-400 hover:text-rose-500 transition-all shadow-sm hover:shadow-md active:scale-90 font-bold">✕</button>
                        </div>
                        <form onSubmit={handleSubmit} className="p-8 space-y-6">
                            <div className="space-y-2">
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Deal Title</label>
                                <input required className="w-full px-6 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-primary/10 transition-all font-bold text-slate-700 placeholder:text-slate-300" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="e.g. Website Redesign" />
                            </div>

                            <div className="grid grid-cols-2 gap-6">
                                <div className="space-y-2">
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Deal Value (₹)</label>
                                    <div className="relative group">
                                        <span className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-400 font-bold group-focus-within:text-primary transition-colors pr-2">₹</span>
                                        <input type="number" required className="w-full pl-10 pr-6 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-primary/10 transition-all font-black text-slate-900" value={form.value} onChange={e => setForm({ ...form, value: e.target.value })} placeholder="0.00" />
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Pipeline Stage</label>
                                    <select className="w-full px-6 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-primary/10 transition-all font-bold text-slate-700 h-[60px]" value={form.stage} onChange={e => setForm({ ...form, stage: e.target.value })}>
                                        {stages.map((s) => (
                                            <option key={s.id} value={s.name}>{s.name}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Related Lead</label>
                                <select className="w-full px-6 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-primary/10 transition-all font-bold text-slate-700 h-[60px]" value={form.leadId} onChange={e => setForm({ ...form, leadId: e.target.value })}>
                                    <option value="">Select a lead...</option>
                                    {leads.map(l => (
                                        <option key={l.id} value={l.id}>{l.name} {l.company ? `(${l.company})` : ''}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="space-y-2">
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Assign Opportunity To</label>
                                <select className="w-full px-6 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-primary/10 transition-all font-bold text-slate-700 h-[60px]" value={form.assignedTo} onChange={e => setForm({ ...form, assignedTo: e.target.value })}>
                                    <option value="">Choose team member...</option>
                                    {users.map(u => (
                                        <option key={u.id} value={u.id}>{u.name || u.username}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="space-y-2">
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Expected Closure Date</label>
                                <input type="date" className="w-full px-6 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-primary/10 transition-all font-bold text-slate-700 h-[60px]" value={form.closeDate} onChange={e => setForm({ ...form, closeDate: e.target.value })} />
                            </div>

                            <div className="p-6 bg-slate-50 rounded-[2rem] border border-slate-100">
                                <div className="flex justify-between items-center mb-4">
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Win Probability</label>
                                    <span className="text-sm font-black bg-white px-3 py-1 rounded-full border shadow-sm" style={{ color: theme.primaryColor, borderColor: `${theme.primaryColor}33` }}>{form.probability}%</span>
                                </div>
                                <input type="range" min="0" max="100" step="10" className="w-full h-2 bg-white border border-slate-200 rounded-lg appearance-none cursor-pointer" style={{ accentColor: theme.primaryColor }} value={form.probability} onChange={e => setForm({ ...form, probability: e.target.value })} />
                                <div className="flex justify-between mt-2 px-1">
                                    <span className="text-[9px] font-black text-rose-400 uppercase tracking-widest">Low</span>
                                    <span className="text-[9px] font-black text-emerald-400 uppercase tracking-widest">High</span>
                                </div>
                            </div>

                            <button type="submit" className="w-full text-white py-5 rounded-[1.5rem] font-black text-xs uppercase tracking-[0.2em] transition-all shadow-xl active:scale-[0.98] mt-2" style={{ backgroundColor: theme.primaryColor, boxShadow: `0 20px 25px -5px ${theme.primaryColor}33` }}>
                                {editingId ? 'Update Opportunity' : 'Launch Opportunity'}
                            </button>
                        </form>
                    </motion.div>
                </div>
            )}
        </div>
    );
}
