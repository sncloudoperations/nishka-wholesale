const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '../frontend/src/pages/reports/stock-movement.js');
let code = fs.readFileSync(filePath, 'utf8');

// 1. handleExport rewrite
const oldHandleExport = `    const handleExport = () => {
        if (!reportData) return;
        const csvContent = [
            ['Date', 'Reference', 'Type', 'Party', 'In', 'Out', 'Balance'],
            ['Opening Balance', '', '', '', '', '', reportData.openingStock],
            ...filteredMovements.map(m => [
                new Date(m.date).toLocaleDateString(),
                m.reference,
                m.type,
                m.party,
                m.inQty,
                m.outQty,
                m.balance
            ])
        ].map(row => row.join(',')).join('\\n');`;

const newHandleExport = `    const handleExport = () => {
        if (!reportData) return;
        const csvContent = [
            ['Date', 'Reference', 'Type', 'Party', 'In Qty', 'In Wt', 'Out Qty', 'Out Wt', 'Balance Qty', 'Balance Wt'],
            ['Opening Balance', '', '', '', '', '', '', '', reportData.openingStock, reportData.openingWeight?.toFixed(3) || '0.000'],
            ...filteredMovements.map(m => [
                new Date(m.date).toLocaleDateString(),
                m.reference,
                m.type,
                m.party,
                m.inQty,
                m.inWt?.toFixed(3) || '0.000',
                m.outQty,
                m.outWt?.toFixed(3) || '0.000',
                m.balance,
                m.balanceWt?.toFixed(3) || '0.000'
            ])
        ].map(row => row.join(',')).join('\\n');`;

code = code.replace(oldHandleExport, newHandleExport);

// 2. Add total weights
code = code.replace(
    'const totalIn = filteredMovements.reduce((sum, m) => sum + m.inQty, 0);\n    const totalOut = filteredMovements.reduce((sum, m) => sum + m.outQty, 0);',
    'const totalIn = filteredMovements.reduce((sum, m) => sum + m.inQty, 0);\n    const totalInWt = filteredMovements.reduce((sum, m) => sum + (m.inWt || 0), 0);\n    const totalOut = filteredMovements.reduce((sum, m) => sum + m.outQty, 0);\n    const totalOutWt = filteredMovements.reduce((sum, m) => sum + (m.outWt || 0), 0);'
);

// 3. Update the 4 header cards
const oldCards = `<div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Opening Stock</p>
                        <h3 className="text-xl font-bold text-slate-800">{reportData.openingStock.toLocaleString()}</h3>
                    </div>
                    <div className="bg-emerald-50 p-4 rounded-xl border border-emerald-100 shadow-sm">
                        <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider mb-1">Total In (+)</p>
                        <h3 className="text-xl font-bold text-emerald-700">+{totalIn.toLocaleString()}</h3>
                    </div>
                    <div className="bg-red-50 p-4 rounded-xl border border-red-100 shadow-sm">
                        <p className="text-[10px] font-bold text-red-600 uppercase tracking-wider mb-1">Total Out (-)</p>
                        <h3 className="text-xl font-bold text-red-700">-{totalOut.toLocaleString()}</h3>
                    </div>
                    <div className="bg-slate-900 p-4 rounded-xl shadow-md text-white">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Closing Stock</p>
                        <h3 className="text-xl font-bold text-white">{reportData.closingStock.toLocaleString()}</h3>
                    </div>`;

