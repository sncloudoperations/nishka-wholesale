import { useState, useEffect } from 'react';
import api from '@/lib/api';
import {
    FiSearch, FiCheckCircle, FiFileText,
    FiDownload, FiArrowDownLeft
} from 'react-icons/fi';
import { toast } from 'react-toastify';
import { useTheme } from '@/context/ThemeContext';
import Head from 'next/head';

export default function HallmarkReceipt() {
    const { theme } = useTheme();
    const [issueNo, setIssueNo] = useState('');
    const [issue, setIssue] = useState(null);
    const [loading, setLoading] = useState(false);

    // Form State
    const [receiptItems, setReceiptItems] = useState([]);
    const [totalCharges, setTotalCharges] = useState('');
    const [remarks, setRemarks] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const searchIssue = async (e) => {
        if (e) e.preventDefault();
        if (!issueNo.trim()) return;

        setLoading(true);
        try {
            const { data } = await api.get('/hallmark/issues', { params: { search: issueNo.trim(), status: 'ISSUED' } });

            if (data.issues && data.issues.length > 0) {
                const found = data.issues[0];
                const details = await api.get(`/hallmark/issues/${found.id}`);
                setIssue(details.data);

                // Initialize receipt items based on issued items
                setReceiptItems(details.data.items.map(item => ({
                    issueItemId: item.id,
                    itemName: item.itemName,
                    purity: item.purity,
                    issuedGrossWt: parseFloat(item.grossWeight || 0),
                    issuedNetWt: parseFloat(item.netWeight || 0),
                    issuedPieces: item.pieces,
                    receivedGrossWt: item.grossWeight, // Default to issued weight
                    receivedNetWt: item.netWeight,     // Default to issued weight
                    receivedPieces: item.pieces,
                    huid: '',
                    hallmarkCharge: ''
                })));

                // Assume standard charge * pieces as a baseline
                const totalPcs = details.data.items.reduce((sum, item) => sum + item.pieces, 0);
                setTotalCharges((totalPcs * 45).toFixed(2)); // Standard 45 INR per piece example

            } else {
                toast.error('No pending Hallmark Issue found with that number.');
                setIssue(null);
            }
        } catch (error) {
            toast.error('Error finding issue voucher');
            setIssue(null);
        } finally {
            setLoading(false);
        }
    };

    const updateReceiptItem = (id, field, value) => {
        setReceiptItems(prev => prev.map(item =>
            item.issueItemId === id ? { ...item, [field]: value } : item
        ));
    };

    const calculateTotalLoss = () => {
        let issuedNet = 0;
        let receivedNet = 0;
        receiptItems.forEach(i => {
            issuedNet += parseFloat(i.issuedNetWt || 0);
            receivedNet += parseFloat(i.receivedNetWt || 0);
        });
        return (issuedNet - receivedNet).toFixed(3);
    };

    const handleSubmit = async () => {
        if (!issue) return;

        const invalidItems = receiptItems.some(i => !i.receivedGrossWt || !i.huid);
        if (invalidItems) return toast.error('Gross Weight and HUID details are required for all items.');

        setSubmitting(true);
        try {
            await api.post(`/hallmark/receipts`, {
                hallmarkIssueId: issue.id,
                branchId: issue.branchId,
                supplierId: issue.supplierId,
                remarks,
                totalCharges: parseFloat(totalCharges || 0),
                items: receiptItems.map(i => ({
                    issueItemId: i.issueItemId,
                    receivedGrossWt: i.receivedGrossWt,
                    receivedNetWt: i.receivedNetWt || i.receivedGrossWt,
                    receivedPieces: i.receivedPieces,
                    huid: i.huid,
                    hallmarkCharge: i.hallmarkCharge
                }))
            });

            toast.success(`Items received successfully!`);
            setIssue(null);
            setIssueNo('');

        } catch (error) {
            toast.error(error.response?.data?.error || 'Failed to receive hallmark items');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-50/50 pb-24">
            <Head>
                <title>Hallmark Receipt | {theme.companyProfile?.companyName}</title>
            </Head>

            {/* Header */}
            <div className="bg-white border-b border-slate-200 px-6 py-4 sticky top-0 z-30">
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-lg font-black text-slate-800 tracking-tight">Hallmark Receipt & HUID Allocation</h1>
                        <p className="text-[10px] text-slate-400 font-medium uppercase tracking-widest">Receive assayed items and record weight changes</p>
                    </div>
                </div>
            </div>

            <div className="max-w-[1400px] mx-auto p-6 space-y-6">

                {/* Search Bar */}
                <form onSubmit={searchIssue} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-2 flex items-center">
                    <div className="relative flex-1">
                        <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                        <input
                            type="text"
                            placeholder="Scan or enter Hallmark Issue Number (e.g. VIS-00-0001)..."
                            className="w-full pl-12 pr-4 py-3 text-sm font-mono font-bold bg-transparent focus:outline-none"
                            value={issueNo}
                            onChange={(e) => setIssueNo(e.target.value)}
                            autoFocus
                        />
                    </div>
                    <button
                        type="submit"
                        disabled={loading || !issueNo.trim()}
                        className="px-6 py-3 rounded-xl text-xs font-black uppercase tracking-wider text-white transition-all disabled:opacity-50"
                        style={{ backgroundColor: theme.primaryColor }}
                    >
                        {loading ? 'Searching...' : 'Find Voucher'}
                    </button>
                </form>

                {issue && (
                    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                        {/* Summary Info */}
                        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col md:flex-row gap-6 justify-between items-start">
                            <div>
                                <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-1">Assaying Center</h2>
                                <div className="text-lg font-black text-slate-800">{issue.supplier?.name}</div>
                                <div className="text-sm text-slate-500 mt-1 uppercase tracking-wider text-[10px] font-black">{issue.supplier?.state || 'Local'}</div>
                            </div>
                            <div className="text-right">
                                <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-1">Voucher Details</h2>
                                <div className="font-mono text-lg font-black" style={{ color: theme.primaryColor }}>{issue.issueNo}</div>
                                <div className="text-sm text-slate-500 mt-1">Issued: {new Date(issue.issueDate).toLocaleDateString()}</div>
                            </div>
                        </div>

                        {/* Items Grid */}
                        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                            <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
                                <h2 className="text-xs font-black text-slate-500 uppercase tracking-widest flex items-center gap-2">
                                    <FiArrowDownLeft /> Receiving Items & Weight Loss
                                </h2>
                                <div className="text-[10px] font-black tracking-widest uppercase bg-amber-100 text-amber-700 px-3 py-1 rounded-lg">
                                    Total Wt Loss: {calculateTotalLoss()}g
                                </div>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse whitespace-nowrap">
                                    <thead>
                                        <tr className="border-b border-slate-200 text-[10px] font-black text-slate-400 uppercase tracking-widest bg-slate-50/80">
                                            <th className="p-3 pl-6">Item Details</th>
                                            <th className="p-3">Issued Wt (g)</th>
                                            <th className="p-3 text-emerald-600">Recv Gross *</th>
                                            <th className="p-3 text-emerald-600">Recv Net *</th>
                                            <th className="p-3 text-red-500">Loss (g)</th>
                                            <th className="p-3 min-w-[200px]">HUID (Scanned) *</th>
                                            <th className="p-3 pr-6 text-right">Charges ₹</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {receiptItems.map((item, index) => {
                                            const loss = (parseFloat(item.issuedNetWt || 0) - parseFloat(item.receivedNetWt || 0)).toFixed(3);
                                            const isLost = loss > 0;
                                            return (
                                                <tr key={item.issueItemId} className="hover:bg-slate-50/50 transition-colors">
                                                    <td className="p-3 pl-6 align-top">
                                                        <div className="text-sm font-bold text-slate-800">{item.itemName}</div>
                                                        <div className="text-[10px] font-black uppercase text-slate-400 tracking-widest mt-1">
                                                            Purity: {item.purity} | PCs: {item.issuedPieces}
                                                        </div>
                                                    </td>
                                                    <td className="p-3 align-top">
                                                        <div className="text-xs font-mono text-slate-500">G: {item.issuedGrossWt}g</div>
                                                        <div className="text-xs font-mono font-bold text-slate-700 mt-1">N: {item.issuedNetWt}g</div>
                                                    </td>
                                                    <td className="p-2 align-top pt-3">
                                                        <input
                                                            type="number" step="0.001"
                                                            className="input h-9 w-28 text-xs font-mono text-right bg-transparent focus:bg-white border-emerald-200 focus:border-emerald-500 focus:ring-emerald-500"
                                                            value={item.receivedGrossWt}
                                                            onChange={(e) => updateReceiptItem(item.issueItemId, 'receivedGrossWt', e.target.value)}
                                                        />
                                                    </td>
                                                    <td className="p-2 align-top pt-3">
                                                        <input
                                                            type="number" step="0.001"
                                                            className="input h-9 w-28 text-xs font-mono text-right bg-transparent focus:bg-white border-emerald-200 focus:border-emerald-500 focus:ring-emerald-500"
                                                            value={item.receivedNetWt}
                                                            onChange={(e) => updateReceiptItem(item.issueItemId, 'receivedNetWt', e.target.value)}
                                                        />
                                                    </td>
                                                    <td className="p-3 align-top font-mono text-xs pt-4">
                                                        <span className={isLost ? 'text-red-500 font-bold' : 'text-slate-400'}>
                                                            {isLost ? `-${loss}` : '0.000'}
                                                        </span>
                                                    </td>
                                                    <td className="p-2 align-top pt-3">
                                                        <input
                                                            className="input h-9 w-full text-xs font-mono font-bold tracking-wider uppercase bg-transparent focus:bg-white"
                                                            placeholder="Scan HUID..."
                                                            value={item.huid}
                                                            onChange={(e) => updateReceiptItem(item.issueItemId, 'huid', e.target.value)}
                                                        />
                                                    </td>
                                                    <td className="p-2 pr-6 align-top pt-3">
                                                        <input
                                                            type="number" step="0.01"
                                                            className="input h-9 w-24 text-xs font-mono text-right bg-transparent focus:bg-white"
                                                            placeholder="0.00"
                                                            value={item.hallmarkCharge}
                                                            onChange={(e) => updateReceiptItem(item.issueItemId, 'hallmarkCharge', e.target.value)}
                                                        />
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {/* Summary & Submission */}
                        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 grid grid-cols-1 md:grid-cols-2 gap-8">
                            <div className="space-y-4">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Remarks / Notes</label>
                                <textarea
                                    className="input w-full text-sm p-3 min-h-[100px]"
                                    placeholder="Any notes about the delivery or missing pieces..."
                                    value={remarks}
                                    onChange={e => setRemarks(e.target.value)}
                                />
                            </div>
                            <div className="space-y-6">
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Total Assaying Charges (₹)</label>
                                    <input
                                        type="number" step="0.01"
                                        className="input h-12 w-full text-lg font-black text-right pr-4 text-emerald-600 bg-emerald-50/50"
                                        value={totalCharges}
                                        onChange={e => setTotalCharges(e.target.value)}
                                    />
                                    <div className="text-[9px] text-slate-400">Total payable to the assaying center for this batch</div>
                                </div>
                                <div className="flex items-center justify-end gap-3 pt-6 border-t border-slate-100">
                                    <button
                                        onClick={() => setIssue(null)}
                                        className="px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider text-slate-600 border border-slate-200 hover:bg-slate-50"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        onClick={handleSubmit}
                                        disabled={submitting}
                                        className="flex items-center gap-2 px-8 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider text-white transition-all transform active:scale-95 disabled:opacity-50 shadow-md"
                                        style={{ backgroundColor: theme.primaryColor }}
                                    >
                                        {submitting ? 'Processing...' : 'Complete Receipt'}
                                        <FiCheckCircle size={16} />
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
