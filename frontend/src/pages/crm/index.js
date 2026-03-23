import { useState, useEffect } from 'react';
import Head from 'next/head';
import { useTheme } from '@/context/ThemeContext';
import api from '@/lib/api';
import { FiUsers, FiDollarSign, FiBriefcase, FiTrendingUp, FiStar, FiSmile, FiMessageSquare, FiClock, FiMapPin } from 'react-icons/fi';
import { Bar, Doughnut, Pie } from 'react-chartjs-2';
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    BarElement,
    Title,
    Tooltip,
    Legend,
    ArcElement,
} from 'chart.js';

ChartJS.register(
    CategoryScale,
    LinearScale,
    BarElement,
    Title,
    Tooltip,
    Legend,
    ArcElement
);

export default function CRMDashboard() {
    const { theme } = useTheme();
    const [stats, setStats] = useState({
        totalLeads: 0,
        newLeads: 0,
        totalPipelineValue: 0,
        dealStages: {},
        stages: [],
        feedbackStats: {
            avgRating: 0,
            totalCount: 0,
            experienceDistribution: { HAPPY: 0, GOOD: 0, NEUTRAL: 0, UNHAPPY: 0 },
            recent: [],
            salesmanStats: []
        },
        recentVisits: []
    });
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchStats();
    }, []);

    const fetchStats = async () => {
        try {
            const res = await api.get('/crm/dashboard');
            setStats(res.data);
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    const formatCurrency = (val) => {
        return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(val);
    };

    // Chart Data
    // Map tailwind bg classes to RGBA for ChartJS
    const colorMap = {
        'bg-blue-500': 'rgba(54, 162, 235, 0.5)',
        'bg-indigo-500': 'rgba(99, 102, 241, 0.5)',
        'bg-purple-500': 'rgba(168, 85, 247, 0.5)',
        'bg-pink-500': 'rgba(244, 114, 182, 0.5)',
        'bg-red-500': 'rgba(239, 68, 68, 0.5)',
        'bg-orange-500': 'rgba(249, 115, 22, 0.5)',
        'bg-amber-500': 'rgba(245, 158, 11, 0.5)',
        'bg-yellow-500': 'rgba(234, 179, 8, 0.5)',
        'bg-green-500': 'rgba(34, 197, 94, 0.5)',
        'bg-emerald-500': 'rgba(16, 185, 129, 0.5)',
        'bg-teal-500': 'rgba(20, 184, 166, 0.5)',
        'bg-cyan-500': 'rgba(6, 182, 212, 0.5)',
        'bg-slate-500': 'rgba(100, 116, 139, 0.5)',
    };

    const stageData = {
        labels: stats.stages.length > 0 ? stats.stages.map(s => s.name) : Object.keys(stats.dealStages),
        datasets: [
            {
                label: '# of Deals',
                data: stats.stages.length > 0 ? stats.stages.map(s => stats.dealStages[s.name] || 0) : Object.values(stats.dealStages),
                backgroundColor: stats.stages.length > 0
                    ? stats.stages.map(s => colorMap[s.color] || 'rgba(148, 163, 184, 0.5)')
                    : [
                        'rgba(255, 99, 132, 0.5)', // Lost
                        'rgba(54, 162, 235, 0.5)', // Prospecting
                        'rgba(255, 206, 86, 0.5)', // Negotiation
                        'rgba(75, 192, 192, 0.5)', // Won
                    ],
                borderColor: stats.stages.length > 0
                    ? stats.stages.map(s => (colorMap[s.color] || 'rgba(148, 163, 184, 1)').replace('0.5', '1'))
                    : [
                        'rgba(255, 99, 132, 1)',
                        'rgba(54, 162, 235, 1)',
                        'rgba(255, 206, 86, 1)',
                        'rgba(75, 192, 192, 1)',
                    ],
                borderWidth: 1,
            },
        ],
    };

    const sentimentData = {
        labels: ['Happy', 'Good', 'Neutral', 'Unhappy'],
        datasets: [
            {
                data: [
                    stats.feedbackStats.experienceDistribution.HAPPY,
                    stats.feedbackStats.experienceDistribution.GOOD,
                    stats.feedbackStats.experienceDistribution.NEUTRAL,
                    stats.feedbackStats.experienceDistribution.UNHAPPY,
                ],
                backgroundColor: [
                    'rgba(16, 185, 129, 0.6)', // Green
                    'rgba(59, 130, 246, 0.6)',  // Blue
                    'rgba(245, 158, 11, 0.6)',  // Amber
                    'rgba(239, 68, 68, 0.6)',   // Red
                ],
                borderColor: [
                    '#10b981',
                    '#3b82f6',
                    '#f59e0b',
                    '#ef4444',
                ],
                borderWidth: 1,
            },
        ],
    };

    return (
        <div className="p-8 w-full mx-auto space-y-8">
            <Head>
                <title>CRM Dashboard | {theme.companyProfile?.companyName || 'Jewellery ERP'}</title>
            </Head>
            <header className="mb-8">
                <h1 className="text-3xl font-black text-slate-800 tracking-tight">CRM Dashboard</h1>
                <p className="text-slate-500 mt-2 font-medium">Overview of your sales pipeline and activities</p>
            </header>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-6">
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center text-xl">
                        <FiUsers />
                    </div>
                    <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Leads</p>
                        <h3 className="text-xl font-black text-slate-800">{stats.totalLeads}</h3>
                    </div>
                </div>

                <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl flex items-center justify-center text-xl" style={{ backgroundColor: `${theme.primaryColor}1a`, color: theme.primaryColor }}>
                        <FiTrendingUp />
                    </div>
                    <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">New</p>
                        <h3 className="text-xl font-black text-slate-800">{stats.newLeads}</h3>
                    </div>
                </div>

                <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center text-xl">
                        <FiDollarSign />
                    </div>
                    <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Pipeline</p>
                        <h3 className="text-xl font-black text-slate-800">{formatCurrency(stats.totalPipelineValue).split('.')[0]}</h3>
                    </div>
                </div>

                <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center text-xl">
                        <FiBriefcase />
                    </div>
                    <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Deals</p>
                        <h3 className="text-xl font-black text-slate-800">
                            {Object.entries(stats.dealStages).reduce((acc, [k, v]) => k !== 'LOST' && k !== 'WON' ? acc + v : acc, 0)}
                        </h3>
                    </div>
                </div>

                <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-xl">
                        <FiMapPin />
                    </div>
                    <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Visits</p>
                        <h3 className="text-xl font-black text-slate-800">{stats.recentVisits?.length || 0}</h3>
                    </div>
                </div>

                <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 flex items-center gap-4 overflow-hidden relative">
                    <div className="absolute inset-0 opacity-[0.03]" style={{ backgroundColor: theme.primaryColor }}></div>
                    <div className="w-12 h-12 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center text-xl shadow-inner relative z-10">
                        <FiStar className="fill-current" />
                    </div>
                    <div className="relative z-10">
                        <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: theme.primaryColor }}>Rating</p>
                        <div className="flex items-baseline gap-1">
                            <h3 className="text-2xl font-black text-slate-800">{stats.feedbackStats.avgRating}</h3>
                            <span className="text-slate-400 text-[10px] font-bold">/ 5</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Charts Row */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex flex-col">
                    <h3 className="text-lg font-bold text-slate-800 mb-6 flex justify-between items-center">
                        Deals by Stage
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Funnel Overview</span>
                    </h3>
                    <div className="h-64 flex justify-center relative">
                        {loading ? <p>Loading...</p> : (
                            Object.keys(stats.dealStages).length > 0 ?
                                <Doughnut data={stageData} options={{ maintainAspectRatio: false, plugins: { legend: { position: 'right', labels: { boxWidth: 10, padding: 15, font: { size: 10, weight: 'bold' } } } } }} /> :
                                <div className="flex flex-col items-center justify-center text-slate-300">
                                    <FiBriefcase size={48} className="opacity-10 mb-2" />
                                    <p className="text-[10px] font-black uppercase tracking-widest">No deals yet</p>
                                </div>
                        )}
                    </div>
                </div>

                <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex flex-col">
                    <h3 className="text-lg font-bold text-slate-800 mb-6 flex justify-between items-center">
                        Sentiment Analysis
                        <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: theme.primaryColor }}>Customer Voice</span>
                    </h3>
                    <div className="h-64 flex justify-center">
                        {loading ? <p>Loading...</p> : (
                            stats.feedbackStats.totalCount > 0 ?
                                <Pie data={sentimentData} options={{ maintainAspectRatio: false, plugins: { legend: { position: 'right', labels: { boxWidth: 10, padding: 15, font: { size: 10, weight: 'bold' } } } } }} /> :
                                <div className="flex flex-col items-center justify-center text-slate-300">
                                    <FiSmile size={48} className="opacity-10 mb-2" />
                                    <p className="text-[10px] font-black uppercase tracking-widest">No feedback yet</p>
                                </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Bottom Row: Quick Actions and Recent Feedback */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pb-10">
                {/* Recent Feedback Feed */}
                <div className="md:col-span-2 bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col">
                    <div className="flex justify-between items-center mb-6">
                        <h3 className="text-lg font-bold text-slate-800">Recent Customer Feed</h3>
                        <a href="/crm/feedback" className="text-[10px] font-black uppercase tracking-widest hover:underline" style={{ color: theme.primaryColor }}>View All Feedback</a>
                    </div>

                    <div className="space-y-4">
                        {stats.feedbackStats.recent.length > 0 ? (
                            stats.feedbackStats.recent.map(fb => (
                                <div key={fb.id} className="flex items-center gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-100/50 hover:bg-white hover:border-primary/20 hover:shadow-sm transition-all group">
                                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-lg ${fb.experience === 'HAPPY' ? 'bg-emerald-50 text-emerald-600' :
                                        fb.experience === 'GOOD' ? 'bg-blue-50 text-blue-600' :
                                            fb.experience === 'NEUTRAL' ? 'bg-amber-50 text-amber-600' :
                                                'bg-rose-50 text-rose-600'
                                        }`}>
                                        <FiMessageSquare />
                                    </div>
                                    <div className="flex-1">
                                        <div className="flex justify-between items-center">
                                            <h4 className="text-sm font-black text-slate-800">{fb.customerName}</h4>
                                            <div className="flex text-amber-400 text-xs">
                                                {[...Array(5)].map((_, i) => (
                                                    <FiStar key={i} className={i < fb.rating ? 'fill-current' : 'text-slate-200'} />
                                                ))}
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2 mt-1">
                                            <span className="text-[9px] font-black uppercase tracking-tight text-slate-400">{fb.experience}</span>
                                            <span className="text-slate-300 text-[8px]">•</span>
                                            <span className="text-[9px] font-bold text-slate-400 flex items-center gap-1">
                                                <FiClock size={10} /> {new Date(fb.date).toLocaleDateString()}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            ))
                        ) : (
                            <div className="flex flex-col items-center justify-center py-10 opacity-20">
                                <FiMessageSquare size={48} />
                                <p className="text-xs font-black uppercase tracking-widest mt-2 text-center">No feedback recorded yet</p>
                            </div>
                        )}
                    </div>
                </div>

                {/* Salesman Performance Card */}
                <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 flex flex-col">
                    <h3 className="text-lg font-bold text-slate-800 mb-6 flex justify-between items-center">
                        Salesman Performance
                        <span className="text-[10px] font-black text-rose-500 uppercase tracking-widest">Top Rated</span>
                    </h3>
                    <div className="space-y-4">
                        {stats.feedbackStats.salesmanStats.length > 0 ? (
                            stats.feedbackStats.salesmanStats.slice(0, 5).map(sm => (
                                <div key={sm.id} className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-100/50">
                                    <div className="w-8 h-8 rounded-full flex items-center justify-center font-black text-[10px]" style={{ backgroundColor: `${theme.primaryColor}1a`, color: theme.primaryColor }}>
                                        {sm.name.split(' ').map(n => n[0]).join('').toUpperCase()}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="text-[11px] font-black text-slate-700 truncate">{sm.name}</div>
                                        <div className="text-[9px] text-slate-400 font-bold">{sm.count} Feedbacks</div>
                                    </div>
                                    <div className="flex items-center gap-1 bg-white px-2 py-1 rounded-lg border border-slate-100 shadow-sm">
                                        <FiStar className="fill-amber-400 text-amber-400" size={10} />
                                        <span className="text-[10px] font-black text-slate-800">{sm.avgRating}</span>
                                    </div>
                                </div>
                            ))
                        ) : (
                            <div className="flex flex-col items-center justify-center py-10 opacity-20">
                                <FiUsers size={32} />
                                <p className="text-[10px] font-black uppercase tracking-widest mt-2 text-center">No salesman data</p>
                            </div>
                        )}
                    </div>

                    <div className="mt-auto pt-6">
                        <h3 className="text-lg font-bold text-slate-800 mb-6">Quick Actions</h3>
                        <div className="space-y-4">
                            <a href="/crm/leads" className="flex items-center gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-100 transition-all group hover:bg-white" style={{ '--tw-text-opacity': '1' }}>
                                <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center text-slate-400 group-hover:shadow-sm border border-slate-100 transition-all" style={{ color: 'inherit' }}>
                                    <FiUsers className="group-hover:scale-110 transition-transform" />
                                </div>
                                <div className="group-hover:translate-x-1 transition-transform">
                                    <div className="font-black text-slate-700 text-xs uppercase tracking-tight group-hover:text-amber-600" style={{ '--tw-text-opacity': '1' }}>Add New Lead</div>
                                    <div className="text-[10px] text-slate-400 mt-0.5">Capture potential client</div>
                                </div>
                            </a>

                            <a href="/crm/deals" className="flex items-center gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-100 hover:border-blue-200 hover:bg-blue-50 transition-all group">
                                <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center text-slate-400 group-hover:text-blue-600 shadow-sm border border-slate-100">
                                    <FiBriefcase />
                                </div>
                                <div>
                                    <div className="font-black text-slate-700 text-xs group-hover:text-blue-700 uppercase tracking-tight">Create Deal</div>
                                    <div className="text-[10px] text-slate-400 mt-0.5">Start a sales loop</div>
                                </div>
                            </a>

                            <a href="/crm/feedback" className="flex items-center gap-4 p-4 rounded-2xl bg-emerald-50 border border-emerald-100 hover:bg-emerald-100 transition-all group">
                                <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center text-emerald-600 shadow-sm border border-emerald-100">
                                    <FiStar />
                                </div>
                                <div className="group-hover:translate-x-1 transition-transform">
                                    <div className="font-black text-emerald-800 text-xs uppercase tracking-tight">Customer Feed</div>
                                    <div className="text-[10px] text-emerald-600 mt-0.5">Launch feedback calls</div>
                                </div>
                            </a>

                            <a href="/crm/visits" className="flex items-center gap-4 p-4 rounded-2xl bg-amber-50 border border-amber-100 hover:bg-amber-100 transition-all group">
                                <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center text-amber-600 shadow-sm border border-amber-100">
                                    <FiMapPin />
                                </div>
                                <div>
                                    <div className="font-black text-amber-800 text-xs uppercase tracking-tight">Visit Management</div>
                                    <div className="text-[10px] text-amber-600 mt-0.5">Log store walk-ins</div>
                                </div>
                            </a>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
