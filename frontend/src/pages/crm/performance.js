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
        <div className="p-8 w-full max-w-[1920px] mx-auto min-h-screen" style={{ backgroundColor: 'var(--background)' }}>
            <header className="mb-12">
                <div className="flex items-center gap-3 mb-2">
                    <div className="w-10 h-10 rounded-2xl flex items-center justify-center shadow-sm" style={{ backgroundColor: 'var(--success-light)', color: 'var(--success)' }}>
                        <FiTrendingUp className="text-xl" />
                    </div>
                    <span className="text-[10px] font-black uppercase tracking-[0.4em]" style={{ color: 'var(--success)' }}>Growth Intelligence</span>
                </div>
                <h1 className="text-5xl font-black tracking-tightest mb-4" style={{ color: 'var(--text-primary)' }}>
                    Sales <span className="italic font-light" style={{ color: 'var(--success)' }}>Performance</span>
                </h1>
                <p className="font-bold text-xs uppercase tracking-widest max-w-2xl" style={{ color: 'var(--text-secondary)' }}>
                    Real-time leaderboard and individual performance tracking for the CRM sales and relationship management teams.
                </p>
            </header>

            {/* Quick Stats Banner */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 mb-16">
                {[
                    { label: 'Total Revenue (Won)', value: `₹${performance?.totalWonValue?.toLocaleString() || 0}`, icon: FiBriefcase, color: 'var(--text-primary)' },
                    { label: 'Avg. Conv. Rate', value: '18.4%', icon: FiTrendingUp, color: 'var(--success)' },
                    { label: 'Active Pipeline', value: '420', icon: FiUsers, color: 'var(--info)' },
                    { label: 'Staff Contribution', value: performance?.staffPerformance?.length || 0, icon: FiAward, color: 'var(--danger)' },
                ].map((stat, idx) => (
                    <motion.div 
                        key={idx}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.1 }}
                        className="p-8 rounded-[2.5rem] border shadow-xl relative overflow-hidden"
                        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', boxShadow: '0 10px 25px -5px rgba(0,0,0,0.05)' }}
                    >
                        <div className="absolute top-0 right-0 w-24 h-24 rounded-full -mr-12 -mt-12 blur-2xl opacity-30" style={{ backgroundColor: 'var(--background)' }}></div>
                        <stat.icon className="mb-4 text-2xl" style={{ color: stat.color }} />
                        <p className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: 'var(--text-secondary)' }}>{stat.label}</p>
                        <h4 className="text-2xl font-black tracking-tight" style={{ color: stat.color }}>{stat.value}</h4>
                    </motion.div>
                ))}
            </div>

            {/* Leaderboard Section */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
                <div className="lg:col-span-8">
                    <div className="rounded-[3rem] p-10 border shadow-2xl" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                        <div className="flex items-center justify-between mb-10">
                            <h2 className="text-2xl font-black tracking-tight flex items-center gap-4 italic uppercase" style={{ color: 'var(--text-primary)' }}>
                                <FiAward style={{ color: 'var(--warning)' }} /> Top Performers
                            </h2>
                        </div>
                        
                        <div className="space-y-6">
                            {performance?.staffPerformance?.sort((a,b) => b.totalSales - a.totalSales).map((staff, idx) => (
                                <motion.div 
                                    key={staff.id}
                                    initial={{ opacity: 0, x: -20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: idx * 0.1 }}
                                    className="flex items-center gap-6 p-6 rounded-3xl border transition-all group"
                                    style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}
                                >
                                    <div className="w-16 h-16 rounded-2xl flex items-center justify-center text-xl font-black text-white shadow-lg transition-colors" style={{ backgroundColor: 'var(--primary)' }}>
                                        #{idx + 1}
                                    </div>
                                    <div className="flex-1">
                                        <h3 className="font-black text-lg" style={{ color: 'var(--text-primary)' }}>{staff.name}</h3>
                                        <div className="flex gap-4 mt-2">
                                            <span className="text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded border italic" style={{ backgroundColor: 'var(--surface)', color: 'var(--text-secondary)', borderColor: 'var(--border)' }}>Interactions: {staff.interactions}</span>
                                            <span className="text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded border italic" style={{ backgroundColor: 'var(--surface)', color: 'var(--text-secondary)', borderColor: 'var(--border)' }}>Won: {staff.dealsWon}</span>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-[10px] font-black uppercase tracking-widest leading-none mb-1" style={{ color: 'var(--text-secondary)' }}>Sales Generated</p>
                                        <p className="text-xl font-black transition-colors" style={{ color: 'var(--success)' }}>₹{staff.totalSales.toLocaleString()}</p>
                                    </div>
                                </motion.div>
                            ))}
                        </div>
                    </div>
                </div>

                <div className="lg:col-span-4 space-y-8">
                    {/* Excellence Badge */}
                    <div className="rounded-[3.5rem] p-12 text-white relative overflow-hidden shadow-2xl text-center" style={{ backgroundColor: 'var(--primary-dark)' }}>
                        <div className="absolute inset-0 opacity-10" style={{ backgroundColor: 'var(--success)' }}></div>
                        <FiStar className="mx-auto text-6xl mb-6 drop-shadow-2xl" style={{ color: 'var(--warning)' }} />
                        <h3 className="text-2xl font-black italic tracking-tighter mb-4 uppercase">Excellence Club</h3>
                        <p className="font-bold text-xs leading-relaxed mb-8 uppercase tracking-widest" style={{ color: 'var(--text-secondary)', opacity: 0.8 }}>
                            Exclusive tier for relationship managers exceeding ₹10M in quarterly revenue.
                        </p>
                        <button className="px-8 py-3 rounded-2xl font-black text-[10px] uppercase tracking-[0.3em] active:scale-95 transition-all w-full" style={{ backgroundColor: 'var(--surface)', color: 'var(--text-primary)' }}>View Perks</button>
                    </div>

                    {/* Team Metrics */}
                    <div className="rounded-[2.5rem] p-10 border shadow-xl" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                        <h3 className="font-black italic uppercase tracking-tighter mb-8 flex items-center gap-3" style={{ color: 'var(--text-primary)' }}>
                            <FiCheckCircle style={{ color: 'var(--info)' }} /> Efficiency Index
                        </h3>
                        <div className="space-y-8">
                            {[
                                { label: 'Task Compliance', val: '94%', color: 'var(--success)' },
                                { label: 'Follow-up Time', val: '2.4 hrs', color: 'var(--info)' },
                                { label: 'Customer Rating', val: '4.8/5.0', color: 'var(--warning)' },
                            ].map((mt, i) => (
                                <div key={i}>
                                    <div className="flex justify-between items-end mb-2">
                                        <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>{mt.label}</span>
                                        <span className="text-xs font-black" style={{ color: 'var(--text-primary)' }}>{mt.val}</span>
                                    </div>
                                    <div className="w-full h-2 rounded-full overflow-hidden border p-0.5 shadow-inner" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                                        <div className="h-full rounded-full transition-all duration-1000" style={{ width: i === 0 ? '94%' : i === 1 ? '70%' : '85%', backgroundColor: mt.color }}></div>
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
