import React, { useMemo } from 'react';
import { getServerUrl } from '@/lib/api';

// Helper: Number to Words
const numberToWords = (num) => {
    const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
        'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
    const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

    if (num === 0) return 'Zero';

    const convertLessThanThousand = (n) => {
        if (n === 0) return '';
        if (n < 20) return ones[n];
        if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 ? ' ' + ones[n % 10] : '');
        return ones[Math.floor(n / 100)] + ' Hundred' + (n % 100 ? ' and ' + convertLessThanThousand(n % 100) : '');
    };

    const convert = (n) => {
        if (n < 1000) return convertLessThanThousand(n);
        if (n < 100000) return convertLessThanThousand(Math.floor(n / 1000)) + ' Thousand ' + convertLessThanThousand(n % 1000);
        if (n < 10000000) return convertLessThanThousand(Math.floor(n / 100000)) + ' Lakh ' + convert(n % 100000);
        return convertLessThanThousand(Math.floor(n / 10000000)) + ' Crore ' + convert(n % 10000000);
    };

    const rupees = Math.floor(num);
    const paise = Math.round((num - rupees) * 100);

    let result = 'Rupees ' + convert(rupees);
    if (paise > 0) {
        result += ' and ' + convert(paise) + ' Paise';
    }
    return result + ' Only';
};

