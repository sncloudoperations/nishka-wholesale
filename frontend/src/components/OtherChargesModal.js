
import React, { useState, useEffect } from 'react';
import { FiPlus, FiTrash2, FiX } from 'react-icons/fi';
import api from '@/lib/api';

export default function OtherChargesModal({ isOpen, onClose, onSave, initialCharges = [] }) {
    const [chargesList, setChargesList] = useState([]);
    const [rows, setRows] = useState(initialCharges || []);
    const [availableCharges, setAvailableCharges] = useState([]);

    useEffect(() => {
        if (isOpen) {
            fetchMasters();
            setRows(initialCharges || []);
        }
    }, [isOpen]);

    const fetchMasters = async () => {
        try {
            const { data } = await api.get('/other-charges');
            setAvailableCharges(data.filter(c => c.isActive));
        } catch (err) {
            console.error("Failed to load other charges master", err);
        }
    };

    const addRow = () => {
        setRows([...rows, {
            chargeId: '',
            name: '',
            quantity: 1,
            rate: 0,
            amount: 0,
            gstPercent: 0,
            gstAmount: 0,
            total: 0,
            ledgerId: null,
            hsn: ''
        }]);
    };

    const removeRow = (index) => {
        const newRows = [...rows];
        newRows.splice(index, 1);
        setRows(newRows);
    };

    const updateRow = (index, field, value) => {
        const newRows = [...rows];
        const row = { ...newRows[index] };

        if (field === 'chargeId') {
            const master = availableCharges.find(c => c.id == value);
            if (master) {
                row.chargeId = master.id;
                row.name = master.name;
                row.ledgerId = master.ledgerId;
                row.gstPercent = parseFloat(master.gstPercent || 0);
                row.rate = parseFloat(master.defaultRate || 0);
                row.hsn = master.hsnCode || '';
            }
        } else {
            row[field] = value;
        }

        // Calculations: Qty * Rate = Amount
        const qty = parseFloat(row.quantity || 0);
        const rate = parseFloat(row.rate || 0);
        const amount = qty * rate;

        // GST Calculation
        const gstPct = parseFloat(row.gstPercent || 0);
        const gstAmt = (amount * gstPct) / 100;

        row.amount = amount;
        row.gstAmount = gstAmt;
        row.total = amount + gstAmt;

        newRows[index] = row;
        setRows(newRows);
    };

    const handleSave = () => {
        // Allow rows that ARE redemptions OR have a valid chargeId and non-zero total
        const validRows = rows.filter(r => r.isRedemption || (r.chargeId && Math.abs(r.total) > 0));
        const totalAmount = validRows.reduce((sum, r) => sum + r.total, 0);
        onSave(validRows, totalAmount);
        onClose();
    };

    if (!isOpen) return null;

    const grandTotal = rows.reduce((acc, r) => acc + (parseFloat(r.total) || 0), 0);

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl border border-slate-100 overflow-hidden flex flex-col max-h-[90vh]">
                <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                    <div>
                        <h3 className="font-bold text-lg text-slate-800">Add Other Charges</h3>
                        <p className="text-xs text-slate-500">Service charges, labour, certification etc.</p>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-slate-200 rounded-full transition-colors"><FiX /></button>
                </div>

                <div className="flex-1 overflow-auto p-4">
                    <table className="w-full text-left border-collapse">
                        <thead className="bg-slate-50 sticky top-0 z-10">
                            <tr>
                                <th className="p-2 text-xs font-bold text-slate-500 uppercase">Charge Name</th>
                                <th className="p-2 text-xs font-bold text-slate-500 uppercase w-20">HSN</th>
                                <th className="p-2 text-xs font-bold text-slate-500 uppercase text-right w-20">Qty</th>
                                <th className="p-2 text-xs font-bold text-slate-500 uppercase text-right w-24">Rate</th>
                                <th className="p-2 text-xs font-bold text-slate-500 uppercase text-right w-28">Amount</th>
                                <th className="p-2 text-xs font-bold text-slate-500 uppercase text-center w-16">GST%</th>
                                <th className="p-2 text-xs font-bold text-slate-500 uppercase text-right w-24">GST Amt</th>
                                <th className="p-2 text-xs font-bold text-slate-500 uppercase text-right w-28">Total</th>
                                <th className="p-2 w-10"></th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map((row, i) => (
                                <tr key={i} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/50">
                                    <td className="p-2">
                                        {row.isRedemption ? (
                                            <div className="w-full h-8 flex items-center px-2 text-xs font-black text-primary bg-indigo-50 rounded border border-indigo-100">
                                                {row.name}
                                            </div>
                                        ) : (
                                            <select
                                                className="w-full h-8 text-xs border border-slate-200 rounded px-2 font-bold focus:border-slate-400 outline-none"
                                                value={row.chargeId}
                                                onChange={(e) => updateRow(i, 'chargeId', e.target.value)}
                                            >
                                                <option value="">Select Charge...</option>
                                                {availableCharges.map(c => (
                                                    <option key={c.id} value={c.id}>{c.name}</option>
                                                ))}
                                            </select>
                                        )}
                                    </td>
                                    <td className="p-2">
                                        <input className="w-full h-8 bg-slate-50 border-0 rounded px-2 text-xs font-mono" value={row.hsn} readOnly />
                                    </td>
                                    <td className="p-2">
                                        <input
                                            type="number"
                                            className="w-full h-8 border border-slate-200 rounded px-2 text-right text-xs font-bold focus:border-slate-400 outline-none"
                                            value={row.quantity}
                                            onChange={(e) => updateRow(i, 'quantity', e.target.value)}
                                        />
                                    </td>
                                    <td className="p-2">
                                        <input
                                            type="number"
                                            className={`w-full h-8 border border-slate-200 rounded px-2 text-right text-xs font-bold focus:border-slate-400 outline-none ${row.isRedemption ? 'bg-slate-50 cursor-not-allowed' : ''}`}
                                            value={row.rate || row.amount}
                                            onChange={(e) => updateRow(i, 'rate', e.target.value)}
                                            readOnly={row.isRedemption}
                                        />
                                    </td>
                                    <td className="p-2 text-right text-xs font-bold text-slate-600">
                                        {row.amount.toFixed(2)}
                                    </td>
                                    <td className="p-2">
                                        <input
                                            type="number"
                                            className="w-full h-8 border border-slate-200 rounded px-2 text-center text-xs font-bold focus:border-slate-400 outline-none"
                                            value={row.gstPercent}
                                            onChange={(e) => updateRow(i, 'gstPercent', e.target.value)}
                                        />
                                    </td>
                                    <td className="p-2 text-right text-xs font-bold text-slate-500">
                                        {row.gstAmount.toFixed(2)}
                                    </td>
                                    <td className="p-2 text-right text-xs font-black text-slate-800">
                                        {row.total.toFixed(2)}
                                    </td>
                                    <td className="p-2 text-center">
                                        <button onClick={() => removeRow(i)} className="text-slate-400 hover:text-red-500 transition-colors">
                                            <FiTrash2 />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                            {rows.length === 0 && (
                                <tr>
                                    <td colSpan="9" className="text-center py-8 text-slate-400 text-xs italic">
                                        No charges added. Click "Add Charge" to start.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                    <button onClick={addRow} className="mt-4 flex items-center gap-2 text-xs font-bold text-primary hover:text-primary-dark uppercase tracking-wider transition-colors">
                        <FiPlus className="text-lg" /> Add Charge Line
                    </button>
                </div>

                <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-between items-center">
                    <div className="text-right flex-1 pr-6 border-r border-slate-200 mr-6">
                        <span className="text-xs font-bold text-slate-500 uppercase block mb-1">Total Amount</span>
                        <span className="text-2xl font-black text-slate-800">₹{grandTotal.toFixed(2)}</span>
                    </div>
                    <div className="flex gap-3">
                        <button onClick={onClose} className="px-6 py-3 rounded-lg border border-slate-200 text-slate-600 font-bold text-xs uppercase tracking-wider hover:bg-white transition-all">Cancel</button>
                        <button onClick={handleSave} className="px-6 py-3 rounded-lg bg-primary text-white font-bold text-xs uppercase tracking-wider shadow-lg hover:bg-primary-dark transition-all">Apply Charges</button>
                    </div>
                </div>
            </div>
        </div>
    );
}
