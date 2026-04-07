import { useState, useEffect } from 'react';
import { FiPlus, FiTrash2, FiX, FiCheck, FiLayout, FiActivity, FiLayers } from 'react-icons/fi';
import api from '@/lib/api';
import SearchableSelect from './SearchableSelect';
import { useTheme } from '@/context/ThemeContext';

export default function StoneSplitupModal({
    isOpen,
    onClose,
    onSave,
    initialStones = [],
    isReadOnly = false,
    purchaseStones = [],
    sessionUsedStones = [],
    isPurchaseEntry = false
}) {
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

    const addStoneRow = () => {
        if (isReadOnly) return;
        setStones([...stones, {
            stoneId: '',
            name: '',
            caratRange: '',
            pieces: 0,
            weight: 0,
            unit: 'ct',
            rate: 0, // Barcoding Rate
            purchaseStoneRate: 0,
            amount: 0, // Cost Amount (weight * purchaseStoneRate)
            barcodeStoneAmount: 0 // Display Amount (weight * rate)
        }]);
    };

    const removeStoneRow = (index) => {
        if (isReadOnly) return;
        setStones(stones.filter((_, i) => i !== index));
    };

    const updateStoneRow = (index, field, value) => {
        if (isReadOnly) return;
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

        // Auto-calculate amount and barcodeStoneAmount
        if (field === 'weight' || field === 'rate' || field === 'pieces' || field === 'stoneId' || field === 'unit' || field === 'purchaseStoneRate') {
            const weight = parseFloat(field === 'weight' ? value : row.weight) || 0;
            const barcodeRate = parseFloat(field === 'rate' ? value : row.rate) || 0;
            
            // Get purchase rate either from value or row (if edited) or master
            let purchaseRate;
            if (isPurchaseEntry && field === 'purchaseStoneRate') {
                purchaseRate = parseFloat(value) || 0;
            } else if (isPurchaseEntry) {
                purchaseRate = parseFloat(row.purchaseStoneRate) || 0;
            } else {
                // Get purchase rate from reference for other modules
                const pStone = purchaseStones.find(ps => ps.stoneId == row.stoneId);
                purchaseRate = pStone ? parseFloat(pStone.rate) : (stoneMasterList.find(s => s.id == row.stoneId)?.defaultRate || 0);
            }
            
            row.purchaseStoneRate = purchaseRate;
            row.amount = (weight * purchaseRate).toFixed(2);
            row.barcodeStoneAmount = (weight * barcodeRate).toFixed(2);
        }

        newStones[index] = row;
        setStones(newStones);
    };

    const handleSave = () => {
        if (isReadOnly) {
            onClose();
            return;
        }
        const validStones = stones.filter(s => s.stoneId && (parseFloat(s.weight) > 0 || parseFloat(s.amount) > 0));

        // Stone Balance Validation
        for (const s of validStones) {
            const pStone = purchaseStones.find(ps => ps.stoneId == s.stoneId);
            if (pStone) {
                const sessionUsed = sessionUsedStones.find(su => su.stoneId == s.stoneId) || { pieces: 0, weight: 0 };
                const remPieces = (pStone.balancePieces || 0) - sessionUsed.pieces;
                const remWeight = (pStone.balanceWeight || 0) - sessionUsed.weight;

                if (parseInt(s.pieces) > remPieces) {
                    alert(`Insufficient quantity for ${s.name}. Available: ${remPieces} PCS`);
                    return;
                }
                if (parseFloat(s.weight) > remWeight + 0.0001) {
                    alert(`Insufficient weight for ${s.name}. Available: ${remWeight.toFixed(3)} ${s.unit}`);
                    return;
                }
            }
        }

        // Aggregate Weight Validation (Total carats in splitup vs total carats in purchase line)
        if (purchaseStones.length > 0) {
            const purchaseTotalWt = purchaseStones.reduce((sum, ps) => sum + (parseFloat(ps.weight) || 0), 0);
            const splitupTotalWt = validStones.reduce((sum, s) => sum + (parseFloat(s.weight) || 0), 0);

            if (splitupTotalWt > purchaseTotalWt + 0.0001) {
                alert(`Total stone weight (${splitupTotalWt.toFixed(3)} ct) exceeds the purchase line limit (${purchaseTotalWt.toFixed(3)} ct).`);
                return;
            }
        }

        // Total weight logic: Convert Carats to Grams (1 ct = 0.2 g)
        const totalWeightGrams = validStones.reduce((sum, s) => {
            const wt = parseFloat(s.weight) || 0;
            return sum + (s.unit === 'ct' ? wt * 0.2 : wt);
        }, 0);

        const totalValue = validStones.reduce((sum, s) => sum + (parseFloat(s.amount) || 0), 0);
        const totalBarcodingValue = validStones.reduce((sum, s) => sum + (parseFloat(s.barcodeStoneAmount) || 0), 0);

        onSave(validStones, totalWeightGrams, totalValue, totalBarcodingValue);
        onClose();
    };

    if (!isOpen) return null;

    const totalPieces = stones.reduce((sum, s) => sum + (parseInt(s.pieces) || 0), 0);
    const totalWeight = stones.reduce((sum, s) => sum + (parseFloat(s.weight) || 0), 0);
    const totalAmount = stones.reduce((sum, s) => sum + (parseFloat(s.amount) || 0), 0);

    return (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity" onClick={onClose} />

            <div className={`relative z-10 bg-white rounded-3xl shadow-2xl w-full max-w-6xl max-h-[90vh] flex flex-col transition-all border border-slate-200/50 animate-in fade-in zoom-in-95 duration-300 overflow-hidden`}>

                {/* Header Section */}
                <div className="px-8 py-6 border-b border-slate-100 flex items-center justify-between bg-white">
                    <div className="flex items-center gap-5">
                        <div className="w-12 h-12 bg-primary/5 rounded-2xl text-primary flex items-center justify-center shadow-sm">
                            {isReadOnly ? <FiLayout size={24} /> : <FiLayers size={24} />}
                        </div>
                        <div>
                            <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                                {isReadOnly ? 'Stone Splitup Details' : 'Stone Breakdown'}
                            </h2>
                            <p className="text-xs text-slate-500 font-medium mt-0.5">
                                {isReadOnly ? 'Detailed review of associated stone assets' : 'Configure detailed stone weights, quantities and pricing'}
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

                {/* Purchase Reference Section */}
                {!isReadOnly && purchaseStones.length > 0 && (
                    <div className="px-8 py-4 bg-slate-50 border-b border-slate-100">
                        <div className="flex items-center gap-2 mb-3">
                            <FiActivity size={14} className="text-primary" />
                            <h3 className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">Purchase Stone Reference</h3>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                            {purchaseStones.map((ps, idx) => {
                                const stoneMaster = stoneMasterList.find(s => s.id == ps.stoneId);
                                const sessionUsed = sessionUsedStones.find(su => su.stoneId == ps.stoneId) || { pieces: 0, weight: 0 };
                                const availablePieces = (ps.balancePieces || 0) - sessionUsed.pieces;
                                const availableWeight = (ps.balanceWeight || 0) - sessionUsed.weight;

                                return (
                                    <div key={idx} className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm flex flex-col gap-1">
                                        <div className="flex justify-between items-start">
                                            <span className="text-xs font-bold text-slate-700">{stoneMaster?.name || 'Unknown'}</span>
                                            <span className="text-[10px] px-1.5 py-0.5 bg-slate-100 text-slate-500 rounded-md font-medium">#{ps.stoneId}</span>
                                        </div>
                                        <div className="grid grid-cols-2 gap-2 mt-1">
                                            <div className="flex flex-col">
                                                <span className="text-[9px] text-slate-400 font-bold uppercase">Qty Available</span>
                                                <span className="text-xs font-bold text-slate-900 tabular-nums">{availablePieces} PCS</span>
                                            </div>
                                            <div className="flex flex-col text-right">
                                                <span className="text-[9px] text-slate-400 font-bold uppercase">Weight Available</span>
                                                <span className="text-xs font-bold text-slate-900 tabular-nums">{availableWeight.toFixed(3)} ct</span>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* Main Content Area */}
                <div className="flex-1 overflow-auto p-8 bg-slate-50/20">
                    <div className="bg-white rounded-2xl border border-slate-200/60 shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-hidden">
                        <table className="w-full text-left border-collapse">
                            <thead className="bg-slate-50 border-b border-slate-100">
                                <tr>
                                    <th className="px-6 py-4 w-[18%] text-[11px] font-bold uppercase tracking-wider text-slate-400">Stone Type</th>
                                    <th className="px-6 py-4 w-[10%] text-[11px] font-bold uppercase tracking-wider text-slate-400">Range</th>
                                    <th className="px-6 py-4 w-[12%] text-center text-[11px] font-bold uppercase tracking-wider text-slate-400">Unit</th>
                                    <th className="px-6 py-4 w-[10%] text-right text-[11px] font-bold uppercase tracking-wider text-slate-400">Qty</th>
                                    <th className="px-6 py-4 w-[12%] text-right text-[11px] font-bold uppercase tracking-wider text-slate-400">Weight</th>
                                    <th className="px-6 py-4 w-[12%] text-right text-[11px] font-bold uppercase tracking-wider text-slate-400">P. Rate</th>
                                    {!isPurchaseEntry && (
                                        <>
                                            <th className="px-6 py-4 w-[12%] text-right text-[11px] font-bold uppercase tracking-wider text-slate-400">B. Rate</th>
                                            <th className="px-6 py-4 w-[14%] text-right text-[11px] font-bold uppercase tracking-wider text-slate-400">B. Amount</th>
                                        </>
                                    )}
                                    {!isReadOnly && <th className="px-4 w-12"></th>}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50">
                                {stones.map((stone, index) => {
                                    const pStone = stone.stoneId ? purchaseStones.find(ps => ps.stoneId == stone.stoneId) : null;
                                    const sessionUsed = pStone ? (sessionUsedStones.find(su => su.stoneId == stone.stoneId) || { pieces: 0, weight: 0 }) : { pieces: 0, weight: 0 };
                                    const availablePieces = pStone ? (pStone.balancePieces || 0) - sessionUsed.pieces : Infinity;
                                    const availableWeight = pStone ? (pStone.balanceWeight || 0) - sessionUsed.weight : Infinity;

                                    const isQtyHeavy = parseInt(stone.pieces) > availablePieces;
                                    const isWeightHeavy = parseFloat(stone.weight) > availableWeight + 0.0001;

                                    return (
                                        <tr key={index} className={`hover:bg-slate-50/50 transition-colors ${isQtyHeavy || isWeightHeavy ? 'bg-rose-50/20' : ''}`}>
                                            <td className="px-6 py-4">
                                                {isReadOnly ? (
                                                    <div className="flex flex-col">
                                                        <span className="text-sm font-semibold text-slate-900">
                                                            {stoneMasterList.find(s => s.id == stone.stoneId)?.name || 'Unknown Stone'}
                                                        </span>
                                                        <span className="text-[10px] text-slate-400 font-medium">Ref: {stone.stoneId || '-'}</span>
                                                    </div>
                                                ) : (
                                                    <div className="flex flex-col gap-1.5">
                                                        <SearchableSelect
                                                            options={stoneMasterList.map(s => ({ value: s.id, label: s.name }))}
                                                            value={stone.stoneId}
                                                            onChange={(val) => updateStoneRow(index, 'stoneId', val)}
                                                            placeholder="Choose Stone"
                                                            className={`h-10 border-slate-200 bg-white text-sm ${!stone.stoneId ? 'ring-1 ring-amber-400/30' : ''}`}
                                                            fixed={true}
                                                        />
                                                        {stone.stoneId && pStone ? (
                                                            <div className="flex items-center gap-2 pl-1">
                                                                <div className="flex items-center gap-1">
                                                                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter">AVL:</span>
                                                                    <span className={`text-[10px] font-black tabular-nums ${isQtyHeavy ? 'text-rose-500 animate-pulse' : 'text-emerald-500'}`}>
                                                                        {availablePieces} PCS
                                                                    </span>
                                                                </div>
                                                                <div className="w-px h-2 bg-slate-200" />
                                                                <span className={`text-[10px] font-black tabular-nums ${isWeightHeavy ? 'text-rose-500 animate-pulse' : 'text-emerald-500'}`}>
                                                                    {availableWeight.toFixed(3)} {stone.unit}
                                                                </span>
                                                            </div>
                                                        ) : (
                                                            stone.stoneId && (
                                                                <span className="text-[9px] text-amber-500 font-bold px-1 italic">
                                                                    Warning: Stone not in purchase line
                                                                </span>
                                                            )
                                                        )}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="h-10 flex items-center px-4 bg-slate-50/50 text-slate-500 text-xs font-semibold rounded-xl border border-slate-100">
                                                    {stone.caratRange || '-'}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex justify-center">
                                                    <div className="inline-flex p-1 bg-slate-100/80 rounded-xl gap-1 border border-slate-200/50">
                                                        {['ct', 'g'].map((u) => (
                                                            <button
                                                                key={u}
                                                                disabled={isReadOnly}
                                                                onClick={() => updateStoneRow(index, 'unit', u)}
                                                                className={`min-w-[32px] py-1 px-2 rounded-lg text-[10px] font-bold uppercase transition-all ${stone.unit === u
                                                                    ? 'bg-white text-primary shadow-sm'
                                                                    : 'text-slate-400 hover:text-slate-600'
                                                                    }`}
                                                            >
                                                                {u}
                                                            </button>
                                                        ))}
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <input
                                                    type="number"
                                                    readOnly={isReadOnly}
                                                    value={stone.pieces}
                                                    onChange={(e) => updateStoneRow(index, 'pieces', e.target.value)}
                                                    className={`w-full h-10 px-3 border rounded-xl text-right text-sm font-bold transition-all outline-none focus:ring-2 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none 
                                                        ${isQtyHeavy
                                                            ? 'border-rose-400 text-rose-600 bg-rose-50 focus:ring-rose-200'
                                                            : isReadOnly ? 'bg-slate-50 border-transparent text-slate-500' : 'bg-white border-slate-200 text-slate-900 focus:ring-primary/10 focus:border-primary'
                                                        }`}
                                                />
                                            </td>
                                            <td className="px-6 py-4">
                                                <input
                                                    type="number"
                                                    readOnly={isReadOnly}
                                                    value={stone.weight}
                                                    onChange={(e) => updateStoneRow(index, 'weight', e.target.value)}
                                                    className={`w-full h-10 px-3 border rounded-xl text-right text-sm font-bold transition-all outline-none focus:ring-2 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none 
                                                        ${isWeightHeavy
                                                            ? 'border-rose-400 text-rose-600 bg-rose-50 focus:ring-rose-200'
                                                            : isReadOnly ? 'bg-slate-50 border-transparent text-slate-500' : 'bg-white border-slate-200 text-slate-900 focus:ring-primary/10 focus:border-primary'
                                                        }`}
                                                />
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-right">
                                                <div className="flex flex-col items-end">
                                                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest leading-none mb-1">P. Rate</span>
                                                    {isPurchaseEntry ? (
                                                        <input
                                                            type="number"
                                                            className="w-24 bg-white border border-slate-200 rounded px-2 py-1 text-xs font-black text-right outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all tabular-nums text-slate-800"
                                                            value={stone.purchaseStoneRate}
                                                            onChange={(e) => updateStoneRow(index, 'purchaseStoneRate', e.target.value)}
                                                            disabled={isReadOnly}
                                                        />
                                                    ) : (
                                                        <div className="h-10 flex items-center justify-end px-3 bg-slate-50 border border-slate-100 rounded-xl text-slate-500 text-xs font-bold tabular-nums">
                                                            ₹{parseFloat(stone.purchaseStoneRate || 0).toFixed(2)}
                                                        </div>
                                                    )}
                                                </div>
                                            </td>
                                            {!isPurchaseEntry && (
                                                <>
                                                    <td className="px-6 py-4">
                                                        <input
                                                            type="number"
                                                            readOnly={isReadOnly}
                                                            value={stone.rate}
                                                            onChange={(e) => updateStoneRow(index, 'rate', e.target.value)}
                                                            className={`w-full h-10 px-3 border border-slate-200 rounded-xl text-right text-sm font-bold text-slate-900 transition-all outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${isReadOnly ? 'bg-slate-50 border-transparent text-slate-500' : 'bg-white'}`}
                                                        />
                                                    </td>
                                                    <td className="px-6 py-4 whitespace-nowrap text-right bg-slate-50/50">
                                                        <div className="flex flex-col items-end">
                                                            <span className="text-sm font-bold text-primary tabular-nums">
                                                                ₹{parseFloat(stone.barcodeStoneAmount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                                            </span>
                                                            <span className="text-[9px] text-slate-400 font-medium">
                                                                Cost: ₹{parseFloat(stone.amount || 0).toFixed(2)}
                                                            </span>
                                                        </div>
                                                    </td>
                                                </>
                                            )}
                                            {isPurchaseEntry && (
                                                <td className="px-6 py-4 whitespace-nowrap text-right bg-slate-50/50">
                                                    <div className="flex flex-col items-end">
                                                        <span className="text-[10px] text-primary/40 font-bold uppercase tracking-widest leading-none mb-1">Amount</span>
                                                        <span className="text-sm font-bold text-primary tabular-nums">
                                                            ₹{parseFloat(stone.amount || 0).toFixed(2)}
                                                        </span>
                                                    </div>
                                                </td>
                                            )}
                                            {!isReadOnly && (
                                                <td className="px-4 text-center">
                                                    <button
                                                        onClick={() => removeStoneRow(index)}
                                                        className="p-2 text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-xl transition-all"
                                                    >
                                                        <FiTrash2 size={16} />
                                                    </button>
                                                </td>
                                            )}
                                        </tr>
                                    );
                                })}
                                {stones.length === 0 && (
                                    <tr>
                                        <td colSpan={isReadOnly ? 7 : 8} className="py-20 text-center">
                                            <div className="flex flex-col items-center gap-4 opacity-50">
                                                <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center text-slate-300 border border-slate-100">
                                                    <FiLayers size={32} />
                                                </div>
                                                <div className="space-y-1">
                                                    <p className="text-sm font-bold text-slate-500">No stones added</p>
                                                    <p className="text-[10px] text-slate-400 font-medium">
                                                        {isReadOnly ? 'This line item has no stone data' : 'Add stones to split up the total weight'}
                                                    </p>
                                                </div>
                                            </div>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    {!isReadOnly && (
                        <div className="flex flex-col gap-4 mt-6">
                            <button
                                onClick={addStoneRow}
                                className="flex items-center gap-2 group px-6 py-3.5 bg-slate-50 border border-slate-200 border-dashed rounded-2xl text-slate-500 hover:text-primary hover:border-primary transition-all text-xs font-bold uppercase tracking-wider w-full justify-center"
                            >
                                <FiPlus className="group-hover:scale-110 transition-transform" />
                                Add Another Stone Row
                            </button>

                            {/* Total Purchase Stone Weight Check */}
                            {purchaseStones.length > 0 && (
                                <div className="p-4 bg-primary/5 rounded-2xl border border-primary/10 flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2 bg-primary/10 rounded-lg text-primary">
                                            <FiCheck size={14} />
                                        </div>
                                        <span className="text-[11px] font-bold text-slate-600 uppercase tracking-tight">Total Purchase Stone Weight:</span>
                                    </div>
                                    <div className="flex items-center gap-4">
                                        <span className={`text-[11px] font-black tabular-nums transition-colors ${(() => {
                                            const purchaseTotalWt = purchaseStones.reduce((sum, ps) => sum + (parseFloat(ps.weight) || 0), 0);
                                            return totalWeight > purchaseTotalWt + 0.0001 ? 'text-rose-600' : 'text-slate-900';
                                        })()}`}>
                                            Current: {totalWeight.toFixed(3)} ct / Max: {purchaseStones.reduce((sum, ps) => sum + (parseFloat(ps.weight) || 0), 0).toFixed(3)} ct
                                        </span>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* Footer Section */}
                <div className="px-8 py-6 border-t border-slate-100 bg-white flex items-center justify-between">
                    <div className="flex items-center gap-8">
                        <div>
                            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest leading-none mb-1.5">Total Quantity</p>
                            <p className="text-xl font-bold text-slate-900 tabular-nums">
                                {totalPieces} <span className="text-[10px] text-slate-400 font-medium uppercase ml-1">PCS</span>
                            </p>
                        </div>
                        <div className="w-px h-10 bg-slate-100" />
                        <div>
                            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest leading-none mb-1.5">Total Weight</p>
                            <p className={`text-xl font-bold tabular-nums transition-colors ${(() => {
                                const purchaseTotalWt = purchaseStones.reduce((sum, ps) => sum + (parseFloat(ps.weight) || 0), 0);
                                return purchaseStones.length > 0 && totalWeight > purchaseTotalWt + 0.0001 ? 'text-rose-600' : 'text-slate-900';
                            })()}`}>
                                {totalWeight.toFixed(3)} <span className="text-[10px] text-slate-400 font-medium uppercase ml-1">{stones[0]?.unit || 'ct'}</span>
                            </p>
                        </div>
                        <div className="w-px h-10 bg-slate-100" />
                        <div>
                             <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest leading-none mb-1.5">{isPurchaseEntry ? 'Aggregate Val (P)' : 'Aggregate Val (B)'}</p>
                             <p className="text-xl font-bold text-primary tabular-nums">
                                 <span className="text-sm mr-0.5 opacity-60">₹</span>
                                 {(isPurchaseEntry ? totalAmount : stones.reduce((sum, s) => sum + (parseFloat(s.barcodeStoneAmount) || 0), 0)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                             </p>
                             {!isPurchaseEntry && (
                                 <p className="text-[10px] text-slate-400 font-bold mt-1 tracking-tighter">
                                     Total Cost: ₹{totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                 </p>
                             )}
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
                                <FiCheck /> Save Splitup
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
