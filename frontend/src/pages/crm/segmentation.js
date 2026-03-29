import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { FiTarget, FiUsers, FiFilter, FiTrendingUp, FiSettings, FiArrowRight, FiInfo, FiLayers, FiDatabase, FiX, FiPhone, FiMail } from 'react-icons/fi';
import { useTheme } from '@/context/ThemeContext';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'react-toastify';

export default function CustomerSegmentation() {
    const { theme } = useTheme();
    const [segments, setSegments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    
    // Member list states
    const [showMembers, setShowMembers] = useState(false);
    const [selectedSegment, setSelectedSegment] = useState(null);
    const [members, setMembers] = useState([]);
    const [loadingMembers, setLoadingMembers] = useState(false);

    const [form, setForm] = useState({
        name: '',
        description: '',
        criteria: {
            minPurchase: '',
            minVisits: '',
            customerType: '',
            minBalance: '',
            schemeStatus: '',
            lastActivityDays: ''
        }
    });

    useEffect(() => {
        fetchSegments();
    }, []);

    const fetchSegments = async () => {
        try {
            const res = await api.get('/crm/segments');
            setSegments(res.data);
        } catch (err) {
            toast.error('Failed to fetch segments');
        } finally {
            setLoading(false);
        }
    };

    const fetchMembers = async (segment) => {
        setSelectedSegment(segment);
        setShowMembers(true);
        setLoadingMembers(true);
        try {
            const res = await api.get(`/crm/segments/${segment.id}/customers`);
            setMembers(res.data);
        } catch (err) {
            toast.error('Failed to fetch segment members');
            setShowMembers(false);
        } finally {
            setLoadingMembers(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            await api.post('/crm/segments', form);
            toast.success('Segment defined successfully');
            setShowModal(false);
            setForm({ 
                name: '', 
                description: '', 
                criteria: { 
                    minPurchase: '', 
                    minVisits: '', 
                    customerType: '',
                    minBalance: '',
                    schemeStatus: '',
                    lastActivityDays: ''
                } 
            });
            fetchSegments();
        } catch (err) {
            toast.error('Failed to create segment');
        }
    };

    return (
        <div className="p-8 w-full max-w-[1920px] mx-auto min-h-screen" style={{ backgroundColor: 'var(--background)' }}>
            <header className="mb-12 flex flex-col md:flex-row md:items-end justify-between gap-6">
                <div>
                    <div className="flex items-center gap-3 mb-2">
                        <div className="w-10 h-10 rounded-2xl flex items-center justify-center shadow-sm" style={{ backgroundColor: 'var(--primary-light)', color: 'var(--primary)' }}>
                            <FiTarget className="text-xl" />
                        </div>
                        <span className="text-[10px] font-black uppercase tracking-[0.4em]" style={{ color: 'var(--primary)' }}>Behavioral Intelligence</span>
                    </div>
                    <h1 className="text-5xl font-black tracking-tightest mb-4" style={{ color: 'var(--text-primary)' }}>
                        Customer <span className="italic font-light" style={{ color: 'var(--primary)' }}>Segmentation</span>
                    </h1>
                    <p className="font-bold text-xs uppercase tracking-widest max-w-2xl" style={{ color: 'var(--text-secondary)' }}>
                        Advanced algorithmic grouping of your customer base based on purchase behavior, recency, and financial health.
                    </p>
                </div>
                
                <button 
                    onClick={() => setShowModal(true)}
                    className="flex items-center gap-3 px-8 py-4 text-white rounded-[1.5rem] font-black uppercase text-[10px] tracking-widest transition-all hover:shadow-2xl active:scale-95 border-none"
                    style={{ backgroundColor: 'var(--primary)', boxShadow: `0 20px 25px -5px var(--primary-light)` }}
                >
                    <FiLayers /> Define New Segment
                </button>
            </header>

            {loading ? (
                <div className="py-20 text-center font-black text-slate-300 uppercase tracking-widest animate-pulse">Analyzing Customer Cohorts...</div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-8">
                    {segments.map((segment, idx) => (
                        <motion.div
                            key={segment.id}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: idx * 0.1 }}
                            className="rounded-[3rem] p-10 border shadow-2xl group relative overflow-hidden flex flex-col h-full"
                            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                        >
                            <div className="absolute top-0 left-0 w-32 h-32 rounded-full -ml-16 -mt-16 blur-2xl transition-all duration-700" style={{ backgroundColor: 'var(--primary-light)', opacity: 0.1 }}></div>
                            
                            <div className="flex items-start justify-between mb-8 relative z-10">
                                <div className="p-4 rounded-[1.5rem] transition-all shadow-inner duration-500" style={{ backgroundColor: 'var(--background)', color: 'var(--primary)' }}>
                                    <FiTarget size={24} />
                                </div>
                                <div className="flex items-center gap-2 px-4 py-2 rounded-full border text-[9px] font-black uppercase tracking-widest" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
                                    <FiUsers /> {segment._count?.customers || 0} Members
                                </div>
                            </div>

                            <div className="flex-1 mb-8 relative z-10">
                                <h2 className="text-2xl font-black tracking-tight mb-2 transition-colors" style={{ color: 'var(--text-primary)' }}>{segment.name}</h2>
                                <p className="font-bold text-sm leading-relaxed mb-6" style={{ color: 'var(--text-secondary)' }}>{segment.description || 'Global segment generated by automated behavior tracking.'}</p>
                                
                                <div className="grid grid-cols-2 gap-3">
                                    <div className="flex flex-col p-4 rounded-2xl border shadow-inner" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                                        <span className="text-[9px] font-black uppercase tracking-widest text-slate-500 mb-1">Automation</span>
                                        <span className="text-[10px] font-bold uppercase italic" style={{ color: 'var(--primary)' }}>Dynamic Sync</span>
                                    </div>
                                    <div className="flex flex-col p-4 rounded-2xl border shadow-inner" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                                        <span className="text-[9px] font-black uppercase tracking-widest text-slate-500 mb-1">Campaigns</span>
                                        <span className="text-[10px] font-bold uppercase" style={{ color: 'var(--primary)' }}>{segment._count?.campaigns || 0} Active</span>
                                    </div>
                                </div>
                            </div>

                            <div className="flex gap-4 relative z-10">
                                <button 
                                    onClick={() => fetchMembers(segment)}
                                    className="flex-1 px-6 py-4 rounded-2xl text-[10px] font-black text-white uppercase tracking-widest transition-all shadow-xl hover:scale-105" 
                                    style={{ backgroundColor: 'var(--text-primary)' }}
                                >
                                    View Members
                                </button>
                                <button className="w-14 h-14 rounded-2xl flex items-center justify-center transition-all border hover:bg-slate-100 dark:hover:bg-slate-800" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
                                    <FiSettings size={18} />
                                </button>
                            </div>
                        </motion.div>
                    ))}
                    {!loading && segments.length === 0 && (
                        <div className="col-span-full py-32 text-center">
                            <FiTarget className="mx-auto text-7xl text-slate-100 mb-6" />
                            <p className="font-black text-slate-300 uppercase tracking-[0.3em]">No custom segments defined</p>
                            <p className="text-slate-400 font-bold text-xs mt-2 uppercase">Create your first behavioral cohort to start targeted engagement</p>
                        </div>
                    )}
                </div>
            )}

            {/* Modal: Define Segment */}
            <AnimatePresence>
                {showModal && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
                        <motion.div 
                            initial={{ opacity: 0, scale: 0.95, y: 20 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: 20 }}
                            className="rounded-[3rem] shadow-2xl w-full max-w-4xl overflow-hidden border"
                            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                        >
                            <div className="p-8 border-b flex justify-between items-center" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                                <div>
                                    <h2 className="text-3xl font-black tracking-tight" style={{ color: 'var(--text-primary)' }}>Define Advanced Segment</h2>
                                    <p className="text-[10px] font-black uppercase tracking-widest mt-1 text-slate-500">Create a behavioral customer cohort with multiple filters</p>
                                </div>
                                <button onClick={() => setShowModal(false)} className="w-12 h-12 rounded-2xl flex items-center justify-center transition-all bg-white/5 hover:bg-white/10 text-slate-500">
                                    <FiX size={24} />
                                </button>
                            </div>
                            
                            <form onSubmit={handleSubmit} className="p-8 space-y-8 max-h-[75vh] overflow-y-auto custom-scrollbar">
                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                                    <div className="space-y-6">
                                        <div>
                                            <label className="text-[10px] font-black uppercase tracking-[0.2em] mb-2 block text-slate-500">Segment Name</label>
                                            <input 
                                                required 
                                                className="w-full border rounded-2xl p-4 font-bold focus:outline-none focus:ring-4 transition-all"
                                                style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)', '--tw-ring-color': 'var(--primary-light)' }}
                                                placeholder="e.g. VIP High Velocity Shoppers"
                                                value={form.name}
                                                onChange={e => setForm({ ...form, name: e.target.value })}
                                            />
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-black uppercase tracking-[0.2em] mb-2 block text-slate-500">Internal Description</label>
                                            <textarea 
                                                className="w-full border rounded-2xl p-4 font-bold h-32 focus:outline-none focus:ring-4 transition-all"
                                                style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)', '--tw-ring-color': 'var(--primary-light)' }}
                                                placeholder="What behavior is this segment tracking?"
                                                value={form.description}
                                                onChange={e => setForm({ ...form, description: e.target.value })}
                                            />
                                        </div>
                                    </div>

                                    <div className="rounded-[2.5rem] p-8 border grid grid-cols-1 gap-6 shadow-inner" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                                        <h3 className="font-black text-[10px] uppercase tracking-[0.3em] flex items-center gap-2 mb-2" style={{ color: 'var(--primary)' }}>
                                            <FiFilter /> Algorithmic Filters
                                        </h3>
                                        
                                        <div className="grid grid-cols-2 gap-4">
                                            <div>
                                                <label className="text-[9px] font-black uppercase mb-1.5 block text-slate-500">Min Purchase (₹)</label>
                                                <input 
                                                    type="number"
                                                    className="w-full border rounded-xl p-3 font-bold text-xs focus:ring-2 outline-none"
                                                    style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                                                    value={form.criteria.minPurchase}
                                                    onChange={e => setForm({ ...form, criteria: { ...form.criteria, minPurchase: e.target.value } })}
                                                />
                                            </div>
                                            <div>
                                                <label className="text-[9px] font-black uppercase mb-1.5 block text-slate-500">Min Visit Count</label>
                                                <input 
                                                    type="number"
                                                    className="w-full border rounded-xl p-3 font-bold text-xs focus:ring-2 outline-none"
                                                    style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                                                    value={form.criteria.minVisits}
                                                    onChange={e => setForm({ ...form, criteria: { ...form.criteria, minVisits: e.target.value } })}
                                                />
                                            </div>
                                            <div>
                                                <label className="text-[9px] font-black uppercase mb-1.5 block text-slate-500">Outstanding Balance (₹)</label>
                                                <input 
                                                    type="number"
                                                    className="w-full border rounded-xl p-3 font-bold text-xs focus:ring-2 outline-none"
                                                    style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                                                    value={form.criteria.minBalance}
                                                    onChange={e => setForm({ ...form, criteria: { ...form.criteria, minBalance: e.target.value } })}
                                                />
                                            </div>
                                            <div>
                                                <label className="text-[9px] font-black uppercase mb-1.5 block text-slate-500">Recency (Last X Days)</label>
                                                <input 
                                                    type="number"
                                                    className="w-full border rounded-xl p-3 font-bold text-xs focus:ring-2 outline-none"
                                                    style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                                                    value={form.criteria.lastActivityDays}
                                                    onChange={e => setForm({ ...form, criteria: { ...form.criteria, lastActivityDays: e.target.value } })}
                                                />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-2 gap-4">
                                            <div>
                                                <label className="text-[9px] font-black uppercase mb-1.5 block text-slate-500">Customer Type</label>
                                                <select 
                                                    className="w-full border rounded-xl p-3 font-bold text-xs outline-none focus:ring-2 shadow-sm"
                                                    style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                                                    value={form.criteria.customerType}
                                                    onChange={e => setForm({ ...form, criteria: { ...form.criteria, customerType: e.target.value } })}
                                                >
                                                    <option value="">Any Type</option>
                                                    <option value="REGULAR">Regular</option>
                                                    <option value="VIP">VIP</option>
                                                    <option value="WHOLESALE">Wholesale</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label className="text-[9px] font-black uppercase mb-1.5 block text-slate-500">Scheme Participation</label>
                                                <select 
                                                    className="w-full border rounded-xl p-3 font-bold text-xs outline-none focus:ring-2 shadow-sm"
                                                    style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                                                    value={form.criteria.schemeStatus}
                                                    onChange={e => setForm({ ...form, criteria: { ...form.criteria, schemeStatus: e.target.value } })}
                                                >
                                                    <option value="">Doesn't Matter</option>
                                                    <option value="ACTIVE">Has Active Scheme</option>
                                                </select>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <button 
                                    type="submit" 
                                    className="w-full py-6 text-white rounded-[2rem] font-black uppercase text-xs tracking-[0.3em] shadow-2xl transition-all active:scale-95 border-none mt-4"
                                    style={{ backgroundColor: 'var(--primary)', boxShadow: `0 20px 25px -10px var(--primary-light)` }}
                                >
                                    Generate Behavioral Cohort
                                </button>
                            </form>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Modal: View Members */}
            <AnimatePresence>
                {showMembers && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-slate-900/60 backdrop-blur-md">
                        <motion.div 
                            initial={{ opacity: 0, scale: 0.95, y: 30 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: 30 }}
                            className="rounded-[3.5rem] shadow-2xl w-full max-w-5xl overflow-hidden border flex flex-col max-h-[85vh]"
                            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                        >
                            <div className="p-10 border-b flex justify-between items-center" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                                <div className="flex items-center gap-6">
                                    <div className="w-16 h-16 rounded-3xl flex items-center justify-center shadow-lg text-white" style={{ backgroundColor: 'var(--primary)' }}>
                                        <FiUsers size={32} />
                                    </div>
                                    <div>
                                        <h2 className="text-3xl font-black tracking-tight" style={{ color: 'var(--text-primary)' }}>{selectedSegment?.name}</h2>
                                        <div className="flex items-center gap-3 mt-1">
                                            <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Cohort Members</span>
                                            <div className="w-1 h-1 rounded-full bg-slate-400"></div>
                                            <span className="text-[10px] font-black uppercase tracking-widest text-[#3b82f6]">{members.length} Identified</span>
                                        </div>
                                    </div>
                                </div>
                                <button onClick={() => setShowMembers(false)} className="w-14 h-14 rounded-2xl flex items-center justify-center transition-all hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500">
                                    <FiX size={28} />
                                </button>
                            </div>

                            <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
                                {loadingMembers ? (
                                    <div className="py-20 text-center font-black text-slate-300 uppercase animate-pulse tracking-[0.2em]">Syncing identified customers...</div>
                                ) : members.length === 0 ? (
                                    <div className="py-20 text-center text-slate-400">
                                        <FiUsers className="mx-auto text-6xl mb-4 opacity-20" />
                                        <p className="font-black uppercase tracking-[0.2em]">No customers match these criteria yet.</p>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                        {members.map((member, i) => (
                                            <motion.div 
                                                key={member.id}
                                                initial={{ opacity: 0, y: 10 }}
                                                animate={{ opacity: 1, y: 0 }}
                                                transition={{ delay: i * 0.03 }}
                                                className="p-6 rounded-[2rem] border shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
                                                style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}
                                            >
                                                <div>
                                                    <div className="flex justify-between items-start mb-4">
                                                        <div className="w-10 h-10 rounded-2xl bg-blue-500/10 flex items-center justify-center text-blue-500 font-black text-xs">
                                                            {member.name.charAt(0)}
                                                        </div>
                                                        <span className="text-[8px] font-black px-2 py-0.5 rounded-full border uppercase tracking-widest" style={{ color: 'var(--primary)', borderColor: 'var(--primary-light)' }}>
                                                            {member.customerType || 'Regular'}
                                                        </span>
                                                    </div>
                                                    <h3 className="font-black text-sm mb-3" style={{ color: 'var(--text-primary)' }}>{member.name}</h3>
                                                    <div className="space-y-2 opacity-60">
                                                        <div className="flex items-center gap-2 text-[10px] font-bold">
                                                            <FiPhone size={12} /> {member.phone}
                                                        </div>
                                                        {member.email && (
                                                            <div className="flex items-center gap-2 text-[10px] font-bold">
                                                                <FiMail size={12} /> {member.email}
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                                <button className="mt-6 w-full py-2.5 rounded-xl border border-dashed text-[9px] font-black uppercase tracking-widest hover:bg-slate-50 transition-colors" style={{ color: 'var(--text-secondary)', borderColor: 'var(--border)' }}>
                                                    Member 360 Profile
                                                </button>
                                            </motion.div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
}
