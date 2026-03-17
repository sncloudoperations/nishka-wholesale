import { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import { useTheme } from '../../context/ThemeContext';
import useFullScreen from '../../hooks/useFullScreen';
import api from '../../lib/api';
import { FiFilter, FiDownload, FiPrinter, FiRefreshCw, FiCalendar, FiBox, FiTag, FiMaximize, FiMinimize } from 'react-icons/fi';
import { toast } from 'react-toastify';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import SearchableSelect from '../../components/SearchableSelect';

export default function PerformanceReport() {
    const { theme } = useTheme();
    const { isFullscreen, toggleFullScreen } = useFullScreen();
    const moduleRef = useRef(null);
    const [loading, setLoading] = useState(false);
    const [data, setData] = useState([]);
    const [branchId, setBranchId] = useState('all');
    const [groupBy, setGroupBy] = useState('item'); // 'item' or 'product'
    const [startDate, setStartDate] = useState(new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0]);
    const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
    const [branches, setBranches] = useState([]);
    const [user, setUser] = useState(null);

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            const u = JSON.parse(storedUser);
            setUser(u);
            if (u.role !== 'admin' && u.branchType !== 'HEAD_OFFICE') {
                setBranchId(u.branchId?.toString() || '');
            }
        }
        fetchBranches();
    }, []);

    const fetchBranches = async () => {
        try {
            const res = await api.get('/branches');
            setBranches(res.data);
        } catch (err) {
            console.error("Failed to load branches");
        }
    };

    useEffect(() => {
        fetchReport();
    }, [branchId, startDate, endDate, groupBy]);

    const fetchReport = async () => {
        setLoading(true);
        try {
            const res = await api.get(`/reports/analytics/performance?branchId=${branchId}&startDate=${startDate}&endDate=${endDate}&groupBy=${groupBy}`);
            setData(res.data);
        } catch (err) {
            console.error(err);
            toast.error("Failed to load performance report");
        } finally {
            setLoading(false);
        }
    };

    const handlePrint = () => {
        const doc = new jsPDF();
        doc.setFontSize(18);
        doc.text(`${groupBy === 'item' ? 'Item' : 'Product'}-wise Performance Report`, 14, 20);
        doc.setFontSize(10);
        doc.text(`Period: ${startDate} to ${endDate}`, 14, 28);
        doc.text(`Generated: ${new Date().toLocaleString()}`, 140, 28);

        const tableData = data.map(item => [
            item.name,
            groupBy === 'product' ? item.barcode : item.category,
            Number(item.quantity || 0),
            Number(item.weight || 0).toFixed(3),
            Number(item.metalAmount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 }),
            Number(item.makingAmount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 }),
            Number(item.stoneAmount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 }),
            Number(item.tax || 0).toLocaleString(undefined, { minimumFractionDigits: 2 }),
            Number(item.revenue || 0).toLocaleString(undefined, { minimumFractionDigits: 2 }),
            item.bills
        ]);

        autoTable(doc, {
            startY: 35,
            head: [[
                groupBy === 'item' ? 'Item Name' : 'Product Name', 
                groupBy === 'product' ? 'Barcode/SKU' : 'Category', 
                'Qty', 'Weight', 'Metal', 'Making', 'Stone', 'Tax', 'Grand Total', 'Bills'
            ]],
            body: tableData,
            theme: 'grid',
            styles: { fontSize: 7 },
            headStyles: { fillColor: theme.primaryColor || [79, 70, 229] },
        });

        doc.save(`${groupBy === 'item' ? 'Item' : 'Product'}_Performance_${startDate}.pdf`);
    };

    const totals = data.reduce((acc, item) => ({
        quantity: acc.quantity + Number(item.quantity || 0),
        weight: acc.weight + Number(item.weight || 0),
        revenue: acc.revenue + Number(item.revenue || 0),
        tax: acc.tax + Number(item.tax || 0),
        bills: acc.bills + Number(item.bills || 0),
        metalAmount: acc.metalAmount + Number(item.metalAmount || 0),
        makingAmount: acc.makingAmount + Number(item.makingAmount || 0),
        stoneAmount: acc.stoneAmount + Number(item.stoneAmount || 0)
    }), { quantity: 0, weight: 0, revenue: 0, tax: 0, bills: 0, metalAmount: 0, makingAmount: 0, stoneAmount: 0 });

    return (
        <div 
            ref={moduleRef}
            className={`p-6 bg-slate-50 min-h-screen thin-scrollbar ${isFullscreen ? 'overflow-y-auto' : ''}`}
        >
            <Head>
                <title>{groupBy === 'item' ? 'Item' : 'Product'} Performance | {theme.companyProfile?.companyName || 'Jewellery ERP'}</title>
            </Head>
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-black text-slate-800 tracking-tight">Sales Performance</h1>
                    <p className="text-sm text-slate-500 font-medium">Analyze sales trends by item or individual product/barcode</p>
                </div>
                <div className="flex gap-3">
                    <button 
                        onClick={() => toggleFullScreen(moduleRef.current)}
                        className="p-2 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-500 transition-colors shadow-sm"
                        title={isFullscreen ? "Exit Full Screen" : "Full Screen"}
                    >
                        {isFullscreen ? <FiMinimize size={18} /> : <FiMaximize size={18} />}
                    </button>
                    <button onClick={fetchReport} className="p-2 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-500 transition-colors shadow-sm">
                        <FiRefreshCw className={loading ? 'animate-spin' : ''} size={18} />
                    </button>
                    <button 
                        onClick={handlePrint} 
                        style={{ backgroundColor: theme.primaryColor }}
                        className="flex items-center gap-2 px-4 py-2 text-white rounded-lg font-bold text-sm shadow-md hover:brightness-110 transition-all font-bold"
                    >
                        <FiPrinter /> Export PDF
                    </button>
                </div>
            </div>

            <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 mb-6 flex flex-wrap gap-4 items-end">
                <div className="flex gap-2 p-1 bg-slate-100 rounded-xl mr-4">
                    <button 
                        onClick={() => setGroupBy('item')}
                        className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-black transition-all ${groupBy === 'item' ? 'bg-white shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                        style={groupBy === 'item' ? { color: theme.primaryColor, boxShadow: `0 2px 4px ${theme.primaryColor}10` } : {}}
                    >
                        <FiBox /> Item Wise
                    </button>
                    <button 
                        onClick={() => setGroupBy('product')}
                        className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-black transition-all ${groupBy === 'product' ? 'bg-white shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                        style={groupBy === 'product' ? { color: theme.primaryColor, boxShadow: `0 2px 4px ${theme.primaryColor}10` } : {}}
                    >
                        <FiTag /> Product Wise
                    </button>
                </div>
                <div className="flex-1 min-w-[200px]">
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Branch</label>
                    <SearchableSelect
                        options={[
                            { value: 'all', label: 'All Branches' },
                            ...branches.map(b => ({ value: b.id.toString(), label: b.name }))
                        ]}
                        value={branchId}
                        onChange={(val) => setBranchId(val)}
                        disabled={user?.role !== 'admin' && user?.branchType !== 'HEAD_OFFICE'}
                        placeholder="Select Branch"
                        className="text-sm font-bold"
                    />
                </div>
                <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Start Date</label>
                    <div className="relative">
                        <FiCalendar className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            type="date"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                            className="w-full h-10 pl-10 pr-3 border border-slate-200 rounded-lg text-sm font-bold text-slate-700 outline-none focus:border-primary"
                            style={{ '--primary': theme.primaryColor }}
                        />
                    </div>
                </div>
                <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">End Date</label>
                    <div className="relative">
                        <FiCalendar className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            type="date"
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                            className="w-full h-10 pl-10 pr-3 border border-slate-200 rounded-lg text-sm font-bold text-slate-700 outline-none focus:border-primary"
                            style={{ '--primary': theme.primaryColor }}
                        />
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6 mb-8">
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm border-b-4" style={{ borderBottomColor: theme.primaryColor }}>
                    <span className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Total Sold</span>
                    <span className="text-2xl font-black text-slate-800">{totals.quantity}</span>
                    <span className="text-[10px] font-bold text-slate-400 ml-2 uppercase">Units</span>
                </div>
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm border-b-4 border-b-emerald-500" style={{ borderBottomColor: `${theme.primaryColor}cc` }}>
                    <span className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Total Weight</span>
                    <span className="text-2xl font-black" style={{ color: theme.primaryColor }}>{Number(totals.weight || 0).toFixed(3)}</span>
                    <span className="text-[10px] font-bold text-slate-400 ml-2 uppercase">g</span>
                </div>
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm border-b-4 border-b-indigo-500" style={{ borderBottomColor: `${theme.primaryColor}99` }}>
                    <span className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Metal + Making + Stone</span>
                    <span className="text-2xl font-black" style={{ color: theme.primaryColor }}>₹{(totals.metalAmount + totals.makingAmount + totals.stoneAmount).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                </div>
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm border-b-4 border-b-rose-500" style={{ borderBottomColor: theme.primaryColor }}>
                    <span className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Grand Total</span>
                    <span className="text-2xl font-black" style={{ color: theme.primaryColor }}>₹{(totals.revenue).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                </div>
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm border-b-4 border-b-amber-500" style={{ borderBottomColor: `${theme.primaryColor}66` }}>
                    <span className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Total Bills</span>
                    <span className="text-2xl font-black" style={{ color: theme.primaryColor }}>{totals.bills}</span>
                    <span className="text-[10px] font-bold text-slate-400 ml-2 uppercase">Invoices</span>
                </div>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                <div className="px-6 py-4 bg-slate-50/50 border-b border-slate-100 flex justify-between items-center">
                    <h2 className="text-sm font-black text-slate-800 uppercase tracking-wider">{groupBy === 'item' ? 'Item' : 'Product'} Rankings</h2>
                    <span className="text-[10px] font-black bg-white px-2 py-1 rounded border border-slate-200 text-slate-400 uppercase tracking-widest">Revenue Based</span>
                </div>
                <div className="overflow-x-auto thin-scrollbar">
                    <table className="w-full text-sm text-left">
                        <thead className="text-xs text-slate-500 uppercase bg-slate-50/50 border-b border-slate-100 font-bold tracking-wider">
                            <tr>
                                <th className="px-6 py-4">{groupBy === 'item' ? 'Item Name' : 'Product Name'}</th>
                                <th className="px-6 py-4">{groupBy === 'product' ? 'Barcode / SKU' : 'Category'}</th>
                                <th className="px-6 py-4 text-center">Unit</th>
                                <th className="px-6 py-4 text-right">Net Wt(g)</th>
                                <th className="px-6 py-4 text-right">Metal</th>
                                <th className="px-6 py-4 text-right">Making</th>
                                <th className="px-6 py-4 text-right">Stone</th>
                                <th className="px-6 py-4 text-right">Tax</th>
                                <th className="px-6 py-4 text-right">Grand Total</th>
                                <th className="px-6 py-4 text-center">Bills</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                            {data.length > 0 ? [...data].sort((a,b) => b.revenue - a.revenue).map((item, idx) => (
                                <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                                    <td className="px-6 py-4 font-black" style={{ color: theme.primaryColor }}>{item.name}</td>
                                    <td className="px-6 py-4">
                                        <span className="px-2 py-1 rounded bg-slate-100 text-[10px] font-black uppercase text-slate-500 tracking-wider">
                                            {groupBy === 'product' ? item.barcode : item.category}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 text-center font-bold text-slate-500">{Number(item.quantity || 0)}</td>
                                    <td className="px-6 py-4 text-right font-black" style={{ color: theme.primaryColor }}>{Number(item.weight || 0).toFixed(3)}</td>
                                    <td className="px-6 py-4 text-right font-bold text-slate-600">
                                        {Number(item.metalAmount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                    </td>
                                    <td className="px-6 py-4 text-right font-bold text-slate-600">
                                        {Number(item.makingAmount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                    </td>
                                    <td className="px-6 py-4 text-right font-bold text-slate-600">
                                        {Number(item.stoneAmount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                    </td>
                                    <td className="px-6 py-4 text-right font-bold text-slate-400">
                                        {Number(item.tax || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                    </td>
                                    <td className="px-6 py-4 text-right font-black" style={{ color: theme.primaryColor }}>
                                        {Number(item.revenue || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </td>
                                    <td className="px-6 py-4 text-center">
                                        <span className="px-3 py-1 bg-white border rounded-full text-[10px] font-black uppercase shadow-sm" style={{ color: theme.primaryColor, borderColor: `${theme.primaryColor}20` }}>
                                            {item.bills}
                                        </span>
                                    </td>
                                </tr>
                            )) : (
                                <tr>
                                    <td colSpan="7" className="px-6 py-20 text-center text-slate-400 font-bold uppercase tracking-widest">
                                        No sales data found for the selected filter
                                    </td>
                                </tr>
                            )}
                        </tbody>
                        {data.length > 0 && (
                            <tfoot className="bg-slate-900 text-white font-black sticky bottom-0 z-10" style={{ backgroundColor: theme.primaryColor }}>
                                <tr>
                                    <td colSpan="2" className="px-6 py-4 uppercase tracking-widest text-[10px]">Total Performance</td>
                                    <td className="px-6 py-4 text-center">{Number(totals.quantity || 0)}</td>
                                    <td className="px-6 py-4 text-right text-emerald-400">{Number(totals.weight || 0).toFixed(3)}</td>
                                    <td className="px-6 py-4 text-right text-indigo-200">₹{Number(totals.metalAmount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                    <td className="px-6 py-4 text-right text-indigo-200">₹{Number(totals.makingAmount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                    <td className="px-6 py-4 text-right text-indigo-200">₹{Number(totals.stoneAmount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                    <td className="px-6 py-4 text-right text-slate-300">₹{Number(totals.tax || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                    <td className="px-6 py-4 text-right text-indigo-300">
                                        ₹{Number(totals.revenue || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </td>
                                    <td className="px-6 py-4 text-center">{totals.bills}</td>
                                </tr>
                            </tfoot>
                        )}
                    </table>
                </div>
            </div>
        </div>
    );
}
