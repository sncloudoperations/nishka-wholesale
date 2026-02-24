import { useState, useEffect } from 'react';
import api from '@/lib/api';
import {
    FiSearch, FiCalendar, FiFilter, FiClock, FiCheckCircle,
    FiXCircle, FiAlertCircle, FiRefreshCw, FiChevronLeft, FiFileText,
    FiUser, FiShield
} from 'react-icons/fi';
import { MdEditNote } from 'react-icons/md';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'react-toastify';
import Link from 'next/link';
import moment from 'moment';

const STATUS_OPTIONS = [
    { label: 'All', value: 'ALL' },
    { label: 'Pending', value: 'PENDING' },
    { label: 'Approved', value: 'APPROVED' },
    { label: 'Rejected', value: 'REJECTED' },
    { label: 'Consumed', value: 'CONSUMED' },
];

const STATUS_BADGE = {
    PENDING: { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200', icon: FiAlertCircle },
    APPROVED: { bg: 'bg-green-50', text: 'text-green-700', border: 'border-green-200', icon: FiCheckCircle },
    REJECTED: { bg: 'bg-red-50', text: 'text-red-700', border: 'border-red-200', icon: FiXCircle },
    CONSUMED: { bg: 'bg-slate-50', text: 'text-slate-600', border: 'border-slate-200', icon: FiCheckCircle },
};

export default function ApprovalHistory() {
    const [records, setRecords] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filters, setFilters] = useState({
        status: 'ALL',
        dateFrom: '',
        dateTo: '',
        search: ''
    });

    useEffect(() => {
        fetchHistory();
    }, []);

    const fetchHistory = async (override) => {
        setLoading(true);
        try {
            const f = override || filters;
            const params = new URLSearchParams();
            if (f.status && f.status !== 'ALL') params.append('status', f.status);
            if (f.dateFrom) params.append('dateFrom', f.dateFrom);
            if (f.dateTo) params.append('dateTo', f.dateTo);
            if (f.search) params.append('search', f.search);
            const { data } = await api.get(`/sales/approval-history?${params.toString()}`);
            setRecords(data);
        } catch (err) {
            console.error(err);
            toast.error('Failed to fetch approval history');
        } finally {
            setLoading(false);
        }
    };

    const handleChange = (e) => {
        setFilters(prev => ({ ...prev, [e.target.name]: e.target.value }));
    };

    const handleClear = () => {
        const cleared = { status: 'ALL', dateFrom: '', dateTo: '', search: '' };
        setFilters(cleared);
        fetchHistory(cleared);
    };

    const StatusBadge = ({ status }) => {
        const cfg = STATUS_BADGE[status] || STATUS_BADGE.CONSUMED;
        const Icon = cfg.icon;
        return (
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border ${cfg.bg} ${cfg.text} ${cfg.border}`}>
                <Icon size={10} />
                {status}
            </span>
        );
    };

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="p-6 min-h-screen bg-slate-50"
        >
            <div className="max-w-7xl mx-auto">

                {/* Page Header */}
                <div className="flex justify-between items-center mb-8">
                    <div className="flex items-center gap-4">
                        <Link href="/settings/theme">
                            <button className="p-2 hover:bg-white rounded-xl border border-transparent hover:border-slate-200 transition-all text-slate-400 hover:text-slate-600">
                                <FiChevronLeft size={20} />
                            </button>
                        </Link>
                        <div>
                            <h1 className="text-2xl font-black text-slate-800 tracking-tight flex items-center gap-2">
                                <MdEditNote className="text-amber-500" size={26} />
                                Approval History
                            </h1>
                            <p className="text-slate-500 text-xs font-bold uppercase tracking-widest mt-0.5">
                                Invoice edit request log
                            </p>
                        </div>
                    </div>

                    <button
                        onClick={() => fetchHistory()}
                        disabled={loading}
                        className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-xl text-slate-600 font-bold text-sm hover:shadow-sm transition-all active:scale-95 disabled:opacity-50"
                    >
                        <FiRefreshCw className={loading ? 'animate-spin' : ''} size={15} />
                        Refresh
                    </button>
                </div>

                {/* Filters */}
                <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200 mb-6">
                    <div className="grid grid-cols-1 md:grid-cols-5 gap-4 items-end">

                        {/* Invoice Search */}
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                                <FiSearch size={10} /> Invoice No.
                            </label>
                            <input
                                type="text"
                                name="search"
                                value={filters.search}
                                onChange={handleChange}
                                placeholder="Search invoice..."
                                className="w-full bg-slate-50 border-none rounded-2xl px-4 py-2.5 text-sm font-bold focus:ring-2 focus:ring-amber-400/20 transition-all"
                            />
                        </div>

                        {/* Status Filter */}
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                                <FiFilter size={10} /> Status
                            </label>
                            <select
                                name="status"
                                value={filters.status}
                                onChange={handleChange}
                                className="w-full bg-slate-50 border-none rounded-2xl px-4 py-2.5 text-sm font-bold focus:ring-2 focus:ring-amber-400/20 transition-all appearance-none"
                            >
                                {STATUS_OPTIONS.map(opt => (
                                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                                ))}
                            </select>
                        </div>

                        {/* Date From */}
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                                <FiCalendar size={10} /> From Date
                            </label>
                            <input
                                type="date"
                                name="dateFrom"
                                value={filters.dateFrom}
                                onChange={handleChange}
                                className="w-full bg-slate-50 border-none rounded-2xl px-4 py-2.5 text-sm font-bold focus:ring-2 focus:ring-amber-400/20 transition-all"
                            />
                        </div>

                        {/* Date To */}
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                                <FiCalendar size={10} /> To Date
                            </label>
                            <input
                                type="date"
                                name="dateTo"
                                value={filters.dateTo}
                                onChange={handleChange}
                                className="w-full bg-slate-50 border-none rounded-2xl px-4 py-2.5 text-sm font-bold focus:ring-2 focus:ring-amber-400/20 transition-all"
                            />
                        </div>

                        {/* Action Buttons */}
                        <div className="flex gap-2">
                            <button
                                onClick={() => fetchHistory()}
                                className="flex-1 bg-slate-900 text-white font-black py-2.5 rounded-2xl text-xs uppercase tracking-widest hover:bg-black transition-all shadow-lg active:scale-95"
                            >
                                Apply
                            </button>
                            <button
                                onClick={handleClear}
                                className="p-2.5 border border-slate-200 rounded-2xl text-slate-400 hover:text-slate-600 hover:bg-slate-50 transition-all"
                                title="Clear Filters"
                            >
                                <FiFilter size={18} />
                            </button>
                        </div>
                    </div>
                </div>

                {/* Summary Pills */}
                <div className="flex gap-3 mb-5 flex-wrap">
                    {STATUS_OPTIONS.filter(o => o.value !== 'ALL').map(opt => {
                        const count = records.filter(r => r.status === opt.value).length;
                        const cfg = STATUS_BADGE[opt.value];
                        return (
                            <div key={opt.value} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border ${cfg.bg} ${cfg.text} ${cfg.border}`}>
                                {opt.label}: <span className="font-black">{count}</span>
                            </div>
                        );
                    })}
                    <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 text-slate-600 border border-slate-200 ml-auto">
                        Total: <span className="font-black">{records.length}</span>
                    </div>
                </div>

                {/* History Table */}
                <div className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead className="bg-slate-50 border-b border-slate-100 uppercase text-[10px] tracking-widest font-black text-slate-400">
                                <tr>
                                    <th className="px-6 py-5">Status</th>
                                    <th className="px-6 py-5">Invoice No.</th>
                                    <th className="px-6 py-5">Customer</th>
                                    <th className="px-6 py-5">
                                        <span className="flex items-center gap-1.5"><FiUser size={10} /> Requested By</span>
                                    </th>
                                    <th className="px-6 py-5">
                                        <span className="flex items-center gap-1.5"><FiShield size={10} /> Admin</span>
                                    </th>
                                    <th className="px-6 py-5">Reason</th>
                                    <th className="px-6 py-5">Admin Note</th>
                                    <th className="px-6 py-5 text-right">Date & Time</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50 text-sm">
                                {loading ? (
                                    <tr>
                                        <td colSpan="8" className="py-20 text-center">
                                            <FiRefreshCw className="animate-spin text-slate-300 mx-auto" size={32} />
                                            <p className="text-slate-400 font-bold mt-4">Loading history...</p>
                                        </td>
                                    </tr>
                                ) : records.length === 0 ? (
                                    <tr>
                                        <td colSpan="8" className="py-20 text-center">
                                            <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4 border border-slate-100">
                                                <MdEditNote className="text-slate-300" size={28} />
                                            </div>
                                            <p className="text-slate-400 font-bold italic">No approval records found</p>
                                            <p className="text-slate-300 text-xs mt-1">Try adjusting your filters</p>
                                        </td>
                                    </tr>
                                ) : records.map((rec) => (
                                    <tr key={rec.id} className="hover:bg-slate-50/60 transition-colors group">
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <StatusBadge status={rec.status} />
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className="font-black text-slate-800 text-xs tracking-tight group-hover:text-amber-600 transition-colors">
                                                {rec.sale?.invoiceNumber || '—'}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className="text-slate-600 font-semibold text-xs">
                                                {rec.sale?.customer?.name || 'Walk-in'}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-2">
                                                <div className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
                                                    <FiUser size={10} className="text-blue-500" />
                                                </div>
                                                <span className="text-slate-700 font-semibold text-xs truncate max-w-[120px]">
                                                    {rec.requestedBy?.name || rec.requestedBy?.username || '—'}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-2">
                                                <div className="w-6 h-6 rounded-full bg-purple-100 flex items-center justify-center flex-shrink-0">
                                                    <FiShield size={10} className="text-purple-500" />
                                                </div>
                                                <span className="text-slate-700 font-semibold text-xs truncate max-w-[120px]">
                                                    {rec.admin?.name || rec.admin?.username || '—'}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 max-w-[180px]">
                                            <p className="text-slate-500 text-xs leading-relaxed line-clamp-2 italic">
                                                {rec.reason || <span className="not-italic text-slate-300">No reason</span>}
                                            </p>
                                        </td>
                                        <td className="px-6 py-4 max-w-[180px]">
                                            <p className="text-slate-500 text-xs leading-relaxed line-clamp-2">
                                                {rec.adminNote || <span className="text-slate-300">—</span>}
                                            </p>
                                        </td>
                                        <td className="px-6 py-4 text-right whitespace-nowrap">
                                            <div className="flex flex-col items-end">
                                                <span className="text-slate-800 font-black text-xs">
                                                    {moment(rec.createdAt).format('DD MMM YYYY')}
                                                </span>
                                                <span className="text-slate-400 font-bold text-[10px] flex items-center gap-1 mt-0.5">
                                                    <FiClock size={9} />
                                                    {moment(rec.createdAt).format('hh:mm A')}
                                                </span>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {/* Footer */}
                    {records.length > 0 && (
                        <div className="px-6 py-4 border-t border-slate-100 flex justify-between items-center bg-slate-50/50">
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                Showing {records.length} record{records.length !== 1 ? 's' : ''}
                            </p>
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-green-400 inline-block"></span>
                                Live Data
                            </p>
                        </div>
                    )}
                </div>
            </div>
        </motion.div>
    );
}
