import React, { useState, useMemo } from 'react';
import { FaTimes, FaCheck, FaChevronDown, FaChevronUp, FaSearch, FaBarcode } from 'react-icons/fa';
import { useTheme } from '@/context/ThemeContext';

export default function InvoiceItemsModal({ isOpen, onClose, invoice, onAddItems }) {
    const { theme } = useTheme();
    const [selectedItems, setSelectedItems] = useState(new Set());
    const [expandedRows, setExpandedRows] = useState(new Set());
    const [searchTerm, setSearchTerm] = useState('');

    // Filter Items
    const filteredItems = useMemo(() => {
        if (!invoice?.items) return [];
        if (!searchTerm) return invoice.items;
        const lowSearch = searchTerm.toLowerCase();
        return invoice.items.filter(item => {
            const barcode = invoice.barcodes?.find(b => b.productId === item.productId)?.barcodeNo || '';
            return (
                item.product?.name?.toLowerCase()?.includes(lowSearch) ||
                barcode.toLowerCase().includes(lowSearch)
            );
        });
    }, [invoice?.items, invoice?.barcodes, searchTerm]);

    const toggleItem = (id) => {
        const newSet = new Set(selectedItems);
        if (newSet.has(id)) newSet.delete(id);
        else newSet.add(id);
        setSelectedItems(newSet);
    };

    const toggleExpand = (id, e) => {
        e.stopPropagation();
        const newSet = new Set(expandedRows);
        if (newSet.has(id)) newSet.delete(id);
        else newSet.add(id);
        setExpandedRows(newSet);
    };

    const handleAdd = () => {
        const itemsToReturn = invoice.items.filter(item => selectedItems.has(item.id)).map(item => {
            const barcodeObj = invoice.barcodes?.find(b => b.productId === item.productId && b.grossWeight.toString() === item.grossWeight.toString()) ||
                invoice.barcodes?.find(b => b.productId === item.productId);
            return {
                ...item,
                barcodeNo: barcodeObj?.barcodeNo || item.product?.barcode
            };
        });
        onAddItems(itemsToReturn);
        setSelectedItems(new Set());
        setExpandedRows(new Set());
        setSearchTerm('');
        onClose();
    };

    if (!isOpen || !invoice) return null;

    const primaryColor = theme?.primaryColor || '#3b82f6';
    const primaryLight = `${primaryColor}15`;

    return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[90vh]">
                {/* Header */}
                <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
                    <div>
                        <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                            Invoice: <span style={{ color: primaryColor }}>{invoice.invoiceNumber}</span>
                        </h3>
                        <p className="text-xs text-gray-500 mt-0.5">
                            Select items to return from this invoice
                        </p>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-gray-200 rounded-full transition-colors font-bold">
                        <FaTimes className="text-gray-400" />
                    </button>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-auto p-4 flex flex-col gap-4">
                    {/* Invoice Info & Search */}
                    <div className="flex gap-4 items-start">
                        <div className="flex-1 grid grid-cols-2 gap-3">
                            <div className="p-3 rounded-lg border" style={{ backgroundColor: primaryLight, borderColor: `${primaryColor}30` }}>
                                <span className="block text-[10px] uppercase font-bold tracking-wider opacity-60" style={{ color: primaryColor }}>Customer</span>
                                <span className="text-sm font-bold" style={{ color: primaryColor }}>{invoice.customer?.name || 'Walk-in'}</span>
                            </div>
                            <div className="p-3 bg-gray-50 rounded-lg border border-gray-100">
                                <span className="block text-[10px] uppercase font-bold text-gray-400 tracking-wider">Date</span>
                                <span className="text-sm font-bold text-gray-700">{new Date(invoice.saleDate).toLocaleDateString()}</span>
                            </div>
                        </div>
                        <div className="w-64 relative">
                            <input
                                type="text"
                                placeholder="Filter items by name or SKU..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="w-full pl-8 pr-3 py-2 text-xs border border-gray-200 rounded-lg outline-none focus:ring-1 transition-all"
                                style={{ focusColor: primaryColor }}
                            />
                            <FaSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" size={12} />
                        </div>
                    </div>

                    <div className="border rounded-lg overflow-hidden border-gray-200">
                        <table className="w-full text-xs text-left border-separate border-spacing-0">
                            <thead className="bg-gray-50 sticky top-0 z-10 shadow-sm">
                                <tr className="border-b border-gray-200">
                                    <th className="p-2.5 w-8"></th>
                                    <th className="p-2.5 w-10 text-center"></th>
                                    <th className="p-2.5">Item Name</th>
                                    <th className="p-2.5 text-right">G.Wt</th>
                                    <th className="p-2.5 text-right">Amount</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {filteredItems.map((item) => {
                                    // Try to find the specific barcode for this item from invoice.barcodes
                                    // If there are multiple SaleItems of same product, this might be tricky, 
                                    // but usually POS transactions have unique line items for barcoded goods.
                                    const barcodeObj = invoice.barcodes?.find(b => b.productId === item.productId && b.grossWeight.toString() === item.grossWeight.toString()) ||
                                        invoice.barcodes?.find(b => b.productId === item.productId);
                                    const skuValue = barcodeObj?.barcodeNo || 'NO-SKU';

                                    return (
                                        <React.Fragment key={item.id}>
                                            <tr
                                                className={`hover:bg-blue-50/30 cursor-pointer transition-colors ${selectedItems.has(item.id) ? 'bg-blue-50/50' : ''}`}
                                                onClick={() => toggleItem(item.id)}
                                            >
                                                <td className="p-2.5 text-center text-gray-300 hover:text-blue-600" onClick={(e) => toggleExpand(item.id, e)}>
                                                    {expandedRows.has(item.id) ? <FaChevronUp size={10} /> : <FaChevronDown size={10} />}
                                                </td>
                                                <td className="p-2.5 text-center">
                                                    <div
                                                        className={`w-5 h-5 rounded border flex items-center justify-center transition-all ${selectedItems.has(item.id)
                                                            ? 'shadow-sm'
                                                            : 'border-gray-200 bg-white hover:border-blue-400'
                                                            }`}
                                                        style={{
                                                            backgroundColor: selectedItems.has(item.id) ? primaryColor : 'white',
                                                            borderColor: selectedItems.has(item.id) ? primaryColor : undefined
                                                        }}
                                                    >
                                                        {selectedItems.has(item.id) && <FaCheck size={10} className="text-white" />}
                                                    </div>
                                                </td>
                                                <td className="p-2.5">
                                                    <div className="font-bold text-gray-800">{item.product?.name}</div>
                                                    <div className="text-[10px] text-gray-400 flex items-center gap-1 font-mono">
                                                        <FaBarcode size={8} /> {skuValue}
                                                    </div>
                                                </td>
                                                <td className="p-2.5 text-right font-mono text-gray-600">{Number(item.grossWeight).toFixed(3)}</td>
                                                <td className="p-2.5 text-right font-bold text-gray-800">₹{Number(item.total).toFixed(0)}</td>
                                            </tr>
                                            {/* Expanded Details */}
                                            {expandedRows.has(item.id) && (
                                                <tr className="bg-gray-50/50 shadow-inner">
                                                    <td colSpan="5" className="px-10 py-3">
                                                        <div className="grid grid-cols-4 gap-y-3 gap-x-6 text-[11px] font-mono text-gray-500">
                                                            <div className="flex justify-between border-b border-gray-100 pb-1">
                                                                <span>Rate:</span>
                                                                <span className="text-gray-900 font-bold">₹{Number(item.metalRate).toFixed(0)}</span>
                                                            </div>
                                                            <div className="flex justify-between border-b border-gray-100 pb-1">
                                                                <span>Touch:</span>
                                                                <span className="font-bold" style={{ color: primaryColor }}>{item.salesTouch || item.purity || 0}</span>
                                                            </div>
                                                            <div className="flex justify-between border-b border-gray-100 pb-1">
                                                                <span>Tax ({item.taxRate}%):</span>
                                                                <span className="text-gray-900 font-bold">₹{Number(item.taxAmount).toFixed(2)}</span>
                                                            </div>
                                                            <div className="flex justify-between border-b border-gray-100 pb-1">
                                                                <span>St.Wt:</span>
                                                                <span className="text-gray-900 font-bold">{Number(item.stoneWeight).toFixed(3)}</span>
                                                            </div>

                                                            <div className="flex justify-between text-[10px]">
                                                                <span>Pure Wt:</span>
                                                                <span className="text-gray-700">{Number(item.pureWeight).toFixed(3)}</span>
                                                            </div>
                                                            <div className="flex justify-between text-[10px]">
                                                                <span>Prd Touch:</span>
                                                                <span className="text-gray-700">{item.productTouch || 0}</span>
                                                            </div>
                                                            <div className="flex justify-between text-[10px]">
                                                                <span>Making:</span>
                                                                <span className="text-gray-700">₹{Number(item.makingCharge).toFixed(0)}</span>
                                                            </div>
                                                            <div className="flex justify-between text-[10px]">
                                                                <span>St.Amt:</span>
                                                                <span className="text-gray-700">₹{Number(item.stoneCharges).toFixed(0)}</span>
                                                            </div>

                                                            <div className="col-span-4 mt-1 pt-2 border-t border-gray-200 flex justify-between items-center">
                                                                <span className="text-[10px] text-gray-400 italic font-sans flex items-center gap-1">
                                                                    <FaChevronDown size={8} /> Original sale calculations preserved
                                                                </span>
                                                                <div className="flex gap-4">
                                                                    <span className="text-gray-500 uppercase text-[9px] tracking-wider">Metal: <b className="text-gray-900 text-[11px]">₹{(Number(item.total) - Number(item.stoneCharges || 0)).toFixed(0)}</b></span>
                                                                    <span className="text-gray-500 uppercase text-[9px] tracking-wider">Total: <b className="text-[11px]" style={{ color: primaryColor }}>₹{(Number(item.total) + Number(item.taxAmount)).toFixed(0)}</b></span>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </td>
                                                </tr>
                                            )}
                                        </React.Fragment>
                                    );
                                })}
                                {filteredItems.length === 0 && (
                                    <tr>
                                        <td colSpan="5" className="p-10 text-center text-gray-400 italic">
                                            No items match your search.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Footer */}
                <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 flex items-center justify-between">
                    <div className="text-xs text-gray-500 font-medium">
                        {selectedItems.size} item(s) selected for return
                    </div>
                    <div className="flex gap-3">
                        <button
                            onClick={onClose}
                            className="px-4 py-2 text-sm font-bold text-gray-500 hover:text-gray-700 hover:bg-gray-200 rounded-lg transition-all"
                        >
                            Cancel
                        </button>
                        <button
                            disabled={selectedItems.size === 0}
                            onClick={handleAdd}
                            className={`px-6 py-2 text-sm font-bold rounded-lg shadow-sm transition-all flex items-center gap-2 ${selectedItems.size > 0
                                ? 'text-white'
                                : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                                }`}
                            style={{
                                backgroundColor: selectedItems.size > 0 ? primaryColor : undefined,
                                filter: selectedItems.size > 0 ? 'brightness(1.1)' : undefined
                            }}
                        >
                            <FaCheck /> Add to Return
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
