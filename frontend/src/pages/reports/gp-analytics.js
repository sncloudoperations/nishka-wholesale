import { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import { useTheme } from '../../context/ThemeContext';
import useFullScreen from '../../hooks/useFullScreen';
import api from '../../lib/api';
import { 
    FiFilter, FiDownload, FiPrinter, FiRefreshCw, FiCalendar, FiPieChart, 
    FiTrendingUp, FiMaximize, FiMinimize, FiActivity, FiSearch, FiLayout, FiList 
} from 'react-icons/fi';
import { toast } from 'react-toastify';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import SearchableSelect from '../../components/SearchableSelect';
import MultiSearchableSelect from '../../components/MultiSearchableSelect';

export default function GPAnalytics() {
    const { theme } = useTheme();
    const { isFullscreen, toggleFullScreen } = useFullScreen();
    const moduleRef = useRef(null);
    const [loading, setLoading] = useState(false);
    const [data, setData] = useState([]);
    const [viewMode, setViewMode] = useState('detailed'); // detailed by default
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
            const res = await api.get(`/reports/analytics/gp?${params.toString()}`);
            setData(res.data);
        } catch (err) {
            console.error(err);
            toast.error("Failed to load GP report");
        } finally {
            setLoading(false);
        }
    };

    const handlePrint = () => {
        const doc = new jsPDF('landscape');
        doc.setFontSize(18);
        doc.text(`GP Analysis (${viewMode === 'category' ? 'Category Summary' : 'Detailed'})`, 14, 20);
        doc.setFontSize(10);
        doc.text(`Period: ${startDate} to ${endDate}`, 14, 28);
        
        let tableHeaders, tableRows;

        if (viewMode === 'category') {
            tableHeaders = [['Category', 'Count', 'Total Weight', 'Sale Metal', 'Sale Making', 'Sale Stone', 'Cost Metal', 'Cost Making', 'Cost Stone', 'Total GP']];
            tableRows = data.map(item => [
                item.category, item.itemCount, `${item.totalWeight}g`,
                item.saleMetal, item.saleMaking, item.saleStone,
                item.costMetal, item.costMaking, item.costStone,
                item.totalGP
            ]);
        } else {
            tableHeaders = [['Invoice', 'Date', 'Category', 'Barcode', 'Product', 'Metal Details', 'Making Detail', 'Stone Detail', 'Total GP']];
            tableRows = filteredData.map(item => [
                item.invoice, new Date(item.date).toLocaleDateString(), item.category, item.barcode, item.product,
                `S: ${item.saleMetal}\nC: ${item.costMetal}\nGP: ${item.gpMetal}`,
                `S: ${item.saleMaking}\nC: ${item.costMaking}\nGP: ${item.gpMaking}`,
                `S: ${item.saleStone}\nC: ${item.costStone}\nGP: ${item.gpStone}`,
                item.totalGP
            ]);
        }

        autoTable(doc, {
            startY: 35,
            head: tableHeaders,
            body: tableRows,
            theme: 'grid',
            styles: { fontSize: viewMode === 'category' ? 8 : 7, cellPadding: 2 },
            headStyles: { fillColor: theme.primaryColor || [79, 70, 229] },
        });

        doc.save(`GP_${viewMode}_Report_${startDate}.pdf`);
    };

    const filteredData = viewMode === 'detailed' 
        ? data.filter(item => 
            item.invoice?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            item.product?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            item.barcode?.toLowerCase().includes(searchTerm.toLowerCase())
          )
        : data;

    const totals = viewMode === 'detailed'
        ? filteredData.reduce((acc, curr) => ({
            metal: acc.metal + Number(curr.gpMetal || 0),
            making: acc.making + Number(curr.gpMaking || 0),
            stone: acc.stone + Number(curr.gpStone || 0),
            total: acc.total + Number(curr.totalGP || 0)
          }), { metal: 0, making: 0, stone: 0, total: 0 })
        : data.reduce((acc, curr) => ({
            metal: acc.metal + Number(curr.gpMetal || (curr.saleMetal - curr.costMetal) || 0),
            making: acc.making + Number(curr.gpMaking || (curr.saleMaking - curr.costMaking) || 0),
            stone: acc.stone + Number(curr.gpStone || (curr.saleStone - curr.costStone) || 0),
            total: acc.total + Number(curr.totalGP || 0)
          }), { metal: 0, making: 0, stone: 0, total: 0 });

    const formatCurr = (val) => Number(val || 0).toLocaleString(undefined, { minimumFractionDigits: 2 });

    return (
        <div 
            ref={moduleRef}
            className={`p-6 bg-slate-50 min-h-screen thin-scrollbar ${isFullscreen ? 'overflow-y-auto' : ''}`}
        >
            <Head>
                <title>GP Analytics | {theme.companyProfile?.companyName || 'Jewellery ERP'}</title>
            </Head>

            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
                <div>
                    <h1 className="text-2xl font-black text-slate-800 tracking-tight flex items-center gap-3">
                        <span className="p-2 bg-white rounded-xl shadow-sm border border-slate-100">
                            <FiActivity style={{ color: theme.primaryColor }} />
                        </span>
                        GP Collected ({viewMode === 'category' ? 'Category wise' : 'Detailed'})
                    </h1>
                    <p className="text-sm text-slate-500 font-medium ml-1">
                        {viewMode === 'category' ? 'Summarized profitability by product category' : 'Granular profit breakdown by individual transactions'}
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

            {/* Stats Overview */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
                {[
                    { label: 'Metal GP Total', value: totals.metal, color: theme.primaryColor, icon: FiActivity },
                    { label: 'Making GP Total', value: totals.making, color: '#64748b', icon: FiTrendingUp },
                    { label: 'Stone GP Total', value: totals.stone, color: '#10b981', icon: FiPieChart },
                    { label: 'Net Total GP', value: totals.total, color: theme.primaryColor, icon: FiActivity, highlight: true }
                ].map((stat, i) => (
                    <div key={i} className={`bg-white p-5 rounded-xl border border-slate-200 shadow-sm ${stat.highlight ? 'ring-2 ring-offset-2' : ''}`} style={stat.highlight ? { ringColor: stat.color } : {}}>
                        <div className="flex justify-between items-start mb-2">
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{stat.label}</span>
                            <stat.icon style={{ color: stat.color }} size={16} />
                        </div>
                        <div className="text-xl font-black text-slate-800 tracking-tight">
                            ₹{formatCurr(stat.value)}
                        </div>
                    </div>
                ))}
            </div>

            {/* Filters Section */}
            <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200 mb-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
                    <div className="space-y-1.5 flex-1">
                        <label className="text-[10px] uppercase text-slate-400 tracking-wider ml-1 font-black">Branch</label>
                        <SearchableSelect
                            options={[
                                { value: 'all', label: 'All Branches' },
                                ...branches.map(b => ({ value: b.id.toString(), label: b.name }))
                            ]}
                            value={branchId}
                            onChange={setBranchId}
                            disabled={user?.role !== 'admin' && user?.branchType !== 'HEAD_OFFICE'}
                            className="text-xs font-bold"
                        />
                    </div>
                    <div className="space-y-1.5 flex-1">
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
                        <div className="relative">
                            <FiCalendar className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="w-full pl-10 bg-slate-100 border-none rounded-lg text-xs font-bold text-slate-700 py-2.5 outline-none focus:ring-2" style={{ '--tw-ring-color': theme.primaryColor }} />
                        </div>
                    </div>
                    <div className="space-y-1.5 flex-1 font-bold">
                        <label className="text-[10px] uppercase text-slate-400 tracking-wider ml-1 font-black">End Date</label>
                        <div className="relative">
                            <FiCalendar className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="w-full pl-10 bg-slate-100 border-none rounded-lg text-xs font-bold text-slate-700 py-2.5 outline-none focus:ring-2" style={{ '--tw-ring-color': theme.primaryColor }} />
                        </div>
                    </div>
                    <div className="space-y-1.5 flex-1">
                        <label className="text-[10px] uppercase text-slate-400 tracking-wider ml-1 font-black">Search Details</label>
                        <div className="relative">
                            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input 
                                type="text" 
                                placeholder="Invoice or product..." 
                                value={searchTerm}
                                onChange={e => setSearchTerm(e.target.value)}
                                className="w-full pl-10 bg-slate-100 border-none rounded-lg text-xs font-bold text-slate-700 py-2.5 outline-none focus:ring-2" 
                                style={{ '--tw-ring-color': theme.primaryColor }} 
                            />
                        </div>
                    </div>
                </div>
            </div>

            {/* Table Section */}
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                <div className="overflow-x-auto thin-scrollbar">
                    {viewMode === 'category' ? (
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50">
                                    {['Category', 'Count', 'Total Weight', 'Sale Metal', 'Sale Making', 'Sale Stone', 'Cost Metal', 'Cost Making', 'Cost Stone', 'Total GP'].map((h, i) => (
                                        <th key={i} className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100 sticky top-0 z-10 whitespace-nowrap">
                                            {h}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50">
                                {loading ? (
                                    Array(3).fill(0).map((_, i) => (
                                        <tr key={i} className="animate-pulse">
                                            {Array(10).fill(0).map((_, j) => (
                                                <td key={j} className="px-6 py-6"><div className="h-4 bg-slate-100 rounded w-full"></div></td>
                                            ))}
                                        </tr>
                                    ))
                                ) : data.length === 0 ? (
                                    <tr>
                                        <td colSpan="10" className="px-6 py-20 text-center text-slate-400 font-bold uppercase text-xs tracking-widest italic">
                                            No category summary found
                                        </td>
                                    </tr>
                                ) : data.map((item, idx) => (
                                    <tr key={idx} className="hover:bg-slate-50/50 transition-colors group">
                                        <td className="px-6 py-4 text-xs font-black text-slate-800 uppercase">{item.category}</td>
                                        <td className="px-6 py-4 text-xs font-bold text-slate-500">{item.itemCount} Items</td>
                                        <td className="px-6 py-4 text-xs font-bold text-slate-900">{Number(item.totalWeight).toFixed(3)}g</td>
                                        <td className="px-6 py-4 text-xs font-bold text-slate-600">₹{formatCurr(item.saleMetal)}</td>
                                        <td className="px-6 py-4 text-xs font-bold text-slate-600">₹{formatCurr(item.saleMaking)}</td>
                                        <td className="px-6 py-4 text-xs font-bold text-slate-600">₹{formatCurr(item.saleStone)}</td>
                                        <td className="px-6 py-4 text-xs font-bold text-rose-400">₹{formatCurr(item.costMetal)}</td>
                                        <td className="px-6 py-4 text-xs font-bold text-rose-400">₹{formatCurr(item.costMaking)}</td>
                                        <td className="px-6 py-4 text-xs font-bold text-rose-400">₹{formatCurr(item.costStone)}</td>
                                        <td className="px-6 py-4 text-sm font-black" style={{ color: theme.primaryColor }}>₹{formatCurr(item.totalGP)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    ) : (
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50">
                                    {['Invoice / Date', 'Category', 'Barcode / Product', 'Metal Details', 'Making Details', 'Stone Details', 'Net Weight', 'Total GP'].map((h, i) => (
                                        <th key={i} className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100 sticky top-0 z-10 whitespace-nowrap">
                                            {h}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50">
                                {loading ? (
                                    Array(3).fill(0).map((_, i) => (
                                        <tr key={i} className="animate-pulse">
                                            {Array(8).fill(0).map((_, j) => (
                                                <td key={j} className="px-6 py-6"><div className="h-4 bg-slate-100 rounded w-full"></div></td>
                                            ))}
                                        </tr>
                                    ))
                                ) : filteredData.length === 0 ? (
                                    <tr>
                                        <td colSpan="8" className="px-6 py-20 text-center text-slate-400 font-bold uppercase text-xs tracking-widest italic">
                                            No profitability records found
                                        </td>
                                    </tr>
                                ) : (
                                    filteredData.map((item, idx) => (
                                        <tr key={idx} className="hover:bg-slate-50/50 transition-colors group">
                                            <td className="px-6 py-4">
                                                <div className="text-xs font-black text-slate-800 uppercase">{item.invoice}</div>
                                                <div className="text-[9px] font-bold text-slate-400">{new Date(item.date).toLocaleDateString()}</div>
                                            </td>
                                            <td className="px-6 py-4 text-[10px] font-black text-primary uppercase" style={{ color: theme.primaryColor }}>{item.category}</td>
                                            <td className="px-6 py-4">
                                                <div className="text-xs font-bold text-slate-700 truncate max-w-[180px]">{item.product}</div>
                                                <div className="text-[9px] font-black text-slate-400 tracking-tighter uppercase">{item.barcode}</div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="space-y-0.5">
                                                    <div className="flex justify-between text-[9px] font-bold text-slate-400 uppercase"><span>S:</span> <span>₹{formatCurr(item.saleMetal)}</span></div>
                                                    <div className="flex justify-between text-[9px] font-bold text-rose-300 uppercase"><span>C:</span> <span>₹{formatCurr(item.costMetal)}</span></div>
                                                    <div className="text-[10px] font-black text-emerald-600">GP: ₹{formatCurr(item.gpMetal)}</div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="space-y-0.5">
                                                    <div className="flex justify-between text-[9px] font-bold text-slate-400 uppercase"><span>S:</span> <span>₹{formatCurr(item.saleMaking)}</span></div>
                                                    <div className="flex justify-between text-[9px] font-bold text-rose-300 uppercase"><span>C:</span> <span>₹{formatCurr(item.costMaking)}</span></div>
                                                    <div className="text-[10px] font-black text-slate-600">GP: ₹{formatCurr(item.gpMaking)}</div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="space-y-0.5">
                                                    <div className="flex justify-between text-[9px] font-bold text-slate-400 uppercase"><span>S:</span> <span>₹{formatCurr(item.saleStone)}</span></div>
                                                    <div className="flex justify-between text-[9px] font-bold text-rose-300 uppercase"><span>C:</span> <span>₹{formatCurr(item.costStone)}</span></div>
                                                    <div className="text-[10px] font-black text-emerald-600">GP: ₹{formatCurr(item.gpStone)}</div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-xs font-bold text-slate-900 whitespace-nowrap">{item.netWeight}g</td>
                                            <td className="px-6 py-4 bg-slate-50/50">
                                                <div className="text-sm font-black text-slate-900" style={{ color: theme.primaryColor }}>
                                                    ₹{formatCurr(item.totalGP)}
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>

            <style jsx global>{`
                .custom-scrollbar::-webkit-scrollbar {
                    height: 10px;
                }
                .custom-scrollbar::-webkit-scrollbar-track {
                    background: #f1f5f9;
                    border-radius: 10px;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb {
                    background: #cbd5e1;
                    border-radius: 10px;
                    border: 2px solid #f1f5f9;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb:hover {
                    background: #94a3b8;
                }
            `}</style>
        </div>
    );
}
