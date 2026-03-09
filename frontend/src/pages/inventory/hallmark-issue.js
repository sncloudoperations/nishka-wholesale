import { useState, useEffect } from 'react';
import api from '@/lib/api';
import {
    FiPlus, FiTrash2, FiSave, FiSearch,
    FiTruck, FiLayers, FiCheckCircle
} from 'react-icons/fi';
import { toast } from 'react-toastify';
import SearchableSelect from '@/components/SearchableSelect';
import { useTheme } from '@/context/ThemeContext';
import Head from 'next/head';

export default function HallmarkIssue() {
    const { theme } = useTheme();
    const [currentUser, setCurrentUser] = useState(null);
    const [branches, setBranches] = useState([]);
    const [suppliers, setSuppliers] = useState([]);

    // Form State
    const [branchId, setBranchId] = useState('');
    const [supplierId, setSupplierId] = useState('');
    const [expectedReturnDate, setExpectedReturnDate] = useState('');
    const [remarks, setRemarks] = useState('');

    // Items State
    const [items, setItems] = useState([{
        id: Date.now(),
        itemName: '',
        purity: '22K',
        grossWeight: '',
        netWeight: '',
        pieces: 1
    }]);

    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        const user = JSON.parse(localStorage.getItem('user') || '{}');
        setCurrentUser(user);
        setBranchId(user.branchId?.toString() || '');

        api.get('/branches').then(r => setBranches(r.data)).catch(console.error);
        api.get('/suppliers').then(r => setSuppliers(r.data)).catch(console.error);

        const tmr = new Date();
        tmr.setDate(tmr.getDate() + 1);
        setExpectedReturnDate(tmr.toISOString().split('T')[0]);
    }, []);

    const handleAddItem = () => {
        setItems(prev => [...prev, {
            id: Date.now(),
            itemName: '',
            purity: '22K',
            grossWeight: '',
            netWeight: '',
            pieces: 1
        }]);
    };

    const handleRemoveItem = (id) => {
        if (items.length === 1) return toast.warning('At least one item is required');
        setItems(prev => prev.filter(i => i.id !== id));
    };

    const updateItem = (id, field, value) => {
        setItems(prev => prev.map(i => i.id === id ? { ...i, [field]: value } : i));
    };

    const calculateTotals = () => {
        let totalGross = 0;
        let totalNet = 0;
        let totalPcs = 0;
        items.forEach(i => {
            totalGross += parseFloat(i.grossWeight || 0);
            totalNet += parseFloat(i.netWeight || 0);
            totalPcs += parseInt(i.pieces || 0);
        });
        return { totalGross: totalGross.toFixed(3), totalNet: totalNet.toFixed(3), totalPcs };
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!supplierId || !branchId) return toast.error('Please select Branch and Hallmark Center');

        const invalidItems = items.some(i => !i.itemName || !i.grossWeight || !i.purity);
        if (invalidItems) return toast.error('Item name, gross weight, and purity are required for all items');

        setSubmitting(true);
        try {
            const payload = {
                branchId,
                supplierId,
                expectedReturnDate,
                remarks,
                items: items.map(i => ({
                    itemName: i.itemName,
                    purity: i.purity,
                    grossWeight: i.grossWeight,
                    netWeight: i.netWeight || i.grossWeight, // Default to gross if net missing
                    pieces: i.pieces
                }))
            };

            const { data } = await api.post('/hallmark/issues', payload);
            toast.success(`Hallmark Issue ${data.issueNo} created successfully!`);

            setSupplierId('');
            setRemarks('');
            setItems([{ id: Date.now(), itemName: '', purity: '22K', grossWeight: '', netWeight: '', pieces: 1 }]);

        } catch (error) {
            toast.error(error.response?.data?.error || 'Failed to create hallmark issue');
        } finally {
            setSubmitting(false);
        }
    };

    const PURITIES = ['24K', '22K', '21K', '18K', '14K', 'Silver', 'Platinum'];

    return (
        <div className="min-h-screen bg-slate-50/50 pb-20">
            <Head>
                <title>Hallmark Issue | {theme.companyProfile?.companyName}</title>
            </Head>

            {/* Header */}
            <div className="bg-white border-b border-slate-200 px-6 py-4 sticky top-0 z-30">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-lg font-black text-slate-800 tracking-tight">Hallmark Issue Voucher</h1>
                        <p className="text-[10px] text-slate-400 font-medium uppercase tracking-widest">Send items to assaying center</p>
                    </div>
                    <div className="flex items-center gap-4 text-xs font-black uppercase text-slate-500 tracking-widest bg-slate-50 px-4 py-2 rounded-xl border border-slate-100">
                        <div>PCs: <span className="text-slate-800 text-sm">{calculateTotals().totalPcs}</span></div>
                        <div className="w-px h-4 bg-slate-300"></div>
                        <div>Gross: <span className="text-slate-800 text-sm">{calculateTotals().totalGross}g</span></div>
                        <div className="w-px h-4 bg-slate-300"></div>
                        <div>Net: <span className="text-slate-800 text-sm">{calculateTotals().totalNet}g</span></div>
                    </div>
                </div>
            </div>

            <div className="max-w-[1400px] mx-auto p-6 space-y-6">

                {/* General Info Section */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 overflow-hidden">
                    <h2 className="text-xs font-black text-slate-500 uppercase tracking-widest mb-4 flex items-center gap-2 border-b border-slate-100 pb-2">
                        <FiTruck /> Logistics Information
                    </h2>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
                        <div className="space-y-1.5 flex flex-col justify-start">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Branch *</label>
                            <SearchableSelect
                                options={branches.map(b => ({ value: b.id.toString(), label: b.name }))}
                                value={branchId}
                                onChange={setBranchId}
                                disabled={currentUser?.role !== 'admin'}
                                placeholder="Select branch..."
                            />
                        </div>

                        <div className="space-y-1.5 flex flex-col justify-start">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Hallmark Center (Supplier) *</label>
                            <SearchableSelect
                                options={suppliers.map(s => ({ value: s.id.toString(), label: `${s.name} (${s.phone || 'No Phone'})` }))}
                                value={supplierId}
                                onChange={setSupplierId}
                                placeholder="Select assaying center..."
                            />
                            <div className="text-[9px] text-slate-400 mt-1">Must be registered as a Supplier</div>
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Expected Return</label>
                            <input
                                type="date"
                                className="input h-10 w-full text-sm font-bold"
                                value={expectedReturnDate}
                                onChange={e => setExpectedReturnDate(e.target.value)}
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Remarks / Instructions</label>
                            <input
                                className="input h-10 w-full text-sm"
                                placeholder="e.g. Urgent priority..."
                                value={remarks}
                                onChange={e => setRemarks(e.target.value)}
                            />
                        </div>
                    </div>
                </div>

                {/* Items Section */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-0 overflow-hidden">
                    <div className="flex items-center justify-between p-6 border-b border-slate-100 bg-slate-50/50">
                        <h2 className="text-xs font-black text-slate-500 uppercase tracking-widest flex items-center gap-2">
                            <FiLayers /> Items for Hallmarking
                        </h2>
                        <button
                            onClick={handleAddItem}
                            className="flex items-center gap-2 px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-wider bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors shadow-sm"
                        >
                            <FiPlus /> Add Item
                        </button>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse whitespace-nowrap">
                            <thead>
                                <tr className="border-b border-slate-200 text-[10px] font-black text-slate-400 uppercase tracking-widest bg-slate-50/80">
                                    <th className="p-3 pl-6 w-12 text-center">#</th>
                                    <th className="p-3">Item Name / Category *</th>
                                    <th className="p-3 min-w-[120px]">Target Purity *</th>
                                    <th className="p-3 text-right">Gross Wt (g) *</th>
                                    <th className="p-3 text-right">Net Wt (g)</th>
                                    <th className="p-3 text-center">Pieces</th>
                                    <th className="p-3 w-12 text-center"></th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {items.map((item, index) => (
                                    <tr key={item.id} className="hover:bg-slate-50/50 transition-colors group">
                                        <td className="p-3 pl-6 text-center text-xs font-bold text-slate-400">{index + 1}</td>
                                        <td className="p-2">
                                            <input
                                                className="input h-9 w-full text-xs font-bold bg-transparent focus:bg-white"
                                                placeholder="e.g. Rings Batch A"
                                                value={item.itemName}
                                                onChange={e => updateItem(item.id, 'itemName', e.target.value)}
                                            />
                                        </td>
                                        <td className="p-2">
                                            <select
                                                className="input h-9 w-full text-xs bg-transparent focus:bg-white"
                                                value={item.purity}
                                                onChange={e => updateItem(item.id, 'purity', e.target.value)}
                                            >
                                                {PURITIES.map(p => <option key={p} value={p}>{p}</option>)}
                                            </select>
                                        </td>
                                        <td className="p-2">
                                            <input
                                                type="number" step="0.001"
                                                className="input h-9 w-full text-xs text-right font-mono bg-transparent focus:bg-white"
                                                placeholder="0.000"
                                                value={item.grossWeight}
                                                onChange={e => updateItem(item.id, 'grossWeight', e.target.value)}
                                            />
                                        </td>
                                        <td className="p-2">
                                            <input
                                                type="number" step="0.001"
                                                className="input h-9 w-full text-xs text-right font-mono bg-transparent focus:bg-white"
                                                placeholder="0.000 (optional)"
                                                value={item.netWeight}
                                                onChange={e => updateItem(item.id, 'netWeight', e.target.value)}
                                            />
                                        </td>
                                        <td className="p-2">
                                            <input
                                                type="number" min="1"
                                                className="input h-9 w-full text-xs text-center font-bold bg-transparent focus:bg-white"
                                                value={item.pieces}
                                                onChange={e => updateItem(item.id, 'pieces', e.target.value)}
                                            />
                                        </td>
                                        <td className="p-2 pr-6 text-center">
                                            <button
                                                onClick={() => handleRemoveItem(item.id)}
                                                className="text-slate-300 hover:text-red-500 transition-colors p-1 opacity-0 group-hover:opacity-100"
                                                title="Remove Item"
                                            >
                                                <FiTrash2 size={16} />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div className="flex justify-end pt-4">
                    <button
                        onClick={handleSubmit}
                        disabled={submitting}
                        className="flex items-center gap-2 px-8 py-3 rounded-xl text-xs font-black uppercase tracking-wider text-white transition-all shadow-md hover:opacity-90 active:scale-95 disabled:opacity-50"
                        style={{ backgroundColor: theme.primaryColor }}
                    >
                        {submitting ? 'Generating...' : 'Generate Issue Voucher'}
                        <FiCheckCircle size={16} />
                    </button>
                </div>
            </div>
        </div>
    );
}
