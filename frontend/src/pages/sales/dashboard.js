import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import api, { getServerUrl } from '@/lib/api';
import {
    FiTrendingUp, FiBox, FiUsers, FiDollarSign, FiCalendar, FiFilter, FiActivity, FiArrowUpRight, FiLayers,
    FiX, FiMapPin, FiBriefcase, FiChevronDown, FiChevronUp
} from 'react-icons/fi';
import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    BarChart, Bar, PieChart, Pie, Cell, Legend, ComposedChart, Line
} from 'recharts';
import { toast } from 'react-toastify';
import { useTheme } from '@/context/ThemeContext';
import SearchableSelect from '@/components/SearchableSelect';

const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4'];

export default function SalesDashboard() {
    const { theme } = useTheme();
    const router = useRouter();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [branches, setBranches] = useState([]);
    const [selectedBranch, setSelectedBranch] = useState('all');
    const [user, setUser] = useState(null);
    const [selectedSalesman, setSelectedSalesman] = useState(null);
    const [expandedItems, setExpandedItems] = useState({});

    // Dynamic colors based on theme
    const COLORS = [
        theme.primaryColor,
        theme.secondaryColor,
        '#10b981', // Emerald as fallback Complement
        '#f59e0b', // Amber
        '#ef4444', // Red
        '#8b5cf6', // Purple
        '#ec4899'  // Pink
    ];

    // Derive active currency based on selected branch
    const activeCurrency = selectedBranch === 'all'
        ? (theme.companyProfile?.currencySymbol || '₹')
        : (branches.find(b => b.id.toString() === selectedBranch)?.currencySymbol || theme.companyProfile?.currencySymbol || '₹');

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

            const [salesRes, branchRes] = await Promise.all([
                api.get('/dashboard/sales', { params }),
                api.get('/dashboard/branches-performance', { params: { startDate: dateRange.startDate, endDate: dateRange.endDate } })
            ]);

            setData({
                ...salesRes.data,
                branchPerformance: branchRes.data
            });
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

    const EmployeeCardModal = ({ salesman, onClose }) => {
        if (!salesman) return null;

        return (
            <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-md p-4 animate-in fade-in duration-300">
                <div className="bg-white rounded-[2rem] shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in slide-in-from-bottom-8 duration-500 border border-slate-100">
                    {/* Header/Banner */}
                    <div className="h-32 bg-gradient-to-br from-slate-900 to-indigo-950 relative">
                        <button
                            onClick={onClose}
                            className="absolute top-4 right-4 p-2 bg-white/10 hover:bg-white/20 rounded-full text-white transition-all backdrop-blur-md"
                        >
                            <FiX size={20} />
                        </button>
                    </div>

                    {/* Profile Header */}
                    <div className="px-8 pb-8 -mt-16 text-center relative">
                        <div className="inline-block relative">
                            <div className="w-32 h-32 rounded-3xl border-4 border-white bg-slate-100 overflow-hidden shadow-xl ring-4 ring-slate-100/50">
                                {salesman.profileImage ? (
                                    <img src={getServerUrl(salesman.profileImage)} alt={salesman.name} className="w-full h-full object-cover" />
                                ) : (
                                    <div className="w-full h-full flex items-center justify-center bg-slate-100 text-slate-400 text-3xl font-black uppercase">
                                        {salesman.name[0]}
                                    </div>
                                )}
                            </div>
                            <div className="absolute -bottom-2 -right-2 bg-indigo-500 text-white p-2 rounded-xl shadow-lg border-2 border-white">
                                <FiBriefcase size={16} />
                            </div>
                        </div>

                        <div className="mt-6">
                            <h2 className="text-2xl font-black text-slate-900 tracking-tight uppercase">{salesman.name}</h2>
                            <p className="text-indigo-500 font-black text-[10px] uppercase tracking-[0.2em] mt-1">@{salesman.username || 'staff'}</p>
                        </div>

                        {/* Stats Row */}
                        <div className="grid grid-cols-3 gap-4 mt-8 pb-8 border-b border-slate-50">
                            <div className="text-center">
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Revenue</p>
                                <p className="text-sm font-black text-slate-900">{activeCurrency}{(salesman.revenue / 1000).toFixed(1)}K</p>
                            </div>
                            <div className="text-center border-x border-slate-50">
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Weight</p>
                                <p className="text-sm font-black text-slate-900">{salesman.weight.toFixed(2)}g</p>
                            </div>
                            <div className="text-center">
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Closures</p>
                                <p className="text-sm font-black text-slate-900">{salesman.invoices}</p>
                            </div>
                        </div>

                        {/* Details Grid */}
                        <div className="mt-8 space-y-5 text-left">
                            <div className="flex items-center gap-4 group">
                                <div className="p-3 bg-slate-50 rounded-2xl text-slate-400 group-hover:bg-indigo-50 group-hover:text-indigo-500 transition-all">
                                    <FiMapPin size={18} />
                                </div>
                                <div>
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Base Branch</p>
                                    <p className="text-sm font-bold text-slate-700">{salesman.branch || 'Global Operations'}</p>
                                </div>
                            </div>

                            <div className="flex items-center gap-4 group">
                                <div className="p-3 bg-slate-50 rounded-2xl text-slate-400 group-hover:bg-indigo-50 group-hover:text-indigo-500 transition-all">
                                    <FiBriefcase size={18} />
                                </div>
                                <div>
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Position & Team</p>
                                    <p className="text-sm font-bold text-slate-700">{salesman.designation || 'Specialist'} • {salesman.department || 'Retail Sales'}</p>
                                </div>
                            </div>

                            <div className="flex items-center gap-4 group">
                                <div className="p-3 bg-slate-50 rounded-2xl text-slate-400 group-hover:bg-indigo-50 group-hover:text-indigo-500 transition-all">
                                    <FiCalendar size={18} />
                                </div>
                                <div>
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Employee Identifier</p>
                                    <p className="text-sm font-bold text-slate-700">{salesman.employeeCode || 'USR-' + salesman.id}</p>
                                </div>
                            </div>
                        </div>

                        {/* Footer Action */}
                        <div className="mt-10">
                            <div className="p-4 bg-slate-900 rounded-2xl text-center shadow-xl shadow-indigo-100 cursor-default hover:scale-[1.02] transition-all">
                                <p className="text-[10px] font-black text-white/50 uppercase tracking-widest">Performance Tier</p>
                                <p className="text-white font-black uppercase text-xs mt-1">Elite Sales Force Tier-I</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    return (
        <div className="min-h-screen bg-slate-50/50 p-3 md:p-6 space-y-4 md:space-y-6">
            <Head>
                <title>Sales Analytics | Jewellery ERP</title>
            </Head>

            {/* Header Section */}
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
                <div className="w-full flex justify-between items-center">
                    <div>
                        <h1 className="text-xl md:text-2xl font-black text-slate-800 tracking-tight flex items-center gap-3">
                            <div className="p-1.5 md:p-2 bg-slate-900 text-white rounded-xl shadow-lg ring-4 ring-slate-100">
                                <FiTrendingUp size={20} className="md:w-6 md:h-6" />
                            </div>
                            <span className="truncate">Sales Dashboard</span>
                        </h1>
                        <p className="text-slate-500 text-[10px] md:text-sm font-medium mt-1 uppercase tracking-wider">Amount & Weight Analytics</p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 md:gap-3 bg-white p-2 rounded-2xl shadow-sm border border-slate-100 w-full lg:w-auto">
                    <div className="flex items-center gap-1 md:gap-2 px-2 md:px-3 border-r border-slate-100 flex-1 md:flex-none">
                        <FiCalendar className="text-slate-400 text-xs md:text-base" />
                        <input
                            type="date"
                            className="text-[10px] md:text-xs font-bold text-slate-600 focus:outline-none bg-transparent"
                            value={dateRange.startDate}
                            onChange={(e) => setDateRange({ ...dateRange, startDate: e.target.value })}
                        />
                        <span className="text-slate-300">-</span>
                        <input
                            type="date"
                            className="text-[10px] md:text-xs font-bold text-slate-600 focus:outline-none bg-transparent"
                            value={dateRange.endDate}
                            onChange={(e) => setDateRange({ ...dateRange, endDate: e.target.value })}
                        />
                    </div>

                    {(user?.role === 'admin' || user?.branchType === 'HEAD_OFFICE') && (
                        <div className="flex items-center gap-2 px-3 flex-1 md:flex-none min-w-[140px]">
                            <FiFilter className="text-slate-400 text-xs md:text-base" />
                            <div className="w-full md:w-[180px]">
                                <SearchableSelect
                                    options={[
                                        { value: 'all', label: 'Global' },
                                        ...branches.map(b => ({ value: b.id.toString(), label: b.name }))
                                    ]}
                                    value={selectedBranch}
                                    onChange={(val) => setSelectedBranch(val)}
                                    placeholder="Filter by Branch"
                                    className="border-none shadow-none bg-transparent"
                                />
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Top KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-6">
                <div className="bg-slate-900 rounded-3xl p-4 md:p-6 relative overflow-hidden group shadow-2xl transition-all hover:-translate-y-1">
                    <div className="relative z-10">
                        <div className="flex justify-between items-start mb-4">
                            <div className="p-2 bg-white/10 rounded-lg backdrop-blur-md text-white/70">
                                <FiDollarSign size={20} />
                            </div>
                            <span className="text-[10px] font-black text-white/50 uppercase tracking-widest bg-white/5 px-2 py-1 rounded-full">Total Revenue</span>
                        </div>
                        <h3 className="text-2xl md:text-3xl font-black text-white tabular-nums">{activeCurrency}{metrics.totalRevenue?.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</h3>
                        <div className="mt-4 flex items-center gap-2 text-[10px] font-bold text-white/50">
                            <FiArrowUpRight className="text-emerald-400" />
                            <span className="truncate">Avg Invoice: {activeCurrency}{metrics.averageInvoice?.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>
                        </div>
                    </div>
                    <div className="absolute top-[-20px] right-[-20px] w-32 h-32 bg-primary/20 rounded-full blur-3xl group-hover:bg-primary/30 transition-all"></div>
                </div>

                <div className="bg-white rounded-3xl p-4 md:p-6 border border-slate-100 shadow-sm transition-all hover:shadow-xl hover:-translate-y-1 group">
                    <div className="flex justify-between items-start mb-4">
                        <div className="p-2 bg-amber-50 rounded-lg text-amber-500 group-hover:bg-amber-500 group-hover:text-white transition-all">
                            <FiBox size={20} />
                        </div>
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Gross Weight</span>
                    </div>
                    <h3 className="text-2xl md:text-3xl font-black text-slate-900 tabular-nums">{metrics.grossWeight?.toFixed(3)}<span className="text-xs ml-1 text-slate-400">g</span></h3>
                    <div className="mt-4 flex items-center gap-2 text-[10px] font-bold text-slate-400 uppercase">
                        <FiLayers /> {metrics.invoiceCount} Total Invoices
                    </div>
                </div>

                <div className="bg-white rounded-3xl p-4 md:p-6 border border-slate-100 shadow-sm transition-all hover:shadow-xl hover:-translate-y-1 group">
                    <div className="flex justify-between items-start mb-4">
                        <div className="p-2 bg-emerald-50 rounded-lg text-emerald-500 group-hover:bg-emerald-500 group-hover:text-white transition-all">
                            <FiActivity size={20} />
                        </div>
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Net Weight</span>
                    </div>
                    <h3 className="text-2xl md:text-3xl font-black text-slate-900 tabular-nums">{metrics.netWeight?.toFixed(3)}<span className="text-xs ml-1 text-slate-400">g</span></h3>
                    <p className="mt-4 text-[10px] font-bold text-slate-400 uppercase">Pure Inventory Handled</p>
                </div>

                <div className="bg-white rounded-3xl p-4 md:p-6 border border-slate-100 shadow-sm transition-all hover:shadow-xl hover:-translate-y-1 group">
                    <div className="flex justify-between items-start mb-4">
                        <div className="p-2 bg-rose-50 rounded-lg text-rose-500 group-hover:bg-rose-500 group-hover:text-white transition-all">
                            <FiLayers size={20} />
                        </div>
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Stone Weight</span>
                    </div>
                    <h3 className="text-2xl md:text-3xl font-black text-slate-900 tabular-nums">{metrics.stoneWeight?.toFixed(3)}<span className="text-xs ml-1 text-slate-400">g</span></h3>
                    <p className="mt-4 text-[10px] font-bold text-slate-400 uppercase">Total Gemstone Weight</p>
                </div>

                <div className="bg-white rounded-3xl p-4 md:p-6 border border-slate-100 shadow-sm transition-all hover:shadow-xl hover:-translate-y-1 group">
                    <div className="flex justify-between items-start mb-4">
                        <div className="p-2 bg-indigo-50 rounded-lg text-indigo-500 group-hover:bg-indigo-500 group-hover:text-white transition-all">
                            <FiTrendingUp size={20} />
                        </div>
                        <span className="text-[10px] font-black text-indigo-500 uppercase tracking-[0.1em] font-black">Avg Making %</span>
                    </div>
                    <h3 className="text-2xl md:text-3xl font-black text-slate-900 tabular-nums">{metrics.avgMakingChargePercent}<span className="text-xs ml-1 text-slate-400">%</span></h3>
                    <p className="mt-4 text-[10px] font-bold text-slate-400 uppercase">Collection Efficiency</p>
                </div>

                {/* Advance Metrics */}
                <div className="bg-white rounded-3xl p-4 md:p-6 border border-slate-100 shadow-sm transition-all hover:shadow-xl hover:-translate-y-1 group">
                    <div className="flex justify-between items-start mb-4">
                        <div className="p-2 bg-cyan-50 rounded-lg text-cyan-500 group-hover:bg-cyan-500 group-hover:text-white transition-all">
                            <FiDollarSign size={20} />
                        </div>
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Advance Amount</span>
                    </div>
                    <h3 className="text-2xl md:text-3xl font-black text-slate-900 tabular-nums">{activeCurrency}{metrics.advanceAmount?.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</h3>
                    <p className="mt-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Customer Bookings</p>
                </div>

                <div className="bg-white rounded-3xl p-4 md:p-6 border border-slate-100 shadow-sm transition-all hover:shadow-xl hover:-translate-y-1 group">
                    <div className="flex justify-between items-start mb-4">
                        <div className="p-2 bg-blue-50 rounded-lg text-blue-500 group-hover:bg-blue-500 group-hover:text-white transition-all">
                            <FiBox size={20} />
                        </div>
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Booking Weight</span>
                    </div>
                    <h3 className="text-2xl md:text-3xl font-black text-slate-900 tabular-nums">{metrics.bookingWeight?.toFixed(3)}<span className="text-xs ml-1 text-slate-400">g</span></h3>
                    <p className="mt-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Total Booked Metal</p>
                </div>

                <div className="bg-white rounded-3xl p-4 md:p-6 border border-slate-100 shadow-sm transition-all hover:shadow-xl hover:-translate-y-1 group">
                    <div className="flex justify-between items-start mb-4">
                        <div className="p-2 bg-violet-50 rounded-lg text-violet-500 group-hover:bg-violet-500 group-hover:text-white transition-all">
                            <FiActivity size={20} />
                        </div>
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Actual Weight</span>
                    </div>
                    <h3 className="text-2xl md:text-3xl font-black text-slate-900 tabular-nums">{metrics.actualWeight?.toFixed(3)}<span className="text-xs ml-1 text-slate-400">g</span></h3>
                    <p className="mt-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Metal to be Delivered</p>
                </div>
            </div>


            {/* Row 3: Leaderboards */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6 mb-4 md:mb-6">
                {/* Branch Performance Rankings */}
                <div className="bg-white rounded-[2rem] p-6 md:p-8 border border-slate-100 shadow-sm flex flex-col">
                    <h3 className="text-lg font-black text-slate-800 tracking-tight uppercase mb-6 flex items-center gap-2">
                        <div className="p-1.5 bg-primary text-white rounded-lg shadow-sm">
                            <FiMapPin size={18} />
                        </div>
                        Branch Rankings
                    </h3>
                    <div className="space-y-6 overflow-y-auto max-h-[400px] pr-2 custom-scrollbar flex-1">
                        {!data?.branchPerformance || data.branchPerformance.length === 0 ? (
                            <div className="flex flex-col items-center justify-center h-full text-slate-400 space-y-2 opacity-50">
                                <FiMapPin size={32} />
                                <p className="text-[10px] font-black uppercase tracking-widest">No Branch Data</p>
                            </div>
                        ) : (
                            data.branchPerformance.map((b, idx) => (
                                <div key={idx} className="group relative">
                                    <div className="flex items-center gap-4">
                                        <div className="relative">
                                            <div className="w-12 h-12 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-center group-hover:border-emerald-500 transition-all shadow-sm">
                                                <FiMapPin className="text-slate-300 group-hover:text-emerald-500 transition-colors" size={24} />
                                            </div>
                                            <div className="absolute -top-2 -left-2 w-6 h-6 rounded-lg bg-emerald-600 text-white flex items-center justify-center text-[10px] font-black shadow-lg">
                                                {idx + 1}
                                            </div>
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-sm font-black text-slate-800 truncate uppercase tracking-tight">{b.name}</p>
                                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1">
                                                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wide flex items-center gap-1">
                                                    <FiLayers className="text-[8px]" /> {b.invoices} Sales
                                                </p>
                                                <p className="text-[10px] text-emerald-500 font-bold uppercase tracking-wide flex items-center gap-1">
                                                    <FiActivity className="text-[8px]" /> NW: {b.weight.toFixed(2)}g
                                                </p>
                                                {b.advanceAmount > 0 && (
                                                    <p className="text-[10px] text-indigo-500 font-bold uppercase tracking-wide flex items-center gap-1">
                                                        <FiDollarSign className="text-[8px]" /> Adv: {activeCurrency}{(b.advanceAmount / 1000).toFixed(1)}K
                                                    </p>
                                                )}
                                                {b.bookingWeight > 0 && (
                                                    <p className="text-[10px] text-blue-500 font-bold uppercase tracking-wide flex items-center gap-1">
                                                        <FiBox className="text-[8px]" /> BW: {b.bookingWeight.toFixed(2)}g
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-sm font-black text-slate-900 tabular-nums">{activeCurrency}{(b.revenue / 1000).toFixed(1)}K</p>
                                            <p className="text-[10px] font-black text-slate-400 uppercase tabular-nums">Revenue</p>
                                        </div>
                                    </div>

                                    <div className="ml-16 mt-3 w-auto h-1 bg-slate-100 rounded-full overflow-hidden">
                                        <div
                                            className="h-full bg-primary rounded-full transition-all duration-1000"
                                            style={{ width: `${(b.revenue / (data.branchPerformance[0]?.revenue || 1)) * 100}%` }}
                                        ></div>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>

                {/* Salesman Leaderboard (Elite Force) */}
                <div className="bg-white rounded-[2rem] p-6 md:p-8 border border-slate-100 shadow-sm flex flex-col">
                    <h3 className="text-lg font-black text-slate-800 tracking-tight uppercase mb-6 flex items-center gap-2">
                        <div className="p-1.5 bg-primary text-white rounded-lg shadow-sm">
                            <FiUsers size={18} />
                        </div>
                        Elite Force
                    </h3>
                    <div className="space-y-6 overflow-y-auto max-h-[400px] pr-2 custom-scrollbar flex-1">
                        {data?.salesmen?.map((s, idx) => (
                            <div key={idx} className="group relative cursor-pointer" onClick={() => setSelectedSalesman(s)}>
                                <div className="flex items-center gap-4">
                                    <div className="relative">
                                        <div className="w-12 h-12 rounded-2xl bg-slate-50 border border-slate-100 overflow-hidden flex items-center justify-center group-hover:border-primary transition-all shadow-sm">
                                            {s.profileImage ? (
                                                <img src={getServerUrl(s.profileImage)} alt={s.name} className="w-full h-full object-cover" />
                                            ) : (
                                                <span className="text-slate-400 font-black text-sm">{s.name[0]}</span>
                                            )}
                                        </div>
                                        <div className="absolute -top-2 -left-2 w-6 h-6 rounded-lg bg-primary text-white flex items-center justify-center text-[10px] font-black shadow-lg">
                                            {idx + 1}
                                        </div>
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-black text-slate-800 truncate uppercase tracking-tight">{s.name}</p>
                                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1">
                                            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wide flex items-center gap-1">
                                                <FiLayers className="text-[8px]" /> {s.invoices} Closures
                                            </p>
                                            <p className="text-[10px] text-amber-500 font-bold uppercase tracking-wide flex items-center gap-1">
                                                <FiBox className="text-[8px]" /> GW: {s.grossWeight.toFixed(2)}g
                                            </p>
                                            <p className="text-[10px] text-emerald-500 font-bold uppercase tracking-wide flex items-center gap-1">
                                                <FiActivity className="text-[8px]" /> NW: {s.weight.toFixed(2)}g
                                            </p>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-sm font-black text-slate-900 tabular-nums">{activeCurrency}{(s.revenue / 1000).toFixed(1)}K</p>
                                        <p className="text-[9px] font-black text-slate-400 uppercase tabular-nums">Taxable: {activeCurrency}{(s.taxableAmount / 1000).toFixed(1)}K</p>
                                    </div>
                                </div>

                                {/* Category Breakdown Mini-tags */}
                                {s.categories && s.categories.length > 0 && (
                                    <div className="flex gap-2 mt-3 ml-16">
                                        {s.categories.map((cat, cIdx) => (
                                            <div key={cIdx} className="bg-slate-50 border border-slate-100 px-2 py-0.5 rounded-md flex items-center gap-1.5 shadow-sm group-hover:bg-white group-hover:border-slate-200 transition-all">
                                                <span className="text-[8px] font-black text-slate-500 uppercase tracking-tighter">{cat.name}</span>
                                                <span className="text-[8px] font-bold text-primary tabular-nums">{cat.weight.toFixed(1)}g</span>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                <div className="ml-16 mt-3 w-auto h-1 bg-slate-100 rounded-full overflow-hidden">
                                    <div
                                        className="h-full bg-primary rounded-full transition-all duration-1000"
                                        style={{ width: `${(s.revenue / (data.salesmen[0]?.revenue || 1)) * 100}%` }}
                                    ></div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Market Distribution Row */}
            {data?.countryWise && data.countryWise.length > 0 && (
                <div className="bg-slate-900 rounded-[1.5rem] md:rounded-[2.5rem] p-6 md:p-10 border border-slate-800 shadow-2xl relative overflow-hidden group mb-6">
                    <div className="relative z-10">
                        <div className="flex justify-between items-center mb-10">
                            <div>
                                <h3 className="text-2xl font-black text-white tracking-tight uppercase flex items-center gap-3">
                                    <div className="p-2 bg-white/10 rounded-xl backdrop-blur-md text-primary">
                                        <FiMapPin size={24} />
                                    </div>
                                    Market Distribution
                                </h3>
                                <p className="text-white/40 text-[10px] font-black uppercase tracking-[0.2em] mt-2 ml-12">Global Sales & Category Performance</p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                            {data.countryWise.map((c, idx) => (
                                <div key={idx} className="bg-white/5 backdrop-blur-sm rounded-3xl p-6 border border-white/10 hover:bg-white/10 transition-all">
                                    <div className="flex justify-between items-start mb-6">
                                        <div>
                                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-1">Origin</p>
                                            <h4 className="text-xl font-black text-white uppercase">{c.name}</h4>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-sm font-black text-white">{c.currencySymbol || '₹'}{(c.amount / 1000).toFixed(1)}K</p>
                                            <p className="text-[9px] font-black text-white/30 uppercase">Revenue</p>
                                        </div>
                                    </div>

                                    <div className="space-y-4">
                                        <div className="flex items-center gap-2 mb-2">
                                            <span className="text-[9px] font-black text-white/20 uppercase tracking-widest">Top Categories</span>
                                            <div className="h-px flex-1 bg-white/5"></div>
                                        </div>
                                        {c.categories.slice(0, 3).map((cat, cIdx) => (
                                            <div key={cIdx} className="group/cat">
                                                <div className="flex justify-between items-center text-[11px] mb-1.5">
                                                    <span className="font-bold text-white/70 group-hover/cat:text-white transition-colors uppercase">{cat.name}</span>
                                                    <span className="font-black text-white tabular-nums">{cat.weight.toFixed(2)}g</span>
                                                </div>
                                                <div className="h-1 bg-white/5 rounded-full overflow-hidden">
                                                    <div
                                                        className="h-full bg-primary rounded-full transition-all duration-1000"
                                                        style={{ width: `${(cat.amount / c.amount) * 100}%` }}
                                                    ></div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    <div className="mt-8 pt-6 border-t border-white/5 flex justify-between items-center">
                                        <div className="flex flex-col">
                                            <span className="text-[8px] font-black text-white/30 uppercase tracking-widest">Net Weight</span>
                                            <span className="text-sm font-black text-white">{c.weight.toFixed(2)}g</span>
                                        </div>
                                        <div className="h-8 w-px bg-white/5"></div>
                                        <div className="flex flex-col items-end">
                                            <span className="text-[8px] font-black text-white/30 uppercase tracking-widest">Market Share</span>
                                            <span className="text-sm font-black text-primary">
                                                {((c.amount / data.metrics.totalRevenue) * 100).toFixed(1)}%
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                    {/* Background decorations */}
                    <div className="absolute top-[-50px] right-[-50px] w-96 h-96 bg-primary/10 rounded-full blur-[120px]"></div>
                    <div className="absolute bottom-[-100px] left-[-100px] w-96 h-96 bg-primary/10 rounded-full blur-[120px]"></div>
                </div>
            )}

            {/* Stone Type Distribution Row */}
            {data?.stoneDistribution && data.stoneDistribution.length > 0 && (
                <div className="bg-white rounded-[2.5rem] p-10 border border-slate-100 shadow-sm relative overflow-hidden group mb-6 transition-all hover:shadow-xl">
                    <div className="relative z-10">
                        <h3 className="text-xl font-black text-slate-800 tracking-tight uppercase flex items-center gap-3 mb-8">
                            <div className="p-1.5 bg-rose-500 text-white rounded-lg shadow-sm">
                                <FiActivity size={18} />
                            </div>
                            Stone Type Performance
                        </h3>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                            {data.stoneDistribution.map((stone, idx) => (
                                <div key={idx} className="bg-slate-50/50 rounded-3xl p-6 border border-slate-100 hover:bg-white hover:border-primary/20 transition-all group/stone">
                                    <div className="flex justify-between items-start mb-4">
                                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{stone.name}</p>
                                        <div className="p-1.5 bg-emerald-50 text-emerald-500 rounded-lg opacity-0 group-hover/stone:opacity-100 transition-all">
                                            <FiTrendingUp size={14} />
                                        </div>
                                    </div>
                                    <h4 className="text-xl font-black text-slate-900 tabular-nums">{activeCurrency}{stone.amount.toLocaleString('en-IN')}</h4>
                                    <div className="mt-4 flex justify-between items-center pt-4 border-t border-slate-100">
                                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Volume</span>
                                        <span className="text-sm font-black text-slate-700 tabular-nums">{stone.weight.toFixed(3)}g</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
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
                                    <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 25px rgba(0,0,0,0.1)', fontSize: '10px', fontWeight: 800 }} />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                        <div className="space-y-4">
                            {data?.categories?.slice(0, 5).map((cat, idx) => (
                                <div className="flex justify-between items-center text-[11px]">
                                    <div className="flex items-center gap-2">
                                        <div className="w-2.5 h-2.5 rounded-full shadow-sm" style={{ backgroundColor: COLORS[idx % COLORS.length] }}></div>
                                        <div className="flex flex-col">
                                            <span className="font-extrabold text-slate-500 uppercase tracking-tight">{cat.name}</span>
                                            <span className="text-[9px] font-bold text-slate-400 uppercase">{cat.billCount} Bills</span>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <span className="font-black text-slate-800 tabular-nums block">{cat.weight.toFixed(2)}g</span>
                                        <span className="text-[10px] font-bold text-primary tabular-nums">{activeCurrency}{(cat.amount / 1000).toFixed(1)}K</span>
                                    </div>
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
                            <div key={idx} className="flex flex-col gap-0 p-1 rounded-3xl hover:bg-slate-50/50 transition-all border border-transparent hover:border-slate-100 overflow-hidden">
                                <div
                                    onClick={() => setExpandedItems(prev => ({ ...prev, [idx]: !prev[idx] }))}
                                    className="flex items-center gap-4 p-3 rounded-2xl cursor-pointer hover:bg-white hover:shadow-xl transition-all group"
                                >
                                    <div className="w-14 h-14 rounded-2xl bg-white border border-slate-100 overflow-hidden flex items-center justify-center p-1 shadow-sm group-hover:border-primary/20 transition-all">
                                        {item.imageUrl ? (
                                            <img src={getServerUrl(item.imageUrl)} alt={item.name} className="w-full h-full object-contain" />
                                        ) : (
                                            <div className="flex flex-col items-center">
                                                <span className="text-[10px] font-black text-slate-300">#{idx + 1}</span>
                                                <FiBox className="text-slate-200 text-lg" />
                                            </div>
                                        )}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-xs font-black text-slate-800 uppercase tracking-tight truncate">{item.name}</p>
                                        <p className="text-[9px] font-extrabold text-slate-400 uppercase mt-0.5 flex items-center gap-1">
                                            <span className="w-1.5 h-1.5 rounded-full bg-slate-200"></span>
                                            {item.category}
                                        </p>
                                    </div>
                                    <div className="flex flex-col items-end gap-1">
                                        <div className="text-right">
                                            <p className="text-xs font-black text-slate-900 tabular-nums">{activeCurrency}{item.revenue.toLocaleString('en-IN')}</p>
                                            <p className="text-[10px] font-black text-emerald-500 uppercase mt-0.5 tracking-wider">{item.sold} Sold</p>
                                        </div>
                                        {expandedItems[idx] ? <FiChevronUp className="text-slate-400" /> : <FiChevronDown className="text-slate-400" />}
                                    </div>
                                </div>

                                {expandedItems[idx] && item.models && item.models.length > 0 && (
                                    <div className="px-4 pb-4 pt-2 bg-slate-50/30 rounded-b-3xl space-y-3 animate-in fade-in slide-in-from-top-2 duration-300">
                                        <div className="flex items-center gap-2 mb-2">
                                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Available Models</span>
                                            <div className="h-px flex-1 bg-slate-100"></div>
                                        </div>
                                        <div className="grid grid-cols-1 gap-2">
                                            {item.models.map((model, mIdx) => (
                                                <div
                                                    key={mIdx}
                                                    className="flex items-center gap-3 p-2 bg-white rounded-xl border border-slate-100 shadow-sm hover:shadow-md transition-all cursor-pointer group/model"
                                                    onClick={() => router.push(`/master/models?id=${model.id}`)}
                                                >
                                                    <div className="w-10 h-10 rounded-lg bg-slate-50 border border-slate-100 overflow-hidden flex items-center justify-center group-hover/model:border-primary transition-colors" style={{ '--tw-border-opacity': '0.3' }}>
                                                        {model.imageUrl ? (
                                                            <img src={getServerUrl(model.imageUrl)} alt={model.name} className="w-full h-full object-cover" />
                                                        ) : (
                                                            <FiLayers className="text-slate-300 text-sm" />
                                                        )}
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <p className="text-[11px] font-bold text-slate-700 truncate group-hover:text-primary transition-colors">{model.name}</p>
                                                        <p className="text-[9px] font-medium text-slate-400 uppercase">{model.designCode || 'No Code'}</p>
                                                    </div>
                                                    <FiArrowUpRight className="text-slate-300 opacity-0 group-hover/model:opacity-100 transition-all text-xs" />
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Performance Trajectory */}
            <div className="bg-white rounded-3xl p-8 border border-slate-100 shadow-sm">
                <div className="flex justify-between items-center mb-8">
                    <div>
                        <h3 className="text-lg font-black text-slate-800 tracking-tight uppercase">Performance Trajectory</h3>
                        <p className="text-[10px] text-slate-400 font-bold uppercase mt-1 tracking-widest">Revenue vs. Weight Trend</p>
                    </div>
                    <div className="flex gap-4">
                        <div className="flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full bg-primary"></div>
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
                            <Area yAxisId="left" type="monotone" dataKey="amount" fill="url(#colorAmount)" stroke={theme.primaryColor} strokeWidth={3} />
                            <Bar yAxisId="right" dataKey="weight" fill="#10b981" radius={[4, 4, 0, 0]} barSize={20} opacity={0.6} />
                        </ComposedChart>
                    </ResponsiveContainer>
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

            {selectedSalesman && (
                <EmployeeCardModal
                    salesman={selectedSalesman}
                    onClose={() => setSelectedSalesman(null)}
                />
            )}
        </div>
    );
}
