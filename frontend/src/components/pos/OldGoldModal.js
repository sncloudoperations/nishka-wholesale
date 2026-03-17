
import React, { useState, useEffect } from 'react';
import { FiPlus, FiTrash2, FiX } from 'react-icons/fi';
import { FaBalanceScale, FaMoneyBillWave, FaExchangeAlt } from 'react-icons/fa';
import { useTheme } from '@/context/ThemeContext';
import TableSearchableSelect from '@/components/TableSearchableSelect';

export default function OldGoldModal({ isOpen, onClose, onSave, initialItems = [], initialMode = 'EXCHANGE', boardRate = 0, products = [] }) {
    const { theme } = useTheme();
    const primary = theme?.primaryColor || '#2563eb';

    const emptyRow = () => ({ productId: '', description: '', grossWeight: '', stoneWeight: '', netWeight: '', touch: '', rate: boardRate || 0, amount: 0, pureWeight: 0 });

    const [mode, setMode] = useState(initialMode); // 'EXCHANGE' | 'CASH'
    const [rows, setRows] = useState(initialItems?.length > 0 ? initialItems : [emptyRow()]);

    useEffect(() => {
        if (isOpen) {
            setMode(initialMode);
            setRows(initialItems?.length > 0 ? initialItems : [emptyRow()]);
        }
    }, [isOpen]);

    const addRow = () => {
        setRows(prev => [...prev, {
            productId: '',
            description: '',
            grossWeight: '',
            stoneWeight: '',
            netWeight: '',
            touch: '',
            rate: boardRate || 0,
            amount: 0,
            pureWeight: 0
        }]);
    };

    const removeRow = (index) => {
        setRows(prev => prev.filter((_, i) => i !== index));
    };

    const updateRow = (index, field, value) => {
        setRows(prev => {
            const newRows = [...prev];
            const row = { ...newRows[index], [field]: value };

            const gWt = parseFloat(row.grossWeight || 0);
            const sWt = parseFloat(row.stoneWeight || 0);
            const nWt = Math.max(0, gWt - sWt);
            row.netWeight = nWt;

            const touch = parseFloat(row.touch || 0);
            row.pureWeight = ((nWt * touch) / 100).toFixed(3);

            const rate = parseFloat(row.rate || 0);
            row.amount = (nWt * rate).toFixed(2);

            newRows[index] = row;
            return newRows;
        });
    };

    const handleSave = () => {
        const validRows = rows.filter(r => parseFloat(r.amount) > 0);
        onSave(validRows, mode);
        onClose();
    };

    if (!isOpen) return null;

    const totalAmount = rows.reduce((acc, r) => acc + (parseFloat(r.amount) || 0), 0);
    const totalNetWeight = rows.reduce((acc, r) => acc + (parseFloat(r.netWeight) || 0), 0);

    const isExchange = mode === 'EXCHANGE';
    const oldGoldProducts = products.filter(p => p.isOldStock === true);

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl border border-slate-100 overflow-hidden flex flex-col max-h-[90vh]">

                {/* Header */}
                <div className="p-4 border-b flex justify-between items-center" style={{ backgroundColor: `${primary}10`, borderColor: `${primary}20` }}>
                    <div>
                        <h3 className="font-bold text-lg flex items-center gap-2" style={{ color: primary }}>
                            <FaBalanceScale /> Customer Old Gold
                        </h3>
                        <p className="text-xs text-slate-500 font-medium mt-0.5">Enter old gold details below.</p>
                    </div>
                    <div className="flex items-center gap-3">
                        {/* Exchange / Cash Purchase Toggle */}
                        <div className="flex items-center border rounded-lg overflow-hidden text-[11px] font-black uppercase tracking-widest" style={{ borderColor: `${primary}40` }}>
                            <button
                                onClick={() => setMode('EXCHANGE')}
                                className="flex items-center gap-1.5 px-4 py-2 transition-all"
                                style={isExchange
                                    ? { backgroundColor: primary, color: 'white' }
                                    : { backgroundColor: 'transparent', color: primary }}
                            >
                                <FaExchangeAlt size={10} /> Exchange
                            </button>
                            <button
                                onClick={() => setMode('CASH')}
                                className="flex items-center gap-1.5 px-4 py-2 transition-all border-l"
                                style={!isExchange
                                    ? { backgroundColor: primary, color: 'white', borderColor: `${primary}40` }
                                    : { backgroundColor: 'transparent', color: primary, borderColor: `${primary}40` }}
                            >
                                <FaMoneyBillWave size={10} /> Cash Purchase
                            </button>
                        </div>
                        <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-full transition-colors text-slate-400"><FiX /></button>
                    </div>
                </div>

                {/* Mode Notice */}
                <div className="px-4 py-2 text-[11px] font-semibold flex items-center gap-2" style={{ backgroundColor: `${primary}08`, color: primary }}>
                    {isExchange
                        ? '🔄 Exchange Mode — Old gold value will be deducted from the Net Balance Due.'
                        : '💵 Cash Purchase Mode — Payment will be made to customer separately; will NOT affect bill balance.'}
                </div>

                {/* Table */}
                <div className="flex-1 overflow-auto p-4">
                    <table className="w-full text-left border-collapse">
                        <thead className="sticky top-0 z-10">
                            <tr style={{ backgroundColor: `${primary}08` }}>
                                <th className="p-2 text-[10px] font-black text-slate-400 uppercase tracking-wider w-48">Product</th>
                                <th className="p-2 text-[10px] font-black text-slate-400 uppercase tracking-wider">Description</th>
                                <th className="p-2 text-[10px] font-black text-slate-400 uppercase tracking-wider text-right w-24">Gross Wt</th>
                                <th className="p-2 text-[10px] font-black text-slate-400 uppercase tracking-wider text-right w-24">Stone Wt</th>
                                <th className="p-2 text-[10px] font-black text-slate-400 uppercase tracking-wider text-right w-24 bg-slate-50">Net Wt</th>
                                <th className="p-2 text-[10px] font-black text-slate-400 uppercase tracking-wider text-center w-20">Touch %</th>
                                <th className="p-2 text-[10px] font-black text-slate-400 uppercase tracking-wider text-right w-28">Metal Rate</th>
                                <th className="p-2 text-[10px] font-black uppercase tracking-wider text-right w-32" style={{ color: primary }}>Amount</th>
                                <th className="p-2 w-10"></th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map((row, i) => (
                                <tr key={i} className="border-b border-slate-100 hover:bg-slate-50/50 transition-colors">
                                    <td className="p-2">
                                        <div className="h-9 w-full">
                                            <TableSearchableSelect
                                                options={oldGoldProducts}
                                                value={row.productId || ''}
                                                onChange={(val, opt) => {
                                                    setRows(prev => {
                                                        const newRows = [...prev];
                                                        const r = { ...newRows[i], productId: val };
                                                        if (opt) {
                                                            r.description = opt.name || r.description;
                                                            r.touch = opt.touch || opt.baseTouch || r.touch;
                                                            
                                                            const gWt = parseFloat(r.grossWeight || 0);
                                                            const sWt = parseFloat(r.stoneWeight || 0);
                                                            const nWt = Math.max(0, gWt - sWt);
                                                            const touch = parseFloat(r.touch || 0);
                                                            r.pureWeight = ((nWt * touch) / 100).toFixed(3);
                                                        }
                                                        newRows[i] = r;
                                                        return newRows;
                                                    });
                                                }}
                                                placeholder="Select Product"
                                                labelField="name"
                                                valueField="id"
                                                columns={[
                                                    { label: 'Product Name', key: 'name', width: '200px' },
                                                    { label: 'Category', key: 'category.name', width: '120px' }
                                                ]}
                                                variant="compact"
                                                fixed={true}
                                            />
                                        </div>
                                    </td>
                                    <td className="p-2">
                                        <input
                                            className="w-full h-9 text-xs border border-slate-200 rounded-lg px-2 font-bold outline-none transition-all focus:ring-1"
                                            style={{ '--tw-ring-color': primary }}
                                            onFocus={e => e.target.style.borderColor = primary}
                                            onBlur={e => e.target.style.borderColor = ''}
                                            value={row.description}
                                            onChange={(e) => updateRow(i, 'description', e.target.value)}
                                            placeholder="Notes / Desc."
                                        />
                                    </td>
                                    {['grossWeight', 'stoneWeight'].map(field => (
                                        <td key={field} className="p-2">
                                            <input
                                                type="number"
                                                className="w-full h-9 border border-slate-200 rounded-lg px-2 text-right text-xs font-mono font-bold outline-none transition-all"
                                                onFocus={e => e.target.style.borderColor = primary}
                                                onBlur={e => e.target.style.borderColor = ''}
                                                value={row[field]}
                                                onChange={(e) => updateRow(i, field, e.target.value)}
                                                placeholder="0.000"
                                            />
                                        </td>
                                    ))}
                                    <td className="p-2 bg-slate-50/50">
                                        <div className="w-full h-9 flex items-center justify-end px-2 text-xs font-mono font-black text-slate-700">
                                            {Number(row.netWeight || 0).toFixed(3)}
                                        </div>
                                    </td>
                                    <td className="p-2">
                                        <input
                                            type="number"
                                            className="w-full h-9 border border-slate-200 rounded-lg px-2 text-center text-xs font-mono font-bold outline-none transition-all"
                                            onFocus={e => e.target.style.borderColor = primary}
                                            onBlur={e => e.target.style.borderColor = ''}
                                            value={row.touch}
                                            onChange={(e) => updateRow(i, 'touch', e.target.value)}
                                            placeholder="%"
                                        />
                                    </td>
                                    <td className="p-2">
                                        <input
                                            type="number"
                                            className="w-full h-9 border border-slate-200 rounded-lg px-2 text-right text-xs font-mono font-bold outline-none transition-all"
                                            onFocus={e => e.target.style.borderColor = primary}
                                            onBlur={e => e.target.style.borderColor = ''}
                                            value={row.rate}
                                            onChange={(e) => updateRow(i, 'rate', e.target.value)}
                                            placeholder="Rate"
                                        />
                                    </td>
                                    <td className="p-2" style={{ backgroundColor: `${primary}05` }}>
                                        <div className="w-full h-9 flex items-center justify-end px-2 text-xs font-mono font-black" style={{ color: primary }}>
                                            {Number(row.amount || 0).toFixed(2)}
                                        </div>
                                    </td>
                                    <td className="p-2 text-center">
                                        <button onClick={() => removeRow(i)} className="text-slate-300 hover:text-red-500 transition-colors">
                                            <FiTrash2 />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    <button
                        onClick={addRow}
                        className="mt-4 flex items-center gap-2 text-[10px] font-black uppercase tracking-widest transition-all px-4 py-2 rounded-lg border"
                        style={{ color: primary, backgroundColor: `${primary}10`, borderColor: `${primary}30` }}
                    >
                        <FiPlus className="text-sm" /> Add New Item
                    </button>
                </div>

                {/* Footer */}
                <div className="p-4 border-t flex flex-col md:flex-row justify-between items-center gap-4" style={{ backgroundColor: `${primary}06`, borderColor: `${primary}15` }}>
                    <div className="flex items-center gap-8 bg-white px-6 py-3 rounded-xl border shadow-inner w-full md:w-auto" style={{ borderColor: `${primary}20` }}>
                        <div className="flex flex-col">
                            <span className="text-[9px] font-black text-slate-400 uppercase tracking-tight">Total Net Weight</span>
                            <span className="text-lg font-black text-slate-700 font-mono">{totalNetWeight.toFixed(3)}<span className="text-xs ml-1 font-bold text-slate-400">g</span></span>
                        </div>
                        <div className="h-8 w-px bg-slate-100" />
                        <div className="flex flex-col">
                            <span className="text-[9px] font-black uppercase tracking-tight" style={{ color: primary }}>
                                {isExchange ? 'Exchange Value' : 'Cash Purchase Value'}
                            </span>
                            <span className="text-xl font-black font-mono" style={{ color: primary }}>
                                ₹{totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                            </span>
                        </div>
                    </div>

                    <div className="flex gap-3 w-full md:w-auto">
                        <button
                            onClick={onClose}
                            className="flex-1 md:flex-none px-8 py-3 rounded-xl border border-slate-200 text-slate-600 font-black text-[10px] uppercase tracking-widest hover:bg-white transition-all"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={handleSave}
                            className="flex-1 md:flex-none px-8 py-3 rounded-xl text-white font-black text-[10px] uppercase tracking-widest shadow-lg transition-all flex items-center justify-center gap-2"
                            style={{ backgroundColor: primary, boxShadow: `0 4px 14px ${primary}40` }}
                        >
                            {isExchange ? <FaExchangeAlt size={11} /> : <FaMoneyBillWave size={11} />}
                            {isExchange ? 'Confirm Exchange' : 'Confirm Cash Purchase'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
