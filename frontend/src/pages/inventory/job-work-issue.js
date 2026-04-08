import { useState, useEffect } from 'react';
import Head from 'next/head';
import { useTheme } from '@/context/ThemeContext';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { FiPlus, FiTrash2, FiSave, FiInfo, FiTag, FiList, FiClock, FiEye, FiPrinter, FiSearch, FiChevronRight, FiCalendar, FiActivity } from 'react-icons/fi';
import SearchableSelect from '@/components/SearchableSelect';
import Modal from '@/components/Modal';
import { showConfirm } from '@/utils/sweetAlert';
import JobWorkIssuePrint from '@/components/JobWorkIssuePrint';
import JobWorkIssueChallan from '@/components/JobWorkIssueChallan';

export default function JobWorkIssue() {
    const { theme } = useTheme();
    const [loading, setLoading] = useState(false);
    const [suppliers, setSuppliers] = useState([]);
    const [processTypes, setProcessTypes] = useState([]);
    const [products, setProducts] = useState([]);
    const [branches, setBranches] = useState([]);
    const [user, setUser] = useState(null);

    const [activeTab, setActiveTab] = useState('entry'); // 'entry' | 'history'
    const [history, setHistory] = useState([]);
    const [historyLoading, setHistoryLoading] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedIssue, setSelectedIssue] = useState(null);
    const [showDetailModal, setShowDetailModal] = useState(false);
    const [showPrint, setShowPrint] = useState(false);
    const [printData, setPrintData] = useState(null);
    const [showChallan, setShowChallan] = useState(false);
    const [challanData, setChallanData] = useState(null);

    const [form, setForm] = useState({
        branchId: '',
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
        // Fetch User and branches
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            const userData = JSON.parse(storedUser);
            setUser(userData);
            setForm(prev => ({ ...prev, branchId: userData.branchId }));
            if (userData.role === 'admin') {
                fetchBranches();
            }
        }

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

    const fetchBranches = async () => {
        try {
            const res = await api.get('/branches');
            setBranches(res.data.map(b => ({ value: b.id, label: b.name })));
        } catch (err) {
            toast.error("Failed to load branches");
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

    const handleChallanPrint = (issue) => {
        setChallanData(issue);
        setShowChallan(true);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.supplierId) return toast.error("Please select a supplier");
        if (user?.role === 'admin' && !form.branchId) return toast.error("Please select a branch");
        if (form.items.some(item => !item.productId || !item.grossWeight)) {
            return toast.error("Please fill all item details");
        }

        setLoading(true);
        try {
            await api.post('/job-work/issue', form);
            toast.success("Job Work Issue created successfully!");
            // Reset form
            setForm({
                branchId: user?.branchId || '',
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
                                    {user?.role === 'admin' ? (
                                        <div>
                                            <label className="block text-xs font-black text-slate-500 mb-2 uppercase tracking-widest">Branch</label>
                                            <SearchableSelect 
                                                options={branches}
                                                value={form.branchId}
                                                onChange={(val) => setForm({ ...form, branchId: val })}
                                                placeholder="Select Branch..."
                                            />
                                        </div>
                                    ) : (
                                        <div>
                                            <label className="block text-xs font-black text-slate-500 mb-2 uppercase tracking-widest">Branch</label>
                                            <input 
                                                type="text"
                                                readOnly
                                                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-4 py-2 text-sm font-bold text-slate-500 outline-none"
                                                value={user?.branchName || 'Default Branch'}
                                            />
                                        </div>
                                    )}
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
                                        <th className="px-6 py-4 text-left">Branch</th>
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
                                                    <td className="px-6 py-4">
                                                        <span className="text-[11px] font-bold text-slate-500 uppercase">{issue.branch?.name || 'N/A'}</span>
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
                                                        <button 
                                                            onClick={() => handleChallanPrint(issue)}
                                                            className="p-2 bg-white border border-slate-200 text-slate-400 hover:text-emerald-500 hover:border-emerald-500/30 rounded-lg shadow-sm transition-all"
                                                            title="Print Delivery Challan"
                                                        >
                                                            <FiActivity />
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
                maxWidth="max-w-[95vw]"
                headerActions={selectedIssue && (
                    <div className="flex gap-2">
                        <button 
                            onClick={() => handlePrint(selectedIssue)}
                            className="bg-primary text-white px-4 py-2 rounded-xl font-black uppercase text-[10px] tracking-widest flex items-center gap-2 hover:bg-primary-dark transition-all shadow-lg shadow-primary/20"
                        >
                            <FiPrinter /> Print Voucher
                        </button>
                        <button 
                            onClick={() => handleChallanPrint(selectedIssue)}
                            className="bg-emerald-600 text-white px-4 py-2 rounded-xl font-black uppercase text-[10px] tracking-widest flex items-center gap-2 hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-500/20"
                        >
                            <FiActivity /> Print Challan
                        </button>
                    </div>
                )}
            >
                {selectedIssue ? (
                    <div className="flex flex-col h-[75vh] -m-6">
                        {/* Transaction Metadata Header Row */}
                        <div className="px-8 py-5 border-b bg-slate-50/50 shrink-0">
                            <div className="flex flex-wrap items-center gap-3">
                                <div className="flex items-center gap-2 pr-4 border-r border-slate-200 mr-2">
                                    <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                                        <FiList size={20} />
                                    </div>
                                    <div>
                                        <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Worker / Supplier</h4>
                                        <p className="text-sm font-black text-slate-800 uppercase leading-none truncate max-w-[250px]">{selectedIssue.supplier?.name}</p>
                                    </div>
                                </div>
                                
                                <div className="flex flex-wrap gap-2">
                                    <span className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-[10px] font-black text-slate-600 uppercase tracking-wider flex items-center gap-2 shadow-sm">
                                        <FiCalendar className="text-slate-400" /> {new Date(selectedIssue.issueDate).toLocaleDateString('en-GB')}
                                    </span>
                                    <span className="px-3 py-1.5 bg-primary text-white rounded-lg text-[10px] font-black uppercase tracking-wider flex items-center gap-2 shadow-md shadow-primary/10">
                                        Voucher: {selectedIssue.issueNumber}
                                    </span>
                                    <span className="px-3 py-1.5 bg-indigo-50 border border-indigo-100 rounded-lg text-[10px] font-black text-indigo-600 uppercase tracking-wider flex items-center gap-2">
                                        Process: {selectedIssue.processType?.name || 'N/A'}
                                    </span>
                                    <span className="px-3 py-1.5 bg-amber-50 border border-amber-100 rounded-lg text-[10px] font-black text-amber-600 uppercase tracking-wider flex items-center gap-2">
                                        Branch: {selectedIssue.branch?.name || 'N/A'}
                                    </span>
                                    <span className="px-3 py-1.5 bg-slate-800 text-white rounded-lg text-[10px] font-black uppercase tracking-wider flex items-center gap-2">
                                        Mode: {selectedIssue.transactionMode || 'N/A'}
                                    </span>
                                    {selectedIssue.deliveredBy && (
                                        <span className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-[10px] font-black text-slate-500 uppercase tracking-wider flex items-center gap-2 shadow-sm">
                                            Delivered By: {selectedIssue.deliveredBy}
                                        </span>
                                    )}
                                    <div className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider flex items-center gap-2 ring-1 ${selectedIssue.rateFixing ? 'bg-emerald-50 text-emerald-700 ring-emerald-100' : 'bg-slate-50 text-slate-500 ring-slate-100'}`}>
                                        Rate Status: {selectedIssue.rateFixing ? 'FIXED' : 'PENDING'}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Main Content Area - Scrollable Table */}
                        <div className="flex-1 overflow-auto bg-white thin-scrollbar">
                            <table className="w-full text-sm border-collapse min-w-[1400px]">
                                <thead className="bg-slate-50 text-slate-500 font-black uppercase tracking-widest sticky top-0 z-10 border-b border-slate-200 shadow-sm">
                                    <tr>
                                        <th className="px-6 py-4 text-left font-bold text-[10px] border-r border-slate-100">#</th>
                                        <th className="px-6 py-4 text-left font-bold text-[10px] border-r border-slate-100">Product Particulars</th>
                                        <th className="px-6 py-4 text-left font-bold text-[10px] border-r border-slate-100">Barcode</th>
                                        <th className="px-6 py-4 text-right font-bold text-[10px] border-r border-slate-100">Gross Wt</th>
                                        <th className="px-6 py-4 text-right font-bold text-[10px] border-r border-slate-100">Stone Wt</th>
                                        <th className="px-6 py-4 text-right font-bold text-[10px] border-r border-slate-100 bg-slate-100/50">Net Weight</th>
                                        <th className="px-6 py-4 text-right font-bold text-[10px] border-r border-slate-100">Touch (%)</th>
                                        <th className="px-6 py-4 text-right font-bold text-[10px] border-r border-slate-100 font-black text-primary">Pure Weight</th>
                                        <th className="px-6 py-4 text-right font-bold text-[10px] border-r border-slate-100">Fix Rate</th>
                                        <th className="px-6 py-4 text-right font-bold text-[10px] border-r border-slate-100">GST %</th>
                                        <th className="px-6 py-4 text-right font-bold text-[10px] border-r border-slate-100">GST Amt</th>
                                        <th className="px-6 py-4 text-right font-bold text-[11px] bg-primary/5 text-primary">Grand Total</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 italic font-medium">
                                    {selectedIssue.items?.map((item, idx) => (
                                        <tr key={idx} className="hover:bg-slate-50/50 transition-all group border-b border-slate-100">
                                            <td className="px-6 py-4 text-slate-400 font-bold border-r border-slate-50/50 text-[11px]">
                                                {idx + 1}
                                            </td>
                                            <td className="px-6 py-4 font-black text-slate-800 text-[12px] border-r border-slate-50/50 group-hover:text-primary transition-colors">
                                                {item.product?.name}
                                            </td>
                                            <td className="px-6 py-4 text-slate-400 font-bold uppercase truncate max-w-[120px] border-r border-slate-50/50">
                                                {item.barcodeNo || '—'}
                                            </td>
                                            <td className="px-6 py-4 text-right font-bold text-slate-600 border-r border-slate-50/50">
                                                {parseFloat(item.grossWeight).toFixed(3)}g
                                            </td>
                                            <td className="px-6 py-4 text-right text-slate-400 border-r border-slate-50/50">
                                                {parseFloat(item.stoneWeight).toFixed(3)}g
                                            </td>
                                            <td className="px-6 py-4 text-right font-black text-slate-900 bg-slate-50/30 border-r border-slate-50/50">
                                                {parseFloat(item.netWeight).toFixed(3)}g
                                            </td>
                                            <td className="px-6 py-4 text-right font-bold text-indigo-500 border-r border-slate-50/50">
                                                {parseFloat(item.touch)}%
                                            </td>
                                            <td className="px-6 py-4 text-right font-black text-primary text-[12px] bg-primary/5 border-r border-slate-50/50">
                                                {parseFloat(item.pureWeight).toFixed(3)}g
                                            </td>
                                            <td className="px-6 py-4 text-right font-bold text-slate-600 tracking-tight border-r border-slate-50/50 font-mono">
                                                ₹{parseFloat(item.metalRate).toLocaleString()}
                                            </td>
                                            <td className="px-6 py-4 text-right font-bold text-slate-400 text-[10px] border-r border-slate-50/50">
                                                {parseFloat(item.gstPercent)}%
                                            </td>
                                            <td className="px-6 py-4 text-right font-bold text-slate-500 border-r border-slate-50/50">
                                                ₹{parseFloat(item.gstAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                            </td>
                                            <td className="px-6 py-4 text-right font-black text-slate-900 bg-slate-100/30 text-[12px] font-mono group-hover:bg-primary group-hover:text-white transition-all">
                                                ₹{parseFloat(item.totalAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>

                            {/* Additional Comments / Remarks Section */}
                            <div className="p-8 bg-slate-50/30 border-t border-slate-100">
                                <div className="max-w-3xl">
                                    <label className="flex items-center gap-2 text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">
                                        <FiActivity size={14} className="text-slate-300" /> Internal Process Remarks
                                    </label>
                                    <div className="p-6 bg-white rounded-2xl border border-slate-100 text-slate-700 text-xs italic font-semibold leading-relaxed shadow-sm">
                                        {selectedIssue.remarks || 'No detailed remarks or notes provided for this job work issue transaction.'}
                                    </div>
                                    <div className="mt-4 flex items-center gap-6 text-[9px] font-black text-slate-300 uppercase tracking-[2px]">
                                        <span>Log ID: {selectedIssue.id}</span>
                                        <span>System Timestamp: {new Date(selectedIssue.createdAt).toLocaleString()}</span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Bottom Highlighted Summary Bar (Standardized ERP Look) */}
                        <div className="shrink-0 bg-slate-900 text-white px-8 py-4 shadow-[0_-10px_40px_rgba(0,0,0,0.1)] z-20 flex flex-col md:flex-row items-center justify-between gap-6" style={{ backgroundColor: theme.primaryColor }}>
                            <div className="flex flex-wrap gap-3 items-center">
                                {/* Total Item Count */}
                                <div className="flex border border-white/20 rounded-lg overflow-hidden h-10 shadow-lg">
                                    <div className="bg-white/10 px-3 flex items-center border-r border-white/10 text-[9px] font-black text-white/70 uppercase tracking-widest">Items</div>
                                    <div className="bg-white/5 px-5 flex items-center text-[15px] font-black">{selectedIssue.items?.length || 0}</div>
                                </div>

                                {/* Weights Group */}
                                <div className="flex border border-white/20 rounded-lg overflow-hidden h-10 shadow-lg">
                                    <div className="bg-white/20 px-3 flex items-center border-r border-white/10 text-[9px] font-black text-white uppercase tracking-widest">Total Gross</div>
                                    <div className="bg-white/5 px-5 flex items-center text-[14px] font-bold font-mono">{(selectedIssue.items?.reduce((sum, i) => sum + parseFloat(i.grossWeight), 0) || 0).toFixed(3)}g</div>
                                </div>

                                <div className="flex border border-white/20 rounded-lg overflow-hidden h-10 shadow-lg ring-1 ring-white/10 scale-105 mx-1">
                                    <div className="bg-white/30 px-3 flex items-center border-r border-white/20 text-[9px] font-black text-white uppercase tracking-widest">Net Payable Wt</div>
                                    <div className="bg-white text-primary px-5 flex items-center text-[16px] font-black font-mono shadow-inner" style={{ color: theme.primaryColor }}>
                                        {(selectedIssue.items?.reduce((sum, i) => sum + parseFloat(i.netWeight), 0) || 0).toFixed(3)}g
                                    </div>
                                </div>

                                <div className="flex border border-white/20 rounded-lg overflow-hidden h-10 shadow-lg">
                                    <div className="bg-white/10 px-3 flex items-center border-r border-white/10 text-[9px] font-black text-white/70 uppercase tracking-widest">Pure Weight</div>
                                    <div className="bg-white/5 px-5 flex items-center text-[14px] font-bold font-mono text-amber-300">{(selectedIssue.items?.reduce((sum, i) => sum + parseFloat(i.pureWeight), 0) || 0).toFixed(3)}g</div>
                                </div>
                            </div>

                            <div className="flex flex-col items-end">
                                <span className="text-[10px] font-black text-white/50 uppercase tracking-[3px] leading-none mb-1">Maturity Total [INR]</span>
                                <div className="text-3xl font-black font-mono text-white tracking-tighter drop-shadow-lg">
                                    ₹ {parseFloat(selectedIssue.totalAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                </div>
                            </div>
                        </div>
                    </div>
                ) : null}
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

            {showChallan && challanData && (
                <JobWorkIssueChallan 
                    issue={challanData} 
                    onClose={() => {
                        setShowChallan(false);
                        setChallanData(null);
                    }} 
                />
            )}
        </div>
    );
}
