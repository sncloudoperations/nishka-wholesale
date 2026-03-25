import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { FiPieChart, FiBarChart2, FiTrendingUp, FiActivity, FiUsers, FiTarget, FiArrowRight, FiInfo, FiExternalLink } from 'react-icons/fi';
import { useTheme } from '@/context/ThemeContext';
import { motion } from 'framer-motion';
import { toast } from 'react-toastify';
import { TbChartInfographic } from 'react-icons/tb';

export default function CRMAnalytics() {
    const { theme } = useTheme();
    const [analytics, setAnalytics] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchAnalytics();
    }, []);

    const fetchAnalytics = async () => {
        try {
            const res = await api.get('/crm/analytics');
            setAnalytics(res.data);
        } catch (err) {
            toast.error('Failed to fetch analytics');
        } finally {
            setLoading(false);
        }
    };

    if (loading) return <div className="p-20 text-center font-black text-slate-300 uppercase animate-pulse">Aggregating CRM Intelligence...</div>;

    const dealValueTotal = (analytics?.deals || []).reduce((acc, d) => acc + (d._sum.value || 0), 0);

    return (
        <div className="p-8 w-full max-w-[1920px] mx-auto min-h-screen" style={{ backgroundColor: 'var(--background)' }}>
            <header className="mb-12">
                <div className="flex items-center gap-3 mb-2">
                    <div className="w-10 h-10 rounded-2xl flex items-center justify-center shadow-sm" style={{ backgroundColor: 'var(--info-light)', color: 'var(--info)' }}>
                        <TbChartInfographic className="text-xl" />
                    </div>
                    <span className="text-[10px] font-black uppercase tracking-[0.4em]" style={{ color: 'var(--info)' }}>Advanced Analytics</span>
                </div>
                <h1 className="text-5xl font-black tracking-tightest mb-4" style={{ color: 'var(--text-primary)' }}>
                    CRM <span className="italic font-light" style={{ color: 'var(--info)' }}>Analytics</span>
                </h1>
                <p className="font-bold text-xs uppercase tracking-widest max-w-2xl" style={{ color: 'var(--text-secondary)' }}>
                    High-level data visualization of your sales pipeline, customer growth, and campaign effectiveness.
                </p>
            </header>

            {/* Top Grid: Main Metrics */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-16">
                <div className="lg:col-span-2 rounded-[3rem] p-10 border shadow-2xl relative overflow-hidden" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                    <div className="absolute top-0 right-0 w-64 h-64 rounded-full -mr-32 -mt-32 blur-3xl opacity-10" style={{ backgroundColor: 'var(--info)' }}></div>
                    <div className="relative z-10">
                        <h3 className="text-xl font-black mb-8 flex items-center gap-3 uppercase italic tracking-tighter" style={{ color: 'var(--text-primary)' }}>
                            <FiTrendingUp style={{ color: 'var(--info)' }} /> Revenue Distribution
                        </h3>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
                            {analytics?.deals?.map((deal, idx) => (
                                <div key={idx} className="p-6 rounded-3xl border shadow-inner" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                                    <p className="text-[9px] font-black uppercase tracking-widest mb-2" style={{ color: 'var(--text-secondary)' }}>{deal.status}</p>
                                    <h4 className="text-xl font-black" style={{ color: 'var(--text-primary)' }}>₹{((deal._sum.value || 0) / 1000).toFixed(1)}K</h4>
                                    <div className="w-full h-1.5 rounded-full mt-4 overflow-hidden" style={{ backgroundColor: 'var(--surface)' }}>
                                        <div 
                                            className="h-full" 
                                            style={{ 
                                                width: `${(deal._sum.value / dealValueTotal) * 100}%`,
                                                backgroundColor: deal.status === 'WON' ? 'var(--success)' : 'var(--info)'
                                            }}
                                        ></div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
                
                <div className="rounded-[3rem] p-10 shadow-2xl flex flex-col justify-center text-center border" style={{ backgroundColor: 'var(--primary-dark)', borderColor: 'var(--border)' }}>
                    <FiUsers className="mx-auto text-5xl mb-6" style={{ color: 'var(--info)' }} />
                    <h3 className="text-sm font-black uppercase tracking-[0.3em] mb-2" style={{ color: 'var(--text-secondary)', opacity: 0.6 }}>Total Managed Base</h3>
                    <h2 className="text-6xl font-black tracking-tightest mb-4 text-white">8.4K</h2>
                    <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: 'var(--success)' }}>+12% from last month</p>
                </div>
            </div>

            {/* Bottom Grid: Breakdown */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                <div className="lg:col-span-4 rounded-[2.5rem] p-8 border shadow-xl" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                    <h3 className="font-black italic uppercase tracking-tighter mb-8 flex items-center gap-3" style={{ color: 'var(--text-primary)' }}>
                        <FiTarget style={{ color: 'var(--danger)' }} /> Segment Distribution
                    </h3>
                    <div className="space-y-6">
                        {analytics?.segments?.map((seg, idx) => (
                            <div key={idx} className="flex items-center gap-4 group">
                                <div className="w-12 h-12 rounded-2xl flex items-center justify-center font-black transition-all shadow-inner border" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
                                    {idx + 1}
                                </div>
                                <div className="flex-1">
                                    <div className="flex justify-between items-end mb-1">
                                        <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: 'var(--text-primary)' }}>{seg.name}</span>
                                        <span className="text-[10px] font-bold" style={{ color: 'var(--text-secondary)' }}>{seg._count.customers}</span>
                                    </div>
                                    <div className="w-full h-1 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--background)' }}>
                                        <div className="h-full" style={{ width: `${(seg._count.customers / 500) * 100}%`, backgroundColor: 'var(--danger)' }}></div>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                <div className="lg:col-span-8 rounded-[2.5rem] p-8 border shadow-xl" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                    <h3 className="font-black italic uppercase tracking-tighter mb-8 flex items-center gap-3" style={{ color: 'var(--text-primary)' }}>
                        <FiPieChart style={{ color: 'var(--success)' }} /> Conversion Funnel
                    </h3>
                    <div className="relative pt-8 px-4">
                        <div className="space-y-4">
                            {[
                                { label: 'Total Leads', val: 1200, color: 'var(--primary-dark)', p: '100%' },
                                { label: 'Qualified Deals', val: 580, color: 'var(--primary)', p: '48%' },
                                { label: 'Proposal Sent', val: 320, color: 'var(--info)', p: '26%' },
                                { label: 'Closed Won', val: 124, color: 'var(--success)', p: '10%' },
                            ].map((step, i) => (
                                <div key={i} className="flex items-center gap-6">
                                    <div className="w-32 text-right">
                                        <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>{step.label}</span>
                                    </div>
                                    <div className="flex-1 h-12 rounded-2xl border relative group overflow-hidden shadow-inner" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                                        <div 
                                            className="h-full opacity-80 group-hover:opacity-100 transition-all duration-700" 
                                            style={{ width: step.p, backgroundColor: step.color }}
                                        ></div>
                                        <div className="absolute inset-y-0 left-6 flex items-center">
                                            <span className="text-white font-black text-sm">{step.val}</span>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>

            {/* Smart Insights Footer */}
            <div className="mt-16 flex flex-col md:flex-row gap-8">
                <div className="flex-1 p-10 rounded-[2.5rem] border shadow-xl" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                    <FiActivity className="text-3xl mb-6" style={{ color: 'var(--info)' }} />
                    <h4 className="font-black text-lg tracking-tight mb-2 uppercase italic" style={{ color: 'var(--text-primary)' }}>Growth Projection</h4>
                    <p className="font-bold text-xs uppercase leading-relaxed mb-6" style={{ color: 'var(--text-secondary)' }}>Based on current conversion rates and lead velocity, we anticipate a 15% revenue lift by Q4.</p>
                    <button className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest group" style={{ color: 'var(--info)' }}>
                        Analytical Breakdown <FiArrowRight className="group-hover:translate-x-2 transition-transform" />
                    </button>
                </div>
                <div className="flex-1 p-10 rounded-[2.5rem] border shadow-xl" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                    <FiInfo className="text-3xl mb-6" style={{ color: 'var(--success)' }} />
                    <h4 className="font-black text-lg tracking-tight mb-2 uppercase italic" style={{ color: 'var(--text-primary)' }}>Operational Efficiency</h4>
                    <p className="font-bold text-xs uppercase leading-relaxed mb-6" style={{ color: 'var(--text-secondary)' }}>Store visit completion rate is at an all-time high. Recommend increasing interaction targets for Q2.</p>
                    <button className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest group" style={{ color: 'var(--success)' }}>
                        Efficiency Audit <FiExternalLink className="group-hover:translate-y-[-2px] transition-transform" />
                    </button>
                </div>
            </div>
        </div>
    );
}
