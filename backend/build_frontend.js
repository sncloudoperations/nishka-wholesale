const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '../frontend/src/pages/reports/stock-register-category.js');

const code = `import React, { useState, useEffect, useRef } from 'react';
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
             'Sales', '', '', '', 
             'Material Issues', '', '', '', 
             'Transfers Out', '', '', '', 
             'Purchase Returns', '', '', '', 
             'Melting Out', '', '', '', 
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
                
                c.outward.sale.qty, c.outward.sale.gw.toFixed(3), c.outward.sale.sw.toFixed(3), c.outward.sale.nw.toFixed(3),
                c.outward.issue.qty, c.outward.issue.gw.toFixed(3), c.outward.issue.sw.toFixed(3), c.outward.issue.nw.toFixed(3),
                c.outward.transferOut.qty, c.outward.transferOut.gw.toFixed(3), c.outward.transferOut.sw.toFixed(3), c.outward.transferOut.nw.toFixed(3),
                c.outward.purchaseReturn.qty, c.outward.purchaseReturn.gw.toFixed(3), c.outward.purchaseReturn.sw.toFixed(3), c.outward.purchaseReturn.nw.toFixed(3),
                c.outward.melting.qty, c.outward.melting.gw.toFixed(3), c.outward.melting.sw.toFixed(3), c.outward.melting.nw.toFixed(3),
                
                c.closing.qty, c.closing.gw.toFixed(3), c.closing.sw.toFixed(3), c.closing.nw.toFixed(3)
            ])
        ].map(row => row.join(',')).join('\\n');

        const blob = new Blob([csvContent], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = \`category-register-\${startDate}-\${endDate}.csv\`;
        a.click();
    };

    return (
        <div className="p-6 max-w-[100%] mx-auto overflow-x-hidden">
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
                <div className="card shadow-md border border-slate-200 overflow-hidden w-full overflow-x-auto" ref={componentRef}>
                    <div className="table-container inline-block min-w-[3000px]">
                        <table className="table-modern w-full">
                            <thead className="sticky top-0 z-10">
                                <tr>
                                    <th rowSpan="2" className="bg-slate-100 border-b border-r border-slate-200 sticky left-0 z-20 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)] min-w-[200px]">Category</th>
                                    
                                    <th colSpan="4" className="text-center bg-slate-50 border-b border-r border-slate-200 font-black text-slate-700">Opening Balance</th>
                                    
                                    <th colSpan="4" className="text-center bg-emerald-50 border-b border-r border-emerald-100 text-emerald-800 font-black">Purchases</th>
                                    <th colSpan="4" className="text-center bg-emerald-50 border-b border-r border-emerald-100 text-emerald-800 font-black">Sales Returns</th>
                                    <th colSpan="4" className="text-center bg-emerald-50 border-b border-r border-emerald-100 text-emerald-800 font-black">Transfers In</th>
                                    <th colSpan="4" className="text-center bg-emerald-50 border-b border-r border-emerald-200 text-emerald-800 font-black">Material Receipts</th>
                                    
                                    <th colSpan="4" className="text-center bg-rose-50 border-b border-r border-rose-100 text-rose-800 font-black">Sales</th>
                                    <th colSpan="4" className="text-center bg-rose-50 border-b border-r border-rose-100 text-rose-800 font-black">Material Issues</th>
                                    <th colSpan="4" className="text-center bg-rose-50 border-b border-r border-rose-100 text-rose-800 font-black">Transfers Out</th>
                                    <th colSpan="4" className="text-center bg-rose-50 border-b border-r border-rose-100 text-rose-800 font-black">Purchase Returns</th>
                                    <th colSpan="4" className="text-center bg-rose-50 border-b border-r border-rose-200 text-rose-800 font-black">Melting Out</th>

                                    <th colSpan="4" className="text-center bg-slate-800 border-b border-slate-700 text-white font-black">Closing Balance</th>
                                </tr>
                                <tr className="text-[10px] uppercase tracking-wider">
                                    {/* Opening */}
                                    <th className="text-center bg-slate-50/80 border-b border-slate-200">Qty</th>
                                    <th className="text-center bg-slate-50/80 border-b border-slate-200">GW</th>
                                    <th className="text-center bg-slate-50/80 border-b border-slate-200">SW</th>
                                    <th className="text-center bg-slate-50/80 border-b border-r border-slate-200">NW</th>
                                    
                                    {/* Inward x4 */}
                                    {[...Array(4)].map((_,i) => (
                                        <React.Fragment key={'in'+i}>
                                            <th className="text-center bg-emerald-50/80 border-b border-emerald-100">Qty</th>
                                            <th className="text-center bg-emerald-50/80 border-b border-emerald-100">GW</th>
                                            <th className="text-center bg-emerald-50/80 border-b border-emerald-100">SW</th>
                                            <th className={\`text-center bg-emerald-50/80 border-b border-r \${i===3 ? 'border-emerald-200' : 'border-emerald-100'}\`}>NW</th>
                                        </React.Fragment>
                                    ))}

                                    {/* Outward x5 */}
                                    {[...Array(5)].map((_,i) => (
                                        <React.Fragment key={'out'+i}>
                                            <th className="text-center bg-rose-50/80 border-b border-rose-100">Qty</th>
                                            <th className="text-center bg-rose-50/80 border-b border-rose-100">GW</th>
                                            <th className="text-center bg-rose-50/80 border-b border-rose-100">SW</th>
                                            <th className={\`text-center bg-rose-50/80 border-b border-r \${i===4 ? 'border-rose-200' : 'border-rose-100'}\`}>NW</th>
                                        </React.Fragment>
                                    ))}

                                    {/* Closing */}
                                    <th className="text-center bg-slate-700 border-b border-slate-600 text-slate-200">Qty</th>
                                    <th className="text-center bg-slate-700 border-b border-slate-600 text-slate-200">GW</th>
                                    <th className="text-center bg-slate-700 border-b border-slate-600 text-slate-200">SW</th>
                                    <th className="text-center bg-slate-700 border-b border-slate-600 text-slate-200">NW</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredData.map((c, i) => (
                                    <tr key={c.categoryId} className="hover:bg-slate-50 border-b border-slate-100">
                                        <td className="font-bold text-slate-700 text-xs border-r border-slate-200 sticky left-0 bg-white shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)] z-10">{c.categoryName}</td>
                                        
                                        {/* Opening */}
                                        <td className="text-center text-[11px] font-semibold text-slate-600 tabular-nums">{c.opening.qty}</td>
                                        <td className="text-right pr-2 text-[11px] font-semibold text-slate-600 tabular-nums">{c.opening.gw.toFixed(3)}</td>
                                        <td className="text-right pr-2 text-[11px] font-semibold text-slate-600 tabular-nums">{c.opening.sw.toFixed(3)}</td>
                                        <td className="text-right pr-2 text-[11px] font-bold text-slate-800 tabular-nums border-r border-slate-200">{c.opening.nw.toFixed(3)}</td>

                                        {/* Purchases */}
                                        <td className="text-center text-[11px] font-semibold text-emerald-600 tabular-nums bg-emerald-50/30">{c.inward.purchase.qty}</td>
                                        <td className="text-right pr-2 text-[11px] font-semibold text-emerald-600 tabular-nums bg-emerald-50/30">{c.inward.purchase.gw.toFixed(3)}</td>
                                        <td className="text-right pr-2 text-[11px] font-semibold text-emerald-600 tabular-nums bg-emerald-50/30">{c.inward.purchase.sw.toFixed(3)}</td>
                                        <td className="text-right pr-2 text-[11px] font-bold text-emerald-700 tabular-nums bg-emerald-50/30 border-r border-emerald-100/50">{c.inward.purchase.nw.toFixed(3)}</td>

                                        {/* Sales Returns */}
                                        <td className="text-center text-[11px] font-semibold text-emerald-600 tabular-nums bg-emerald-50/10">{c.inward.saleReturn.qty}</td>
                                        <td className="text-right pr-2 text-[11px] font-semibold text-emerald-600 tabular-nums bg-emerald-50/10">{c.inward.saleReturn.gw.toFixed(3)}</td>
                                        <td className="text-right pr-2 text-[11px] font-semibold text-emerald-600 tabular-nums bg-emerald-50/10">{c.inward.saleReturn.sw.toFixed(3)}</td>
                                        <td className="text-right pr-2 text-[11px] font-bold text-emerald-700 tabular-nums bg-emerald-50/10 border-r border-emerald-100/50">{c.inward.saleReturn.nw.toFixed(3)}</td>

                                        {/* Transfers In */}
                                        <td className="text-center text-[11px] font-semibold text-emerald-600 tabular-nums bg-emerald-50/30">{c.inward.transferIn.qty}</td>
                                        <td className="text-right pr-2 text-[11px] font-semibold text-emerald-600 tabular-nums bg-emerald-50/30">{c.inward.transferIn.gw.toFixed(3)}</td>
                                        <td className="text-right pr-2 text-[11px] font-semibold text-emerald-600 tabular-nums bg-emerald-50/30">{c.inward.transferIn.sw.toFixed(3)}</td>
                                        <td className="text-right pr-2 text-[11px] font-bold text-emerald-700 tabular-nums bg-emerald-50/30 border-r border-emerald-100/50">{c.inward.transferIn.nw.toFixed(3)}</td>

                                        {/* Material Receipts */}
                                        <td className="text-center text-[11px] font-semibold text-emerald-600 tabular-nums bg-emerald-50/10">{c.inward.receipt.qty}</td>
                                        <td className="text-right pr-2 text-[11px] font-semibold text-emerald-600 tabular-nums bg-emerald-50/10">{c.inward.receipt.gw.toFixed(3)}</td>
                                        <td className="text-right pr-2 text-[11px] font-semibold text-emerald-600 tabular-nums bg-emerald-50/10">{c.inward.receipt.sw.toFixed(3)}</td>
                                        <td className="text-right pr-2 text-[11px] font-bold text-emerald-700 tabular-nums bg-emerald-50/10 border-r border-emerald-200">{c.inward.receipt.nw.toFixed(3)}</td>

                                        {/* Sales */}
                                        <td className="text-center text-[11px] font-semibold text-rose-600 tabular-nums bg-rose-50/30">{c.outward.sale.qty}</td>
                                        <td className="text-right pr-2 text-[11px] font-semibold text-rose-600 tabular-nums bg-rose-50/30">{c.outward.sale.gw.toFixed(3)}</td>
                                        <td className="text-right pr-2 text-[11px] font-semibold text-rose-600 tabular-nums bg-rose-50/30">{c.outward.sale.sw.toFixed(3)}</td>
                                        <td className="text-right pr-2 text-[11px] font-bold text-rose-700 tabular-nums bg-rose-50/30 border-r border-rose-100/50">{c.outward.sale.nw.toFixed(3)}</td>

                                        {/* Issues */}
                                        <td className="text-center text-[11px] font-semibold text-rose-600 tabular-nums bg-rose-50/10">{c.outward.issue.qty}</td>
                                        <td className="text-right pr-2 text-[11px] font-semibold text-rose-600 tabular-nums bg-rose-50/10">{c.outward.issue.gw.toFixed(3)}</td>
                                        <td className="text-right pr-2 text-[11px] font-semibold text-rose-600 tabular-nums bg-rose-50/10">{c.outward.issue.sw.toFixed(3)}</td>
                                        <td className="text-right pr-2 text-[11px] font-bold text-rose-700 tabular-nums bg-rose-50/10 border-r border-rose-100/50">{c.outward.issue.nw.toFixed(3)}</td>

                                        {/* Transfers Out */}
                                        <td className="text-center text-[11px] font-semibold text-rose-600 tabular-nums bg-rose-50/30">{c.outward.transferOut.qty}</td>
                                        <td className="text-right pr-2 text-[11px] font-semibold text-rose-600 tabular-nums bg-rose-50/30">{c.outward.transferOut.gw.toFixed(3)}</td>
                                        <td className="text-right pr-2 text-[11px] font-semibold text-rose-600 tabular-nums bg-rose-50/30">{c.outward.transferOut.sw.toFixed(3)}</td>
                                        <td className="text-right pr-2 text-[11px] font-bold text-rose-700 tabular-nums bg-rose-50/30 border-r border-rose-100/50">{c.outward.transferOut.nw.toFixed(3)}</td>

                                        {/* Purchase Returns */}
                                        <td className="text-center text-[11px] font-semibold text-rose-600 tabular-nums bg-rose-50/10">{c.outward.purchaseReturn.qty}</td>
                                        <td className="text-right pr-2 text-[11px] font-semibold text-rose-600 tabular-nums bg-rose-50/10">{c.outward.purchaseReturn.gw.toFixed(3)}</td>
                                        <td className="text-right pr-2 text-[11px] font-semibold text-rose-600 tabular-nums bg-rose-50/10">{c.outward.purchaseReturn.sw.toFixed(3)}</td>
                                        <td className="text-right pr-2 text-[11px] font-bold text-rose-700 tabular-nums bg-rose-50/10 border-r border-rose-100/50">{c.outward.purchaseReturn.nw.toFixed(3)}</td>

                                        {/* Melting */}
                                        <td className="text-center text-[11px] font-semibold text-rose-600 tabular-nums bg-rose-50/30">{c.outward.melting.qty}</td>
                                        <td className="text-right pr-2 text-[11px] font-semibold text-rose-600 tabular-nums bg-rose-50/30">{c.outward.melting.gw.toFixed(3)}</td>
                                        <td className="text-right pr-2 text-[11px] font-semibold text-rose-600 tabular-nums bg-rose-50/30">{c.outward.melting.sw.toFixed(3)}</td>
                                        <td className="text-right pr-2 text-[11px] font-bold text-rose-700 tabular-nums bg-rose-50/30 border-r border-rose-200">{c.outward.melting.nw.toFixed(3)}</td>

                                        {/* Closing */}
                                        <td className="text-center text-[12px] font-bold text-slate-900 tabular-nums bg-slate-50">{c.closing.qty}</td>
                                        <td className="text-right pr-2 text-[12px] font-bold text-slate-800 tabular-nums bg-slate-50">{c.closing.gw.toFixed(3)}</td>
                                        <td className="text-right pr-2 text-[12px] font-bold text-slate-800 tabular-nums bg-slate-50">{c.closing.sw.toFixed(3)}</td>
                                        <td className="text-right pr-3 text-[13px] font-black tabular-nums bg-slate-100" style={{ color: theme.primaryColor }}>{c.closing.nw.toFixed(3)}</td>
                                    </tr>
                                ))}
                            </tbody>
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
}`;

fs.writeFileSync(filePath, code);
console.log('Category Stock Register UI Component created successfully');
