import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import api from '@/lib/api';
import {
    FiBox, FiPrinter, FiDownload, FiCalendar, FiActivity, FiSearch, FiRefreshCw
} from 'react-icons/fi';
import { toast } from 'react-toastify';
import { useReactToPrint } from 'react-to-print';
import SearchableSelect from '@/components/SearchableSelect';
import { useTheme } from '@/context/ThemeContext';

export default function CategoryStockRegister() {
    const { theme } = useTheme();
    const [reportData, setReportData] = useState([]);
    const [branches, setBranches] = useState([]);
    const [selectedBranch, setSelectedBranch] = useState('');
    const [startDate, setStartDate] = useState(new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0]);
    const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
    const [loading, setLoading] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [user, setUser] = useState(null);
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
            const [branchRes] = await Promise.all([
                api.get('/branches')
            ]);
            setBranches(branchRes.data);
        } catch (err) {
            console.error(err);
            toast.error("Failed to load branches");
        }
    };

    const fetchReport = async () => {
        if (!user) return;
        try {
            setLoading(true);
            const { data } = await api.get('/reports/stock-register', {
                params: {
                    branchId: selectedBranch,
                    startDate,
                    endDate
                }
            });
            setReportData(data);
        } catch (err) {
            console.error(err);
            toast.error("Failed to fetch register data");
        } finally {
            setLoading(false);
        }
    };

    const handlePrint = useReactToPrint({ contentRef: componentRef });

    const filteredData = reportData.filter(item =>
        item.categoryName.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const totals = filteredData.reduce((acc, c) => {
        ['opening', 'closing'].forEach(k => {
            acc[k].qty += c[k].qty || 0;
            acc[k].gw += c[k].gw || 0;
            acc[k].sw += c[k].sw || 0;
            acc[k].nw += c[k].nw || 0;
        });
        ['purchase', 'saleReturn', 'transferIn', 'receipt', 'oldGold'].forEach(k => {
            acc.inward[k].qty += c.inward[k]?.qty || 0;
            acc.inward[k].gw += c.inward[k]?.gw || 0;
            acc.inward[k].sw += c.inward[k]?.sw || 0;
            acc.inward[k].nw += c.inward[k]?.nw || 0;
        });
        ['sale', 'issue', 'transferOut', 'purchaseReturn', 'melting', 'oldGoldSale'].forEach(k => {
            acc.outward[k].qty += c.outward[k]?.qty || 0;
            acc.outward[k].gw += c.outward[k]?.gw || 0;
            acc.outward[k].sw += c.outward[k]?.sw || 0;
            acc.outward[k].nw += c.outward[k]?.nw || 0;
        });
        return acc;
    }, {
        opening: { qty: 0, gw: 0, sw: 0, nw: 0 },
        inward: { 
            purchase: { qty: 0, gw: 0, sw: 0, nw: 0 }, 
            saleReturn: { qty: 0, gw: 0, sw: 0, nw: 0 }, 
            transferIn: { qty: 0, gw: 0, sw: 0, nw: 0 }, 
            receipt: { qty: 0, gw: 0, sw: 0, nw: 0 },
            oldGold: { qty: 0, gw: 0, sw: 0, nw: 0 }
        },
        outward: { 
            sale: { qty: 0, gw: 0, sw: 0, nw: 0 }, 
            issue: { qty: 0, gw: 0, sw: 0, nw: 0 }, 
            transferOut: { qty: 0, gw: 0, sw: 0, nw: 0 }, 
            purchaseReturn: { qty: 0, gw: 0, sw: 0, nw: 0 }, 
            melting: { qty: 0, gw: 0, sw: 0, nw: 0 },
            oldGoldSale: { qty: 0, gw: 0, sw: 0, nw: 0 }
        },
        closing: { qty: 0, gw: 0, sw: 0, nw: 0 }
    });

    const handleExport = () => {
        if (!reportData || reportData.length === 0) return;
        const csvContent = [
            // Row 1: Group Headers
            ['Category',
                'Opening', '', '', '',
                'Purchases', '', '', '',
                'Sales Returns', '', '', '',
                'Transfers In', '', '', '',
                'Material Receipts', '', '', '',
                'Old Gold Purchase', '', '', '',
                'Sales', '', '', '',
                'Material Issues', '', '', '',
                'Transfers Out', '', '', '',
                'Purchase Returns', '', '', '',
                'Melting Out', '', '', '',
                'Old Gold Sale', '', '', '',
                'Closing', '', '', ''],
            // Row 2: Sub Headers
            ['',
                'Qty', 'GW', 'SW', 'NW',
                'Qty', 'GW', 'SW', 'NW',
                'Qty', 'GW', 'SW', 'NW',
                'Qty', 'GW', 'SW', 'NW',
                'Qty', 'GW', 'SW', 'NW',
                'Qty', 'GW', 'SW', 'NW',
                'Qty', 'GW', 'SW', 'NW',
                'Qty', 'GW', 'SW', 'NW',
                'Qty', 'GW', 'SW', 'NW',
                'Qty', 'GW', 'SW', 'NW',
                'Qty', 'GW', 'SW', 'NW'],
            // Data Rows
            ...filteredData.map(c => [
                c.categoryName,

                c.opening.qty, c.opening.gw.toFixed(3), c.opening.sw.toFixed(3), c.opening.nw.toFixed(3),

                c.inward.purchase.qty, c.inward.purchase.gw.toFixed(3), c.inward.purchase.sw.toFixed(3), c.inward.purchase.nw.toFixed(3),
                c.inward.saleReturn.qty, c.inward.saleReturn.gw.toFixed(3), c.inward.saleReturn.sw.toFixed(3), c.inward.saleReturn.nw.toFixed(3),
                c.inward.transferIn.qty, c.inward.transferIn.gw.toFixed(3), c.inward.transferIn.sw.toFixed(3), c.inward.transferIn.nw.toFixed(3),
                c.inward.receipt.qty, c.inward.receipt.gw.toFixed(3), c.inward.receipt.sw.toFixed(3), c.inward.receipt.nw.toFixed(3),
                c.inward.oldGold?.qty || 0, (c.inward.oldGold?.gw || 0).toFixed(3), (c.inward.oldGold?.sw || 0).toFixed(3), (c.inward.oldGold?.nw || 0).toFixed(3),

                c.outward.sale.qty, c.outward.sale.gw.toFixed(3), c.outward.sale.sw.toFixed(3), c.outward.sale.nw.toFixed(3),
                c.outward.issue.qty, c.outward.issue.gw.toFixed(3), c.outward.issue.sw.toFixed(3), c.outward.issue.nw.toFixed(3),
                c.outward.transferOut.qty, c.outward.transferOut.gw.toFixed(3), c.outward.transferOut.sw.toFixed(3), c.outward.transferOut.nw.toFixed(3),
                c.outward.purchaseReturn.qty, c.outward.purchaseReturn.gw.toFixed(3), c.outward.purchaseReturn.sw.toFixed(3), c.outward.purchaseReturn.nw.toFixed(3),
                c.outward.melting.qty, c.outward.melting.gw.toFixed(3), c.outward.melting.sw.toFixed(3), c.outward.melting.nw.toFixed(3),
                c.outward.oldGoldSale?.qty || 0, (c.outward.oldGoldSale?.gw || 0).toFixed(3), (c.outward.oldGoldSale?.sw || 0).toFixed(3), (c.outward.oldGoldSale?.nw || 0).toFixed(3),

                c.closing.qty, c.closing.gw.toFixed(3), c.closing.sw.toFixed(3), c.closing.nw.toFixed(3)
            ]),
            // Footer Totals Row
            ['Summary Totals',
                totals.opening.qty, totals.opening.gw.toFixed(3), totals.opening.sw.toFixed(3), totals.opening.nw.toFixed(3),
                totals.inward.purchase.qty, totals.inward.purchase.gw.toFixed(3), totals.inward.purchase.sw.toFixed(3), totals.inward.purchase.nw.toFixed(3),
                totals.inward.saleReturn.qty, totals.inward.saleReturn.gw.toFixed(3), totals.inward.saleReturn.sw.toFixed(3), totals.inward.saleReturn.nw.toFixed(3),
                totals.inward.transferIn.qty, totals.inward.transferIn.gw.toFixed(3), totals.inward.transferIn.sw.toFixed(3), totals.inward.transferIn.nw.toFixed(3),
                totals.inward.receipt.qty, totals.inward.receipt.gw.toFixed(3), totals.inward.receipt.sw.toFixed(3), totals.inward.receipt.nw.toFixed(3),
                totals.inward.oldGold.qty, totals.inward.oldGold.gw.toFixed(3), totals.inward.oldGold.sw.toFixed(3), totals.inward.oldGold.nw.toFixed(3),
                totals.outward.sale.qty, totals.outward.sale.gw.toFixed(3), totals.outward.sale.sw.toFixed(3), totals.outward.sale.nw.toFixed(3),
                totals.outward.issue.qty, totals.outward.issue.gw.toFixed(3), totals.outward.issue.sw.toFixed(3), totals.outward.issue.nw.toFixed(3),
                totals.outward.transferOut.qty, totals.outward.transferOut.gw.toFixed(3), totals.outward.transferOut.sw.toFixed(3), totals.outward.transferOut.nw.toFixed(3),
                totals.outward.purchaseReturn.qty, totals.outward.purchaseReturn.gw.toFixed(3), totals.outward.purchaseReturn.sw.toFixed(3), totals.outward.purchaseReturn.nw.toFixed(3),
                totals.outward.melting.qty, totals.outward.melting.gw.toFixed(3), totals.outward.melting.sw.toFixed(3), totals.outward.melting.nw.toFixed(3),
                totals.outward.oldGoldSale.qty, totals.outward.oldGoldSale.gw.toFixed(3), totals.outward.oldGoldSale.sw.toFixed(3), totals.outward.oldGoldSale.nw.toFixed(3),
                totals.closing.qty, totals.closing.gw.toFixed(3), totals.closing.sw.toFixed(3), totals.closing.nw.toFixed(3)
            ]
        ].map(row => row.join(',')).join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `category-register-${startDate}-${endDate}.csv`;
        a.click();
    };

    return (
        <div className="p-6 max-w-[100%] mx-auto overflow-x-hidden">
            <Head>
                <title>Category-Wise Stock Register | {theme.companyProfile?.companyName || 'Jewellery ERP'}</title>
            </Head>
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">Category-Wise Stock Register</h1>
                    <p className="text-slate-500 text-sm mt-1">Full macroscopic view of stock movement by category</p>
                </div>
                <div className="flex gap-3">
                    <button onClick={handlePrint} className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg font-semibold text-sm flex items-center gap-2 hover:bg-slate-50 transition-all">
                        <FiPrinter size={16} /> Print
                    </button>
                    <button onClick={handleExport} className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg font-semibold text-sm flex items-center gap-2 hover:bg-slate-50 transition-all">
                        <FiDownload size={16} /> Export
                    </button>
                    <button onClick={fetchReport} disabled={loading} className="bg-primary text-white px-5 py-2 rounded-lg font-semibold text-sm flex items-center gap-2 transition-all shadow-sm disabled:opacity-50" style={{ backgroundColor: theme.primaryColor }}>
                        <FiRefreshCw size={16} className={loading ? 'animate-spin' : ''} /> {loading ? "Loading..." : "Generate"}
                    </button>
                </div>
            </div>

            <div className="flex flex-col gap-4 mb-6">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="flex flex-col gap-1">
                        <label className="text-[10px] font-bold text-slate-500 uppercase flex items-center gap-1"><FiCalendar /> From Date</label>
                        <input type="date" className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none" value={startDate} onChange={e => setStartDate(e.target.value)} />
                    </div>
                    <div className="flex flex-col gap-1">
                        <label className="text-[10px] font-bold text-slate-500 uppercase flex items-center gap-1"><FiCalendar /> To Date</label>
                        <input type="date" className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none" value={endDate} onChange={e => setEndDate(e.target.value)} />
                    </div>
                    <div className="flex flex-col gap-1">
                        <label className="text-[10px] font-bold text-slate-500 uppercase">Branch</label>
                        <SearchableSelect
                            options={[{ value: 'all', label: 'All Branches' }, ...branches.map(b => ({ value: b.id.toString(), label: b.name }))]}
                            value={selectedBranch}
                            onChange={(val) => setSelectedBranch(val)}
                            disabled={user?.role !== 'admin' && user?.branchType !== 'HEAD_OFFICE'}
                            placeholder="Select Branch..."
                        />
                    </div>
                    <div className="flex flex-col justify-end">
                        <div className="relative">
                            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                            <input type="text" placeholder="Search category..." className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-primary" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
                        </div>
                    </div>
                </div>
            </div>

            {loading ? (
                <div className="text-center py-12 text-slate-400 font-medium flex items-center justify-center gap-3">
                    <FiRefreshCw className="animate-spin" /> Aggregating thousands of categorised records...
                </div>
            ) : filteredData.length > 0 ? (
                <div className="card shadow-md border border-slate-200 overflow-hidden w-full flex flex-col" ref={componentRef}>
                    <div className="overflow-x-auto w-full">
                        <table className="table-modern w-full min-w-max border-collapse">
                            <thead className="sticky top-0 z-10">
                                <tr className="text-sm">
                                    <th rowSpan="2" className="bg-slate-100 border-b border-r border-slate-200 sticky left-0 z-20 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)] min-w-[200px]">Category</th>

                                    <th colSpan="4" className="text-center bg-slate-50 border-b border-r border-slate-200 text-slate-700">Opening Balance</th>

                                    <th colSpan="4" className="text-center bg-emerald-50 border-b border-r border-emerald-100 text-emerald-800">Purchases</th>
                                    <th colSpan="4" className="text-center bg-emerald-50 border-b border-r border-emerald-100 text-emerald-800">Sales Returns</th>
                                    <th colSpan="4" className="text-center bg-emerald-50 border-b border-r border-emerald-100 text-emerald-800">Transfers In</th>
                                    <th colSpan="4" className="text-center bg-emerald-50 border-b border-r border-emerald-100 text-emerald-800">Material Receipts</th>
                                    <th colSpan="4" className="text-center bg-emerald-50 border-b border-r border-emerald-200 text-emerald-800">Old Gold</th>

                                    <th colSpan="4" className="text-center bg-rose-50 border-b border-r border-rose-100 text-rose-800">Sales</th>
                                    <th colSpan="4" className="text-center bg-rose-50 border-b border-r border-rose-100 text-rose-800">Material Issues</th>
                                    <th colSpan="4" className="text-center bg-rose-50 border-b border-r border-rose-100 text-rose-800">Transfers Out</th>
                                    <th colSpan="4" className="text-center bg-rose-50 border-b border-r border-rose-100 text-rose-800">Purchase Returns</th>
                                    <th colSpan="4" className="text-center bg-rose-50 border-b border-r border-rose-100 text-rose-800">Melting Out</th>
                                    <th colSpan="4" className="text-center bg-rose-50 border-b border-r border-rose-200 text-rose-800">Old Gold Sale</th>

                                    <th colSpan="4" className="text-center bg-slate-100 border-b border-slate-200 text-slate-800">Closing Balance</th>
                                </tr>
                                <tr className="text-sm uppercase tracking-wider">
                                    {/* Opening */}
                                    <th className="text-center bg-slate-50/80 border-b border-slate-200">Qty</th>
                                    <th className="text-center bg-slate-50/80 border-b border-slate-200">GW</th>
                                    <th className="text-center bg-slate-50/80 border-b border-slate-200">SW</th>
                                    <th className="text-center bg-slate-50/80 border-b border-r border-slate-200">NW</th>

                                    {/* Inward x5 */}
                                    {[...Array(5)].map((_, i) => (
                                        <React.Fragment key={'in' + i}>
                                            <th className="text-center bg-emerald-50/80 border-b border-emerald-100">Qty</th>
                                            <th className="text-center bg-emerald-50/80 border-b border-emerald-100">GW</th>
                                            <th className="text-center bg-emerald-50/80 border-b border-emerald-100">SW</th>
                                            <th className={`text-center bg-emerald-50/80 border-b border-r ${i === 4 ? 'border-emerald-200' : 'border-emerald-100'}`}>NW</th>
                                        </React.Fragment>
                                    ))}

                                    {/* Outward x6 */}
                                    {[...Array(6)].map((_, i) => (
                                        <React.Fragment key={'out' + i}>
                                            <th className="text-center bg-rose-50/80 border-b border-rose-100">Qty</th>
                                            <th className="text-center bg-rose-50/80 border-b border-rose-100">GW</th>
                                            <th className="text-center bg-rose-50/80 border-b border-rose-100">SW</th>
                                            <th className={`text-center bg-rose-50/80 border-b border-r ${i === 5 ? 'border-rose-200' : 'border-rose-100'}`}>NW</th>
                                        </React.Fragment>
                                    ))}

                                    {/* Closing */}
                                    <th className="text-center bg-slate-100 border-b border-slate-200 text-slate-800">Qty</th>
                                    <th className="text-center bg-slate-100 border-b border-slate-200 text-slate-800">GW</th>
                                    <th className="text-center bg-slate-100 border-b border-slate-200 text-slate-800">SW</th>
                                    <th className="text-center bg-slate-100 border-b border-slate-200 text-slate-800">NW</th>
                                </tr>
                            </thead>
                            <tbody className="text-sm">
                                {filteredData.map((c, i) => (
                                    <tr key={c.categoryId} className="hover:bg-slate-50 border-b border-slate-100">
                                        <td className="text-slate-700 border-r border-slate-200 sticky left-0 bg-white shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)] z-10">{c.categoryName}</td>

                                        {/* Opening */}
                                        <td className="text-center text-slate-600 tabular-nums">{c.opening.qty}</td>
                                        <td className="text-right pr-2 text-slate-600 tabular-nums">{c.opening.gw.toFixed(3)}</td>
                                        <td className="text-right pr-2 text-slate-600 tabular-nums">{c.opening.sw.toFixed(3)}</td>
                                        <td className="text-right pr-2 text-slate-800 tabular-nums border-r border-slate-200">{c.opening.nw.toFixed(3)}</td>

                                        {/* Purchases */}
                                        <td className="text-center text-emerald-600 tabular-nums bg-emerald-50/30">{c.inward.purchase.qty}</td>
                                        <td className="text-right pr-2 text-emerald-600 tabular-nums bg-emerald-50/30">{c.inward.purchase.gw.toFixed(3)}</td>
                                        <td className="text-right pr-2 text-emerald-600 tabular-nums bg-emerald-50/30">{c.inward.purchase.sw.toFixed(3)}</td>
                                        <td className="text-right pr-2 text-emerald-700 tabular-nums bg-emerald-50/30 border-r border-emerald-100/50">{c.inward.purchase.nw.toFixed(3)}</td>

                                        {/* Sales Returns */}
                                        <td className="text-center text-emerald-600 tabular-nums bg-emerald-50/10">{c.inward.saleReturn.qty}</td>
                                        <td className="text-right pr-2 text-emerald-600 tabular-nums bg-emerald-50/10">{c.inward.saleReturn.gw.toFixed(3)}</td>
                                        <td className="text-right pr-2 text-emerald-600 tabular-nums bg-emerald-50/10">{c.inward.saleReturn.sw.toFixed(3)}</td>
                                        <td className="text-right pr-2 text-emerald-700 tabular-nums bg-emerald-50/10 border-r border-emerald-100/50">{c.inward.saleReturn.nw.toFixed(3)}</td>

                                        {/* Transfers In */}
                                        <td className="text-center text-emerald-600 tabular-nums bg-emerald-50/30">{c.inward.transferIn.qty}</td>
                                        <td className="text-right pr-2 text-emerald-600 tabular-nums bg-emerald-50/30">{c.inward.transferIn.gw.toFixed(3)}</td>
                                        <td className="text-right pr-2 text-emerald-600 tabular-nums bg-emerald-50/30">{c.inward.transferIn.sw.toFixed(3)}</td>
                                        <td className="text-right pr-2 text-emerald-700 tabular-nums bg-emerald-50/30 border-r border-emerald-100/50">{c.inward.transferIn.nw.toFixed(3)}</td>

                                        {/* Material Receipts */}
                                        <td className="text-center text-emerald-600 tabular-nums bg-emerald-50/10">{c.inward.receipt.qty}</td>
                                        <td className="text-right pr-2 text-emerald-600 tabular-nums bg-emerald-50/10">{c.inward.receipt.gw.toFixed(3)}</td>
                                        <td className="text-right pr-2 text-emerald-600 tabular-nums bg-emerald-50/10">{c.inward.receipt.sw.toFixed(3)}</td>
                                        <td className="text-right pr-2 text-emerald-700 tabular-nums bg-emerald-50/10 border-r border-emerald-100/50">{c.inward.receipt.nw.toFixed(3)}</td>

                                        {/* Old Gold Purchase */}
                                        <td className="text-center text-emerald-600 tabular-nums bg-emerald-50/30">{c.inward.oldGold?.qty || 0}</td>
                                        <td className="text-right pr-2 text-emerald-600 tabular-nums bg-emerald-50/30">{(c.inward.oldGold?.gw || 0).toFixed(3)}</td>
                                        <td className="text-right pr-2 text-emerald-600 tabular-nums bg-emerald-50/30">{(c.inward.oldGold?.sw || 0).toFixed(3)}</td>
                                        <td className="text-right pr-2 text-emerald-700 tabular-nums bg-emerald-50/30 border-r border-emerald-200">{(c.inward.oldGold?.nw || 0).toFixed(3)}</td>

                                        {/* Sales */}
                                        <td className="text-center text-rose-600 tabular-nums bg-rose-50/30">{c.outward.sale.qty}</td>
                                        <td className="text-right pr-2 text-rose-600 tabular-nums bg-rose-50/30">{c.outward.sale.gw.toFixed(3)}</td>
                                        <td className="text-right pr-2 text-rose-600 tabular-nums bg-rose-50/30">{c.outward.sale.sw.toFixed(3)}</td>
                                        <td className="text-right pr-2 text-rose-700 tabular-nums bg-rose-50/30 border-r border-rose-100/50">{c.outward.sale.nw.toFixed(3)}</td>

                                        {/* Issues */}
                                        <td className="text-center text-rose-600 tabular-nums bg-rose-50/10">{c.outward.issue.qty}</td>
                                        <td className="text-right pr-2 text-rose-600 tabular-nums bg-rose-50/10">{c.outward.issue.gw.toFixed(3)}</td>
                                        <td className="text-right pr-2 text-rose-600 tabular-nums bg-rose-50/10">{c.outward.issue.sw.toFixed(3)}</td>
                                        <td className="text-right pr-2 text-rose-700 tabular-nums bg-rose-50/10 border-r border-rose-100/50">{c.outward.issue.nw.toFixed(3)}</td>

                                        {/* Transfers Out */}
                                        <td className="text-center text-rose-600 tabular-nums bg-rose-50/30">{c.outward.transferOut.qty}</td>
                                        <td className="text-right pr-2 text-rose-600 tabular-nums bg-rose-50/30">{c.outward.transferOut.gw.toFixed(3)}</td>
                                        <td className="text-right pr-2 text-rose-600 tabular-nums bg-rose-50/30">{c.outward.transferOut.sw.toFixed(3)}</td>
                                        <td className="text-right pr-2 text-rose-700 tabular-nums bg-rose-50/30 border-r border-rose-100/50">{c.outward.transferOut.nw.toFixed(3)}</td>

                                        {/* Purchase Returns */}
                                        <td className="text-center text-rose-600 tabular-nums bg-rose-50/10">{c.outward.purchaseReturn.qty}</td>
                                        <td className="text-right pr-2 text-rose-600 tabular-nums bg-rose-50/10">{c.outward.purchaseReturn.gw.toFixed(3)}</td>
                                        <td className="text-right pr-2 text-rose-600 tabular-nums bg-rose-50/10">{c.outward.purchaseReturn.sw.toFixed(3)}</td>
                                        <td className="text-right pr-2 text-rose-700 tabular-nums bg-rose-50/10 border-r border-rose-100/50">{c.outward.purchaseReturn.nw.toFixed(3)}</td>

                                        {/* Melting */}
                                        <td className="text-center text-rose-600 tabular-nums bg-rose-50/10">{c.outward.melting.qty}</td>
                                        <td className="text-right pr-2 text-rose-600 tabular-nums bg-rose-50/10">{c.outward.melting.gw.toFixed(3)}</td>
                                        <td className="text-right pr-2 text-rose-600 tabular-nums bg-rose-50/10">{c.outward.melting.sw.toFixed(3)}</td>
                                        <td className="text-right pr-2 text-rose-700 tabular-nums bg-rose-50/10 border-r border-rose-100/50">{c.outward.melting.nw.toFixed(3)}</td>

                                        {/* Old Gold Sale */}
                                        <td className="text-center text-rose-600 tabular-nums bg-rose-50/30">{c.outward.oldGoldSale?.qty || 0}</td>
                                        <td className="text-right pr-2 text-rose-600 tabular-nums bg-rose-50/30">{(c.outward.oldGoldSale?.gw || 0).toFixed(3)}</td>
                                        <td className="text-right pr-2 text-rose-600 tabular-nums bg-rose-50/30">{(c.outward.oldGoldSale?.sw || 0).toFixed(3)}</td>
                                        <td className="text-right pr-2 text-rose-700 tabular-nums bg-rose-50/30 border-r border-rose-200">{(c.outward.oldGoldSale?.nw || 0).toFixed(3)}</td>

                                        {/* Closing */}
                                        <td className="text-center text-slate-800 tabular-nums bg-slate-50">{c.closing.qty}</td>
                                        <td className="text-right pr-2 text-slate-800 tabular-nums bg-slate-50">{c.closing.gw.toFixed(3)}</td>
                                        <td className="text-right pr-2 text-slate-800 tabular-nums bg-slate-50">{c.closing.sw.toFixed(3)}</td>
                                        <td className="text-right pr-3 text-slate-800 tabular-nums bg-slate-50">{c.closing.nw.toFixed(3)}</td>
                                    </tr>
                                ))}
                            </tbody>
                            <tfoot className="sticky bottom-0 z-20 shadow-[0_-2px_5px_-2px_rgba(0,0,0,0.1)] text-sm font-semibold bg-white border-t-2 border-slate-300">
                                <tr>
                                    <td className="text-slate-800 border-r border-slate-300 sticky left-0 bg-white z-30 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)] py-2 px-1">Summary Totals</td>

                                    {/* Opening Totals */}
                                    <td className="text-center text-slate-700 tabular-nums py-2">{totals.opening.qty}</td>
                                    <td className="text-right pr-2 text-slate-700 tabular-nums py-2">{totals.opening.gw.toFixed(3)}</td>
                                    <td className="text-right pr-2 text-slate-700 tabular-nums py-2">{totals.opening.sw.toFixed(3)}</td>
                                    <td className="text-right pr-2 text-slate-800 tabular-nums border-r border-slate-300 py-2">{totals.opening.nw.toFixed(3)}</td>

                                    {/* Purchase Totals */}
                                    <td className="text-center text-emerald-700 tabular-nums py-2 bg-emerald-50">{totals.inward.purchase.qty}</td>
                                    <td className="text-right pr-2 text-emerald-700 tabular-nums py-2 bg-emerald-50">{totals.inward.purchase.gw.toFixed(3)}</td>
                                    <td className="text-right pr-2 text-emerald-700 tabular-nums py-2 bg-emerald-50">{totals.inward.purchase.sw.toFixed(3)}</td>
                                    <td className="text-right pr-2 text-emerald-800 tabular-nums border-r border-emerald-200 py-2 bg-emerald-50">{totals.inward.purchase.nw.toFixed(3)}</td>

                                    {/* Sale Return Totals */}
                                    <td className="text-center text-emerald-700 tabular-nums py-2">{totals.inward.saleReturn.qty}</td>
                                    <td className="text-right pr-2 text-emerald-700 tabular-nums py-2">{totals.inward.saleReturn.gw.toFixed(3)}</td>
                                    <td className="text-right pr-2 text-emerald-700 tabular-nums py-2">{totals.inward.saleReturn.sw.toFixed(3)}</td>
                                    <td className="text-right pr-2 text-emerald-800 tabular-nums border-r border-emerald-200 py-2">{totals.inward.saleReturn.nw.toFixed(3)}</td>

                                    {/* Transfer In Totals */}
                                    <td className="text-center text-emerald-700 tabular-nums py-2 bg-emerald-50">{totals.inward.transferIn.qty}</td>
                                    <td className="text-right pr-2 text-emerald-700 tabular-nums py-2 bg-emerald-50">{totals.inward.transferIn.gw.toFixed(3)}</td>
                                    <td className="text-right pr-2 text-emerald-700 tabular-nums py-2 bg-emerald-50">{totals.inward.transferIn.sw.toFixed(3)}</td>
                                    <td className="text-right pr-2 text-emerald-800 tabular-nums border-r border-emerald-200 py-2 bg-emerald-50">{totals.inward.transferIn.nw.toFixed(3)}</td>

                                    {/* Material Receipt Totals */}
                                    <td className="text-center text-emerald-700 tabular-nums py-2">{totals.inward.receipt.qty}</td>
                                    <td className="text-right pr-2 text-emerald-700 tabular-nums py-2">{totals.inward.receipt.gw.toFixed(3)}</td>
                                    <td className="text-right pr-2 text-emerald-700 tabular-nums py-2">{totals.inward.receipt.sw.toFixed(3)}</td>
                                    <td className="text-right pr-2 text-emerald-800 tabular-nums border-r border-emerald-200 py-2">{totals.inward.receipt.nw.toFixed(3)}</td>

                                    {/* Old Gold Totals */}
                                    <td className="text-center text-emerald-700 tabular-nums py-2 bg-emerald-50">{totals.inward.oldGold.qty}</td>
                                    <td className="text-right pr-2 text-emerald-700 tabular-nums py-2 bg-emerald-50">{totals.inward.oldGold.gw.toFixed(3)}</td>
                                    <td className="text-right pr-2 text-emerald-700 tabular-nums py-2 bg-emerald-50">{totals.inward.oldGold.sw.toFixed(3)}</td>
                                    <td className="text-right pr-2 text-emerald-800 tabular-nums border-r border-emerald-300 py-2 bg-emerald-50">{totals.inward.oldGold.nw.toFixed(3)}</td>

                                    {/* Sale Totals */}
                                    <td className="text-center text-rose-700 tabular-nums py-2 bg-rose-50">{totals.outward.sale.qty}</td>
                                    <td className="text-right pr-2 text-rose-700 tabular-nums py-2 bg-rose-50">{totals.outward.sale.gw.toFixed(3)}</td>
                                    <td className="text-right pr-2 text-rose-700 tabular-nums py-2 bg-rose-50">{totals.outward.sale.sw.toFixed(3)}</td>
                                    <td className="text-right pr-2 text-rose-800 tabular-nums border-r border-rose-200 py-2 bg-rose-50">{totals.outward.sale.nw.toFixed(3)}</td>

                                    {/* Issue Totals */}
                                    <td className="text-center text-rose-700 tabular-nums py-2">{totals.outward.issue.qty}</td>
                                    <td className="text-right pr-2 text-rose-700 tabular-nums py-2">{totals.outward.issue.gw.toFixed(3)}</td>
                                    <td className="text-right pr-2 text-rose-700 tabular-nums py-2">{totals.outward.issue.sw.toFixed(3)}</td>
                                    <td className="text-right pr-2 text-rose-800 tabular-nums border-r border-rose-200 py-2">{totals.outward.issue.nw.toFixed(3)}</td>

                                    {/* Transfer Out Totals */}
                                    <td className="text-center text-rose-700 tabular-nums py-2 bg-rose-50">{totals.outward.transferOut.qty}</td>
                                    <td className="text-right pr-2 text-rose-700 tabular-nums py-2 bg-rose-50">{totals.outward.transferOut.gw.toFixed(3)}</td>
                                    <td className="text-right pr-2 text-rose-700 tabular-nums py-2 bg-rose-50">{totals.outward.transferOut.sw.toFixed(3)}</td>
                                    <td className="text-right pr-2 text-rose-800 tabular-nums border-r border-rose-200 py-2 bg-rose-50">{totals.outward.transferOut.nw.toFixed(3)}</td>

                                    {/* Purchase Return Totals */}
                                    <td className="text-center text-rose-700 tabular-nums py-2">{totals.outward.purchaseReturn.qty}</td>
                                    <td className="text-right pr-2 text-rose-700 tabular-nums py-2">{totals.outward.purchaseReturn.gw.toFixed(3)}</td>
                                    <td className="text-right pr-2 text-rose-700 tabular-nums py-2">{totals.outward.purchaseReturn.sw.toFixed(3)}</td>
                                    <td className="text-right pr-2 text-rose-800 tabular-nums border-r border-rose-200 py-2">{totals.outward.purchaseReturn.nw.toFixed(3)}</td>

                                    {/* Melting Totals */}
                                    <td className="text-center text-rose-700 tabular-nums py-2">{totals.outward.melting.qty}</td>
                                    <td className="text-right pr-2 text-rose-700 tabular-nums py-2">{totals.outward.melting.gw.toFixed(3)}</td>
                                    <td className="text-right pr-2 text-rose-700 tabular-nums py-2">{totals.outward.melting.sw.toFixed(3)}</td>
                                    <td className="text-right pr-2 text-rose-800 tabular-nums border-r border-rose-200 py-2">{totals.outward.melting.nw.toFixed(3)}</td>

                                    {/* Old Gold Sale Totals */}
                                    <td className="text-center text-rose-700 tabular-nums py-2 bg-rose-50">{totals.outward.oldGoldSale.qty}</td>
                                    <td className="text-right pr-2 text-rose-700 tabular-nums py-2 bg-rose-50">{totals.outward.oldGoldSale.gw.toFixed(3)}</td>
                                    <td className="text-right pr-2 text-rose-700 tabular-nums py-2 bg-rose-50">{totals.outward.oldGoldSale.sw.toFixed(3)}</td>
                                    <td className="text-right pr-2 text-rose-800 tabular-nums border-r border-rose-300 py-2 bg-rose-50">{totals.outward.oldGoldSale.nw.toFixed(3)}</td>

                                    {/* Closing Totals */}
                                    <td className="text-center text-slate-800 tabular-nums py-2">{totals.closing.qty}</td>
                                    <td className="text-right pr-2 text-slate-800 tabular-nums py-2">{totals.closing.gw.toFixed(3)}</td>
                                    <td className="text-right pr-2 text-slate-800 tabular-nums py-2">{totals.closing.sw.toFixed(3)}</td>
                                    <td className="text-right pr-3 text-slate-900 tabular-nums py-2">{totals.closing.nw.toFixed(3)}</td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                </div>
            ) : (
                <div className="bg-white rounded-2xl border-2 border-dashed border-slate-200 py-32 flex flex-col items-center justify-center text-slate-400">
                    <div className="w-16 h-16 rounded-full bg-slate-50 flex items-center justify-center mb-4">
                        <FiBox size={32} />
                    </div>
                    <p className="font-bold text-slate-500">No Register Data Found</p>
                    <p className="text-sm">Select dates and click 'Generate' to fetch the macroscopic category snapshot</p>
                </div>
            )}
        </div>
    );
}
