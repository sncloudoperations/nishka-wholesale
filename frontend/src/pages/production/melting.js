import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { FiPlus, FiSave, FiDroplet, FiUser, FiActivity, FiEdit2, FiTrash2, FiFileText, FiBox } from 'react-icons/fi';
import SearchableSelect from '@/components/SearchableSelect';
import { showDeleteConfirm } from '@/utils/sweetAlert';
import { toast } from 'react-toastify';

export default function Melting() {
    const [vouchers, setVouchers] = useState([]);
    const [workers, setWorkers] = useState([]);
    const [jobCards, setJobCards] = useState([]);
    const [showModal, setShowModal] = useState(false);
    const [loading, setLoading] = useState(true);
    const [editingId, setEditingId] = useState(null);

    const [formData, setFormData] = useState({
        voucherNumber: `MLT-${Date.now().toString().slice(-6)}`,
        date: new Date().toISOString().split('T')[0],
        workerId: '',
        jobCardId: '',
        items: [{ productId: '', weight: '', baseTouch: '', pureWeight: 0 }],
        inputWeight: '',
        outputWeight: '',
        wastage: '',
        mixMetalWeight: '',
        remarks: '',
        branchId: '',
    });

    const [bulkStock, setBulkStock] = useState({ metals: [], stones: [] });

    const [user, setUser] = useState(null);
    const [branches, setBranches] = useState([]);


    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            const userData = JSON.parse(storedUser);
            setUser(userData);
            if (userData.role === 'admin') {
                fetchBranches();
            }
        }
        // Always fetch data on mount for all roles
        fetchData();
    }, []);

    const fetchBranches = async () => {
        try {
            const res = await api.get('/branches');
            setBranches(res.data);
        } catch (error) {
            console.error('Error fetching branches:', error);
        }
    };


    const fetchData = async (targetBranchId = null) => {
        setLoading(true);
        try {
            const [workerRes, jcRes, voucherRes, stockRes] = await Promise.all([
                api.get('/users?role=worker'),
                api.get('/production/job-cards'),
                api.get('/production/vouchers/melting'),
                api.get(`/production/bulk-stock${targetBranchId ? `?branchId=${targetBranchId}` : ''}`)
            ]);
            setWorkers(workerRes.data || []);
            setJobCards(jcRes.data || []);
            setVouchers(voucherRes.data || []);
            setBulkStock(stockRes.data || { metals: [], stones: [] });
        } catch (e) {
            console.error('Melting Voucher fetch error:', e);
            toast.error('Failed to load melting voucher data. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        // When admin changes branch, re-fetch stock for that branch
        if (formData.branchId) {
            fetchData(formData.branchId);
        }
    }, [formData.branchId]);

    useEffect(() => {
        // Set default date from branch when opening modal for new entry
        if (showModal && !editingId) {
            const bId = formData.branchId || user?.branchId;
            if (bId) {
                const branch = branches.find(b => b.id === parseInt(bId));
                if (branch?.billDate) {
                    setFormData(prev => ({ ...prev, date: new Date(branch.billDate).toISOString().split('T')[0] }));
                }
            }
        }
    }, [showModal, editingId]);

    const addItem = () => {
        setFormData({
            ...formData,
            items: [...formData.items, { productId: '', weight: '', baseTouch: '', pureWeight: 0 }]
        });
    };

    const removeItem = (idx) => {
        setFormData(prev => {
            const newItems = prev.items.filter((_, i) => i !== idx);
            const totalWeight = newItems.reduce((sum, item) => sum + parseFloat(item.weight || 0), 0);

            const input = totalWeight + parseFloat(prev.mixMetalWeight || 0);
            const output = parseFloat(prev.outputWeight || 0);
            const wastage = (input - output).toFixed(3);

            return {
                ...prev,
                items: newItems,
                inputWeight: totalWeight,
                wastage
            };
        });
    };

    const updateItem = (idx, updates) => {
        setFormData(prev => {
            const newItems = [...prev.items];
            newItems[idx] = { ...newItems[idx], ...updates };

            // Pure weight calculation if weight or baseTouch changed
            if (updates.weight !== undefined || updates.baseTouch !== undefined) {
                const w = parseFloat(newItems[idx].weight || 0);
                const p = parseFloat(newItems[idx].baseTouch || 0);
                newItems[idx].pureWeight = (w * p / 100).toFixed(3);
            }

            const totalInputItemsWeight = newItems.reduce((sum, item) => sum + parseFloat(item.weight || 0), 0);

            const input = totalInputItemsWeight + parseFloat(prev.mixMetalWeight || 0);
            const output = parseFloat(prev.outputWeight || 0);
            const wastage = (input - output).toFixed(3);

            return {
                ...prev,
                items: newItems,
                inputWeight: totalInputItemsWeight,
                wastage
            };
        });
    };

    const updateCalculations = (updated) => {
        const input = parseFloat(updated.inputWeight || 0) + parseFloat(updated.mixMetalWeight || 0);
        const output = parseFloat(updated.outputWeight || 0);
        updated.wastage = (input - output).toFixed(3);
        setFormData(updated);
    };

    const handleWeightChange = (field, value) => {
        setFormData(prev => {
            const updated = { ...prev, [field]: value };

            const totalInputItemsWeight = updated.items.reduce((sum, item) => sum + parseFloat(item.weight || 0), 0);
            const input = totalInputItemsWeight + parseFloat(updated.mixMetalWeight || 0);
            const output = parseFloat(updated.outputWeight || 0);
            const wastage = (input - output).toFixed(3);

            return {
                ...updated,
                inputWeight: totalInputItemsWeight,
                wastage
            };
        });
    };

    const handleEdit = (v) => {
        setEditingId(v.id);
        setFormData({
            voucherNumber: v.voucherNumber,
            date: new Date(v.date).toISOString().split('T')[0],
            workerId: v.workerId,
            jobCardId: v.jobCardId || '',
            items: (v.items && v.items.length > 0) ? v.items.map(i => ({
                productId: i.productId,
                weight: i.weight,
                baseTouch: i.baseTouch,
                pureWeight: i.pureWeight
            })) : [{ productId: '', weight: '', baseTouch: '', pureWeight: 0 }],
            inputWeight: v.inputWeight,
            outputWeight: v.outputWeight,
            wastage: v.wastage,
            mixMetalWeight: v.mixMetalWeight || 0,
            remarks: v.remarks || '',
            branchId: v.branchId
        });
        setShowModal(true);
    };

    const handleDelete = async (id) => {
        const result = await showDeleteConfirm('Delete Voucher', 'Are you sure you want to delete this melting voucher?');
        if (result.isConfirmed) {
            try {
                await api.delete(`/production/vouchers/melting/${id}`);
                toast.success('Melting voucher deleted successfully');
                fetchData();
            } catch (error) {
                console.error(error);
                toast.error('Failed to delete melting voucher');
            }
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            if (editingId) {
                await api.put(`/production/vouchers/melting/${editingId}`, formData);
                toast.success('Melting voucher updated successfully');
            } else {
                await api.post('/production/vouchers/melting', formData);
                toast.success('Melting voucher saved successfully');
            }
            setShowModal(false);
            setEditingId(null);
            setFormData({
                voucherNumber: `MLT-${Date.now().toString().slice(-6)}`,
                date: new Date().toISOString().split('T')[0],
                workerId: '',
                jobCardId: '',
                items: [{ productId: '', weight: '', baseTouch: '', pureWeight: 0 }],
                inputWeight: '',
                outputWeight: '',
                wastage: '',
                mixMetalWeight: '',
                remarks: '',
                branchId: ''
            });
            fetchData();
        } catch (error) {
            console.error(error);
            const msg = error.response?.data?.error || error.response?.data?.message || 'Error saving melting voucher';
            toast.error(`Error: ${msg}`);
        }
    };

    // Rebuilt to fix phantom JSX error
    return (
        <div className="p-6 w-full mx-auto max-w-full min-h-screen" style={{ backgroundColor: 'var(--background)' }}>
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                <div>
                    <h1 className="text-2xl font-black tracking-tight" style={{ color: 'var(--text-primary)' }}>Melting Voucher</h1>
                    <p className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>Track gold melting process and wastage</p>
                </div>
                <div className="flex items-center gap-3">
                    <button
                        onClick={() => setShowModal(true)}
                        className="flex items-center gap-2 bg-primary text-white hover:opacity-90 px-6 py-2.5 rounded-xl transition-all font-bold shadow-sm"
                    >
                        <FiPlus /> New Melting Entry
                    </button>
                </div>
            </div>

            {loading ? (
                <div className="flex justify-center p-20">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
                </div>
            ) : vouchers.length === 0 ? (
                <div className="py-32 rounded-[3.5rem] border-4 border-dashed text-center flex flex-col items-center justify-center animate-in fade-in zoom-in duration-700" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}>
                    <div className="w-24 h-24 rounded-full bg-yellow-50 flex items-center justify-center mb-6 shadow-sm border border-yellow-100">
                        <FiDroplet className="text-4xl text-yellow-400" />
                    </div>
                    <h3 className="text-xl font-black italic tracking-tight" style={{ color: 'var(--text-primary)' }}>No Melting Logs Found</h3>
                    <p className="text-sm font-bold mt-2 opacity-60" style={{ color: 'var(--text-secondary)' }}>Melting logs will appear here after creation</p>
                    <button
                        onClick={() => setShowModal(true)}
                        className="mt-8 px-8 py-3 bg-primary text-white rounded-2xl font-bold shadow-lg shadow-primary/20 hover:scale-105 active:scale-95 transition-all"
                    >
                        Start First Melting Entry
                    </button>
                </div>
            ) : (
                <div className="rounded-[2rem] border shadow-xl overflow-hidden mb-8" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                    <div className="overflow-x-auto text-[13px]">
                        <table className="w-full text-left border-collapse">
                            <thead className="border-b" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                                <tr>
                                    <th className="px-6 py-4 text-[11px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>Voucher ID</th>
                                    <th className="px-6 py-4 text-[11px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>Date</th>
                                    <th className="px-6 py-4 text-[11px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>Branch</th>
                                    <th className="px-6 py-4 text-[11px] font-black uppercase tracking-widest text-right" style={{ color: 'var(--text-secondary)' }}>Total Weight</th>
                                    <th className="px-6 py-4 text-[11px] font-black uppercase tracking-widest text-right" style={{ color: 'var(--text-secondary)' }}>Final Weight</th>
                                    <th className="px-6 py-4 text-[11px] font-black uppercase tracking-widest text-center" style={{ color: 'var(--text-secondary)' }}>Status</th>
                                    <th className="px-6 py-4 text-[11px] font-black uppercase tracking-widest text-center" style={{ color: 'var(--text-secondary)' }}>Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {vouchers.map((v) => (
                                    <tr key={v.id} className="hover:bg-gray-50/50 transition-colors">
                                        <td className="px-6 py-4 font-mono font-bold text-primary">{v.voucherNumber}</td>
                                        <td className="px-6 py-4 text-sm">{new Date(v.date).toLocaleDateString()}</td>
                                        <td className="px-6 py-4">
                                            <div className="font-semibold text-gray-900">{v.worker?.name || 'Unknown'}</div>
                                            <div className="text-xs text-gray-500">{v.branch?.name}</div>
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <div className="text-sm font-medium text-gray-600">{v.inputWeight}g</div>
                                            <div className="text-[10px] text-gray-400">Mix: {v.mixMetalWeight}g</div>
                                        </td>
                                        <td className="px-6 py-4 text-right font-bold text-green-600">{v.outputWeight}g</td>
                                        <td className="px-6 py-4 text-right">
                                            <span className={`px-2 py-1 rounded-full text-xs font-bold ${v.wastage < 0 ? 'bg-blue-50 text-blue-600' : 'bg-red-50 text-red-600'}`}>
                                                {v.wastage}g
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-sm text-gray-500 max-w-[200px] truncate">{v.remarks || '-'}</td>
                                        <td className="px-6 py-4">
                                            <div className="flex justify-center gap-2">
                                                <button onClick={() => handleEdit(v)} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded transition-colors" title="Edit">
                                                    <FiEdit2 size={16} />
                                                </button>
                                                <button onClick={() => handleDelete(v.id)} className="p-1.5 text-red-600 hover:bg-red-50 rounded transition-colors" title="Cancel/Delete">
                                                    <FiTrash2 size={16} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                {/* Grid Summary Row */}
                                {vouchers.length > 0 && (
                                    <tr className="bg-slate-50 font-black border-t-2 border-slate-200">
                                        <td className="px-6 py-4 text-primary uppercase tracking-wider text-xs">Total Summary</td>
                                        <td className="px-6 py-4 text-gray-500 font-bold">{vouchers.length} Entries</td>
                                        <td className="px-6 py-4"></td>
                                        <td className="px-6 py-4 text-primary font-bold">{vouchers.reduce((sum, v) => sum + parseFloat(v.inputWeight || 0), 0).toFixed(3)}g</td>
                                        <td className="px-6 py-4 text-emerald-600 font-bold">{vouchers.reduce((sum, v) => sum + parseFloat(v.outputWeight || 0), 0).toFixed(3)}g</td>
                                        <td className="px-6 py-4 text-red-600 font-black text-base">{vouchers.reduce((sum, v) => sum + parseFloat(v.wastage || 0), 0).toFixed(3)}g</td>
                                        <td className="px-6 py-4" colSpan={2}></td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {showModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-4xl max-h-[90vh] overflow-hidden border flex flex-col animate-in fade-in zoom-in duration-200" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                        <form onSubmit={handleSubmit} className="flex flex-col h-full">
                            <div className="px-6 py-4 border-b flex justify-between items-center" style={{ borderColor: 'var(--border)' }}>
                                <div>
                                    <h2 className="text-xl font-black tracking-tight" style={{ color: 'var(--text-primary)' }}>
                                        {editingId ? 'Edit Melting Voucher' : 'New Melting Voucher'}
                                    </h2>
                                    <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                                        {formData.voucherNumber}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => { setShowModal(false); setEditingId(null); }}
                                    className="p-2 hover:bg-slate-100 rounded-full transition-colors"
                                >
                                    <FiPlus className="rotate-45" size={24} style={{ color: 'var(--text-secondary)' }} />
                                </button>
                            </div>

                            <div className="p-6 overflow-y-auto custom-scrollbar flex-1 whitespace-normal">
                                <div className="grid grid-cols-2 gap-4 mb-4">
                                    <div className="space-y-1">
                                        <label className="text-xs font-bold text-gray-500 uppercase">Voucher No</label>
                                        <input readOnly className="w-full px-3 py-2 bg-gray-50 border rounded-lg outline-none" value={formData.voucherNumber} />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-xs font-bold text-gray-500 uppercase font-bold">Voucher Date</label>
                                        <input type="date" required className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-1 focus:ring-primary h-[38px]" value={formData.date} onChange={e => setFormData({ ...formData, date: e.target.value })} />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-xs font-bold text-gray-500 uppercase">Worker</label>
                                        <select required className="w-full px-3 py-2 border rounded-lg outline-none font-bold h-[38px]" value={formData.workerId} onChange={e => setFormData({ ...formData, workerId: e.target.value })}>
                                            <option value="">Select Worker</option>
                                            {workers.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
                                        </select>
                                    </div>
                                    {user?.role === 'admin' && (
                                        <div className="space-y-1">
                                            <label className="text-xs font-bold text-gray-500 uppercase text-primary">Target Branch</label>
                                            <select required className="w-full px-3 py-2 border border-primary/30 rounded-lg outline-none h-[38px]" value={formData.branchId} onChange={e => setFormData({ ...formData, branchId: e.target.value })}>
                                                <option value="">Select Branch</option>
                                                {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                                            </select>
                                        </div>
                                    )}
                                </div>

                                {/* Items Grid for Stock Selection */}
                                <div className="space-y-4 border-t pt-4">
                                    <div className="flex justify-between items-center">
                                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Input Stock Items</label>
                                        <button type="button" onClick={addItem} className="text-primary hover:text-primary/70 flex items-center gap-1 text-xs font-bold underline">
                                            <FiPlus strokeWidth={3} /> Add Item
                                        </button>
                                    </div>
                                    <div className="border rounded-xl overflow-hidden shadow-sm">
                                        <table className="w-full text-left text-sm">
                                            <thead className="bg-slate-50 border-b border-slate-100 text-[10px] font-bold text-slate-500 uppercase">
                                                <tr>
                                                    <th className="px-3 py-2">Stock Item (Base Touch)</th>
                                                    <th className="px-3 py-2 text-right">Weight (g)</th>
                                                    <th className="px-3 py-2 text-right">Pure Wt</th>
                                                    <th className="px-3 py-2 text-center text-red-500"><FiTrash2 size={12} className="mx-auto" /></th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-50 font-bold">
                                                {formData.items.map((item, idx) => {
                                                    const productTotals = bulkStock.metals.reduce((acc, m) => {
                                                        acc[m.id] = (acc[m.id] || 0) + Number(m.availableWeight);
                                                        return acc;
                                                    }, {});

                                                    const metalOptions = bulkStock.metals.map(m => ({
                                                        label: `${m.name} (${m.baseTouch} - ${Number(m.availableWeight).toFixed(3)}g)`,
                                                        value: `${m.id}-${m.baseTouch}`,
                                                        productId: m.id,
                                                        baseTouch: m.baseTouch,
                                                        groupName: `${m.name} (Total: ${productTotals[m.id].toFixed(3)}g)`
                                                    }));

                                                    return (
                                                        <tr key={idx} className="hover:bg-slate-50/50">
                                                            <td className="px-2 py-2 min-w-[200px]">
                                                                <SearchableSelect
                                                                    options={metalOptions}
                                                                    value={item.productId ? `${item.productId}-${item.baseTouch}` : ''}
                                                                    onChange={(val, opt) => {
                                                                        if (opt) {
                                                                            updateItem(idx, { productId: opt.productId, baseTouch: opt.baseTouch });
                                                                        }
                                                                    }}
                                                                    placeholder="Select Stock..."
                                                                    variant="grid"
                                                                />
                                                            </td>
                                                            <td className="px-2 py-2">
                                                                <input
                                                                    required
                                                                    type="number"
                                                                    step="0.001"
                                                                    className="w-full text-right bg-transparent outline-none"
                                                                    value={item.weight}
                                                                    onChange={e => updateItem(idx, { weight: e.target.value })}
                                                                    placeholder="0.000"
                                                                />
                                                            </td>
                                                            <td className="px-2 py-2 text-right font-mono text-xs text-slate-400">
                                                                {item.pureWeight}
                                                            </td>
                                                            <td className="px-2 py-2 text-center">
                                                                <button type="button" onClick={() => removeItem(idx)} className="text-red-400 hover:text-red-600 transition-colors">
                                                                    <FiTrash2 size={14} />
                                                                </button>
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                            <tfoot className="bg-slate-50/50 border-t border-slate-100 font-bold">
                                                <tr>
                                                    <td className="px-3 py-2 text-xs uppercase text-slate-500">Totals</td>
                                                    <td className="px-3 py-2 text-right text-primary">{formData.inputWeight}g</td>
                                                    <td className="px-3 py-2 text-right text-slate-500">{formData.items.reduce((sum, i) => sum + parseFloat(i.pureWeight || 0), 0).toFixed(3)}</td>
                                                    <td></td>
                                                </tr>
                                            </tfoot>
                                        </table>
                                    </div>
                                </div>

                                {/* Touch-wise Summary */}
                                {formData.items.filter(item => item.weight).length > 0 && (
                                    <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl">
                                        <h4 className="text-xs font-bold text-slate-500 uppercase mb-3 flex items-center gap-2"><FiBox /> Touch-wise Input Summary</h4>
                                        <div className="flex gap-4 flex-wrap">
                                            {Object.entries(
                                                formData.items
                                                    .filter(item => item.weight)
                                                    .reduce((acc, item) => {
                                                        const baseTouch = item.baseTouch || 'Unknown Touch';
                                                        if (!acc[baseTouch]) acc[baseTouch] = { grossWeight: 0, pureWeight: 0 };
                                                        acc[baseTouch].grossWeight += parseFloat(item.weight || 0);
                                                        acc[baseTouch].pureWeight += parseFloat(item.pureWeight || 0);
                                                        return acc;
                                                    }, {})
                                            ).map(([baseTouch, totals]) => (
                                                <div key={baseTouch} className="bg-white px-4 py-3 rounded-lg shadow-sm border border-slate-200 flex gap-5 items-center">
                                                    <div className="flex flex-col">
                                                        <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Touch</span>
                                                        <span className="text-base font-black text-slate-800">{baseTouch}</span>
                                                    </div>
                                                    <div className="flex flex-col pl-4 border-l-2 border-slate-100">
                                                        <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Input Wt</span>
                                                        <span className="text-sm font-bold text-slate-700">{totals.grossWeight.toFixed(3)} g</span>
                                                    </div>
                                                    <div className="flex flex-col pl-4 border-l-2 border-slate-100 bg-emerald-50/50 p-1 -m-1 rounded">
                                                        <span className="text-[10px] text-emerald-600 font-bold uppercase tracking-wider">Input Pure Wt</span>
                                                        <span className="text-sm font-black text-emerald-700">{totals.pureWeight.toFixed(3)} g</span>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-1">
                                        <label className="text-xs font-bold text-gray-500 uppercase">Input Metal Weight (g)</label>
                                        <input required readOnly type="number" step="0.001" className="w-full px-3 py-2 bg-gray-50 border rounded-lg font-bold text-lg outline-none" value={formData.inputWeight} placeholder="0.000" />
                                    </div>

                                    <div className="space-y-1">
                                        <label className="text-xs font-bold text-gray-500 uppercase text-blue-600">Alloy / Mix Metal (g)</label>
                                        <input type="number" step="0.001" className="w-full px-3 py-2 border border-blue-200 bg-blue-50 rounded-lg outline-none" value={formData.mixMetalWeight} onChange={e => handleWeightChange('mixMetalWeight', e.target.value)} placeholder="0.000" />
                                    </div>
                                </div>

                                <div className="space-y-1">
                                    <label className="text-xs font-bold text-gray-500 uppercase text-green-600 font-black">Output Net Weight (g)</label>
                                    <input required type="number" step="0.001" className="w-full px-5 py-3 border-2 border-green-400 bg-green-50/50 rounded-xl font-black text-green-700 text-2xl outline-none focus:ring-4 focus:ring-green-100 shadow-inner" value={formData.outputWeight} onChange={e => handleWeightChange('outputWeight', e.target.value)} placeholder="0.000" />
                                </div>

                                <div className="bg-red-50 p-4 rounded-xl flex justify-between items-center border border-red-100 shadow-sm">
                                    <span className="text-sm font-bold text-red-700 uppercase">Calculated Wastage</span>
                                    <span className={`text-xl font-black ${parseFloat(formData.wastage) < 0 ? 'text-blue-600' : 'text-red-600'}`}>
                                        {formData.wastage}g
                                    </span>
                                </div>

                                <button type="submit" className="w-full py-4 bg-primary hover:bg-primary-dark text-white font-black rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 transform hover:scale-[1.02] active:scale-[0.98]">
                                    <FiSave /> {editingId ? 'Update Melting Entry' : 'Complete Melting Process'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

