import { useState, useEffect, useRef } from 'react';
import api from '@/lib/api';
import {
    FiPlus, FiTrash2, FiSave, FiAlertCircle, FiSearch, FiCamera,
    FiUserPlus, FiLayers, FiCheckCircle
} from 'react-icons/fi';
import { toast } from 'react-toastify';
import SearchableSelect from '@/components/SearchableSelect';
import { useTheme } from '@/context/ThemeContext';
import Head from 'next/head';

export default function RepairInward() {
    const { theme } = useTheme();
    const [currentUser, setCurrentUser] = useState(null);
    const [branches, setBranches] = useState([]);

    // Form State
    const [branchId, setBranchId] = useState('');
    const [customerId, setCustomerId] = useState('');
    const [customers, setCustomers] = useState([]);
    const [expectedDeliveryDate, setExpectedDeliveryDate] = useState('');
    const [advancePaid, setAdvancePaid] = useState('');
    const [remarks, setRemarks] = useState('');

    // Items State
    const [items, setItems] = useState([{
        id: Date.now(),
        itemName: '',
        description: '',
        repairType: 'Polish',
        grossWeight: '',
        netWeight: '',
        purity: '22K',
        condition: '',
        issues: '',
        estimatedCost: ''
    }]);

    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        const user = JSON.parse(localStorage.getItem('user') || '{}');
        setCurrentUser(user);
        setBranchId(user.branchId?.toString() || '');

        // Fetch Dependencies
        api.get('/branches').then(r => setBranches(r.data)).catch(console.error);
        api.get('/customers').then(r => setCustomers(r.data)).catch(console.error);

        // Set default delivery date (7 days from now)
        const nextWeek = new Date();
        nextWeek.setDate(nextWeek.getDate() + 7);
        setExpectedDeliveryDate(nextWeek.toISOString().split('T')[0]);
    }, []);

    const handleAddItem = () => {
        setItems(prev => [...prev, {
            id: Date.now(),
            itemName: '',
            description: '',
            repairType: 'Polish',
            grossWeight: '',
            netWeight: '',
            purity: '22K',
            condition: '',
            issues: '',
            estimatedCost: ''
        }]);
    };

    const handleRemoveItem = (id) => {
        if (items.length === 1) return toast.warning('At least one item is required');
        setItems(prev => prev.filter(i => i.id !== id));
    };

    const updateItem = (id, field, value) => {
        setItems(prev => prev.map(i => i.id === id ? { ...i, [field]: value } : i));
    };

    const calculateTotalEstimate = () => {
        return items.reduce((sum, item) => sum + parseFloat(item.estimatedCost || 0), 0).toFixed(2);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!customerId) return toast.error('Please select a customer');
        if (!branchId) return toast.error('Please select a branch');

        const invalidItems = items.some(i => !i.itemName || !i.estimatedCost);
        if (invalidItems) return toast.error('Item name and estimated cost are required for all items');

        setSubmitting(true);
        try {
            const payload = {
                customerId,
                branchId,
                expectedDeliveryDate,
                advancePaid,
                remarks,
                items: items.map(i => ({
                    itemName: i.itemName,
                    description: i.description,
                    repairType: i.repairType,
                    grossWeight: i.grossWeight || 0,
                    netWeight: i.netWeight || 0,
                    purity: i.purity,
                    condition: i.condition,
                    issues: i.issues,
                    estimatedCost: i.estimatedCost || 0
                }))
            };

            const { data } = await api.post('/repairs', payload);
            toast.success(`Repair job ${data.repairNo} created successfully!`);

            // Reset form
            setCustomerId('');
            setAdvancePaid('');
            setRemarks('');
            setItems([{
                id: Date.now(),
                itemName: '',
                description: '',
                repairType: 'Polish',
                grossWeight: '',
                netWeight: '',
                purity: '22K',
                condition: '',
                issues: '',
                estimatedCost: ''
            }]);

        } catch (error) {
            toast.error(error.response?.data?.error || 'Failed to create repair job');
        } finally {
            setSubmitting(false);
        }
    };

    const REPAIR_TYPES = ['Polish', 'Sizing', 'Stone Setting', 'Lock Repair', 'Chain Soldering', 'Cleaning', 'Other'];
    const PURITIES = ['24K', '22K', '21K', '18K', '14K', 'Silver', 'Platinum'];

    return (
        <div className="min-h-screen bg-slate-50/50 pb-20">
            <Head>
                <title>Repair Inward | {theme.companyProfile?.companyName}</title>
            </Head>

            {/* Header */}
            <div className="bg-white border-b border-slate-200 px-6 py-4 sticky top-0 z-30">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-lg font-black text-slate-800 tracking-tight">Customer Repair Inward</h1>
                        <p className="text-[10px] text-slate-400 font-medium uppercase tracking-widest">Receive and log new repair jobs</p>
                    </div>
                    <div className="flex items-center gap-4">
                        <div className="text-sm text-slate-600">
                            Est. Total: <span className="text-xl font-black tracking-tight" style={{ color: theme.primaryColor }}>₹{calculateTotalEstimate()}</span>
                        </div>
                        <button
                            onClick={handleSubmit}
                            disabled={submitting}
                            className="flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider text-white transition-all hover:opacity-90 active:scale-95 disabled:opacity-50 shadow-md"
                            style={{ backgroundColor: theme.primaryColor }}
                        >
                            {submitting ? 'Saving...' : 'Create Repair Job'}
                            <FiCheckCircle size={16} />
                        </button>
                    </div>
                </div>
            </div>

            <div className="max-w-[1400px] mx-auto p-6 space-y-6">

                {/* General Info Section */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 overflow-hidden">
                    <h2 className="text-xs font-black text-slate-500 uppercase tracking-widest mb-4 flex items-center gap-2">
                        <FiUserPlus /> General Information
                    </h2>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        <div className="space-y-1.5 flex flex-col justify-start">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Customer *</label>
                            <SearchableSelect
                                options={customers.map(c => ({ value: c.id.toString(), label: `${c.name} (${c.phone || 'No Phone'})` }))}
                                value={customerId}
                                onChange={setCustomerId}
                                placeholder="Select or search customer..."
                            />
                        </div>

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

                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Expected Delivery Date</label>
                            <input
                                type="date"
                                className="input h-10 w-full text-sm font-bold"
                                value={expectedDeliveryDate}
                                onChange={e => setExpectedDeliveryDate(e.target.value)}
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Advance Paid</label>
                            <input
                                type="number"
                                step="0.01"
                                className="input h-10 w-full text-sm font-bold text-emerald-600"
                                placeholder="0.00"
                                value={advancePaid}
                                onChange={e => setAdvancePaid(e.target.value)}
                            />
                        </div>
                    </div>

                    <div className="mt-5 space-y-1.5">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">General Remarks</label>
                        <textarea
                            className="input w-full text-sm p-3 min-h-[80px]"
                            placeholder="Any special instructions or general notes..."
                            value={remarks}
                            onChange={e => setRemarks(e.target.value)}
                        />
                    </div>
                </div>

                {/* Items Section */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-0 overflow-hidden">
                    <div className="flex items-center justify-between p-6 border-b border-slate-100 bg-slate-50/50">
                        <h2 className="text-xs font-black text-slate-500 uppercase tracking-widest flex items-center gap-2">
                            <FiLayers /> Repair Items Grid
                        </h2>
                        <button
                            onClick={handleAddItem}
                            className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors shadow-sm"
                        >
                            <FiPlus /> Add Item Row
                        </button>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse whitespace-nowrap">
                            <thead>
                                <tr className="border-b border-slate-200 text-[10px] font-black text-slate-400 uppercase tracking-widest bg-slate-50/80">
                                    <th className="p-3 pl-6">Item Name *</th>
                                    <th className="p-3 min-w-[120px]">Repair Type</th>
                                    <th className="p-3 min-w-[90px]">Purity</th>
                                    <th className="p-3 text-right">Gross Wt</th>
                                    <th className="p-3 text-right">Net Wt</th>
                                    <th className="p-3 min-w-[160px]">Condition</th>
                                    <th className="p-3 min-w-[160px]">Issues</th>
                                    <th className="p-3 text-right pr-6 min-w-[120px]">Est. Cost ₹ *</th>
                                    <th className="p-3 w-12 text-center"></th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {items.map((item, index) => (
                                    <tr key={item.id} className="hover:bg-slate-50/50 transition-colors group">
                                        <td className="p-2 pl-6 align-top">
                                            <input
                                                className="input h-9 w-full text-xs font-bold bg-transparent focus:bg-white"
                                                placeholder="e.g. Gold Ring"
                                                value={item.itemName}
                                                onChange={e => updateItem(item.id, 'itemName', e.target.value)}
                                            />
                                        </td>
                                        <td className="p-2 align-top">
                                            <select
                                                className="input h-9 w-full text-xs bg-transparent focus:bg-white"
                                                value={item.repairType}
                                                onChange={e => updateItem(item.id, 'repairType', e.target.value)}
                                            >
                                                {REPAIR_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                                            </select>
                                        </td>
                                        <td className="p-2 align-top">
                                            <select
                                                className="input h-9 w-full text-xs bg-transparent focus:bg-white"
                                                value={item.purity}
                                                onChange={e => updateItem(item.id, 'purity', e.target.value)}
                                            >
                                                {PURITIES.map(p => <option key={p} value={p}>{p}</option>)}
                                            </select>
                                        </td>
                                        <td className="p-2 align-top">
                                            <input
                                                type="number" step="0.001"
                                                className="input h-9 w-full text-xs text-right font-mono bg-transparent focus:bg-white"
                                                placeholder="0.000"
                                                value={item.grossWeight}
                                                onChange={e => updateItem(item.id, 'grossWeight', e.target.value)}
                                            />
                                        </td>
                                        <td className="p-2 align-top">
                                            <input
                                                type="number" step="0.001"
                                                className="input h-9 w-full text-xs text-right font-mono bg-transparent focus:bg-white"
                                                placeholder="0.000"
                                                value={item.netWeight}
                                                onChange={e => updateItem(item.id, 'netWeight', e.target.value)}
                                            />
                                        </td>
                                        <td className="p-2 align-top">
                                            <input
                                                className="input h-9 w-full text-xs bg-transparent focus:bg-white"
                                                placeholder="Condition notes"
                                                value={item.condition}
                                                onChange={e => updateItem(item.id, 'condition', e.target.value)}
                                            />
                                        </td>
                                        <td className="p-2 align-top">
                                            <input
                                                className="input h-9 w-full text-xs bg-transparent focus:bg-white"
                                                placeholder="Issues reported"
                                                value={item.issues}
                                                onChange={e => updateItem(item.id, 'issues', e.target.value)}
                                            />
                                        </td>
                                        <td className="p-2 pr-6 align-top">
                                            <input
                                                type="number" step="0.01"
                                                className="input h-9 w-full text-xs text-right font-black text-slate-800 bg-transparent focus:bg-white"
                                                placeholder="0.00"
                                                value={item.estimatedCost}
                                                onChange={e => updateItem(item.id, 'estimatedCost', e.target.value)}
                                            />
                                        </td>
                                        <td className="p-2 pr-4 align-top text-center pt-3">
                                            <button
                                                onClick={() => handleRemoveItem(item.id)}
                                                className="text-slate-300 hover:text-red-500 transition-colors p-1"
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
            </div>
        </div>
    );
}
