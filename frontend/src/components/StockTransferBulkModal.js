import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { FiX, FiSearch, FiFilter, FiCheck, FiChevronRight, FiLoader } from 'react-icons/fi';
import { FaBarcode } from 'react-icons/fa';
import api from '@/lib/api';
import { useTheme } from '@/context/ThemeContext';

export default function StockTransferBulkModal({ isOpen, onClose, onConfirm, branchId, excludeBarcodes = [] }) {
    const { theme } = useTheme();
    const [items, setItems] = useState([]);
    const [selected, setSelected] = useState(new Set());
    const [loading, setLoading] = useState(false);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(1);
    const [categories, setCategories] = useState([]);

    // Filters
    const [search, setSearch] = useState('');
    const [filterCategory, setFilterCategory] = useState('');
    const [filterPurity, setFilterPurity] = useState('');

    const PURITIES = ['24K', '22K', '21K', '18K', '14K', 'Silver', 'Platinum'];

    const fetchStock = useCallback(async () => {
        if (!branchId || !isOpen) return;
        setLoading(true);
        try {
            const { data } = await api.get('/transfers/bulk-stock', {
                params: { branchId, search, category: filterCategory, purity: filterPurity, page, limit: 40 }
            });
            setItems(data.items || []);
            setTotal(data.total || 0);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    }, [branchId, isOpen, search, filterCategory, filterPurity, page]);

    useEffect(() => {
        api.get('/categories').then(r => setCategories(r.data || [])).catch(() => { });
    }, []);

    useEffect(() => {
        if (isOpen) { setSelected(new Set()); setPage(1); fetchStock(); }
    }, [isOpen, search, filterCategory, filterPurity]);

    const toggleSelect = (barcodeNo) => {
        setSelected(prev => {
            const next = new Set(prev);
            next.has(barcodeNo) ? next.delete(barcodeNo) : next.add(barcodeNo);
            return next;
        });
    };

    const toggleAll = () => {
        const available = items.filter(i => !excludeBarcodes.includes(i.barcodeNo));
        if (selected.size === available.length) {
            setSelected(new Set());
        } else {
            setSelected(new Set(available.map(i => i.barcodeNo)));
        }
    };

    const handleConfirm = () => {
        const selectedItems = items.filter(i => selected.has(i.barcodeNo));
        onConfirm(selectedItems);
    };

    const selectedTotalWt = items
        .filter(i => selected.has(i.barcodeNo))
        .reduce((s, i) => s + parseFloat(i.grossWeight || 0), 0);

    if (!isOpen) return null;

    return createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
            {/* Backdrop */}
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />

            {/* Modal */}
            <div className="relative w-full max-w-5xl bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col" style={{ maxHeight: '90vh' }}>

                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
                    <div>
                        <h2 className="text-base font-black text-slate-800 tracking-tight">Bulk Stock Selection</h2>
                        <p className="text-[10px] text-slate-400 uppercase tracking-widest mt-0.5">Select multiple SKUs to add to transfer</p>
                    </div>
                    <button onClick={onClose} className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors">
                        <FiX size={18} />
                    </button>
                </div>

                {/* Filters */}
                <div className="px-6 py-3 border-b border-slate-100 bg-slate-50/50 flex flex-wrap gap-3 items-end">
                    <div className="relative flex-1 min-w-[200px]">
                        <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                        <input
                            className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-all"
                            placeholder="Search SKU, model, design code…"
                            value={search}
                            onChange={e => { setSearch(e.target.value); setPage(1); }}
                        />
                    </div>
                    <select
                        className="input py-2 text-xs w-40 font-bold"
                        value={filterCategory}
                        onChange={e => { setFilterCategory(e.target.value); setPage(1); }}
                    >
                        <option value="">All Categories</option>
                        {categories.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
                    </select>
                    <select
                        className="input py-2 text-xs w-32 font-bold"
                        value={filterPurity}
                        onChange={e => { setFilterPurity(e.target.value); setPage(1); }}
                    >
                        <option value="">All Purities</option>
                        {PURITIES.map(p => <option key={p}>{p}</option>)}
                    </select>
                    <button onClick={fetchStock} className="px-3 py-2 rounded-xl bg-slate-100 text-slate-600 text-[10px] font-black uppercase tracking-wider hover:bg-slate-200 transition-colors flex items-center gap-1">
                        {loading ? <FiLoader className="animate-spin" size={12} /> : <FiFilter size={12} />}
                        Filter
                    </button>
                </div>

                {/* Table */}
                <div className="flex-1 overflow-y-auto">
                    <table className="w-full text-sm">
                        <thead className="sticky top-0 bg-slate-50 z-10">
                            <tr className="border-b border-slate-200">
                                <th className="py-3 px-4 text-left w-10">
                                    <input
                                        type="checkbox"
                                        checked={selected.size > 0 && selected.size === items.filter(i => !excludeBarcodes.includes(i.barcodeNo)).length}
                                        onChange={toggleAll}
                                        className="w-3.5 h-3.5 rounded"
                                    />
                                </th>
                                {['SKU / Model', 'Category', 'Purity', 'Gr.Wt', 'Net.Wt', 'St.Wt', 'Cost'].map(h => (
                                    <th key={h} className="py-3 px-3 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest whitespace-nowrap">{h}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                            {loading ? (
                                <tr>
                                    <td colSpan={8} className="py-16 text-center">
                                        <FiLoader className="animate-spin mx-auto text-slate-300" size={28} />
                                        <p className="text-xs text-slate-400 mt-2">Loading stock…</p>
                                    </td>
                                </tr>
                            ) : items.length === 0 ? (
                                <tr>
                                    <td colSpan={8} className="py-16 text-center text-slate-300">
                                        <FaBarcode className="mx-auto mb-2" size={36} />
                                        <p className="text-sm font-bold">No stock found</p>
                                        <p className="text-xs">Try adjusting the filters</p>
                                    </td>
                                </tr>
                            ) : items.map(item => {
                                const isExcluded = excludeBarcodes.includes(item.barcodeNo);
                                const isChecked = selected.has(item.barcodeNo);
                                return (
                                    <tr
                                        key={item.barcodeNo}
                                        onClick={() => !isExcluded && toggleSelect(item.barcodeNo)}
                                        className={`transition-colors ${isExcluded ? 'opacity-40 cursor-not-allowed bg-slate-50' :
                                                isChecked ? 'bg-primary/5 cursor-pointer' : 'hover:bg-slate-50/50 cursor-pointer'
                                            }`}
                                    >
                                        <td className="py-3 px-4">
                                            <div className={`w-4 h-4 rounded border-2 flex items-center justify-center transition-all ${isChecked ? 'border-primary bg-primary' : 'border-slate-300'
                                                }`} style={isChecked ? { borderColor: theme.primaryColor, backgroundColor: theme.primaryColor } : {}}>
                                                {isChecked && <FiCheck size={10} className="text-white stroke-[3]" />}
                                            </div>
                                        </td>
                                        <td className="py-3 px-3">
                                            <div className="flex flex-col">
                                                <span className="font-mono text-[11px] font-black text-slate-700 tracking-tighter">{item.barcodeNo}</span>
                                                <span className="text-xs font-bold text-slate-600">{item.modelName}</span>
                                                {item.designCode && <span className="text-[9px] text-slate-400 uppercase">{item.designCode}</span>}
                                            </div>
                                        </td>
                                        <td className="py-3 px-3 text-xs text-slate-600">{item.categoryName || '-'}</td>
                                        <td className="py-3 px-3">
                                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black" style={{ backgroundColor: `${theme.primaryColor}15`, color: theme.primaryColor }}>
                                                {item.purity || '-'}
                                            </span>
                                        </td>
                                        <td className="py-3 px-3 text-xs font-bold text-right text-slate-700">{parseFloat(item.grossWeight || 0).toFixed(3)}g</td>
                                        <td className="py-3 px-3 text-xs text-right text-slate-600">{parseFloat(item.netWeight || 0).toFixed(3)}g</td>
                                        <td className="py-3 px-3 text-xs text-right text-slate-500">{parseFloat(item.stoneWeight || 0).toFixed(3)}g</td>
                                        <td className="py-3 px-3 text-xs font-black text-right text-slate-800">
                                            ₹{parseFloat(item.purchaseCost || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>

                {/* Footer */}
                <div className="border-t border-slate-200 px-6 py-4 bg-slate-50 flex items-center justify-between">
                    <div className="flex items-center gap-4 text-xs text-slate-600">
                        <span><b className="text-slate-800">{selected.size}</b> selected</span>
                        <span>/<b className="text-slate-800"> {total}</b> total</span>
                        {selected.size > 0 && <span>Total Gross Wt: <b className="text-slate-800">{selectedTotalWt.toFixed(3)}g</b></span>}
                    </div>
                    <div className="flex items-center gap-3">
                        <button onClick={onClose} className="px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider border border-slate-200 text-slate-600 hover:bg-slate-100 transition-colors">
                            Cancel
                        </button>
                        <button
                            onClick={handleConfirm}
                            disabled={selected.size === 0}
                            className="px-5 py-2 rounded-xl text-xs font-black uppercase tracking-wider text-white flex items-center gap-2 transition-all active:scale-95 disabled:opacity-40"
                            style={{ backgroundColor: theme.primaryColor }}
                        >
                            <FiCheck size={13} />
                            Add {selected.size > 0 ? `${selected.size} SKU${selected.size > 1 ? 's' : ''}` : 'Selected'}
                        </button>
                    </div>
                </div>
            </div>
        </div>,
        document.getElementById('portal-root') || document.body
    );
}