const newCards = `<div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Opening Stock</p>
                        <div className="flex items-baseline gap-2">
                            <h3 className="text-xl font-bold text-slate-800">{reportData.openingStock.toLocaleString()}</h3>
                            <span className="text-sm font-semibold text-slate-500">{reportData.openingWeight?.toFixed(3)}g</span>
                        </div>
                    </div>
                    <div className="bg-emerald-50 p-4 rounded-xl border border-emerald-100 shadow-sm">
                        <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider mb-1">Total In (+)</p>
                        <div className="flex items-baseline gap-2">
                            <h3 className="text-xl font-bold text-emerald-700">+{totalIn.toLocaleString()}</h3>
                            <span className="text-sm font-semibold text-emerald-600">{totalInWt.toFixed(3)}g</span>
                        </div>
                    </div>
                    <div className="bg-red-50 p-4 rounded-xl border border-red-100 shadow-sm">
                        <p className="text-[10px] font-bold text-red-600 uppercase tracking-wider mb-1">Total Out (-)</p>
                        <div className="flex items-baseline gap-2">
                            <h3 className="text-xl font-bold text-red-700">-{totalOut.toLocaleString()}</h3>
                            <span className="text-sm font-semibold text-red-500">{totalOutWt.toFixed(3)}g</span>
                        </div>
                    </div>
                    <div className="bg-slate-900 p-4 rounded-xl shadow-md text-white">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Closing Stock</p>
                        <div className="flex items-baseline gap-2">
                            <h3 className="text-xl font-bold text-white">{reportData.closingStock.toLocaleString()}</h3>
                            <span className="text-sm font-semibold text-slate-300">{reportData.closingWeight?.toFixed(3)}g</span>
                        </div>
                    </div>`;

code = code.replace(oldCards, newCards);

// 4. Update table schema
const oldTable = `                            <thead>
                                <tr>
                                    <th style={{ width: '4%' }}>#</th>
                                    <th style={{ width: '12%' }}>Date</th>
                                    <th style={{ width: '15%' }}>Reference</th>
                                    <th style={{ width: '15%' }}>Type</th>
                                    <th style={{ width: '25%' }}>Party/Details</th>
                                    <th style={{ width: '10%' }} className="text-center">In</th>
                                    <th style={{ width: '10%' }} className="text-center">Out</th>
                                    <th style={{ width: '10%' }} className="text-right">Balance</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr className="bg-slate-50/50 font-bold text-slate-600">
                                    <td colSpan={7} className="text-sm py-2 px-6 italic">Opening Balance as on {startDate}</td>
                                    <td className="text-right font-black text-slate-800 pr-4">{reportData.openingStock.toLocaleString()}</td>
                                </tr>
                                {filteredMovements.length === 0 ? (
                                    <tr>
                                        <td colSpan="8" className="text-center py-8 text-slate-400 italic">
                                            No movement transactions found
                                        </td>
                                    </tr>
                                ) : (
                                    filteredMovements.map((move, index) => (
                                        <tr key={index}>
                                            <td className="text-slate-500">{index + 1}</td>
                                            <td className="text-xs font-medium text-slate-600">
                                                {new Date(move.date).toLocaleDateString()}
                                            </td>
                                            <td>
                                                <span className="font-bold text-slate-700 text-xs text-primary" style={{ color: theme.primaryColor }}>
                                                    #{move.reference}
                                                </span>
                                            </td>
                                            <td>
                                                <span className={\`px-2 py-0.5 rounded text-[10px] font-bold uppercase \${move.inQty > 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                                                    }\`}>
                                                    {move.type}
                                                </span>
                                            </td>
                                            <td className="text-xs font-semibold text-slate-700">
                                                {move.party || '-'}
                                            </td>
                                            <td className="text-center font-bold text-emerald-600 text-xs tabular-nums">
                                                {move.inQty > 0 ? \`+\${move.inQty.toLocaleString()}\` : '-'}
                                            </td>
                                            <td className="text-center font-bold text-red-500 text-xs tabular-nums">
                                                {move.outQty > 0 ? \`-\${move.outQty.toLocaleString()}\` : '-'}
                                            </td>
                                            <td className="text-right font-black text-slate-900 tabular-nums pr-4">
                                                {move.balance.toLocaleString()}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>`;

