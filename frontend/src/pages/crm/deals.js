import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { motion } from 'framer-motion';
import { FiPlus, FiMoreHorizontal, FiDollarSign, FiCalendar, FiUser, FiArrowRight, FiBriefcase } from 'react-icons/fi';
import { useTheme } from '@/context/ThemeContext';

export default function Deals() {
    const [deals, setDeals] = useState([]);
    const [stages, setStages] = useState([]);
    const [loading, setLoading] = useState(true);
    const { theme } = useTheme();
    const [leads, setLeads] = useState([]);
    const [users, setUsers] = useState([]);
    const [showModal, setShowModal] = useState(false);
    const [form, setForm] = useState({ title: '', value: '', stage: '', leadId: '', assignedTo: '', probability: 50 });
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
            probability: deal.probability
        });
        setEditingId(deal.id);
        setShowModal(true);
    };

    const formatCurrency = (val) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumSignificantDigits: 3 }).format(val);

    return (
        <div className="p-8 h-[calc(100vh-64px)] overflow-hidden flex flex-col bg-slate-50/30">
            <header className="flex justify-between items-center mb-10 flex-shrink-0 animate-in fade-in slide-in-from-top-4 duration-700">
                <div>
                    <h1 className="text-4xl font-black text-slate-900 tracking-tightest">Pipeline</h1>
                    <div className="flex items-center gap-3 mt-2">
                        <div className="flex -space-x-1.5 overflow-hidden">
                            {[1, 2, 3].map(i => (
                                <div key={i} className="inline-block h-5 w-5 rounded-full ring-2 ring-white bg-slate-100 border border-slate-200"></div>
                            ))}
                        </div>
                        <p className="text-slate-400 font-bold text-[11px] uppercase tracking-widest pl-1">
                            <span className="animate-pulse mr-2" style={{ color: theme.primaryColor }}>●</span>
                            Real-time Opportunity Tracking
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-4">
                    <div className="hidden md:flex flex-col items-end mr-2">
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Total Value</span>
                        <span className="text-lg font-black text-slate-800 tracking-tighter">
                            {formatCurrency(deals.reduce((sum, d) => sum + Number(d.value), 0))}
                        </span>
                    </div>
                    <button
                        onClick={() => {
                            setEditingId(null);
                            setForm({ title: '', value: '', stage: stages[0]?.name || '', leadId: '', assignedTo: '', probability: 50 });
                            setShowModal(true);
                        }}
                        className="group relative flex items-center gap-2 text-white px-8 py-4 rounded-[1.5rem] font-black transition-all shadow-2xl active:scale-95 overflow-hidden"
                        style={{ backgroundColor: theme.primaryColor, boxShadow: `0 20px 25px -5px ${theme.primaryColor}33` }}
                    >
                        <div className="absolute inset-0 bg-gradient-to-tr from-white/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
                        <FiPlus className="text-xl" />
                        <span className="text-xs uppercase tracking-widest">New Deal</span>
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
                                <div key={stage.id} className="w-80 flex flex-col h-full rounded-[2.5rem] bg-white/40 border border-slate-200/50 flex-shrink-0 backdrop-blur-xl animate-in fade-in slide-in-from-right-4 duration-500 shadow-sm transition-shadow hover:shadow-md">
                                    {/* Header */}
                                    <div className="p-6 rounded-t-3xl sticky top-0 z-20">
                                        <div className="flex justify-between items-start mb-4">
                                            <div className={`h-1.5 w-12 rounded-full ${config.bar} shadow-sm`}></div>
                                            <div className="flex items-center gap-1.5 px-2.5 py-1 bg-white/80 rounded-full border border-slate-100 shadow-sm backdrop-blur-md">
                                                <span className="text-[10px] font-black text-slate-700">{stageDeals.length}</span>
                                            </div>
                                        </div>
                                        <h3 className="font-black text-xs uppercase tracking-[0.2em] text-slate-400">{config.label}</h3>
                                        <div className="mt-1 flex items-baseline gap-1">
                                            <span className="text-xl font-black text-slate-800 tracking-tighter">{formatCurrency(stageValue).split('.')[0]}</span>
                                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Total</span>
                                        </div>
                                    </div>

                                    {/* Droppable Area */}
                                    <Droppable droppableId={stage.name}>
                                        {(provided, snapshot) => (
                                            <div
                                                {...provided.droppableProps}
                                                ref={provided.innerRef}
                                                className={`flex-1 overflow-y-auto px-4 pb-6 space-y-4 transition-all duration-300 ${snapshot.isDraggingOver ? 'bg-slate-200/20 px-5' : ''}`}
                                            >
                                                {stageDeals.length === 0 && !snapshot.isDraggingOver && (
                                                    <div className="py-10 text-center space-y-3 opacity-30 select-none">
                                                        <div className="w-12 h-12 rounded-2xl bg-slate-50 border-2 border-dashed border-slate-200 mx-auto flex items-center justify-center text-slate-300">
                                                            <FiBriefcase size={20} />
                                                        </div>
                                                        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Empty Stage</p>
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
                                                                initial={{ opacity: 0, y: 10 }}
                                                                animate={{ opacity: 1, y: 0 }}
                                                                style={{ ...provided.draggableProps.style }}
                                                                className={`bg-white p-5 rounded-[2rem] border border-slate-100/80 cursor-grab active:cursor-grabbing group transition-all duration-300 ${snapshot.isDragging ? 'shadow-2xl rotate-1 scale-105 z-50 ring-4 border-primary/20 bg-slate-50' : 'shadow-sm hover:shadow-xl hover:-translate-y-1'}`}
                                                            >
                                                                <div className="flex justify-between items-start mb-4">
                                                                    <div className={`text-[9px] font-black px-3 py-1 rounded-full uppercase tracking-[0.15em] border ${config.color.includes('blue') ? 'bg-blue-50 border-blue-100 text-blue-600' : config.color.includes('indigo') ? 'bg-indigo-50 border-indigo-100 text-indigo-600' : config.color.includes('green') ? 'bg-emerald-50 border-emerald-100 text-emerald-600' : 'bg-slate-50 border-slate-100 text-slate-500'}`}>
                                                                        {config.label}
                                                                    </div>
                                                                    <div className="w-8 h-8 rounded-full bg-slate-50 flex items-center justify-center text-slate-300 group-hover:text-primary transition-colors cursor-pointer opacity-0 group-hover:opacity-100">
                                                                        <FiMoreHorizontal size={14} />
                                                                    </div>
                                                                </div>

                                                                <h4 className="font-black text-slate-800 mb-1 leading-tight text-lg tracking-tight transition-colors group-hover:text-amber-600" style={{ '--tw-text-opacity': '1' }}>{deal.title}</h4>
                                                                <div className="flex items-center gap-1.5 mb-5">
                                                                    <span className="text-lg font-black text-slate-900 tracking-tighter">{formatCurrency(deal.value)}</span>
                                                                    <div className="w-1 h-1 rounded-full bg-slate-300" />
                                                                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{deal.probability}% Prob.</span>
                                                                </div>

                                                                {/* Probability Journey */}
                                                                <div className="relative w-full h-1 bg-slate-100 rounded-full mb-6 overflow-hidden">
                                                                    <motion.div
                                                                        initial={{ width: 0 }}
                                                                        animate={{ width: `${deal.probability}%` }}
                                                                        transition={{ duration: 1, ease: 'easeOut' }}
                                                                        className="absolute inset-y-0 left-0 rounded-full shadow-[0_0_8px_rgba(0,0,0,0.1)]"
                                                                        style={{ backgroundColor: deal.probability > 75 ? theme.primaryColor : deal.probability > 40 ? '#f59e0b' : '#ef4444' }}
                                                                    ></motion.div>
                                                                </div>

                                                                <div className="flex items-center justify-between pt-4 border-t border-slate-50/80">
                                                                    {deal.assignedUser ? (
                                                                        <div className="flex items-center gap-2 group/user cursor-pointer">
                                                                            <div className="w-7 h-7 rounded-2xl bg-gradient-to-tr from-slate-100 to-slate-200 border border-slate-200 flex items-center justify-center font-black text-slate-500 text-[10px] shadow-sm transform group-hover/user:scale-110 transition-transform">
                                                                                {deal.assignedUser.name[0]}
                                                                            </div>
                                                                            <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest group-hover/user:text-primary transition-colors">{deal.assignedUser.name.split(' ')[0]}</span>
                                                                        </div>
                                                                    ) : (
                                                                        <div className="flex items-center gap-2 grayscale group-hover:grayscale-0 transition-all opacity-40">
                                                                            <div className="w-7 h-7 rounded-2xl bg-slate-100 border-2 border-dashed border-slate-200 flex items-center justify-center text-slate-400">
                                                                                <FiUser size={12} />
                                                                            </div>
                                                                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Unassigned</span>
                                                                        </div>
                                                                    )}

                                                                    <div className="flex items-center gap-1 text-[9px] font-black text-slate-400 uppercase tracking-widest">
                                                                        <FiCalendar size={10} className="mb-0.5" />
                                                                        {new Date(deal.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                                                                    </div>
                                                                </div>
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
