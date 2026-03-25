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
            case 'SENT': return 'bg-[var(--success-light)] text-[var(--success)] border-[var(--success-border)]';
            case 'SCHEDULED': return 'bg-[var(--warning-light)] text-[var(--warning)] border-[var(--warning-border)]';
            default: return 'bg-[var(--surface-light)] text-[var(--text-secondary)] border-[var(--border)]';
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
        <div className="p-8 w-full max-w-[1920px] mx-auto min-h-screen" style={{ backgroundColor: 'var(--background)' }}>
            <header className="mb-12 flex flex-col md:flex-row md:items-end justify-between gap-6">
                <div>
                    <div className="flex items-center gap-3 mb-2">
                        <div className="w-10 h-10 rounded-2xl flex items-center justify-center shadow-sm" style={{ backgroundColor: 'var(--danger-light)', color: 'var(--danger)' }}>
                            <FiPackage className="text-xl" />
                        </div>
                        <span className="text-[10px] font-black uppercase tracking-[0.4em]" style={{ color: 'var(--danger)' }}>Marketing Engine</span>
                    </div>
                    <h1 className="text-5xl font-black tracking-tightest mb-4" style={{ color: 'var(--text-primary)' }}>
                        Campaign <span className="italic font-light" style={{ color: 'var(--danger)' }}>Manager</span>
                    </h1>
                    <p className="font-bold text-xs uppercase tracking-widest max-w-2xl" style={{ color: 'var(--text-secondary)' }}>
                        Design, execute and track multi-channel marketing campaigns to drive footfall and repeat purchases.
                    </p>
                </div>
                
                <button 
                    onClick={() => setShowModal(true)}
                    className="flex items-center gap-3 px-8 py-4 text-white rounded-[1.5rem] font-black uppercase text-[10px] tracking-widest transition-all hover:scale-105 active:scale-95 shadow-xl"
                    style={{ backgroundColor: 'var(--danger)', boxShadow: `0 10px 15px -3px var(--danger-light)` }}
                >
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
                            className="rounded-[2.5rem] p-8 border shadow-xl relative group overflow-hidden"
                            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                        >
                            <div className="flex flex-col md:flex-row gap-8">
                                <div className="w-full md:w-48 h-48 rounded-[2rem] flex items-center justify-center text-4xl text-white shadow-2xl relative overflow-hidden transition-colors duration-500" style={{ backgroundColor: 'var(--primary-dark)' }}>
                                    <div className="absolute top-0 right-0 w-24 h-24 rounded-full -mr-12 -mt-12 blur-2xl opacity-10" style={{ backgroundColor: 'var(--surface)' }}></div>
                                    {getTypeIcon(campaign.type)}
                                </div>
                                
                                <div className="flex-1 flex flex-col">
                                    <div className="flex justify-between items-start mb-4">
                                        <div>
                                            <span className={`px-4 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border ${getStatusStyle(campaign.status)}`}>
                                                {campaign.status}
                                            </span>
                                            <h3 className="text-2xl font-black tracking-tight mt-2" style={{ color: 'var(--text-primary)' }}>{campaign.name}</h3>
                                        </div>
                                        <button className="p-3 transition-colors" style={{ color: 'var(--text-secondary)' }}>
                                            <FiSettings className="hover:text-[var(--primary)]" />
                                        </button>
                                    </div>
                                    
                                    <p className="font-bold text-sm mb-6 leading-relaxed flex-1" style={{ color: 'var(--text-secondary)' }}>{campaign.description || 'Targeted multi-channel engagement focused on customer retention.'}</p>
                                    
                                    <div className="flex flex-wrap items-center gap-6 pt-6 border-t" style={{ borderColor: 'var(--border)' }}>
                                        <div className="flex items-center gap-2">
                                            <FiTrendingUp style={{ color: 'var(--danger)' }} />
                                            <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>Type: {campaign.type}</span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <FiClock style={{ color: 'var(--warning)' }} />
                                            <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>{campaign.scheduledAt ? new Date(campaign.scheduledAt).toLocaleDateString() : 'Draft Mode'}</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </motion.div>
                    ))}
                    {!loading && campaigns.length === 0 && (
                        <div className="col-span-full py-40 text-center rounded-[3rem] border-2 border-dashed" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                            <FiSend className="mx-auto text-7xl mb-6 opacity-10" style={{ color: 'var(--text-primary)' }} />
                            <p className="font-black uppercase tracking-[0.4em]" style={{ color: 'var(--text-secondary)', opacity: 0.5 }}>No active campaigns</p>
                            <p className="font-bold text-xs mt-2 uppercase" style={{ color: 'var(--text-secondary)', opacity: 0.3 }}>Your multi-channel engagement strategy starts here</p>
                        </div>
                    )}
                </div>
            )}

            {/* Performance Banner */}
            <div className="mt-16 rounded-[3rem] p-12 text-white shadow-2xl relative overflow-hidden" style={{ backgroundColor: 'var(--primary-dark)' }}>
                <div className="absolute inset-0 opacity-10" style={{ backgroundColor: 'var(--danger)' }}></div>
                <div className="relative z-10 grid grid-cols-1 md:grid-cols-3 gap-12 text-center md:text-left">
                    <div>
                        <p className="text-[10px] font-black uppercase tracking-[0.3em] mb-2" style={{ color: 'var(--danger)' }}>Global Impact</p>
                        <h4 className="text-4xl font-black mb-1 tracking-tighter">1.2M</h4>
                        <p className="font-bold text-xs uppercase italic" style={{ color: 'var(--text-secondary)', opacity: 0.6 }}>Total Impressions</p>
                    </div>
                    <div>
                        <p className="text-[10px] font-black uppercase tracking-[0.3em] mb-2" style={{ color: 'var(--success)' }}>Conversion Lift</p>
                        <h4 className="text-4xl font-black mb-1 tracking-tighter">+24%</h4>
                        <p className="font-bold text-xs uppercase italic" style={{ color: 'var(--text-secondary)', opacity: 0.6 }}>Campaign ROI avg.</p>
                    </div>
                    <div>
                        <p className="text-[10px] font-black uppercase tracking-[0.3em] mb-2" style={{ color: 'var(--info)' }}>Reach Rate</p>
                        <h4 className="text-4xl font-black mb-1 tracking-tighter">98.2%</h4>
                        <p className="font-bold text-xs uppercase italic" style={{ color: 'var(--text-secondary)', opacity: 0.6 }}>Delivery Success</p>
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
                            className="rounded-[3rem] shadow-2xl w-full max-w-xl overflow-hidden border"
                            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                        >
                            <div className="p-10 border-b flex justify-between items-center" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                                <div>
                                    <h2 className="text-3xl font-black tracking-tight" style={{ color: 'var(--text-primary)' }}>New Campaign</h2>
                                    <p className="text-[10px] font-black uppercase tracking-widest mt-1" style={{ color: 'var(--danger)' }}>Design a new marketing engagement</p>
                                </div>
                                <button onClick={() => setShowModal(false)} className="w-12 h-12 rounded-2xl flex items-center justify-center transition-all shadow-sm font-black text-sm border" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
                                    X
                                </button>
                            </div>
                            
                            <form onSubmit={handleSubmit} className="p-10 space-y-8">
                                <div className="space-y-6">
                                    <div>
                                        <label className="text-[10px] font-black uppercase tracking-[0.2em] mb-2 block" style={{ color: 'var(--text-secondary)' }}>Campaign Name</label>
                                        <input 
                                            required 
                                            className="w-full border rounded-2xl p-4 font-bold focus:outline-none focus:ring-4 transition-all"
                                            style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)', '--tw-ring-color': 'var(--danger-light)' }}
                                            placeholder="e.g. Diwali Special Offers"
                                            value={form.name}
                                            onChange={e => setForm({ ...form, name: e.target.value })}
                                        />
                                    </div>

                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="text-[10px] font-black uppercase tracking-[0.2em] mb-2 block" style={{ color: 'var(--text-secondary)' }}>Channel</label>
                                            <select 
                                                required 
                                                className="w-full border rounded-2xl p-4 font-bold"
                                                style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                                                value={form.type}
                                                onChange={e => setForm({ ...form, type: e.target.value })}
                                            >
                                                <option value="WHATSAPP">WhatsApp</option>
                                                <option value="EMAIL">Email</option>
                                                <option value="SMS">SMS</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-black uppercase tracking-[0.2em] mb-2 block" style={{ color: 'var(--text-secondary)' }}>Target Segment</label>
                                            <select 
                                                required 
                                                className="w-full border rounded-2xl p-4 font-bold text-sm"
                                                style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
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
                                        <label className="text-[10px] font-black uppercase tracking-[0.2em] mb-2 block" style={{ color: 'var(--text-secondary)' }}>Schedule Date</label>
                                        <input 
                                            type="date"
                                            className="w-full border rounded-2xl p-4 font-bold"
                                            style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                                            value={form.scheduledAt}
                                            onChange={e => setForm({ ...form, scheduledAt: e.target.value })}
                                        />
                                    </div>

                                    <div>
                                        <label className="text-[10px] font-black uppercase tracking-[0.2em] mb-2 block" style={{ color: 'var(--text-secondary)' }}>Content Description</label>
                                        <textarea 
                                            className="w-full border rounded-2xl p-4 font-bold h-24"
                                            style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                                            placeholder="Outline the campaign message..."
                                            value={form.description}
                                            onChange={e => setForm({ ...form, description: e.target.value })}
                                        />
                                    </div>
                                </div>

                                <button 
                                    type="submit" 
                                    className="w-full py-6 text-white rounded-[1.5rem] font-black uppercase text-xs tracking-[0.3em] shadow-2xl transition-all active:scale-95"
                                    style={{ backgroundColor: 'var(--danger)', boxShadow: `0 10px 15px -3px var(--danger-light)` }}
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
