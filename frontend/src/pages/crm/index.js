import { useState, useEffect, useMemo } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useTheme } from '@/context/ThemeContext';
import api from '@/lib/api';
import { 
    FiUsers, FiDollarSign, FiBriefcase, FiTrendingUp, 
    FiStar, FiSmile, FiMessageSquare, FiClock, 
    FiMapPin, FiDownload, FiFilter, FiMoreHorizontal,
    FiArrowUpRight, FiArrowDownRight, FiCheckCircle, FiXCircle, FiActivity
} from 'react-icons/fi';
import { Line, Doughnut, Pie } from 'react-chartjs-2';
import {
    Chart as ChartJS, CategoryScale, LinearScale, BarElement, 
    PointElement, LineElement, Title, Tooltip, Legend, 
    ArcElement, Filler,
} from 'chart.js';
import { motion } from 'framer-motion';

ChartJS.register(
    CategoryScale, LinearScale, BarElement, PointElement, 
    LineElement, Title, Tooltip, Legend, ArcElement, Filler
);

export default function CRMDashboard() {
    const { theme } = useTheme();
    const router = useRouter();
    const [loading, setLoading] = useState(true);
    const [employees, setEmployees] = useState([]);
    const [filters, setFilters] = useState({
        startDate: '',
        endDate: '',
        staffId: '',
        status: '',
        period: 'This Month' // Default period label
    });

    const [stats, setStats] = useState({
        totalLeads: 0,
        leadsByStatus: { NEW: 0, QUALIFIED: 0, CONTACTED: 0, WON: 0, LOST: 0 },
        totalPipelineValue: 0,
        wonDealsValue: 0,
        lostDealsValue: 0,
        dealStages: {},
        stages: [],
        totalVisits: 0,
        visitsByStatus: { PENDING: 0, IN_PROGRESS: 0, CONVERTED: 0, LOST: 0, COMPLETED: 0 },
        monthlyPipeline: [],
        feedbackStats: {
            avgRating: 0,
            totalCount: 0,
            experienceDistribution: { HAPPY: 0, GOOD: 0, NEUTRAL: 0, UNHAPPY: 0 },
            recent: [],
            salesmanStats: []
        }
    });

    // Date Helpers
    const getDateRange = (period) => {
        const now = new Date();
        let start = new Date();
        let end = new Date();

        switch (period) {
            case 'Today':
                start.setHours(0, 0, 0, 0);
                break;
            case 'Yesterday':
                start.setDate(now.getDate() - 1);
                start.setHours(0, 0, 0, 0);
                end.setDate(now.getDate() - 1);
                end.setHours(23, 59, 59, 999);
                break;
            case 'This Week':
                const day = now.getDay();
                start.setDate(now.getDate() - day);
                start.setHours(0, 0, 0, 0);
                break;
            case 'This Month':
                start = new Date(now.getFullYear(), now.getMonth(), 1);
                break;
            case 'Last Month':
                start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
                end = new Date(now.getFullYear(), now.getMonth(), 0);
                break;
            default:
                return { start: '', end: '' };
        }
        return { 
            start: start.toISOString().split('T')[0], 
            end: end.toISOString().split('T')[0] 
        };
    };

    useEffect(() => {
        fetchInitialData();
    }, []);

    useEffect(() => {
        fetchDashboard();
    }, [filters.startDate, filters.endDate, filters.staffId, filters.status]);

    const fetchInitialData = async () => {
        try {
            const { data } = await api.get('/users');
            setEmployees(data || []);
            
            // Set default period
            const { start, end } = getDateRange('This Month');
            setFilters(prev => ({ ...prev, startDate: start, endDate: end }));
        } catch (error) {
            console.error(error);
        }
    };

    const fetchDashboard = async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (filters.startDate) params.append('startDate', filters.startDate);
            if (filters.endDate) params.append('endDate', filters.endDate);
            if (filters.staffId) params.append('staffId', filters.staffId);
            if (filters.status) params.append('status', filters.status);

            const res = await api.get(`/crm/dashboard?${params.toString()}`);
            setStats(res.data);
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    const handlePeriodChange = (period) => {
        const { start, end } = getDateRange(period);
        setFilters(prev => ({ ...prev, period, startDate: start, endDate: end }));
    };

    const formatCurrency = (val) => {
        if (val >= 10000000) return `₹${(val / 10000000).toFixed(1)}Cr`;
        if (val >= 100000) return `₹${(val / 100000).toFixed(1)}L`;
        if (val >= 1000) return `₹${(val / 1000).toFixed(1)}K`;
        return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(val);
    };

    const primaryColor = theme.primaryColor || '#6366f1';
    const secondaryColor = theme.secondaryColor || '#334155';
    const successColor = theme.success || '#10b981';
    const warningColor = theme.warning || '#f59e0b';
    const dangerColor = theme.danger || '#ef4444';
    const infoColor = theme.info || '#3b82f6';

    // Chart Data
    const pipelineChartData = {
        labels: stats.monthlyPipeline.map(d => d.month),
        datasets: [{
            label: 'Pipeline Value',
            data: stats.monthlyPipeline.map(d => d.value),
            borderColor: primaryColor,
            backgroundColor: `${primaryColor}20`,
            fill: true,
            tension: 0.4,
            pointRadius: 4,
            pointBackgroundColor: primaryColor,
            borderWidth: 3,
        }],
    };

    const sentimentData = {
        labels: ['Happy', 'Good', 'Neutral', 'Unhappy'],
        datasets: [{
            data: [
                stats.feedbackStats.experienceDistribution.HAPPY,
                stats.feedbackStats.experienceDistribution.GOOD,
                stats.feedbackStats.experienceDistribution.NEUTRAL,
                stats.feedbackStats.experienceDistribution.UNHAPPY,
            ],
            backgroundColor: [successColor, infoColor, warningColor, dangerColor],
            borderWidth: 0,
        }]
    };

    const stageData = {
        labels: stats.stages.length > 0 ? stats.stages.map(s => s.name) : Object.keys(stats.dealStages),
        datasets: [{
            data: stats.stages.length > 0 ? stats.stages.map(s => stats.dealStages[s.name] || 0) : Object.values(stats.dealStages),
            backgroundColor: [primaryColor, `${primaryColor}dd`, `${primaryColor}bb`, `${primaryColor}99`, `${primaryColor}77`],
            borderWidth: 0,
        }]
    };

    const chartOptions = {
        responsive: true,
        plugins: { 
            legend: { display: false }, 
            tooltip: { 
                backgroundColor: secondaryColor,
                titleColor: '#fff',
                bodyColor: '#fff',
                cornerRadius: 8, 
                displayColors: false 
            } 
        },
        scales: {
            x: { grid: { display: false }, ticks: { font: { size: 10, weight: '600' }, color: 'var(--text-secondary)' } },
            y: { grid: { color: 'var(--border)' }, ticks: { font: { size: 10 }, color: 'var(--text-secondary)', callback: (v) => formatCurrency(v) } }
        }
    };

    return (
        <div className="p-4 md:p-8 w-full mx-auto space-y-6 min-h-screen font-sans" style={{ backgroundColor: 'var(--background)' }}>
            <Head>
                <title>CRM Dashboard | {theme.companyProfile?.companyName || 'Jewellery ERP'}</title>
            </Head>

            {/* Header & Global Filters */}
            <header className="flex flex-col xl:flex-row xl:items-center justify-between gap-6 mb-2">
                <div>
                    <h1 className="text-2xl font-black tracking-tight flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                        CRM Intelligence <span className="px-2 py-0.5 text-[10px] rounded-md border uppercase tracking-tighter" style={{ backgroundColor: `${infoColor}10`, color: infoColor, borderColor: `${infoColor}20` }}>Actionable Insights</span>
                    </h1>
                    <div className="flex items-center gap-4 mt-2">
                        <p className="text-[10px] font-bold uppercase tracking-widest border-r pr-4" style={{ color: 'var(--text-secondary)', borderColor: 'var(--border)' }}>Global Matrix</p>
                        <div className="flex gap-1">
                            {['Today', 'This Week', 'This Month', 'Last Month'].map(p => (
                                <button
                                    key={p}
                                    onClick={() => handlePeriodChange(p)}
                                    className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-tighter transition-all border ${filters.period === p ? 'shadow-lg scale-105' : 'hover:bg-slate-50'}`}
                                    style={{ 
                                        backgroundColor: filters.period === p ? secondaryColor : 'var(--surface)', 
                                        color: filters.period === p ? '#fff' : 'var(--text-secondary)',
                                        borderColor: filters.period === p ? 'transparent' : 'var(--border)'
                                    }}
                                >
                                    {p}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-2 px-4 py-2 border rounded-2xl shadow-sm" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                        <FiUsers style={{ color: 'var(--text-secondary)' }} className="text-sm" />
                        <select 
                            value={filters.staffId} 
                            onChange={(e) => setFilters(prev => ({ ...prev, staffId: e.target.value }))}
                            className="text-xs font-bold outline-none bg-transparent min-w-[120px]"
                            style={{ color: 'var(--text-primary)' }}
                        >
                            <option value="">All Staff</option>
                            {employees.map(emp => (
                                <option key={emp.id} value={emp.id}>{emp.name}</option>
                            ))}
                        </select>
                    </div>
                    
                    <button className="flex items-center gap-2 px-5 py-2.5 text-white rounded-2xl text-xs font-black transition-all shadow-md hover:shadow-lg active:scale-95" style={{ backgroundColor: primaryColor }}>
                        <FiDownload /> Export Analytics
                    </button>
                </div>
            </header>

            {/* KPI Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6 gap-4">
                {[
                    { 
                        label: 'Total Leads', 
                        val: stats.totalLeads, 
                        icon: <FiUsers />, 
                        color: infoColor, 
                        detail: `Q: ${stats.leadsByStatus.QUALIFIED} · C: ${stats.leadsByStatus.CONTACTED}`,
                        onClick: () => router.push(`/crm/leads?startDate=${filters.startDate}&endDate=${filters.endDate}`) 
                    },
                    { 
                        label: 'Total Visits', 
                        val: stats.totalVisits, 
                        icon: <FiMapPin />, 
                        color: successColor, 
                        detail: `W: ${stats.visitsByStatus.CONVERTED} · L: ${stats.visitsByStatus.LOST} · P: ${stats.visitsByStatus.PENDING}`,
                        onClick: () => router.push(`/crm/visits?fromDate=${filters.startDate}&toDate=${filters.endDate}`)
                    },
                    { 
                        label: 'Gross Pipeline', 
                        val: formatCurrency(stats.totalPipelineValue), 
                        icon: <FiDollarSign />, 
                        color: '#8b5cf6', // Violet
                        detail: `Won: ${formatCurrency(stats.wonDealsValue)}`,
                        onClick: () => router.push(`/crm/deals`)
                    },
                    { 
                        label: 'Active Deals', 
                        val: (stats.dealStages.PROSPECTING || 0) + (stats.dealStages.NEGOTIATION || 0), 
                        icon: <FiBriefcase />, 
                        color: warningColor, 
                        detail: `Won: ${stats.dealStages.WON || 0} · Lost: ${stats.dealStages.LOST || 0}`,
                        onClick: () => router.push(`/crm/deals`)
                    },

                    { 
                        label: 'Customer Rating', 
                        val: `${stats.feedbackStats.avgRating}/5`, 
                        icon: <FiStar />, 
                        color: dangerColor, 
                        detail: `${stats.feedbackStats.totalCount} Feedbacks Received`,
                        onClick: () => router.push(`/crm/feedback`)
                    },
                    { 
                        label: 'Conversion', 
                        val: `${stats.totalLeads > 0 ? Math.round((stats.leadsByStatus.WON / stats.totalLeads) * 100) : 0}%`, 
                        icon: <FiActivity />, 
                        color: primaryColor, 
                        detail: 'Lead to Won Ratio',
                        onClick: () => handlePeriodChange('Today') 
                    },
                ].map((kpi, idx) => (
                    <motion.div 
                        initial={{ opacity: 0, y: 15 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.05 }}
                        key={idx} 
                        onClick={kpi.onClick}
                        className="p-5 rounded-3xl border shadow-sm flex flex-col justify-between hover:shadow-xl cursor-pointer transition-all group relative overflow-hidden"
                        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                        onMouseEnter={(e) => e.currentTarget.style.borderColor = `${primaryColor}50`}
                        onMouseLeave={(e) => e.currentTarget.style.borderColor = 'var(--border)'}
                    >
                        <div className="flex items-center justify-between mb-4">
                            <div className="w-10 h-10 rounded-2xl flex items-center justify-center text-lg shadow-inner group-hover:rotate-12 transition-transform" style={{ backgroundColor: `${kpi.color}15`, color: kpi.color }}>
                                {kpi.icon}
                            </div>
                            <div className="text-[14px] font-bold opacity-20 group-hover:opacity-100 transition-all" style={{ color: primaryColor }}>
                                <FiArrowUpRight />
                            </div>
                        </div>
                        <div>
                            <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>{kpi.label}</p>
                            <h3 className="text-xl font-black mt-1" style={{ color: 'var(--text-primary)' }}>{kpi.val}</h3>
                            <p className="text-[9px] font-bold mt-2 flex items-center gap-1" style={{ color: 'var(--text-secondary)' }}>
                                <FiActivity className="text-[8px]" /> {kpi.detail}
                            </p>
                        </div>
                    </motion.div>
                ))}
            </div>

            {/* Middle Section: Trends & Drills */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                {/* Pipeline Trend */}
                <motion.div 
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="xl:col-span-8 p-8 rounded-[2.5rem] border shadow-sm relative overflow-hidden"
                    style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                >
                    <div className="flex items-center justify-between mb-10 relative z-10">
                        <div>
                            <h3 className="text-lg font-black tracking-tight" style={{ color: 'var(--text-primary)' }}>Revenue Trend Analysis</h3>
                            <p className="text-[10px] font-bold uppercase tracking-[0.2em] mt-1" style={{ color: 'var(--text-secondary)' }}>Growth progression in current cycle</p>
                        </div>
                    </div>
                    <div className="h-[320px]">
                        {loading ? <div className="h-full animate-pulse rounded-3xl" style={{ backgroundColor: 'var(--background)' }} /> : 
                        <Line data={pipelineChartData} options={chartOptions} />}
                    </div>
                </motion.div>

                {/* Vertical Gauge List */}
                <div className="xl:col-span-4 space-y-6">
                    <motion.div 
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="p-6 rounded-[2.5rem] border shadow-sm"
                        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                    >
                        <h3 className="text-xs font-black mb-6 uppercase tracking-widest flex items-center justify-between" style={{ color: 'var(--text-primary)' }}>
                            Lead Lifecycle <FiCheckCircle style={{ color: successColor }} />
                        </h3>
                        <div className="space-y-5 px-1">
                            {[
                                { label: 'Qualified (Q)', key: 'QUALIFIED', color: infoColor },
                                { label: 'Contacted (C)', key: 'CONTACTED', color: primaryColor },
                                { label: 'Converted (W)', key: 'WON', color: successColor },
                                { label: 'Dropped (L)', key: 'LOST', color: dangerColor },
                            ].map((item, i) => {
                                const count = stats.leadsByStatus[item.key] || 0;
                                const perc = stats.totalLeads > 0 ? Math.round((count / stats.totalLeads) * 100) : 0;
                                return (
                                    <div key={i} className="group">
                                        <div className="flex justify-between items-center mb-1.5">
                                            <span className="text-[10px] font-black uppercase tracking-tighter" style={{ color: 'var(--text-secondary)' }}>{item.label}</span>
                                            <span className="text-[10px] font-black" style={{ color: 'var(--text-primary)' }}>{count} Units</span>
                                        </div>
                                        <div className="w-full h-1.5 rounded-full overflow-hidden border" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                                            <motion.div 
                                                initial={{ width: 0 }}
                                                animate={{ width: `${perc}%` }}
                                                className={`h-full shadow-sm`}
                                                style={{ backgroundColor: item.color }}
                                            />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </motion.div>

                    <motion.div 
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: 0.2 }}
                        className="p-8 rounded-[2.5rem] border shadow-2xl relative overflow-hidden"
                        style={{ backgroundColor: secondaryColor, borderColor: '#1e293b' }}
                    >
                        <FiPieChart className="absolute -right-4 -top-4 text-9xl text-white opacity-[0.02]" />
                        <h3 className="text-[10px] font-black uppercase tracking-[0.3em] mb-4" style={{ color: `${primaryColor}aa` }}>Sentiment Mix</h3>
                        <div className="h-40 relative">
                            <Pie data={sentimentData} options={{ cutout: '70%', plugins: { legend: { display: false } }, maintainAspectRatio: false }} />
                        </div>
                        <div className="mt-4 grid grid-cols-2 gap-4">
                            {['HAPPY', 'UNHAPPY'].map(s => (
                                <div key={s} className="p-3 rounded-2xl border border-white/10" style={{ backgroundColor: 'rgba(255,255,255,0.05)' }}>
                                    <p className="text-[8px] font-black uppercase tracking-widest text-slate-500">{s}</p>
                                    <h4 className="text-xl font-black text-white">{stats.feedbackStats.experienceDistribution[s] || 0}</h4>
                                </div>
                            ))}
                        </div>
                    </motion.div>
                </div>
            </div>

            {/* Bottom: Team & Recent Insights */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {/* Sales Performance */}
                <div className="lg:col-span-2 p-8 rounded-[2.5rem] border shadow-sm flex flex-col" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                    <div className="flex justify-between items-center mb-8">
                        <div>
                            <h3 className="text-lg font-black tracking-tight" style={{ color: 'var(--text-primary)' }}>Staff Performance</h3>
                            <p className="text-[10px] font-bold uppercase tracking-widest mt-1" style={{ color: 'var(--text-secondary)' }}>Efficiency Ranking Metrics</p>
                        </div>
                    </div>
                    <div className="space-y-4 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
                        {stats.feedbackStats.salesmanStats.map((sm, i) => (
                            <div key={i} className="flex items-center gap-4 p-4 rounded-3xl border transition-all shadow-sm"
                                 style={{ backgroundColor: 'var(--background)', borderColor: 'transparent' }}
                                 onMouseEnter={(e) => {
                                     e.currentTarget.style.borderColor = 'var(--border)';
                                     e.currentTarget.style.backgroundColor = 'var(--surface)';
                                 }}
                                 onMouseLeave={(e) => {
                                     e.currentTarget.style.borderColor = 'transparent';
                                     e.currentTarget.style.backgroundColor = 'var(--background)';
                                 }}
                            >
                                <div className="w-10 h-10 rounded-2xl flex items-center justify-center font-black text-xs text-white shadow-lg" style={{ backgroundColor: primaryColor }}>
                                    {sm.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                                </div>
                                <div className="flex-1">
                                    <div className="text-[11px] font-black" style={{ color: 'var(--text-primary)' }}>{sm.name}</div>
                                    <div className="flex items-center gap-3 mt-1 text-[9px] font-bold uppercase tracking-tighter" style={{ color: 'var(--text-secondary)' }}>
                                        <span className="flex items-center gap-1"><FiActivity className="text-[10px]" style={{ color: infoColor }} /> {sm.count} Feeds</span>
                                        <span className="flex items-center gap-1"><FiStar className="text-[10px] fill-current" style={{ color: warningColor }} /> {sm.avgRating} Rating</span>
                                    </div>
                                </div>
                                <div className="p-2.5 rounded-2xl border shadow-sm font-black text-xs" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}>
                                    #{i + 1}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Stage Distribution */}
                <div className="p-8 rounded-[2.5rem] border shadow-sm flex flex-col items-center" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                    <h3 className="text-[10px] font-black uppercase tracking-[0.2em] mb-8 text-center" style={{ color: 'var(--text-secondary)' }}>Pipeline Distribution</h3>
                    <div className="flex-1 w-full relative min-h-[220px]">
                        <Doughnut data={stageData} options={{ cutout: '80%', plugins: { legend: { display: false } }, maintainAspectRatio: false }} />
                        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                            <span className="text-[10px] font-black uppercase mb-1" style={{ color: 'var(--text-secondary)' }}>Total Value</span>
                            <span className="text-xl font-black" style={{ color: 'var(--text-primary)' }}>{formatCurrency(stats.totalPipelineValue)}</span>
                        </div>
                    </div>
                </div>

                {/* Quick History Strip */}
                <div className="p-8 rounded-[2.5rem] border shadow-xl flex flex-col relative overflow-hidden" style={{ backgroundColor: secondaryColor, borderColor: '#1e293b' }}>
                    <h3 className="text-[10px] font-black uppercase tracking-[0.3em] mb-8" style={{ color: successColor }}>Live Feed</h3>
                    <div className="space-y-5 flex-1 overflow-y-auto custom-scrollbar pr-2">
                        {stats.feedbackStats.recent.slice(0, 4).map((f, i) => (
                            <div key={i} className="flex gap-3 pb-4 border-b group cursor-default" style={{ borderColor: 'rgba(255,255,255,0.05)' }}>
                                <div className="w-1.5 h-1.5 rounded-full mt-1 transition-transform group-hover:scale-150" style={{ backgroundColor: successColor, boxShadow: `0 0 10px ${successColor}` }} />
                                <div>
                                    <p className="text-[10px] font-black text-white leading-tight">{f.customerName}</p>
                                    <p className="text-[8px] font-bold uppercase mt-1 text-slate-500">{f.experience} · {new Date(f.date).toLocaleDateString()}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            <style jsx>{`
                .custom-scrollbar::-webkit-scrollbar { width: 3px; }
                .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
                .custom-scrollbar::-webkit-scrollbar-thumb { background: var(--border); border-radius: 10px; }
            `}</style>
        </div>
    );
}

function FiPieChart(props) {
    return <svg {...props} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21.21 15.89A10 10 0 1 1 8 2.83"></path><path d="M22 12A10 10 0 0 0 12 2v10z"></path></svg>;
}
