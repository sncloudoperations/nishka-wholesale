import { useState, useEffect } from 'react';
import api from '@/lib/api';
import {
    FiSearch, FiCalendar, FiFilter, FiClock, FiCheckCircle,
    FiXCircle, FiAlertCircle, FiRefreshCw, FiChevronLeft, FiFileText,
    FiUser, FiShield, FiKey, FiActivity, FiTruck, FiPackage, FiX
} from 'react-icons/fi';
import { MdEditNote, MdOutlineVpnKey } from 'react-icons/md';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'react-toastify';
import Link from 'next/link';
import moment from 'moment';
import { useTheme } from '@/context/ThemeContext';

const STATUS_OPTIONS = [
    { label: 'All', value: 'ALL' },
    { label: 'Pending', value: 'PENDING' },
    { label: 'Approved/Verified', value: 'APPROVED' }, // Shared label
    { label: 'Rejected', value: 'REJECTED' },
    { label: 'Consumed', value: 'CONSUMED' },
    { label: 'Cancelled', value: 'CANCELLED' },
];

const STATUS_BADGE = {
    PENDING: { key: 'warning', icon: FiAlertCircle },
    APPROVED: { key: 'success', icon: FiCheckCircle },
    VERIFIED: { key: 'success', icon: FiCheckCircle },
    REJECTED: { key: 'danger', icon: FiXCircle },
    CONSUMED: { key: 'textSecondary', icon: FiCheckCircle },
    EXPIRED: { key: 'textSecondary', icon: FiClock },
    CANCELLED: { key: 'danger', icon: FiXCircle },
};

const TABS = [
    { id: 'EDITS', label: 'Invoice Edits', icon: FiFileText },
    { id: 'OTPS', label: 'Voucher OTPs', icon: FiKey },
    { id: 'ONLINE_SALE', label: 'Online Sale', icon: FiActivity },
];

