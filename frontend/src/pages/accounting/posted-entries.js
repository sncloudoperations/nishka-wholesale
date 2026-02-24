import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { FiSearch, FiEye, FiRefreshCw, FiFilter, FiX, FiArrowLeft } from 'react-icons/fi';
import { toast } from 'react-toastify';
import Link from 'next/link';

export default function PostedEntries() {
    const [entries, setEntries] = useState([]);
    const [loading, setLoading] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [dateRange, setDateRange] = useState({
        from: new Date(new Date().setDate(new Date().getDate() - 30)).toISOString().split('T')[0],
        to: new Date().toISOString().split('T')[0]
    });
    const [totals, setTotals] = useState({ totalDebit: 0, totalCredit: 0 });

    // Modal State
    const [showSplitup, setShowSplitup] = useState(false);
    const [selectedVoucher, setSelectedVoucher] = useState(null);
    const [splitupEntries, setSplitupEntries] = useState([]);
    const [splitupLoading, setSplitupLoading] = useState(false);

    useEffect(() => {
        fetchEntries();
    }, [dateRange]);

    const fetchEntries = async () => {
        setLoading(true);
        try {
            const { data } = await api.get('/accounting/posted-entries', {
                params: {
                    startDate: dateRange.from,
                    endDate: dateRange.to,
                    searchTerm: searchTerm
                }
            });
            setEntries(data.entries);
            setTotals(data.totals);
        } catch (err) {
            toast.error("Failed to fetch posted entries");
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const openSplitup = async (voucherId) => {
        setSplitupLoading(true);
        setShowSplitup(true);
        try {
            const { data } = await api.get(`/accounting/vouchers/${voucherId}`);
            setSelectedVoucher(data);
            setSplitupEntries(data.entries || []);
        } catch (err) {
            toast.error("Failed to load split-up details");
            setShowSplitup(false);
        } finally {
            setSplitupLoading(false);
        }
    };

    const handleSearch = (e) => {
        if (e.key === 'Enter') {
            fetchEntries();
        }
    };

    return (
        <div className="flex h-screen flex-col bg-slate-50">
            {/* Header */}
            <header className="bg-white border-b border-slate-200 px-8 py-4 flex items-center justify-between shrink-0 shadow-sm">
                <div>
                    <h1 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
                        <Link href="/dashboard" className="text-slate-400 hover:text-slate-600 transition-colors"><FiArrowLeft /></Link>
                        Posted Entries
                    </h1>
                    <p className="text-slate-500 text-xs mt-1 font-medium">Detailed log of all posted accounting transactions</p>
                </div>
                <div className="flex items-center gap-4 bg-slate-100 px-4 py-2 rounded-lg">
                    <div className="text-right">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Selected Period Total</p>
                        <div className="flex gap-4">
                            <p className="text-sm font-black text-blue-600">DR: ₹{totals.totalDebit.toLocaleString()}</p>
                            <p className="text-sm font-black text-rose-600">CR: ₹{totals.totalCredit.toLocaleString()}</p>
                        </div>
                    </div>
                </div>
            </header>

            {/* Content */}
            <div className="flex-1 p-8 overflow-hidden flex flex-col min-h-0">

                {/* Filters */}
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-end gap-4 mb-6 shrink-0">
                    <div className="flex-1">
                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Search Transactions</label>
                        <div className="relative">
                            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                value={searchTerm}
                                onChange={e => setSearchTerm(e.target.value)}
                                onKeyDown={handleSearch}
                                className="w-full h-10 pl-9 pr-4 bg-slate-50 border border-slate-200 rounded-lg text-sm font-semibold outline-none focus:border-blue-500 transition-all"
                                placeholder="Voucher #, Ledger Name, or Narration..."
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">From Date</label>
                        <input
                            type="date"
                            value={dateRange.from}
                            onChange={e => setDateRange(prev => ({ ...prev, from: e.target.value }))}
                            className="h-10 px-3 bg-slate-50 border border-slate-200 rounded-lg text-sm font-bold text-slate-700 outline-none focus:border-blue-500"
                        />
                    </div>

                    <div>
                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">To Date</label>
                        <input
                            type="date"
                            value={dateRange.to}
                            onChange={e => setDateRange(prev => ({ ...prev, to: e.target.value }))}
                            className="h-10 px-3 bg-slate-50 border border-slate-200 rounded-lg text-sm font-bold text-slate-700 outline-none focus:border-blue-500"
                        />
                    </div>

                    <button onClick={fetchEntries} className="h-10 px-4 bg-slate-900 text-white rounded-lg font-bold shadow-lg shadow-slate-200 hover:bg-slate-800 transition-all flex items-center gap-2">
                        <FiRefreshCw className={loading ? 'animate-spin' : ''} /> Filter
                    </button>
                </div>

                {/* Grid */}
                <div className="bg-white border border-slate-200 rounded-xl flex-1 overflow-hidden flex flex-col shadow-sm">
                    <div className="overflow-auto flex-1">
                        <table className="w-full text-left border-collapse">
                            <thead className="bg-slate-50 sticky top-0 z-10 border-b border-slate-200 shadow-sm">
                                <tr>
                                    <th className="p-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest w-12 text-center">#</th>
                                    <th className="p-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest w-24">Date</th>
                                    <th className="p-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest w-32">Voucher #</th>
                                    <th className="p-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest">Ledger Particulars</th>
                                    <th className="p-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest">Reference</th>
                                    <th className="p-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest text-right w-24">Debit</th>
                                    <th className="p-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest text-right w-24">Credit</th>
                                    <th className="p-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest w-24">User</th>
                                    <th className="p-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest text-center w-16">Split</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {loading ? (
                                    <tr>
                                        <td colSpan="9" className="p-8 text-center text-slate-400 text-sm font-medium italic">Searching records...</td>
                                    </tr>
                                ) : entries.length === 0 ? (
                                    <tr>
                                        <td colSpan="9" className="p-8 text-center text-slate-400 text-sm font-medium italic">No entries found for selected criteria.</td>
                                    </tr>
                                ) : (
                                    entries.map((entry, idx) => (
                                        <tr key={entry.id} className="hover:bg-slate-50/80 transition-colors group border-l-4 border-l-transparent hover:border-l-blue-500">
                                            <td className="p-3 text-center text-xs font-bold text-slate-300">{idx + 1}</td>
                                            <td className="p-3 text-xs font-bold text-slate-500">{new Date(entry.voucher.date).toLocaleDateString()}</td>
                                            <td className="p-3 text-xs font-mono font-bold text-slate-800">
                                                <span className="px-1.5 py-0.5 bg-slate-100 rounded text-[10px] text-slate-500 mr-1">{entry.voucher.voucherType}</span>
                                                {entry.voucher.voucherNumber}
                                            </td>
                                            <td className="p-3">
                                                <div className="flex items-center gap-2">
                                                    {entry.debitLedgerId ? (
                                                        <span className="w-5 h-5 rounded bg-blue-50 text-blue-600 flex items-center justify-center text-[10px] font-black">DR</span>
                                                    ) : (
                                                        <span className="w-5 h-5 rounded bg-rose-50 text-rose-600 flex items-center justify-center text-[10px] font-black ml-4">CR</span>
                                                    )}
                                                    <div className="text-sm font-bold text-slate-700 tracking-tight">
                                                        {entry.debitLedger?.name || entry.creditLedger?.name}
                                                    </div>
                                                </div>
                                                <div className="text-[10px] text-slate-400 mt-0.5 ml-7 italic truncate max-w-xs">{entry.description || entry.voucher.narration}</div>
                                            </td>
                                            <td className="p-3 text-xs font-medium text-slate-400 truncate max-w-[100px]">{entry.voucher.reference || '-'}</td>
                                            <td className="p-3 text-right text-sm font-bold text-blue-600">
                                                {entry.debitLedgerId ? `₹${parseFloat(entry.amount).toLocaleString()}` : ''}
                                            </td>
                                            <td className="p-3 text-right text-sm font-bold text-rose-600">
                                                {!entry.debitLedgerId ? `₹${parseFloat(entry.amount).toLocaleString()}` : ''}
                                            </td>
                                            <td className="p-3 text-[10px] font-bold text-slate-500 uppercase tracking-tighter">
                                                {entry.voucher.creator?.name || entry.voucher.creator?.username || 'SYSTEM'}
                                            </td>
                                            <td className="p-3 text-center">
                                                <button
                                                    onClick={() => openSplitup(entry.voucherId)}
                                                    className="w-8 h-8 rounded-lg bg-slate-50 text-slate-400 hover:bg-blue-600 hover:text-white transition-all flex items-center justify-center shadow-sm"
                                                >
                                                    <FiEye size={14} />
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* Split-up Modal */}
            {showSplitup && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[85vh] animate-in fade-in zoom-in duration-200">
                        <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                            <div>
                                <h3 className="text-lg font-black text-slate-900 tracking-tight">Transaction Split-up</h3>
                                {selectedVoucher && (
                                    <p className="text-xs text-slate-500 font-bold mt-0.5 uppercase tracking-widest bg-blue-100 text-blue-700 inline-block px-2 py-0.5 rounded">
                                        {selectedVoucher.voucherType} # {selectedVoucher.voucherNumber}
                                    </p>
                                )}
                            </div>
                            <button
                                onClick={() => setShowSplitup(false)}
                                className="w-10 h-10 rounded-full bg-white border border-slate-200 text-slate-400 hover:text-slate-600 flex items-center justify-center transition-colors shadow-sm"
                            >
                                <FiX size={20} />
                            </button>
                        </div>

                        <div className="flex-1 overflow-auto p-6">
                            {splitupLoading ? (
                                <div className="flex flex-col items-center justify-center py-20 gap-4">
                                    <FiRefreshCw className="animate-spin text-blue-500" size={32} />
                                    <p className="text-sm font-bold text-slate-400">Loading ledger details...</p>
                                </div>
                            ) : (
                                <div className="space-y-6">
                                    {/* Voucher Info */}
                                    <div className="grid grid-cols-3 gap-4 p-4 bg-slate-50 rounded-xl border border-slate-200">
                                        <div>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Date</p>
                                            <p className="text-sm font-bold text-slate-700">{selectedVoucher && new Date(selectedVoucher.date).toLocaleDateString()}</p>
                                        </div>
                                        <div>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Reference</p>
                                            <p className="text-sm font-bold text-slate-700">{selectedVoucher?.reference || '-'}</p>
                                        </div>
                                        <div>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Created By</p>
                                            <p className="text-sm font-bold text-slate-700">{selectedVoucher?.creator?.name || 'System'}</p>
                                        </div>
                                    </div>

                                    <table className="w-full text-left border-collapse">
                                        <thead>
                                            <tr className="border-b-2 border-slate-200">
                                                <th className="py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Particulars (Ledger)</th>
                                                <th className="py-3 text-right text-[10px] font-black text-slate-400 uppercase tracking-widest w-32">Debit (DR)</th>
                                                <th className="py-3 text-right text-[10px] font-black text-slate-400 uppercase tracking-widest w-32">Credit (CR)</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {splitupEntries.map((e, i) => (
                                                <tr key={i} className="group">
                                                    <td className="py-4">
                                                        <p className="text-sm font-black text-slate-800 tracking-tight">{e.debitLedger?.name || e.creditLedger?.name}</p>
                                                        <p className="text-[11px] text-slate-400 font-medium italic mt-0.5">{e.description}</p>
                                                    </td>
                                                    <td className="py-4 text-right text-sm font-black text-blue-600">
                                                        {e.debitLedgerId ? `₹${parseFloat(e.amount).toLocaleString()}` : ''}
                                                    </td>
                                                    <td className="py-4 text-right text-sm font-black text-rose-600">
                                                        {e.creditLedgerId ? `₹${parseFloat(e.amount).toLocaleString()}` : ''}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                        <tfoot>
                                            <tr className="bg-slate-900 text-white rounded-lg overflow-hidden">
                                                <td className="p-3 text-[10px] font-black uppercase tracking-widest rounded-l-lg">Total Amount</td>
                                                <td className="p-3 text-right text-sm font-black text-blue-400">₹{selectedVoucher?.totalAmount?.toLocaleString()}</td>
                                                <td className="p-3 text-right text-sm font-black text-rose-400 rounded-r-lg">₹{selectedVoucher?.totalAmount?.toLocaleString()}</td>
                                            </tr>
                                        </tfoot>
                                    </table>

                                    <div className="bg-amber-50 border border-amber-200 p-4 rounded-xl">
                                        <p className="text-[10px] font-bold text-amber-500 uppercase tracking-widest mb-1">Narration / Internal Note</p>
                                        <p className="text-xs font-bold text-amber-800 leading-relaxed italic">"{selectedVoucher?.narration || 'No narration provided.'}"</p>
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="p-6 bg-slate-50 border-t border-slate-100 flex justify-end">
                            <button
                                onClick={() => setShowSplitup(false)}
                                className="px-6 py-2.5 bg-slate-900 text-white rounded-xl text-sm font-bold shadow-lg shadow-slate-200 hover:bg-slate-800 transition-all"
                            >
                                Close View
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
