import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import api, { getServerUrl } from '@/lib/api';
import {
    FiTrendingUp, FiUsers, FiDollarSign, FiCalendar, FiFilter, FiActivity, FiArrowUpRight, FiLayers,
    FiGift, FiMapPin, FiClock, FiCheckCircle
} from 'react-icons/fi';
import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    BarChart, Bar, PieChart, Pie, Cell, Legend
} from 'recharts';
import { toast } from 'react-hot-toast';
import { useTheme } from '@/context/ThemeContext';
import SearchableSelect from '@/components/SearchableSelect';
import { motion } from 'framer-motion';

const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4'];

export default function SchemeDashboard() {
    const { theme } = useTheme();
    const router = useRouter();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [branches, setBranches] = useState([]);
    const [selectedBranch, setSelectedBranch] = useState('all');
    const [user, setUser] = useState(null);

    const activeCurrency = theme.companyProfile?.currencySymbol || '₹';

    const [dateRange, setDateRange] = useState({
        startDate: new Date(new Date().setDate(new Date().getDate() - 30)).toISOString().split('T')[0],
        endDate: new Date().toISOString().split('T')[0]
    });

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            const u = JSON.parse(storedUser);
            setUser(u);
            if (u.role === 'admin' || u.branchType === 'HEAD_OFFICE') {
                api.get('/branches').then(res => setBranches(res.data)).catch(console.error);
            } else {
                setSelectedBranch(u.branchId?.toString() || '');
            }
        }
    }, []);

    useEffect(() => {
        if (selectedBranch !== '') fetchStats();
    }, [selectedBranch, dateRange]);

    const fetchStats = async () => {
        try {
            setLoading(true);
            const params = {
                branchId: selectedBranch === 'all' ? undefined : selectedBranch,
                startDate: dateRange.startDate,
                endDate: dateRange.endDate
            };

            const res = await api.get('/dashboard/schemes', { params });
            setData(res.data);
        } catch (error) {
            console.error(error);
            toast.error("Failed to load scheme analytics");
        } finally {
            setLoading(false);
        }
    };

    if (loading && !data) {
        return (
            <div className="flex items-center justify-center h-screen bg-slate-50">
                <div className="flex flex-col items-center gap-4">
                    <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
                    <p className="text-slate-500 font-bold animate-pulse uppercase tracking-widest text-xs">Analyzing Scheme Data...</p>
                </div>
            </div>
        );
    }

    const metrics = data?.metrics || {};

    return (
        <div className="min-h-screen bg-slate-50/50 p-3 md:p-6 space-y-6">
            <Head>
                <title>Scheme Dashboard | {theme.companyProfile?.companyName || 'Jewellery ERP'}</title>
            </Head>

            {/* Header Section */}
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
                <div>
                    <h1 className="text-2xl font-black text-slate-800 tracking-tight flex items-center gap-3">
                        <div className="p-2 bg-slate-900 text-white rounded-xl shadow-lg ring-4 ring-slate-100">
                            <FiGift size={24} />
                        </div>
                        Scheme Analytics
                    </h1>
                    <p className="text-slate-500 text-sm font-medium mt-1 uppercase tracking-wider">Registrations & Collection Intelligence</p>
                </div>

                <div className="flex flex-wrap items-center gap-3 bg-white p-2 rounded-2xl shadow-sm border border-slate-100 w-full lg:w-auto">
                    <div className="flex items-center gap-2 px-3 border-r border-slate-100 flex-1 md:flex-none">
                        <FiCalendar className="text-slate-400" />
                        <input
                            type="date"
                            className="text-xs font-bold text-slate-600 focus:outline-none bg-transparent"
                            value={dateRange.startDate}
                            onChange={(e) => setDateRange({ ...dateRange, startDate: e.target.value })}
                        />
                        <span className="text-slate-300">-</span>
                        <input
                            type="date"
                            className="text-xs font-bold text-slate-600 focus:outline-none bg-transparent"
                            value={dateRange.endDate}
                            onChange={(e) => setDateRange({ ...dateRange, endDate: e.target.value })}
                        />
                    </div>

                    {(user?.role === 'admin' || user?.branchType === 'HEAD_OFFICE') && (
                        <div className="flex items-center gap-2 px-3 flex-1 md:flex-none min-w-[180px]">
                            <FiFilter className="text-slate-400" />
                            <SearchableSelect
                                options={[
                                    { value: 'all', label: 'Global View' },
                                    ...branches.map(b => ({ value: b.id.toString(), label: b.name }))
                                ]}
                                value={selectedBranch}
                                onChange={(val) => setSelectedBranch(val)}
                                placeholder="Branch"
                                className="border-none shadow-none bg-transparent"
                            />
                        </div>
                    )}
                </div>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-6">
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-slate-900 rounded-3xl p-6 relative overflow-hidden group shadow-2xl"
                >
                    <div className="relative z-10">
                        <div className="flex justify-between items-start mb-4">
                            <div className="p-2 bg-white/10 rounded-lg backdrop-blur-md text-white/70">
                                <FiUsers size={20} />
                            </div>
                            <span className="text-[10px] font-black text-white/50 uppercase tracking-widest bg-white/5 px-2 py-1 rounded-full">{metrics.activeRegistrations} Active</span>
                        </div>
                        <h3 className="text-3xl font-black text-white tabular-nums">{metrics.totalRegistrations}</h3>
                        <div className="mt-4 flex items-center gap-2 text-[10px] font-bold text-white/50">
                            <FiTrendingUp className="text-emerald-400" />
                            <span>Total Accounts Linked</span>
                        </div>
                    </div>
                </motion.div>

                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 }}
                    className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm hover:shadow-xl transition-all group"
                >
                    <div className="flex justify-between items-start mb-4">
                        <div className="p-2 bg-primary/10 rounded-lg text-primary group-hover:bg-primary group-hover:text-white transition-all">
                            <FiDollarSign size={20} />
                        </div>
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Total Collection</span>
                    </div>
                    <h3 className="text-3xl font-black text-slate-900 tabular-nums">{activeCurrency}{metrics.totalCollection?.toLocaleString('en-IN')}</h3>
                    <p className="mt-4 text-[10px] font-bold text-slate-400 uppercase flex items-center gap-2">
                        <FiClock /> All-time accumulated
                    </p>
                </motion.div>

                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2 }}
                    className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm hover:shadow-xl transition-all group"
                >
                    <div className="flex justify-between items-start mb-4">
                        <div className="p-2 bg-amber-50 rounded-lg text-amber-500 group-hover:bg-amber-500 group-hover:text-white transition-all">
                            <FiLayers size={20} />
                        </div>
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Accumulated Gold</span>
                    </div>
                    <h3 className="text-3xl font-black text-slate-900 tabular-nums">{metrics.totalWeight?.toFixed(3)}<span className="text-xs ml-1 text-slate-400">g</span></h3>
                    <p className="mt-4 text-[10px] font-bold text-slate-400 uppercase">Pure Weight Equivalent</p>
                </motion.div>

                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3 }}
                    className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm hover:shadow-xl transition-all group"
                >
                    <div className="flex justify-between items-start mb-4">
                        <div className="p-2 bg-emerald-50 rounded-lg text-emerald-500 group-hover:bg-emerald-500 group-hover:text-white transition-all">
                            <FiActivity size={20} />
                        </div>
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Today's Pulse</span>
                    </div>
                    <h3 className="text-3xl font-black text-slate-900 tabular-nums">{activeCurrency}{metrics.todayCollection?.toLocaleString('en-IN')}</h3>
                    <div className="mt-4 flex items-center gap-2 text-[10px] font-bold text-emerald-500 uppercase">
                        <FiArrowUpRight /> {metrics.todayWeight?.toFixed(2)}g Collected
                    </div>
                </motion.div>

                <div className="grid grid-cols-2 gap-3 lg:col-span-1 border border-slate-100 p-3 rounded-3xl bg-slate-50/50">
                    <div className="bg-white p-3 rounded-2xl shadow-sm border border-slate-100">
                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">Completed</p>
                        <p className="text-sm font-black text-emerald-600">{metrics.completedRegistrations || 0}</p>
                    </div>
                    <div className="bg-white p-3 rounded-2xl shadow-sm border border-slate-100">
                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">Closed</p>
                        <p className="text-sm font-black text-amber-600">{metrics.closedRegistrations || 0}</p>
                    </div>
                    <div className="bg-white p-3 rounded-2xl shadow-sm border border-slate-100">
                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">Cancelled</p>
                        <p className="text-sm font-black text-red-600">{metrics.cancelledRegistrations || 0}</p>
                    </div>
                    <div className="bg-white p-3 rounded-2xl shadow-sm border border-slate-100 flex items-center justify-center">
                        <FiCheckCircle className="text-slate-200" size={18} />
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Trend Chart */}
                <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="lg:col-span-2 bg-white rounded-[2rem] p-8 border border-slate-100 shadow-sm"
                >
                    <div className="flex justify-between items-center mb-8">
                        <div>
                            <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight">Collection Trajectory</h3>
                            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">30-Day Payment Flow</p>
                        </div>
                        <div className="flex gap-4">
                            <div className="flex items-center gap-2">
                                <div className="w-2 h-2 rounded-full bg-primary"></div>
                                <span className="text-[8px] font-black text-slate-500 uppercase">Amount</span>
                            </div>
                        </div>
                    </div>
                    <div className="h-[300px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={data?.trends}>
                                <defs>
                                    <linearGradient id="colorScheme" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor={theme.primaryColor} stopOpacity={0.1} />
                                        <stop offset="95%" stopColor={theme.primaryColor} stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                <XAxis
                                    dataKey="date"
                                    axisLine={false}
                                    tickLine={false}
                                    tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 700 }}
                                    tickFormatter={(str) => new Date(str).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
                                />
                                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 700 }} />
                                <Tooltip
                                    contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 25px rgba(0,0,0,0.05)', fontSize: '11px', fontWeight: 800 }}
                                />
                                <Area type="monotone" dataKey="amount" stroke={theme.primaryColor} strokeWidth={3} fill="url(#colorScheme)" />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </motion.div>

                {/* Scheme Distribution */}
                <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.1 }}
                    className="bg-white rounded-[2rem] p-8 border border-slate-100 shadow-sm"
                >
                    <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight mb-8">Scheme Popularity</h3>
                    <div className="h-[250px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={data?.schemeDistribution}
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={60}
                                    outerRadius={80}
                                    paddingAngle={5}
                                    dataKey="amount"
                                >
                                    {data?.schemeDistribution?.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} cornerRadius={8} />
                                    ))}
                                </Pie>
                                <Tooltip
                                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 25px rgba(0,0,0,0.1)', fontSize: '10px', fontWeight: 800 }}
                                />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>
                    <div className="space-y-3 mt-4">
                        {data?.schemeDistribution?.slice(0, 4).map((s, idx) => (
                            <div key={idx} className="flex justify-between items-center bg-slate-50 p-2 rounded-xl border border-slate-100">
                                <div className="flex items-center gap-2">
                                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS[idx % COLORS.length] }}></div>
                                    <span className="text-[10px] font-bold text-slate-600 truncate max-w-[120px]">{s.name}</span>
                                </div>
                                <span className="text-[10px] font-black text-slate-800">{activeCurrency}{(s.amount / 1000).toFixed(1)}K</span>
                            </div>
                        ))}
                    </div>
                </motion.div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Branch Performance with Types */}
                <motion.div
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="bg-white rounded-[2rem] p-8 border border-slate-100 shadow-sm"
                >
                    <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight mb-8 flex items-center gap-3">
                        <div className="p-1.5 bg-emerald-500 text-white rounded-lg">
                            <FiMapPin size={18} />
                        </div>
                        Branch collection & Types
                    </h3>
                    <div className="space-y-8">
                        {data?.branchPerformance?.map((b, idx) => (
                            <div key={idx} className="group">
                                <div className="flex justify-between items-center mb-3">
                                    <div className="flex items-center gap-3">
                                        <span className="text-[10px] font-black text-slate-300 group-hover:text-primary transition-colors">#0{idx + 1}</span>
                                        <span className="text-xs font-black text-slate-700 uppercase tracking-tight">{b.name}</span>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-[10px] font-black text-primary uppercase">{activeCurrency}{b.amount.toLocaleString()}</p>
                                        <p className="text-[8px] font-bold text-slate-400 uppercase tracking-tighter">{b.count} Enrollments</p>
                                    </div>
                                </div>

                                <div className="flex gap-1 h-3 rounded-full overflow-hidden mb-3 bg-slate-50 p-0.5 border border-slate-100">
                                    {b.types?.map((t, tidx) => (
                                        <div
                                            key={tidx}
                                            style={{
                                                width: `${(t.amount / b.amount) * 100}%`,
                                                backgroundColor: COLORS[tidx % COLORS.length]
                                            }}
                                            className="h-full first:rounded-l-full last:rounded-r-full shadow-inner opacity-80 hover:opacity-100 transition-opacity cursor-pointer"
                                            title={`${t.name}: ${t.count} accounts`}
                                        ></div>
                                    ))}
                                </div>

                                <div className="flex flex-wrap gap-3">
                                    {b.types?.slice(0, 3).map((t, tidx) => (
                                        <div key={tidx} className="flex items-center gap-1.5">
                                            <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: COLORS[tidx % COLORS.length] }}></div>
                                            <span className="text-[9px] font-bold text-slate-400 uppercase truncate max-w-[80px]">{t.name}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                </motion.div>

                {/* Salesman Performance */}
                <motion.div
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="bg-white rounded-[2rem] p-8 border border-slate-100 shadow-sm overflow-hidden"
                >
                    <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight mb-8 flex items-center gap-3">
                        <div className="p-1.5 bg-indigo-500 text-white rounded-lg">
                            <FiUsers size={18} />
                        </div>
                        Staff Performance Ranking
                    </h3>
                    <div className="h-[350px] overflow-y-auto pr-2 space-y-4 scrollbar-hide">
                        {data?.salesmanPerformance?.map((s, idx) => (
                            <div key={idx} className="flex items-center gap-4 p-4 hover:bg-slate-50 rounded-[1.5rem] transition-all border border-transparent hover:border-slate-100 group">
                                <div className="relative">
                                    {s.profileImage ? (
                                        <img src={getServerUrl(s.profileImage)} className="w-12 h-12 rounded-2xl object-cover ring-2 ring-slate-100 group-hover:ring-primary/20 transition-all" />
                                    ) : (
                                        <div className="w-12 h-12 bg-slate-100 rounded-2xl flex items-center justify-center text-slate-400 font-black group-hover:bg-primary-light group-hover:text-primary transition-all">
                                            {s.name.charAt(0)}
                                        </div>
                                    )}
                                    <div className="absolute -top-2 -left-2 w-6 h-6 bg-slate-900 text-white text-[8px] font-black rounded-lg flex items-center justify-center shadow-lg">
                                        #{idx + 1}
                                    </div>
                                </div>
                                <div className="flex-1 min-w-0">
                                    <h4 className="text-xs font-black text-slate-800 truncate uppercase tracking-tight">{s.name}</h4>
                                    <div className="flex items-center gap-3 mt-1">
                                        <span className="text-[9px] font-bold text-emerald-500 uppercase tracking-tighter flex items-center gap-1">
                                            <FiUserPlus size={8} /> {s.enrollments} Enroll
                                        </span>
                                        <span className="text-[9px] font-bold text-amber-500 uppercase tracking-tighter flex items-center gap-1">
                                            <TbReceipt size={8} /> {activeCurrency}{(s.collections / 1000).toFixed(1)}K
                                        </span>
                                    </div>
                                </div>
                                <div className="text-right">
                                    <p className="text-sm font-black text-slate-900 tabular-nums">
                                        {((s.collections / (data.metrics.totalCollection || 1)) * 100).toFixed(1)}%
                                    </p>
                                    <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Efficiency</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </motion.div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Recent Activity */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-white rounded-[2rem] p-8 border border-slate-100 shadow-sm"
                >
                    <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight mb-8 flex items-center gap-3">
                        <div className="p-1.5 bg-slate-900 text-white rounded-lg">
                            <FiClock size={18} />
                        </div>
                        Live payment Pulse
                    </h3>
                    <div className="space-y-4">
                        {data?.activities?.map((a, idx) => (
                            <div key={idx} className="flex items-center gap-4 p-4 hover:bg-slate-50 rounded-[1.5rem] transition-all border border-transparent hover:border-slate-100 group">
                                <div className="w-10 h-10 bg-slate-100 rounded-xl flex items-center justify-center text-slate-400 group-hover:bg-primary-light group-hover:text-primary transition-colors">
                                    <FiCheckCircle />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <h4 className="text-xs font-black text-slate-800 truncate uppercase">{a.customerName}</h4>
                                    <p className="text-[9px] font-bold text-slate-400 uppercase mt-0.5">{a.schemeName}</p>
                                </div>
                                <div className="text-right">
                                    <p className="text-xs font-black text-slate-900 tabular-nums">{activeCurrency}{a.amount.toLocaleString()}</p>
                                    <p className="text-[8px] font-black text-slate-400 uppercase mt-0.5">{new Date(a.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                    <button
                        onClick={() => router.push('/schemes/history')}
                        className="w-full mt-6 py-4 bg-slate-900 text-white text-[10px] font-bold rounded-2xl shadow-xl hover:shadow-2xl hover:scale-[1.02] active:scale-95 transition-all uppercase tracking-widest"
                    >
                        Explore Complete History
                    </button>
                </motion.div>

                {/* Additional Stats / Quick Links */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <motion.div
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="bg-indigo-600 rounded-[2rem] p-8 text-white relative overflow-hidden group shadow-xl shadow-indigo-100"
                    >
                        <FiTrendingUp className="absolute -bottom-4 -right-4 w-32 h-32 opacity-10 group-hover:scale-125 transition-transform duration-700" />
                        <h4 className="text-xs font-black uppercase tracking-widest opacity-60 mb-2">Portfolio Value</h4>
                        <p className="text-3xl font-black mb-1">{activeCurrency}{(metrics.totalCollection / 100000).toFixed(1)}L</p>
                        <p className="text-xs font-bold opacity-60 uppercase mb-8">Managed Funds</p>
                        <button
                            onClick={() => router.push('/accounting/reports/mis-report')}
                            className="w-full py-3 bg-white/10 hover:bg-white/20 rounded-xl transition-all text-[10px] font-black uppercase tracking-widest text-white border border-white/20 flex items-center justify-center gap-2"
                        >
                            Financial Impact <FiArrowUpRight />
                        </button>
                    </motion.div>

                    <motion.div
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: 0.1 }}
                        className="bg-amber-500 rounded-[2rem] p-8 text-white relative overflow-hidden group shadow-xl shadow-amber-100"
                    >
                        <FiLayers className="absolute -bottom-4 -right-4 w-32 h-32 opacity-10 group-hover:scale-125 transition-transform duration-700" />
                        <h4 className="text-xs font-black uppercase tracking-widest opacity-60 mb-2">Gold Liability</h4>
                        <p className="text-3xl font-black mb-1">{metrics.totalWeight?.toFixed(2)}<span className="text-sm ml-1">g</span></p>
                        <p className="text-xs font-bold opacity-60 uppercase mb-8">Payable in Metal</p>
                        <button
                            onClick={() => router.push('/schemes/closing')}
                            className="w-full py-3 bg-white/10 hover:bg-white/20 rounded-xl transition-all text-[10px] font-black uppercase tracking-widest text-white border border-white/20 flex items-center justify-center gap-2"
                        >
                            Settlement Desk <FiArrowUpRight />
                        </button>
                    </motion.div>
                </div>
            </div>
        </div>
    );
}

// Support for missing icons in standard feather
const FiUserPlus = (props) => (
    <svg
        viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
        {...props}
    >
        <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
        <circle cx="8.5" cy="7" r="4"></circle>
        <line x1="20" y1="8" x2="20" y2="14"></line>
        <line x1="17" y1="11" x2="23" y2="11"></line>
    </svg>
);

const TbReceipt = (props) => (
    <svg
        viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
        {...props}
    >
        <path d="M5 21v-16a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v16l-3 -2l-2 2l-2 -2l-2 2l-2 -2l-3 2"></path>
        <path d="M9 7h6"></path>
        <path d="M9 11h6"></path>
        <path d="M9 15h4"></path>
    </svg>
);
