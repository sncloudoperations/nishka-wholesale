import React, { useRef, useEffect } from 'react';

const BillingGrid = ({
    items,
    onItemChange,
    onAddRow,
    onRemoveRow,
    products, // List of products for search
    skuRef // External ref to focus scanner
}) => {

    // Refs for keyboard navigation: [rowIndex][colIndex]
    const inputs = useRef([]);

    // Ensure inputs array matches items length
    useEffect(() => {
        inputs.current = inputs.current.slice(0, items.length);
    }, [items]);

    const handleKeyDown = (e, rowIndex, colIndex) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            // Move to next cell
            const nextCol = colIndex + 1;
            // Define max columns (approx 10 inputs)
            if (nextCol < 10) {
                if (inputs.current[rowIndex] && inputs.current[rowIndex][nextCol]) {
                    inputs.current[rowIndex][nextCol].focus();
                }
            } else {
                // Last column, add row
                onAddRow();
                // Focus will be handled by useEffect in parent or here? 
                // Better to let parent handle adding, then we focus new row 0th index?
                // For now, let's just trigger add.
            }
        }
        // Arrow keys logic can be added here
    };

    return (
        <div className="overflow-x-auto bg-white shadow-md rounded-lg mb-4" style={{ minHeight: '400px' }}>
            <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                    <tr>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-40">SKU / Product</th>
                        <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase tracking-wider w-16">Qty</th>
                        <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">G.Wt</th>
                        <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">St.Wt</th>
                        <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">N.Wt</th>
                        <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Prd T%</th>
                        <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Sale T%</th>
                        <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Pure Wt</th>
                        <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Rate</th>
                        <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">MC</th>
                        <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Amount</th>
                        <th className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Action</th>
                    </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                    {items.map((item, index) => {
                        // Initialize refs for this row
                        if (!inputs.current[index]) inputs.current[index] = [];

                        return (
                            <tr key={index} className={index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                                {/* 0. Scan/Search */}
                                <td className="px-2 py-1">
                                    <input
                                        ref={el => inputs.current[index][0] = el}
                                        type="text"
                                        value={item.productName || ''}
                                        onChange={(e) => onItemChange(index, 'productName', e.target.value)}
                                        onKeyDown={(e) => handleKeyDown(e, index, 0)}
                                        className="w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                                        placeholder="Scan/Type"
                                        autoFocus={index === items.length - 1} // Auto focus new row
                                    />
                                </td>

                                {/* 1. SKU (Display or fallback) - Merged with Product Name for now? 
                                    Let's keep separate column if needed, but for 'Scan SKU OR Enter Product', it's one field.
                                    Actually, the requirement says "Scan SKU OR manually enter product".
                                    Let's assume column 0 is the main entry.
                                    Column 1: Product Name Readonly/Display?
                                */}
                                <td className="px-2 py-1">
                                    <span className="text-xs text-gray-600">{item.sku || '-'}</span>
                                </td>

                                {/* 2. Qty */}
                                <td className="px-2 py-1">
                                    <input
                                        ref={el => inputs.current[index][1] = el}
                                        type="number"
                                        value={item.quantity}
                                        onChange={(e) => onItemChange(index, 'quantity', e.target.value)}
                                        onKeyDown={(e) => handleKeyDown(e, index, 1)}
                                        className="w-full text-right border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                                    />
                                </td>

                                {/* 3. Gross Weight */}
                                <td className="px-2 py-1">
                                    <input
                                        ref={el => inputs.current[index][2] = el}
                                        type="number"
                                        step="0.001"
                                        value={item.grossWeight}
                                        onChange={(e) => onItemChange(index, 'grossWeight', e.target.value)}
                                        onKeyDown={(e) => handleKeyDown(e, index, 2)}
                                        className="w-full text-right border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                                    />
                                </td>

                                {/* 4. Stone Weight */}
                                <td className="px-2 py-1">
                                    <input
                                        ref={el => inputs.current[index][3] = el}
                                        type="number"
                                        step="0.001"
                                        value={item.stoneWeight}
                                        onChange={(e) => onItemChange(index, 'stoneWeight', e.target.value)}
                                        onKeyDown={(e) => handleKeyDown(e, index, 3)}
                                        className="w-full text-right border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                                    />
                                </td>

                                {/* 5. Net Weight (Read Only) */}
                                <td className="px-2 py-1 text-right font-medium">
                                    {item.netWeight?.toFixed(3)}
                                </td>

                                {/* 6. Product Touch */}
                                <td className="px-2 py-1">
                                    <input
                                        ref={el => inputs.current[index][4] = el}
                                        type="number"
                                        step="0.01"
                                        value={item.productTouch}
                                        onChange={(e) => onItemChange(index, 'productTouch', e.target.value)}
                                        onKeyDown={(e) => handleKeyDown(e, index, 4)}
                                        className="w-full text-right border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                                    />
                                </td>

                                {/* 7. Sales Touch */}
                                <td className="px-2 py-1">
                                    <input
                                        ref={el => inputs.current[index][5] = el}
                                        type="number"
                                        step="0.01"
                                        value={item.salesTouch}
                                        onChange={(e) => onItemChange(index, 'salesTouch', e.target.value)}
                                        onKeyDown={(e) => handleKeyDown(e, index, 5)}
                                        className="w-full text-right border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                                    />
                                </td>

                                {/* 8. Pure Weight (Read Only) */}
                                <td className="px-2 py-1 text-right text-xs">
                                    {item.pureWeight?.toFixed(3)}
                                </td>

                                {/* 9. Metal Rate (Read Only) */}
                                <td className="px-2 py-1 text-right text-xs">
                                    {item.metalRate?.toFixed(2)}
                                </td>

                                {/* 10. Making Charge */}
                                <td className="px-2 py-1">
                                    <input
                                        ref={el => inputs.current[index][6] = el}
                                        type="number"
                                        value={item.makingCharge}
                                        onChange={(e) => onItemChange(index, 'makingCharge', e.target.value)}
                                        onKeyDown={(e) => handleKeyDown(e, index, 6)}
                                        className="w-full text-right border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                                    />
                                </td>

                                {/* 12. Final Amount (Read Only) */}
                                <td className="px-2 py-1 text-right font-bold text-gray-900">
                                    {item.finalAmount?.toFixed(2)}
                                </td>

                                {/* Action */}
                                <td className="px-2 py-1 text-center">
                                    <button
                                        onClick={() => onRemoveRow(index)}
                                        className="text-red-600 hover:text-red-900"
                                        tabIndex={-1}
                                    >
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                        </svg>
                                    </button>
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>

            {/* Empty State / Add Button */}
            <div className="p-4 border-t border-gray-200">
                <button
                    onClick={onAddRow}
                    className="w-full py-2 border-2 border-dashed border-gray-300 text-gray-500 rounded hover:border-indigo-500 hover:text-indigo-500"
                >
                    + Add New Line (or press Enter on last cell)
                </button>
            </div>
        </div>
    );
};

export default BillingGrid;