const newTable = `                            <thead>
                                <tr>
                                    <th style={{ width: '4%' }} rowSpan="2">#</th>
                                    <th style={{ width: '10%' }} rowSpan="2">Date</th>
                                    <th style={{ width: '14%' }} rowSpan="2">Reference</th>
                                    <th style={{ width: '12%' }} rowSpan="2">Type</th>
                                    <th style={{ width: '18%' }} rowSpan="2">Party/Details</th>
                                    <th style={{ width: '14%' }} colSpan="2" className="text-center text-emerald-700 bg-emerald-50/50 border-l border-emerald-100">In (+)</th>
                                    <th style={{ width: '14%' }} colSpan="2" className="text-center text-red-700 bg-red-50/50 border-l border-red-100">Out (-)</th>
                                    <th style={{ width: '14%' }} colSpan="2" className="text-center border-l border-slate-200">Balance</th>
                                </tr>
                                <tr className="text-xs">
                                    <th className="text-center bg-emerald-50/50 border-l border-emerald-100">Qty</th>
                                    <th className="text-center bg-emerald-50/50">Wt (g)</th>
                                    <th className="text-center bg-red-50/50 border-l border-red-100">Qty</th>
                                    <th className="text-center bg-red-50/50">Wt (g)</th>
                                    <th className="text-center border-l border-slate-200">Qty</th>
                                    <th className="text-right pr-4">Wt (g)</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr className="bg-slate-50/80 font-bold text-slate-600 border-b-2 border-slate-200">
                                    <td colSpan={5} className="text-sm py-3 px-6 italic text-right border-r border-slate-200">Opening Balance as on {startDate}</td>
                                    <td colSpan={2} className="text-center border-r border-slate-200 bg-slate-100/50">-</td>
                                    <td colSpan={2} className="text-center border-r border-slate-200 bg-slate-100/50">-</td>
                                    <td className="text-center font-black text-slate-800 text-[13px]">{reportData.openingStock.toLocaleString()}</td>
                                    <td className="text-right font-black text-slate-800 pr-4 text-[13px]">{reportData.openingWeight?.toFixed(3) || '0.000'}</td>
                                </tr>
                                {filteredMovements.length === 0 ? (
                                    <tr>
                                        <td colSpan="11" className="text-center py-8 text-slate-400 italic">
                                            No movement transactions found
                                        </td>
                                    </tr>
                                ) : (
                                    filteredMovements.map((move, index) => (
                                        <tr key={index} className="hover:bg-slate-50/50 transaction-row">
                                            <td className="text-slate-500">{index + 1}</td>
                                            <td className="text-[11px] font-medium text-slate-600 tracking-tight">
                                                {new Date(move.date).toLocaleDateString()}
                                            </td>
                                            <td>
                                                <span className="font-bold text-slate-700 text-xs text-primary" style={{ color: theme.primaryColor }}>
                                                    #{move.reference}
                                                </span>
                                            </td>
                                            <td>
                                                <span className={\`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase \${move.inQty > 0 || move.inWt > 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                                                    }\`}>
                                                    {move.type}
                                                </span>
                                            </td>
                                            <td className="text-[11px] font-semibold text-slate-700 truncate max-w-[150px]" title={move.party || '-'}>
                                                {move.party || '-'}
                                            </td>
                                            <td className="text-center font-bold text-emerald-600 text-[11px] tabular-nums bg-emerald-50/10 border-l border-slate-100">
                                                {move.inQty > 0 ? \`+\${move.inQty.toLocaleString()}\` : '-'}
                                            </td>
                                            <td className="text-center font-bold text-emerald-600 text-[11px] tabular-nums bg-emerald-50/10">
                                                {move.inWt > 0 ? \`+\${move.inWt.toFixed(3)}\` : '-'}
                                            </td>
                                            <td className="text-center font-bold text-red-500 text-[11px] tabular-nums bg-red-50/10 border-l border-slate-100">
                                                {move.outQty > 0 ? \`-\${move.outQty.toLocaleString()}\` : '-'}
                                            </td>
                                            <td className="text-center font-bold text-red-500 text-[11px] tabular-nums bg-red-50/10">
                                                {move.outWt > 0 ? \`-\${move.outWt.toFixed(3)}\` : '-'}
                                            </td>
                                            <td className="text-center font-black text-slate-800 text-[12px] tabular-nums border-l border-slate-200">
                                                {move.balance.toLocaleString()}
                                            </td>
                                            <td className="text-right font-black text-slate-800 text-[12px] tabular-nums pr-4">
                                                {move.balanceWt?.toFixed(3) || '0.000'}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>`;

