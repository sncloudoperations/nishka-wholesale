import { useState, useEffect } from 'react';
import api from '@/lib/api';
import {
    FiTruck, FiSearch, FiCheckCircle, FiDollarSign,
    FiUser, FiLayers, FiAlertCircle
} from 'react-icons/fi';
import { toast } from 'react-toastify';
import { useTheme } from '@/context/ThemeContext';
import Head from 'next/head';

export default function RepairOutward() {
    const { theme } = useTheme();
    const [repairNo, setRepairNo] = useState('');
    const [repair, setRepair] = useState(null);
    const [loading, setLoading] = useState(false);

    // Outward State
    const [finalItems, setFinalItems] = useState([]);
    const [paidAmount, setPaidAmount] = useState('');
    const [paymentMethod, setPaymentMethod] = useState('CASH');
    const [submitting, setSubmitting] = useState(false);

    const searchRepair = async (e) => {
        if (e) e.preventDefault();
        if (!repairNo.trim()) return;

        setLoading(true);
        try {
            // Fetch by search query (repairNo)
            const { data } = await api.get('/repairs', { params: { search: repairNo.trim(), status: 'READY' } });

            if (data.repairs && data.repairs.length > 0) {
                const found = data.repairs[0];
                // Fetch full details
                const details = await api.get(`/repairs/${found.id}`);
                setRepair(details.data);

                // Initialize final items based on current estimates
                setFinalItems(details.data.items.map(item => ({
                    id: item.id,
                    itemName: item.itemName,
                    estimatedCost: parseFloat(item.estimatedCost || 0),
                    finalCost: parseFloat(item.estimatedCost || 0) // Default final to estimated
                })));

                // Set default payment to the remaining balance
                const estimatedTotal = details.data.items.reduce((sum, item) => sum + parseFloat(item.estimatedCost || 0), 0);
                const advance = parseFloat(details.data.advancePaid || 0);
                const balance = Math.max(0, estimatedTotal - advance);
                setPaidAmount(balance.toFixed(2));
            } else {
                toast.error('No READY repair job found with that number.');
                setRepair(null);
            }
        } catch (error) {
            toast.error('Error finding repair job');
            setRepair(null);
        } finally {
            setLoading(false);
        }
    };

    const handleFinalCostChange = (id, value) => {
        setFinalItems(prev => prev.map(item =>
            item.id === id ? { ...item, finalCost: parseFloat(value || 0) } : item
        ));
    };

    const calculateTotals = () => {
        const totalFinal = finalItems.reduce((sum, item) => sum + item.finalCost, 0);
        const advance = parseFloat(repair?.advancePaid || 0);
        const balance = Math.max(0, totalFinal - advance);
        return { totalFinal, advance, balance };
    };

    // Auto-update default payment when costs change
    useEffect(() => {
        if (repair) {
            const { balance } = calculateTotals();
            setPaidAmount(balance.toFixed(2));
        }
    }, [finalItems]);

    const handleDeliver = async () => {
        if (!repair) return;

        setSubmitting(true);
        try {
            await api.post(`/repairs/${repair.id}/deliver`, {
                items: finalItems,
                paidAmount: parseFloat(paidAmount || 0),
                paymentMethod
            });

            toast.success(`Repair ${repair.repairNo} delivered successfully!`);
            setRepair(null);
            setRepairNo('');

        } catch (error) {
            toast.error(error.response?.data?.error || 'Failed to deliver repair');
        } finally {
            setSubmitting(false);
        }
    };

    const PAYMENT_METHODS = ['CASH', 'CARD', 'UPI', 'BANK_TRANSFER'];

    return (
        <div className="min-h-screen bg-slate-50/50 pb-24">
            <Head>
                <title>Repair Outward | {theme.companyProfile?.companyName}</title>
            </Head>

            {/* Header */}
            <div className="bg-white border-b border-slate-200 px-6 py-4 sticky top-0 z-30">
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-lg font-black text-slate-800 tracking-tight">Customer Repair Outward</h1>
                        <p className="text-[10px] text-slate-400 font-medium uppercase tracking-widest">Deliver finished repairs & bill</p>
                    </div>
                </div>
            </div>

            <div className="max-w-4xl mx-auto p-6 space-y-6">

                {/* Search Bar */}
                <form onSubmit={searchRepair} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-2 flex items-center">
                    <div className="relative flex-1">
                        <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                        <input
                            type="text"
                            placeholder="Scan or enter Repair Number (e.g. REP-00-0001)..."
                            className="w-full pl-12 pr-4 py-3 text-sm font-mono font-bold bg-transparent focus:outline-none"
                            value={repairNo}
                            onChange={(e) => setRepairNo(e.target.value)}
                            autoFocus
                        />
                    </div>
                    <button
                        type="submit"
                        disabled={loading || !repairNo.trim()}
                        className="px-6 py-3 rounded-xl text-xs font-black uppercase tracking-wider text-white transition-all disabled:opacity-50"
                        style={{ backgroundColor: theme.primaryColor }}
                    >
                        {loading ? 'Searching...' : 'Find Jobs'}
                    </button>
                </form>

                {repair && (
                    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                        {/* Customer & Job Info */}
                        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col md:flex-row gap-6 justify-between items-start">
                            <div>
                                <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-1">Customer Details</h2>
                                <div className="text-lg font-black text-slate-800">{repair.customer?.name}</div>
                                <div className="text-sm text-slate-500 flex items-center gap-2 mt-1">
                                    <FiUser size={14} /> {repair.customer?.phone || 'No phone'}
                                </div>
                            </div>
                            <div className="text-right">
                                <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-1">Job Details</h2>
                                <div className="font-mono text-lg font-black" style={{ color: theme.primaryColor }}>{repair.repairNo}</div>
                                <div className="text-sm text-slate-500 mt-1">Received: {new Date(repair.receivedDate).toLocaleDateString()}</div>
                            </div>
                        </div>

                        {/* Final Billing */}
                        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
                            <h2 className="text-xs font-black text-slate-500 uppercase tracking-widest flex items-center gap-2 border-b border-slate-100 pb-4 mb-4">
                                <FiLayers /> Final Repair Charges
                            </h2>

                            <div className="space-y-4">
                                {finalItems.map((item, index) => (
                                    <div key={item.id} className="flex items-center justify-between p-4 rounded-xl border border-slate-100 bg-slate-50/50">
                                        <div>
                                            <div className="text-sm font-bold text-slate-800">{item.itemName}</div>
                                            <div className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Est: ₹{item.estimatedCost.toFixed(2)}</div>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <label className="text-xs font-black text-slate-500 uppercase">Final Cost ₹</label>
                                            <input
                                                type="number" step="0.01"
                                                className="input h-10 w-32 text-right font-black text-slate-800"
                                                value={item.finalCost}
                                                onChange={(e) => handleFinalCostChange(item.id, e.target.value)}
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>

                            <div className="mt-6 pt-6 border-t border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-8">
                                <div className="space-y-4">
                                    <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest">Payment Collection</h3>
                                    <div className="space-y-2">
                                        <label className="text-[10px] font-black text-slate-400 uppercase">Payment Method</label>
                                        <select
                                            className="input h-10 w-full text-sm font-bold"
                                            value={paymentMethod}
                                            onChange={(e) => setPaymentMethod(e.target.value)}
                                        >
                                            {PAYMENT_METHODS.map(m => <option key={m} value={m}>{m}</option>)}
                                        </select>
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-[10px] font-black text-slate-400 uppercase">Amount Received (₹)</label>
                                        <input
                                            type="number" step="0.01"
                                            className="input h-12 w-full text-lg font-black text-emerald-600 bg-emerald-50/50 focus:bg-white"
                                            value={paidAmount}
                                            onChange={(e) => setPaidAmount(e.target.value)}
                                        />
                                    </div>
                                </div>

                                <div className="bg-slate-50 rounded-2xl p-5 space-y-3 font-mono text-sm">
                                    <div className="flex justify-between text-slate-500">
                                        <span>Total Final Cost</span>
                                        <span>₹ {calculateTotals().totalFinal.toFixed(2)}</span>
                                    </div>
                                    <div className="flex justify-between text-slate-500">
                                        <span>Advance Paid</span>
                                        <span>- ₹ {calculateTotals().advance.toFixed(2)}</span>
                                    </div>
                                    <div className="flex justify-between text-lg font-black pt-3 border-t border-slate-200 mt-3 text-slate-800">
                                        <span>Balance Due</span>
                                        <span>₹ {calculateTotals().balance.toFixed(2)}</span>
                                    </div>
                                    <div className="mt-5 pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
                                        <button
                                            onClick={() => setRepair(null)}
                                            type="button"
                                            className="px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider text-slate-600 border border-slate-200 hover:bg-slate-50 transition-colors"
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            onClick={handleDeliver}
                                            disabled={submitting}
                                            type="button"
                                            className="flex items-center gap-2 px-8 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider text-white transition-all shadow-md hover:opacity-90 active:scale-95 disabled:opacity-50"
                                            style={{ backgroundColor: theme.primaryColor }}
                                        >
                                            {submitting ? 'Processing...' : 'Complete Delivery & Bill'}
                                            <FiCheckCircle size={16} />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>

        </div>
    );
}