const RetailInvoicePrint = React.forwardRef(({ data }, ref) => {
    const { sale, company, settings } = data || {};

    const amountInWords = useMemo(() => {
        if (!sale?.totalAmount) return '';
        return numberToWords(parseFloat(sale.totalAmount));
    }, [sale?.totalAmount]);

    if (!sale || !company) return null;

    // Helper to safely get state for tax calc
    const getSafeState = (str) => (str || '').toLowerCase().trim();
    const custState = getSafeState(sale.placeOfSupply || sale.customer?.state || 'Kerala');
    const isInterstate = company.state && (getSafeState(company.state) !== custState);

    // Calculate rates from items if available
    const goldRate = sale.items.find(i => i.productType?.toLowerCase() === 'gold')?.metalRate || sale.items[0]?.metalRate || 0;
    const silverRate = sale.items.find(i => i.productType?.toLowerCase() === 'silver')?.metalRate || 0;

    return (
        <div ref={ref} className="p-8 bg-white text-black text-[11px] font-sans printable-receipt" style={{ width: '210mm', minHeight: '297mm', margin: '0 auto' }}>
            <style type="text/css" media="print">
                {`
                    @page { size: A4; margin: 0; }
                    body { -webkit-print-color-adjust: exact; margin: 0; background: white; }
                    .printable-receipt { box-shadow: none !important; border: none !important; margin: 0 !important; }
                `}
            </style>

            {/* Header */}
            <div className="text-center mb-6">
                <h1 className="text-xl font-bold uppercase tracking-widest text-slate-800 border-b border-black pb-1 inline-block">Tax Invoice</h1>
                <p className="text-[9px] mt-1 text-slate-600">(See Section 31 Rule 46 CGST Act Rules, 2017)</p>
            </div>

            {/* Top Row: Invoice Number & Date */}
            <div className="flex justify-between items-center mb-4 border-b pb-2 border-slate-300">
                <div>
                    <span className="font-bold">Invoice Number: </span> 
                    <span className="font-mono text-sm">{sale.invoiceNumber}</span>
                </div>
                <div>
                    <span className="font-bold">Date & Time: </span> 
                    <span>{new Date(sale.saleDate).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</span>
                </div>
            </div>

            {/* Customer & Billing Section - 3 Columns */}
            <div className="grid grid-cols-3 gap-4 mb-6 text-[10px] border border-slate-300 rounded p-3">
                {/* Column 1: Bill To */}
                <div className="border-r border-slate-200 pr-3">
                    <h3 className="font-bold uppercase mb-2 border-b border-slate-200 pb-1 text-slate-700">Bill To</h3>
                    <div className="space-y-1">
                        <p><span className="font-bold">Name:</span> {sale.customer?.name || sale.customerName}</p>
                        <p><span className="font-bold">Address:</span> {sale.customer?.address || ''}</p>
                        <p><span className="font-bold">PAN:</span> {sale.customer?.pan || 'URD'}</p>
                        <p><span className="font-bold">GST:</span> {sale.customer?.gstin || sale.customerGstin || 'URD'}</p>
                        <p><span className="font-bold">Mobile:</span> {sale.customer?.phone || sale.customerPhone}</p>
                        <p><span className="font-bold">Salesman:</span> {sale.user?.name || 'Admin'}</p>
                    </div>
                </div>

                {/* Column 2: Ship To */}
                <div className="border-r border-slate-200 pr-3">
                    <h3 className="font-bold uppercase mb-2 border-b border-slate-200 pb-1 text-slate-700">Ship To</h3>
                    <div className="space-y-1">
                        <p><span className="font-bold">Name:</span> {sale.customer?.name || sale.customerName}</p>
                        <p><span className="font-bold">Address:</span> {sale.customer?.address || ''}</p>
                        <p><span className="font-bold">State Code:</span> {sale.customer?.stateCode || '32'}</p>
                    </div>
                </div>

                {/* Column 3: Extra Info */}
                <div>
                    <h3 className="font-bold uppercase mb-2 border-b border-slate-200 pb-1 text-slate-700">Details</h3>
                    <div className="space-y-1">
                        <p><span className="font-bold">Gold Rate:</span> ₹{parseFloat(goldRate).toFixed(2)}/g</p>
                        {parseFloat(silverRate) > 0 && <p><span className="font-bold">Silver Rate:</span> ₹{parseFloat(silverRate).toFixed(2)}/g</p>}
                        <p><span className="font-bold">Company GSTIN:</span> {company.gstNumber || company.registrationNumber}</p>
                        <p><span className="font-bold">Place of Supply:</span> {sale.placeOfSupply || sale.customer?.state || 'Kerala'}</p>
                        <p><span className="font-bold">State Code:</span> {company.stateCode || '32'}</p>
                        <p><span className="font-bold">Reverse Charge:</span> N</p>
                    </div>
                </div>
            </div>

            {/* Items Table */}
            <div className="min-h-[350px]">
                <table className="w-full border-collapse border border-slate-800 mb-2">
                    <thead>
                        <tr className="bg-slate-100 text-black text-[9px] uppercase">
                            <th className="p-1.5 border border-slate-800 text-center w-8">S.No</th>
                            <th className="p-1.5 border border-slate-800 text-left">Description</th>
                            <th className="p-1.5 border border-slate-800 text-center w-12">HSN/SAC</th>
                            <th className="p-1.5 border border-slate-800 text-right w-14">Gross Wt</th>
                            <th className="p-1.5 border border-slate-800 text-right w-14">Stone Wt</th>
                            <th className="p-1.5 border border-slate-800 text-right w-14">Net Wt</th>
                            <th className="p-1.5 border border-slate-800 text-center w-12">Purity</th>
                            <th className="p-1.5 border border-slate-800 text-center w-8">Qty</th>
                            <th className="p-1.5 border border-slate-800 text-right w-16">Rate/g</th>
                            <th className="p-1.5 border border-slate-800 text-right w-16">Making</th>
                            <th className="p-1.5 border border-slate-800 text-right w-20">Amount</th>
                        </tr>
                    </thead>
                    <tbody className="text-[10px]">
                        {sale.items.map((item, idx) => {
                            const making = item.makingChargeType === 'per_gram'
                                ? (parseFloat(item.makingCharge || 0) * parseFloat(item.netWeight || 0))
                                : parseFloat(item.makingCharge || 0);
                            
                            // Amount before tax for the line item
                            const amountBeforeTax = parseFloat(item.total) - parseFloat(item.taxAmount || 0);

                            return (
                                <tr key={idx} className="border-b border-slate-400">
                                    <td className="p-1.5 border-r border-slate-800 text-center">{idx + 1}</td>
                                    <td className="p-1.5 border-r border-slate-800 font-bold">{item.product?.name || item.name}</td>
                                    <td className="p-1.5 border-r border-slate-800 text-center">{item.product?.hsnCode || '7113'}</td>
                                    <td className="p-1.5 border-r border-slate-800 text-right">{parseFloat(item.grossWeight || 0).toFixed(3)}</td>
                                    <td className="p-1.5 border-r border-slate-800 text-right">{parseFloat(item.stoneWeight || 0).toFixed(3)}</td>
                                    <td className="p-1.5 border-r border-slate-800 text-right font-bold">{parseFloat(item.netWeight || 0).toFixed(3)}</td>
                                    <td className="p-1.5 border-r border-slate-800 text-center">{item.purity || '-'}</td>
                                    <td className="p-1.5 border-r border-slate-800 text-center">{item.quantity}</td>
                                    <td className="p-1.5 border-r border-slate-800 text-right">{parseFloat(item.metalRate || 0).toFixed(2)}</td>
                                    <td className="p-1.5 border-r border-slate-800 text-right">{making.toFixed(2)}</td>
                                    <td className="p-1.5 text-right font-bold">{amountBeforeTax.toFixed(2)}</td>
                                </tr>
                            )
                        })}

                        {/* Add empty rows if needed to maintain minimum height before totals */}
                        {Array.from({ length: Math.max(0, 5 - sale.items.length) }).map((_, i) => (
                            <tr key={`empty-${i}`} className="border-b border-transparent">
                                <td className="p-1.5 border-r border-slate-800 text-center">&nbsp;</td>
                                <td className="p-1.5 border-r border-slate-800">&nbsp;</td>
                                <td className="p-1.5 border-r border-slate-800">&nbsp;</td>
                                <td className="p-1.5 border-r border-slate-800">&nbsp;</td>
                                <td className="p-1.5 border-r border-slate-800">&nbsp;</td>
                                <td className="p-1.5 border-r border-slate-800">&nbsp;</td>
                                <td className="p-1.5 border-r border-slate-800">&nbsp;</td>
                                <td className="p-1.5 border-r border-slate-800">&nbsp;</td>
                                <td className="p-1.5 border-r border-slate-800">&nbsp;</td>
                                <td className="p-1.5 border-r border-slate-800">&nbsp;</td>
                                <td className="p-1.5">&nbsp;</td>
                            </tr>
                        ))}
                    </tbody>
                    <tfoot className="border-t border-slate-800 text-[10px] font-bold bg-slate-50">
                        <tr>
                            <td colSpan="3" className="p-1.5 border-r border-slate-800 text-right uppercase">Total Items/Wt</td>
                            <td className="p-1.5 border-r border-slate-800 text-right">{sale.items.reduce((s, i) => s + parseFloat(i.grossWeight || 0), 0).toFixed(3)}</td>
                            <td className="p-1.5 border-r border-slate-800 text-right">{sale.items.reduce((s, i) => s + parseFloat(i.stoneWeight || 0), 0).toFixed(3)}</td>
                            <td className="p-1.5 border-r border-slate-800 text-right">{sale.items.reduce((s, i) => s + parseFloat(i.netWeight || 0), 0).toFixed(3)}</td>
                            <td colSpan="1" className="p-1.5 border-r border-slate-800 text-center">&nbsp;</td>
                            <td className="p-1.5 border-r border-slate-800 text-center">{sale.items.reduce((s, i) => s + i.quantity, 0)}</td>
                            <td colSpan="2" className="p-1.5 border-r border-slate-800 text-right">Taxable Amount</td>
                            <td className="p-1.5 text-right">{parseFloat(sale.subTotal).toFixed(2)}</td>
                        </tr>
                    </tfoot>
                </table>
            </div>

            {/* Summary / Tax Section */}
            <div className="flex justify-between items-stretch border border-slate-800 mb-6">
                
                {/* Bank & Payment Details */}
                <div className="flex-1 p-3 border-r border-slate-800 flex flex-col justify-between">
                    <div>
                        <h4 className="font-bold underline mb-1">Bank Details:</h4>
                        <pre className="font-sans text-[9px] text-slate-700 whitespace-pre-wrap leading-tight">
                            {settings?.bankDetails || `${company.companyName}\nAcc: XXXXXXXXXXXX\nIFSC: XXXXXXX\nBranch: ${company.city}`}
                        </pre>
                    </div>
                    
                    <div className="mt-4">
                        <p className="font-bold text-[10px] uppercase mb-1">Total Amount in Words:</p>
                        <p className="bg-slate-100 p-2 font-bold italic rounded">{amountInWords}</p>
                    </div>
                </div>

                {/* Totals */}
                <div className="w-80 p-0 text-[11px]">
                    <div className="flex justify-between p-2 border-b border-slate-300">
                        <span>Total Amount Before Tax</span>
                        <span className="font-bold">{parseFloat(sale.subTotal).toFixed(2)}</span>
                    </div>
                    
                    {!isInterstate ? (
                        <>
                            <div className="flex justify-between p-2 border-b border-slate-300">
                                <span>CGST</span>
                                <span className="font-bold">{(parseFloat(sale.taxAmount) / 2).toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between p-2 border-b border-slate-300">
                                <span>SGST</span>
                                <span className="font-bold">{(parseFloat(sale.taxAmount) / 2).toFixed(2)}</span>
                            </div>
                        </>
                    ) : (
                        <div className="flex justify-between p-2 border-b border-slate-300">
                            <span>IGST</span>
                            <span className="font-bold">{parseFloat(sale.taxAmount).toFixed(2)}</span>
                        </div>
                    )}
                    
                    {sale.discountAmount > 0 && (
                        <div className="flex justify-between p-2 border-b border-slate-300 text-red-600">
                            <span>Discount</span>
                            <span className="font-bold">- {parseFloat(sale.discountAmount).toFixed(2)}</span>
                        </div>
                    )}
                    
                    <div className="flex justify-between p-2 border-b border-slate-300">
                        <span>Round Off</span>
                        <span className="font-bold">{parseFloat(sale.roundOffAmount) > 0 ? '+' : ''}{parseFloat(sale.roundOffAmount).toFixed(2)}</span>
                    </div>

                    <div className="flex justify-between p-3 bg-slate-100 text-lg uppercase">
                        <span className="font-black">Grand Total</span>
                        <span className="font-black">₹{parseFloat(sale.totalAmount).toFixed(2)}</span>
                    </div>

                    {/* Cash Counter Specific: Payment Details */}
                    {(parseFloat(sale.paidAmount) > 0 || parseFloat(sale.balanceAmount) > 0) && (
                        <div className="mt-1 border-t-2 border-slate-800">
                            <div className="flex justify-between p-2 border-b border-slate-200 bg-slate-50/50">
                                <span className="font-bold uppercase text-[9px]">Amount Paid</span>
                                <span className="font-bold">₹{parseFloat(sale.paidAmount || 0).toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between p-2 bg-slate-200">
                                <span className="font-black uppercase text-[10px]">Balance Due</span>
                                <span className="font-black text-red-600">₹{parseFloat(sale.balanceAmount || 0).toFixed(2)}</span>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Declaration */}
            <div className="mb-10 text-[9px] border border-slate-300 p-3 rounded">
                <h4 className="font-bold uppercase mb-1">Declaration:</h4>
                <p>We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct.</p>
                <p>Subject to {company.city} jurisdiction only. E. & O.E.</p>
            </div>

            {/* Signatures */}
            <div className="flex justify-between items-end pb-4 pt-8 border-b-2 border-slate-800">
                <div className="text-center w-48 border-t border-slate-400 pt-2">
                    <p className="font-bold uppercase text-[10px]">Customer Signature</p>
                </div>
                <div className="text-center w-64">
                    <p className="font-bold mb-8">For {company.companyName}</p>
                    <p className="font-bold uppercase text-[10px] border-t border-slate-400 pt-2">Authorised Signatory</p>
                </div>
            </div>

            <div className="text-center mt-2 text-[8px] text-slate-500 uppercase tracking-widest">
                Computer Generated Document | No Signature Required
            </div>

        </div>
    );
});

export default RetailInvoicePrint;
