import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import api from '@/lib/api';
import {
    FiTrendingUp, FiBox, FiUsers, FiDollarSign, FiCalendar, FiFilter, FiActivity, FiArrowUpRight, FiLayers
} from 'react-icons/fi';
import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    BarChart, Bar, PieChart, Pie, Cell, Legend, ComposedChart, Line
} from 'recharts';
import { toast } from 'react-toastify';
import { useTheme } from '@/context/ThemeContext';

const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4'];

export default function SalesDashboard() {
    const { theme } = useTheme();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [branches, setBranches] = useState([]);
    const [selectedBranch, setSelectedBranch] = useState('all');
    const [user, setUser] = useState(null);

    // Filters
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
            const res = await api.get('/dashboard/sales', { params });
            setData(res.data);
        } catch (error) {
            console.error(error);
            toast.error("Failed to load dashboard data");
        } finally {
            setLoading(false);
        }
    };

    if (loading && !data) {
        return (
            <div className="flex items-center justify-center h-screen bg-slate-50">
                <div className="flex flex-col items-center gap-4">
                    <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
                    <p className="text-slate-500 font-bold animate-pulse uppercase tracking-widest text-xs">Analyzing Market Data...</p>
                </div>
            </div>
        );
    }

    const metrics = data?.metrics || {};

    return (
        <div className="min-h-screen bg-slate-50/50 p-6 space-y-6">
            <Head>
                <title>Sales Analytics | Jewellery ERP</title>
            </Head>

            {/* Header Section */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h1 className="text-2xl font-black text-slate-800 tracking-tight flex items-center gap-3">
                        <div className="p-2 bg-slate-900 text-white rounded-xl shadow-lg ring-4 ring-slate-100">
                            <FiTrendingUp size={24} />
                        </div>
                        Sales Dashboard
                    </h1>
                    <p className="text-slate-500 text-sm font-medium mt-1">Professional analytics for Amount & Weight</p>
                </div>

                <div className="flex flex-wrap items-center gap-3 bg-white p-2 rounded-2xl shadow-sm border border-slate-100">
                    <div className="flex items-center gap-2 px-3 border-r border-slate-100">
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
                        <div className="flex items-center gap-2 px-3">
                            <FiFilter className="text-slate-400" />
                            <select
                                className="text-xs font-bold text-slate-600 focus:outline-none bg-transparent"
                                value={selectedBranch}
                                onChange={(e) => setSelectedBranch(e.target.value)}
                            >
                                <option value="all">Global (All Branches)</option>
                                {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                            </select>
                        </div>
                    )}
                </div>
            </div>

            {/* Top KPI Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className="bg-slate-900 rounded-3xl p-6 relative overflow-hidden group shadow-2xl transition-all hover:-translate-y-1">
                    <div className="relative z-10">
                        <div className="flex justify-between items-start mb-4">
                            <div className="p-2 bg-white/10 rounded-lg backdrop-blur-md text-indigo-300">
                                <FiDollarSign size={20} />
                            </div>
                            <span className="text-[10px] font-black text-indigo-400 uppercase tracking-widest bg-white/5 px-2 py-1 rounded-full">Total Revenue</span>
                        </div>
                        <h3 className="text-3xl font-black text-white tabular-nums">₹{metrics.totalRevenue?.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</h3>
                        <div className="mt-4 flex items-center gap-2 text-[10px] font-bold text-white/50">
                            <FiArrowUpRight className="text-emerald-400" />
                            <span>Avg. Invoice: ₹{metrics.averageInvoice?.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>
                        </div>
                    </div>
                    <div className="absolute top-[-20px] right-[-20px] w-32 h-32 bg-indigo-500/20 rounded-full blur-3xl group-hover:bg-indigo-500/30 transition-all"></div>
                </div>

                <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm transition-all hover:shadow-xl hover:-translate-y-1 group">
                    <div className="flex justify-between items-start mb-4">
                        <div className="p-2 bg-amber-50 rounded-lg text-amber-500 group-hover:bg-amber-500 group-hover:text-white transition-all">
                            <FiBox size={20} />
                        </div>
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Gross Weight</span>
                    </div>
                    <h3 className="text-3xl font-black text-slate-900 tabular-nums">{metrics.grossWeight?.toFixed(3)}<span className="text-xs ml-1 text-slate-400">g</span></h3>
                    <div className="mt-4 flex items-center gap-2 text-[10px] font-bold text-slate-400 uppercase">
                        <FiLayers /> {metrics.invoiceCount} Total Invoices
                    </div>
                </div>

                <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm transition-all hover:shadow-xl hover:-translate-y-1 group">
                    <div className="flex justify-between items-start mb-4">
                        <div className="p-2 bg-emerald-50 rounded-lg text-emerald-500 group-hover:bg-emerald-500 group-hover:text-white transition-all">
                            <FiActivity size={20} />
                        </div>
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Net Weight</span>
                    </div>
                    <h3 className="text-3xl font-black text-slate-900 tabular-nums">{metrics.netWeight?.toFixed(3)}<span className="text-xs ml-1 text-slate-400">g</span></h3>
                    <p className="mt-4 text-[10px] font-bold text-slate-400 uppercase">Pure Inventory Handled</p>
                </div>

                <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm transition-all hover:shadow-xl hover:-translate-y-1 group">
                    <div className="flex justify-between items-start mb-4">
                        <div className="p-2 bg-rose-50 rounded-lg text-rose-500 group-hover:bg-rose-500 group-hover:text-white transition-all">
                            <FiLayers size={20} />
                        </div>
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Stone Weight</span>
                    </div>
                    <h3 className="text-3xl font-black text-slate-900 tabular-nums">{metrics.stoneWeight?.toFixed(3)}<span className="text-xs ml-1 text-slate-400">g</span></h3>
                    <p className="mt-4 text-[10px] font-bold text-slate-400 uppercase">Total Gemstone Weight</p>
                </div>
            </div>

            {/* Charts Row */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Main Revenue Trend Chart */}
                <div className="lg:col-span-2 bg-white rounded-3xl p-8 border border-slate-100 shadow-sm">
                    <div className="flex justify-between items-center mb-8">
                        <div>
                            <h3 className="text-lg font-black text-slate-800 tracking-tight uppercase">Performance Trajectory</h3>
                            <p className="text-[10px] text-slate-400 font-bold uppercase mt-1 tracking-widest">Revenue vs. Weight Trend</p>
                        </div>
                        <div className="flex gap-4">
                            <div className="flex items-center gap-2">
                                <div className="w-2 h-2 rounded-full bg-indigo-500"></div>
                                <span className="text-[9px] font-black text-slate-500 uppercase">Revenue</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <div className="w-2 h-2 rounded-full bg-emerald-400"></div>
                                <span className="text-[9px] font-black text-slate-500 uppercase">Weight</span>
                            </div>
                        </div>
                    </div>
                    <div className="h-[350px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <ComposedChart data={data?.trends}>
                                <defs>
                                    <linearGradient id="colorAmount" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#6366f1" stopOpacity={0.1} />
                                        <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                <XAxis
                                    dataKey="date"
                                    axisLine={false}
                                    tickLine={false}
                                    tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 700 }}
                                    dy={10}
                                    tickFormatter={(str) => {
                                        const date = new Date(str);
                                        return date.toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
                                    }}
                                />
                                <YAxis yAxisId="left" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 700 }} dx={-5} />
                                <YAxis yAxisId="right" orientation="right" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 700 }} dx={5} />
                                <Tooltip
                                    contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 25px rgba(0,0,0,0.05)', fontSize: '11px', fontWeight: 700 }}
                                    cursor={{ stroke: '#e2e8f0', strokeWidth: 2 }}
                                />
                                <Area yAxisId="left" type="monotone" dataKey="amount" fill="url(#colorAmount)" stroke="#6366f1" strokeWidth={3} />
                                <Bar yAxisId="right" dataKey="weight" fill="#10b981" radius={[4, 4, 0, 0]} barSize={20} opacity={0.6} />
                            </ComposedChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Salesman Leaderboard */}
                <div className="bg-white rounded-3xl p-8 border border-slate-100 shadow-sm">
                    <h3 className="text-lg font-black text-slate-800 tracking-tight uppercase mb-6">Elite Force</h3>
                    <div className="space-y-6 overflow-y-auto max-h-[350px] pr-2 custom-scrollbar">
                        {data?.salesmen?.map((s, idx) => (
                            <div key={idx} className="flex items-center gap-4 group">
                                <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center text-slate-400 font-black text-xs group-hover:bg-slate-900 group-hover:text-white transition-all">
                                    {idx + 1}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="text-xs font-black text-slate-800 truncate uppercase tracking-tight">{s.name}</p>
                                    <p className="text-[9px] text-slate-400 font-bold uppercase mt-0.5">{s.invoices} Closures • {s.weight.toFixed(2)}g</p>
                                </div>
                                <div className="text-right">
                                    <p className="text-xs font-black text-slate-900 tabular-nums">₹{(s.revenue / 1000).toFixed(1)}K</p>
                                    <div className="w-16 h-1 bg-slate-100 rounded-full mt-2 overflow-hidden">
                                        <div
                                            className="h-full bg-indigo-500 rounded-full"
                                            style={{ width: `${(s.revenue / data.salesmen[0].revenue) * 100}%` }}
                                        ></div>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Bottom Row */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Category Breakdown */}
                <div className="bg-white rounded-3xl p-8 border border-slate-100 shadow-sm">
                    <h3 className="text-lg font-black text-slate-800 tracking-tight uppercase mb-8">Category Intelligence</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
                        <div className="h-[250px]">
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie
                                        data={data?.categories}
                                        innerRadius={60}
                                        outerRadius={90}
                                        paddingAngle={8}
                                        dataKey="weight"
                                    >
                                        {data?.categories?.map((entry, index) => (
                                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} cornerRadius={8} />
                                        ))}
                                    </Pie>
                                    <Tooltip />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                        <div className="space-y-4">
                            {data?.categories?.slice(0, 5).map((cat, idx) => (
                                <div key={idx} className="flex justify-between items-center text-[11px]">
                                    <div className="flex items-center gap-2">
                                        <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: COLORS[idx % COLORS.length] }}></div>
                                        <span className="font-bold text-slate-500 uppercase">{cat.name}</span>
                                    </div>
                                    <span className="font-black text-slate-800">{cat.weight.toFixed(2)}g</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Top Selling Models */}
                <div className="bg-white rounded-3xl p-8 border border-slate-100 shadow-sm">
                    <h3 className="text-lg font-black text-slate-800 tracking-tight uppercase mb-8">Best Selling Inventory</h3>
                    <div className="space-y-4">
                        {data?.topItems?.slice(0, 5).map((item, idx) => (
                            <div key={idx} className="flex items-center gap-4 p-3 rounded-2xl bg-slate-50/50 hover:bg-white hover:shadow-md transition-all border border-transparent hover:border-slate-100 group">
                                <div className="w-12 h-12 rounded-xl bg-white border border-slate-100 flex flex-col items-center justify-center">
                                    <span className="text-[10px] font-black text-slate-400">#{idx + 1}</span>
                                </div>
                                <div className="flex-1">
                                    <p className="text-xs font-black text-slate-800 uppercase tracking-tight">{item.name}</p>
                                    <p className="text-[9px] font-bold text-slate-400 uppercase mt-0.5">{item.category}</p>
                                </div>
                                <div className="text-right">
                                    <p className="text-xs font-black text-slate-900">₹{item.revenue.toLocaleString()}</p>
                                    <p className="text-[9px] font-black text-emerald-500 uppercase mt-0.5">{item.sold} Sold</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            <style jsx>{`
                .custom-scrollbar::-webkit-scrollbar {
                    width: 4px;
                }
                .custom-scrollbar::-webkit-scrollbar-track {
                    background: transparent;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb {
                    background: #e2e8f0;
                    border-radius: 10px;
                }
            `}</style>
        </div>
    );
}
