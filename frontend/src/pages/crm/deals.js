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
        <div className="p-8 w-full h-[calc(100vh-64px)] overflow-hidden flex flex-col font-sans relative" style={{ backgroundColor: 'var(--background)' }}>
            {/* Mesh Gradient Background */}
            <div className="absolute top-0 right-0 w-[500px] h-[500px] rounded-full blur-[120px] -mr-64 -mt-64 pointer-events-none opacity-50" style={{ backgroundColor: 'var(--primary-light)' }}></div>
            <div className="absolute bottom-0 left-0 w-[400px] h-[400px] rounded-full blur-[100px] -ml-48 -mb-48 pointer-events-none opacity-30" style={{ backgroundColor: 'var(--info-light)' }}></div>

            <header className="flex justify-between items-end mb-10 flex-shrink-0 animate-in fade-in slide-in-from-top-4 duration-1000 relative z-10">
                <div className="space-y-1">
                    <div className="flex items-center gap-3 mb-1">
                        <div className="w-8 h-8 rounded-xl flex items-center justify-center group transition-all cursor-default hover:text-white" style={{ backgroundColor: 'var(--primary-light)', color: 'var(--primary)', hoverBackgroundColor: 'var(--primary)' }}>
                            <FiBriefcase className="text-sm" />
                        </div>
                        <span className="text-[10px] font-black uppercase tracking-[0.3em]" style={{ color: 'var(--primary)' }}>Opportunity Hub</span>
                    </div>
                    <h1 className="text-5xl font-black tracking-tightest leading-none" style={{ color: 'var(--text-primary)' }}>
                        Deals <span className="font-light italic" style={{ color: 'var(--primary)' }}>Pipeline</span>
                    </h1>
                    <p className="font-bold text-xs uppercase tracking-widest mt-4 flex items-center gap-2" style={{ color: 'var(--text-secondary)' }}>
                        <span className="flex h-2 w-2 rounded-full animate-pulse" style={{ backgroundColor: 'var(--success)' }}></span>
                        Tracking {deals.length} active opportunities across {stages.length} stages
                    </p>
                </div>

                <div className="flex items-center gap-6 backdrop-blur-xl p-3 rounded-[2.5rem] border shadow-2xl" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                    <div className="flex items-center gap-8 px-6 border-r" style={{ borderColor: 'var(--border)' }}>
                        <div className="flex flex-col">
                            <span className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: 'var(--text-secondary)' }}>Est. Revenue</span>
                            <span className="text-2xl font-black tracking-tighter tabular-nums leading-none" style={{ color: 'var(--text-primary)' }}>
                                {formatCurrency(deals.reduce((sum, d) => sum + Number(d.value), 0))}
                            </span>
                        </div>
                        <div className="flex flex-col">
                            <span className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: 'var(--text-secondary)' }}>Win Rate</span>
                            <span className="text-2xl font-black tracking-tighter leading-none" style={{ color: 'var(--success)' }}>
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
                        className="group relative flex items-center gap-3 text-white px-10 py-5 rounded-[2rem] font-black transition-all shadow-xl active:scale-95 overflow-hidden"
                        style={{ backgroundColor: 'var(--primary)', boxShadow: `0 20px 40px -10px var(--primary-light)` }}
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
                                <div key={stage.id} className="w-[340px] flex flex-col h-full rounded-[3rem] border flex-shrink-0 backdrop-blur-md animate-in fade-in slide-in-from-right-4 duration-700 shadow-[0_8px_32px_0_rgba(31,38,135,0.07)] transition-all hover:shadow-xl" style={{ backgroundColor: 'var(--surface-light)', borderColor: 'var(--border)' }}>
                                    {/* Header */}
                                    <div className="p-8 pb-4 rounded-t-[3rem] sticky top-0 z-20">
                                        <div className="flex justify-between items-center mb-6">
                                            <div className="flex items-center gap-2">
                                                <div className={`h-3 w-3 rounded-full shadow-[0_0_12px_rgba(0,0,0,0.1)] animate-pulse`} style={{ backgroundColor: `var(--${colorBase === 'blue' ? 'info' : colorBase === 'indigo' ? 'primary' : colorBase === 'green' ? 'success' : 'text-secondary'})` }}></div>
                                                <h3 className="font-black text-[10px] uppercase tracking-[0.3em]" style={{ color: 'var(--text-secondary)' }}>{config.label}</h3>
                                            </div>
                                            <div className="flex items-center gap-1.5 px-3 py-1 rounded-full border shadow-sm backdrop-blur-md" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                                                <span className="text-[10px] font-black tabular-nums" style={{ color: 'var(--text-primary)' }}>{stageDeals.length}</span>
                                            </div>
                                        </div>
                                        <div className="flex items-baseline justify-between">
                                            <div className="flex items-baseline gap-1">
                                                <span className="text-2xl font-black tracking-tighter tabular-nums" style={{ color: 'var(--text-primary)' }}>{formatCurrency(stageValue).split('.')[0]}</span>
                                                <span className="text-[9px] font-black uppercase tracking-widest pl-0.5" style={{ color: 'var(--text-secondary)' }}>Vol.</span>
                                            </div>
                                            <div className="flex items-center gap-1 text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full border" style={{ color: 'var(--success)', backgroundColor: 'var(--success-light)', borderColor: 'var(--success-border)' }}>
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
                                                className={`flex-1 overflow-y-auto px-5 pb-8 space-y-5 transition-all duration-500 scrollbar-hide ${snapshot.isDraggingOver ? 'bg-[var(--primary-light)] rounded-b-[3rem]' : ''}`}
                                            >
                                                {stageDeals.length === 0 && !snapshot.isDraggingOver && (
                                                    <div className="py-20 text-center space-y-4 opacity-20 select-none group/empty">
                                                        <div className="w-16 h-16 rounded-[2rem] border-2 border-dashed mx-auto flex items-center justify-center group-hover/empty:scale-110 transition-transform duration-500" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
                                                            <FiLayout size={24} />
                                                        </div>
                                                        <p className="text-[10px] font-black uppercase tracking-[0.2em]" style={{ color: 'var(--text-secondary)' }}>Resting Phase</p>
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
                                                                className={`p-6 rounded-[2.5rem] border cursor-grab active:cursor-grabbing group transition-all duration-500 backdrop-blur-sm ${snapshot.isDragging ? 'shadow-[0_40px_80px_-15px_rgba(0,0,0,0.2)] rotate-2 scale-105 z-50 ring-8 ring-[var(--primary-light)] border-[var(--primary-border)]' : 'shadow-sm hover:shadow-xl'}`}
                                                                style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                                                            >
                                                                <div className="flex justify-between items-start mb-5">
                                                                    <div className={`text-[8px] font-black px-4 py-1.5 rounded-full uppercase tracking-[0.2em] border shadow-sm ${colorBase === 'blue' ? 'bg-[var(--info-light)] border-[var(--info-border)] text-[var(--info)]' : colorBase === 'indigo' ? 'bg-[var(--primary-light)] border-[var(--primary-border)] text-[var(--primary)]' : colorBase === 'green' ? 'bg-[var(--success-light)] border-[var(--success-border)] text-[var(--success)]' : 'bg-[var(--background)] border-[var(--border)] text-[var(--text-secondary)]'}`}>
                                                                        {config.label}
                                                                    </div>
                                                                    <div className="w-9 h-9 rounded-2xl border flex items-center justify-center transition-all cursor-pointer opacity-0 group-hover:opacity-100 hover:shadow-md" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-secondary)', hoverColor: 'var(--primary)', hoverBackgroundColor: 'var(--surface)' }}>
                                                                        <FiMoreHorizontal size={14} />
                                                                    </div>
                                                                </div>

                                                                <h4 className="font-black mb-2 leading-tight text-lg tracking-tighter transition-colors cursor-pointer flex items-center gap-2" style={{ color: 'var(--text-primary)', hoverColor: 'var(--primary)' }} onClick={(e) => { e.stopPropagation(); deal.customerId && router.push(`/crm/customer-360/${deal.customerId}`); }}>
                                                                    {deal.title}
                                                                    {deal.customerId && <FiExternalLink size={14} className="opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: 'var(--primary)' }} />}
                                                                </h4>
                                                                
                                                                <div className="flex items-center gap-2 mb-6">
                                                                    <span className="text-xl font-black tracking-tight tabular-nums" style={{ color: 'var(--text-primary)' }}>{formatCurrency(deal.value)}</span>
                                                                    <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: 'var(--border)' }} />
                                                                    <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>
                                                                        <FiActivity size={10} style={{ color: 'var(--primary)' }} />
                                                                        {deal.probability}%
                                                                    </div>
                                                                </div>

                                                                {/* Interactive Probability Bar */}
                                                                <div className="relative w-full h-1.5 rounded-full mb-7 overflow-hidden border" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                                                                    <motion.div
                                                                        initial={{ width: 0 }}
                                                                        animate={{ width: `${deal.probability}%` }}
                                                                        transition={{ duration: 1.5, ease: 'circOut' }}
                                                                        className="absolute inset-y-0 left-0 rounded-full shadow-[0_0_15px_rgba(0,0,0,0.1)]"
                                                                        style={{ 
                                                                            background: `linear-gradient(90deg, ${deal.probability > 75 ? 'var(--success)' : deal.probability > 40 ? 'var(--warning)' : 'var(--danger)'} 0%, #fff 200%)`,
                                                                            boxShadow: `0 0 10px ${deal.probability > 75 ? 'var(--success)' : deal.probability > 40 ? 'var(--warning)' : 'var(--danger)'}66`
                                                                        }}
                                                                    ></motion.div>
                                                                </div>

                                                                <div className="grid grid-cols-2 gap-4 pt-5 border-t" style={{ borderColor: 'var(--border)' }}>
                                                                    {deal.assignedUser ? (
                                                                        <div className="flex items-center gap-2.5 group/user cursor-pointer overflow-hidden">
                                                                            <div className="w-8 h-8 rounded-2xl border flex items-center justify-center font-black text-[10px] shadow-sm transform group-hover/user:scale-110 group-hover/user:rotate-3 transition-all duration-300" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
                                                                                {deal.assignedUser.name[0]}
                                                                            </div>
                                                                            <div className="flex flex-col">
                                                                                <span className="text-[9px] font-black uppercase tracking-widest leading-none mb-1" style={{ color: 'var(--text-secondary)' }}>Owner</span>
                                                                                <span className="text-[10px] font-black truncate transition-colors" style={{ color: 'var(--text-primary)', hoverColor: 'var(--primary)' }}>{deal.assignedUser.name.split(' ')[0]}</span>
                                                                            </div>
                                                                        </div>
                                                                    ) : (
                                                                        <div className="flex items-center gap-3 grayscale group-hover:grayscale-0 transition-all opacity-30">
                                                                            <div className="w-8 h-8 rounded-2xl border-2 border-dashed flex items-center justify-center" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
                                                                                <FiUser size={12} />
                                                                            </div>
                                                                            <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>Open</span>
                                                                        </div>
                                                                    )}

                                                                    <div className="flex flex-col items-end">
                                                                        <span className="text-[9px] font-black uppercase tracking-widest mb-1 leading-none" style={{ color: 'var(--text-secondary)' }}>Created</span>
                                                                        <div className="flex items-center gap-1.5 text-[10px] font-black tabular-nums uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>
                                                                            <FiCalendar size={10} className="mb-0.5" style={{ color: 'var(--text-secondary)' }} />
                                                                            {new Date(deal.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                                                                        </div>
                                                                    </div>
                                                                </div>

                                                                {deal.closeDate && (
                                                                    <div className="mt-4 flex items-center justify-center gap-2 text-[10px] font-black uppercase tracking-[0.1em] px-4 py-2 rounded-2xl border shadow-inner" style={{ color: 'var(--danger)', backgroundColor: 'var(--danger-light)', borderColor: 'var(--danger-border)' }}>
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
            </DragDropContext>            {/* Modal */}
            {showModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-md">
                    <motion.div
                        initial={{ opacity: 0, scale: 0.9, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        className="rounded-[3rem] shadow-2xl w-full max-w-lg overflow-hidden border"
                        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                    >
                        <div className="p-8 border-b flex justify-between items-center" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                            <div>
                                <h2 className="text-2xl font-black tracking-tight" style={{ color: 'var(--text-primary)' }}>{editingId ? 'Edit Deal' : 'Create New Deal'}</h2>
                                <p className="text-[10px] font-black uppercase tracking-widest mt-1" style={{ color: 'var(--text-secondary)' }}>Opportunity Management</p>
                            </div>
                            <button onClick={() => setShowModal(false)} className="w-10 h-10 rounded-2xl border flex items-center justify-center transition-all shadow-sm hover:shadow-md active:scale-90 font-bold" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text-secondary)', hoverColor: 'var(--danger)' }}>✕</button>
                        </div>
                        <form onSubmit={handleSubmit} className="p-8 space-y-6">
                            <div className="space-y-2">
                                <label className="block text-[10px] font-black uppercase tracking-widest ml-1" style={{ color: 'var(--text-secondary)' }}>Deal Title</label>
                                <input required className="w-full px-6 py-4 border rounded-2xl focus:outline-none focus:ring-4 transition-all font-bold placeholder:text-[var(--text-secondary)]" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)', '--tw-ring-color': 'var(--primary-light)' }} value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="e.g. Website Redesign" />
                            </div>

                            <div className="grid grid-cols-2 gap-6">
                                <div className="space-y-2">
                                    <label className="block text-[10px] font-black uppercase tracking-widest ml-1" style={{ color: 'var(--text-secondary)' }}>Deal Value (₹)</label>
                                    <div className="relative group">
                                        <span className="absolute left-6 top-1/2 -translate-y-1/2 font-bold transition-colors pr-2" style={{ color: 'var(--text-secondary)', groupFocusWithinColor: 'var(--primary)' }}>₹</span>
                                        <input type="number" required className="w-full pl-10 pr-6 py-4 border rounded-2xl focus:outline-none focus:ring-4 transition-all font-black" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)', '--tw-ring-color': 'var(--primary-light)' }} value={form.value} onChange={e => setForm({ ...form, value: e.target.value })} placeholder="0.00" />
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <label className="block text-[10px] font-black uppercase tracking-widest ml-1" style={{ color: 'var(--text-secondary)' }}>Pipeline Stage</label>
                                    <select className="w-full px-6 py-4 border rounded-2xl focus:outline-none focus:ring-4 transition-all font-bold h-[60px]" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)', '--tw-ring-color': 'var(--primary-light)' }} value={form.stage} onChange={e => setForm({ ...form, stage: e.target.value })}>
                                        {stages.map((s) => (
                                            <option key={s.id} value={s.name}>{s.name}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="block text-[10px] font-black uppercase tracking-widest ml-1" style={{ color: 'var(--text-secondary)' }}>Related Lead</label>
                                <select className="w-full px-6 py-4 border rounded-2xl focus:outline-none focus:ring-4 transition-all font-bold h-[60px]" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)', '--tw-ring-color': 'var(--primary-light)' }} value={form.leadId} onChange={e => setForm({ ...form, leadId: e.target.value })}>
                                    <option value="">Select a lead...</option>
                                    {leads.map(l => (
                                        <option key={l.id} value={l.id}>{l.name} {l.company ? `(${l.company})` : ''}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="space-y-2">
                                <label className="block text-[10px] font-black uppercase tracking-widest ml-1" style={{ color: 'var(--text-secondary)' }}>Assign Opportunity To</label>
                                <select className="w-full px-6 py-4 border rounded-2xl focus:outline-none focus:ring-4 transition-all font-bold h-[60px]" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)', '--tw-ring-color': 'var(--primary-light)' }} value={form.assignedTo} onChange={e => setForm({ ...form, assignedTo: e.target.value })}>
                                    <option value="">Choose team member...</option>
                                    {users.map(u => (
                                        <option key={u.id} value={u.id}>{u.name || u.username}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="space-y-2">
                                <label className="block text-[10px] font-black uppercase tracking-widest ml-1" style={{ color: 'var(--text-secondary)' }}>Expected Closure Date</label>
                                <input type="date" className="w-full px-6 py-4 border rounded-2xl focus:outline-none focus:ring-4 transition-all font-bold h-[60px]" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)', '--tw-ring-color': 'var(--primary-light)' }} value={form.closeDate} onChange={e => setForm({ ...form, closeDate: e.target.value })} />
                            </div>

                            <div className="p-6 rounded-[2rem] border" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                                <div className="flex justify-between items-center mb-4">
                                    <label className="block text-[10px] font-black uppercase tracking-widest ml-1" style={{ color: 'var(--text-secondary)' }}>Win Probability</label>
                                    <span className="text-sm font-black px-3 py-1 rounded-full border shadow-sm" style={{ backgroundColor: 'var(--surface)', color: 'var(--primary)', borderColor: 'var(--primary-border)' }}>{form.probability}%</span>
                                </div>
                                <input type="range" min="0" max="100" step="10" className="w-full h-2 rounded-lg appearance-none cursor-pointer border" style={{ accentColor: 'var(--primary)', backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }} value={form.probability} onChange={e => setForm({ ...form, probability: e.target.value })} />
                                <div className="flex justify-between mt-2 px-1">
                                    <span className="text-[9px] font-black uppercase tracking-widest" style={{ color: 'var(--danger)' }}>Low</span>
                                    <span className="text-[9px] font-black uppercase tracking-widest" style={{ color: 'var(--success)' }}>High</span>
                                </div>
                            </div>

                            <button type="submit" className="w-full text-white py-5 rounded-[1.5rem] font-black text-xs uppercase tracking-[0.2em] transition-all shadow-xl active:scale-[0.98] mt-2" style={{ backgroundColor: 'var(--primary)', boxShadow: `0 20px 25px -5px var(--primary-light)` }}>
                                {editingId ? 'Update Opportunity' : 'Launch Opportunity'}
                            </button>
                        </form>
                    </motion.div>
                </div>
            )}
        </div>
    );
}
