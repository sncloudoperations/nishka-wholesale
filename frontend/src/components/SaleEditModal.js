'use client';
import { useState, useEffect, useCallback } from 'react';
import api from '@/lib/api';
import { FiX, FiSave, FiUser, FiPackage } from 'react-icons/fi';
import { toast } from 'react-toastify';

// ──────────────────────────────────────────────────────────────────────
// SaleEditModal — Full edit form for an approved invoice edit request
// Props:
//   sale        — the sale object (from GET /sales/:id)
//   requestId   — the approved SaleEditRequest id
//   onClose     — callback to close modal
//   onSaved     — callback after successful save (refresh parent)
// ──────────────────────────────────────────────────────────────────────
export default function SaleEditModal({ sale, requestId, onClose, onSaved }) {
    const [customers, setCustomers] = useState([]);
    const [branchUsers, setBranchUsers] = useState([]);
    const [selectedCustomerId, setSelectedCustomerId] = useState(sale?.customerId || '');
    const [selectedSalesmanId, setSelectedSalesmanId] = useState(sale?.salesmanId || '');
    const [lineItems, setLineItems] = useState([]);
    const [saving, setSaving] = useState(false);
    const [customerSearch, setCustomerSearch] = useState(sale?.customer?.name || '');

    // Initialise line items from the sale
    useEffect(() => {
        if (!sale?.items) return;
        setLineItems(sale.items.map(item => ({
            id: item.id,
            productName: item.product?.name || 'Item',
            purity: item.purity || item.product?.purity || '-',
            quantity: item.quantity,
            grossWeight: parseFloat(item.grossWeight || 0),
            netWeight: parseFloat(item.netWeight || 0),
            makingCharge: parseFloat(item.makingCharge || 0),
            makingChargeType: item.makingChargeType || 'per_gram',
            stoneCharges: parseFloat(item.stoneCharges || 0),
            metalRate: parseFloat(item.metalRate || 0),
            taxRate: parseFloat(item.taxRate || 3),
        })));
    }, [sale]);

    // Load customers and set branch users from sale object
    useEffect(() => {
        api.get('/customers').then(r => setCustomers(r.data || [])).catch(() => { });
        // Branch users are already embedded in the sale from getSaleById
        if (sale?.branch?.users) {
            setBranchUsers(sale.branch.users);
        }
    }, [sale]);

    const updateItem = (idx, field, value) => {
        setLineItems(prev => prev.map((item, i) => i === idx ? { ...item, [field]: value } : item));
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            await api.put(`/sales/${sale.id}`, {
                customerId: selectedCustomerId || null,
                salesmanId: selectedSalesmanId || null,
                requestId,
                items: lineItems.map(item => ({
                    id: item.id,
                    quantity: Number(item.quantity),
                    makingCharge: Number(item.makingCharge),
                    stoneCharges: Number(item.stoneCharges),
                    metalRate: Number(item.metalRate),
                }))
            });
            toast.success('Invoice updated successfully');
            onSaved?.();
            onClose();
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to save changes');
        } finally {
            setSaving(false);
        }
    };

    const filteredCustomers = customers.filter(c =>
        c.name?.toLowerCase().includes(customerSearch.toLowerCase()) ||
        c.phone?.includes(customerSearch)
    ).slice(0, 20);

    return (
        <div className="fixed inset-0 z-[1100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={onClose}>
            <div
                className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden"
                onClick={e => e.stopPropagation()}
            >
                {/* Header */}
                <div className="px-6 py-4 border-b bg-slate-50 flex items-center justify-between shrink-0">
                    <div>
                        <div className="flex items-center gap-2 text-[10px] font-black text-amber-600 uppercase tracking-widest mb-0.5">
                            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse inline-block" />
                            EDIT MODE — APPROVED
                        </div>
                        <h2 className="text-lg font-black text-slate-900">Editing Invoice #{sale?.invoiceNumber}</h2>
                    </div>
                    <div className="flex items-center gap-3">
                        <div className="text-right">
                            <p className="text-[10px] font-bold text-slate-400 uppercase">Invoice Date</p>
                            <p className="text-sm font-black text-slate-600">
                                {sale?.saleDate ? new Date(sale.saleDate).toLocaleDateString('en-IN') : '-'}
                            </p>
                        </div>
                        <button onClick={onClose} className="p-2 rounded-lg bg-white border border-slate-200 text-slate-400 hover:text-rose-500 transition-all">
                            <FiX size={20} />
                        </button>
                    </div>
                </div>

                {/* Scrollable body */}
                <div className="flex-1 overflow-auto p-6 space-y-6">

                    {/* Header Editable Fields */}
                    <div className="grid grid-cols-2 gap-6">
                        {/* Customer */}
                        <div>
                            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">
                                <FiUser className="inline mr-1" /> Customer
                            </label>
                            <div className="relative">
                                <input
                                    value={customerSearch}
                                    onChange={e => {
                                        setCustomerSearch(e.target.value);
                                        setSelectedCustomerId('');
                                    }}
                                    placeholder="Search customer by name or phone..."
                                    className="w-full h-11 px-4 border border-slate-200 rounded-xl text-sm font-semibold outline-none focus:border-amber-400 transition-all bg-amber-50/30"
                                />
                                {customerSearch && !selectedCustomerId && filteredCustomers.length > 0 && (
                                    <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-xl z-50 max-h-52 overflow-auto">
                                        {filteredCustomers.map(c => (
                                            <button
                                                key={c.id}
                                                className="w-full text-left px-4 py-3 hover:bg-amber-50 transition-colors text-sm border-b border-slate-50 last:border-0"
                                                onClick={() => {
                                                    setSelectedCustomerId(c.id);
                                                    setCustomerSearch(c.name);
                                                }}
                                            >
                                                <span className="font-bold text-slate-800">{c.name}</span>
                                                <span className="ml-2 text-[10px] text-slate-400">{c.phone}</span>
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                            {selectedCustomerId && (
                                <p className="mt-1 text-[10px] text-amber-600 font-bold">
                                    ✓ Customer selected (ID: {selectedCustomerId})
                                </p>
                            )}
                        </div>

                        {/* Salesman */}
                        <div>
                            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">
                                Salesman
                            </label>
                            <select
                                value={selectedSalesmanId}
                                onChange={e => setSelectedSalesmanId(e.target.value)}
                                className="w-full h-11 px-4 border border-slate-200 rounded-xl text-sm font-semibold outline-none focus:border-amber-400 transition-all bg-amber-50/30"
                            >
                                <option value="">— No Salesman —</option>
                                {branchUsers.map(u => (
                                    <option key={u.id} value={u.id}>{u.name || u.username}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {/* Read-only notice */}
                    <div className="flex items-center gap-2 px-4 py-2 bg-slate-100 rounded-lg text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                        <span>🔒</span> Invoice Number and Date are non-editable
                    </div>

                    {/* Line Items */}
                    <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 flex items-center gap-2">
                            <FiPackage /> Line Items
                        </p>
                        <div className="border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                            <table className="w-full text-sm border-collapse">
                                <thead className="bg-slate-800 text-white text-[9px] font-black uppercase tracking-widest">
                                    <tr>
                                        <th className="p-3 text-left">Product</th>
                                        <th className="p-3 text-center">Purity</th>
                                        <th className="p-3 text-center">Qty</th>
                                        <th className="p-3 text-center">Gross Wt</th>
                                        <th className="p-3 text-center">Net Wt</th>
                                        <th className="p-3 text-center">Metal Rate</th>
                                        <th className="p-3 text-center">Making Chg</th>
                                        <th className="p-3 text-center">Stone Chg</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 bg-white">
                                    {lineItems.map((item, idx) => (
                                        <tr key={item.id} className="hover:bg-amber-50/30 transition-colors">
                                            <td className="p-3 font-bold text-slate-800">{item.productName}</td>
                                            <td className="p-3 text-center font-bold text-slate-500 text-[11px]">{item.purity}</td>
                                            {/* Editable: quantity */}
                                            <td className="p-3">
                                                <input
                                                    type="number"
                                                    min="1"
                                                    value={item.quantity}
                                                    onChange={e => updateItem(idx, 'quantity', e.target.value)}
                                                    className="w-16 text-center h-8 border border-amber-200 rounded-lg text-sm font-bold outline-none focus:border-amber-400 bg-amber-50"
                                                />
                                            </td>
                                            <td className="p-3 text-center text-slate-500 font-bold">{item.grossWeight.toFixed(3)}</td>
                                            <td className="p-3 text-center text-slate-800 font-bold">{item.netWeight.toFixed(3)}</td>
                                            {/* Editable: metalRate */}
                                            <td className="p-3">
                                                <input
                                                    type="number"
                                                    value={item.metalRate}
                                                    onChange={e => updateItem(idx, 'metalRate', e.target.value)}
                                                    className="w-24 text-right h-8 border border-amber-200 rounded-lg text-sm font-bold outline-none focus:border-amber-400 bg-amber-50 px-2"
                                                />
                                            </td>
                                            {/* Editable: makingCharge */}
                                            <td className="p-3">
                                                <input
                                                    type="number"
                                                    value={item.makingCharge}
                                                    onChange={e => updateItem(idx, 'makingCharge', e.target.value)}
                                                    className="w-20 text-right h-8 border border-amber-200 rounded-lg text-sm font-bold outline-none focus:border-amber-400 bg-amber-50 px-2"
                                                />
                                            </td>
                                            {/* Editable: stoneCharges */}
                                            <td className="p-3">
                                                <input
                                                    type="number"
                                                    value={item.stoneCharges}
                                                    onChange={e => updateItem(idx, 'stoneCharges', e.target.value)}
                                                    className="w-20 text-right h-8 border border-amber-200 rounded-lg text-sm font-bold outline-none focus:border-amber-400 bg-amber-50 px-2"
                                                />
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>

                {/* Footer actions */}
                <div className="px-6 py-4 border-t bg-slate-50 flex justify-between items-center shrink-0">
                    <button
                        onClick={onClose}
                        className="px-5 py-2.5 border border-slate-200 text-slate-600 text-sm font-bold rounded-xl hover:bg-slate-100 transition-all"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={handleSave}
                        disabled={saving}
                        className="px-6 py-2.5 bg-amber-500 hover:bg-amber-600 text-white text-sm font-black rounded-xl transition-all flex items-center gap-2 shadow-md shadow-amber-200 active:scale-95 disabled:opacity-60"
                    >
                        {saving ? (
                            <>
                                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                Saving...
                            </>
                        ) : (
                            <>
                                <FiSave size={16} /> Save Changes
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
}