export default function ApprovalHistory() {
    const { theme } = useTheme();
    const [activeTab, setActiveTab] = useState('EDITS');
    const [records, setRecords] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedRecord, setSelectedRecord] = useState(null);
    const [showLifecycle, setShowLifecycle] = useState(false);
    const [filters, setFilters] = useState({
        status: 'ALL',
        dateFrom: '',
        dateTo: '',
        search: ''
    });

    useEffect(() => {
        fetchHistory();
    }, [activeTab]);

    const fetchHistory = async (overrideFilters) => {
        setLoading(true);
        try {
            const f = overrideFilters || filters;
            const params = new URLSearchParams();
            
            // Map 'APPROVED' filter to 'VERIFIED' if in OTPS tab
            let statusFilter = f.status;
            if (activeTab === 'OTPS' && statusFilter === 'APPROVED') {
                params.append('status', 'VERIFIED');
            } else if (statusFilter && statusFilter !== 'ALL') {
                params.append('status', statusFilter);
            }

            if (f.dateFrom) params.append('dateFrom', f.dateFrom);
            if (f.dateTo) params.append('dateTo', f.dateTo);
            if (f.search) params.append('search', f.search);

            let endpoint = '';
            if (activeTab === 'OTPS') {
                endpoint = '/new-pos/sales/otp-approval-history';
            } else if (activeTab === 'ONLINE_SALE') {
                endpoint = '/online-sales/cancel-approval-history';
            } else {
                endpoint = '/sales/approval-history';
            }

            const { data } = await api.get(`${endpoint}?${params.toString()}`);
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
        const color = theme[cfg.key] || theme.primaryColor;
        
        return (
            <span 
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border"
                style={{ 
                    backgroundColor: `${color}15`, 
                    color: color, 
                    borderColor: `${color}30` 
                }}
            >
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
                                <MdEditNote style={{ color: theme.primaryColor }} size={26} />
                                Approval History
                            </h1>
                            <p className="text-slate-500 text-xs font-bold uppercase tracking-widest mt-0.5 text-ellipsis overflow-hidden whitespace-nowrap max-w-[300px]">
                                {activeTab === 'EDITS' ? 'Invoice edit request log' : activeTab === 'OTPS' ? 'Voucher OTP approval log' : 'Online sale cancellation log'}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        {/* Tabs */}
                        <div className="bg-white p-1 rounded-2xl border border-slate-200 flex shadow-sm">
                            {TABS.map(tab => (
                                <button
                                    key={tab.id}
                                    onClick={() => setActiveTab(tab.id)}
                                    className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                                        activeTab === tab.id 
                                        ? 'text-white shadow-md' 
                                        : 'text-slate-400 hover:text-slate-600'
                                    }`}
                                    style={{
                                        backgroundColor: activeTab === tab.id ? theme.primaryColor : 'transparent',
                                        border: activeTab === tab.id ? 'none' : `1px solid ${theme.primaryColor}20`
                                    }}
                                >
                                    <tab.icon size={14} />
                                    {tab.label}
                                </button>
                            ))}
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
                </div>

                {/* Filters */}
                <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200 mb-6 transition-all">
                    <div className="grid grid-cols-1 md:grid-cols-5 gap-4 items-end">

                        {/* Search */}
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                                <FiSearch size={10} /> {activeTab === 'EDITS' ? 'Invoice No.' : 'Customer / ID'}
                            </label>
                            <input
                                type="text"
                                name="search"
                                value={filters.search}
                                onChange={handleChange}
                                placeholder={activeTab === 'EDITS' ? "Search invoice..." : activeTab === 'OTPS' ? "Search customer/vouchers..." : "Search sale no..."}
                                className="w-full bg-slate-50 border-none rounded-2xl px-4 py-2.5 text-sm font-bold transition-all placeholder:text-slate-300"
                                style={{
                                    boxShadow: `0 0 0 0px ${theme.primaryColor}20`
                                }}
                                onFocus={(e) => e.target.style.boxShadow = `0 0 0 3px ${theme.primaryColor}20`}
                                onBlur={(e) => e.target.style.boxShadow = 'none'}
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
                                className="w-full bg-slate-50 border-none rounded-2xl px-4 py-2.5 text-sm font-bold transition-all appearance-none"
                                style={{
                                    boxShadow: `0 0 0 0px ${theme.primaryColor}20`
                                }}
                                onFocus={(e) => e.target.style.boxShadow = `0 0 0 3px ${theme.primaryColor}20`}
                                onBlur={(e) => e.target.style.boxShadow = 'none'}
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
                                className="w-full bg-slate-50 border-none rounded-2xl px-4 py-2.5 text-sm font-bold transition-all"
                                style={{
                                    boxShadow: `0 0 0 0px ${theme.primaryColor}20`
                                }}
                                onFocus={(e) => e.target.style.boxShadow = `0 0 0 3px ${theme.primaryColor}20`}
                                onBlur={(e) => e.target.style.boxShadow = 'none'}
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
                                className="w-full bg-slate-50 border-none rounded-2xl px-4 py-2.5 text-sm font-bold transition-all"
                                style={{
                                    boxShadow: `0 0 0 0px ${theme.primaryColor}20`
                                }}
                                onFocus={(e) => e.target.style.boxShadow = `0 0 0 3px ${theme.primaryColor}20`}
                                onBlur={(e) => e.target.style.boxShadow = 'none'}
                            />
                        </div>

                        {/* Action Buttons */}
                        <div className="flex gap-2">
                            <button
                                onClick={() => fetchHistory()}
                                className="flex-1 text-white font-black py-2.5 rounded-2xl text-xs uppercase tracking-widest transition-all shadow-lg active:scale-95 hover:brightness-110"
                                style={{ backgroundColor: theme.primaryColor }}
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
                        // Special handling for OTPS verified vs APPROVED
                        const count = records.filter(r => {
                            if (activeTab === 'OTPS' && opt.value === 'APPROVED') return r.status === 'VERIFIED';
                            return r.status === opt.value;
                        }).length;
                        const cfg = STATUS_BADGE[opt.value === 'APPROVED' && activeTab === 'OTPS' ? 'VERIFIED' : opt.value];
                        if (!cfg) return null;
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
                <div className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden min-h-[400px]">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead className="bg-slate-50 border-b border-slate-100 uppercase text-[10px] tracking-widest font-black text-slate-400">
                                {activeTab === 'EDITS' ? (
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
                                ) : activeTab === 'ONLINE_SALE' ? (
                                    <tr>
                                        <th className="px-6 py-5">Status</th>
                                        <th className="px-6 py-5">Sale No</th>
                                        <th className="px-6 py-5">Route</th>
                                        <th className="px-6 py-5 text-center">Items</th>
                                        <th className="px-6 py-5 text-right">Value</th>
                                        <th className="px-6 py-5">
                                            <span className="flex items-center gap-1.5"><FiUser size={10} /> Requested By</span>
                                        </th>
                                        <th className="px-6 py-5">
                                            <span className="flex items-center gap-1.5"><FiShield size={10} /> Action By</span>
                                        </th>
                                        <th className="px-6 py-5">Reason</th>
                                        <th className="px-6 py-5 text-center">Lifecycle</th>
                                        <th className="px-6 py-5 text-right flex items-center justify-end gap-1.5"><FiCalendar size={10} /> Date & Time</th>
                                    </tr>
                                ) : (
                                    <tr>
                                        <th className="px-6 py-5">Status</th>
                                        <th className="px-6 py-5">Customer</th>
                                        <th className="px-6 py-5">Amount & Weight</th>
                                        <th className="px-6 py-5">Advance Rate</th>
                                        <th className="px-6 py-5">Plan & Due Date</th>
                                        <th className="px-6 py-5">
                                            <span className="flex items-center gap-1.5"><FiUser size={10} /> Requested By</span>
                                        </th>
                                        <th className="px-6 py-5">
                                            <span className="flex items-center gap-1.5"><FiShield size={10} /> Approver</span>
                                        </th>
                                        <th className="px-6 py-5">Voucher IDs</th>
                                        <th className="px-6 py-5 text-right">Requested At</th>
                                    </tr>
                                )}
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
                                                {activeTab === 'EDITS' ? <MdEditNote className="text-slate-300" size={28} /> : <MdOutlineVpnKey className="text-slate-300" size={28} />}
                                            </div>
                                            <p className="text-slate-400 font-bold italic">No {activeTab.toLowerCase()} records found</p>
                                            <p className="text-slate-300 text-xs mt-1">Try adjusting your filters</p>
                                        </td>
                                    </tr>
                                ) : records.map((rec) => (
                                    <tr 
                                        key={rec.id} 
                                        className="transition-colors group"
                                        style={{
                                            '--hover-bg': `${theme.primaryColor}08`
                                        }}
                                        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--hover-bg)'}
                                        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                                    >
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <StatusBadge status={rec.status} />
                                        </td>
                                        
                                        {activeTab === 'EDITS' ? (
                                            <>
                                                <td className="px-6 py-4">
                                                    <span 
                                                        className="font-black text-slate-800 text-xs tracking-tight transition-colors"
                                                        style={{ 
                                                            color: 'inherit',
                                                            '--hover-color': theme.primaryColor
                                                        }}
                                                    >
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
                                                        <div 
                                                            className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0"
                                                            style={{ backgroundColor: `${theme.primaryColor}15`, color: theme.primaryColor }}
                                                        >
                                                            <FiUser size={10} />
                                                        </div>
                                                        <span className="text-slate-700 font-semibold text-xs truncate max-w-[120px]">
                                                            {rec.requestedBy?.name || rec.requestedBy?.username || '—'}
                                                        </span>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center gap-2">
                                                        <div 
                                                            className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0"
                                                            style={{ backgroundColor: `${theme.primaryColor}15`, color: theme.primaryColor }}
                                                        >
                                                            <FiShield size={10} />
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
                                            </>
                                        ) : activeTab === 'ONLINE_SALE' ? (
                                            <>
                                                <td className="px-6 py-4 whitespace-nowrap">
                                                    <span 
                                                        className="font-black text-slate-800 text-xs tracking-tight transition-colors"
                                                        style={{ 
                                                            color: 'inherit',
                                                            '--hover-color': theme.primaryColor
                                                        }}
                                                    >
                                                        {rec.onlineSale?.transferNo || '—'}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="flex flex-col">
                                                        <span className="text-slate-600 font-bold text-[10px] uppercase truncate max-w-[100px]">{rec.onlineSale?.fromBranch?.name || '—'}</span>
                                                        <FiTruck size={10} className="text-slate-300 my-0.5" />
                                                        <span className="text-slate-600 font-bold text-[10px] uppercase truncate max-w-[100px]">{rec.onlineSale?.toBranch?.name || '—'}</span>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4 text-center">
                                                    <span className="bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full text-[10px] font-black mr-2">
                                                        {rec.onlineSale?._count?.items || 0}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4 text-right">
                                                    <span className="text-slate-800 font-black text-xs tracking-tight">
                                                        ₹{parseFloat(rec.onlineSale?.totalValue || 0).toLocaleString()}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center gap-2">
                                                        <div 
                                                            className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0"
                                                            style={{ backgroundColor: `${theme.primaryColor}15`, color: theme.primaryColor }}
                                                        >
                                                            <FiUser size={10} />
                                                        </div>
                                                        <span className="text-slate-700 font-semibold text-xs truncate max-w-[120px]">
                                                            {rec.requestedBy?.name || rec.requestedBy?.username || '—'}
                                                        </span>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center gap-2">
                                                        <div 
                                                            className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0"
                                                            style={{ backgroundColor: `${theme.primaryColor}15`, color: theme.primaryColor }}
                                                        >
                                                            <FiShield size={10} />
                                                        </div>
                                                        <span className="text-slate-700 font-semibold text-xs truncate max-w-[120px]">
                                                            {rec.admin?.name || rec.admin?.username || 'Pending'}
                                                        </span>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4 max-w-[150px]">
                                                    <p className="text-slate-500 text-[10px] leading-relaxed line-clamp-2 italic">
                                                        {rec.reason || <span className="not-italic text-slate-300">No reason</span>}
                                                    </p>
                                                </td>
                                                <td className="px-6 py-4 text-center">
                                                    <button 
                                                        onClick={() => {
                                                            setSelectedRecord(rec);
                                                            setShowLifecycle(true);
                                                        }}
                                                        className="p-2 rounded-xl bg-slate-50 text-slate-400 transition-all active:scale-90 shadow-sm border border-slate-100"
                                                        style={{
                                                            '--hover-bg': theme.primaryColor,
                                                            '--hover-text': '#ffffff'
                                                        }}
                                                        onMouseEnter={(e) => {
                                                            e.currentTarget.style.backgroundColor = 'var(--hover-bg)';
                                                            e.currentTarget.style.color = 'var(--hover-text)';
                                                        }}
                                                        onMouseLeave={(e) => {
                                                            e.currentTarget.style.backgroundColor = '';
                                                            e.currentTarget.style.color = '';
                                                        }}
                                                        title="View Lifecycle"
                                                    >
                                                        <FiActivity size={14} />
                                                    </button>
                                                </td>
                                            </>
                                        ) : (
                                            <>
                                                <td className="px-6 py-4">
                                                    <span className="text-slate-800 font-black text-xs">
                                                        {rec.customer?.name || 'Walk-in'}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="flex flex-col">
                                                        <span className="text-slate-800 font-black text-xs">₹{parseFloat(rec.amount || 0).toLocaleString()}</span>
                                                        <span className="text-slate-400 text-[10px] font-bold uppercase tracking-tight">{parseFloat(rec.weight || 0).toFixed(3)}g</span>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <span className="text-slate-800 font-black text-xs">
                                                        {rec.metalRate ? `₹${parseFloat(rec.metalRate).toLocaleString()}` : '—'}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="flex flex-col">
                                                        <span 
                                                            className="font-black text-xs truncate max-w-[100px]"
                                                            style={{ color: theme.primaryColor }}
                                                        >
                                                            {rec.planName || '—'}
                                                        </span>
                                                        <span 
                                                            className="text-[10px] font-bold"
                                                            style={{ color: theme.danger }}
                                                        >
                                                            {rec.dueDate ? moment(rec.dueDate).format('DD/MM/YYYY') : '—'}
                                                        </span>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center gap-2">
                                                        <div 
                                                            className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0"
                                                            style={{ backgroundColor: `${theme.primaryColor}15`, color: theme.primaryColor }}
                                                        >
                                                            <FiUser size={10} />
                                                        </div>
                                                        <span className="text-slate-700 font-semibold text-xs truncate max-w-[120px]">
                                                            {rec.requestedBy?.name || rec.requestedBy?.username || '—'}
                                                        </span>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center gap-2">
                                                        <div 
                                                            className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0"
                                                            style={{ backgroundColor: `${theme.success}15`, color: theme.success }}
                                                        >
                                                            <FiShield size={10} />
                                                        </div>
                                                        <span className="text-slate-700 font-semibold text-xs truncate max-w-[120px]">
                                                            {rec.verifiedBy?.name || rec.verifiedBy?.username || <span className="text-slate-300">Pending</span>}
                                                        </span>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4 max-w-[180px]">
                                                    <p className="text-slate-500 text-[10px] font-bold uppercase tracking-tight leading-relaxed line-clamp-2">
                                                        {rec.identifiers || <span className="text-slate-300">No IDs</span>}
                                                    </p>
                                                </td>
                                            </>
                                        )}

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
                    {!loading && records.length > 0 && (
                        <div className="px-6 py-4 border-t border-slate-100 flex justify-between items-center bg-slate-50/50">
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                Showing {records.length} {activeTab.toLowerCase()} record{records.length !== 1 ? 's' : ''}
                            </p>
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-green-400 inline-block"></span>
                                Live Data
                            </p>
                        </div>
                    )}
                </div>
            </div>

            {/* Lifecycle Modal */}
            <AnimatePresence>
                {showLifecycle && selectedRecord && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 h-screen overflow-y-auto">
                        <motion.div 
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-lg overflow-hidden flex flex-col my-auto"
                        >
                            <div className="px-8 py-6 border-b border-slate-100 flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div 
                                        className="w-10 h-10 rounded-2xl flex items-center justify-center"
                                        style={{ backgroundColor: `${theme.primaryColor}15`, color: theme.primaryColor }}
                                    >
                                        <FiActivity size={20} />
                                    </div>
                                    <div>
                                        <h3 className="font-black text-slate-800 text-lg tracking-tight">Sale Lifecycle</h3>
                                        <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest">{selectedRecord.onlineSale?.transferNo || 'UNTRACKED'}</p>
                                    </div>
                                </div>
                                <button 
                                    onClick={() => {
                                        setShowLifecycle(false);
                                        setSelectedRecord(null);
                                    }}
                                    className="p-2.5 rounded-2xl bg-slate-50 text-slate-400 hover:bg-slate-100 transition-all"
                                >
                                    <FiX size={18} />
                                </button>
                            </div>

                            <div className="p-8">
                                <div className="relative">
                                    {(() => {
                                        const sale = selectedRecord.onlineSale || {};
                                        const steps = [
                                            { 
                                                label: 'Order Created', 
                                                time: sale.createdAt, 
                                                user: sale.createdBy?.name || sale.createdBy?.username,
                                                icon: FiPackage,
                                                color: 'bg-blue-50 text-blue-600'
                                            },
                                            ...(sale.approvedAt ? [{
                                                label: 'Order Approved',
                                                time: sale.approvedAt,
                                                user: sale.approvedBy?.name || sale.approvedBy?.username,
                                                icon: FiCheckCircle,
                                                color: 'bg-emerald-50 text-emerald-600'
                                            }] : []),
                                            ...(sale.dispatchedAt ? [{
                                                label: 'Dispatched',
                                                time: sale.dispatchedAt,
                                                user: sale.dispatchedBy?.name || sale.dispatchedBy?.username,
                                                icon: FiTruck,
                                                color: 'bg-indigo-50 text-indigo-600'
                                            }] : []),
                                            {
                                                label: 'Cancellation Requested',
                                                time: selectedRecord.createdAt,
                                                user: selectedRecord.requestedBy?.name || selectedRecord.requestedBy?.username,
                                                icon: FiAlertCircle,
                                                style: { backgroundColor: `${theme.warning}15`, color: theme.warning },
                                                note: selectedRecord.reason
                                            },
                                            ...(selectedRecord.status !== 'PENDING' ? [{
                                                label: selectedRecord.status === 'APPROVED' ? 'Cancellation Approved' : 'Cancellation Rejected',
                                                time: selectedRecord.updatedAt,
                                                user: selectedRecord.admin?.name || selectedRecord.admin?.username,
                                                icon: selectedRecord.status === 'APPROVED' ? FiCheckCircle : FiXCircle,
                                                color: selectedRecord.status === 'APPROVED' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-50 text-red-600',
                                                note: selectedRecord.adminNote
                                            }] : []),
                                            ...(sale.receivedAt ? [{
                                                label: 'Received',
                                                time: sale.receivedAt,
                                                user: sale.receivedBy?.name || sale.receivedBy?.username,
                                                icon: FiPackage,
                                                color: 'bg-green-50 text-green-600'
                                            }] : [])
                                        ].sort((a, b) => new Date(a.time) - new Date(b.time));

                                        return steps.map((step, idx) => (
                                            <div key={idx} className="flex gap-4">
                                                <div className="flex flex-col items-center">
                                                    <div 
                                                        className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${step.color || ''}`}
                                                        style={step.style}
                                                    >
                                                        <step.icon size={16} />
                                                    </div>
                                                    {idx < steps.length - 1 && (
                                                        <div className="w-0.5 h-10 bg-slate-100" />
                                                    )}
                                                </div>
                                                <div className="pb-8 flex-1">
                                                    <p className="text-sm font-black text-slate-800">{step.label}</p>
                                                    <div className="flex flex-col gap-0.5 mt-1">
                                                        <span className="text-[10px] text-slate-500 font-bold flex items-center gap-1">
                                                            <FiUser size={10} /> {step.user || '—'}
                                                        </span>
                                                        <span className="text-[10px] text-slate-400 font-mono flex items-center gap-1">
                                                            <FiClock size={10} /> {moment(step.time).format('DD MMM, hh:mm A')}
                                                        </span>
                                                        {step.note && (
                                                            <p className="mt-2 text-[10px] bg-slate-50 p-2 rounded-lg border border-slate-100 text-slate-500 italic">
                                                                "{step.note}"
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        ));
                                    })()}
                                </div>
                            </div>

                            <div className="p-6 bg-slate-50/50 border-t border-slate-100 flex justify-end">
                                <button 
                                    onClick={() => {
                                        setShowLifecycle(false);
                                        setSelectedRecord(null);
                                    }}
                                    className="px-6 py-2 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:brightness-110 transition-all"
                                    style={{ backgroundColor: theme.primaryColor }}
                                >
                                    Close
                                </button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </motion.div>
    );
}
