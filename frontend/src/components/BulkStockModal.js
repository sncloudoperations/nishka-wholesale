import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { FiX, FiSearch, FiCheck, FiFilter, FiBox, FiLayers, FiGrid } from 'react-icons/fi';
import { toast } from 'react-toastify';

export default function BulkStockModal({ isOpen, onClose, onConfirm, title, branchId }) {
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(false);
    const [selectedIds, setSelectedIds] = useState([]);
    const [filters, setFilters] = useState({
        categoryId: '',
        purity: '',
        searchTerm: ''
    });
    const [categories, setCategories] = useState([]);

    useEffect(() => {
        if (isOpen) {
            fetchCategories();
            fetchStock();
        }
    }, [isOpen, branchId, filters.categoryId, filters.purity]);

    const fetchCategories = async () => {
        try {
            const { data } = await api.get('/categories');
            setCategories(data);
        } catch (err) {
            console.error(err);
        }
    };

    const fetchStock = async () => {
        try {
            setLoading(true);
            const params = {
                branchId,
                categoryId: filters.categoryId,
                purity: filters.purity,
                status: 'Approved' // Only show available stock
            };

            const { data } = await api.get('/barcodes/search', { params });
            // Filter by search term on client side for snappier feel
            const filtered = data.filter(item =>
                (item.barcodeNo || item.barcode || '').toLowerCase().includes(filters.searchTerm.toLowerCase()) ||
                (item.productName || '').toLowerCase().includes(filters.searchTerm.toLowerCase())
            );
            setItems(filtered);
        } catch (err) {
            toast.error('Failed to load stock');
        } finally {
            setLoading(false);
        }
    };

    const toggleSelect = (id) => {
        setSelectedIds(prev =>
            prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
        );
    };

    const handleSelectAll = () => {
        if (selectedIds.length === items.length) {
            setSelectedIds([]);
        } else {
            setSelectedIds(items.map(i => i.id));
        }
    };

    const handleConfirm = () => {
        const selectedItems = items.filter(i => selectedIds.includes(i.id));
        onConfirm(selectedItems);
        setSelectedIds([]);
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
            <div className="bg-white rounded-3xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
                {/* Header */}
                <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                    <div>
                        <h2 className="text-xl font-black text-slate-800 tracking-tight flex items-center gap-2">
                            <FiGrid className="text-primary" /> {title || 'Bulk Stock Selection'}
                        </h2>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">
                            Select multiple items for transfer
                        </p>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-slate-200 rounded-full transition-colors text-slate-400">
                        <FiX size={24} />
                    </button>
                </div>

                {/* Filters */}
                <div className="p-4 bg-white border-b border-slate-50 grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div className="relative">
                        <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            className="input w-full pl-10 h-10 text-xs"
                            placeholder="Search SKU or Name..."
                            value={filters.searchTerm}
                            onChange={e => setFilters(prev => ({ ...prev, searchTerm: e.target.value }))}
                        />
                    </div>
                    <select
                        className="input h-10 text-xs"
                        value={filters.categoryId}
                        onChange={e => setFilters(prev => ({ ...prev, categoryId: e.target.value }))}
                    >
                        <option value="">All Categories</option>
                        {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                    <select
                        className="input h-10 text-xs"
                        value={filters.purity}
                        onChange={e => setFilters(prev => ({ ...prev, purity: e.target.value }))}
                    >
                        <option value="">All Purities</option>
                        <option value="24K">24K</option>
                        <option value="22K">22K</option>
                        <option value="18K">18K</option>
                    </select>
                    <div className="flex items-center gap-2">
                        <button
                            onClick={fetchStock}
                            className="flex-1 h-10 bg-slate-100 text-slate-600 rounded-xl font-bold text-xs flex items-center justify-center gap-2 hover:bg-slate-200 transition-all"
                        >
                            <FiFilter /> APPLY
                        </button>
                    </div>
                </div>

                {/* Table Content */}
                <div className="flex-1 overflow-y-auto custom-scrollbar p-2">
                    {loading ? (
                        <div className="flex flex-col items-center justify-center py-20 animate-pulse">
                            <FiBox size={48} className="text-slate-200 mb-4" />
                            <p className="text-slate-400 font-bold text-xs uppercase tracking-widest">Loading Inventory...</p>
                        </div>
                    ) : (
                        <table className="w-full text-sm">
                            <thead className="sticky top-0 bg-white z-10">
                                <tr className="text-left text-slate-400 font-black uppercase text-[10px] tracking-widest border-b border-slate-100">
                                    <th className="p-4">
                                        <button
                                            onClick={handleSelectAll}
                                            className={`w-5 h-5 rounded border flex items-center justify-center transition-all ${selectedIds.length === items.length && items.length > 0 ? 'bg-primary border-primary text-white' : 'border-slate-300 bg-white'}`}
                                        >
                                            {selectedIds.length === items.length && items.length > 0 && <FiCheck size={12} strokeWidth={4} />}
                                        </button>
                                    </th>
                                    <th className="p-4">Item Details</th>
                                    <th className="p-4">Category</th>
                                    <th className="p-4">Purity</th>
                                    <th className="p-4">Weight</th>
                                    <th className="p-4 text-right">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50 uppercase font-medium text-slate-600">
                                {items.map(item => (
                                    <tr
                                        key={item.id}
                                        onClick={() => toggleSelect(item.id)}
                                        className={`hover:bg-slate-50/80 cursor-pointer transition-colors ${selectedIds.includes(item.id) ? 'bg-indigo-50/30' : ''}`}
                                    >
                                        <td className="p-4">
                                            <div className={`w-5 h-5 rounded border flex items-center justify-center transition-all ${selectedIds.includes(item.id) ? 'bg-primary border-primary text-white' : 'border-slate-200 bg-white'}`}>
                                                {selectedIds.includes(item.id) && <FiCheck size={12} strokeWidth={4} />}
                                            </div>
                                        </td>
                                        <td className="p-4">
                                            <div className="flex flex-col">
                                                <span className="font-black text-slate-800 text-xs tracking-tight">{item.productName}</span>
                                                <span className="text-[10px] font-mono text-slate-400 tracking-tighter">{item.barcode}</span>
                                            </div>
                                        </td>
                                        <td className="p-4 text-[11px] font-bold text-slate-500">{item.category}</td>
                                        <td className="p-4">
                                            <span className="px-2 py-0.5 bg-primary-light/20 text-primary rounded-full text-[10px] font-black">
                                                {item.purity}
                                            </span>
                                        </td>
                                        <td className="p-4 text-xs font-black text-slate-700">{item.grossWeight || 0}g</td>
                                        <td className="p-4 text-right">
                                            <span className="text-[10px] font-bold px-2 py-0.5 bg-green-50 text-green-600 rounded-lg">
                                                STOCK
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                                {items.length === 0 && (
                                    <tr>
                                        <td colSpan="6" className="p-20 text-center">
                                            <FiLayers size={40} className="mx-auto mb-4 text-slate-200" />
                                            <p className="text-slate-400 font-bold text-xs uppercase tracking-widest italic">No items found matching filters</p>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    )}
                </div>

                {/* Footer */}
                <div className="p-6 border-t border-slate-100 bg-slate-50/80 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <div className="px-4 py-2 bg-white rounded-2xl border border-slate-200 shadow-sm">
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-0.5">Selected Items</span>
                            <span className="text-lg font-black text-primary">{selectedIds.length}</span>
                        </div>
                        <div className="px-4 py-2 bg-white rounded-2xl border border-slate-200 shadow-sm">
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-0.5">Total Weight</span>
                            <span className="text-lg font-black text-slate-700">
                                {items.filter(i => selectedIds.includes(i.id)).reduce((sum, i) => sum + (i.grossWeight || 0), 0).toFixed(3)}g
                            </span>
                        </div>
                    </div>
                    <div className="flex gap-3">
                        <button onClick={onClose} className="px-6 py-3 font-bold text-xs uppercase tracking-wider text-slate-500 hover:bg-white rounded-xl transition-all">
                            Cancel
                        </button>
                        <button
                            onClick={handleConfirm}
                            disabled={selectedIds.length === 0}
                            className="px-10 py-3 bg-primary text-white font-black rounded-2xl shadow-xl shadow-primary/20 hover:bg-primary-dark transition-all active:scale-95 disabled:opacity-50 disabled:grayscale"
                        >
                            ADD TO LIST
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
