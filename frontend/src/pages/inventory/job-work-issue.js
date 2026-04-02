import { useState, useEffect } from 'react';
import Head from 'next/head';
import { useTheme } from '@/context/ThemeContext';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { FiPlus, FiTrash2, FiSave, FiInfo, FiTag } from 'react-icons/fi';
import SearchableSelect from '@/components/SearchableSelect';
import Modal from '@/components/Modal';

export default function JobWorkIssue() {
    const { theme } = useTheme();
    const [loading, setLoading] = useState(false);
    const [suppliers, setSuppliers] = useState([]);
    const [processTypes, setProcessTypes] = useState([]);
    const [products, setProducts] = useState([]);

    const [form, setForm] = useState({
        supplierId: '',
        processTypeId: '',
        issueDate: new Date().toISOString().split('T')[0],
        rateFixing: false,
        remarks: '',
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
                amount: 0 
            }
        ]
    });

    useEffect(() => {
        fetchSuppliers();
        fetchProcessTypes();
        fetchProducts();
    }, []);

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
                amount: 0 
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

        const net = Math.max(0, gross - stone);
        const pure = (net * touch) / 100;
        const amount = pure * rate;

        return {
            ...item,
            netWeight: net.toFixed(3),
            pureWeight: pure.toFixed(3),
            amount: amount.toFixed(2)
        };
    };

    const handleItemChange = (index, field, value) => {
        const newItems = [...form.items];
        newItems[index][field] = value;
        
        // Recalculate if weight/touch/rate changes
        if (['grossWeight', 'stoneWeight', 'touch', 'metalRate'].includes(field)) {
            newItems[index] = calculateItem(newItems[index]);
        }

        setForm({ ...form, items: newItems });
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
                items: [{ productId: '', barcodeNo: '', grossWeight: '', stoneWeight: 0, netWeight: 0, touch: 100, pureWeight: 0, metalRate: 0, amount: 0 }]
            });
        } catch (err) {
            toast.error(err.response?.data?.error || "Failed to create issue");
        } finally {
            setLoading(false);
        }
    };

    const totalGross = form.items.reduce((sum, item) => sum + parseFloat(item.grossWeight || 0), 0);
    const totalPure = form.items.reduce((sum, item) => sum + parseFloat(item.pureWeight || 0), 0);
    const totalAmount = form.items.reduce((sum, item) => sum + parseFloat(item.amount || 0), 0);

    return (
        <div className="p-6 bg-slate-50 min-h-screen">
            <Head>
                <title>Job Work Issue | ERP</title>
            </Head>

            <div className="max-w-7xl mx-auto">
                <div className="flex justify-between items-center mb-6">
                    <div>
                        <h1 className="text-2xl font-black text-slate-800 uppercase tracking-tight">Job Work Issue</h1>
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">Inventory & Production Management</p>
                    </div>
                    <div className="flex gap-3">
                        <button 
                            onClick={handleSubmit}
                            disabled={loading}
                            className="bg-primary text-white px-6 py-2 rounded-lg font-black uppercase text-sm flex items-center gap-2 shadow-lg shadow-primary/20 hover:brightness-110 active:scale-95 transition-all disabled:opacity-50"
                        >
                            <FiSave className="text-lg" /> {loading ? 'Saving...' : 'Save Issue'}
                        </button>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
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
                                            <th className="px-2 py-3 text-right">Amount</th>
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
                                                    <div className="w-24 text-right font-black text-slate-900 text-xs">
                                                        ₹{item.amount}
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
            </div>
        </div>
    );
}
