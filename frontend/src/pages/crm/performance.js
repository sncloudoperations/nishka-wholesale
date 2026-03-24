import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { FiTrendingUp, FiUsers, FiBriefcase, FiCheckCircle, FiStar, FiAward, FiArrowUpRight, FiSearch, FiFilter } from 'react-icons/fi';
import { useTheme } from '@/context/ThemeContext';
import { motion } from 'framer-motion';
import { toast } from 'react-toastify';

export default function SalesPerformance() {
    const { theme } = useTheme();
    const [performance, setPerformance] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchPerformance();
    }, []);

    const fetchPerformance = async () => {
        try {
            const res = await api.get('/crm/performance');
            setPerformance(res.data);
        } catch (err) {
            toast.error('Failed to fetch performance data');
        } finally {
            setLoading(false);
        }
    };

    if (loading) return <div className="p-20 text-center font-black text-slate-300 uppercase animate-pulse">Calculating Performance Metrics...</div>;

    return (
        <div className="p-8 w-full max-w-[1920px] mx-auto min-h-screen bg-[#f8fafc]">
            <header className="mb-12">
                <div className="flex items-center gap-3 mb-2">
                    <div className="w-10 h-10 rounded-2xl bg-emerald-100 flex items-center justify-center text-emerald-600">
                        <FiTrendingUp className="text-xl" />
                    </div>
                    <span className="text-[10px] font-black text-emerald-600 uppercase tracking-[0.4em]">Growth Intelligence</span>
                </div>
                <h1 className="text-5xl font-black text-slate-900 tracking-tightest mb-4">
                    Sales <span className="text-emerald-500 italic font-light">Performance</span>
                </h1>
                <p className="text-slate-400 font-bold text-xs uppercase tracking-widest max-w-2xl">
                    Real-time leaderboard and individual performance tracking for the CRM sales and relationship management teams.
                </p>
            </header>

            {/* Quick Stats Banner */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 mb-16">
                {[
                    { label: 'Total Revenue (Won)', value: `₹${performance?.totalWonValue?.toLocaleString() || 0}`, icon: FiBriefcase, color: 'text-slate-900' },
                    { label: 'Avg. Conv. Rate', value: '18.4%', icon: FiTrendingUp, color: 'text-emerald-500' },
                    { label: 'Active Pipeline', value: '420', icon: FiUsers, color: 'text-blue-500' },
                    { label: 'Staff Contribution', value: performance?.staffPerformance?.length || 0, icon: FiAward, color: 'text-rose-500' },
                ].map((stat, idx) => (
                    <motion.div 
                        key={idx}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.1 }}
                        className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-xl shadow-slate-200/40 relative overflow-hidden"
                    >
                        <div className="absolute top-0 right-0 w-24 h-24 bg-slate-50 rounded-full -mr-12 -mt-12 blur-2xl"></div>
                        <stat.icon className={`mb-4 text-2xl ${stat.color}`} />
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{stat.label}</p>
                        <h4 className={`text-2xl font-black ${stat.color} tracking-tight`}>{stat.value}</h4>
                    </motion.div>
                ))}
            </div>

            {/* Leaderboard Section */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
                <div className="lg:col-span-8">
                    <div className="bg-white rounded-[3rem] p-10 border border-slate-100 shadow-2xl shadow-slate-200/50">
                        <div className="flex items-center justify-between mb-10">
                            <h2 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-4 italic uppercase">
                                <FiAward className="text-amber-500" /> Top Performers
                            </h2>
                        </div>
                        
                        <div className="space-y-6">
                            {performance?.staffPerformance?.sort((a,b) => b.totalSales - a.totalSales).map((staff, idx) => (
                                <motion.div 
                                    key={staff.id}
                                    initial={{ opacity: 0, x: -20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: idx * 0.1 }}
                                    className="flex items-center gap-6 p-6 bg-slate-50/50 rounded-3xl border border-slate-100 hover:bg-white hover:shadow-xl transition-all group"
                                >
                                    <div className="w-16 h-16 rounded-2xl bg-slate-900 flex items-center justify-center text-xl font-black text-white shadow-lg group-hover:bg-emerald-500 transition-colors">
                                        #{idx + 1}
                                    </div>
                                    <div className="flex-1">
                                        <h3 className="font-black text-slate-800 text-lg">{staff.name}</h3>
                                        <div className="flex gap-4 mt-2">
                                            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest bg-white px-2 py-0.5 rounded border border-slate-100 italic">Interactions: {staff.interactions}</span>
                                            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest bg-white px-2 py-0.5 rounded border border-slate-100 italic">Won: {staff.dealsWon}</span>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Sales Generated</p>
                                        <p className="text-xl font-black text-emerald-600 transition-colors group-hover:text-emerald-500">₹{staff.totalSales.toLocaleString()}</p>
                                    </div>
                                </motion.div>
                            ))}
                        </div>
                    </div>
                </div>

                <div className="lg:col-span-4 space-y-8">
                    {/* Excellence Badge */}
                    <div className="bg-slate-900 rounded-[3.5rem] p-12 text-white relative overflow-hidden shadow-2xl text-center">
                        <div className="absolute inset-0 bg-gradient-to-br from-emerald-600/20 to-transparent"></div>
                        <FiStar className="mx-auto text-6xl text-amber-500 mb-6 drop-shadow-2xl" />
                        <h3 className="text-2xl font-black italic tracking-tighter mb-4 uppercase">Excellence Club</h3>
                        <p className="text-slate-400 font-bold text-xs leading-relaxed mb-8 uppercase tracking-widest">
                            Exclusive tier for relationship managers exceeding ₹10M in quarterly revenue.
                        </p>
                        <button className="px-8 py-3 bg-white text-slate-900 rounded-2xl font-black text-[10px] uppercase tracking-[0.3em] active:scale-95 transition-all w-full">View Perks</button>
                    </div>

                    {/* Team Metrics */}
                    <div className="bg-white rounded-[2.5rem] p-10 border border-slate-100 shadow-xl shadow-slate-200/40">
                        <h3 className="font-black text-slate-900 italic uppercase tracking-tighter mb-8 flex items-center gap-3">
                            <FiCheckCircle className="text-blue-500" /> Efficiency Index
                        </h3>
                        <div className="space-y-8">
                            {[
                                { label: 'Task Compliance', val: '94%', color: 'bg-emerald-500' },
                                { label: 'Follow-up Time', val: '2.4 hrs', color: 'bg-blue-500' },
                                { label: 'Customer Rating', val: '4.8/5.0', color: 'bg-amber-500' },
                            ].map((mt, i) => (
                                <div key={i}>
                                    <div className="flex justify-between items-end mb-2">
                                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{mt.label}</span>
                                        <span className="text-xs font-black text-slate-700">{mt.val}</span>
                                    </div>
                                    <div className="w-full h-2 bg-slate-50 rounded-full overflow-hidden border border-slate-100 p-0.5 shadow-inner">
                                        <div className={`h-full ${mt.color} rounded-full`} style={{ width: i === 0 ? '94%' : i === 1 ? '70%' : '85%' }}></div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
