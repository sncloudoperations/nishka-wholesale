import { useState, useEffect } from 'react';
import { FiPlus, FiTrash2, FiX, FiCheck, FiLayers } from 'react-icons/fi';
import { useTheme } from '@/context/ThemeContext';

export default function PlatinumSplitupModal({
    isOpen,
    onClose,
    onSave,
    initialPlatinum = [],
    isReadOnly = false,
    defaultRate = 0
}) {
    const { theme } = useTheme();
    const [platinum, setPlatinum] = useState([]);

    useEffect(() => {
        if (isOpen) {
            setPlatinum(initialPlatinum.length > 0 ? [...initialPlatinum] : []);
        }
    }, [isOpen, initialPlatinum]);

    const addPlatinumRow = () => {
        if (isReadOnly) return;
        setPlatinum([...platinum, {
            id: Date.now(),
            purity: 'PT950',
            pieces: 1,
            weight: 0,
            rate: defaultRate || 0,
            amount: 0,
            description: ''
        }]);
    };

    const removePlatinumRow = (index) => {
        if (isReadOnly) return;
        setPlatinum(platinum.filter((_, i) => i !== index));
    };

    const updatePlatinumRow = (index, field, value) => {
        if (isReadOnly) return;
        const newPlatinum = [...platinum];
        const row = { ...newPlatinum[index], [field]: value };

        // Auto-calculate amount
        if (field === 'weight' || field === 'rate') {
            const weight = parseFloat(field === 'weight' ? value : row.weight) || 0;
            const rate = parseFloat(field === 'rate' ? value : row.rate) || 0;
            row.amount = (weight * rate).toFixed(2);
        }

        newPlatinum[index] = row;
        setPlatinum(newPlatinum);
    };

    const handleSave = () => {
        if (isReadOnly) {
            onClose();
            return;
        }
        const validPlatinum = platinum.filter(p => parseFloat(p.weight) > 0 || parseFloat(p.amount) > 0);
        
        const totalWeight = validPlatinum.reduce((sum, p) => sum + (parseFloat(p.weight) || 0), 0);
        const totalAmount = validPlatinum.reduce((sum, p) => sum + (parseFloat(p.amount) || 0), 0);

        onSave(validPlatinum, totalWeight, totalAmount);
        onClose();
    };

    if (!isOpen) return null;

    const totalWeight = platinum.reduce((sum, p) => sum + (parseFloat(p.weight) || 0), 0);
    const totalAmount = platinum.reduce((sum, p) => sum + (parseFloat(p.amount) || 0), 0);
    const totalPieces = platinum.reduce((sum, p) => sum + (parseInt(p.pieces) || 0), 0);

    return (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity" onClick={onClose} />

            <div className={`relative z-10 bg-white rounded-3xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col transition-all border border-slate-200/50 animate-in fade-in zoom-in-95 duration-300 overflow-hidden`}>

                {/* Header Section */}
                <div className="px-8 py-6 border-b border-slate-100 flex items-center justify-between bg-white">
                    <div className="flex items-center gap-5">
                        <div className="w-12 h-12 bg-primary/5 rounded-2xl text-primary flex items-center justify-center shadow-sm">
                            <FiLayers size={24} />
                        </div>
                        <div>
                            <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                                {isReadOnly ? 'Platinum Details' : 'Platinum Breakdown'}
                            </h2>
                            <p className="text-xs text-slate-500 font-medium mt-0.5">
                                {isReadOnly ? 'Review of platinum components' : 'Configure platinum purity, weights, and current metal rates'}
                            </p>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-2 hover:bg-slate-100 rounded-xl transition-all text-slate-400 hover:text-slate-600"
                    >
                        <FiX size={24} />
                    </button>
                </div>

                {/* Main Content Area */}
                <div className="flex-1 overflow-auto p-8 bg-slate-50/20">
                    <div className="bg-white rounded-2xl border border-slate-200/60 shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-hidden">
                        <table className="w-full text-left border-collapse">
                            <thead className="bg-slate-50 border-b border-slate-100">
                                <tr>
                                    <th className="px-6 py-4 w-[25%] text-[11px] font-bold uppercase tracking-wider text-slate-400">Purity / Description</th>
                                    <th className="px-6 py-4 w-[12%] text-right text-[11px] font-bold uppercase tracking-wider text-slate-400">Quantity</th>
                                    <th className="px-6 py-4 w-[18%] text-right text-[11px] font-bold uppercase tracking-wider text-slate-400">Weight (g)</th>
                                    <th className="px-6 py-4 w-[20%] text-right text-[11px] font-bold uppercase tracking-wider text-slate-400">Rate (/g)</th>
                                    <th className="px-6 py-4 w-[20%] text-right text-[11px] font-bold uppercase tracking-wider text-slate-400">Amount</th>
                                    {!isReadOnly && <th className="px-4 w-12"></th>}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50">
                                {platinum.map((item, index) => (
                                    <tr key={index} className="hover:bg-slate-50/50 transition-colors">
                                        <td className="px-6 py-4">
                                            <div className="flex flex-col gap-2">
                                                <input
                                                    type="text"
                                                    readOnly={isReadOnly}
                                                    value={item.purity}
                                                    onChange={(e) => updatePlatinumRow(index, 'purity', e.target.value)}
                                                    placeholder="e.g. PT950"
                                                    className={`h-9 px-3 border rounded-lg text-sm font-semibold outline-none focus:ring-2 ${isReadOnly ? 'bg-slate-50 border-transparent text-slate-500' : 'bg-white border-slate-200 text-slate-900 focus:ring-primary/10 focus:border-primary'}`}
                                                />
                                                <input
                                                    type="text"
                                                    readOnly={isReadOnly}
                                                    value={item.description}
                                                    onChange={(e) => updatePlatinumRow(index, 'description', e.target.value)}
                                                    placeholder="Description (Optional)"
                                                    className={`h-8 px-3 border rounded-lg text-[11px] outline-none focus:ring-2 ${isReadOnly ? 'bg-slate-50 border-transparent text-slate-400' : 'bg-white border-slate-100 text-slate-500 focus:ring-primary/5 focus:border-primary/50'}`}
                                                />
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <input
                                                type="number"
                                                readOnly={isReadOnly}
                                                value={item.pieces}
                                                onChange={(e) => updatePlatinumRow(index, 'pieces', e.target.value)}
                                                className={`w-full h-10 px-3 border rounded-xl text-right text-sm font-bold transition-all outline-none focus:ring-2 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${isReadOnly ? 'bg-slate-50 border-transparent text-slate-500' : 'bg-white border-slate-200 text-slate-900 focus:ring-primary/10 focus:border-primary'}`}
                                            />
                                        </td>
                                        <td className="px-6 py-4">
                                            <input
                                                type="number"
                                                readOnly={isReadOnly}
                                                value={item.weight}
                                                onChange={(e) => updatePlatinumRow(index, 'weight', e.target.value)}
                                                className={`w-full h-10 px-3 border rounded-xl text-right text-sm font-bold transition-all outline-none focus:ring-2 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${isReadOnly ? 'bg-slate-50 border-transparent text-slate-500' : 'bg-white border-slate-200 text-slate-900 focus:ring-primary/10 focus:border-primary'}`}
                                            />
                                        </td>
                                        <td className="px-6 py-4">
                                            <input
                                                type="number"
                                                readOnly={isReadOnly}
                                                value={item.rate}
                                                onChange={(e) => updatePlatinumRow(index, 'rate', e.target.value)}
                                                className={`w-full h-10 px-3 border rounded-xl text-right text-sm font-bold transition-all outline-none focus:ring-2 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${isReadOnly ? 'bg-slate-50 border-transparent text-slate-500' : 'bg-white border-slate-200 text-slate-900 focus:ring-primary/10 focus:border-primary'}`}
                                            />
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="text-right">
                                                <span className="text-sm font-bold text-primary tabular-nums">
                                                    ₹{parseFloat(item.amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                                </span>
                                            </div>
                                        </td>
                                        {!isReadOnly && (
                                            <td className="px-4 text-center">
                                                <button
                                                    onClick={() => removePlatinumRow(index)}
                                                    className="p-2 text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-xl transition-all"
                                                >
                                                    <FiTrash2 size={16} />
                                                </button>
                                            </td>
                                        )}
                                    </tr>
                                ))}
                                {platinum.length === 0 && (
                                    <tr>
                                        <td colSpan={isReadOnly ? 5 : 6} className="py-20 text-center">
                                            <div className="flex flex-col items-center gap-4 opacity-50">
                                                <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center text-slate-300 border border-slate-100">
                                                    <FiLayers size={32} />
                                                </div>
                                                <div className="space-y-1">
                                                    <p className="text-sm font-bold text-slate-500">No platinum added</p>
                                                    <p className="text-[10px] text-slate-400 font-medium">Add rows to split up the platinum metal</p>
                                                </div>
                                            </div>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    {!isReadOnly && (
                        <button
                            onClick={addPlatinumRow}
                            className="flex items-center gap-2 group px-6 py-3.5 mt-6 bg-slate-50 border border-slate-200 border-dashed rounded-2xl text-slate-500 hover:text-primary hover:border-primary transition-all text-xs font-bold uppercase tracking-wider w-full justify-center"
                        >
                            <FiPlus className="group-hover:scale-110 transition-transform" />
                            Add Platinum Component
                        </button>
                    )}
                </div>

                {/* Footer Section */}
                <div className="px-8 py-6 border-t border-slate-100 bg-white flex items-center justify-between">
                    <div className="flex items-center gap-8">
                        <div>
                            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest leading-none mb-1.5">Total Qty</p>
                            <p className="text-xl font-bold text-slate-900 tabular-nums">
                                {totalPieces} <span className="text-[10px] text-slate-400 font-medium uppercase ml-1">PCS</span>
                            </p>
                        </div>
                        <div className="w-px h-10 bg-slate-100" />
                        <div>
                            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest leading-none mb-1.5">Total Platinum Weight</p>
                            <p className="text-xl font-bold text-slate-900 tabular-nums">
                                {totalWeight.toFixed(3)} <span className="text-[10px] text-slate-400 font-medium uppercase ml-1">G</span>
                            </p>
                        </div>
                        <div className="w-px h-10 bg-slate-100" />
                        <div>
                            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest leading-none mb-1.5">Metal Value</p>
                            <p className="text-xl font-bold text-primary tabular-nums">
                                <span className="text-sm mr-0.5 opacity-60">₹</span>
                                {totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        <button
                            onClick={onClose}
                            className="px-6 py-2.5 rounded-xl border border-slate-200 text-slate-500 text-[11px] font-bold uppercase tracking-wider hover:bg-slate-50 transition-all"
                        >
                            {isReadOnly ? 'Close' : 'Cancel'}
                        </button>
                        {!isReadOnly && (
                            <button
                                onClick={handleSave}
                                className="px-8 py-2.5 rounded-xl bg-primary text-white text-[11px] font-bold uppercase tracking-wider hover:bg-primary-dark shadow-lg shadow-slate-200 transition-all flex items-center gap-2"
                            >
                                <FiCheck /> Save Platinum
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
