import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { FiPackage, FiSend, FiClock, FiCheckCircle, FiPlus, FiFilter, FiTrendingUp, FiSettings, FiMail, FiMessageSquare, FiPhone } from 'react-icons/fi';
import { useTheme } from '@/context/ThemeContext';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'react-toastify';

export default function CampaignManager() {
    const { theme } = useTheme();
    const [campaigns, setCampaigns] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [segments, setSegments] = useState([]);
    const [form, setForm] = useState({
        name: '',
        description: '',
        type: 'WHATSAPP',
        scheduledAt: '',
        segmentId: '',
        status: 'DRAFT'
    });

    useEffect(() => {
        fetchCampaigns();
        fetchSegments();
    }, []);

    const fetchSegments = async () => {
        try {
            const res = await api.get('/crm/segments');
            setSegments(res.data);
        } catch (err) { console.error(err); }
    };

    const fetchCampaigns = async () => {
        try {
            const res = await api.get('/crm/campaigns');
            setCampaigns(res.data);
        } catch (err) {
            toast.error('Failed to fetch campaigns');
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            await api.post('/crm/campaigns', {
                ...form,
                segmentId: form.segmentId ? parseInt(form.segmentId) : null
            });
            toast.success('Campaign created successfully');
            setShowModal(false);
            setForm({ name: '', description: '', type: 'WHATSAPP', scheduledAt: '', segmentId: '', status: 'DRAFT' });
            fetchCampaigns();
        } catch (err) {
            toast.error('Failed to create campaign');
        }
    };

    const getStatusStyle = (status) => {
        switch (status) {
            case 'SENT': return 'bg-emerald-50 text-emerald-600 border-emerald-100';
            case 'SCHEDULED': return 'bg-amber-50 text-amber-600 border-amber-100';
            default: return 'bg-slate-50 text-slate-500 border-slate-100';
        }
    };

    const getTypeIcon = (type) => {
        switch (type) {
            case 'WHATSAPP': return <FiMessageSquare />;
            case 'EMAIL': return <FiMail />;
            case 'SMS': return <FiPhone />;
            default: return <FiSend />;
        }
    };

    return (
        <div className="p-8 w-full max-w-[1920px] mx-auto min-h-screen bg-[#f8fafc]">
            <header className="mb-12 flex flex-col md:flex-row md:items-end justify-between gap-6">
                <div>
                    <div className="flex items-center gap-3 mb-2">
                        <div className="w-10 h-10 rounded-2xl bg-rose-100 flex items-center justify-center text-rose-600">
                            <FiPackage className="text-xl" />
                        </div>
                        <span className="text-[10px] font-black text-rose-600 uppercase tracking-[0.4em]">Marketing Engine</span>
                    </div>
                    <h1 className="text-5xl font-black text-slate-900 tracking-tightest mb-4">
                        Campaign <span className="text-rose-500 italic font-light">Manager</span>
                    </h1>
                    <p className="text-slate-400 font-bold text-xs uppercase tracking-widest max-w-2xl">
                        Design, execute and track multi-channel marketing campaigns to drive footfall and repeat purchases.
                    </p>
                </div>
                
                <button className="flex items-center gap-3 px-8 py-4 bg-rose-600 shadow-xl shadow-rose-200 text-white rounded-[1.5rem] font-black uppercase text-[10px] tracking-widest hover:bg-rose-700 transition-all hover:scale-105 active:scale-95">
                    <FiPlus /> New Campaign
                </button>
            </header>

            {loading ? (
                <div className="py-20 text-center font-black text-slate-300 uppercase tracking-widest animate-pulse">Initializing Campaign Engine...</div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    {campaigns.map((campaign, idx) => (
                        <motion.div
                            key={campaign.id}
                            initial={{ opacity: 0, x: idx % 2 === 0 ? -20 : 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: idx * 0.1 }}
                            className="bg-white rounded-[2.5rem] p-8 border border-slate-100 shadow-xl shadow-slate-200/40 relative group overflow-hidden"
                        >
                            <div className="flex flex-col md:flex-row gap-8">
                                <div className="w-full md:w-48 h-48 rounded-[2rem] bg-slate-900 flex items-center justify-center text-4xl text-white shadow-2xl relative overflow-hidden group-hover:bg-rose-600 transition-colors duration-500">
                                    <div className="absolute top-0 right-0 w-24 h-24 bg-white/10 rounded-full -mr-12 -mt-12 blur-2xl"></div>
                                    {getTypeIcon(campaign.type)}
                                </div>
                                
                                <div className="flex-1 flex flex-col">
                                    <div className="flex justify-between items-start mb-4">
                                        <div>
                                            <span className={`px-4 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border ${getStatusStyle(campaign.status)}`}>
                                                {campaign.status}
                                            </span>
                                            <h3 className="text-2xl font-black text-slate-900 tracking-tight mt-2">{campaign.name}</h3>
                                        </div>
                                        <button className="p-3 text-slate-300 hover:text-rose-500 transition-colors">
                                            <FiSettings />
                                        </button>
                                    </div>
                                    
                                    <p className="text-slate-500 font-bold text-sm mb-6 leading-relaxed flex-1">{campaign.description || 'Targeted multi-channel engagement focused on customer retention.'}</p>
                                    
                                    <div className="flex flex-wrap items-center gap-6 pt-6 border-t border-slate-50">
                                        <div className="flex items-center gap-2">
                                            <FiTrendingUp className="text-rose-500" />
                                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Type: {campaign.type}</span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <FiClock className="text-amber-500" />
                                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{campaign.scheduledAt ? new Date(campaign.scheduledAt).toLocaleDateString() : 'Draft Mode'}</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </motion.div>
                    ))}
                    {!loading && campaigns.length === 0 && (
                        <div className="col-span-full py-40 text-center bg-white rounded-[3rem] border-2 border-dashed border-slate-100">
                            <FiSend className="mx-auto text-7xl text-slate-100 mb-6" />
                            <p className="font-black text-slate-300 uppercase tracking-[0.4em]">No active campaigns</p>
                            <p className="text-slate-400 font-bold text-xs mt-2 uppercase">Your multi-channel engagement strategy starts here</p>
                        </div>
                    )}
                </div>
            )}

            {/* Performance Banner */}
            <div className="mt-16 bg-gradient-to-r from-slate-900 to-rose-900 rounded-[3rem] p-12 text-white shadow-2xl relative overflow-hidden">
                <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] opacity-10"></div>
                <div className="relative z-10 grid grid-cols-1 md:grid-cols-3 gap-12 text-center md:text-left">
                    <div>
                        <p className="text-[10px] font-black text-rose-400 uppercase tracking-[0.3em] mb-2">Global Impact</p>
                        <h4 className="text-4xl font-black mb-1 tracking-tighter">1.2M</h4>
                        <p className="text-slate-400 font-bold text-xs uppercase italic">Total Impressions</p>
                    </div>
                    <div>
                        <p className="text-[10px] font-black text-emerald-400 uppercase tracking-[0.3em] mb-2">Conversion Lift</p>
                        <h4 className="text-4xl font-black mb-1 tracking-tighter">+24%</h4>
                        <p className="text-slate-400 font-bold text-xs uppercase italic">Campaign ROI avg.</p>
                    </div>
                    <div>
                        <p className="text-[10px] font-black text-blue-400 uppercase tracking-[0.3em] mb-2">Reach Rate</p>
                        <h4 className="text-4xl font-black mb-1 tracking-tighter">98.2%</h4>
                        <p className="text-slate-400 font-bold text-xs uppercase italic">Delivery Success</p>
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
                            className="bg-white rounded-[3rem] shadow-2xl w-full max-w-xl overflow-hidden border border-slate-100"
                        >
                            <div className="p-10 border-b border-slate-100 bg-rose-50/30 flex justify-between items-center">
                                <div>
                                    <h2 className="text-3xl font-black text-slate-900 tracking-tight">New Campaign</h2>
                                    <p className="text-[10px] font-black text-rose-600 uppercase tracking-widest mt-1">Design a new marketing engagement</p>
                                </div>
                                <button onClick={() => setShowModal(false)} className="w-12 h-12 rounded-2xl bg-white border border-slate-100 flex items-center justify-center text-slate-400 hover:text-rose-500 transition-all shadow-sm font-black text-sm">
                                    X
                                </button>
                            </div>
                            
                            <form onSubmit={handleSubmit} className="p-10 space-y-8">
                                <div className="space-y-6">
                                    <div>
                                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-2 block">Campaign Name</label>
                                        <input 
                                            required 
                                            className="w-full bg-slate-50 border border-slate-100 rounded-2xl p-4 font-bold text-slate-700 focus:outline-none focus:ring-4 focus:ring-rose-500/5 transition-all"
                                            placeholder="e.g. Diwali Special Offers"
                                            value={form.name}
                                            onChange={e => setForm({ ...form, name: e.target.value })}
                                        />
                                    </div>

                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-2 block">Channel</label>
                                            <select 
                                                required 
                                                className="w-full bg-slate-50 border border-slate-100 rounded-2xl p-4 font-bold text-slate-700"
                                                value={form.type}
                                                onChange={e => setForm({ ...form, type: e.target.value })}
                                            >
                                                <option value="WHATSAPP">WhatsApp</option>
                                                <option value="EMAIL">Email</option>
                                                <option value="SMS">SMS</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-2 block">Target Segment</label>
                                            <select 
                                                required 
                                                className="w-full bg-slate-50 border border-slate-100 rounded-2xl p-4 font-bold text-slate-700 text-sm"
                                                value={form.segmentId}
                                                onChange={e => setForm({ ...form, segmentId: e.target.value })}
                                            >
                                                <option value="">Select Segment</option>
                                                {segments.map(s => (
                                                    <option key={s.id} value={s.id}>{s.name} ({s._count?.customers || 0} members)</option>
                                                ))}
                                            </select>
                                        </div>
                                    </div>

                                    <div>
                                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-2 block">Schedule Date</label>
                                        <input 
                                            type="date"
                                            className="w-full bg-slate-50 border border-slate-100 rounded-2xl p-4 font-bold text-slate-700"
                                            value={form.scheduledAt}
                                            onChange={e => setForm({ ...form, scheduledAt: e.target.value })}
                                        />
                                    </div>

                                    <div>
                                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-2 block">Content Description</label>
                                        <textarea 
                                            className="w-full bg-slate-50 border border-slate-100 rounded-2xl p-4 font-bold text-slate-700 h-24"
                                            placeholder="Outline the campaign message..."
                                            value={form.description}
                                            onChange={e => setForm({ ...form, description: e.target.value })}
                                        />
                                    </div>
                                </div>

                                <button 
                                    type="submit" 
                                    className="w-full py-6 bg-rose-600 text-white rounded-[1.5rem] font-black uppercase text-xs tracking-[0.3em] shadow-2xl shadow-rose-200 hover:bg-rose-700 transition-all active:scale-95"
                                >
                                    Launch Campaign
                                </button>
                            </form>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
}
