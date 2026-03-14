import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import api from '@/lib/api';
import { useTheme } from '@/context/ThemeContext';
import { 
    FaGlobe, FaClock, FaCheckCircle, FaTimesCircle, FaChartPie, FaDownload, 
    FaSearch, FaFilter, FaArrowRight, FaUserTag, FaFileInvoiceDollar, FaSyncAlt
} from 'react-icons/fa';
import { toast } from 'react-toastify';

export default function TaxFreeDashboard() {
    const { theme } = useTheme();
    const [summary, setSummary] = useState({
        pendingSubmissions: 0,
        refundsProcessed: 0,
        cancelledInvoices: 0,
        financialSummary: {
            totalAmount: 0,
            vatAmount: 0,
            refundEligibleAmount: 0
        }
    });
    const [transactions, setTransactions] = useState([]);
    const [branches, setBranches] = useState([]);
    const [selectedBranch, setSelectedBranch] = useState('');
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(null);

    useEffect(() => {
        fetchInitialData();
    }, []);

    useEffect(() => {
        if (selectedBranch) {
            fetchData();
        }
    }, [selectedBranch]);

    const fetchInitialData = async () => {
        try {
            const branchRes = await api.get('/branches');
            setBranches(branchRes.data);
            if (branchRes.data.length > 0) {
                setSelectedBranch(branchRes.data[0].id.toString());
            }
        } catch (error) {
            console.error('Fetch Branches Error:', error);
        }
    };

    const fetchData = async () => {
        if (!selectedBranch) return;
        try {
            setLoading(true);
            const [summaryRes, reportRes] = await Promise.all([
                api.get(`/planet/dashboard?branchId=${selectedBranch}`),
                api.get(`/planet/report?branchId=${selectedBranch}`)
            ]);
            setSummary(summaryRes.data);
            setTransactions(reportRes.data);
        } catch (error) {
            toast.error("Failed to load tax-free data");
        } finally {
            setLoading(false);
        }
    };

    const handleSubmitToPlanet = async (id) => {
        try {
            setSubmitting(id);
            const res = await api.post(`/planet/submit/${id}`);
            toast.success(`Submitted to Planet! Ref: ${res.data.reference}`);
            fetchData();
        } catch (error) {
            toast.error(error.response?.data?.error || "Submission failed");
        } finally {
            setSubmitting(null);
        }
    };

    const getStatusColor = (status) => {
        switch (status) {
            case 'CREATED': return 'text-yellow-500 bg-yellow-50 border-yellow-100';
            case 'PLANET_SUBMITTED': return 'text-blue-500 bg-blue-50 border-blue-100';
            case 'REFUND_COMPLETED': return 'text-green-500 bg-green-50 border-green-100';
            case 'CANCELLED': return 'text-red-500 bg-red-50 border-red-100';
            default: return 'text-gray-500 bg-gray-50 border-gray-100';
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 p-4 md:p-8">
            <Head>
                <title>Planet Tax Free Dashboard | {theme.companyProfile?.companyName}</title>
            </Head>

            {/* Header */}
            <div className="bg-white rounded-3xl p-6 md:p-10 shadow-2xl shadow-slate-200/50 border border-white mb-8">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div className="flex items-center gap-6">
                        <div className="w-16 h-16 rounded-2xl bg-primary flex items-center justify-center text-white shadow-xl shadow-primary/20">
                            <FaGlobe size={32} />
                        </div>
                        <div>
                            <h1 className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight">Planet Tax Free</h1>
                            <p className="text-slate-400 font-bold uppercase text-[10px] tracking-[0.2em] mt-1">Tourist VAT Refund Monitor — UAE</p>
                        </div>
                    </div>
                    <div className="flex flex-col md:flex-row items-center gap-4">
                        <div className="flex flex-col items-end">
                            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1.5 px-1">Branch</span>
                            <select 
                                value={selectedBranch}
                                onChange={(e) => setSelectedBranch(e.target.value)}
                                className="bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all shadow-sm min-w-[200px]"
                            >
                                {branches.map(b => (
                                    <option key={b.id} value={b.id}>{b.name}</option>
                                ))}
                            </select>
                        </div>
                        <button 
                            onClick={fetchData}
                            className="bg-slate-900 text-white px-6 py-3.5 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-800 transition-all flex items-center gap-2 shadow-xl"
                        >
                            <FaSyncAlt className={loading ? 'animate-spin' : ''} /> Refresh
                        </button>
                    </div>
                </div>
            </div>

            {/* Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
                <MetricCard 
                    icon={<FaClock />} 
                    label="Pending Submissions" 
                    value={summary.pendingSubmissions} 
                    color="text-yellow-600 bg-yellow-400/10" 
                />
                <MetricCard 
                    icon={<FaCheckCircle />} 
                    label="Refunds Processed" 
                    value={summary.refundsProcessed} 
                    color="text-green-600 bg-green-400/10" 
                />
                <MetricCard 
                    icon={<FaFileInvoiceDollar />} 
                    label="Total Eligible VAT" 
                    value={`₹${(summary.financialSummary?.vatAmount || 0).toLocaleString()}`} 
                    color="text-primary bg-primary/10" 
                />
                <MetricCard 
                    icon={<FaChartPie />} 
                    label="Refund Amount" 
                    value={`₹${(summary.financialSummary?.refundEligibleAmount || 0).toLocaleString()}`} 
                    color="text-blue-600 bg-blue-400/10" 
                />
            </div>

            {/* Transactions List */}
            <div className="bg-white rounded-3xl overflow-hidden shadow-2xl shadow-slate-200/50 border border-white">
                <div className="p-6 border-b border-slate-50 flex items-center justify-between bg-slate-50/50">
                    <h2 className="text-sm font-black text-slate-900 uppercase tracking-widest flex items-center gap-2">
                        <FaFileInvoiceDollar className="text-primary" /> Recent Tax Free Transactions
                    </h2>
                    <div className="flex items-center gap-2 text-[10px] font-bold text-slate-400">
                        Showing last {transactions.length} records
                    </div>
                </div>
                
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead>
                            <tr className="bg-slate-50/50 border-b border-slate-100">
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Invoice / Date</th>
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Tourist Details</th>
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Amount & VAT</th>
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Passport</th>
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Status / Ref</th>
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                            {loading ? (
                                <tr>
                                    <td colSpan="6" className="px-6 py-20 text-center text-slate-400 font-bold uppercase text-[10px] tracking-widest">
                                        Loading transactions...
                                    </td>
                                </tr>
                            ) : transactions.length === 0 ? (
                                <tr>
                                    <td colSpan="6" className="px-6 py-20 text-center text-slate-400 font-bold uppercase text-[10px] tracking-widest">
                                        No tax-free transactions found
                                    </td>
                                </tr>
                            ) : transactions.map((tx) => (
                                <tr key={tx.id} className="hover:bg-slate-50/50 transition-all">
                                    <td className="px-6 py-4">
                                        <div className="text-xs font-black text-slate-900">{tx.sale?.invoiceNumber || '-'}</div>
                                        <div className="text-[10px] text-slate-400 font-bold">{new Date(tx.createdAt).toLocaleDateString()}</div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-2">
                                            <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-600 border border-slate-200">
                                                {tx.tourist?.fullName?.[0]}
                                            </div>
                                            <div>
                                                <div className="text-xs font-black text-slate-700">{tx.tourist?.fullName}</div>
                                                <div className="text-[10px] text-primary font-bold uppercase tracking-tighter">{tx.tourist?.nationality}</div>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="text-xs font-black text-slate-900">₹{parseFloat(tx.totalAmount).toLocaleString()}</div>
                                        <div className="text-[10px] text-slate-400 font-bold">VAT: ₹{parseFloat(tx.vatAmount).toLocaleString()}</div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="text-xs font-mono font-bold text-slate-600">{tx.tourist?.passportNumber}</div>
                                        <div className="text-[9px] text-slate-400 font-bold uppercase">{tx.tourist?.passportExpiry ? `Exp: ${new Date(tx.tourist.passportExpiry).toLocaleDateString()}` : ''}</div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="flex flex-col items-center gap-1.5">
                                            <div className={`px-2.5 py-1 rounded-full border text-[8px] font-black uppercase tracking-widest ${getStatusColor(tx.status)}`}>
                                                {tx.status.replace(/_/g, ' ')}
                                            </div>
                                            {tx.planetReferenceNumber && (
                                                <div className="text-[9px] font-mono font-black text-primary bg-primary/5 px-2 py-0.5 rounded border border-primary/10">
                                                    {tx.planetReferenceNumber}
                                                </div>
                                            )}
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        {tx.status === 'CREATED' && (
                                            <button 
                                                onClick={() => handleSubmitToPlanet(tx.id)}
                                                disabled={submitting === tx.id}
                                                className="bg-primary text-white border-2 border-primary/20 px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest hover:scale-105 active:scale-95 transition-all disabled:opacity-50 flex items-center gap-2 ml-auto"
                                            >
                                                {submitting === tx.id ? <FaSyncAlt className="animate-spin" /> : <FaArrowRight />} Submit
                                            </button>
                                        )}
                                        {tx.status !== 'CREATED' && (
                                            <button className="text-slate-400 hover:text-primary transition-all p-2 bg-slate-100 rounded-xl">
                                                <FaDownload size={14} />
                                            </button>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}

function MetricCard({ icon, label, value, color }) {
    return (
        <div className="bg-white rounded-3xl p-6 shadow-2xl shadow-slate-200/50 border border-white flex items-center gap-6">
            <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-xl shadow-inner ${color}`}>
                {icon}
            </div>
            <div>
                <p className="text-slate-400 font-bold uppercase text-[9px] tracking-[0.15em] mb-1">{label}</p>
                <div className="text-xl font-black text-slate-900 tracking-tight">{value}</div>
            </div>
        </div>
    );
}
