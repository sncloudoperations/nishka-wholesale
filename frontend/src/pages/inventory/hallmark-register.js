import { useState, useEffect } from 'react';
import api from '@/lib/api';
import {
    FiSearch, FiFilter, FiRefreshCw,
    FiCheckCircle, FiClock, FiFileText
} from 'react-icons/fi';
import { useTheme } from '@/context/ThemeContext';
import Head from 'next/head';

export default function HallmarkRegister() {
    const { theme } = useTheme();
    const [issues, setIssues] = useState([]);
    const [loading, setLoading] = useState(true);

    // Filters
    const [statusFilter, setStatusFilter] = useState('');
    const [searchQuery, setSearchQuery] = useState('');

    const fetchIssues = async () => {
        setLoading(true);
        try {
            const { data } = await api.get('/hallmark/issues', {
                params: {
                    status: statusFilter || undefined,
                    search: searchQuery || undefined
                }
            });
            setIssues(data.issues || []);
        } catch (error) {
            console.error('Failed to fetch hallmark register:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchIssues();
    }, [statusFilter]);

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        fetchIssues();
    };

    const getStatusStyle = (status) => {
        switch (status) {
            case 'COMPLETED': return 'bg-emerald-100 text-emerald-700 border-emerald-200';
            case 'ISSUED': return 'bg-amber-100 text-amber-700 border-amber-200';
            case 'PARTIALLY_RECEIVED': return 'bg-blue-100 text-blue-700 border-blue-200';
            case 'CANCELLED': return 'bg-red-100 text-red-700 border-red-200';
            default: return 'bg-slate-100 text-slate-700 border-slate-200';
        }
    };

    return (
        <div className="min-h-screen bg-slate-50/50 pb-20">
            <Head>
                <title>Hallmark Register | {theme.companyProfile?.companyName}</title>
            </Head>

            {/* Header */}
            <div className="bg-white border-b border-slate-200 px-6 py-4 sticky top-0 z-30">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-lg font-black text-slate-800 tracking-tight">Hallmark Tracking Register</h1>
                        <p className="text-[10px] text-slate-400 font-medium uppercase tracking-widest">Monitor assaying center outward and inward jobs</p>
                    </div>
                </div>
            </div>

            <div className="max-w-[1500px] mx-auto p-6 space-y-6">
                {/* Search & Filters */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 flex flex-col md:flex-row gap-4 items-center justify-between">
                    <form onSubmit={handleSearchSubmit} className="relative w-full md:w-96">
                        <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                        <input
                            type="text"
                            placeholder="Search Voucher No..."
                            className="w-full pl-10 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-200 focus:bg-white transition-all font-bold"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </form>

                    <div className="flex items-center gap-3 w-full md:w-auto">
                        <div className="relative">
                            <FiFilter className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                            <select
                                className="pl-9 pr-8 py-2 text-xs font-black uppercase tracking-wider bg-slate-50 border border-slate-200 rounded-xl appearance-none focus:outline-none focus:ring-2 focus:ring-slate-200 cursor-pointer"
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value)}
                            >
                                <option value="">ALL STATUSES</option>
                                <option value="ISSUED">PENDING / ISSUED</option>
                                <option value="PARTIALLY_RECEIVED">PARTIAL</option>
                                <option value="COMPLETED">COMPLETED</option>
                            </select>
                        </div>
                        <button
                            onClick={fetchIssues}
                            className="p-2.5 rounded-xl bg-slate-100 text-slate-500 hover:bg-slate-200 transition-colors"
                            title="Refresh"
                        >
                            <FiRefreshCw size={16} className={loading ? 'animate-spin' : ''} />
                        </button>
                    </div>
                </div>

                {/* Table */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left whitespace-nowrap">
                            <thead>
                                <tr className="border-b border-slate-200 text-[10px] font-black text-slate-400 uppercase tracking-widest bg-slate-50/80">
                                    <th className="p-4 pl-6">Voucher No</th>
                                    <th className="p-4">Date & Expected</th>
                                    <th className="p-4">Assaying Center</th>
                                    <th className="p-4 text-center">Total Items</th>
                                    <th className="p-4 text-right">Gross Wt</th>
                                    <th className="p-4 text-right">Net Wt</th>
                                    <th className="p-4 text-center">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {loading && issues.length === 0 ? (
                                    <tr>
                                        <td colSpan="7" className="p-8 text-center text-slate-400 text-sm font-bold animate-pulse">
                                            Loading records...
                                        </td>
                                    </tr>
                                ) : issues.length === 0 ? (
                                    <tr>
                                        <td colSpan="7" className="p-12 text-center text-slate-400">
                                            <FiFileText size={48} className="mx-auto mb-4 opacity-20" />
                                            <div className="text-sm font-bold">No Records Found</div>
                                            <div className="text-xs mt-1">Try adjusting your filters</div>
                                        </td>
                                    </tr>
                                ) : (
                                    issues.map((issue) => (
                                        <tr key={issue.id} className="hover:bg-slate-50/50 transition-colors">
                                            <td className="p-4 pl-6">
                                                <div className="text-sm font-black font-mono" style={{ color: theme.primaryColor }}>
                                                    {issue.issueNo}
                                                </div>
                                                <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-1">
                                                    By {issue.issuedBy?.username}
                                                </div>
                                            </td>
                                            <td className="p-4">
                                                <div className="text-xs font-bold text-slate-700">Out: {new Date(issue.issueDate).toLocaleDateString()}</div>
                                                {issue.expectedReturnDate && (
                                                    <div className="text-[10px] text-slate-400 font-bold mt-1 flex items-center gap-1">
                                                        <FiClock size={10} /> Exp: {new Date(issue.expectedReturnDate).toLocaleDateString()}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="p-4">
                                                <div className="text-xs font-bold text-slate-800">{issue.supplier?.name}</div>
                                                <div className="text-[10px] text-slate-500 uppercase tracking-widest mt-1">
                                                    {issue.supplier?.state || 'Local'}
                                                </div>
                                            </td>
                                            <td className="p-4 text-center">
                                                <span className="inline-block px-3 py-1 bg-slate-100 rounded-lg text-xs font-black text-slate-700">
                                                    {issue.totalPieces} PCs
                                                </span>
                                            </td>
                                            <td className="p-4 text-right font-mono text-xs font-bold text-slate-700">
                                                {parseFloat(issue.totalGrossWt).toFixed(3)}g
                                            </td>
                                            <td className="p-4 text-right font-mono text-xs font-bold text-slate-700">
                                                {parseFloat(issue.totalNetWt).toFixed(3)}g
                                            </td>
                                            <td className="p-4 text-center">
                                                <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-[10px] font-black uppercase tracking-wider ${getStatusStyle(issue.status)}`}>
                                                    {issue.status === 'COMPLETED' ? <FiCheckCircle size={12} /> : <FiClock size={12} />}
                                                    {issue.status}
                                                </span>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
}
