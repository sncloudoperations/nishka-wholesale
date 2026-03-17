import { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import { useTheme } from '../../context/ThemeContext';
import useFullScreen from '../../hooks/useFullScreen';
import api from '../../lib/api';
import { 
    FiFilter, FiDownload, FiPrinter, FiRefreshCw, FiCalendar, FiMaximize, 
    FiMinimize, FiFileText, FiSearch, FiLayout, FiList 
} from 'react-icons/fi';
import { toast } from 'react-toastify';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import SearchableSelect from '../../components/SearchableSelect';
import MultiSearchableSelect from '../../components/MultiSearchableSelect';

export default function SalesReturnGSTReport() {
    const { theme } = useTheme();
    const { isFullscreen, toggleFullScreen } = useFullScreen();
    const moduleRef = useRef(null);
    const [loading, setLoading] = useState(false);
    const [data, setData] = useState([]);
    const [viewMode, setViewMode] = useState('detailed');
    const [branchId, setBranchId] = useState('all');
    const [startDate, setStartDate] = useState(new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0]);
    const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
    const [branches, setBranches] = useState([]);
    const [categories, setCategories] = useState([]);
    const [categoryId, setCategoryId] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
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
        fetchMasters();
    }, []);

    const fetchMasters = async () => {
        try {
            const [branchRes, catRes] = await Promise.all([
                api.get('/branches'),
                api.get('/categories')
            ]);
            setBranches(branchRes.data);
            setCategories(catRes.data);
        } catch (err) {
            console.error("Failed to load masters");
        }
    };

    useEffect(() => {
        fetchReport();
    }, [branchId, startDate, endDate, categoryId, viewMode]);

    const fetchReport = async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams({
                branchId,
                startDate,
                endDate,
                ...(categoryId && categoryId.length > 0 ? { categoryId: categoryId.join(',') } : {}),
                ...(viewMode === 'category' ? { groupBy: 'category' } : {})
            });
            const res = await api.get(`/reports/gst/detailed-sales-return?${params.toString()}`);
            setData(res.data);
        } catch (err) {
            console.error(err);
            toast.error("Failed to load Sales Return GST report");
        } finally {
            setLoading(false);
        }
    };

    const handlePrint = () => {
        const doc = new jsPDF('landscape');
        doc.setFontSize(16);
        doc.text(`Sales Return GST Report (${viewMode === 'category' ? 'Category Summary' : 'Detailed'})`, 14, 15);
        doc.setFontSize(10);
        doc.text(`Period: ${startDate} to ${endDate} | Branch: ${branchId === 'all' ? 'All' : branchId}`, 14, 22);

        let tableHeaders, tableRows;
        if (viewMode === 'category') {
            tableHeaders = [['Category', 'HSN', 'Customer', 'GSTIN', 'Count', 'Net Wt', 'Taxable', 'SGST', 'CGST', 'IGST', 'Cash', 'Card', 'Other', 'Total']];
            tableRows = data.map(item => [
                item.category, item.hsnCode, item.customerName, item.gstin,
                item.itemCount, item.netWeight, item.billGrossAmc, item.sgst, item.cgst, item.igst, 
                item.cashAmount, item.cardAmount, item.otherAmount, item.billNetPay
            ]);
        } else {
            tableHeaders = [['Date', 'Invoice', 'Customer', 'Phone', 'Type', 'GSTIN', 'HSN', 'Category', 'Item', 'Net Wt', 'Taxable', 'Disc', 'SGST', 'CGST', 'IGST', 'Cash', 'Card', 'Other', 'Total']];
            tableRows = filteredData.map(item => [
                new Date(item.billDate).toLocaleDateString(), item.invoiceNumber, item.customerName, item.mobileNum, item.billType, item.gstin, item.hsnCode, item.category, item.item,
                item.netWeight, item.billGrossAmc, item.discount, item.sgst, item.cgst, item.igst,
                item.cashAmount, item.cardAmount, item.otherAmount, item.billNetPay
            ]);
        }

        autoTable(doc, {
            startY: 28,
            head: tableHeaders,
            body: tableRows,
            theme: 'grid',
            styles: { fontSize: 7, cellPadding: 1.5 },
            headStyles: { fillColor: theme.primaryColor || [79, 70, 229], textColor: [255, 255, 255] },
        });

        doc.save(`Sales_Return_GST_${viewMode}_${startDate}.pdf`);
    };

    const filteredData = viewMode === 'detailed' 
        ? data.filter(item => 
            item.invoiceNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            item.customerName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            item.item?.toLowerCase().includes(searchTerm.toLowerCase())
          )
        : data;

    const summaryTotals = filteredData.reduce((acc, curr) => ({
        netWeight: acc.netWeight + Number(curr.netWeight || 0),
        taxable: acc.taxable + Number(curr.billGrossAmc || 0),
        tax: acc.tax + (Number(curr.sgst || 0) + Number(curr.cgst || 0) + Number(curr.igst || 0)),
        total: acc.total + Number(curr.billNetPay || 0)
    }), { netWeight: 0, taxable: 0, tax: 0, total: 0 });

    const formatCurr = (val) => Number(val || 0).toLocaleString(undefined, { minimumFractionDigits: 2 });

    return (
        <div 
            ref={moduleRef}
            className={`p-6 bg-slate-50 min-h-screen thin-scrollbar ${isFullscreen ? 'overflow-y-auto' : ''}`}
        >
            <Head>
                <title>Sales Return GST Report | {theme.companyProfile?.companyName || 'Jewellery ERP'}</title>
            </Head>

            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
                <div>
                    <h1 className="text-2xl font-black text-slate-800 tracking-tight flex items-center gap-3">
                        <span className="p-2 bg-white rounded-xl shadow-sm border border-slate-100">
                            <FiFileText style={{ color: theme.primaryColor }} />
                        </span>
                        Sales Return GST ({viewMode === 'category' ? 'Category wise' : 'Detailed'})
                    </h1>
                    <p className="text-sm text-slate-500 font-medium ml-1">
                        {viewMode === 'category' ? 'Aggregated GST summary by product category' : 'Comprehensive detailed sales return GST report'}
                    </p>
                </div>
                <div className="flex flex-wrap gap-3">
                    <div className="flex bg-white p-1 rounded-lg border border-slate-200 shadow-sm mr-2">
                        <button 
                            onClick={() => setViewMode('category')}
                            className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-[10px] font-black uppercase transition-all ${viewMode === 'category' ? 'text-white shadow-md' : 'text-slate-400 hover:text-slate-600'}`}
                            style={viewMode === 'category' ? { backgroundColor: theme.primaryColor } : {}}
                        >
                            <FiLayout /> Category
                        </button>
                        <button 
                            onClick={() => setViewMode('detailed')}
                            className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-[10px] font-black uppercase transition-all ${viewMode === 'detailed' ? 'text-white shadow-md' : 'text-slate-400 hover:text-slate-600'}`}
                            style={viewMode === 'detailed' ? { backgroundColor: theme.primaryColor } : {}}
                        >
                            <FiList /> Detailed
                        </button>
                    </div>
                    <button 
                        onClick={() => toggleFullScreen(moduleRef.current)}
                        className="p-2 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-500 transition-colors shadow-sm"
                    >
                        {isFullscreen ? <FiMinimize size={18} /> : <FiMaximize size={18} />}
                    </button>
                    <button 
                        onClick={handlePrint} 
                        className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-lg text-slate-600 font-bold text-xs shadow-sm hover:bg-slate-50 transition-all font-black"
                    >
                        <FiPrinter /> Export PDF
                    </button>
                    <button 
                        onClick={fetchReport} 
                        disabled={loading}
                        style={{ backgroundColor: theme.primaryColor }}
                        className="flex items-center gap-2 px-6 py-2 text-white rounded-lg font-bold text-sm shadow-md hover:brightness-110 transition-all font-black"
                    >
                        <FiRefreshCw className={loading ? 'animate-spin' : ''} /> {loading ? 'Fetching...' : 'Analyze'}
                    </button>
                </div>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
                {[
                    { label: 'Total Net Weight', value: `${summaryTotals.netWeight.toFixed(3)}g`, color: theme.primaryColor },
                    { label: 'Total Taxable', value: `₹${formatCurr(summaryTotals.taxable)}`, color: '#64748b' },
                    { label: 'Total GST', value: `₹${formatCurr(summaryTotals.tax)}`, color: '#10b981' },
                    { label: 'Grand Total', value: `₹${formatCurr(summaryTotals.total)}`, color: theme.primaryColor, highlight: true }
                ].map((stat, i) => (
                    <div key={i} className={`bg-white p-5 rounded-xl border border-slate-200 shadow-sm ${stat.highlight ? 'ring-2 ring-offset-2' : ''}`} style={stat.highlight ? { rippleColor: stat.color } : {}}>
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">{stat.label}</span>
                        <div className="text-xl font-black text-slate-800 tracking-tight">{stat.value}</div>
                    </div>
                ))}
            </div>

            {/* Filters */}
            <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200 mb-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
                    <div className="space-y-1.5 flex-1 font-bold">
                        <label className="text-[10px] uppercase text-slate-400 tracking-wider ml-1 font-black">Branch</label>
                        <SearchableSelect
                            options={[{ value: 'all', label: 'All Branches' }, ...branches.map(b => ({ value: b.id.toString(), label: b.name }))]}
                            value={branchId}
                            onChange={setBranchId}
                            disabled={user?.role !== 'admin' && user?.branchType !== 'HEAD_OFFICE'}
                            className="text-xs font-bold"
                        />
                    </div>
                    <div className="space-y-1.5 flex-1 font-bold">
                        <label className="text-[10px] uppercase text-slate-400 tracking-wider ml-1 font-black">Category Filtration</label>
                        <MultiSearchableSelect
                            options={categories.map(c => ({ value: c.id.toString(), label: c.name }))}
                            value={categoryId}
                            onChange={setCategoryId}
                            placeholder="All Categories"
                            className="text-xs font-bold"
                        />
                    </div>
                    <div className="space-y-1.5 flex-1 font-bold">
                        <label className="text-[10px] uppercase text-slate-400 tracking-wider ml-1 font-black">Start Date</label>
                        <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="w-full px-4 bg-slate-100 border-none rounded-lg text-xs font-bold text-slate-700 py-2.5 outline-none focus:ring-2" style={{ '--tw-ring-color': theme.primaryColor }} />
                    </div>
                    <div className="space-y-1.5 flex-1 font-bold">
                        <label className="text-[10px] uppercase text-slate-400 tracking-wider ml-1 font-black">End Date</label>
                        <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="w-full px-4 bg-slate-100 border-none rounded-lg text-xs font-bold text-slate-700 py-2.5 outline-none focus:ring-2" style={{ '--tw-ring-color': theme.primaryColor }} />
                    </div>
                    <div className="space-y-1.5 flex-1">
                        <div className="relative">
                            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input 
                                type="text" 
                                placeholder="Search Name/Invoice..." 
                                value={searchTerm}
                                onChange={e => setSearchTerm(e.target.value)}
                                className="w-full pl-10 pr-4 bg-slate-100 border-none rounded-lg text-xs font-bold text-slate-700 py-2.5 outline-none focus:ring-2" 
                                style={{ '--tw-ring-color': theme.primaryColor }} 
                            />
                        </div>
                    </div>
                </div>
            </div>

            {/* Table */}
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                <div className="overflow-x-auto thin-scrollbar">
                    {viewMode === 'category' ? (
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50 border-b border-slate-200">
                                    {['Category', 'HSN', 'Customer', 'GSTIN', 'Count', 'Net Wt', 'Metal Value', 'Taxable', 'SGST', 'CGST', 'IGST', 'Cash', 'Card', 'Other', 'Grand Total'].map((h, i) => (
                                        <th key={i} className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest whitespace-nowrap">{h}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {loading ? (
                                    Array(5).fill(0).map((_, i) => (
                                        <tr key={i} className="animate-pulse">
                                            {Array(15).fill(0).map((_, j) => (
                                                <td key={j} className="px-6 py-6"><div className="h-4 bg-slate-100 rounded w-full"></div></td>
                                            ))}
                                        </tr>
                                    ))
                                ) : data.length === 0 ? (
                                    <tr>
                                        <td colSpan="15" className="px-6 py-20 text-center text-slate-400 font-bold uppercase text-[10px] tracking-widest italic">No category data found</td>
                                    </tr>
                                ) : data.map((item, idx) => (
                                    <tr key={idx} className="hover:bg-slate-50 transition-colors">
                                        <td className="px-6 py-4 text-xs font-black text-slate-800 uppercase">{item.category}</td>
                                        <td className="px-6 py-4 text-[10px] font-bold text-slate-400 tabular-nums">{item.hsnCode || '---'}</td>
                                        <td className="px-6 py-4">
                                            <div className="text-[10px] font-black text-slate-700 uppercase">{item.customerName}</div>
                                            <div className="text-[9px] font-bold text-slate-400">{item.mobileNum}</div>
                                        </td>
                                        <td className="px-6 py-4 text-[10px] font-bold text-slate-500 uppercase">{item.gstin || '---'}</td>
                                        <td className="px-6 py-4 text-xs font-bold text-slate-500">{item.itemCount}</td>
                                        <td className="px-6 py-4 text-xs font-bold text-slate-800">{Number(item.netWeight).toFixed(3)}g</td>
                                        <td className="px-6 py-4 text-xs font-bold text-slate-600">₹{formatCurr(item.metalValue)}</td>
                                        <td className="px-6 py-4 text-xs font-bold text-slate-800">₹{formatCurr(item.billGrossAmc)}</td>
                                        <td className="px-6 py-4 text-xs font-bold text-slate-500">{formatCurr(item.sgst)}</td>
                                        <td className="px-6 py-4 text-xs font-bold text-slate-500">{formatCurr(item.cgst)}</td>
                                        <td className="px-6 py-4 text-xs font-bold text-slate-500">{formatCurr(item.igst)}</td>
                                        <td className="px-6 py-4 text-xs font-black text-emerald-600">₹{formatCurr(item.cashAmount)}</td>
                                        <td className="px-6 py-4 text-xs font-black text-blue-600">₹{formatCurr(item.cardAmount)}</td>
                                        <td className="px-6 py-4 text-xs font-black text-slate-600">₹{formatCurr(item.otherAmount)}</td>
                                        <td className="px-6 py-4 text-sm font-black text-slate-900" style={{ color: theme.primaryColor }}>₹{formatCurr(item.billNetPay)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    ) : (
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50 border-b border-slate-200">
                                    {['Date', 'Invoice', 'Customer', 'Phone', 'Type', 'GSTIN', 'HSN', 'Category', 'Item Description', 'Net Wt', 'Taxable', 'Discount', 'SGST', 'CGST', 'IGST', 'Cash', 'Card', 'Other', 'Total'].map((h, i) => (
                                        <th key={i} className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest whitespace-nowrap">{h}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {loading ? (
                                    Array(5).fill(0).map((_, i) => (
                                        <tr key={i} className="animate-pulse">
                                            {Array(18).fill(0).map((_, j) => (
                                                <td key={j} className="px-6 py-6"><div className="h-4 bg-slate-100 rounded w-full"></div></td>
                                            ))}
                                        </tr>
                                    ))
                                ) : filteredData.length === 0 ? (
                                    <tr>
                                        <td colSpan="18" className="px-6 py-20 text-center text-slate-400 font-bold uppercase text-[10px] tracking-widest italic">No detailed records found</td>
                                    </tr>
                                ) : filteredData.map((item, idx) => (
                                    <tr key={idx} className="hover:bg-slate-50 transition-colors">
                                        <td className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase whitespace-nowrap">{new Date(item.billDate).toLocaleDateString()}</td>
                                        <td className="px-6 py-4 text-xs font-black text-slate-800 uppercase whitespace-nowrap">{item.invoiceNumber}</td>
                                        <td className="px-6 py-4 whitespace-nowrap text-xs font-bold text-slate-700 uppercase">{item.customerName}</td>
                                        <td className="px-6 py-4 whitespace-nowrap text-[10px] font-black text-slate-400 tabular-nums">{item.mobileNum}</td>
                                        <td className="px-6 py-4 text-[10px] font-black text-slate-500 uppercase whitespace-nowrap">{item.billType}</td>
                                        <td className="px-6 py-4 text-[10px] font-bold text-slate-500 uppercase whitespace-nowrap">{item.gstin || '---'}</td>
                                        <td className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase whitespace-nowrap">{item.hsnCode || '---'}</td>
                                        <td className="px-6 py-4 text-[10px] font-black uppercase whitespace-nowrap" style={{ color: theme.primaryColor }}>{item.category}</td>
                                        <td className="px-6 py-4 text-xs font-bold text-slate-500 italic max-w-xs truncate">{item.item}</td>
                                        <td className="px-6 py-4 text-xs font-bold text-slate-800 tabular-nums">{Number(item.netWeight).toFixed(3)}g</td>
                                        <td className="px-6 py-4 text-xs font-bold text-slate-800 tabular-nums">₹{formatCurr(item.billGrossAmc)}</td>
                                        <td className="px-6 py-4 text-xs font-bold text-rose-500 tabular-nums">₹{formatCurr(item.discount)}</td>
                                        <td className="px-6 py-4 text-xs font-bold text-slate-500 tabular-nums">{formatCurr(item.sgst)}</td>
                                        <td className="px-6 py-4 text-xs font-bold text-slate-500 tabular-nums">{formatCurr(item.cgst)}</td>
                                        <td className="px-6 py-4 text-xs font-bold text-slate-500 tabular-nums">{formatCurr(item.igst)}</td>
                                        <td className="px-6 py-4 text-xs font-black text-emerald-600 tabular-nums whitespace-nowrap">₹{formatCurr(item.cashAmount)}</td>
                                        <td className="px-6 py-4 text-xs font-black text-blue-600 tabular-nums whitespace-nowrap">₹{formatCurr(item.cardAmount)}</td>
                                        <td className="px-6 py-4 text-xs font-black text-slate-600 tabular-nums whitespace-nowrap">₹{formatCurr(item.otherAmount)}</td>
                                        <td className="px-6 py-4 text-[14px] font-black text-slate-900 tabular-nums whitespace-nowrap" style={{ color: theme.primaryColor }}>₹{formatCurr(item.billNetPay)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>
        </div>
    );
}
