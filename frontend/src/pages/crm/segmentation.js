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
        <div className="p-8 w-full max-w-[1920px] mx-auto min-h-screen bg-[#f8fafc]">
            <header className="mb-12 flex flex-col md:flex-row md:items-end justify-between gap-6">
                <div>
                    <div className="flex items-center gap-3 mb-2">
                        <div className="w-10 h-10 rounded-2xl bg-indigo-100 flex items-center justify-center text-indigo-600">
                            <FiTarget className="text-xl" />
                        </div>
                        <span className="text-[10px] font-black text-indigo-600 uppercase tracking-[0.4em]">Behavioral Intelligence</span>
                    </div>
                    <h1 className="text-5xl font-black text-slate-900 tracking-tightest mb-4">
                        Customer <span className="text-indigo-500 italic font-light">Segmentation</span>
                    </h1>
                    <p className="text-slate-400 font-bold text-xs uppercase tracking-widest max-w-2xl">
                        Advanced algorithmic grouping of your customer base to enable hyper-personalized marketing and strategy execution.
                    </p>
                </div>
                
                <button 
                    onClick={() => setShowModal(true)}
                    className="flex items-center gap-3 px-8 py-4 bg-indigo-600 shadow-xl shadow-indigo-200 text-white rounded-[1.5rem] font-black uppercase text-[10px] tracking-widest hover:bg-indigo-700 transition-all hover:scale-105 active:scale-95"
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
                            className="bg-white rounded-[3rem] p-10 border border-slate-100 shadow-2xl shadow-slate-200/50 group relative overflow-hidden flex flex-col h-full"
                        >
                            <div className="absolute top-0 left-0 w-32 h-32 bg-indigo-500/5 rounded-full -ml-16 -mt-16 blur-2xl group-hover:bg-indigo-500/10 transition-all duration-700"></div>
                            
                            <div className="flex items-start justify-between mb-8 relative z-10">
                                <div className="p-4 rounded-[1.5rem] bg-slate-50 text-indigo-500 group-hover:bg-indigo-500 group-hover:text-white transition-all shadow-inner duration-500">
                                    <FiTarget size={24} />
                                </div>
                                <div className="flex items-center gap-2 px-4 py-2 bg-slate-50 rounded-full border border-slate-100 text-[9px] font-black uppercase tracking-widest text-slate-400">
                                    <FiUsers /> {segment._count?.customers || 0} Members
                                </div>
                            </div>

                            <div className="flex-1 mb-8 relative z-10">
                                <h2 className="text-2xl font-black text-slate-900 tracking-tight mb-2 group-hover:text-indigo-600 transition-colors">{segment.name}</h2>
                                <p className="text-slate-500 font-bold text-sm leading-relaxed mb-6">{segment.description || 'Global segment generated by automated behavior tracking.'}</p>
                                
                                <div className="space-y-3">
                                    <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100 shadow-inner">
                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded-xl bg-white flex items-center justify-center text-slate-400">
                                                <FiFilter size={14} />
                                            </div>
                                            <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Criteria Logic</span>
                                        </div>
                                        <span className="text-[10px] font-bold text-indigo-500 uppercase italic">Algorithmic</span>
                                    </div>
                                    <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100 shadow-inner">
                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded-xl bg-white flex items-center justify-center text-slate-400">
                                                <FiDatabase size={14} />
                                            </div>
                                            <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Campaigns</span>
                                        </div>
                                        <span className="text-[10px] font-bold text-indigo-500 uppercase">{segment._count?.campaigns || 0} Active</span>
                                    </div>
                                </div>
                            </div>

                            <div className="flex gap-4 relative z-10">
                                <button className="flex-1 px-6 py-4 bg-slate-900 rounded-2xl text-[10px] font-black text-white uppercase tracking-widest hover:bg-indigo-600 transition-all shadow-xl shadow-slate-900/10">
                                    View Members
                                </button>
                                <button className="w-14 h-14 bg-slate-50 rounded-2xl flex items-center justify-center text-slate-400 hover:text-indigo-500 hover:bg-white hover:shadow-lg transition-all border border-slate-100 group-hover:border-indigo-100">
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
            <div className="mt-16 bg-slate-900 rounded-[3rem] p-12 text-white relative overflow-hidden shadow-2xl">
                <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-500/20 rounded-full -mr-48 -mt-48 blur-[100px]"></div>
                <div className="relative z-10 flex flex-col lg:flex-row items-center justify-between gap-12">
                    <div className="max-w-2xl text-center lg:text-left">
                        <h2 className="text-3xl font-black tracking-tight mb-4 flex items-center justify-center lg:justify-start gap-4 uppercase italic">
                            <FiTrendingUp className="text-indigo-400" /> Segment Intelligence
                        </h2>
                        <p className="text-slate-400 font-bold mb-8 leading-relaxed">
                            Our cross-matching engine analyzes purchase frequency, monetary value, and recency (RFM) to automatically surface segments with high churn risk or VIP potential.
                        </p>
                        <div className="flex flex-wrap gap-8 justify-center lg:justify-start font-black text-[10px] uppercase tracking-widest">
                            <div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-emerald-500"></div> 92% Accuracy</div>
                            <div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-blue-500"></div> Low Latency</div>
                            <div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-indigo-500"></div> Real-time sync</div>
                        </div>
                    </div>
                    <div className="bg-white/10 backdrop-blur-md rounded-3xl p-8 border border-white/10 w-full lg:w-96 text-center">
                        <FiInfo className="mx-auto text-4xl text-indigo-400 mb-4" />
                        <h4 className="font-black text-sm uppercase tracking-widest mb-2">Automated Discovery</h4>
                        <p className="text-[10px] font-bold text-slate-400 uppercase leading-relaxed mb-6">Let AI identify micro-segments based on browsing patterns</p>
                        <button className="w-full py-3 bg-white text-slate-900 rounded-xl font-black text-[10px] uppercase tracking-[0.2em]">Enable Engine</button>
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
                            className="bg-white rounded-[3rem] shadow-2xl w-full max-w-xl overflow-hidden border border-slate-100"
                        >
                            <div className="p-10 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
                                <div>
                                    <h2 className="text-3xl font-black text-slate-900 tracking-tight">Define Segment</h2>
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">Create a dynamic customer cohort</p>
                                </div>
                                <button onClick={() => setShowModal(false)} className="w-12 h-12 rounded-2xl bg-white border border-slate-100 flex items-center justify-center text-slate-400 hover:text-rose-500 transition-all shadow-sm font-black text-sm">
                                    X
                                </button>
                            </div>
                            
                            <form onSubmit={handleSubmit} className="p-10 space-y-8 max-h-[70vh] overflow-y-auto custom-scrollbar">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                    <div className="space-y-6">
                                        <div>
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-2 block">Segment Name</label>
                                            <input 
                                                required 
                                                className="w-full bg-slate-50 border border-slate-100 rounded-2xl p-4 font-bold text-slate-700 focus:outline-none focus:ring-4 focus:ring-indigo-500/5 transition-all"
                                                placeholder="e.g. High Value Shoppers"
                                                value={form.name}
                                                onChange={e => setForm({ ...form, name: e.target.value })}
                                            />
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-2 block">Description</label>
                                            <textarea 
                                                className="w-full bg-slate-50 border border-slate-100 rounded-2xl p-4 font-bold text-slate-700 h-24"
                                                placeholder="Describe the purpose of this segment..."
                                                value={form.description}
                                                onChange={e => setForm({ ...form, description: e.target.value })}
                                            />
                                        </div>
                                    </div>

                                    <div className="bg-indigo-50/30 rounded-[2rem] p-6 border border-indigo-100/50 space-y-6">
                                        <h3 className="text-indigo-600 font-black text-[10px] uppercase tracking-[0.3em] flex items-center gap-2">
                                            <FiFilter /> Filter Criteria
                                        </h3>
                                        
                                        <div>
                                            <label className="text-[9px] font-black text-slate-400 uppercase mb-2 block">Min Purchase Value (₹)</label>
                                            <input 
                                                type="number"
                                                className="w-full bg-white border border-indigo-100 rounded-xl p-3 font-bold text-slate-700 text-sm"
                                                value={form.criteria.minPurchase}
                                                onChange={e => setForm({ ...form, criteria: { ...form.criteria, minPurchase: e.target.value } })}
                                            />
                                        </div>

                                        <div>
                                            <label className="text-[9px] font-black text-slate-400 uppercase mb-2 block">Min Visit Frequency</label>
                                            <input 
                                                type="number"
                                                className="w-full bg-white border border-indigo-100 rounded-xl p-3 font-bold text-slate-700 text-sm"
                                                value={form.criteria.minVisits}
                                                onChange={e => setForm({ ...form, criteria: { ...form.criteria, minVisits: e.target.value } })}
                                            />
                                        </div>

                                        <div>
                                            <label className="text-[9px] font-black text-slate-400 uppercase mb-2 block">Customer Type</label>
                                            <select 
                                                className="w-full bg-white border border-indigo-100 rounded-xl p-3 font-bold text-slate-700 text-sm"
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
                                    className="w-full py-6 bg-indigo-600 text-white rounded-[1.5rem] font-black uppercase text-xs tracking-[0.3em] shadow-2xl shadow-indigo-200 hover:bg-indigo-700 transition-all active:scale-95"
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
