import React from 'react';

const LiveTotalPanel = ({ totals }) => {
    // totals: { qty, weight, netWeight, pureWeight, metalValue, mc, taxable, tax, grandTotal, paid, balance }

    return (
        <div className="bg-gray-800 text-white p-4 rounded-lg shadow-lg flex flex-col h-full justify-between">
            <div>
                <h3 className="text-xl font-bold border-b border-gray-600 pb-2 mb-4">Summary</h3>

                <div className="space-y-3">
                    <Row label="Total Qty" value={totals.qty} />
                    <Row label="Gross Wt" value={totals.grossWeight?.toFixed(3)} unit="g" />
                    <Row label="Net Wt" value={totals.netWeight?.toFixed(3)} unit="g" />
                    <div className="border-t border-gray-700 my-2"></div>
                    <Row label="Pure Wt" value={totals.pureWeight?.toFixed(3)} unit="g" highlight />
                    <Row label="Taxable Amt" value={totals.taxableAmount?.toFixed(2)} />
                    <Row label="GST Amount" value={totals.taxAmount?.toFixed(2)} />
                </div>
            </div>

            <div className="mt-6 pt-4 border-t border-gray-600">
                <div className="flex justify-between items-center mb-2">
                    <span className="text-lg">Grand Total</span>
                    <span className="text-3xl font-bold text-green-400">₹ {Math.round(totals.grandTotal || 0).toLocaleString()}</span>
                </div>

                <div className="grid grid-cols-2 gap-4 mt-4">
                    <div>
                        <label className="text-xs text-gray-400 block">Paid Amount</label>
                        <div className="text-xl font-semibold">₹ {totals.paidAmount?.toFixed(2)}</div>
                    </div>
                    <div className="text-right">
                        <label className="text-xs text-gray-400 block">Balance</label>
                        <div className={`text-xl font-semibold ${totals.balance > 0 ? 'text-red-400' : 'text-gray-300'}`}>
                            ₹ {totals.balance?.toFixed(2)}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

const Row = ({ label, value, unit, highlight }) => (
    <div className={`flex justify-between items-center ${highlight ? 'text-yellow-400 font-medium' : 'text-gray-300'}`}>
        <span>{label}</span>
        <span>{value} {unit && <span className="text-xs text-gray-500 ml-1">{unit}</span>}</span>
    </div>
);

export default LiveTotalPanel;
