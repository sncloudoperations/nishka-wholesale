import { useState, useEffect } from 'react';
import Head from 'next/head';
import { useTheme } from '@/context/ThemeContext';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { FiPlus, FiTrash2, FiSave, FiInfo, FiTag, FiList, FiClock, FiEye, FiPrinter, FiSearch, FiChevronRight } from 'react-icons/fi';
import SearchableSelect from '@/components/SearchableSelect';
import Modal from '@/components/Modal';
import { showConfirm } from '@/utils/sweetAlert';
import JobWorkIssuePrint from '@/components/JobWorkIssuePrint';

export default function JobWorkIssue() {
    const { theme } = useTheme();
    const [loading, setLoading] = useState(false);
    const [suppliers, setSuppliers] = useState([]);
    const [processTypes, setProcessTypes] = useState([]);
    const [products, setProducts] = useState([]);

    const [activeTab, setActiveTab] = useState('entry'); // 'entry' | 'history'
    const [history, setHistory] = useState([]);
    const [historyLoading, setHistoryLoading] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedIssue, setSelectedIssue] = useState(null);
    const [showDetailModal, setShowDetailModal] = useState(false);
    const [showPrint, setShowPrint] = useState(false);
    const [printData, setPrintData] = useState(null);

    const [form, setForm] = useState({
        supplierId: '',
        processTypeId: '',
        issueDate: new Date().toISOString().split('T')[0],
        rateFixing: false,
        remarks: '',
        transactionMode: '',
        deliveredBy: '',
        vehicleNumber: '',
        items: [
            { 
                productId: '', 
                barcodeNo: '', 
                grossWeight: '', 
                stoneWeight: 0, 
                netWeight: 0, 
                touch: 100, 
                pureWeight: 0, 
                metalRate: 0, 
                gstPercent: 3,
                gstAmount: 0,
                totalAmount: 0 
            }
        ]
    });

    useEffect(() => {
        fetchSuppliers();
        fetchProcessTypes();
        fetchProducts();
    }, []);

    useEffect(() => {
        if (activeTab === 'history') {
            fetchHistory();
        }
    }, [activeTab]);

    const fetchHistory = async () => {
        setHistoryLoading(true);
        try {
            const res = await api.get('/job-work/issues');
            setHistory(res.data);
        } catch (err) {
            toast.error("Failed to load history");
        } finally {
            setHistoryLoading(false);
        }
    };

    const fetchSuppliers = async () => {
        try {
            const res = await api.get('/suppliers');
            setSuppliers(res.data.map(s => ({ value: s.id, label: `${s.name} (${s.supplierCode || 'N/A'})` })));
        } catch (err) {
            toast.error("Failed to load suppliers");
        }
    };

    const fetchProcessTypes = async () => {
        try {
            const res = await api.get('/process-types');
            setProcessTypes(res.data.map(p => ({ value: p.id, label: p.name })));
        } catch (err) {
            toast.error("Failed to load process types");
        }
    };

    const fetchProducts = async () => {
        try {
            const res = await api.get('/products');
            setProducts(res.data.map(p => ({ value: p.id, label: p.name, category: p.category?.name })));
        } catch (err) {
            toast.error("Failed to load products");
        }
    };

    const addItem = () => {
        setForm({
            ...form,
            items: [...form.items, { 
                productId: '', 
                barcodeNo: '', 
                grossWeight: '', 
                stoneWeight: 0, 
                netWeight: 0, 
                touch: 100, 
                pureWeight: 0, 
                metalRate: 0, 
                gstPercent: 3,
                gstAmount: 0,
                totalAmount: 0 
            }]
        });
    };

    const removeItem = (index) => {
        const newItems = form.items.filter((_, i) => i !== index);
        setForm({ ...form, items: newItems });
    };

    const calculateItem = (item) => {
        const gross = parseFloat(item.grossWeight || 0);
        const stone = parseFloat(item.stoneWeight || 0);
        const touch = parseFloat(item.touch || 0);
        const rate = parseFloat(item.metalRate || 0);
        const gstPct = parseFloat(item.gstPercent || 3);

        const net = Math.max(0, gross - stone);
        const pure = (net * touch) / 100;
        const taxable = pure * rate;
        const gstAmt = (taxable * gstPct) / 100;
        const total = taxable + gstAmt;

        return {
            ...item,
            netWeight: net.toFixed(3),
            pureWeight: pure.toFixed(3),
            gstAmount: gstAmt.toFixed(2),
            totalAmount: total.toFixed(2)
        };
    };

    const handleItemChange = (index, field, value) => {
        const newItems = [...form.items];
        newItems[index][field] = value;
        
        // Recalculate if weight/touch/rate/gst changes
        if (['grossWeight', 'stoneWeight', 'touch', 'metalRate', 'gstPercent'].includes(field)) {
            newItems[index] = calculateItem(newItems[index]);
        }

        setForm({ ...form, items: newItems });
    };

    const handlePrint = (issue) => {
        setPrintData(issue);
        setShowPrint(true);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.supplierId) return toast.error("Please select a supplier");
        if (form.items.some(item => !item.productId || !item.grossWeight)) {
            return toast.error("Please fill all item details");
        }

        setLoading(true);
        try {
            await api.post('/job-work/issue', form);
            toast.success("Job Work Issue created successfully!");
            // Reset form
            setForm({
                supplierId: '',
                processTypeId: '',
                issueDate: new Date().toISOString().split('T')[0],
                rateFixing: false,
                remarks: '',
                transactionMode: '',
                deliveredBy: '',
                vehicleNumber: '',
                items: [{ productId: '', barcodeNo: '', grossWeight: '', stoneWeight: 0, netWeight: 0, touch: 100, pureWeight: 0, metalRate: 0, gstPercent: 3, gstAmount: 0, totalAmount: 0 }]
            });
            if (activeTab === 'history') fetchHistory();
        } catch (err) {
            toast.error(err.response?.data?.error || "Failed to create issue");
        } finally {
            setLoading(false);
        }
    };

    const totalGross = form.items.reduce((sum, item) => sum + parseFloat(item.grossWeight || 0), 0);
    const totalPure = form.items.reduce((sum, item) => sum + parseFloat(item.pureWeight || 0), 0);
    const totalAmount = form.items.reduce((sum, item) => sum + parseFloat(item.totalAmount || 0), 0);

    const filteredHistory = history.filter(h => 
        h.issueNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        h.supplier?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        h.remarks?.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <div className="p-6 bg-slate-50 min-h-screen">
            <Head>
                <title>Job Work Issue | ERP</title>
            </Head>

            <div className="w-full px-6 mx-auto">
                <div className="flex justify-between items-center mb-6">
                    <div>
                        <h1 className="text-2xl font-black text-slate-800 uppercase tracking-tight">Job Work Issue</h1>
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">Inventory & Production Management</p>
                    </div>
                    <div className="flex gap-3">
                        <div className="flex bg-slate-200 p-1 rounded-xl mr-4">
                            <button 
                                onClick={() => setActiveTab('entry')}
                                className={`px-4 py-1.5 rounded-lg text-xs font-black uppercase transition-all flex items-center gap-2 ${activeTab === 'entry' ? 'bg-white text-primary shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                <FiPlus /> Issue Entry
                            </button>
                            <button 
                                onClick={() => setActiveTab('history')}
                                className={`px-4 py-1.5 rounded-lg text-xs font-black uppercase transition-all flex items-center gap-2 ${activeTab === 'history' ? 'bg-white text-primary shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                <FiClock /> History
                            </button>
                        </div>
                        {activeTab === 'entry' && (
                            <button 
                                onClick={handleSubmit}
                                disabled={loading}
                                className="bg-primary text-white px-6 py-2 rounded-lg font-black uppercase text-sm flex items-center gap-2 shadow-lg shadow-primary/20 hover:brightness-110 active:scale-95 transition-all disabled:opacity-50"
                            >
                                <FiSave className="text-lg" /> {loading ? 'Saving...' : 'Save Issue'}
                            </button>
                        )}
                    </div>
                </div>

                {activeTab === 'entry' ? (
                    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                        {/* Header Info */}
                        <div className="lg:col-span-3 space-y-6">
                            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                    <div>
                                        <label className="block text-xs font-black text-slate-500 mb-2 uppercase tracking-widest">Worker / Supplier</label>
                                        <SearchableSelect 
                                            options={suppliers}
                                            value={form.supplierId}
                                            onChange={(val) => setForm({ ...form, supplierId: val })}
                                            placeholder="Search Worker..."
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-black text-slate-500 mb-2 uppercase tracking-widest">Process Type</label>
                                        <SearchableSelect 
                                            options={processTypes}
                                            value={form.processTypeId}
                                            onChange={(val) => setForm({ ...form, processTypeId: val })}
                                            placeholder="Select Process..."
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-black text-slate-500 mb-2 uppercase tracking-widest">Issue Date</label>
                                        <input 
                                            type="date"
                                            className="w-full border border-slate-200 rounded-lg px-4 py-2 text-sm font-bold focus:ring-2 focus:ring-primary focus:outline-none"
                                            value={form.issueDate}
                                            onChange={(e) => setForm({ ...form, issueDate: e.target.value })}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-black text-slate-500 mb-2 uppercase tracking-widest">Transaction Mode</label>
                                        <input 
                                            type="text"
                                            placeholder="Hand Delivery, Courier..."
                                            className="w-full border border-slate-200 rounded-lg px-4 py-2 text-sm font-bold focus:ring-2 focus:ring-primary focus:outline-none"
                                            value={form.transactionMode}
                                            onChange={(e) => setForm({ ...form, transactionMode: e.target.value })}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-black text-slate-500 mb-2 uppercase tracking-widest">Delivered By</label>
                                        <input 
                                            type="text"
                                            placeholder="Staff Name..."
                                            className="w-full border border-slate-200 rounded-lg px-4 py-2 text-sm font-bold focus:ring-2 focus:ring-primary focus:outline-none"
                                            value={form.deliveredBy}
                                            onChange={(e) => setForm({ ...form, deliveredBy: e.target.value })}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-black text-slate-500 mb-2 uppercase tracking-widest">Vehicle Number</label>
                                        <input 
                                            type="text"
                                            placeholder="KL-01-..."
                                            className="w-full border border-slate-200 rounded-lg px-4 py-2 text-sm font-bold focus:ring-2 focus:ring-primary focus:outline-none focus:placeholder-slate-300"
                                            value={form.vehicleNumber}
                                            onChange={(e) => setForm({ ...form, vehicleNumber: e.target.value })}
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Items Table */}
                            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                                <div className="p-4 bg-slate-800 flex justify-between items-center text-white">
                                    <h3 className="text-xs font-black uppercase tracking-widest flex items-center gap-2">
                                        <FiTag /> Issued Items
                                    </h3>
                                    <button 
                                        onClick={addItem}
                                        className="bg-white/10 hover:bg-white/20 text-white px-3 py-1 rounded-md text-[10px] font-black uppercase tracking-tighter"
                                    >
                                        + Add Row
                                    </button>
                                </div>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-sm">
                                        <thead>
                                            <tr className="bg-slate-50 text-slate-400 text-[10px] uppercase font-black tracking-widest border-b border-slate-100">
                                                <th className="px-4 py-3 text-left">Product</th>
                                                <th className="px-2 py-3 text-left">Barcode</th>
                                                <th className="px-2 py-3 text-right">Gross</th>
                                                <th className="px-2 py-3 text-right">Stone</th>
                                                <th className="px-2 py-3 text-right">Net</th>
                                                <th className="px-2 py-3 text-right">Touch</th>
                                                <th className="px-2 py-3 text-right">Pure</th>
                                                <th className="px-2 py-3 text-right">Rate</th>
                                                <th className="px-2 py-3 text-right">GST %</th>
                                                <th className="px-2 py-3 text-right">GST Amt</th>
                                                <th className="px-2 py-3 text-right">Total</th>
                                                <th className="px-4 py-3"></th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {form.items.map((item, idx) => (
                                                <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                                                    <td className="px-4 py-3 w-64">
                                                        <SearchableSelect 
                                                            options={products}
                                                            value={item.productId}
                                                            onChange={(val) => handleItemChange(idx, 'productId', val)}
                                                            placeholder="Item..."
                                                        />
                                                    </td>
                                                    <td className="px-2 py-3">
                                                        <input 
                                                            type="text"
                                                            placeholder="Optional"
                                                            className="w-24 border-transparent bg-slate-100/50 rounded-md px-2 py-1.5 text-xs font-bold focus:bg-white focus:border-slate-200 transition-all border"
                                                            value={item.barcodeNo}
                                                            onChange={(e) => handleItemChange(idx, 'barcodeNo', e.target.value)}
                                                        />
                                                    </td>
                                                    <td className="px-2 py-3">
                                                        <input 
                                                            type="number"
                                                            placeholder="0.000"
                                                            className="w-20 border-transparent bg-amber-50/50 rounded-md px-2 py-1.5 text-xs text-right font-black text-amber-900 focus:bg-white focus:border-amber-200 transition-all border"
                                                            value={item.grossWeight}
                                                            onChange={(e) => handleItemChange(idx, 'grossWeight', e.target.value)}
                                                        />
                                                    </td>
                                                    <td className="px-2 py-3">
                                                        <input 
                                                            type="number"
                                                            className="w-16 border-transparent bg-slate-100/50 rounded-md px-2 py-1.5 text-xs text-right font-bold focus:bg-white focus:border-slate-200 transition-all border"
                                                            value={item.stoneWeight}
                                                            onChange={(e) => handleItemChange(idx, 'stoneWeight', e.target.value)}
                                                        />
                                                    </td>
                                                    <td className="px-2 py-3">
                                                        <div className="w-16 text-right font-bold text-slate-500 text-xs">
                                                            {item.netWeight}
                                                        </div>
                                                    </td>
                                                    <td className="px-2 py-3">
                                                        <input 
                                                            type="number"
                                                            className="w-16 border-transparent bg-slate-100/50 rounded-md px-2 py-1.5 text-xs text-right font-bold focus:bg-white focus:border-slate-200 transition-all border"
                                                            value={item.touch}
                                                            onChange={(e) => handleItemChange(idx, 'touch', e.target.value)}
                                                        />
                                                    </td>
                                                    <td className="px-2 py-3">
                                                        <div className="w-16 text-right font-black text-amber-600 text-xs">
                                                            {item.pureWeight}
                                                        </div>
                                                    </td>
                                                    <td className="px-2 py-3">
                                                        <input 
                                                            type="number"
                                                            className="w-24 border-transparent bg-primary/5 rounded-md px-2 py-1.5 text-xs text-right font-bold focus:bg-white focus:border-primary/20 transition-all border"
                                                            value={item.metalRate}
                                                            onChange={(e) => handleItemChange(idx, 'metalRate', e.target.value)}
                                                        />
                                                    </td>
                                                    <td className="px-2 py-3">
                                                        <input 
                                                            type="number"
                                                            className="w-14 border-transparent bg-slate-100/50 rounded-md px-2 py-1.5 text-xs text-right font-bold focus:bg-white focus:border-slate-200 transition-all border"
                                                            value={item.gstPercent}
                                                            onChange={(e) => handleItemChange(idx, 'gstPercent', e.target.value)}
                                                        />
                                                    </td>
                                                    <td className="px-2 py-3">
                                                        <div className="w-16 text-right font-bold text-slate-500 text-[10px]">
                                                            {item.gstAmount}
                                                        </div>
                                                    </td>
                                                    <td className="px-2 py-3">
                                                        <div className="w-24 text-right font-black text-slate-900 text-xs">
                                                            ₹{item.totalAmount}
                                                        </div>
                                                    </td>
                                                    <td className="px-4 py-3 text-right">
                                                        <button 
                                                            onClick={() => removeItem(idx)}
                                                            className="p-1.5 text-slate-300 hover:text-red-500 transition-colors"
                                                        >
                                                            <FiTrash2 />
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>

                        {/* Summary Card */}
                        <div className="lg:col-span-1 space-y-6">
                            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 sticky top-6">
                                <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mb-6 flex items-center gap-2">
                                    <FiInfo /> Summary & Controls
                                </h3>
                                
                                <div className="space-y-4 pt-4 border-t border-slate-100">
                                    <div className="flex justify-between items-center bg-amber-50 p-3 rounded-xl border border-amber-100">
                                        <span className="text-[10px] font-black uppercase text-amber-700">Rate Fixing</span>
                                        <label className="relative inline-flex items-center cursor-pointer">
                                            <input 
                                                type="checkbox" 
                                                className="sr-only peer"
                                                checked={form.rateFixing}
                                                onChange={(e) => setForm({ ...form, rateFixing: e.target.checked })}
                                            />
                                            <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-600"></div>
                                        </label>
                                    </div>
                                    <p className="text-[9px] font-medium text-slate-400 italic px-1">
                                        {form.rateFixing 
                                            ? "Obligation only (No stock impact)" 
                                            : "Financial entry + Stock reduction"}
                                    </p>

                                    <div className="space-y-3 mt-6">
                                        <div className="flex justify-between text-xs font-bold text-slate-600">
                                            <span>Total Items</span>
                                            <span>{form.items.length}</span>
                                        </div>
                                        <div className="flex justify-between text-xs font-bold text-slate-600">
                                            <span>Gross Weight</span>
                                            <span>{totalGross.toFixed(3)}g</span>
                                        </div>
                                        <div className="flex justify-between text-xs font-black text-amber-600">
                                            <span>Total Pure</span>
                                            <span>{totalPure.toFixed(3)}g</span>
                                        </div>
                                        <div className="pt-3 border-t border-slate-200 flex justify-between items-end">
                                            <span className="text-[10px] font-black uppercase text-slate-400">Total Amount</span>
                                            <span className="text-xl font-black text-slate-900 tracking-tighter">₹{totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                        </div>
                                    </div>

                                    <div className="mt-8 pt-4 border-t border-slate-100">
                                        <label className="block text-[10px] font-black text-slate-500 mb-2 uppercase tracking-widest">Remarks / Notes</label>
                                        <textarea 
                                            className="w-full border border-slate-200 rounded-xl p-3 text-xs font-bold focus:ring-2 focus:ring-primary focus:outline-none h-24 bg-slate-50/50"
                                            placeholder="Add transaction notes..."
                                            value={form.remarks}
                                            onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                                        ></textarea>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-500">
                        <div className="p-4 bg-white border-b border-slate-100 flex justify-between items-center">
                            <div className="relative w-96">
                                <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input 
                                    type="text"
                                    placeholder="Search by Voucher, Worker or Remarks..."
                                    className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-primary focus:outline-none transition-all"
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                />
                            </div>
                            <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                                <FiList /> Showing {filteredHistory.length} Issue Records
                            </div>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="bg-slate-50 text-slate-400 text-[10px] uppercase font-black tracking-widest border-b border-slate-100">
                                        <th className="px-6 py-4 text-left">Date</th>
                                        <th className="px-6 py-4 text-left">Voucher #</th>
                                        <th className="px-6 py-4 text-left">Worker / Supplier</th>
                                        <th className="px-6 py-4 text-left">Process</th>
                                        <th className="px-6 py-4 text-right">Issue Wt</th>
                                        <th className="px-6 py-4 text-right">Pure Wt</th>
                                        <th className="px-6 py-4 text-right">Total Amount</th>
                                        <th className="px-6 py-4 text-center">Status</th>
                                        <th className="px-6 py-4 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {historyLoading ? (
                                        <tr>
                                            <td colSpan="9" className="px-6 py-20 text-center text-slate-400 italic">
                                                <div className="flex flex-col items-center gap-2">
                                                    <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
                                                    Loading History...
                                                </div>
                                            </td>
                                        </tr>
                                    ) : filteredHistory.length === 0 ? (
                                        <tr>
                                            <td colSpan="9" className="px-6 py-20 text-center text-slate-400 italic">No job work issues found.</td>
                                        </tr>
                                    ) : (
                                        filteredHistory.map((issue) => {
                                            const totalIssueWt = issue.items.reduce((sum, i) => sum + (parseFloat(i.grossWeight) || 0), 0);
                                            const totalPureWt = issue.items.reduce((sum, i) => sum + (parseFloat(i.pureWeight) || 0), 0);
                                            
                                            return (
                                                <tr key={issue.id} className="hover:bg-slate-50/80 transition-colors group">
                                                    <td className="px-6 py-4 font-bold text-slate-600">
                                                        {new Date(issue.issueDate).toLocaleDateString()}
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <span className="bg-slate-100 text-slate-700 px-2.5 py-1 rounded-md text-[11px] font-black uppercase tracking-tighter">
                                                            {issue.issueNumber}
                                                        </span>
                                                    </td>
                                                    <td className="px-6 py-4 font-black text-slate-800">
                                                        {issue.supplier?.name}
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <span className="text-[11px] font-bold text-slate-500 uppercase">{issue.processType?.name || 'N/A'}</span>
                                                    </td>
                                                    <td className="px-6 py-4 text-right font-bold text-slate-700">
                                                        {totalIssueWt.toFixed(3)}g
                                                    </td>
                                                    <td className="px-6 py-4 text-right font-black text-amber-600">
                                                        {totalPureWt.toFixed(3)}g
                                                    </td>
                                                    <td className="px-6 py-4 text-right font-black text-slate-900">
                                                        ₹{issue.totalAmount?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                    </td>
                                                    <td className="px-6 py-4 text-center">
                                                        {issue.rateFixing ? (
                                                            <span className="bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-full text-[9px] font-black uppercase">Rate Fixed</span>
                                                        ) : (
                                                            <span className="bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full text-[9px] font-black uppercase">Not Fixed</span>
                                                        )}
                                                    </td>
                                                    <td className="px-6 py-4 text-right">
                                                        <button 
                                                            onClick={() => {
                                                                setSelectedIssue(issue);
                                                                setShowDetailModal(true);
                                                            }}
                                                            className="p-2 bg-white border border-slate-200 text-slate-400 hover:text-primary hover:border-primary/30 rounded-lg shadow-sm transition-all"
                                                            title="View Details"
                                                        >
                                                            <FiEye />
                                                        </button>
                                                        <button 
                                                            onClick={() => handlePrint(issue)}
                                                            className="p-2 bg-white border border-slate-200 text-slate-400 hover:text-indigo-500 hover:border-indigo-500/30 rounded-lg shadow-sm transition-all"
                                                            title="Print Voucher"
                                                        >
                                                            <FiPrinter />
                                                        </button>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </div>

            {/* Detailed View Modal */}
            <Modal
                isOpen={showDetailModal}
                onClose={() => {
                    setShowDetailModal(false);
                    setSelectedIssue(null);
                }}
                title={`Job Work Issue Detail: ${selectedIssue?.issueNumber}`}
                width="max-w-[95vw]"
                headerActions={selectedIssue && (
                    <button 
                        onClick={() => handlePrint(selectedIssue)}
                        className="bg-primary text-white px-4 py-2 rounded-xl font-black uppercase text-[10px] tracking-widest flex items-center gap-2 hover:bg-primary-dark transition-all shadow-lg shadow-primary/20"
                    >
                        <FiPrinter /> Print Voucher
                    </button>
                )}
            >
                {selectedIssue && (
                    <div className="space-y-6">
                        {/* Header Section */}
                        {/* Header Section - High Density Horizontal Grid */}
                        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3 bg-slate-50 p-4 rounded-2xl border border-slate-200 shadow-sm">
                            <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-sm transition-all hover:border-primary/20">
                                <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Voucher</label>
                                <p className="text-xs font-black text-primary uppercase tracking-tighter truncate">{selectedIssue.issueNumber}</p>
                            </div>
                            <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-sm transition-all hover:border-primary/20">
                                <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Date</label>
                                <p className="text-xs font-black text-slate-700">{new Date(selectedIssue.issueDate).toLocaleDateString('en-GB')}</p>
                            </div>
                            <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-sm transition-all hover:border-primary/20 lg:col-span-2">
                                <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Supplier / Worker</label>
                                <p className="text-xs font-black text-slate-800 uppercase truncate">{selectedIssue.supplier?.name}</p>
                            </div>
                            <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-sm transition-all hover:border-primary/20">
                                <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Process</label>
                                <p className="text-xs font-black text-indigo-600 uppercase italic truncate">{selectedIssue.processType?.name || 'N/A'}</p>
                            </div>
                            <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-sm transition-all hover:border-primary/20">
                                <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Mode</label>
                                <p className="text-xs font-black text-slate-600 uppercase truncate">{selectedIssue.transactionMode || 'N/A'}</p>
                            </div>
                            <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-sm transition-all hover:border-primary/20">
                                <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Delivery</label>
                                <p className="text-xs font-black text-slate-600 uppercase truncate">{selectedIssue.deliveredBy || 'N/A'}</p>
                            </div>
                            <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-sm transition-all hover:border-primary/20">
                                <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Rate Fix</label>
                                {selectedIssue.rateFixing ? (
                                    <span className="inline-flex items-center px-2 py-0.5 rounded-lg text-[8px] font-black bg-emerald-100 text-emerald-800 uppercase ring-1 ring-emerald-200">Fixed</span>
                                ) : (
                                    <span className="inline-flex items-center px-2 py-0.5 rounded-lg text-[8px] font-black bg-slate-100 text-slate-800 uppercase ring-1 ring-slate-200">Pending</span>
                                )}
                            </div>
                        </div>

                        {/* Items Table */}
                        <div className="rounded-2xl border border-slate-200 overflow-hidden shadow-sm max-h-[55vh] overflow-y-auto overflow-x-auto ring-1 ring-slate-100">
                            <table className="w-full text-xs min-w-[1400px]">
                                <thead className="bg-slate-900 text-white font-black uppercase tracking-widest sticky top-0 z-10 border-b border-slate-800">
                                    <tr>
                                        <th className="px-6 py-4 text-left w-[12%]">Product Name</th>
                                        <th className="px-6 py-4 text-left w-[10%]">Barcode</th>
                                        <th className="px-6 py-4 text-right w-[8%]">Gross (g)</th>
                                        <th className="px-6 py-4 text-right w-[8%]">Stone (g)</th>
                                        <th className="px-6 py-4 text-right w-[8%] font-black shadow-inner">Net (g)</th>
                                        <th className="px-6 py-4 text-right w-[6%]">Tch (%)</th>
                                        <th className="px-6 py-4 text-right w-[8%] font-black text-amber-400">Pure (g)</th>
                                        <th className="px-6 py-4 text-right w-[10%]">Fix Rate</th>
                                        <th className="px-6 py-4 text-right w-[6%]">GST %</th>
                                        <th className="px-6 py-4 text-right w-[10%]">GST Amt</th>
                                        <th className="px-6 py-4 text-right w-[12%] bg-slate-800 font-black">Total Amount</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 italic font-medium">
                                    {selectedIssue.items?.map((item, idx) => (
                                        <tr key={idx} className="hover:bg-blue-50/30 transition-all group border-b border-slate-50">
                                            <td className="px-6 py-4 font-black text-slate-800 text-sm group-hover:text-primary transition-colors">
                                                {item.product?.name}
                                            </td>
                                            <td className="px-6 py-4 text-slate-400 font-bold uppercase truncate max-w-[120px]">
                                                {item.barcodeNo || '—'}
                                            </td>
                                            <td className="px-6 py-4 text-right font-black text-slate-600 bg-slate-50/10">
                                                {parseFloat(item.grossWeight).toFixed(3)}
                                            </td>
                                            <td className="px-6 py-4 text-right text-slate-300">
                                                {parseFloat(item.stoneWeight).toFixed(3)}
                                            </td>
                                            <td className="px-6 py-4 text-right font-black text-slate-900 bg-slate-100/30">
                                                {parseFloat(item.netWeight).toFixed(3)}
                                            </td>
                                            <td className="px-6 py-4 text-right font-black text-indigo-500 bg-blue-50/5 text-xs">
                                                {parseFloat(item.touch)}%
                                            </td>
                                            <td className="px-6 py-4 text-right font-black text-amber-700 text-sm bg-amber-50/10">
                                                {parseFloat(item.pureWeight).toFixed(3)}
                                            </td>
                                            <td className="px-6 py-4 text-right font-black text-slate-600 tracking-tight">
                                                {parseFloat(item.metalRate).toLocaleString()}
                                            </td>
                                            <td className="px-6 py-4 text-right font-black text-slate-400 text-xs">
                                                {parseFloat(item.gstPercent)}%
                                            </td>
                                            <td className="px-6 py-4 text-right font-black text-slate-500">
                                                {parseFloat(item.gstAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                            </td>
                                            <td className="px-6 py-4 text-right font-black text-slate-900 bg-slate-50/50 text-sm ring-1 ring-slate-100 group-hover:bg-white transition-all shadow-inner">
                                                ₹{parseFloat(item.totalAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                        {/* Highlighted Summary Section */}
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pb-2">
                            <div className="bg-slate-800 text-white rounded-2xl p-6 shadow-xl flex flex-col items-center justify-center border border-slate-700 group hover:bg-slate-950 transition-all cursor-default">
                                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mb-1">Total Gross Weight</span>
                                <span className="text-2xl font-black">{selectedIssue.items?.reduce((sum, i) => sum + parseFloat(i.grossWeight), 0).toFixed(3)}<span className="text-xs ml-1 text-slate-500 uppercase">g</span></span>
                            </div>
                            <div className="bg-slate-100 text-slate-800 rounded-2xl p-6 shadow-sm flex flex-col items-center justify-center border border-slate-200 group hover:bg-white transition-all cursor-default">
                                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 mb-1">Total Net Weight</span>
                                <span className="text-2xl font-black">{selectedIssue.items?.reduce((sum, i) => sum + parseFloat(i.netWeight), 0).toFixed(3)}<span className="text-xs ml-1 text-slate-400 uppercase">g</span></span>
                            </div>
                            <div className="bg-amber-100 text-amber-900 rounded-2xl p-6 shadow-sm flex flex-col items-center justify-center border border-amber-200 group hover:bg-amber-50 transition-all cursor-default">
                                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-amber-600/60 mb-1">Total Pure Weight</span>
                                <span className="text-2xl font-black">{selectedIssue.items?.reduce((sum, i) => sum + parseFloat(i.pureWeight), 0).toFixed(3)}<span className="text-xs ml-1 text-amber-400 uppercase">g</span></span>
                            </div>
                            <div className="bg-primary text-white rounded-2xl p-6 shadow-xl flex flex-col items-center justify-center border border-primary-dark group hover:ring-4 hover:ring-primary/20 transition-all cursor-default">
                                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-primary-light/50 mb-1">Grand Total Amount</span>
                                <span className="text-2xl font-black truncate w-full text-center">₹{selectedIssue.totalAmount?.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                            </div>
                        </div>

                        {/* Footer - Remarks Section */}
                        <div className="pt-4 border-t border-slate-100">
                            <div className="flex flex-col gap-2">
                                <label className="inline-flex items-center gap-2 text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">
                                    <div className="w-1.5 h-1.5 rounded-full bg-slate-300"></div> Remarks & Internal Notes
                                </label>
                                <div className="p-5 bg-slate-50 rounded-2xl border border-slate-100 text-slate-700 text-xs italic font-semibold leading-relaxed shadow-inner">
                                    {selectedIssue.remarks || 'No detailed remarks provided for this transaction.'}
                                </div>
                            </div>
                            <div className="mt-4 text-[9px] font-black text-slate-300 uppercase tracking-widest text-center">
                                Processed at: {new Date(selectedIssue.createdAt).toLocaleString()} • ID: WRK-{selectedIssue.id}
                            </div>
                        </div>
                    </div>
                )}
            </Modal>

            {showPrint && printData && (
                <JobWorkIssuePrint 
                    issue={printData} 
                    onClose={() => {
                        setShowPrint(false);
                        setPrintData(null);
                    }} 
                />
            )}
        </div>
    );
}
