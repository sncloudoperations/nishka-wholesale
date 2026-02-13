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
        if (field === 'weight' || field === 'rate' || field === 'pieces' || field === 'stoneId') {
            const weight = parseFloat(field === 'weight' ? value : row.weight) || 0;
            const rate = parseFloat(field === 'rate' ? value : row.rate) || 0;
            // Usually Amount = Weight * Rate (per ct/gm) or Pieces * Rate (per pc). 
            // Defaulting to Weight * Rate for stones usually, but some might be per piece.
            // Let's assume Rate is per Unit of Weight (Carat/Gram) for now.
            // If weight is 0, maybe use pieces? Let's stick to Weight * Rate as standard.
            row.amount = (weight * rate).toFixed(2);
        }

        newStones[index] = row;
        setStones(newStones);
    };

    const handleSave = () => {
        const validStones = stones.filter(s => s.stoneId && (s.weight > 0 || s.amount > 0));
        const totalWeight = validStones.reduce((sum, s) => sum + (parseFloat(s.weight) || 0), 0);
        const totalValue = validStones.reduce((sum, s) => sum + (parseFloat(s.amount) || 0), 0);

        onSave(validStones, totalWeight, totalValue);
        onClose();
    };

    if (!isOpen) return null;

    const totalPieces = stones.reduce((sum, s) => sum + (parseInt(s.pieces) || 0), 0);
    const totalWt = stones.reduce((sum, s) => sum + (parseFloat(s.weight) || 0), 0);
    const totalAmt = stones.reduce((sum, s) => sum + (parseFloat(s.amount) || 0), 0);

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
            <div className="bg-white rounded-xl shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col transition-colors">
                <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-slate-50 rounded-t-xl">
                    <h3 className="font-bold text-lg text-slate-800">Stone Details</h3>
                    <button onClick={onClose} className="text-slate-400 hover:text-slate-600 transition-colors">
                        <FiX size={20} />
                    </button>
                </div>

                <div className="p-4 flex-1 overflow-y-auto custom-scrollbar">
                    <table className="w-full text-sm text-left">
                        <thead className="text-xs text-slate-500 uppercase bg-slate-50 sticky top-0 z-10">
                            <tr>
                                <th className="px-3 py-2">Stone Type</th>
                                <th className="px-3 py-2">Range</th>
                                <th className="px-3 py-2 text-right">Pcs</th>
                                <th className="px-3 py-2 text-right">Weight (Ct/Gm)</th>
                                <th className="px-3 py-2 text-right">Rate</th>
                                <th className="px-3 py-2 text-right">Amount</th>
                                <th className="px-3 py-2">Description</th>
                                <th className="px-3 py-2 text-center">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {stones.map((stone, index) => (
                                <tr key={index} className="hover:bg-slate-50 transition-colors">
                                    <td className="px-3 py-2 w-64">
                                        <SearchableSelect
                                            options={stoneMasterList.map(s => ({ value: s.id, label: s.name }))}
                                            value={stone.stoneId}
                                            onChange={(val) => updateRow(index, 'stoneId', val)}
                                            placeholder="Select Stone"
                                            className="h-8 text-xs"
                                        />
                                    </td>
                                    <td className="px-3 py-2">
                                        <input
                                            type="text"
                                            className="w-full px-2 py-1 rounded border border-slate-200 bg-slate-50 text-slate-500 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                                            value={stone.caratRange || '-'}
                                            readOnly
                                            placeholder="Range"
                                        />
                                    </td>
                                    <td className="px-3 py-2">
                                        <input
                                            type="number"
                                            className="w-full px-2 py-1 rounded border border-slate-200 bg-white text-slate-800 text-right text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                                            value={stone.pieces}
                                            onChange={(e) => updateRow(index, 'pieces', e.target.value)}
                                        />
                                    </td>
                                    <td className="px-3 py-2">
                                        <input
                                            type="number"
                                            className="w-full px-2 py-1 rounded border border-slate-200 bg-white text-slate-800 text-right text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                                            value={stone.weight}
                                            onChange={(e) => updateRow(index, 'weight', e.target.value)}
                                        />
                                    </td>
                                    <td className="px-3 py-2">
                                        <input
                                            type="number"
                                            className="w-full px-2 py-1 rounded border border-slate-200 bg-white text-slate-800 text-right text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                                            value={stone.rate}
                                            onChange={(e) => updateRow(index, 'rate', e.target.value)}
                                        />
                                    </td>
                                    <td className="px-3 py-2">
                                        <input
                                            type="number"
                                            className="w-full px-2 py-1 rounded border border-slate-200 bg-slate-50 text-slate-800 font-semibold text-right text-xs focus:outline-none"
                                            value={stone.amount}
                                            readOnly
                                        />
                                    </td>
                                    <td className="px-3 py-2">
                                        <input
                                            type="text"
                                            className="w-full px-2 py-1 rounded border border-slate-200 bg-white text-slate-800 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                                            value={stone.description}
                                            onChange={(e) => updateRow(index, 'description', e.target.value)}
                                            placeholder="e.g. Center"
                                        />
                                    </td>
                                    <td className="px-3 py-2 text-center">
                                        <button
                                            onClick={() => removeRow(index)}
                                            className="text-red-500 hover:text-red-700 p-1 rounded hover:bg-red-50"
                                        >
                                            <FiTrash2 />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                            {stones.length === 0 && (
                                <tr>
                                    <td colSpan="8" className="text-center py-4 text-slate-400 italic">
                                        No stones added. Click "Add Stone" to begin.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                        <tfoot className="bg-slate-50 font-bold text-slate-700">
                            <tr>
                                <td className="px-3 py-2 text-right" colSpan="2">Total:</td>
                                <td className="px-3 py-2 text-right">{totalPieces}</td>
                                <td className="px-3 py-2 text-right">{totalWt.toFixed(3)}</td>
                                <td colSpan="1"></td>
                                <td className="px-3 py-2 text-right">₹ {totalAmt.toFixed(2)}</td>
                                <td colSpan="2"></td>
                            </tr>
                        </tfoot>
                    </table>

                    <button
                        onClick={addRow}
                        className="mt-3 flex items-center gap-2 font-semibold text-sm hover:opacity-80 transition-opacity"
                        style={{ color: theme.primaryColor }}
                    >
                        <FiPlus /> Add Stone
                    </button>
                </div>

                <div className="p-4 border-t border-gray-100 flex justify-end gap-3 bg-slate-50 rounded-b-xl">
                    <button onClick={onClose} className="btn btn-secondary text-sm">Cancel</button>
                    <button
                        onClick={handleSave}
                        className="btn text-white text-sm flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-all hover:opacity-90 shadow-sm"
                        style={{ backgroundColor: theme.primaryColor }}
                    >
                        <FiCheck /> Confirm & Apply
                    </button>
                </div>
            </div>
        </div>
    );
}
