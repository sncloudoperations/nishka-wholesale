
import { useState, useEffect } from 'react';
import Head from 'next/head';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import {
    FiSearch, FiRefreshCcw, FiArrowLeft, FiFilter, FiSave, FiTrash2, FiClock,
    FiFileText, FiUser, FiGrid, FiPackage, FiLayers, FiActivity, FiDollarSign,
    FiAward, FiBarChart2, FiShield, FiTag, FiBox, FiTarget, FiZap, FiInfo
} from 'react-icons/fi';
import { GiBigDiamondRing, GiWeight, GiStoneStack, GiGems } from 'react-icons/gi';
import { formatDate } from '@/utils/dateUtils';
import { useTheme } from '@/context/ThemeContext';
import { showConfirm, showSuccess, showError } from '@/utils/sweetAlert';

export default function SkuReverse() {
    const { theme } = useTheme();
    const [barcode, setBarcode] = useState('');
    const [scannedItem, setScannedItem] = useState(null);
    const [loading, setLoading] = useState(false);
    const [reversing, setReversing] = useState(false);
    const [history, setHistory] = useState([]);
    const [filters, setFilters] = useState({
        startDate: new Date().toISOString().split('T')[0],
        endDate: new Date().toISOString().split('T')[0],
        barcode: ''
    });

    useEffect(() => {
        fetchHistory();
    }, []);

    const fetchHistory = async () => {
        try {
            const params = new URLSearchParams();
            if (filters.startDate) params.append('startDate', filters.startDate);
            if (filters.endDate) params.append('endDate', filters.endDate);
            if (filters.barcode) params.append('barcode', filters.barcode);

            const { data } = await api.get(`/barcodes/reversal/history?${params.toString()}`);
            setHistory(data);
        } catch (err) {
            console.error('Error fetching history:', err);
        }
    };

    const handleScan = async (e) => {
        if (e) e.preventDefault();
        if (!barcode) return;

        setLoading(true);
        try {
            const { data } = await api.get(`/barcodes/scan/${barcode}`);
            if (data.status === 'Sold') {
                toast.error('This barcode is already sold and cannot be reversed.');
                setScannedItem(null);
            } else if (data.status === 'Reversed') {
                toast.error('This barcode is already reversed.');
                setScannedItem(null);
            } else if (data.isLocked || data.status === 'Locked') {
                toast.error('This barcode is currently locked in another transaction. Unlock it first.');
                setScannedItem(null);
            } else {
                setScannedItem(data);
            }
        } catch (err) {
            toast.error(err.response?.data?.error || 'Barcode not found');
            setScannedItem(null);
        } finally {
            setLoading(false);
        }
    };

    const handleReverse = async (type = 'NORMAL') => {
        if (!scannedItem) return;

        const result = await showConfirm(
            'Confirm Reversal',
            `Are you sure you want to reverse barcode ${scannedItem.barcodeNo}?`,
            'Yes, Reverse it!',
            'warning'
        );
        if (!result.isConfirmed) return;

        setReversing(true);
        try {
            await api.post('/barcodes/reverse', {
                barcodeNo: scannedItem.barcodeNo,
                type: type
            });
            toast.success(`Barcode ${scannedItem.barcodeNo} reversed successfully`);
            setScannedItem(null);
            setBarcode('');
            fetchHistory();
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to reverse barcode');
        } finally {
            setReversing(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 p-4 md:p-6 pb-24">
            <Head>
                <title>SKU Reverse | Inventory</title>
            </Head>

            <div className="max-w-[1600px] mx-auto">
                <div className="mb-6 flex items-center justify-between">
                    <div>
                        <h1 className="text-2xl font-bold" style={{ color: theme.primaryColor }}>SKU Reverse / Barcode Return</h1>
                        <p className="text-slate-500 text-sm">Scan a barcode to reverse it back to the original purchase line balance.</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    {/* Scan & Details Area */}
                    <div className="lg:col-span-8 bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                        <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex items-center gap-4">
                            <form onSubmit={handleScan} className="flex-1 flex gap-2">
                                <div className="relative flex-1">
                                    <input
                                        type="text"
                                        className="w-full pl-10 pr-4 py-3 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all font-mono font-bold text-lg"
                                        placeholder="Scan Barcode Here..."
                                        value={barcode}
                                        onChange={(e) => setBarcode(e.target.value)}
                                        autoFocus
                                    />
                                    <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
                                </div>
                                <button
                                    type="submit"
                                    className="px-6 py-2 rounded-lg font-bold text-white flex items-center gap-2 transition-all disabled:opacity-50"
                                    style={{ backgroundColor: theme.primaryColor }}
                                    disabled={loading}
                                >
                                    {loading ? <FiRefreshCcw className="animate-spin" /> : 'FETCH'}
                                </button>
                            </form>

                            <div className="flex gap-2">
                                <button
                                    onClick={() => handleReverse('NORMAL')}
                                    className="px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold flex items-center gap-2 shadow-lg shadow-emerald-200 transition-all disabled:opacity-50"
                                    disabled={!scannedItem || reversing}
                                >
                                    <FiArrowLeft size={18} /> RETURN
                                </button>
                                <button
                                    onClick={() => handleReverse('TO_OLD')}
                                    className="px-6 py-3 bg-rose-700 hover:bg-rose-800 text-white rounded-lg font-bold flex items-center gap-2 shadow-lg shadow-rose-200 transition-all disabled:opacity-50"
                                    disabled={!scannedItem || reversing}
                                >
                                    <FiRefreshCcw size={18} /> TO OLD
                                </button>
                            </div>
                        </div>

                        <div className="p-8">
                            {!scannedItem ? (
                                <div className="flex flex-col items-center justify-center py-12 text-slate-400">
                                    <div className="w-24 h-24 bg-slate-100 rounded-full flex items-center justify-center mb-4">
                                        <FiSearch size={40} />
                                    </div>
                                    <p className="text-lg font-medium">Please scan a barcode to view details</p>
                                </div>
                            ) : (
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
                                    <DetailField label="Purchase No" value={scannedItem.purchase?.invoiceNumber || '-'} icon={<FiFileText />} />
                                    <DetailField label="Supplier Name" value={scannedItem.purchase?.supplier?.name || '-'} icon={<FiUser />} />
                                    <DetailField label="Category" value={scannedItem.product?.category?.name || '-'} icon={<FiLayers />} />
                                    <DetailField label="Product Name" value={scannedItem.product?.name || '-'} icon={<GiBigDiamondRing />} />
                                    <DetailField label="Quantity" value={scannedItem.quantity} icon={<FiPackage />} />
                                    <DetailField label="Gross Weight" value={Number(scannedItem.grossWeight).toFixed(3)} unit="G" icon={<GiWeight />} />
                                    <DetailField label="Stone Weight" value={Number(scannedItem.stoneWeight).toFixed(3)} unit="G" icon={<GiStoneStack />} />
                                    <DetailField label="Net Weight" value={Number(scannedItem.netWeight).toFixed(3)} unit="G" icon={<FiTarget />} />
                                    <DetailField label="Purchase Rate" value={scannedItem.purchaseCost || '-'} icon={<FiDollarSign />} />
                                    <DetailField label="Purity" value={scannedItem.purity || '-'} icon={<FiAward />} />
                                    <DetailField label="Touch" value={scannedItem.touch ? `${scannedItem.touch}%` : '-'} icon={<FiZap />} />
                                    <DetailField label="HUID" value={scannedItem.huid || '-'} icon={<FiShield />} />
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Filters Area */}
                    <div className="lg:col-span-4 bg-white rounded-xl shadow-sm border border-slate-200 p-6">
                        <h2 className="text-lg font-bold mb-4 flex items-center gap-2" style={{ color: theme.secondaryColor }}>
                            <FiFilter /> Filter History
                        </h2>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Date From</label>
                                <input
                                    type="date"
                                    className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-primary/20 outline-none"
                                    value={filters.startDate}
                                    onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Date To</label>
                                <input
                                    type="date"
                                    className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-primary/20 outline-none"
                                    value={filters.endDate}
                                    onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
                                />
                            </div>
                            <button
                                onClick={fetchHistory}
                                className="w-full py-3 bg-slate-800 hover:bg-slate-900 text-white rounded-lg font-bold flex items-center justify-center gap-2 transition-all shadow-lg shadow-slate-200"
                            >
                                <FiSearch /> SEARCH HISTORY
                            </button>
                        </div>
                    </div>
                </div>

                {/* History Grid */}
                <div className="mt-8 bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                    <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/30">
                        <h2 className="font-bold flex items-center gap-2" style={{ color: theme.secondaryColor }}>
                            <FiClock /> Reversal History
                        </h2>
                        <span className="text-xs bg-slate-100 py-1 px-3 rounded-full font-bold text-slate-600">
                            {history.length} RECORDS FOUND
                        </span>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-slate-50 text-slate-500 font-bold uppercase text-[10px] tracking-widest border-b border-slate-100">
                                <tr>
                                    <th className="px-6 py-4">Barcode</th>
                                    <th className="px-6 py-4">Product / Category</th>
                                    <th className="px-6 py-4">Invoice</th>
                                    <th className="px-6 py-4 text-right">Qty</th>
                                    <th className="px-6 py-4 text-right">Gross Wt</th>
                                    <th className="px-6 py-4 text-right">Stone Wt</th>
                                    <th className="px-6 py-4 text-right">Net Wt</th>
                                    <th className="px-6 py-4">Date</th>
                                    <th className="px-6 py-4">User</th>
                                    <th className="px-6 py-4">Type</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {history.length === 0 ? (
                                    <tr>
                                        <td colSpan="10" className="px-6 py-12 text-center text-slate-400 italic">No reversal records found for the selected period.</td>
                                    </tr>
                                ) : (
                                    history.map((row) => (
                                        <tr key={row.id} className="hover:bg-slate-50 transition-colors">
                                            <td className="px-6 py-4 font-mono font-bold text-slate-700">{row.barcodeNo}</td>
                                            <td className="px-6 py-4">
                                                <div className="font-bold text-slate-800">{row.productName}</div>
                                                <div className="text-[10px] text-slate-500 uppercase">{row.categoryName}</div>
                                            </td>
                                            <td className="px-6 py-4 text-slate-600 font-medium">{row.purchaseInvoice || '-'}</td>
                                            <td className="px-6 py-4 text-right font-bold">{row.quantity}</td>
                                            <td className="px-6 py-4 text-right font-bold text-blue-600">{Number(row.grossWeight).toFixed(3)}</td>
                                            <td className="px-6 py-4 text-right text-slate-500">{Number(row.stoneWeight).toFixed(3)}</td>
                                            <td className="px-6 py-4 text-right font-bold text-rose-600">{Number(row.netWeight).toFixed(3)}</td>
                                            <td className="px-6 py-4 text-slate-500 whitespace-nowrap">{formatDate(row.reversalDate)}</td>
                                            <td className="px-6 py-4">
                                                <span className="inline-flex items-center gap-1.5 px-2 py-1 bg-slate-100 rounded text-xs font-medium text-slate-700">
                                                    <div className="w-1.5 h-1.5 rounded-full bg-slate-400"></div>
                                                    {row.reversalBy?.name || row.reversalBy?.username || 'System'}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className={`text-[10px] font-black px-2 py-1 rounded uppercase ${row.reversalType === 'TO_OLD' ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'
                                                    }`}>
                                                    {row.reversalType}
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

            {/* Total Summary Footer (Floating) */}
            {history.length > 0 && (
                <div className="fixed bottom-0 left-0 right-0 bg-slate-900 text-white py-4 px-8 border-t border-slate-800 shadow-[0_-10px_40px_rgba(0,0,0,0.3)] z-40">
                    <div className="max-w-[1600px] mx-auto flex justify-between items-center">
                        <div className="flex gap-12">
                            <SummaryItem label="Total Quantity" value={history.reduce((sum, h) => sum + h.quantity, 0)} unit="PCS" />
                            <SummaryItem label="Total Gross" value={history.reduce((sum, h) => sum + Number(h.grossWeight), 0).toFixed(3)} unit="G" />
                            <SummaryItem label="Total Stone" value={history.reduce((sum, h) => sum + Number(h.stoneWeight), 0).toFixed(3)} unit="G" />
                        </div>
                        <div className="flex flex-col items-end">
                            <span className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mb-1">Overall Net Wt</span>
                            <span className="text-3xl font-black text-rose-500 tracking-tighter">
                                {history.reduce((sum, h) => sum + Number(h.netWeight), 0).toFixed(3)}
                                <span className="text-sm ml-2 opacity-50">GRAMS</span>
                            </span>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

function DetailField({ label, value, unit, icon }) {
    const { theme } = useTheme();
    return (
        <div className="flex flex-col group transition-all">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-2">
                <span className="p-1 px-1.5 rounded-md bg-slate-50 text-slate-500 group-hover:bg-primary-light group-hover:text-primary transition-colors">
                    {icon}
                </span>
                {label}
            </span>
            <div className="flex items-baseline gap-1">
                <span className="text-sm font-semibold text-slate-900">{value}</span>
                {unit && <span className="text-xs font-bold text-slate-400">{unit}</span>}
            </div>
        </div>
    );
}

function SummaryItem({ label, value, unit }) {
    return (
        <div className="flex flex-col">
            <span className="text-xs text-slate-500 font-semibold uppercase tracking-wider mb-1">{label}</span>
            <div className="flex items-baseline gap-1">
                <span className="text-lg font-bold text-slate-900">{value}</span>
                <span className="text-xs font-medium text-slate-400">{unit}</span>
            </div>
        </div>
    );
}
