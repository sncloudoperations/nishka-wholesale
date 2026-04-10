import React, { useState, useEffect, useMemo } from 'react';
import Head from 'next/head';
import api from '@/lib/api';
import {
    FiDownload, FiEye, FiRefreshCw, FiCalendar, FiSearch, FiFilter,
    FiActivity, FiPieChart, FiTable, FiArrowRight, FiArrowLeft, FiX
} from 'react-icons/fi';
import { toast } from 'react-toastify';
import { useTheme } from '@/context/ThemeContext';
import SearchableSelect from '@/components/SearchableSelect';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';

export default function OnlineSaleReport() {
    const { theme } = useTheme();
    const [metadata, setMetadata] = useState(null);
    const [data, setData] = useState([]);
    const [aggregates, setAggregates] = useState({});
    const [loading, setLoading] = useState(true);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(1);
    const [pages, setPages] = useState(1);

    // Filter States
    const [startDate, setStartDate] = useState(
        new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0]
    );
    const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
    const [selectedStatus, setSelectedStatus] = useState('');
    const [selectedBranch, setSelectedBranch] = useState('all');
    const [searchTerm, setSearchTerm] = useState('');
    const [branches, setBranches] = useState([]);
    const [selectedRecord, setSelectedRecord] = useState(null);

    const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#3b82f6', '#8b5cf6'];

    // Initial Load: Metadata & Branches
    useEffect(() => {
        const init = async () => {
            try {
                const [metaRes, branchRes] = await Promise.all([
                    api.get('/reports/online-sale/metadata'),
                    api.get('/branches')
                ]);
                setMetadata(metaRes.data);
                setBranches(branchRes.data);
                const user = JSON.parse(localStorage.getItem('user') || '{}');
                if (user.role !== 'admin' && user.branchId) {
                    setSelectedBranch(user.branchId.toString());
                }
            } catch (err) {
                toast.error('Failed to initialize report engine');
            }
        };
        init();
    }, []);

    // Fetch Data on filter change
    useEffect(() => {
        fetchReportData();
    }, [startDate, endDate, selectedStatus, selectedBranch, page]);

    const fetchReportData = async () => {
        setLoading(true);
        try {
            const params = {
                startDate,
                endDate,
                status: selectedStatus || undefined,
                branchId: selectedBranch === 'all' ? undefined : selectedBranch,
                search: searchTerm || undefined,
                page,
                limit: 50
            };
            const { data: result } = await api.get('/reports/online-sale/data', { params });
            setData(result.data);
            setAggregates(result.aggregates || {});
            setTotal(result.total);
            setPages(result.pages);
        } catch (err) {
            toast.error('Failed to fetch report data');
        } finally {
            setLoading(false);
        }
    };

    const handleExport = () => {
        if (!data.length) return toast.info('No data to export');
        const headers = (metadata?.fields || []).map(f => f.label).join(',');
        const rows = data.map(record =>
            (metadata?.fields || []).map(field => {
                const val = record[field.key];
                if (typeof val === 'object' && val !== null) return val?.name || '-';
                return `"${val ?? ''}"`;
            }).join(',')
        );
        const csvContent = [headers, ...rows].join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `OnlineSale_Report_${startDate}_to_${endDate}.csv`;
        a.click();
        toast.success('Report exported successfully!');
    };

    // Derived: Status Distribution for Pie Chart
    const statusData = useMemo(() => {
        const counts = {};
        data.forEach(item => {
            counts[item.status] = (counts[item.status] || 0) + 1;
        });
        return Object.keys(counts).map(status => ({ name: status, value: counts[status] }));
    }, [data]);

    // Helper: formatter
    const formatValue = (val, type) => {
        if (val === null || val === undefined) return '-';
        if (type === 'number') return parseFloat(val).toLocaleString(undefined, { minimumFractionDigits: 2 });
        if (type === 'date') return new Date(val).toLocaleDateString();
        if (typeof val === 'object') return val?.name || JSON.stringify(val);
        return val.toString();
    };

    // Status Badge component
    const StatusBadge = ({ status }) => {
        const colorMap = {
            DRAFT: 'bg-slate-100 text-slate-600 border-slate-200',
            PENDING: 'bg-blue-50 text-blue-600 border-blue-100',
            APPROVED: 'bg-indigo-50 text-indigo-600 border-indigo-100',
            DISPATCHED: 'bg-amber-50 text-amber-600 border-amber-100',
            RECEIVED: 'bg-emerald-50 text-emerald-600 border-emerald-100',
            CANCELLED: 'bg-rose-50 text-rose-600 border-rose-100',
        };
        return (
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-tighter border ${colorMap[status] || 'bg-slate-50 text-slate-500 border-slate-100'}`}>
                {status}
            </span>
        );
    };

    return (
        <div className="p-6 max-w-[1600px] mx-auto min-h-screen" style={{ backgroundColor: theme.background || '#fafafa' }}>
            <Head>
                <title>Online Sale Report | {theme.companyProfile?.companyName || 'Jewellery ERP'}</title>
            </Head>

            {/* ── Header ── */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
                <div>
                    <h1 className="text-3xl font-black text-slate-900 tracking-tight flex items-center gap-3">
                        <div
                            className="w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-lg"
                            style={{ background: `linear-gradient(135deg, ${theme.primaryColor || '#0f172a'}, ${theme.secondaryColor || '#334155'})` }}
                        >
                            <FiPieChart size={20} />
                        </div>
                        Online Sale Report
                    </h1>
                    <p className="text-slate-500 text-sm mt-1 font-medium italic">Comprehensive analysis of online transfers and shipments</p>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        onClick={() => window.print()}
                        className="p-2.5 bg-white border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50 transition-all shadow-sm"
                        title="Print"
                    >
                        <FiDownload size={18} />
                    </button>
                    <button
                        onClick={fetchReportData}
                        className="p-2.5 bg-white border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50 transition-all shadow-sm"
                        title="Refresh"
                    >
                        <FiRefreshCw size={18} className={loading ? 'animate-spin' : ''} />
                    </button>
                    <div className="h-8 w-[1px] bg-slate-200 mx-2" />
                    <button
                        onClick={handleExport}
                        className="px-6 py-2.5 rounded-xl text-white font-bold text-sm shadow-lg hover:scale-[1.02] active:scale-95 transition-all"
                        style={{ backgroundColor: theme.primaryColor || '#0f172a' }}
                    >
                        Export CSV
                    </button>
                </div>
            </div>

            {/* ── Dashboard Row ── */}
            <div className="flex flex-col lg:flex-row gap-6 mb-8">
                {/* Pie Chart */}
                <div className="lg:w-1/3 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm min-h-[280px] flex flex-col">
                    <div className="flex items-center gap-2 mb-4">
                        <FiPieChart style={{ color: theme.primaryColor }} />
                        <span className="text-xs font-black text-slate-800 uppercase tracking-tight">Status Distribution</span>
                    </div>
                    {statusData.length > 0 ? (
                        <div className="flex-1">
                            <ResponsiveContainer width="100%" height={220}>
                                <PieChart>
                                    <Pie data={statusData} innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value">
                                        {statusData.map((entry, index) => (
                                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                        ))}
                                    </Pie>
                                    <Tooltip />
                                    <Legend iconType="circle" />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                    ) : (
                        <div className="flex-1 flex items-center justify-center text-slate-400 italic text-xs">
                            No data for visualization
                        </div>
                    )}
                </div>

                {/* Aggregate Cards */}
                <div className="lg:w-2/3 grid grid-cols-1 md:grid-cols-2 gap-6">
                    {metadata?.fields.filter(f => f.summable).map(field => (
                        <div key={field.key} className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 hover:border-primary/30 transition-all group relative overflow-hidden">
                            <div className="absolute top-0 right-0 w-32 h-32 bg-slate-50 rounded-full -mr-16 -mt-16 group-hover:bg-primary/5 transition-all" />
                            <div className="relative">
                                <div className="flex justify-between items-start mb-4">
                                    <div className="p-2 rounded-lg bg-slate-50 group-hover:bg-primary/5 text-slate-400 group-hover:text-primary transition-all">
                                        <FiActivity size={18} />
                                    </div>
                                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Aggregate</span>
                                </div>
                                <h4 className="text-slate-500 text-xs font-bold uppercase tracking-tight mb-1">{field.label}</h4>
                                <p className="text-3xl font-black text-slate-900 tabular-nums">
                                    {formatValue(aggregates[field.key], 'number')}
                                    <span className="text-sm font-bold ml-1 text-slate-400 uppercase">
                                        {field.key.includes('Wt') ? 'g' : field.key.includes('Value') ? (theme.companyProfile?.currencySymbol || '₹') : ''}
                                    </span>
                                </p>
                            </div>
                        </div>
                    ))}
                    <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 hover:border-primary/30 transition-all group relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-slate-50 rounded-full -mr-16 -mt-16 group-hover:bg-primary/5 transition-all" />
                        <div className="relative">
                            <div className="flex justify-between items-start mb-4">
                                <div className="p-2 rounded-lg bg-slate-50 group-hover:bg-primary/5 text-slate-400 group-hover:text-primary transition-all">
                                    <FiTable size={18} />
                                </div>
                                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Total Count</span>
                            </div>
                            <h4 className="text-slate-500 text-xs font-bold uppercase tracking-tight mb-1">Total Sales</h4>
                            <p className="text-3xl font-black text-slate-900 tabular-nums">{total}</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* ── Filters ── */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm mb-8">
                <div className="flex items-center gap-2 mb-6 border-b border-slate-100 pb-4">
                    <FiFilter style={{ color: theme.primaryColor }} />
                    <span className="text-sm font-black text-slate-800 uppercase tracking-tight">Report Filters</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
                    <div className="space-y-1">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1">
                            <FiCalendar size={10} /> From Date
                        </label>
                        <input
                            type="date"
                            className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-200 transition-all"
                            value={startDate}
                            onChange={e => setStartDate(e.target.value)}
                        />
                    </div>
                    <div className="space-y-1">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1">
                            <FiCalendar size={10} /> To Date
                        </label>
                        <input
                            type="date"
                            className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-200 transition-all"
                            value={endDate}
                            onChange={e => setEndDate(e.target.value)}
                        />
                    </div>
                    <div className="space-y-1">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Status</label>
                        <select
                            className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-200 transition-all"
                            value={selectedStatus}
                            onChange={e => setSelectedStatus(e.target.value)}
                        >
                            <option value="">All Statuses</option>
                            {metadata?.fields.find(f => f.key === 'status')?.options?.map(opt => (
                                <option key={opt} value={opt}>{opt}</option>
                            ))}
                        </select>
                    </div>
                    <div className="space-y-1">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Branch</label>
                        <SearchableSelect
                            options={[
                                { value: 'all', label: 'All Branches' },
                                ...branches.map(b => ({ value: b.id.toString(), label: b.name }))
                            ]}
                            value={selectedBranch}
                            onChange={setSelectedBranch}
                            className="w-full"
                        />
                    </div>
                    <div className="space-y-1">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1">
                            <FiSearch size={10} /> Search
                        </label>
                        <input
                            type="text"
                            placeholder="Transfer # or remarks..."
                            className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-200 transition-all"
                            value={searchTerm}
                            onChange={e => setSearchTerm(e.target.value)}
                            onKeyDown={e => e.key === 'Enter' && fetchReportData()}
                        />
                    </div>
                </div>
            </div>

            {/* ── Data Table ── */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead>
                            <tr className="bg-slate-50 border-b border-slate-100">
                                {metadata?.fields.map(field => (
                                    <th key={field.key} className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest whitespace-nowrap">
                                        {field.label}
                                    </th>
                                ))}
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                            {loading ? (
                                <tr>
                                    <td colSpan={(metadata?.fields.length || 5) + 1} className="py-20 text-center">
                                        <FiRefreshCw className="animate-spin inline-block mb-3" size={24} style={{ color: theme.primaryColor }} />
                                        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Analyzing Dataset...</p>
                                    </td>
                                </tr>
                            ) : data.length === 0 ? (
                                <tr>
                                    <td colSpan={(metadata?.fields.length || 5) + 1} className="py-20 text-center">
                                        <p className="text-sm font-bold text-slate-400 italic">No records found matching your criteria</p>
                                    </td>
                                </tr>
                            ) : data.map(record => (
                                <tr key={record.id} className="hover:bg-slate-50/50 transition-all">
                                    {metadata?.fields.map(field => (
                                        <td key={field.key} className="px-6 py-4 text-xs font-bold text-slate-700 whitespace-nowrap">
                                            {field.key === 'status' ? (
                                                <StatusBadge status={record[field.key]} />
                                            ) : field.key === 'transferNo' ? (
                                                <span className="font-black" style={{ color: theme.primaryColor }}>#{record[field.key]}</span>
                                            ) : field.key === 'fromBranch' ? (
                                                record.fromBranch?.name || '-'
                                            ) : field.key === 'toBranch' ? (
                                                record.toBranch?.name || '-'
                                            ) : field.type === 'number' ? (
                                                <span className="tabular-nums">{formatValue(record[field.key], 'number')}</span>
                                            ) : (
                                                formatValue(record[field.key], field.type)
                                            )}
                                        </td>
                                    ))}
                                    <td className="px-6 py-4 text-center">
                                        <button
                                            onClick={() => setSelectedRecord(record)}
                                            className="p-2 bg-slate-50 rounded-lg text-slate-400 hover:bg-blue-50 hover:text-blue-500 transition-all active:scale-95"
                                        >
                                            <FiEye size={16} />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {/* Pagination */}
                <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-between items-center">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                        Showing {data.length} of {total} Records
                    </p>
                    <div className="flex items-center gap-2">
                        <button
                            disabled={page === 1}
                            onClick={() => setPage(p => p - 1)}
                            className="p-2 bg-white border border-slate-200 rounded-lg text-slate-400 hover:text-blue-500 disabled:opacity-30 transition-all"
                        >
                            <FiArrowLeft size={16} />
                        </button>
                        <span className="text-xs font-black text-slate-900 tabular-nums px-2">{page} / {pages}</span>
                        <button
                            disabled={page === pages}
                            onClick={() => setPage(p => p + 1)}
                            className="p-2 bg-white border border-slate-200 rounded-lg text-slate-400 hover:text-blue-500 disabled:opacity-30 transition-all"
                        >
                            <FiArrowRight size={16} />
                        </button>
                    </div>
                </div>
            </div>

            {/* ── Detail Modal ── */}
            {selectedRecord && (
                <div
                    className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm"
                    onClick={() => setSelectedRecord(null)}
                >
                    <div
                        className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden"
                        style={{ animation: 'fadeIn 0.2s ease-out' }}
                        onClick={e => e.stopPropagation()}
                    >
                        <div className="p-8 border-b border-slate-100 flex justify-between items-center">
                            <div>
                                <p className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: theme.primaryColor }}>Record Deep Dive</p>
                                <h3 className="text-xl font-black text-slate-900 flex items-center gap-2">
                                    Transfer #{selectedRecord.transferNo}
                                    <StatusBadge status={selectedRecord.status} />
                                </h3>
                            </div>
                            <button
                                onClick={() => setSelectedRecord(null)}
                                className="w-10 h-10 rounded-full bg-slate-50 flex items-center justify-center text-slate-400 hover:bg-rose-50 hover:text-rose-500 transition-all"
                            >
                                <FiX size={20} />
                            </button>
                        </div>

                        <div className="p-8 grid grid-cols-2 gap-8">
                            <div className="space-y-4">
                                <div>
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">Source Branch</label>
                                    <p className="text-sm font-bold text-slate-800">{selectedRecord.fromBranch?.name || '-'}</p>
                                </div>
                                <div>
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">Created Date</label>
                                    <p className="text-sm font-bold text-slate-800">{selectedRecord.createdAt ? new Date(selectedRecord.createdAt).toLocaleString() : '-'}</p>
                                </div>
                                <div>
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">Remarks</label>
                                    <p className="text-sm text-slate-600 font-medium italic">{selectedRecord.remarks || 'No remarks provided'}</p>
                                </div>
                            </div>
                            <div className="space-y-4">
                                <div>
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">Destination Branch</label>
                                    <p className="text-sm font-bold text-slate-800">{selectedRecord.toBranch?.name || '-'}</p>
                                </div>
                                <div>
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">Total Valuation</label>
                                    <p className="text-lg font-black" style={{ color: theme.primaryColor }}>
                                        {theme.companyProfile?.currencySymbol || '₹'}{formatValue(selectedRecord.totalValue, 'number')}
                                    </p>
                                </div>
                                <div>
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">Net Weight</label>
                                    <p className="text-sm font-black text-slate-800">{selectedRecord.totalNetWt || '0'}g</p>
                                </div>
                            </div>
                        </div>

                        <div className="px-8 py-6 bg-slate-900 flex justify-between items-center text-white">
                            <div className="flex items-center gap-4">
                                <div className="text-center">
                                    <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest">Gross Wt</p>
                                    <p className="text-sm font-bold tabular-nums">{selectedRecord.totalGrossWt || '0'}g</p>
                                </div>
                                <div className="w-[1px] h-8 bg-slate-800" />
                                <div className="text-center">
                                    <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest">Stone Wt</p>
                                    <p className="text-sm font-bold tabular-nums">{selectedRecord.totalStoneWt || '0'}g</p>
                                </div>
                            </div>
                            <button
                                onClick={() => setSelectedRecord(null)}
                                className="px-6 py-2 bg-slate-800 text-white rounded-xl font-bold text-xs hover:bg-slate-700 transition-all"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <style jsx>{`
                @keyframes fadeIn {
                    from { opacity: 0; transform: scale(0.96); }
                    to   { opacity: 1; transform: scale(1); }
                }
            `}</style>
        </div>
    );
}
