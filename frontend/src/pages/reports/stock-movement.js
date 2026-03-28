import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import api from '@/lib/api';
import {
    FiFilter, FiBox, FiCalendar, FiArrowDownLeft, FiArrowUpRight, FiPrinter, FiDownload, FiSearch, FiRefreshCw
} from 'react-icons/fi';
import { toast } from 'react-toastify';
import { useReactToPrint } from 'react-to-print';
import SearchableSelect from '@/components/SearchableSelect';
import { useTheme } from '@/context/ThemeContext';

export default function StockMovementRegister() {
    const { theme } = useTheme();
    const [products, setProducts] = useState([]);
    const [selectedProduct, setSelectedProduct] = useState('');
    const [branches, setBranches] = useState([]);
    const [selectedBranch, setSelectedBranch] = useState('');
    const [startDate, setStartDate] = useState(new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0]);
    const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
    const [loading, setLoading] = useState(false);
    const [reportData, setReportData] = useState(null);
    const [user, setUser] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const componentRef = useRef();

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            const u = JSON.parse(storedUser);
            setUser(u);
            if (u.role !== 'admin' && u.branchType !== 'HEAD_OFFICE') {
                setSelectedBranch(u.branchId?.toString() || '');
            }
        }
        fetchInitialData();
    }, []);

    const fetchInitialData = async () => {
        try {
            const [prodRes, branchRes] = await Promise.all([
                api.get('/products'),
                api.get('/branches')
            ]);
            setProducts(prodRes.data.map(p => ({ label: `${p.name} (${p.barcode || 'No SKU'})`, value: p.id })));
            setBranches(branchRes.data);
        } catch (err) {
            console.error(err);
            toast.error("Failed to load products/branches");
        }
    };

    const fetchReport = async () => {
        if (!selectedProduct) {
            toast.warning("Please select a product");
            return;
        }
        try {
            setLoading(true);
            const { data } = await api.get('/reports/stock-movement', {
                params: {
                    productId: selectedProduct,
                    branchId: selectedBranch,
                    startDate,
                    endDate
                }
            });
            setReportData(data);
        } catch (err) {
            console.error(err);
            toast.error(err.response?.data?.error || "Failed to fetch report");
        } finally {
            setLoading(false);
        }
    };

    const handlePrint = useReactToPrint({ contentRef: componentRef });

    const filteredMovements = reportData?.movements.filter(move =>
        move.reference.toLowerCase().includes(searchTerm.toLowerCase()) ||
        move.party.toLowerCase().includes(searchTerm.toLowerCase()) ||
        move.type.toLowerCase().includes(searchTerm.toLowerCase())
    ) || [];

    const handleExport = () => {
        if (!reportData) return;
        const csvContent = [
            ['Date', 'Reference', 'Type', 'Party', 'In Qty', 'In Wt', 'Out Qty', 'Out Wt', 'Balance Qty', 'Balance Wt'],
            ['Opening Balance', '', '', '', '', '', '', '', reportData.openingStock, reportData.openingWeight?.toFixed(3) || '0.000'],
            ...filteredMovements.map(m => [
                new Date(m.date).toLocaleDateString(),
                m.reference,
                m.type,
                m.party,
                m.inQty,
                m.inWt?.toFixed(3) || '0.000',
                m.outQty,
                m.outWt?.toFixed(3) || '0.000',
                m.balance,
                m.balanceWt?.toFixed(3) || '0.000'
            ])
        ].map(row => row.join(',')).join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `stock-movement-${selectedProduct}-${startDate}.csv`;
        a.click();
    };

    const totalIn = reportData?.movements.reduce((sum, m) => sum + m.inQty, 0) || 0;
    const totalInWt = reportData?.movements.reduce((sum, m) => sum + (m.inWt || 0), 0) || 0;
    const totalOut = reportData?.movements.reduce((sum, m) => sum + m.outQty, 0) || 0;
    const totalOutWt = reportData?.movements.reduce((sum, m) => sum + (m.outWt || 0), 0) || 0;

    return (
        <div className="p-6 w-full mx-auto">
            <Head>
                <title>Stock Movement | {theme.companyProfile?.companyName || 'Jewellery ERP'}</title>
            </Head>
            {/* Header */}
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">Stock Movement Register</h1>
                    <p className="text-slate-500 text-sm mt-1">Detailed transaction log for personal stock tracking</p>
                </div>
                <div className="flex gap-3">
                    <button
                        onClick={handlePrint}
                        disabled={!reportData}
                        className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg font-semibold text-sm flex items-center gap-2 hover:bg-slate-50 transition-all disabled:opacity-50"
                    >
                        <FiPrinter size={16} /> Print Report
                    </button>
                    <button
                        onClick={handleExport}
                        disabled={!reportData}
                        className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg font-semibold text-sm flex items-center gap-2 hover:bg-slate-50 transition-all disabled:opacity-50"
                    >
                        <FiDownload size={16} /> Export CSV
                    </button>
                    <button
                        onClick={fetchReport}
                        disabled={loading}
                        className="bg-primary text-white px-5 py-2 rounded-lg font-semibold text-sm flex items-center gap-2 hover:bg-primary-dark transition-all shadow-sm disabled:opacity-50"
                        style={{ backgroundColor: theme.primaryColor }}
                    >
                        <FiRefreshCw size={16} className={loading ? 'animate-spin' : ''} /> {loading ? "Loading..." : "Generate"}
                    </button>
                </div>
            </div>

            {/* Filters */}
            <div className="flex flex-col gap-4 mb-6">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="lg:col-span-2 flex flex-col gap-1">
                        <label className="text-[10px] font-bold text-slate-500 uppercase">Select Product</label>
                        <SearchableSelect
                            options={products}
                            value={selectedProduct}
                            onChange={setSelectedProduct}
                            placeholder="Search product by name or barcode..."
                        />
                    </div>
                    <div className="flex flex-col gap-1">
                        <label className="text-[10px] font-bold text-slate-500 uppercase flex items-center gap-1"><FiCalendar /> From Date</label>
                        <input
                            type="date"
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                            value={startDate}
                            onChange={e => setStartDate(e.target.value)}
                        />
                    </div>
                    <div className="flex flex-col gap-1">
                        <label className="text-[10px] font-bold text-slate-500 uppercase flex items-center gap-1"><FiCalendar /> To Date</label>
                        <input
                            type="date"
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                            value={endDate}
                            onChange={e => setEndDate(e.target.value)}
                        />
                    </div>
                </div>

                <div className="flex flex-col md:flex-row gap-4 items-end">
                    <div className="flex flex-col gap-1 w-full md:w-64">
                        <label className="text-[10px] font-bold text-slate-500 uppercase">Branch</label>
                        <SearchableSelect
                            options={[
                                ...(user?.role === 'admin' || user?.branchType === 'HEAD_OFFICE' ? [{ value: 'all', label: 'All Branches' }] : []),
                                ...branches.map(b => ({ value: b.id.toString(), label: b.name }))
                            ]}
                            value={selectedBranch}
                            onChange={(val) => setSelectedBranch(val)}
                            disabled={user?.role !== 'admin' && user?.branchType !== 'HEAD_OFFICE'}
                            placeholder="Select Branch..."
                            className="w-full"
                        />
                    </div>
                    <div className="relative flex-1">
                        <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                        <input
                            type="text"
                            placeholder="Filter by reference, party or type..."
                            className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                </div>
            </div>

            {/* Summary Cards (Only when report is loaded) */}
            {reportData && (
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
                    <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Opening Stock</p>
                        <div className="flex flex-col gap-0.5">
                            <h3 className="text-xl font-bold text-slate-800">{reportData.openingStock.toLocaleString()}</h3>
                            <span className="text-sm font-semibold text-slate-500">{reportData.openingWeight?.toFixed(3) || '0.000'} g</span>
                        </div>
                    </div>
                    <div className="bg-emerald-50 p-4 rounded-xl border border-emerald-100 shadow-sm">
                        <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider mb-1">Total In (+)</p>
                        <div className="flex flex-col gap-0.5">
                            <h3 className="text-xl font-bold text-emerald-700">+{totalIn.toLocaleString()}</h3>
                            <span className="text-sm font-semibold text-emerald-600">+{totalInWt.toFixed(3)} g</span>
                        </div>
                    </div>
                    <div className="bg-red-50 p-4 rounded-xl border border-red-100 shadow-sm">
                        <p className="text-[10px] font-bold text-red-600 uppercase tracking-wider mb-1">Total Out (-)</p>
                        <div className="flex flex-col gap-0.5">
                            <h3 className="text-xl font-bold text-red-700">-{totalOut.toLocaleString()}</h3>
                            <span className="text-sm font-semibold text-red-500">-{totalOutWt.toFixed(3)} g</span>
                        </div>
                    </div>
                    <div className="bg-slate-900 p-4 rounded-xl shadow-md text-white">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Closing Stock</p>
                        <div className="flex flex-col gap-0.5">
                            <h3 className="text-xl font-bold text-white">{reportData.closingStock.toLocaleString()}</h3>
                            <span className="text-sm font-semibold text-slate-300">{reportData.closingWeight?.toFixed(3) || '0.000'} g</span>
                        </div>
                    </div>
                </div>
            )}

            {loading ? (
                <div className="text-center py-12 text-slate-400 font-medium">Fetching movement register...</div>
            ) : reportData ? (
                <div className="card shadow-md border border-slate-200 overflow-hidden" ref={componentRef}>
                    <div className="p-8 hidden print:block border-b-2 border-slate-200">
                        <h2 className="text-2xl font-bold text-slate-800">Stock Movement Register</h2>
                        <p className="text-slate-600 font-medium">{products.find(p => p.value === selectedProduct)?.label}</p>
                        <p className="text-sm mt-1">Period: {startDate} to {endDate}</p>
                    </div>

                    <div className="table-container">
                        <table className="table-modern">
                            <thead>
                                <tr>
                                    <th style={{ width: '4%' }} rowSpan="2">#</th>
                                    <th style={{ width: '10%' }} rowSpan="2">Date</th>
                                    <th style={{ width: '14%' }} rowSpan="2">Reference</th>
                                    <th style={{ width: '12%' }} rowSpan="2">Type</th>
                                    <th style={{ width: '18%' }} rowSpan="2">Party/Details</th>
                                    <th style={{ width: '14%' }} colSpan="2" className="text-center text-emerald-700 bg-emerald-50/50 border-l border-emerald-100">In (+)</th>
                                    <th style={{ width: '14%' }} colSpan="2" className="text-center text-red-700 bg-red-50/50 border-l border-red-100">Out (-)</th>
                                    <th style={{ width: '14%' }} colSpan="2" className="text-center border-l border-slate-200">Balance</th>
                                </tr>
                                <tr className="text-xs">
                                    <th className="text-center bg-emerald-50/50 border-l border-emerald-100">Qty</th>
                                    <th className="text-center bg-emerald-50/50">Wt (g)</th>
                                    <th className="text-center bg-red-50/50 border-l border-red-100">Qty</th>
                                    <th className="text-center bg-red-50/50">Wt (g)</th>
                                    <th className="text-center border-l border-slate-200">Qty</th>
                                    <th className="text-right pr-4">Wt (g)</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr className="bg-slate-50/80 font-bold text-slate-600 border-b-2 border-slate-200">
                                    <td colSpan={5} className="text-sm py-3 px-6 italic text-right border-r border-slate-200">Opening Balance as on {startDate}</td>
                                    <td colSpan={2} className="text-center border-r border-slate-200 bg-slate-100/50">-</td>
                                    <td colSpan={2} className="text-center border-r border-slate-200 bg-slate-100/50">-</td>
                                    <td className="text-center font-black text-slate-800 text-[13px] border-l border-slate-200">{reportData.openingStock.toLocaleString()}</td>
                                    <td className="text-right font-black text-slate-800 pr-4 text-[13px]">{reportData.openingWeight?.toFixed(3) || '0.000'}</td>
                                </tr>
                                {filteredMovements.length === 0 ? (
                                    <tr>
                                        <td colSpan="11" className="text-center py-8 text-slate-400 italic">
                                            No movement transactions found
                                        </td>
                                    </tr>
                                ) : (
                                    filteredMovements.map((move, index) => (
                                        <tr key={index} className="hover:bg-slate-50/50">
                                            <td className="text-slate-500">{index + 1}</td>
                                            <td className="text-[11px] font-medium text-slate-600 tracking-tight">
                                                {new Date(move.date).toLocaleDateString()}
                                            </td>
                                            <td>
                                                <span className="font-bold text-slate-700 text-xs text-primary" style={{ color: theme.primaryColor }}>
                                                    #{move.reference}
                                                </span>
                                            </td>
                                            <td>
                                                <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${move.inQty > 0 || move.inWt > 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
                                                    {move.type}
                                                </span>
                                            </td>
                                            <td className="text-[11px] font-semibold text-slate-700 truncate max-w-[150px]" title={move.party || '-'}>
                                                {move.party || '-'}
                                            </td>
                                            <td className="text-center font-bold text-emerald-600 text-[11px] tabular-nums bg-emerald-50/10 border-l border-slate-100">
                                                {move.inQty > 0 ? `+${move.inQty.toLocaleString()}` : '-'}
                                            </td>
                                            <td className="text-center font-bold text-emerald-600 text-[11px] tabular-nums bg-emerald-50/10">
                                                {move.inWt > 0 ? `+${move.inWt.toFixed(3)}` : '-'}
                                            </td>
                                            <td className="text-center font-bold text-red-500 text-[11px] tabular-nums bg-red-50/10 border-l border-slate-100">
                                                {move.outQty > 0 ? `-${move.outQty.toLocaleString()}` : '-'}
                                            </td>
                                            <td className="text-center font-bold text-red-500 text-[11px] tabular-nums bg-red-50/10">
                                                {move.outWt > 0 ? `-${move.outWt.toFixed(3)}` : '-'}
                                            </td>
                                            <td className="text-center font-black text-slate-800 text-[12px] tabular-nums border-l border-slate-200">
                                                {move.balance.toLocaleString()}
                                            </td>
                                            <td className="text-right font-black text-slate-800 text-[12px] tabular-nums pr-4">
                                                {move.balanceWt?.toFixed(3) || '0.000'}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Summary Footer */}
                    <div className="bg-slate-50 border-t border-slate-300 px-6 py-4 flex justify-between items-center">
                        <div className="text-sm text-slate-600">
                            Showing <span className="font-semibold">{filteredMovements.length}</span> transactions
                        </div>
                        <div className="flex gap-8 text-[13px]">
                            <div className="flex gap-4">
                                <div className="flex flex-col items-center">
                                    <span className="text-[10px] font-bold text-slate-400 uppercase">Movement In Qty</span>
                                    <span className="font-bold text-emerald-600">+{totalIn.toLocaleString()}</span>
                                </div>
                                <div className="flex flex-col items-center border-l pl-4 border-slate-200">
                                    <span className="text-[10px] font-bold text-slate-400 uppercase">Movement In Wt</span>
                                    <span className="font-bold text-emerald-600">+{totalInWt.toFixed(3)}g</span>
                                </div>
                            </div>

                            <div className="flex gap-4 border-l px-4 border-slate-200">
                                <div className="flex flex-col items-center">
                                    <span className="text-[10px] font-bold text-slate-400 uppercase">Movement Out Qty</span>
                                    <span className="font-bold text-red-500">-{totalOut.toLocaleString()}</span>
                                </div>
                                <div className="flex flex-col items-center border-l pl-4 border-slate-200">
                                    <span className="text-[10px] font-bold text-slate-400 uppercase">Movement Out Wt</span>
                                    <span className="font-bold text-red-500">-{totalOutWt.toFixed(3)}g</span>
                                </div>
                            </div>

                            <div className="flex gap-4 border-l pl-4 border-slate-300">
                                <div className="flex flex-col items-end">
                                    <span className="text-[10px] font-bold text-slate-500 uppercase">Closing Qty</span>
                                    <span className="font-black text-slate-900 text-[15px]">
                                        {reportData.closingStock.toLocaleString()}
                                    </span>
                                </div>
                                <div className="flex flex-col items-end">
                                    <span className="text-[10px] font-bold text-slate-500 uppercase">Closing Weight</span>
                                    <span className="font-black text-slate-900 text-[15px]" style={{ color: theme.primaryColor }}>
                                        {reportData.closingWeight?.toFixed(3) || '0.000'} g
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            ) : (
                <div className="bg-white rounded-2xl border-2 border-dashed border-slate-200 py-32 flex flex-col items-center justify-center text-slate-400">
                    <div className="w-16 h-16 rounded-full bg-slate-50 flex items-center justify-center mb-4">
                        <FiBox size={32} />
                    </div>
                    <p className="font-bold text-slate-500">No Product Selected</p>
                    <p className="text-sm">Select a product above and click 'Generate' to view its history</p>
                </div>
            )
            }
        </div >
    );
}
