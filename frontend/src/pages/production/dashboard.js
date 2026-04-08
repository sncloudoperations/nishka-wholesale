import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { useTheme } from '@/context/ThemeContext';
import {
    FaIndustry, FaHammer, FaGem, FaUserTie, FaClock,
    FaCheckCircle, FaExclamationTriangle, FaChartLine,
    FaArrowRight, FaSync
} from 'react-icons/fa';

export default function ProductionDashboard() {
    const { theme } = useTheme();
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [user, setUser] = useState(null);
    const [branches, setBranches] = useState([]);
    const [filters, setFilters] = useState({
        startDate: new Date(new Date().setDate(new Date().getDate() - 30)).toISOString().split('T')[0],
        endDate: new Date().toISOString().split('T')[0],
        branchId: ''
    });

    const fetchDashboardData = async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (filters.startDate) params.append('startDate', filters.startDate);
            if (filters.endDate) params.append('endDate', filters.endDate);
            if (filters.branchId) params.append('branchId', filters.branchId);

            const res = await api.get(`/production/dashboard-stats?${params.toString()}`);
            setStats(res.data);
        } catch (error) {
            console.error('Dashboard Load Error:', error);
            toast.error('Failed to load production dashboard');
        } finally {
            setLoading(false);
        }
    };

    const fetchBranches = async () => {
        try {
            const res = await api.get('/branches');
            setBranches(res.data);
        } catch (error) {
            console.error('Error fetching branches:', error);
        }
    };

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            const userData = JSON.parse(storedUser);
            setUser(userData);
            if (userData.role === 'admin') {
                fetchBranches();
            }
        }
    }, []);

    useEffect(() => {
        fetchDashboardData();
    }, [filters]);

    const StatCard = ({ title, value, icon: Icon, color, subValue }) => (
        <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-all duration-300 group">
            <div className="flex items-center justify-between mb-4">
                <div className={`p-3 rounded-xl ${color} bg-opacity-10 text-xl font-bold transition-transform group-hover:scale-110 duration-300`}>
                    <Icon className={color.replace('bg-', 'text-')} />
                </div>
                {subValue && (
                    <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">{subValue}</span>
                )}
            </div>
            <h3 className="text-gray-500 text-sm font-medium mb-1">{title}</h3>
            <p className="text-3xl font-black text-gray-800 tracking-tight">{value}</p>
        </div>
    );

    if (loading && !stats) {
        return (
            <div className="flex items-center justify-center min-h-[400px]">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
            </div>
        );
    }

    return (
        <div className="p-8 max-w-7xl mx-auto space-y-8">
            <Head>
                <title>Production Dashboard | {theme.companyProfile?.companyName || 'Jewellery ERP'}</title>
            </Head>

            {/* Header */}
            <div className="bg-primary p-6 rounded-xl text-white shadow-lg mb-8" style={{ backgroundColor: theme.primaryColor }}>
                <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-white/20 rounded-xl backdrop-blur-sm">
                            <FaIndustry className="text-white text-2xl" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-black tracking-tight text-white mb-0.5">Production Dashboard</h1>
                            <p className="text-blue-100 text-xs opacity-90 font-medium tracking-wide">Real-time tracking and performance metrics</p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 bg-white/10 p-4 rounded-xl backdrop-blur-md border border-white/20 w-full lg:w-auto">
                        <div className="flex flex-col gap-1">
                            <label className="text-[10px] uppercase font-bold text-blue-200">From Date</label>
                            <input
                                type="date"
                                className="bg-white/10 border border-white/20 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-white/30"
                                value={filters.startDate}
                                onChange={e => setFilters({ ...filters, startDate: e.target.value })}
                            />
                        </div>
                        <div className="flex flex-col gap-1">
                            <label className="text-[10px] uppercase font-bold text-blue-200">To Date</label>
                            <input
                                type="date"
                                className="bg-white/10 border border-white/20 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-white/30"
                                value={filters.endDate}
                                onChange={e => setFilters({ ...filters, endDate: e.target.value })}
                            />
                        </div>

                        {user?.role === 'admin' && (
                            <div className="flex flex-col gap-1 min-w-[180px]">
                                <label className="text-[10px] uppercase font-bold text-blue-200">Branch</label>
                                <select
                                    className="bg-white/10 border border-white/20 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-white/30 appearance-none cursor-pointer"
                                    value={filters.branchId}
                                    onChange={e => setFilters({ ...filters, branchId: e.target.value })}
                                >
                                    <option value="" className="text-gray-800">All Branches</option>
                                    {branches.map(b => (
                                        <option key={b.id} value={b.id} className="text-gray-800">{b.name}</option>
                                    ))}
                                </select>
                            </div>
                        )}

                        <div className="lg:ml-auto self-end">
                            <button
                                onClick={fetchDashboardData}
                                className="flex items-center gap-2 px-6 py-2 bg-white text-primary rounded-lg text-sm font-bold shadow-md hover:bg-blue-50 transition-all transform active:scale-95 border-none"
                                style={{ color: theme.primaryColor }}
                            >
                                <FaSync className={loading ? 'animate-spin' : ''} size={14} />
                                Refresh
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Top Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                <StatCard
                    title="Active Job Cards"
                    value={stats?.stats?.activeJobs || 0}
                    icon={FaHammer}
                    color="bg-amber-500"
                    subValue="Pending / In Progress"
                />
                <StatCard
                    title="Metal In-Process"
                    value={`${parseFloat(stats?.stats?.metalInProcess || 0).toFixed(3)} g`}
                    icon={FaGem}
                    color="bg-primary"
                    subValue="Issued - Received"
                />
                <StatCard
                    title="Total Workers"
                    value={stats?.stats?.totalWorkers || 0}
                    icon={FaUserTie}
                    color="bg-emerald-500"
                    subValue="Active Staff"
                />
            </div>

            {/* Process-wise Breakdown Section */}
            {stats?.processStats?.length > 0 && (
                <div className="mb-8 p-6 bg-white rounded-2xl border border-gray-100 shadow-sm animate-in fade-in slide-in-from-bottom-4 duration-500">
                    <div className="flex items-center gap-3 mb-6">
                        <div className="p-2 bg-primary/10 rounded-lg">
                            <FaClock className="text-primary text-xl" style={{ color: theme.primaryColor }} />
                        </div>
                        <h2 className="text-lg font-black text-gray-800 uppercase tracking-tighter">Process-wise Allocation</h2>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
                        {stats.processStats.map((ps) => (
                            <div key={ps.id} className="p-4 rounded-xl border border-gray-50 bg-gray-50/30 hover:bg-white hover:border-primary/20 hover:shadow-md transition-all duration-300 group">
                                <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-3 group-hover:text-primary transition-colors">{ps.name}</span>
                                <div className="flex justify-between items-end">
                                    <div className="space-y-0.5">
                                        <div className="text-2xl font-black text-gray-800 tracking-tighter leading-none">{ps.activeJobs}</div>
                                        <div className="text-[9px] text-gray-400 font-bold uppercase tracking-tight">Active Jobs</div>
                                    </div>
                                    <div className="text-right space-y-0.5">
                                        <div className="text-sm font-black text-primary tracking-tight leading-none" style={{ color: theme.primaryColor }}>{ps.pendingWeight}g</div>
                                        <div className="text-[9px] text-gray-400 font-bold uppercase tracking-tight">In-Process Wt</div>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Main Content Grid */}
            <div className="grid grid-cols-12 gap-6">

                {/* Worker Stock Table */}
                <div className="col-span-12 lg:col-span-7 bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden flex flex-col">
                    <div className="px-6 py-4 border-b border-gray-100 bg-gray-50/50 flex items-center justify-between">
                        <h2 className="text-sm font-black text-gray-700 uppercase tracking-wider flex items-center gap-2">
                            <FaUserTie size={14} className="text-primary" style={{ color: theme.primaryColor }} />
                            Worker Performance (Metal Stock)
                        </h2>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead>
                                <tr className="bg-gray-50 text-[10px] font-black text-gray-400 uppercase tracking-widest border-b border-gray-100">
                                    <th className="px-6 py-3">Worker Name</th>
                                    <th className="px-6 py-3">Username</th>
                                    <th className="px-6 py-3 text-right">Current Gold Stock</th>
                                    <th className="px-6 py-3">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {stats?.workerSummaries?.map((worker) => (
                                    <tr key={worker.id} className="hover:bg-gray-50/50 transition-colors group">
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xs" style={{ backgroundColor: `${theme.primaryColor}20`, color: theme.primaryColor }}>
                                                    {worker.name[0]}
                                                </div>
                                                <span className="text-sm font-bold text-gray-700 group-hover:text-primary transition-colors" style={{ '--hover-color': theme.primaryColor }}>{worker.name}</span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-sm text-gray-500 font-mono">{worker.username}</td>
                                        <td className="px-6 py-4 text-right">
                                            <span className={`text-sm font-black ${parseFloat(worker.currentStock) > 0 ? 'text-amber-600' : 'text-gray-400'}`}>
                                                {parseFloat(worker.currentStock).toFixed(3)}g
                                            </span>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className={`px-2 py-1 rounded-full text-[10px] font-black uppercase tracking-tighter ${
                                                worker.status === 'High Load' ? 'bg-amber-100 text-amber-700' : 
                                                worker.status === 'Over-received' ? 'bg-red-100 text-red-700' :
                                                worker.status === 'Balanced' ? 'bg-gray-100 text-gray-700' :
                                                'bg-emerald-100 text-emerald-700'
                                            }`}>
                                                {worker.status}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                                {(!stats?.workerSummaries || stats.workerSummaries.length === 0) && (
                                    <tr>
                                        <td colSpan="4" className="px-6 py-12 text-center text-gray-400 font-medium bg-gray-50/20 italic">
                                            No worker performance data available for this criteria
                                        </td>
                                    </tr>
                                )}
                                {/* Grid Summary Row */}
                                {stats?.workerSummaries?.length > 0 && (
                                    <tr className="bg-slate-50 font-black border-t-2 border-slate-200 text-sm">
                                        <td className="px-6 py-4 text-primary uppercase text-xs tracking-wider" style={{ color: theme.primaryColor }}>Total Active Stock</td>
                                        <td className="px-6 py-4"></td>
                                        <td className="px-6 py-4 text-right text-amber-600 font-black text-base">
                                            {stats.workerSummaries.reduce((sum, w) => sum + parseFloat(w.currentStock || 0), 0).toFixed(3)}g
                                        </td>
                                        <td className="px-6 py-4 text-[10px] text-gray-400">Sum of Worker Stock</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Recent Activity Feed */}
                <div className="col-span-12 lg:col-span-5 flex flex-col gap-6">

                    {/* Job Cards Activity */}
                    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                        <div className="px-6 py-4 border-b border-gray-100 bg-gray-50/50 flex items-center justify-between">
                            <h2 className="text-sm font-black text-gray-700 uppercase tracking-wider flex items-center gap-2">
                                <FaClock size={14} className="text-primary" style={{ color: theme.primaryColor }} />
                                Recent Job Cards
                            </h2>
                        </div>
                        <div className="p-4 space-y-3">
                            {stats?.recentActivity?.jobCards?.map((jc) => (
                                <div key={jc.id} className="flex items-center justify-between p-3 rounded-xl border border-gray-50 hover:border-primary/20 hover:bg-primary/5 transition-all group">
                                    <div className="flex flex-col">
                                        <span className="text-xs font-black text-primary font-mono" style={{ color: theme.primaryColor }}>{jc.jobCardNumber}</span>
                                        <span className="text-sm font-bold text-gray-700">{jc.model?.name || 'Standard Item'}</span>
                                    </div>
                                    <div className="flex flex-col items-end">
                                        <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${jc.status === 'PENDING' ? 'bg-amber-100 text-amber-700' : 'bg-blue-100 text-blue-700'}`}>
                                            {jc.status}
                                        </span>
                                        <span className="text-[10px] text-gray-400 mt-1 font-medium">{new Date(jc.createdAt).toLocaleDateString()}</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Quick Summary / Meta */}
                    <div className="bg-gradient-to-br from-primary-dark to-primary p-6 rounded-2xl text-white shadow-lg relative overflow-hidden group" style={{ background: `linear-gradient(135deg, ${theme.primaryColor}, ${theme.secondaryColor || theme.primaryColor})` }}>
                        <FaChartLine className="absolute -right-4 -bottom-4 text-white/10 group-hover:scale-110 transition-transform duration-700" size={160} />
                        <h3 className="text-lg font-black mb-2 flex items-center gap-2">
                            <FaCheckCircle className="text-primary-light" />
                            Production Tip
                        </h3>
                        <p className="text-sm text-white/80 leading-relaxed font-medium">
                            Monitoring worker gold stock regularly helps prevent wastage and ensures timely reconciliation of finished goods.
                        </p>
                        <button 
                            onClick={() => router.push('/production/reports/worker-ledger')}
                            className="mt-4 text-xs font-black uppercase tracking-widest text-primary-light hover:text-white transition-colors flex items-center gap-2"
                        >
                            View Detailed Reports
                            <FaArrowRight />
                        </button>
                    </div>

                </div>

            </div>
        </div>
    );
}
