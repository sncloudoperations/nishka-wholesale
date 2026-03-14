import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import api from '@/lib/api';
import { useTheme } from '@/context/ThemeContext';
import { 
    FaGlobe, FaSearch, FaFilter, FaDownload, FaFileInvoiceDollar, FaCalendarAlt, 
    FaUserCircle, FaSyncAlt, FaArrowRight, FaEye
} from 'react-icons/fa';
import { toast } from 'react-toastify';

export default function TaxFreeReport() {
    const { theme } = useTheme();
    const [transactions, setTransactions] = useState([]);
    const [branches, setBranches] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filters, setFilters] = useState({
        startDate: new Date(new Date().setDate(new Date().getDate() - 30)).toISOString().split('T')[0],
        endDate: new Date().toISOString().split('T')[0],
        status: '',
        branchId: ''
    });

    useEffect(() => {
        fetchInitialData();
        fetchReport();
    }, []);

    const fetchInitialData = async () => {
        try {
            const branchRes = await api.get('/branches');
            setBranches(branchRes.data);
            if (branchRes.data.length > 0) {
                setFilters(prev => ({ ...prev, branchId: branchRes.data[0].id.toString() }));
            }
        } catch (error) {
            console.error('Fetch Branches Error:', error);
        }
    };

    const fetchReport = async () => {
        try {
            setLoading(true);
            const res = await api.get('/planet/report', { params: filters });
            setTransactions(res.data);
        } catch (error) {
            toast.error("Failed to fetch report data");
        } finally {
            setLoading(false);
        }
    };

    const handleFilterChange = (e) => {
        setFilters({ ...filters, [e.target.name]: e.target.value });
    };

    const getStatusColor = (status) => {
        switch (status) {
            case 'CREATED': return 'bg-yellow-100 text-yellow-700 border-yellow-200';
            case 'PLANET_SUBMITTED': return 'bg-blue-100 text-blue-700 border-blue-200';
            case 'REFUND_COMPLETED': return 'bg-green-100 text-green-700 border-green-200';
            case 'CANCELLED': return 'bg-red-100 text-red-700 border-red-200';
            default: return 'bg-gray-100 text-gray-700 border-gray-200';
        }
    };

    const handleExport = () => {
        // Logic to export as Excel/CSV
        toast.info("Exporting to Excel...");
    };

    return (
        <div className="min-h-screen bg-slate-50 p-4 font-sans">
            <Head>
                <title>Tax Free Detailed Report | {theme.companyProfile?.companyName}</title>
            </Head>

            {/* Header / Filter Toolbar */}
            <div className="bg-white rounded-2xl shadow-xl shadow-slate-200/50 border border-white mb-6 p-6">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                            <FaGlobe size={24} />
                        </div>
                        <div>
                            <h1 className="text-xl font-black text-slate-900 tracking-tight">Tax Free Transaction Report</h1>
                            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Compliance Audit & Refund Tracking</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 lg:flex items-end gap-3">
                        <div className="space-y-1">
                            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest ml-1">From Date</label>
                            <input 
                                type="date" 
                                name="startDate"
                                value={filters.startDate}
                                onChange={handleFilterChange}
                                className="w-full lg:w-40 bg-slate-50 border border-slate-200 rounded-xl px-4 h-10 text-xs font-bold focus:ring-2 focus:ring-primary/20 outline-none transition-all" 
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest ml-1">To Date</label>
                            <input 
                                type="date" 
                                name="endDate"
                                value={filters.endDate}
                                onChange={handleFilterChange}
                                className="w-full lg:w-40 bg-slate-50 border border-slate-200 rounded-xl px-4 h-10 text-xs font-bold focus:ring-2 focus:ring-primary/20 outline-none transition-all" 
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest ml-1">Branch</label>
                            <select 
                                name="branchId"
                                value={filters.branchId}
                                onChange={handleFilterChange}
                                className="w-full lg:w-40 bg-slate-50 border border-slate-200 rounded-xl px-4 h-10 text-xs font-bold focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                            >
                                <option value="">All Branches</option>
                                {branches.map(b => (
                                    <option key={b.id} value={b.id}>{b.name}</option>
                                ))}
                            </select>
                        </div>
                        <div className="space-y-1">
                            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest ml-1">Status</label>
                            <select 
                                name="status"
                                value={filters.status}
                                onChange={handleFilterChange}
                                className="w-full lg:w-40 bg-slate-50 border border-slate-200 rounded-xl px-4 h-10 text-xs font-bold focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                            >
                                <option value="">All Statuses</option>
                                <option value="CREATED">Created (Pending)</option>
                                <option value="PLANET_SUBMITTED">Submitted to Planet</option>
                                <option value="REFUND_COMPLETED">Refund Completed</option>
                                <option value="CANCELLED">Cancelled</option>
                            </select>
                        </div>
                        <div className="flex gap-2">
                            <button 
                                onClick={fetchReport}
                                className="bg-primary text-white p-3 rounded-xl hover:bg-primary-dark transition-all shadow-lg shadow-primary/20"
                                title="Run Report"
                            >
                                <FaSearch />
                            </button>
                            <button 
                                onClick={handleExport}
                                className="bg-emerald-500 text-white p-3 rounded-xl hover:bg-emerald-600 transition-all shadow-lg shadow-emerald-500/20"
                                title="Export to Excel"
                            >
                                <FaDownload />
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Main Report Table */}
            <div className="bg-white rounded-2xl shadow-xl shadow-slate-200/50 border border-white overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-[11px] text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50/50 border-b border-slate-100 text-slate-400 font-black uppercase tracking-widest">
                                <td className="px-5 py-4 w-12 text-center">#</td>
                                <td className="px-5 py-4">Transaction Details</td>
                                <td className="px-5 py-4">Tourist Info</td>
                                <td className="px-5 py-4 text-right">Invoice Sum</td>
                                <td className="px-5 py-4 text-right">VAT Amount</td>
                                <td className="px-5 py-4 text-right">Refund Value</td>
                                <td className="px-5 py-4 text-center">Status</td>
                                <td className="px-5 py-4">Planet Reference</td>
                                <td className="px-5 py-4 text-right">Date</td>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                            {loading ? (
                                <tr>
                                    <td colSpan="9" className="px-5 py-20 text-center text-slate-300 font-bold uppercase tracking-[0.2em]">
                                        Generating Report...
                                    </td>
                                </tr>
                            ) : transactions.length === 0 ? (
                                <tr>
                                    <td colSpan="9" className="px-5 py-20 text-center text-slate-300 font-bold uppercase tracking-[0.2em]">
                                        No Data Found for Selected Range
                                    </td>
                                </tr>
                            ) : transactions.map((tx, idx) => (
                                <tr key={tx.id} className="hover:bg-slate-50/50 transition-colors group">
                                    <td className="px-5 py-4 text-center text-slate-300 font-mono">{idx + 1}</td>
                                    <td className="px-5 py-4">
                                        <div className="font-black text-slate-900">{tx.sale?.invoiceNumber || 'N/A'}</div>
                                        <div className="text-[9px] text-slate-400 font-bold">SALE_ID: {tx.invoiceId}</div>
                                    </td>
                                    <td className="px-5 py-4">
                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-primary font-black">
                                                {tx.tourist?.fullName?.[0]}
                                            </div>
                                            <div>
                                                <div className="font-bold text-slate-700">{tx.tourist?.fullName}</div>
                                                <div className="text-[10px] text-primary flex items-center gap-1 font-black">
                                                    <FaGlobe size={9} /> {tx.tourist?.nationality}
                                                </div>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-5 py-4 text-right font-mono font-bold text-slate-900">
                                        ₹{parseFloat(tx.totalAmount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                    </td>
                                    <td className="px-5 py-4 text-right font-mono font-bold text-emerald-600">
                                        ₹{parseFloat(tx.vatAmount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                    </td>
                                    <td className="px-5 py-4 text-right font-mono font-black text-primary bg-primary/5">
                                        ₹{parseFloat(tx.refundEligibleAmount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                    </td>
                                    <td className="px-5 py-4 text-center">
                                        <span className={`px-2 py-1 rounded-full text-[8px] font-black uppercase tracking-tighter border ${getStatusColor(tx.status)}`}>
                                            {tx.status.replace(/_/g, ' ')}
                                        </span>
                                    </td>
                                    <td className="px-5 py-4">
                                        <div className="font-mono font-black text-slate-900 bg-slate-100 px-2 py-1 rounded border border-slate-200">
                                            {tx.planetReferenceNumber || 'PENDING'}
                                        </div>
                                    </td>
                                    <td className="px-5 py-4 text-right text-slate-400 font-bold">
                                        {new Date(tx.createdAt).toLocaleDateString()}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                        {!loading && transactions.length > 0 && (
                            <tfoot className="bg-slate-900 text-white font-bold">
                                <tr>
                                    <td colSpan="3" className="px-5 py-4 uppercase tracking-widest text-center text-[10px]">Grand Totals</td>
                                    <td className="px-5 py-4 text-right font-mono">
                                        ₹{transactions.reduce((s, t) => s + parseFloat(t.totalAmount), 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                    </td>
                                    <td className="px-5 py-4 text-right font-mono text-emerald-400">
                                        ₹{transactions.reduce((s, t) => s + parseFloat(t.vatAmount), 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                    </td>
                                    <td className="px-5 py-4 text-right font-mono text-primary-light">
                                        ₹{transactions.reduce((s, t) => s + parseFloat(t.refundEligibleAmount), 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                    </td>
                                    <td colSpan="3"></td>
                                </tr>
                            </tfoot>
                        )}
                    </table>
                </div>
            </div>
        </div>
    );
}
