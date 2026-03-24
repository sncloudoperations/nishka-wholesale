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
        <div className="p-8 w-full max-w-[1920px] mx-auto min-h-screen bg-[#f8fafc]">
            <header className="mb-12">
                <div className="flex items-center gap-3 mb-2">
                    <div className="w-10 h-10 rounded-2xl bg-blue-100 flex items-center justify-center text-blue-600">
                        <TbChartInfographic className="text-xl" />
                    </div>
                    <span className="text-[10px] font-black text-blue-600 uppercase tracking-[0.4em]">Advanced Analytics</span>
                </div>
                <h1 className="text-5xl font-black text-slate-900 tracking-tightest mb-4">
                    CRM <span className="text-blue-500 italic font-light">Analytics</span>
                </h1>
                <p className="text-slate-400 font-bold text-xs uppercase tracking-widest max-w-2xl">
                    High-level data visualization of your sales pipeline, customer growth, and campaign effectiveness.
                </p>
            </header>

            {/* Top Grid: Main Metrics */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-16">
                <div className="lg:col-span-2 bg-white rounded-[3rem] p-10 border border-slate-100 shadow-2xl shadow-slate-200/50 relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/5 rounded-full -mr-32 -mt-32 blur-3xl"></div>
                    <div className="relative z-10">
                        <h3 className="text-xl font-black text-slate-900 mb-8 flex items-center gap-3 uppercase italic tracking-tighter">
                            <FiTrendingUp className="text-blue-500" /> Revenue Distribution
                        </h3>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
                            {analytics?.deals?.map((deal, idx) => (
                                <div key={idx} className="p-6 bg-slate-50/50 rounded-3xl border border-slate-100 shadow-inner">
                                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2">{deal.status}</p>
                                    <h4 className="text-xl font-black text-slate-900">₹{((deal._sum.value || 0) / 1000).toFixed(1)}K</h4>
                                    <div className="w-full h-1.5 bg-slate-200 rounded-full mt-4 overflow-hidden">
                                        <div 
                                            className={`h-full ${deal.status === 'WON' ? 'bg-emerald-500' : 'bg-blue-500'}`} 
                                            style={{ width: `${(deal._sum.value / dealValueTotal) * 100}%` }}
                                        ></div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
                
                <div className="bg-slate-900 rounded-[3rem] p-10 border border-slate-800 shadow-2xl text-white flex flex-col justify-center text-center">
                    <FiUsers className="mx-auto text-5xl text-blue-500 mb-6" />
                    <h3 className="text-sm font-black text-slate-500 uppercase tracking-[0.3em] mb-2">Total Managed Base</h3>
                    <h2 className="text-6xl font-black tracking-tightest mb-4">8.4K</h2>
                    <p className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest">+12% from last month</p>
                </div>
            </div>

            {/* Bottom Grid: Breakdown */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                <div className="lg:col-span-4 bg-white rounded-[2.5rem] p-8 border border-slate-100 shadow-xl shadow-slate-200/40">
                    <h3 className="font-black text-slate-900 italic uppercase tracking-tighter mb-8 flex items-center gap-3">
                        <FiTarget className="text-rose-500" /> Segment Distribution
                    </h3>
                    <div className="space-y-6">
                        {analytics?.segments?.map((seg, idx) => (
                            <div key={idx} className="flex items-center gap-4 group">
                                <div className="w-12 h-12 rounded-2xl bg-slate-50 flex items-center justify-center font-black text-slate-400 group-hover:bg-rose-500 group-hover:text-white transition-all shadow-inner">
                                    {idx + 1}
                                </div>
                                <div className="flex-1">
                                    <div className="flex justify-between items-end mb-1">
                                        <span className="text-[10px] font-black text-slate-700 uppercase tracking-widest">{seg.name}</span>
                                        <span className="text-[10px] font-bold text-slate-400">{seg._count.customers}</span>
                                    </div>
                                    <div className="w-full h-1 bg-slate-50 rounded-full overflow-hidden">
                                        <div className="h-full bg-rose-500" style={{ width: `${(seg._count.customers / 500) * 100}%` }}></div>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                <div className="lg:col-span-8 bg-white rounded-[2.5rem] p-8 border border-slate-100 shadow-xl shadow-slate-200/40">
                    <h3 className="font-black text-slate-900 italic uppercase tracking-tighter mb-8 flex items-center gap-3">
                        <FiPieChart className="text-emerald-500" /> Conversion Funnel
                    </h3>
                    <div className="relative pt-8 px-4">
                        <div className="space-y-4">
                            {[
                                { label: 'Total Leads', val: 1200, color: 'bg-slate-900', p: '100%' },
                                { label: 'Qualified Deals', val: 580, color: 'bg-slate-700', p: '48%' },
                                { label: 'Proposal Sent', val: 320, color: 'bg-slate-500', p: '26%' },
                                { label: 'Closed Won', val: 124, color: 'bg-emerald-500', p: '10%' },
                            ].map((step, i) => (
                                <div key={i} className="flex items-center gap-6">
                                    <div className="w-32 text-right">
                                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{step.label}</span>
                                    </div>
                                    <div className="flex-1 h-12 bg-slate-50 rounded-2xl border border-slate-100 relative group overflow-hidden shadow-inner">
                                        <div 
                                            className={`h-full ${step.color} opacity-80 group-hover:opacity-100 transition-all duration-700`} 
                                            style={{ width: step.p }}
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
                <div className="flex-1 bg-gradient-to-br from-white to-blue-50/50 p-10 rounded-[2.5rem] border border-slate-100 shadow-xl">
                    <FiActivity className="text-3xl text-blue-500 mb-6" />
                    <h4 className="font-black text-lg text-slate-900 tracking-tight mb-2 uppercase italic">Growth Projection</h4>
                    <p className="text-slate-500 font-bold text-xs uppercase leading-relaxed mb-6">Based on current conversion rates and lead velocity, we anticipate a 15% revenue lift by Q4.</p>
                    <button className="flex items-center gap-2 text-[10px] font-black text-blue-500 uppercase tracking-widest group">
                        Analytical Breakdown <FiArrowRight className="group-hover:translate-x-2 transition-transform" />
                    </button>
                </div>
                <div className="flex-1 bg-gradient-to-br from-white to-emerald-50/50 p-10 rounded-[2.5rem] border border-slate-100 shadow-xl">
                    <FiInfo className="text-3xl text-emerald-500 mb-6" />
                    <h4 className="font-black text-lg text-slate-900 tracking-tight mb-2 uppercase italic">Operational Efficiency</h4>
                    <p className="text-slate-500 font-bold text-xs uppercase leading-relaxed mb-6">Store visit completion rate is at an all-time high. Recommend increasing interaction targets for Q2.</p>
                    <button className="flex items-center gap-2 text-[10px] font-black text-emerald-500 uppercase tracking-widest group">
                        Efficiency Audit <FiExternalLink className="group-hover:translate-y-[-2px] transition-transform" />
                    </button>
                </div>
            </div>
        </div>
    );
}
