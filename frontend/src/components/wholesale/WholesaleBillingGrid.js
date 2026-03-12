import React, { useState, useEffect, useRef } from 'react';
import { FaTrash, FaPlus } from 'react-icons/fa';

const WholesaleBillingGrid = ({ items, setItems, onCalculate, onOpenBulkModal }) => {
    // Refs for keyboard navigation
    const gridRef = useRef(null);

    const handleKeyDown = (e, index, field) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            if (index === items.length - 1) {
                addItem();
            } else {
                // Move to next row same field? Or next field?
                // Usually Enter -> Next logical field.
            }
        }
        // Arrow keys Logic (Up/Down)
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            focusCell(index + 1, field);
        }
        if (e.key === 'ArrowUp') {
            e.preventDefault();
            focusCell(index - 1, field);
        }
    };

    const focusCell = (index, field) => {
        const el = document.getElementById(`cell-${index}-${field}`);
        if (el) el.focus();
    };

    const handleChange = (index, field, value) => {
        const newItems = [...items];
        newItems[index] = { ...newItems[index], [field]: value };
        setItems(newItems);
    };

    const handleBlur = (index) => {
        // Trigger calculation on blur of critical fields
        onCalculate(items);
    };

    const addItem = () => {
        setItems([...items, {
            barcode: '',
            qty: 1,
            grossWeight: 0,
            stoneWeightPS: 0,
            stoneWeightCS: 0,
            netWeight: 0, // Auto
            purity: '916',
            metalRate: 0, // Default?
            wastagePercent: 0,
            makingChargeRate: 0,
            makingChargeType: 'PER_GRAM',
            discountPercent: 0,
            taxPercent: 3 // Default text
        }]);
        // Focus new row after render?
        setTimeout(() => focusCell(items.length, 'barcode'), 50);
    };

    const removeItem = (index) => {
        const newItems = items.filter((_, i) => i !== index);
        setItems(newItems);
        onCalculate(newItems);
    };

    return (
        <div className="overflow-x-auto border rounded bg-white shadow-sm">
            <table className="w-full text-sm border-collapse">
                <thead className="bg-gray-100 sticky top-0 z-10">
                    <tr>
                        <th className="p-2 border text-left w-10">#</th>
                        <th className="p-2 border text-left w-32">Barcode/Item</th>
                        <th className="p-2 border text-right w-16">Qty</th>
                        <th className="p-2 border text-right w-20">G.Wt</th>
                        <th className="p-2 border text-right w-20">St.Wt</th>
                        <th className="p-2 border text-right w-20">N.Wt</th>
                        <th className="p-2 border text-right w-16">Purity</th>
                        <th className="p-2 border text-right w-20">Rate</th>
                        <th className="p-2 border text-right w-16">VA%</th>
                        <th className="p-2 border text-right w-20">MC</th>
                        <th className="p-2 border text-right w-24">Taxable</th>
                        <th className="p-2 border text-right w-16">Tax%</th>
                        <th className="p-2 border text-right w-24">Total</th>
                        <th className="p-2 border text-center w-10">Act</th>
                    </tr>
                </thead>
                <tbody>
                    {/* Trigger Row */}
                    <tr 
                        className="bg-blue-50/50 hover:bg-blue-50 cursor-pointer transition-colors border-b"
                        onClick={onOpenBulkModal}
                    >
                        <td colSpan={14} className="p-2 px-4">
                            <div className="flex items-center gap-2 text-blue-600">
                                <FaPlus size={10} />
                                <span className="text-[10px] font-black uppercase tracking-widest">Add Item / From Stock</span>
                                <span className="ml-auto text-[9px] font-bold opacity-50 italic">Click to open entry modal</span>
                            </div>
                        </td>
                    </tr>
                    {items.map((item, index) => (
                        <tr key={index} className="hover:bg-gray-50 h-8">
                            <td className="p-0 border text-center text-gray-500 text-xs">{index + 1}</td>

                            {/* Barcode / Item */}
                            <td className="p-0 border">
                                <input
                                    id={`cell-${index}-barcode`}
                                    className="w-full h-full px-2 border-none focus:ring-1 focus:ring-blue-500 outline-none bg-transparent"
                                    value={item.barcode || ''}
                                    onChange={(e) => handleChange(index, 'barcode', e.target.value)}
                                    onKeyDown={(e) => handleKeyDown(e, index, 'barcode')}
                                    placeholder="Scan/Type"
                                />
                            </td>

                            {/* Qty */}
                            <td className="p-0 border">
                                <input
                                    type="number"
                                    id={`cell-${index}-qty`}
                                    className="w-full h-full px-2 text-right border-none focus:ring-1 focus:ring-blue-500 outline-none bg-transparent"
                                    value={item.qty}
                                    onChange={(e) => handleChange(index, 'qty', parseFloat(e.target.value) || 0)}
                                    onBlur={() => handleBlur(index)}
                                    onKeyDown={(e) => handleKeyDown(e, index, 'qty')}
                                />
                            </td>

                            {/* Gross Weight */}
                            <td className="p-0 border">
                                <input
                                    type="number"
                                    step="0.001"
                                    id={`cell-${index}-grossWeight`}
                                    className="w-full h-full px-2 text-right border-none focus:ring-1 focus:ring-blue-500 outline-none bg-transparent"
                                    value={item.grossWeight}
                                    onChange={(e) => handleChange(index, 'grossWeight', parseFloat(e.target.value) || 0)}
                                    onBlur={() => handleBlur(index)}
                                    onKeyDown={(e) => handleKeyDown(e, index, 'grossWeight')}
                                />
                            </td>

                            {/* Stone Weight */}
                            <td className="p-0 border">
                                <input
                                    type="number"
                                    step="0.001"
                                    id={`cell-${index}-stoneWeightPS`}
                                    className="w-full h-full px-2 text-right border-none focus:ring-1 focus:ring-blue-500 outline-none bg-transparent"
                                    value={item.stoneWeightPS}
                                    onChange={(e) => handleChange(index, 'stoneWeightPS', parseFloat(e.target.value) || 0)}
                                    onBlur={() => handleBlur(index)}
                                    onKeyDown={(e) => handleKeyDown(e, index, 'stoneWeightPS')}
                                />
                            </td>

                            {/* Net Weight */}
                            <td className="p-0 border bg-gray-50 text-right px-2 flex items-center justify-end h-8">
                                {item.netWeight?.toFixed(3)}
                            </td>

                            {/* Purity */}
                            <td className="p-0 border">
                                <input
                                    id={`cell-${index}-purity`}
                                    className="w-full h-full px-2 text-right border-none focus:ring-1 focus:ring-blue-500 outline-none bg-transparent"
                                    value={item.purity}
                                    onChange={(e) => handleChange(index, 'purity', e.target.value)}
                                    onKeyDown={(e) => handleKeyDown(e, index, 'purity')}
                                />
                            </td>

                            {/* Metal Rate */}
                            <td className="p-0 border">
                                <input
                                    type="number"
                                    id={`cell-${index}-metalRate`}
                                    className="w-full h-full px-2 text-right border-none focus:ring-1 focus:ring-blue-500 outline-none bg-transparent"
                                    value={item.metalRate}
                                    onChange={(e) => handleChange(index, 'metalRate', parseFloat(e.target.value) || 0)}
                                    onBlur={() => handleBlur(index)}
                                    onKeyDown={(e) => handleKeyDown(e, index, 'metalRate')}
                                />
                            </td>

                            {/* VA % */}
                            <td className="p-0 border">
                                <input
                                    type="number"
                                    step="0.01"
                                    id={`cell-${index}-wastagePercent`}
                                    className="w-full h-full px-2 text-right border-none focus:ring-1 focus:ring-blue-500 outline-none bg-transparent"
                                    value={item.wastagePercent}
                                    onChange={(e) => handleChange(index, 'wastagePercent', parseFloat(e.target.value) || 0)}
                                    onBlur={() => handleBlur(index)}
                                    onKeyDown={(e) => handleKeyDown(e, index, 'wastagePercent')}
                                />
                            </td>

                            {/* Making Charge */}
                            <td className="p-0 border">
                                <input
                                    type="number"
                                    id={`cell-${index}-makingChargeRate`}
                                    className="w-full h-full px-2 text-right border-none focus:ring-1 focus:ring-blue-500 outline-none bg-transparent"
                                    value={item.makingChargeRate}
                                    onChange={(e) => handleChange(index, 'makingChargeRate', parseFloat(e.target.value) || 0)}
                                    onBlur={() => handleBlur(index)}
                                    onKeyDown={(e) => handleKeyDown(e, index, 'makingChargeRate')}
                                />
                            </td>

                            {/* Taxable Amount */}
                            <td className="p-0 border bg-gray-50 text-right px-2 flex items-center justify-end h-8">
                                {item.taxableAmount?.toFixed(2)}
                            </td>

                            {/* Tax % */}
                            <td className="p-0 border">
                                <input
                                    type="number"
                                    step="0.1"
                                    id={`cell-${index}-taxPercent`}
                                    className="w-full h-full px-2 text-right border-none focus:ring-1 focus:ring-blue-500 outline-none bg-transparent"
                                    value={item.taxPercent}
                                    onChange={(e) => handleChange(index, 'taxPercent', parseFloat(e.target.value) || 0)}
                                    onBlur={() => handleBlur(index)}
                                    onKeyDown={(e) => handleKeyDown(e, index, 'taxPercent')}
                                />
                            </td>

                            {/* Final Amount */}
                            <td className="p-0 border bg-gray-50 text-right px-2 font-medium flex items-center justify-end h-8">
                                {item.finalAmount?.toFixed(2)}
                            </td>

                            {/* Actions */}
                            <td className="p-0 border text-center">
                                <button
                                    onClick={() => removeItem(index)}
                                    className="text-red-500 hover:text-red-700 w-full h-full flex items-center justify-center"
                                    tabIndex={-1}
                                >
                                    <FaTrash size={12} />
                                </button>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>

            <div className="p-2">
                <button
                    onClick={addItem}
                    className="flex items-center gap-2 text-blue-600 hover:bg-blue-50 px-3 py-1 rounded"
                >
                    <FaPlus size={12} /> Add Row (Enter)
                </button>
            </div>
        </div>
    );
};

export default WholesaleBillingGrid;
