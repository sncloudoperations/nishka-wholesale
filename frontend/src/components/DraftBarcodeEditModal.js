import { useState, useEffect } from 'react';
import { FiX, FiCheck, FiPackage, FiTrash, FiPlus } from 'react-icons/fi';
import { toast } from 'react-toastify';

export default function DraftBarcodeEditModal({ isOpen, onClose, draft, onSave }) {
    const [editForm, setEditForm] = useState(null);

    useEffect(() => {
        if (isOpen && draft) {
            setEditForm({
                ...draft,
                touch: draft.touch || '',
                stoneCharge: draft.stoneCharge || '',
                priceSpec: draft.priceSpec || '',
                stones: (draft.stones || []).map(s => ({ ...s }))
            });
        }
    }, [isOpen, draft]);

    if (!isOpen || !editForm) return null;

    const handleUpdate = () => {
        // Validation can be added here
        if (!editForm.grossWeight || editForm.grossWeight <= 0) {
            return toast.error("Gross weight must be greater than 0");
        }
        onSave(editForm);
        onClose();
    };

    const handleStoneChange = (idx, field, value) => {
        const ns = [...editForm.stones];
        ns[idx][field] = value;
        if (field === 'rate' || field === 'weight') {
             ns[idx].amount = (parseFloat(ns[idx].rate) || 0) * (parseFloat(ns[idx].weight) || 0);
        }
        setEditForm({ ...editForm, stones: ns });
    };

    const addStone = () => {
        setEditForm({
            ...editForm,
            stones: [...editForm.stones, { stoneName: 'New Stone', pieces: 1, weight: 0, rate: 0, amount: 0, unit: 'CT' }]
        });
    };

    const removeStone = (idx) => {
        const ns = editForm.stones.filter((_, i) => i !== idx);
        setEditForm({ ...editForm, stones: ns });
    };

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60] backdrop-blur-sm p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 flex flex-col max-h-[90vh]">
                {/* Header */}
                <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                    <div>
                        <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                            <FiPackage className="text-primary" />
                            Edit Draft Barcode
                        </h3>
                        {editForm.barcodeNo && (
                            <p className="text-xs text-slate-500 font-medium mt-0.5">
                                SKU: <span className="font-mono text-slate-700 bg-slate-200 px-1.5 py-0.5 rounded">{editForm.barcodeNo}</span>
                            </p>
                        )}
                    </div>
                    <div className="flex items-center gap-2">
                        <button onClick={onClose} className="text-xs font-bold text-slate-500 hover:text-slate-700 px-3 py-1.5 rounded hover:bg-slate-100 transition-colors">
                            Cancel
                        </button>
                        <button onClick={handleUpdate} className="text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 px-3 py-1.5 rounded flex items-center gap-1 transition-colors shadow-sm">
                            <FiCheck size={14} /> Update
                        </button>
                    </div>
                </div>

                {/* Body */}
                <div className="p-6 overflow-y-auto space-y-6 flex-grow">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                         <div>
                             <label className="text-xs font-bold text-slate-500 uppercase tracking-widest block mb-1">Gross Weight</label>
                             <input type="number" step="0.001" className="input text-right font-black" value={editForm.grossWeight} onChange={e => setEditForm({...editForm, grossWeight: e.target.value})} />
                         </div>
                         <div>
                             <label className="text-xs font-bold text-slate-500 uppercase tracking-widest block mb-1">Net Weight</label>
                             <input type="number" step="0.001" className="input text-right font-black text-rose-600" value={editForm.netWeight} onChange={e => setEditForm({...editForm, netWeight: e.target.value})} />
                         </div>
                         <div>
                             <label className="text-xs font-bold text-slate-500 uppercase tracking-widest block mb-1">Stone Weight</label>
                             <input type="number" step="0.001" className="input text-right font-black" value={editForm.stoneWeight} onChange={e => setEditForm({...editForm, stoneWeight: e.target.value})} />
                         </div>
                         <div>
                             <label className="text-xs font-bold text-slate-500 uppercase tracking-widest block mb-1">Stone Charge</label>
                             <input type="number" step="0.01" className="input text-right font-black" value={editForm.stoneCharge} onChange={e => setEditForm({...editForm, stoneCharge: e.target.value})} />
                         </div>
                         <div>
                             <label className="text-xs font-bold text-slate-500 uppercase tracking-widest block mb-1">Touch (%)</label>
                             <input type="number" step="0.01" className="input text-right font-black text-indigo-600" value={editForm.touch} onChange={e => setEditForm({...editForm, touch: e.target.value})} />
                         </div>
                         <div>
                             <label className="text-xs font-bold text-slate-500 uppercase tracking-widest block mb-1">Price Spec</label>
                             <input type="text" className="input font-bold" value={editForm.priceSpec} onChange={e => setEditForm({...editForm, priceSpec: e.target.value})} placeholder="e.g. Standard" />
                         </div>
                    </div>

                    {/* Stones */}
                    <div className="border border-slate-200 rounded-xl overflow-hidden mt-6">
                        <div className="bg-slate-50 px-4 py-2 border-b border-slate-200 flex justify-between items-center">
                            <span className="text-xs font-black uppercase tracking-widest text-slate-500">Stones</span>
                            <button onClick={addStone} className="text-[10px] font-black uppercase text-primary hover:bg-primary/10 px-2 py-1 rounded transition-colors flex items-center gap-1">
                                <FiPlus /> Add Stone
                            </button>
                        </div>
                         <div className="overflow-x-auto">
                            <table className="w-full text-[11px] text-left">
                                <thead className="bg-slate-50/50 text-slate-500 uppercase text-[9px] font-black tracking-wider">
                                    <tr>
                                        <th className="px-3 py-2">Stone Name</th>
                                        <th className="px-3 py-2 text-center w-16">Pcs</th>
                                        <th className="px-3 py-2 text-right w-20">Weight</th>
                                        <th className="px-3 py-2 text-right w-24">Rate</th>
                                        <th className="px-3 py-2 text-right w-24">Amount</th>
                                        <th className="px-3 py-2 text-center w-10"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {editForm.stones.length > 0 ? editForm.stones.map((s, idx) => (
                                        <tr key={idx} className="hover:bg-slate-50/80 transition-colors">
                                            <td className="px-3 py-2">
                                                <input className="w-full bg-transparent font-bold text-slate-700 outline-none border-b border-dashed border-slate-300 focus:border-primary" value={s.stoneName || ''} onChange={e => handleStoneChange(idx, 'stoneName', e.target.value)} />
                                            </td>
                                            <td className="px-3 py-2">
                                                <input type="number" className="w-full bg-transparent text-center font-medium text-slate-500 outline-none border-b border-dashed border-slate-300 focus:border-primary" value={s.pieces} onChange={e => handleStoneChange(idx, 'pieces', parseInt(e.target.value) || 0)} />
                                            </td>
                                            <td className="px-3 py-2 flex items-center justify-end">
                                                <input type="number" step="0.001" className="w-16 bg-transparent text-right font-black text-slate-800 outline-none border-b border-dashed border-slate-300 focus:border-primary" value={s.weight} onChange={e => handleStoneChange(idx, 'weight', e.target.value)} />
                                            </td>
                                            <td className="px-3 py-2">
                                                <input type="number" className="w-full bg-transparent text-right text-slate-500 outline-none border-b border-dashed border-slate-300 focus:border-primary" value={s.rate} onChange={e => handleStoneChange(idx, 'rate', e.target.value)} />
                                            </td>
                                            <td className="px-3 py-2">
                                                <input type="number" className="w-full bg-transparent text-right font-black text-teal-600 outline-none border-b border-dashed border-slate-300 focus:border-primary" value={s.amount} onChange={e => handleStoneChange(idx, 'amount', e.target.value)} />
                                            </td>
                                            <td className="px-3 py-2 text-center">
                                                <button onClick={() => removeStone(idx)} className="text-slate-300 hover:text-rose-500 transition-colors"><FiTrash size={14} /></button>
                                            </td>
                                        </tr>
                                    )) : (
                                        <tr>
                                            <td colSpan={6} className="px-3 py-6 text-center text-[10px] text-slate-400 font-medium italic">No stones added</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
