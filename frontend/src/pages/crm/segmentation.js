import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { FiTarget, FiUsers, FiFilter, FiTrendingUp, FiSettings, FiArrowRight, FiInfo, FiLayers, FiDatabase } from 'react-icons/fi';
import { useTheme } from '@/context/ThemeContext';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'react-toastify';

export default function CustomerSegmentation() {
    const { theme } = useTheme();
    const [segments, setSegments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [form, setForm] = useState({
        name: '',
        description: '',
        criteria: {
            minPurchase: '',
            minVisits: '',
            customerType: ''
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

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            await api.post('/crm/segments', form);
            toast.success('Segment defined successfully');
            setShowModal(false);
            setForm({ name: '', description: '', criteria: { minPurchase: '', minVisits: '', customerType: '' } });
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
                        Advanced algorithmic grouping of your customer base to enable hyper-personalized marketing and strategy execution.
                    </p>
                </div>
                
                <button 
                    onClick={() => setShowModal(true)}
                    className="flex items-center gap-3 px-8 py-4 text-white rounded-[1.5rem] font-black uppercase text-[10px] tracking-widest transition-all hover:scale-105 active:scale-95 border-none"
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
                                <div className="p-4 rounded-[1.5rem] transition-all shadow-inner duration-500" style={{ backgroundColor: 'var(--background)', color: 'var(--primary)' }} onMouseEnter={e => { e.currentTarget.style.backgroundColor = 'var(--primary)'; e.currentTarget.style.color = 'white'; }} onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'var(--background)'; e.currentTarget.style.color = 'var(--primary)'; }}>
                                    <FiTarget size={24} />
                                </div>
                                <div className="flex items-center gap-2 px-4 py-2 rounded-full border text-[9px] font-black uppercase tracking-widest" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
                                    <FiUsers /> {segment._count?.customers || 0} Members
                                </div>
                            </div>

                            <div className="flex-1 mb-8 relative z-10">
                                <h2 className="text-2xl font-black tracking-tight mb-2 transition-colors" style={{ color: 'var(--text-primary)' }}>{segment.name}</h2>
                                <p className="font-bold text-sm leading-relaxed mb-6" style={{ color: 'var(--text-secondary)' }}>{segment.description || 'Global segment generated by automated behavior tracking.'}</p>
                                
                                <div className="space-y-3">
                                    <div className="flex items-center justify-between p-4 rounded-2xl border shadow-inner" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ backgroundColor: 'var(--surface)', color: 'var(--text-secondary)' }}>
                                                <FiFilter size={14} />
                                            </div>
                                            <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>Criteria Logic</span>
                                        </div>
                                        <span className="text-[10px] font-bold uppercase italic" style={{ color: 'var(--primary)' }}>Algorithmic</span>
                                    </div>
                                    <div className="flex items-center justify-between p-4 rounded-2xl border shadow-inner" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ backgroundColor: 'var(--surface)', color: 'var(--text-secondary)' }}>
                                                <FiDatabase size={14} />
                                            </div>
                                            <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>Campaigns</span>
                                        </div>
                                        <span className="text-[10px] font-bold uppercase" style={{ color: 'var(--primary)' }}>{segment._count?.campaigns || 0} Active</span>
                                    </div>
                                </div>
                            </div>

                            <div className="flex gap-4 relative z-10">
                                <button className="flex-1 px-6 py-4 rounded-2xl text-[10px] font-black text-white uppercase tracking-widest transition-all shadow-xl" style={{ backgroundColor: 'var(--text-primary)', boxShadow: '0 10px 15px -3px var(--text-primary-light)' }}>
                                    View Members
                                </button>
                                <button className="w-14 h-14 rounded-2xl flex items-center justify-center transition-all border" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }} onMouseEnter={e => { e.currentTarget.style.color = 'var(--primary)'; e.currentTarget.style.borderColor = 'var(--primary-border)'; }} onMouseLeave={e => { e.currentTarget.style.color = 'var(--text-secondary)'; e.currentTarget.style.borderColor = 'var(--border)'; }}>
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

            {/* Insight Section */}
            <div className="mt-16 rounded-[3rem] p-12 text-white relative overflow-hidden shadow-2xl" style={{ backgroundColor: 'var(--text-primary)' }}>
                <div className="absolute top-0 right-0 w-96 h-96 rounded-full -mr-48 -mt-48 blur-[100px]" style={{ backgroundColor: 'var(--primary-light)', opacity: 0.2 }}></div>
                <div className="relative z-10 flex flex-col lg:flex-row items-center justify-between gap-12">
                    <div className="max-w-2xl text-center lg:text-left">
                        <h2 className="text-3xl font-black tracking-tight mb-4 flex items-center justify-center lg:justify-start gap-4 uppercase italic">
                            <FiTrendingUp style={{ color: 'var(--primary)' }} /> Segment Intelligence
                        </h2>
                        <p className="font-bold mb-8 leading-relaxed" style={{ color: 'var(--text-secondary)', opacity: 0.8 }}>
                            Our cross-matching engine analyzes purchase frequency, monetary value, and recency (RFM) to automatically surface segments with high churn risk or VIP potential.
                        </p>
                        <div className="flex flex-wrap gap-8 justify-center lg:justify-start font-black text-[10px] uppercase tracking-widest">
                            <div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--success)' }}></div> 92% Accuracy</div>
                            <div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--info)' }}></div> Low Latency</div>
                            <div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--primary)' }}></div> Real-time sync</div>
                        </div>
                    </div>
                    <div className="backdrop-blur-md rounded-3xl p-8 border w-full lg:w-96 text-center" style={{ backgroundColor: 'rgba(255,255,255,0.05)', borderColor: 'rgba(255,255,255,0.1)' }}>
                        <FiInfo className="mx-auto text-4xl mb-4" style={{ color: 'var(--primary)' }} />
                        <h4 className="font-black text-sm uppercase tracking-widest mb-2">Automated Discovery</h4>
                        <p className="text-[10px] font-bold uppercase leading-relaxed mb-6" style={{ color: 'var(--text-secondary)', opacity: 0.8 }}>Let AI identify micro-segments based on browsing patterns</p>
                        <button className="w-full py-3 bg-white text-slate-900 rounded-xl font-black text-[10px] uppercase tracking-[0.2em] border-none">Enable Engine</button>
                    </div>
                </div>
            </div>

            {/* Modal */}
            <AnimatePresence>
                {showModal && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
                        <motion.div 
                            initial={{ opacity: 0, scale: 0.9, y: 20 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.9, y: 20 }}
                            className="rounded-[3rem] shadow-2xl w-full max-w-xl overflow-hidden border"
                            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                        >
                            <div className="p-10 border-b flex justify-between items-center" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                                <div>
                                    <h2 className="text-3xl font-black tracking-tight" style={{ color: 'var(--text-primary)' }}>Define Segment</h2>
                                    <p className="text-[10px] font-black uppercase tracking-widest mt-1" style={{ color: 'var(--text-secondary)' }}>Create a dynamic customer cohort</p>
                                </div>
                                <button onClick={() => setShowModal(false)} className="w-12 h-12 rounded-2xl flex items-center justify-center transition-all shadow-sm font-black text-sm border" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
                                    X
                                </button>
                            </div>
                            
                            <form onSubmit={handleSubmit} className="p-10 space-y-8 max-h-[70vh] overflow-y-auto custom-scrollbar">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                    <div className="space-y-6">
                                        <div>
                                            <label className="text-[10px] font-black uppercase tracking-[0.2em] mb-2 block" style={{ color: 'var(--text-secondary)' }}>Segment Name</label>
                                            <input 
                                                required 
                                                className="w-full border rounded-2xl p-4 font-bold focus:outline-none focus:ring-4 transition-all"
                                                style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)', '--tw-ring-color': 'var(--primary-light)' }}
                                                placeholder="e.g. High Value Shoppers"
                                                value={form.name}
                                                onChange={e => setForm({ ...form, name: e.target.value })}
                                            />
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-black uppercase tracking-[0.2em] mb-2 block" style={{ color: 'var(--text-secondary)' }}>Description</label>
                                            <textarea 
                                                className="w-full border rounded-2xl p-4 font-bold h-24"
                                                style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                                                placeholder="Describe the purpose of this segment..."
                                                value={form.description}
                                                onChange={e => setForm({ ...form, description: e.target.value })}
                                            />
                                        </div>
                                    </div>

                                    <div className="rounded-[2rem] p-6 border space-y-6" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                                        <h3 className="font-black text-[10px] uppercase tracking-[0.3em] flex items-center gap-2" style={{ color: 'var(--primary)' }}>
                                            <FiFilter /> Filter Criteria
                                        </h3>
                                        
                                        <div>
                                            <label className="text-[9px] font-black uppercase mb-2 block" style={{ color: 'var(--text-secondary)' }}>Min Purchase Value (₹)</label>
                                            <input 
                                                type="number"
                                                className="w-full border rounded-xl p-3 font-bold text-sm"
                                                style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                                                value={form.criteria.minPurchase}
                                                onChange={e => setForm({ ...form, criteria: { ...form.criteria, minPurchase: e.target.value } })}
                                            />
                                        </div>

                                        <div>
                                            <label className="text-[9px] font-black uppercase mb-2 block" style={{ color: 'var(--text-secondary)' }}>Min Visit Frequency</label>
                                            <input 
                                                type="number"
                                                className="w-full border rounded-xl p-3 font-bold text-sm"
                                                style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                                                value={form.criteria.minVisits}
                                                onChange={e => setForm({ ...form, criteria: { ...form.criteria, minVisits: e.target.value } })}
                                            />
                                        </div>

                                        <div>
                                            <label className="text-[9px] font-black uppercase mb-2 block" style={{ color: 'var(--text-secondary)' }}>Customer Type</label>
                                            <select 
                                                className="w-full border rounded-xl p-3 font-bold text-sm"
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
                                    </div>
                                </div>

                                <button 
                                    type="submit" 
                                    className="w-full py-6 text-white rounded-[1.5rem] font-black uppercase text-xs tracking-[0.3em] shadow-2xl transition-all active:scale-95 border-none"
                                    style={{ backgroundColor: 'var(--primary)', boxShadow: `0 20px 25px -5px var(--primary-light)` }}
                                >
                                    Generate behavioral cohort
                                </button>
                            </form>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
}
