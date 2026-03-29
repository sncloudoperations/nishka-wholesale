import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { FiPieChart, FiBarChart2, FiTrendingUp, FiActivity, FiUsers, FiTarget, FiArrowRight, FiInfo, FiExternalLink, FiCalendar } from 'react-icons/fi';
import { useTheme } from '@/context/ThemeContext';
import { motion } from 'framer-motion';
import { toast } from 'react-toastify';
import { TbChartInfographic } from 'react-icons/tb';

export default function CRMAnalytics() {
    const { theme } = useTheme();
    const [analytics, setAnalytics] = useState(null);
    const [loading, setLoading] = useState(true);
    const [dateRange, setDateRange] = useState('30D'); // 7D, 30D, 90D, YEAR

    useEffect(() => {
        fetchAnalytics();
    }, [dateRange]);

    const fetchAnalytics = async () => {
        setLoading(true);
        try {
            let start = new Date();
            if (dateRange === '7D') start.setDate(start.getDate() - 7);
            else if (dateRange === '30D') start.setDate(start.getDate() - 30);
            else if (dateRange === '90D') start.setDate(start.getDate() - 90);
            else if (dateRange === 'YEAR') start.setFullYear(start.getFullYear() - 1);

            const res = await api.get(`/crm/analytics?startDate=${start.toISOString()}`);
            setAnalytics(res.data);
        } catch (err) {
            toast.error('Failed to fetch analytics');
        } finally {
            setLoading(false);
        }
    };

    if (loading && !analytics) return (
        <div className="flex items-center justify-center min-h-screen bg-slate-900">
            <div className="text-center">
                <div className="w-16 h-16 border-4 border-t-blue-500 border-blue-900 rounded-full animate-spin mx-auto mb-6"></div>
                <p className="font-black text-slate-400 uppercase tracking-widest text-xs animate-pulse">Aggregating CRM Intelligence...</p>
            </div>
        </div>
    );

    const dealValueTotal = (analytics?.deals || []).reduce((acc, d) => acc + (d._sum.value || 0), 0);
    const funnelSteps = [
        { label: 'Total Leads', val: analytics?.funnel?.leads || 0, color: 'var(--primary-dark)', p: '100%' },
        { label: 'Pipeline Deals', val: analytics?.funnel?.deals || 0, color: 'var(--primary)', p: `${Math.min(100, (analytics?.funnel?.deals / (analytics?.funnel?.leads || 1)) * 100)}%` },
        { label: 'Qualified Visits', val: analytics?.visitCount || 0, color: 'var(--info)', p: `${Math.min(100, (analytics?.visitCount / (analytics?.funnel?.deals || 1)) * 100)}%` },
        { label: 'Closed Won', val: analytics?.funnel?.won || 0, color: 'var(--success)', p: `${Math.min(100, (analytics?.funnel?.won / (analytics?.visitCount || 1)) * 100)}%` },
    ];

    return (
        <div className="p-8 w-full max-w-[1920px] mx-auto min-h-screen" style={{ backgroundColor: 'var(--background)' }}>
            <header className="mb-12 flex flex-col md:flex-row md:items-end justify-between gap-6">
                <div>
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
                        Real-time intelligence dashboard. Data-driven insights from across your sales pipeline and service history.
                    </p>
                </div>

                <div className="flex items-center gap-2 p-1.5 rounded-2xl border" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                    {['7D', '30D', '90D', 'YEAR'].map(r => (
                        <button
                            key={r}
                            onClick={() => setDateRange(r)}
                            className={`px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all ${dateRange === r ? 'bg-blue-500 text-white shadow-lg' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
                        >
                            {r}
                        </button>
                    ))}
                </div>
            </header>

            {/* Top Grid: Main Metrics */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-16">
                <div className="lg:col-span-2 rounded-[3.5rem] p-10 border shadow-2xl relative overflow-hidden" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                    <div className="absolute top-0 right-0 w-64 h-64 rounded-full -mr-32 -mt-32 blur-3xl opacity-10" style={{ backgroundColor: 'var(--info)' }}></div>
                    <div className="relative z-10">
                        <div className="flex items-center justify-between mb-8">
                            <h3 className="text-xl font-black flex items-center gap-3 uppercase italic tracking-tighter" style={{ color: 'var(--text-primary)' }}>
                                <FiTrendingUp style={{ color: 'var(--info)' }} /> Revenue Distribution
                            </h3>
                            <div className="text-right">
                                <p className="text-[9px] font-black uppercase tracking-widest text-slate-500 mb-1">Total Pipeline Value</p>
                                <h4 className="text-2xl font-black" style={{ color: 'var(--text-primary)' }}>₹{(dealValueTotal / 100000).toFixed(2)}L</h4>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
                            {analytics?.deals?.map((deal, idx) => (
                                <div key={idx} className="p-6 rounded-3xl border shadow-inner" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                                    <p className="text-[9px] font-black uppercase tracking-widest mb-2" style={{ color: 'var(--text-secondary)' }}>{deal.stage}</p>
                                    <h4 className="text-xl font-black" style={{ color: 'var(--text-primary)' }}>₹{((deal._sum.value || 0) / 1000).toFixed(0)}K</h4>
                                    <div className="w-full h-1.5 rounded-full mt-4 overflow-hidden" style={{ backgroundColor: 'var(--surface)' }}>
                                        <div 
                                            className="h-full" 
                                            style={{ 
                                                width: `${dealValueTotal > 0 ? (deal._sum.value / dealValueTotal) * 100 : 0}%`,
                                                backgroundColor: deal.stage === 'WON' ? 'var(--success)' : 'var(--info)'
                                            }}
                                        ></div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
                
                <div className="rounded-[3.5rem] p-12 shadow-2xl flex flex-col justify-center text-center border relative overflow-hidden" style={{ backgroundColor: 'var(--primary-dark)', borderColor: 'var(--border)' }}>
                    <div className="absolute top-0 left-0 w-full h-full opacity-10 pointer-events-none" style={{ background: 'linear-gradient(45deg, var(--info), transparent)' }}></div>
                    <FiUsers className="mx-auto text-6xl mb-6 relative z-10" style={{ color: 'var(--info)' }} />
                    <h3 className="text-sm font-black uppercase tracking-[0.3em] mb-2 relative z-10" style={{ color: 'var(--text-secondary)', opacity: 0.6 }}>Managed Database</h3>
                    <h2 className="text-7xl font-black tracking-tightest mb-4 text-white relative z-10">{analytics?.totalCustomers || 0}</h2>
                    <div className="p-3 inline-block mx-auto rounded-2xl bg-white/5 backdrop-blur-md relative z-10">
                        <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: 'var(--success)' }}>
                            {analytics?.activeCustomers || 0} Recently Active
                        </p>
                    </div>
                </div>
            </div>

            {/* Middle Grid: Trends & Segments */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mb-16">
                <div className="lg:col-span-8 rounded-[3rem] p-10 border shadow-xl" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                    <h3 className="font-black italic uppercase tracking-tighter mb-10 flex items-center gap-3" style={{ color: 'var(--text-primary)' }}>
                        <FiBarChart2 style={{ color: 'var(--info)' }} /> Monthly Revenue Trends
                    </h3>
                    <div className="h-64 flex items-end justify-between gap-4 px-4 overflow-x-auto custom-scrollbar">
                        {analytics?.revenueTrends?.map((val, idx) => {
                            const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
                            const maxRev = Math.max(...analytics.revenueTrends, 1);
                            return (
                                <div key={idx} className="flex-1 flex flex-col items-center gap-4 min-w-[40px]">
                                    <div className="w-full relative group">
                                        <div className="absolute -top-10 left-1/2 -translate-x-1/2 bg-slate-800 text-white text-[9px] px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity font-black">
                                            ₹{(val / 1000).toFixed(0)}K
                                        </div>
                                        <motion.div 
                                            initial={{ height: 0 }}
                                            animate={{ height: `${(val / maxRev) * 100}%` }}
                                            className="w-full rounded-t-xl transition-colors bg-gradient-to-b from-blue-500 to-blue-600 hover:from-blue-400"
                                            style={{ minHeight: val > 0 ? '4px' : '0' }}
                                        ></motion.div>
                                    </div>
                                    <span className="text-[9px] font-black uppercase tracking-widest text-slate-500">{months[idx]}</span>
                                </div>
                            );
                        })}
                    </div>
                </div>

                <div className="lg:col-span-4 rounded-[3rem] p-10 border shadow-xl" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                    <h3 className="font-black italic uppercase tracking-tighter mb-8 flex items-center gap-3" style={{ color: 'var(--text-primary)' }}>
                        <FiPieChart style={{ color: 'var(--success)' }} /> Conversion Funnel
                    </h3>
                    <div className="space-y-4">
                        {funnelSteps.map((step, i) => (
                            <div key={i} className="flex flex-col gap-2">
                                <div className="flex justify-between items-end">
                                    <span className="text-[9px] font-black uppercase tracking-widest text-slate-500">{step.label}</span>
                                    <span className="text-xs font-black" style={{ color: 'var(--text-primary)' }}>{step.val}</span>
                                </div>
                                <div className="h-4 rounded-xl border relative group overflow-hidden shadow-inner" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                                    <motion.div 
                                        initial={{ width: 0 }}
                                        animate={{ width: step.p }}
                                        className="h-full opacity-80 group-hover:opacity-100 transition-all duration-700" 
                                        style={{ backgroundColor: step.color }}
                                    ></motion.div>
                                </div>
                            </div>
                        ))}
                        <div className="mt-8 pt-8 border-t border-dashed" style={{ borderColor: 'var(--border)' }}>
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Overall Conversion</span>
                                <span className="text-3xl font-black text-blue-500">{analytics?.funnel?.conversionRate || 0}%</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Bottom Insight Footer */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="p-10 rounded-[3rem] border shadow-xl group hover:shadow-2xl transition-all" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                    <FiActivity className="text-4xl mb-6 text-blue-500" />
                    <h4 className="font-black text-xl tracking-tight mb-2 uppercase italic" style={{ color: 'var(--text-primary)' }}>Behavioral Distribution</h4>
                    <div className="space-y-4 mt-6">
                        {analytics?.segments?.map((seg, idx) => (
                            <div key={idx} className="flex items-center justify-between">
                                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">{seg.name}</span>
                                <span className="text-xs font-black uppercase tracking-widest">{seg._count.customers}</span>
                            </div>
                        ))}
                    </div>
                </div>
                <div className="p-10 rounded-[3rem] border shadow-xl relative overflow-hidden flex flex-col justify-between" style={{ backgroundColor: 'var(--text-primary)', color: 'white' }}>
                    <div className="absolute top-0 right-0 p-8 opacity-10">
                        <TbChartInfographic size={120} />
                    </div>
                    <div>
                        <h4 className="font-black text-2xl tracking-tight mb-4 uppercase italic">Intelligence Summary</h4>
                        <p className="font-bold text-sm leading-relaxed opacity-70 mb-8 max-w-md">
                            Your conversion rate is currently at {analytics?.funnel?.conversionRate || 0}%. Focus on converting the {analytics?.funnel?.deals || 0} active pipeline deals to improve quarterly performance.
                        </p>
                    </div>
                    <button className="flex items-center gap-3 text-[11px] font-black uppercase tracking-[0.3em] group hover:gap-6 transition-all w-fit">
                        Explore Full Audit <FiArrowRight />
                    </button>
                </div>
            </div>
        </div>
    );
}
