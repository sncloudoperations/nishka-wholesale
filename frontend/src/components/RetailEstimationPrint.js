import React from 'react';

const RetailEstimationPrint = React.forwardRef(({ estimate, company }, ref) => {
    if (!estimate || !company) return null;

    const { 
        saleDate, 
        customerName, 
        customer, 
        items = [], 
        subTotal = 0, 
        taxAmount = 0, 
        totalAmount = 0, 
        discountAmount = 0, 
        roundOffAmount = 0,
        paidAmount = 0,
        balanceAmount = 0,
        invoiceNumber,
        salesman
    } = estimate;

    // Derived values
    const totalQty = items.reduce((sum, item) => sum + (parseFloat(item.quantity) || 0), 0);
    const totalGrossWt = items.reduce((sum, item) => sum + (parseFloat(item.grossWeight) || 0), 0);
    const totalStoneWt = items.reduce((sum, item) => sum + (parseFloat(item.stoneWeight) || 0), 0);
    const totalNetWt = items.reduce((sum, item) => sum + (parseFloat(item.netWeight) || 0), 0);

    const separator = "--------------------------------"; // 32 chars for 80mm

    return (
        <div ref={ref} className="bg-white text-black font-mono text-[11px] leading-tight printable-thermal" style={{ width: '80mm', padding: '5mm', margin: '0 auto' }}>
            <style type="text/css" media="print">
                {`
                    @page { size: 80mm auto; margin: 0; }
                    body { margin: 0; padding: 0; background: white; -webkit-print-color-adjust: exact; }
                    .printable-thermal { width: 80mm !important; box-shadow: none !important; border: none !important; margin: 0 !important; }
                `}
            </style>

            {/* Header */}
            <div className="text-center space-y-1 mb-2">
                <h1 className="font-bold text-[14px] uppercase">{company.companyName}</h1>
                <p className="text-[10px]">{company.address}</p>
                <p className="text-[10px]">Ph: {company.phone}</p>
                <p className="text-[10px]">{company.email}</p>
                <p className="font-bold border-y border-black py-1 mt-2 uppercase tracking-widest text-[12px]">Retail Estimation</p>
            </div>

            {/* Meta Info */}
            <div className="space-y-0.5 mb-2">
                <div className="flex justify-between">
                    <span>Est No  :</span>
                    <span className="font-bold">{invoiceNumber || 'NEW'}</span>
                </div>
                <div className="flex justify-between">
                    <span>Date    :</span>
                    <span>{new Date(saleDate).toLocaleDateString('en-IN')}</span>
                </div>
                <div className="flex justify-between">
                    <span>Time    :</span>
                    <span>{new Date(saleDate).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
                <div className="flex justify-between">
                    <span>Staff   :</span>
                    <span className="uppercase">{salesman?.name || 'Admin'}</span>
                </div>
            </div>

            {/* Customer Details */}
            <div className="border-t border-dashed border-black pt-1 mt-1 mb-2">
                <p className="font-bold uppercase">{customerName || customer?.name || 'Walk-in Customer'}</p>
                {(customer?.phone || estimate.contactNumber) && <p>Ph: {customer?.phone || estimate.contactNumber}</p>}
                <p>Type: {items[0]?.purity || 'JEWELLERY'}</p>
            </div>

            {/* Items Table */}
            <div className="border-y border-black py-1 mb-1">
                <div className="flex justify-between font-bold border-b border-black pb-1 mb-1">
                    <span className="flex-1">P.Name</span>
                    <span className="w-10 text-right">Nt</span>
                    <span className="w-10 text-right">VA</span>
                    <span className="w-16 text-right">Amount</span>
                </div>
                {items.map((item, idx) => (
                    <div key={idx} className="mb-1">
                        <div className="flex justify-between">
                            <span className="flex-1 truncate">{idx + 1}. {item.product?.name || item.name}</span>
                            <span className="w-10 text-right">{item.quantity}N</span>
                        </div>
                        <div className="flex justify-between text-[10px] text-gray-600 pl-4">
                            <span>{parseFloat(item.grossWeight || 0).toFixed(3)} G / {parseFloat(item.netWeight || 0).toFixed(3)} N</span>
                            <span className="w-16 text-right font-bold text-black">
                                ₹{parseFloat(item.total || 0).toLocaleString(undefined, { minimumFractionDigits: 0 })}
                            </span>
                        </div>
                    </div>
                ))}
            </div>

            {/* Weight Summary */}
            <div className="text-[10px] space-y-0.5 mb-2 pl-2 border-l-2 border-slate-200">
                <div className="flex justify-between">
                    <span>Total QTY   :</span>
                    <span>{totalQty} Nos</span>
                </div>
                <div className="flex justify-between">
                    <span>Gross WT    :</span>
                    <span>{totalGrossWt.toFixed(3)} G</span>
                </div>
                <div className="flex justify-between">
                    <span>Stone WT    :</span>
                    <span>{totalStoneWt.toFixed(3)} G</span>
                </div>
                <div className="flex justify-between font-bold">
                    <span>Net Weight  :</span>
                    <span>{totalNetWt.toFixed(3)} G</span>
                </div>
            </div>

            {/* Pricing Breakdown */}
            <div className="border-t border-dashed border-black pt-2 space-y-1 mb-3">
                <div className="flex justify-between">
                    <span>Metal Value:</span>
                    <span>{parseFloat(items[0]?.metalValue || 0).toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                    <span>Making Chg:</span>
                    <span>{parseFloat(items[0]?.makingChargeAmount || 0).toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                    <span>Stone Chg:</span>
                    <span>{parseFloat(items[0]?.stoneCharge || estimate.totalStoneCharge || 0).toLocaleString()}</span>
                </div>
                
                <div className="flex justify-between border-t border-gray-200 pt-1">
                    <span>Taxable Amt:</span>
                    <span>{parseFloat(subTotal).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                </div>
                <div className="flex justify-between">
                    <span>GST (3%):</span>
                    <span>{parseFloat(taxAmount).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                </div>
                {discountAmount > 0 && (
                    <div className="flex justify-between text-red-600">
                        <span>Discount:</span>
                        <span>-{parseFloat(discountAmount).toLocaleString()}</span>
                    </div>
                )}
                {parseFloat(roundOffAmount) !== 0 && (
                    <div className="flex justify-between italic text-[9px]">
                        <span>Round Off:</span>
                        <span>{parseFloat(roundOffAmount).toFixed(2)}</span>
                    </div>
                )}

                <div className="flex justify-between text-[13px] font-bold border-y-2 border-black py-1 mt-2">
                    <span>NET PAYABLE</span>
                    <span>₹{parseFloat(totalAmount).toLocaleString(undefined, { minimumFractionDigits: 0 })}</span>
                </div>
                
                {paidAmount > 0 && (
                    <>
                        <div className="flex justify-between">
                            <span>Advance:</span>
                            <span>{parseFloat(paidAmount).toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between font-bold">
                            <span>Bal Due:</span>
                            <span>₹{parseFloat(balanceAmount).toLocaleString()}</span>
                        </div>
                    </>
                )}
            </div>

            {/* Footer */}
            <div className="text-center space-y-2 pt-2 border-t border-black">
                <p className="text-[9px] italic">*** Prices may change during invoice ***</p>
                <p className="font-bold border-b border-black pb-4">Auth Signatory</p>
                <div className="pt-2">
                    <p className="font-bold uppercase">Thank You!</p>
                    <p className="text-[9px] uppercase tracking-tighter">Please Visit Again</p>
                </div>
                <div className="text-[8px] text-gray-400 pt-4 uppercase tracking-widest leading-none">
                    Computer Generated Estimate<br/> Alpha Jewellery ERP
                </div>
            </div>
        </div>
    );
});

RetailEstimationPrint.displayName = 'RetailEstimationPrint';

export default RetailEstimationPrint;