code = code.replace(oldTable, newTable);

// 5. Update Summary Footer
const oldFooter = `                    <div className="bg-slate-50 border-t border-slate-300 px-6 py-4 flex justify-between items-center">
                        <div className="text-sm text-slate-600">
                            Showing <span className="font-semibold">{filteredMovements.length}</span> transactions
                        </div>
                        <div className="flex gap-8 text-[13px]">
                            <div className="flex flex-col items-center">
                                <span className="text-[10px] font-bold text-slate-400 uppercase">Movement In</span>
                                <span className="font-bold text-emerald-600">+{totalIn.toLocaleString()}</span>
                            </div>
                            <div className="flex flex-col items-center">
                                <span className="text-[10px] font-bold text-slate-400 uppercase">Movement Out</span>
                                <span className="font-bold text-red-500">-{totalOut.toLocaleString()}</span>
                            </div>
                            <div className="flex flex-col items-end">
                                <span className="text-[10px] font-bold text-slate-400 uppercase">Net Closing</span>
                                <span className="font-black text-slate-900 text-base" style={{ color: theme.primaryColor }}>
                                    {reportData.closingStock.toLocaleString()}
                                </span>
                            </div>
                        </div>
                    </div>`;

const newFooter = `                    <div className="bg-slate-50 border-t border-slate-300 px-6 py-4 flex justify-between items-center">
                        <div className="text-sm text-slate-600">
                            Showing <span className="font-semibold">{filteredMovements.length}</span> transactions
                        </div>
                        <div className="flex gap-8 text-[13px]">
                            <div className="flex gap-4">
                                <div className="flex flex-col items-center">
                                    <span className="text-[10px] font-bold text-slate-400 uppercase">Movement In Qty</span>
                                    <span className="font-bold text-emerald-600">+{totalIn.toLocaleString()}</span>
                                </div>
                                <div className="flex flex-col items-center border-l pl-4 border-slate-200">
                                    <span className="text-[10px] font-bold text-slate-400 uppercase">Movement In Wt</span>
                                    <span className="font-bold text-emerald-600">+{totalInWt.toFixed(3)}g</span>
                                </div>
                            </div>
                            
                            <div className="flex gap-4 border-l px-4 border-slate-200">
                                <div className="flex flex-col items-center">
                                    <span className="text-[10px] font-bold text-slate-400 uppercase">Movement Out Qty</span>
                                    <span className="font-bold text-red-500">-{totalOut.toLocaleString()}</span>
                                </div>
                                <div className="flex flex-col items-center border-l pl-4 border-slate-200">
                                    <span className="text-[10px] font-bold text-slate-400 uppercase">Movement Out Wt</span>
                                    <span className="font-bold text-red-500">-{totalOutWt.toFixed(3)}g</span>
                                </div>
                            </div>

                            <div className="flex gap-4 border-l pl-4 border-slate-300">
                                <div className="flex flex-col items-end">
                                    <span className="text-[10px] font-bold text-slate-500 uppercase">Closing Qty</span>
                                    <span className="font-black text-slate-900 text-[15px]">
                                        {reportData.closingStock.toLocaleString()}
                                    </span>
                                </div>
                                <div className="flex flex-col items-end">
                                    <span className="text-[10px] font-bold text-slate-500 uppercase">Closing Weight</span>
                                    <span className="font-black text-slate-900 text-[15px]" style={{ color: theme.primaryColor }}>
                                        {reportData.closingWeight?.toFixed(3) || '0.000'} g
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>`;

code = code.replace(oldFooter, newFooter);

fs.writeFileSync(filePath, code);
console.log('Frontend Stock Movement Register patched successfully.');
