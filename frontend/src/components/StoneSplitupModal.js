import { useState, useEffect } from 'react';
import { FiPlus, FiTrash2, FiX, FiCheck } from 'react-icons/fi';
import api from '@/lib/api';
import SearchableSelect from './SearchableSelect';
import { useTheme } from '@/context/ThemeContext';

export default function StoneSplitupModal({ isOpen, onClose, onSave, initialStones = [] }) {
    const { theme } = useTheme();
    const [stones, setStones] = useState([]);
    const [stoneMasterList, setStoneMasterList] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (isOpen) {
            fetchStoneMasters();
            setStones(initialStones.length > 0 ? [...initialStones] : []);
        }
    }, [isOpen, initialStones]);

    const fetchStoneMasters = async () => {
        try {
            const { data } = await api.get('/stones');
            setStoneMasterList(data);
        } catch (error) {
            console.error('Failed to fetch stones', error);
        } finally {
            setLoading(false);
        }
    };

    const addRow = () => {
        setStones([...stones, {
            stoneId: '',
            name: '',
            caratRange: '',
            pieces: 1,
            weight: 0,
            unit: 'ct',
            rate: 0,
            amount: 0,
            description: ''
        }]);
    };

    const removeRow = (index) => {
        const newStones = stones.filter((_, i) => i !== index);
        setStones(newStones);
    };

    const updateRow = (index, field, value) => {
        const newStones = [...stones];
        const row = { ...newStones[index], [field]: value };

        if (field === 'stoneId') {
            const stone = stoneMasterList.find(s => s.id == value);
            if (stone) {
                row.name = stone.name;
                row.caratRange = stone.caratRange || '';
                row.rate = stone.defaultRate || row.rate;
            }
        }

        // Auto-calculate amount
        if (field === 'weight' || field === 'rate' || field === 'pieces' || field === 'stoneId' || field === 'unit') {
            const weight = parseFloat(field === 'weight' ? value : row.weight) || 0;
            const rate = parseFloat(field === 'rate' ? value : row.rate) || 0;
            row.amount = (weight * rate).toFixed(2);
        }

        newStones[index] = row;
        setStones(newStones);
    };

    const handleSave = () => {
        const validStones = stones.filter(s => s.stoneId && (s.weight > 0 || s.amount > 0));

        // Total weight logic: Convert Carats to Grams (1 ct = 0.2 g)
        const totalWeightGrams = validStones.reduce((sum, s) => {
            const wt = parseFloat(s.weight) || 0;
            return sum + (s.unit === 'ct' ? wt * 0.2 : wt);
        }, 0);

        const totalValue = validStones.reduce((sum, s) => sum + (parseFloat(s.amount) || 0), 0);

        onSave(validStones, totalWeightGrams, totalValue);
        onClose();
    };

    if (!isOpen) return null;

    const totalPieces = stones.reduce((sum, s) => sum + (parseInt(s.pieces) || 0), 0);
    const totalWt = stones.reduce((sum, s) => sum + (parseFloat(s.weight) || 0), 0);
    const totalAmt = stones.reduce((sum, s) => sum + (parseFloat(s.amount) || 0), 0);

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
            <div className={`bg-white rounded-2xl shadow-2xl w-full max-w-6xl max-h-[90vh] flex flex-col transition-all border border-slate-200`}>
                <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/50 rounded-t-2xl">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                            <FiPlus size={20} />
                        </div>
                        <div>
                            <h3 className="font-black text-lg text-slate-800 tracking-tight">Stone Details</h3>
                            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Weights & Valuation Splitup</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-full text-slate-400 hover:text-slate-600 transition-all">
                        <FiX size={20} />
                    </button>
                </div>

                <div className="p-6 flex-1 overflow-y-auto custom-scrollbar">
                    <table className="w-full text-sm text-left border-separate border-spacing-y-2">
                        <thead className="text-[10px] text-slate-400 font-black uppercase tracking-[0.15em]">
                            <tr>
                                <th className="px-3 pb-2 w-1/4">Stone Type</th>
                                <th className="px-3 pb-2 w-24">Range</th>
                                <th className="px-3 pb-2 text-right w-20">Pcs</th>
                                <th className="px-3 pb-2 text-right w-40">Weight (Unit)</th>
                                <th className="px-3 pb-2 text-right w-28">Rate</th>
                                <th className="px-3 pb-2 text-right w-32">Amount</th>
                                <th className="px-3 pb-2">Description</th>
                                <th className="px-3 pb-2 text-center w-12"></th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {stones.map((stone, index) => (
                                <tr key={index} className="group hover:bg-slate-50/50 transition-all">
                                    <td className="px-3 py-1">
                                        <SearchableSelect
                                            options={stoneMasterList.map(s => ({ value: s.id, label: s.name }))}
                                            value={stone.stoneId}
                                            onChange={(val) => updateRow(index, 'stoneId', val)}
                                            placeholder="Select Stone"
                                            className="h-10 text-xs font-bold border-slate-200 shadow-sm rounded-xl"
                                        />
                                    </td>
                                    <td className="px-3 py-1">
                                        <input
                                            type="text"
                                            className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-400 text-xs font-bold focus:outline-none shadow-sm transition-all"
                                            value={stone.caratRange || '-'}
                                            readOnly
                                            placeholder="Range"
                                        />
                                    </td>
                                    <td className="px-3 py-1">
                                        <input
                                            type="number"
                                            className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-slate-800 text-right text-sm font-bold focus:ring-2 focus:ring-primary/10 focus:border-primary outline-none shadow-sm transition-all"
                                            value={stone.pieces}
                                            onChange={(e) => updateRow(index, 'pieces', e.target.value)}
                                        />
                                    </td>
                                    <td className="px-3 py-1">
                                        <div className="flex gap-1">
                                            <input
                                                type="number"
                                                className="w-full h-10 px-3 rounded-l-xl border border-slate-200 bg-white text-slate-800 text-right text-sm font-bold focus:ring-2 focus:ring-primary/10 focus:border-primary outline-none shadow-sm transition-all"
                                                value={stone.weight}
                                                onChange={(e) => updateRow(index, 'weight', e.target.value)}
                                            />
                                            <select
                                                className="px-2 h-10 rounded-r-xl border-y border-r border-slate-200 bg-slate-50 text-slate-500 text-[10px] font-black uppercase tracking-tight focus:outline-none cursor-pointer"
                                                value={stone.unit}
                                                onChange={(e) => updateRow(index, 'unit', e.target.value)}
                                            >
                                                <option value="ct">ct</option>
                                                <option value="g">g</option>
                                            </select>
                                        </div>
                                    </td>
                                    <td className="px-3 py-1">
                                        <input
                                            type="number"
                                            className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-slate-800 text-right text-sm font-bold focus:ring-2 focus:ring-primary/10 focus:border-primary outline-none shadow-sm transition-all"
                                            value={stone.rate}
                                            onChange={(e) => updateRow(index, 'rate', e.target.value)}
                                        />
                                    </td>
                                    <td className="px-3 py-1">
                                        <div className="relative">
                                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 font-bold">₹</span>
                                            <input
                                                type="number"
                                                className="w-full h-10 pl-6 pr-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 font-black text-right text-sm focus:outline-none shadow-sm"
                                                value={stone.amount}
                                                readOnly
                                            />
                                        </div>
                                    </td>
                                    <td className="px-3 py-1">
                                        <input
                                            type="text"
                                            className="w-full h-10 px-4 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-medium focus:ring-2 focus:ring-primary/10 focus:border-primary outline-none shadow-sm transition-all"
                                            value={stone.description}
                                            onChange={(e) => updateRow(index, 'description', e.target.value)}
                                            placeholder="Comment..."
                                        />
                                    </td>
                                    <td className="px-3 py-1 text-center">
                                        <button
                                            onClick={() => removeRow(index)}
                                            className="w-8 h-8 flex items-center justify-center text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-all opacity-0 group-hover:opacity-100"
                                            title="Delete Row"
                                        >
                                            <FiTrash2 size={16} />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                            {stones.length === 0 && (
                                <tr>
                                    <td colSpan="8" className="text-center py-20 text-slate-300">
                                        <FiPlus className="mx-auto mb-3 opacity-20" size={40} />
                                        <p className="text-xs font-bold uppercase tracking-[0.2em] opacity-50">No stones added to this splitup</p>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                        <tfoot className="font-bold text-slate-700 border-t-2 border-slate-100 italic">
                            <tr>
                                <td className="px-3 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right" colSpan="2">Aggregate Totals</td>
                                <td className="px-3 py-4 text-right text-slate-900 font-black tabular-nums">{totalPieces}</td>
                                <td className="px-3 py-4 text-right text-slate-900 font-black tabular-nums">{totalWt.toFixed(3)}</td>
                                <td colSpan="1"></td>
                                <td className="px-3 py-4 text-right text-primary font-black tabular-nums text-lg">₹ {totalAmt.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                <td colSpan="2"></td>
                            </tr>
                        </tfoot>
                    </table>

                    <button
                        onClick={addRow}
                        className="mt-6 flex items-center gap-2 px-6 py-3 rounded-xl border-2 border-dashed border-slate-200 text-slate-400 hover:text-primary hover:border-primary hover:bg-primary/5 transition-all text-[11px] font-black uppercase tracking-widest w-full justify-center group"
                    >
                        <FiPlus className="group-hover:rotate-90 transition-transform" /> Add New Stone Line
                    </button>
                </div>

                <div className="p-5 border-t border-slate-100 flex justify-end gap-3 bg-slate-50/50 rounded-b-2xl">
                    <button onClick={onClose} className="px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest text-slate-500 hover:bg-slate-100 transition-all">Cancel</button>
                    <button
                        onClick={handleSave}
                        className="flex items-center gap-2 px-8 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest text-white shadow-lg shadow-primary/20 hover:shadow-xl hover:-translate-y-0.5 active:translate-y-0 transition-all"
                        style={{ backgroundColor: theme.primaryColor }}
                    >
                        <FiCheck size={16} /> Confirm & Apply Splitup
                    </button>
                </div>
            </div>
        </div>
    );
}
