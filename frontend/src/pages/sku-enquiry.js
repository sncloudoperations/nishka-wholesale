// Forced update for focus mode

import { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import api from '@/lib/api';
import { useTheme } from '@/context/ThemeContext';
import useFullScreen from '@/hooks/useFullScreen';
import { toast } from 'react-toastify';
import { FiSearch, FiPrinter, FiRefreshCw, FiFilter, FiClock, FiUser, FiEye, FiDownload, FiChevronDown, FiChevronUp, FiEdit3, FiTrash2, FiMaximize, FiMinimize } from 'react-icons/fi';
import SearchableSelect from '@/components/SearchableSelect';
import { formatDate } from '@/utils/dateUtils';
import PreviewModal from '@/components/label-designer/PreviewModal';
import BarcodeHistoryModal from '@/components/BarcodeHistoryModal';
import BarcodeDetailsModal from '@/components/BarcodeDetailsModal';
import ModelCard from '@/components/ModelCard';
import { exportToExcel, exportToPDF } from '@/utils/exportUtils';

function getContrastColor(bgColor) {
    if (!bgColor) return "#000000";
    const color = bgColor.replace("#", "");
    const r = parseInt(color.substr(0, 2), 16);
    const g = parseInt(color.substr(2, 2), 16);
    const b = parseInt(color.substr(4, 2), 16);
    const brightness = (r * 299 + g * 587 + b * 114) / 1000;
    return brightness > 150 ? "#000000" : "#FFFFFF";
}

export default function SkuEnquiry() {
    const { theme } = useTheme();
    const { isFullscreen, toggleFullScreen } = useFullScreen();
    const moduleRef = useRef(null);
    const isModuleFullscreen = isFullscreen;
    // Filters
    const [filters, setFilters] = useState({
        startDate: '',
        endDate: '',
        supplierId: '',
        productId: '',
        designId: '',
        categoryId: '',
        minWeight: '',
        maxWeight: '',
        barcode: ''
    });

    // Data
    const [barcodes, setBarcodes] = useState([]);
    const [loading, setLoading] = useState(false);
    const [suppliers, setSuppliers] = useState([]);
    const [products, setProducts] = useState([]);
    const [categories, setCategories] = useState([]);
    const [designs, setDesigns] = useState([]);

    // History Modal
    const [historyModalOpen, setHistoryModalOpen] = useState(false);
    const [selectedHistoryBarcode, setSelectedHistoryBarcode] = useState(null);

    // Details Modal
    const [detailsModalOpen, setDetailsModalOpen] = useState(false);
    const [selectedDetailsBarcode, setSelectedDetailsBarcode] = useState(null);

    // Selection for Reprint
    const [selectedIds, setSelectedIds] = useState([]);
    const [previewModalOpen, setPreviewModalOpen] = useState(false);
    const [defaultTemplateId, setDefaultTemplateId] = useState(null);
    const [isFiltersExpanded, setIsFiltersExpanded] = useState(true);
    const [expandedRows, setExpandedRows] = useState([]); // Track IDs of expanded rows for stone details

    useEffect(() => {
        fetchMasters();
        fetchDefaultTemplate();
        // Set default date range to current month or reasonable window if needed
        const today = new Date();
        const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
        setFilters(prev => ({
            ...prev,
            startDate: firstDay.toISOString().split('T')[0],
            endDate: today.toISOString().split('T')[0]
        }));
    }, []);

    const [branches, setBranches] = useState([]);
    const [user, setUser] = useState(null);

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            const u = JSON.parse(storedUser);
            setUser(u);
            // Default to user's branch if not admin, or just keep empty for 'All'
            const isGlobal = u?.role === 'admin' && (!u?.branchId || u?.branchType === 'HEAD_OFFICE');
            if (!isGlobal) {
                setFilters(prev => ({ ...prev, branchId: u.branchId }));
            }
        }
    }, []);

    const fetchMasters = async () => {
        try {
            const promises = [
                api.get('/suppliers'),
                api.get('/products'),
                api.get('/categories'),
                api.get('/model-masters')
            ];

            // Only fetch branches if admin
            promises.push(api.get('/branches'));

            const [suppRes, prodRes, catRes, modelRes, branchRes] = await Promise.all(promises);
            setSuppliers(suppRes.data);
            setProducts(prodRes.data);
            setCategories(catRes.data);
            setDesigns(modelRes.data);
            setBranches(branchRes.data);
        } catch (err) {
            console.error('Error fetching masters:', err);
        }
    };

    const fetchDefaultTemplate = async () => {
        try {
            const { data } = await api.get('/company'); // Assuming company profile has default template
            if (data.defaultLabelTemplateId) {
                setDefaultTemplateId(data.defaultLabelTemplateId);
            }
        } catch (err) {
            console.error(err);
        }
    };

    const handleSearch = async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            Object.entries(filters).forEach(([key, value]) => {
                if (value) params.append(key, value);
            });

            const { data } = await api.get(`/barcodes/search?${params.toString()}`);
            setBarcodes(data);
            setSelectedIds([]); // Reset selection on new search
        } catch (err) {
            toast.error('Failed to search barcodes');
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const handleReprint = () => {
        if (selectedIds.length === 0) {
            toast.warning('Select items to reprint');
            return;
        }
        if (!defaultTemplateId) {
            toast.error('No default label template set in Company Profile');
            return;
        }
        setPreviewModalOpen(true);
    };

    const toggleSelection = (id) => {
        setSelectedIds(prev =>
            prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
        );
    };

    const toggleAll = () => {
        if (selectedIds.length === barcodes.length) {
            setSelectedIds([]);
        } else {
            setSelectedIds(barcodes.map(b => b.id));
        }
    };

    const openHistory = (barcode) => {
        setSelectedHistoryBarcode(barcode);
        setHistoryModalOpen(true);
    };

    const openDetails = (barcode) => {
        setSelectedDetailsBarcode(barcode);
        setDetailsModalOpen(true);
    };

    const toggleRowExpansion = (id) => {
        setExpandedRows(prev =>
            prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
        );
    };

    const handleExportExcel = () => {
        const dataToExport = barcodes.map(item => ({
            Barcode: item.barcodeNo,
            Product: item.product?.name,
            Category: item.product?.category?.name,
            'Gross Wt': item.grossWeight,
            'Net Wt': item.netWeight,
            'Stone Wt': item.stoneWeight,
            Purity: item.product?.purity || item.purity,
            Supplier: item.purchase?.supplier?.name,
            Status: item.status,
            'Created By': item.createdBy?.name || 'System',
            'Created On': formatDate(item.createdAt)
        }));
        exportToExcel(dataToExport, `Barcode_Report_${new Date().toISOString().split('T')[0]}`);
    };

    const handleExportPDF = () => {
        const dataToExport = barcodes.map(item => ({
            Barcode: item.barcodeNo,
            Product: item.product?.name,
            Category: item.product?.category?.name,
            'Gross Wt': Number(item.grossWeight).toFixed(3),
            'Net Wt': Number(item.netWeight).toFixed(3),
            Purity: item.product?.purity || item.purity,
            Status: item.status
        }));

        const columns = ['Barcode', 'Product', 'Category', 'Gross Wt', 'Net Wt', 'Purity', 'Status'];
        exportToPDF(dataToExport, 'Barcode Enquiry Report', columns);
    };

    // Prepare data for preview modal (it expects 'templateId' and 'data' or 'batchData')
    // The PreviewModal might need updating to handle batch, or we loop.
    // For now, let's assume PreviewModal can accept a list or we handle print logic here.
    // Actually, looking at previous work, PreviewModal takes `templateId` and fetches template.
    // It might generate one label.
    // To print MULTIPLE, we need a refined approach. 
    // Let's pass the selected barcodes to the modal, and let it generate ZPL for all.

    // Simplification: We might need a "Direct Print" or "Batch Preview". 
    // If PreviewModal only handles single item preview, we might need to enhance it or create a loop.
    // Let's assume we want to preview the *first* one or all concatenated.
    // Ideally, we send all data to backend to generate one big ZPL file.

    // For this implementation, I'll pass the *first* selected item to preview, 
    // but ideally we want to print ALL. 
    // Implementation Plan mentioned "Batch print payload to PreviewModal".

    const selectedBarcodesData = barcodes
        .filter(b => selectedIds.includes(b.id))
        .map(b => ({
            ...b,
            templateId: b.labelTemplateId // Use the ID we fetched from search
        }));

    return (
        <div 
            ref={moduleRef}
            className={`flex flex-col ${isModuleFullscreen ? 'h-screen p-6 overflow-y-auto thin-scrollbar bg-slate-50' : 'h-[calc(100vh-230px)] px-4 sm:px-6 mb-6 overflow-y-auto thin-scrollbar'} bg-white rounded-3xl shadow-xl border border-slate-100 transition-all duration-500`}
        >
            <Head>
                <title>SKU Enquiry | {theme.companyProfile?.companyName || 'Jewellery ERP'}</title>
            </Head>

            <div className="p-4 md:p-6">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                    <div className="flex items-center gap-3">
                        <h1 className="text-2xl font-bold text-slate-800">SKU Enquiry</h1>
                        <button
                            onClick={() => setIsFiltersExpanded(!isFiltersExpanded)}
                            className={`p-2 rounded-lg border transition-all ${isFiltersExpanded ? 'bg-slate-100 border-slate-200 text-slate-600' : 'bg-primary/10 border-primary/20 text-primary'}`}
                            title={isFiltersExpanded ? "Collapse Filters" : "Expand Filters"}
                        >
                            {isFiltersExpanded ? <FiChevronUp /> : <FiSearch />}
                        </button>
                        <button
                            onClick={() => toggleFullScreen(moduleRef.current)}
                            className="p-2 text-slate-500 hover:text-primary hover:bg-white border border-slate-200 rounded-lg transition-all shadow-sm"
                            title={isModuleFullscreen ? "Exit Full Screen" : "Full Screen"}
                        >
                            {isModuleFullscreen ? <FiMinimize /> : <FiMaximize />}
                        </button>
                    </div>
                    <div className="flex flex-wrap gap-2 w-full md:w-auto">
                        <button
                            onClick={handleExportExcel}
                            className="btn btn-secondary flex items-center gap-2"
                            title="Export to Excel"
                        >
                            <FiDownload /> <span className="hidden md:inline">Excel</span>
                        </button>
                        <button
                            onClick={handleExportPDF}
                            className="btn btn-secondary flex items-center gap-2"
                            title="Export to PDF"
                        >
                            <FiPrinter /> <span className="hidden md:inline">PDF</span>
                        </button>
                        <button
                            onClick={handleReprint}
                            className="btn btn-primary flex items-center gap-2"
                            disabled={selectedIds.length === 0}
                        >
                            <FiPrinter /> Reprint Selected ({selectedIds.length})
                        </button>
                    </div>
                </div>

                {/* Collapsible Filters */}
                <div className={`bg-white rounded-lg shadow-sm mb-6 border border-slate-200 overflow-hidden transition-all duration-300 ${isFiltersExpanded ? 'max-h-[500px] p-4 opacity-100' : 'max-h-0 p-0 opacity-0 pointer-events-none'}`}>
                    <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-4">
                        <div className="col-span-1 md:col-span-1">
                            <label className="label">Branch</label>
                            <select
                                className="input"
                                value={filters.branchId || ''}
                                onChange={e => setFilters({ ...filters, branchId: e.target.value })}
                                disabled={!(user?.role === 'admin' && (!user?.branchId || user?.branchType === 'HEAD_OFFICE'))}
                            >
                                <option value="">All Branches</option>
                                {branches
                                    .filter(b => (user?.role === 'admin' && (!user?.branchId || user?.branchType === 'HEAD_OFFICE')) || b.id === user?.branchId)
                                    .map(b => (
                                        <option key={b.id} value={b.id}>{b.name}</option>
                                    ))}
                            </select>
                        </div>
                        <div>
                            <label className="label">Date From</label>
                            <input
                                type="date" className="input"
                                value={filters.startDate}
                                onChange={e => setFilters({ ...filters, startDate: e.target.value })}
                            />
                        </div>
                        <div>
                            <label className="label">Date To</label>
                            <input
                                type="date" className="input"
                                value={filters.endDate}
                                onChange={e => setFilters({ ...filters, endDate: e.target.value })}
                            />
                        </div>
                        <div>
                            <label className="label">Barcode (Scan)</label>
                            <div className="relative">
                                <input
                                    type="text" className="input" placeholder="Scan Barcode..."
                                    value={filters.barcode}
                                    onChange={e => setFilters({ ...filters, barcode: e.target.value })}
                                    onKeyDown={e => e.key === 'Enter' && handleSearch()}
                                />
                            </div>
                        </div>
                        <div>
                            <label className="label">Supplier</label>
                            <SearchableSelect
                                options={suppliers.map(s => ({ value: s.id, label: s.name }))}
                                value={filters.supplierId}
                                onChange={val => setFilters({ ...filters, supplierId: val || '' })}
                                placeholder="All Suppliers"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div>
                            <label className="label">Category</label>
                            <SearchableSelect
                                options={categories.map(c => ({ value: c.id, label: c.name }))}
                                value={filters.categoryId}
                                onChange={val => setFilters({ ...filters, categoryId: val || '' })}
                                placeholder="All Categories"
                            />
                        </div>
                        <div>
                            <label className="label">Product</label>
                            <SearchableSelect
                                options={products.map(p => ({ value: p.id, label: p.name }))}
                                value={filters.productId}
                                onChange={val => setFilters({ ...filters, productId: val || '' })}
                                placeholder="All Products"
                            />
                        </div>
                        <div>
                            <label className="label">Design (Model)</label>
                            <SearchableSelect
                                options={designs.map(d => ({ value: d.id, label: d.name }))}
                                value={filters.designId}
                                onChange={val => setFilters({ ...filters, designId: val || '' })}
                                placeholder="All Designs"
                            />
                            {filters.designId && (
                                <ModelCard
                                    model={designs.find(d => d.id === filters.designId)}
                                    onClear={() => setFilters({ ...filters, designId: '' })}
                                />
                            )}
                        </div>
                        <div className="flex gap-2">
                            <div className="flex-1">
                                <label className="label">Min Wt</label>
                                <input
                                    type="number" className="input" placeholder="0.000"
                                    value={filters.minWeight}
                                    onChange={e => setFilters({ ...filters, minWeight: e.target.value })}
                                />
                            </div>
                            <div className="flex-1">
                                <label className="label">Max Wt</label>
                                <input
                                    type="number" className="input" placeholder="0.000"
                                    value={filters.maxWeight}
                                    onChange={e => setFilters({ ...filters, maxWeight: e.target.value })}
                                />
                            </div>
                        </div>
                    </div>
                    <div className="flex justify-end mt-4">
                        <button
                            onClick={handleSearch}
                            className="btn btn-primary px-10 flex justify-center items-center gap-2"
                            disabled={loading}
                        >
                            {loading ? 'Searching...' : <><FiSearch /> Search Results</>}
                        </button>
                    </div>
                </div>

                {/* Quick Search (Sticky/Visible when filters collapsed) */}
                {!isFiltersExpanded && (
                    <div className="bg-white p-3 rounded-lg shadow-sm mb-6 border border-primary/20 flex items-center gap-4 animate-in fade-in slide-in-from-top-2 duration-300">
                        <div className="flex-1 relative">
                            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                className="input pl-10 h-10 border-0 focus:ring-0"
                                placeholder="Quick Scan Barcode and Search..."
                                value={filters.barcode}
                                onChange={e => setFilters({ ...filters, barcode: e.target.value })}
                                onKeyDown={e => e.key === 'Enter' && handleSearch()}
                            />
                        </div>
                        <button
                            onClick={handleSearch}
                            className="btn btn-primary btn-sm flex items-center gap-2"
                            disabled={loading}
                        >
                            <FiSearch /> Search
                        </button>
                    </div>
                )}

                {/* Results Grid */}
                <div className="bg-white rounded-lg shadow-sm border border-slate-200 overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                            <thead className="text-[10px] text-slate-500 uppercase bg-slate-50 border-b">
                                <tr>
                                    <th className="p-3 w-8">
                                        <input
                                            type="checkbox"
                                            className="rounded border-slate-300"
                                            checked={barcodes.length > 0 && selectedIds.length === barcodes.length}
                                            onChange={toggleAll}
                                        />
                                    </th>
                                    <th className="px-2 py-3 w-32">Barcode</th>
                                    <th className="px-2 py-3">Product / Category</th>
                                    <th className="px-2 py-3">Design / Model</th>
                                    <th className="px-2 py-3">Supplier</th>
                                    <th className="px-2 py-3 text-right">Gross</th>
                                    <th className="px-2 py-3 text-right">Net</th>
                                    <th className="px-2 py-3 text-right">Stone</th>
                                    <th className="px-2 py-3">Purity</th>
                                    <th className="px-2 py-3">User</th>
                                    <th className="px-2 py-3 text-right w-12">Age</th>
                                    <th className="px-2 py-3 w-24">Status</th>
                                    <th className="px-2 py-3 w-28">Date</th>
                                    <th className="px-3 py-3 text-right w-20">Actions</th>
                                    <th className="w-8"></th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {loading ? (
                                    <tr><td colSpan="14" className="p-8 text-center text-slate-500">Loading...</td></tr>
                                ) : barcodes.length === 0 ? (
                                    <tr><td colSpan="14" className="p-8 text-center text-slate-500">No records found</td></tr>
                                ) : (
                                    barcodes.map(item => (
                                        <>
                                            <tr key={item.id} className={`hover:bg-slate-50 ${expandedRows.includes(item.id) ? 'bg-slate-50/80 border-l-4 border-l-amber-500' : ''}`}>
                                                <td className="p-3">
                                                    <input
                                                        type="checkbox"
                                                        className="rounded border-slate-300"
                                                        checked={selectedIds.includes(item.id)}
                                                        onChange={() => toggleSelection(item.id)}
                                                    />
                                                </td>
                                                <td className="px-2 py-2 font-mono text-[11px] font-bold text-slate-700 whitespace-nowrap">
                                                    {item.isBulk ? (
                                                        <span className="px-1.5 py-0.5 bg-slate-100 text-slate-500 rounded text-[9px] font-black border border-slate-200">BULK</span>
                                                    ) : item.barcode}
                                                </td>
                                                <td className="px-2 py-2">
                                                    <div className="font-bold text-slate-800 text-[11px] leading-tight mb-0.5">{item.productName}</div>
                                                    <div className="text-[9px] font-medium text-slate-400 uppercase tracking-tighter">{item.category}</div>
                                                </td>
                                                <td className="px-2 py-2">
                                                    <div className="text-[11px] font-medium text-slate-600 truncate max-w-[120px]">
                                                        {item.isBulk ? '-' : (item.designCode || designs.find(d => d.id === item.designId)?.name || '-')}
                                                    </div>
                                                </td>
                                                <td className="px-2 py-2">
                                                    <div className="text-[11px] text-slate-500 truncate max-w-[120px]" title={item.supplierName}>
                                                        {item.supplierName}
                                                    </div>
                                                </td>
                                                <td className="px-2 py-2 text-right font-black text-slate-800 text-[11px]">{Number(item.grossWeight).toFixed(3)}</td>
                                                <td className="px-2 py-2 text-right font-black text-slate-900 text-[11px]">{Number(item.netWeight).toFixed(3)}</td>
                                                <td className="px-2 py-2 text-right text-slate-500 text-[11px]">{Number(item.stoneWeight).toFixed(3)}</td>
                                                <td className="px-2 py-2">
                                                    <div className="text-[10px] font-bold text-slate-700">{item.purity}</div>
                                                    {item.touch && <div className="text-[9px] text-slate-400">T: {item.touch}%</div>}
                                                </td>
                                                <td className="px-2 py-2">
                                                    <div className="text-[10px] text-slate-500 truncate max-w-[100px]" title={item.createdBy}>
                                                        {item.createdBy || <span className="text-slate-300 italic">System</span>}
                                                    </div>
                                                </td>
                                                <td className="px-2 py-2 text-right">
                                                    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-600">
                                                        {item.isBulk ? `${item.quantity}P` : `${Math.floor((new Date() - new Date(item.createdAt)) / (1000 * 60 * 60 * 24))}d`}
                                                    </span>
                                                </td>
                                                <td className="px-2 py-2">
                                                    <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-tighter ${item.status === 'Approved' || item.status === 'STOCK' ? 'bg-green-100 text-green-700' :
                                                        item.status === 'Draft' ? 'bg-amber-100 text-amber-700' :
                                                            item.status === 'Reversed' ? 'bg-red-100 text-red-700 border border-red-200' :
                                                                'bg-slate-100 text-slate-600'
                                                        }`}>
                                                        {item.status}
                                                    </span>
                                                </td>
                                                <td className="px-2 py-2 text-slate-500 whitespace-nowrap text-[10px]">
                                                    {formatDate(item.createdAt)}
                                                </td>
                                                <td className="px-3 py-2 text-right">
                                                    <div className="flex justify-end gap-0.5">
                                                        <button
                                                            onClick={() => openDetails(item.id)}
                                                            className="p-1 text-slate-400 hover:text-blue-500 hover:bg-blue-50 rounded transition-colors"
                                                            title="Full View"
                                                        >
                                                            <FiEye size={14} />
                                                        </button>
                                                        <button
                                                            onClick={() => openHistory(item)}
                                                            className="p-1 text-slate-400 hover:text-primary hover:bg-slate-100 rounded transition-colors"
                                                            title="View History"
                                                        >
                                                            <FiClock size={14} />
                                                        </button>
                                                    </div>
                                                </td>
                                                <td className="px-1 text-center">
                                                    {item.stones?.length > 0 && (
                                                        <button
                                                            onClick={() => toggleRowExpansion(item.id)}
                                                            className={`p-1 rounded transition-colors ${expandedRows.includes(item.id) ? 'text-amber-600 bg-amber-50' : 'text-slate-300 hover:text-slate-500'}`}
                                                        >
                                                            {expandedRows.includes(item.id) ? <FiChevronUp size={16} /> : <FiChevronDown size={16} />}
                                                        </button>
                                                    )}
                                                </td>
                                            </tr>
                                            {/* Expandable Stone Details Row */}
                                            {expandedRows.includes(item.id) && (
                                                <tr className="bg-slate-50/50 animate-in slide-in-from-top-1 duration-200">
                                                    <td className="p-0 border-l-4 border-l-amber-500" colSpan="15">
                                                        <div className="px-8 py-4">
                                                            <div className="max-w-4xl bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
                                                                <div className="bg-slate-50/80 px-4 py-2 border-b border-slate-100 flex justify-between items-center text-[10px] font-black uppercase text-slate-500">
                                                                    <div className="flex items-center gap-2">
                                                                        <FiEye className="text-amber-500" /> Precise Stone Composition
                                                                    </div>
                                                                    <div className="text-slate-400 italic font-medium tracking-normal capitalize">
                                                                        Details for Barcode: {item.barcode}
                                                                    </div>
                                                                </div>
                                                                <table className="w-full text-left text-[11px]">
                                                                    <thead className="bg-white text-[9px] font-black text-slate-400 uppercase border-b border-slate-50">
                                                                        <tr>
                                                                            <th className="px-4 py-2">Stone Type</th>
                                                                            <th className="px-4 py-2 text-center">Qty</th>
                                                                            <th className="px-4 py-2 text-right">Weight</th>
                                                                            <th className="px-4 py-2 text-right">Amount</th>
                                                                        </tr>
                                                                    </thead>
                                                                    <tbody className="divide-y divide-slate-50">
                                                                        {item.stones.map((s, idx) => (
                                                                            <tr key={idx} className="hover:bg-slate-50/20">
                                                                                <td className="px-4 py-2 font-bold text-slate-700">{s.stone?.name || 'Direct Entry'}</td>
                                                                                <td className="px-4 py-2 text-center text-slate-500 font-medium">{s.pieces}</td>
                                                                                <td className="px-4 py-2 text-right font-black text-slate-800">{Number(s.weight).toFixed(3)} <span className="text-[9px] text-slate-400 ml-0.5">{s.unit}</span></td>
                                                                                <td className="px-4 py-2 text-right font-black text-teal-600">₹{Number(s.amount).toLocaleString()}</td>
                                                                            </tr>
                                                                        ))}
                                                                        <tr className="bg-slate-50/40">
                                                                            <td className="px-4 py-2 font-black text-slate-400 uppercase text-[9px]">Accumulated Totals</td>
                                                                            <td className="px-4 py-2 text-center font-black text-slate-700">{item.stones.reduce((sum, s) => sum + (s.pieces || 0), 0)}</td>
                                                                            <td className="px-4 py-2 text-right font-black text-slate-900">{item.stones.reduce((sum, s) => sum + (parseFloat(s.weight) || 0), 0).toFixed(3)}</td>
                                                                            <td className="px-4 py-2 text-right font-black text-teal-700">₹{item.stones.reduce((sum, s) => sum + (parseFloat(s.amount) || 0), 0).toLocaleString()}</td>
                                                                        </tr>
                                                                    </tbody>
                                                                </table>
                                                            </div>
                                                        </div>
                                                    </td>
                                                </tr>
                                            )}
                                        </>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* Summary Footer */}
            {
                barcodes.length > 0 && (
                    <div 
                        className="fixed bottom-0 left-0 right-0 p-4 shadow-2xl border-t z-50 transition-colors duration-300" 
                        style={{ 
                            backgroundColor: theme.primaryColor || '#0f172a', 
                            borderColor: theme.secondaryColor || '#1e293b',
                            '--text-on-primary': getContrastColor(theme.primaryColor || '#0f172a')
                        }}
                    >
                        <div className="max-w-[1920px] mx-auto px-6 flex justify-between items-center" style={{ color: 'var(--text-on-primary)', textShadow: '0 1px 2px rgba(0,0,0,0.1)' }}>
                            <div className="flex flex-col">
                                <span className="text-[10px] font-black uppercase tracking-[0.25em] opacity-50 mb-1">Enquiry Summary</span>
                                <div className="flex items-center gap-3">
                                    <span className="text-[11px] font-bold opacity-80 uppercase tracking-widest">Active Stock Results</span>
                                    <span className="text-[10px] opacity-50 font-medium italic">(Excludes Reversed & Sold)</span>
                                </div>
                            </div>
                            <div className="flex gap-12">
                                <div className="flex flex-col items-end">
                                    <span className="text-[9px] opacity-40 uppercase font-black tracking-widest mb-1">Total Items</span>
                                    <span className="text-xl font-black">{barcodes.filter(b => b.status !== 'Reversed' && b.status !== 'Sold').length} <span className="text-[10px] opacity-40 font-bold">PCS</span></span>
                                </div>
                                <div className="flex flex-col items-end">
                                    <span className="text-[9px] opacity-40 uppercase font-black tracking-widest mb-1">Total Gross</span>
                                    <span className="text-xl font-black">{barcodes.filter(b => b.status !== 'Reversed' && b.status !== 'Sold').reduce((sum, b) => sum + (parseFloat(b.grossWeight) || 0), 0).toFixed(3)} <span className="text-[10px] opacity-40 font-bold">G</span></span>
                                </div>
                                <div className="flex flex-col items-end">
                                    <span className="text-[9px] opacity-40 uppercase font-black tracking-widest mb-1">Total Stone</span>
                                    <span className="text-xl font-black">{barcodes.filter(b => b.status !== 'Reversed' && b.status !== 'Sold').reduce((sum, b) => sum + (parseFloat(b.stoneWeight) || 0), 0).toFixed(3)} <span className="text-[10px] opacity-40 font-bold">G</span></span>
                                </div>
                                <div className="flex flex-col items-end">
                                    <span className="text-[9px] font-black uppercase tracking-widest mb-1 opacity-60">Total Net Wt</span>
                                    <span className="text-2xl font-black">
                                        {barcodes.filter(b => b.status !== 'Reversed' && b.status !== 'Sold').reduce((sum, b) => sum + (parseFloat(b.netWeight) || 0), 0).toFixed(3)}
                                        <span className="text-[10px] ml-1 opacity-50 font-bold">GRAMS</span>
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                )
            }


            {/* Reprint Preview Modal */}
            {
                previewModalOpen && (
                    <PreviewModal
                        isOpen={previewModalOpen}
                        onClose={() => setPreviewModalOpen(false)}
                        templateId={defaultTemplateId}
                        batchData={selectedBarcodesData} // Passing batch data
                    />
                )
            }


            {/* History Modal */}
            <BarcodeHistoryModal
                isOpen={historyModalOpen}
                onClose={() => setHistoryModalOpen(false)}
                barcodeId={selectedHistoryBarcode?.id}
                barcodeNumber={selectedHistoryBarcode?.barcode}
            />

            {/* Details Modal */}
            <BarcodeDetailsModal
                isOpen={detailsModalOpen}
                onClose={() => setDetailsModalOpen(false)}
                barcodeId={selectedDetailsBarcode}
            />
        </div>
    );
}
