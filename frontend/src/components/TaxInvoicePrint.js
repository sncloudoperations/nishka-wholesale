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

const TaxInvoicePrint = React.forwardRef(({ data }, ref) => {
    const { sale, company, settings } = data || {};

    const amountInWords = useMemo(() => {
        if (!sale?.totalAmount) return '';
        return numberToWords(parseFloat(sale.totalAmount));
    }, [sale?.totalAmount]);

    if (!sale || !company) return null;

    return (
        <div ref={ref} className="p-8 bg-white text-black text-xs font-sans" style={{ width: '210mm', minHeight: '297mm' }}>

            {/* Header */}
            <div className="flex justify-between items-start mb-6 border-b-2 border-slate-800 pb-4">
                <div className="flex gap-4">
                    {company.logoUrl && (
                        <img src={`${getServerUrl()}${company.logoUrl}`} alt="Logo" className="h-20 object-contain" />
                    )}
                    <div>
                        <h1 className="text-2xl font-bold uppercase tracking-wide text-slate-900">{company.companyName}</h1>
                        <p className="text-sm text-slate-600 whitespace-pre-wrap">{company.address}, {company.city}</p>
                        <p className="text-sm text-slate-600">Ph: {company.phone} | {company.email}</p>
                        <p className="text-sm font-bold mt-1">GSTIN: {company.gstNumber || company.registrationNumber}</p>
                    </div>
                </div>
                <div className="text-right">
                    <div className="inline-block bg-slate-100 px-4 py-2 border border-slate-300 rounded mb-2">
                        <h2 className="text-xl font-bold text-slate-800 uppercase tracking-widest">Tax Invoice</h2>
                    </div>
                    <p className="font-mono font-bold text-lg">{sale.invoiceNumber}</p>
                    <p>Date: {new Date(sale.saleDate).toLocaleDateString('en-IN')}</p>
                </div>
            </div>

            {/* Party Details */}
            <div className="flex gap-8 mb-6">
                <div className="flex-1 border border-slate-200 rounded p-3 bg-slate-50">
                    <h3 className="text-xs font-bold uppercase text-slate-400 mb-2">Billed To</h3>
                    <p className="font-bold text-sm">{sale.customer?.name || sale.customerName}</p>
                    <p className="text-slate-600">{sale.customer?.address}</p>
                    <p className="text-slate-600">{sale.customer?.city}, {sale.customer?.state} - {sale.customer?.pincode}</p>
                    <p className="text-slate-600 font-bold mt-1">GSTIN: {sale.customer?.gstin || sale.customerGstin || 'URD'}</p>
                </div>
                <div className="flex-1 border border-slate-200 rounded p-3 bg-slate-50">
                    <h3 className="text-xs font-bold uppercase text-slate-400 mb-2">Shipping Details</h3>
                    <p className="font-bold text-sm">{sale.customer?.name || sale.customerName}</p>
                    <p className="text-slate-600">Place of Supply: <b>{sale.placeOfSupply || sale.customer?.state || 'Kerala'} </b></p>
                    <p className="text-slate-600">Vehicle No: {sale.vehicleNumber || '-'}</p>
                </div>
            </div>

            {/* Main Table */}
            <table className="w-full border-collapse mb-6">
                <thead>
                    <tr className="bg-slate-800 text-white text-[10px]">
                        <th className="p-2 border border-slate-700 text-left w-10">SN</th>
                        <th className="p-2 border border-slate-700 text-left">Description</th>
                        <th className="p-2 border border-slate-700 text-center w-12">HSN</th>
                        <th className="p-2 border border-slate-700 text-center w-12">Purity</th>
                        <th className="p-2 border border-slate-700 text-center w-10">Qty</th>
                        <th className="p-2 border border-slate-700 text-right w-16">Gross Wt</th>
                        <th className="p-2 border border-slate-700 text-right w-16">Stone Wt</th>
                        <th className="p-2 border border-slate-700 text-right w-16">Net Wt</th>
                        <th className="p-2 border border-slate-700 text-right w-20">Rate</th>
                        <th className="p-2 border border-slate-700 text-right w-20">Metal Val</th>
                        <th className="p-2 border border-slate-700 text-right w-16">Making</th>
                        <th className="p-2 border border-slate-700 text-right w-16">St. Chg</th>
                        <th className="p-2 border border-slate-700 text-right w-24">Total</th>
                    </tr>
                </thead>
                <tbody className="text-[10px]">
                    {sale.items.map((item, idx) => {
                        const metalVal = (parseFloat(item.netWeight || 0) * parseFloat(item.metalRate || 0));
                        const making = item.makingChargeType === 'per_gram'
                            ? (parseFloat(item.makingCharge || 0) * parseFloat(item.netWeight || 0))
                            : parseFloat(item.makingCharge || 0);

                        return (
                            <tr key={idx} className="border-b border-slate-200">
                                <td className="p-2 border-r border-slate-200 text-center">{idx + 1}</td>
                                <td className="p-2 border-r border-slate-200 font-bold">{item.product?.name || item.name}</td>
                                <td className="p-2 border-r border-slate-200 text-center">{item.product?.hsnCode || '-'}</td>
                                <td className="p-2 border-r border-slate-200 text-center">{item.purity || '-'}</td>
                                <td className="p-2 border-r border-slate-200 text-center">{item.quantity}</td>
                                <td className="p-2 border-r border-slate-200 text-right">{parseFloat(item.grossWeight || 0).toFixed(3)}</td>
                                <td className="p-2 border-r border-slate-200 text-right">{parseFloat(item.stoneWeight || 0).toFixed(3)}</td>
                                <td className="p-2 border-r border-slate-200 text-right font-bold">{parseFloat(item.netWeight || 0).toFixed(3)}</td>
                                <td className="p-2 border-r border-slate-200 text-right">{parseFloat(item.metalRate || 0).toFixed(2)}</td>
                                <td className="p-2 border-r border-slate-200 text-right">{metalVal.toFixed(2)}</td>
                                <td className="p-2 border-r border-slate-200 text-right">{making.toFixed(2)}</td>
                                <td className="p-2 border-r border-slate-200 text-right">{parseFloat(item.stoneCharges || 0).toFixed(2)}</td>
                                <td className="p-2 text-right font-bold">{parseFloat(item.total).toFixed(2)}</td>
                            </tr>
                        )
                    })}

                    {/* Total Row */}
                    <tr className="bg-slate-100 font-bold border-t-2 border-slate-300">
                        <td colSpan="4" className="p-2 text-right uppercase">Total</td>
                        <td className="p-2 text-center">{sale.items.reduce((s, i) => s + i.quantity, 0)}</td>
                        <td className="p-2 text-right">{sale.items.reduce((s, i) => s + parseFloat(i.grossWeight || 0), 0).toFixed(3)}</td>
                        <td className="p-2 text-right">{sale.items.reduce((s, i) => s + parseFloat(i.stoneWeight || 0), 0).toFixed(3)}</td>
                        <td className="p-2 text-right">{sale.items.reduce((s, i) => s + parseFloat(i.netWeight || 0), 0).toFixed(3)}</td>
                        <td colSpan="5" className="p-2 text-right">Subtotal: {parseFloat(sale.subTotal).toFixed(2)}</td>
                    </tr>
                </tbody>
            </table>

            {/* Summary Section */}
            <div className="flex gap-8 items-start mb-6">
                <div className="flex-1 space-y-4">
                    <div>
                        <h4 className="text-[10px] font-bold uppercase mb-1">Amount In Words</h4>
                        <p className="text-sm bg-slate-50 p-2 border border-slate-200 rounded italic">{amountInWords}</p>
                    </div>

                    {/* HSN Tax Summary Table */}
                    <div className="border border-slate-200 rounded overflow-hidden">
                        <table className="w-full text-[10px] border-collapse">
                            <thead>
                                <tr className="bg-slate-100 border-b border-slate-200">
                                    <th className="p-1 border-r border-slate-200 text-left">HSN/SAC</th>
                                    <th className="p-1 border-r border-slate-200 text-right">Taxable</th>
                                    <th className="p-1 border-r border-slate-200 text-center">SGST</th>
                                    <th className="p-1 border-r border-slate-200 text-center">CGST</th>
                                    <th className="p-1 border-r border-slate-200 text-center">IGST</th>
                                    <th className="p-1 text-right">Tax Amt</th>
                                </tr>
                            </thead>
                            <tbody>
                                {(() => {
                                    // Calculate Tax Groups
                                    const taxGroups = {};
                                    // Helper to safely get state
                                    const getSafeState = (str) => (str || '').toLowerCase().trim();
                                    const companyState = getSafeState(company?.state || company?.city); // Fallback to city if state missing? Better to use state or default 'kerala'
                                    const custState = getSafeState(sale.placeOfSupply || sale.customer?.state || 'kerala');

                                    // Default to Intrastate if company state is missing (assumption)
                                    const isInterstate = company.state && (getSafeState(company.state) !== custState);

                                    sale.items.forEach(item => {
                                        const hsn = item.product?.hsnCode || "GENERAL";
                                        if (!taxGroups[hsn]) {
                                            taxGroups[hsn] = { hsn, taxable: 0, tax: 0 };
                                        }
                                        const itemTotal = parseFloat(item.total) || 0;
                                        const itemTax = parseFloat(item.taxAmount) || 0;
                                        // Taxable is usually Total - Tax, or configured differently. 
                                        // Here we assume inclusive tax was handled in backend or specific fields:
                                        // Backend provides: subTotal (taxable), taxAmount. 
                                        // Per Item: total (inclusive?), taxAmount.
                                        // If total is grand total per row, taxable = total - taxAmount.
                                        const itemTaxable = itemTotal - itemTax;

                                        taxGroups[hsn].taxable += itemTaxable;
                                        taxGroups[hsn].tax += itemTax;
                                    });

                                    return Object.values(taxGroups).map((group, idx) => (
                                        <tr key={idx} className="border-b border-slate-100 last:border-0">
                                            <td className="p-1 border-r border-slate-200 font-medium">{group.hsn}</td>
                                            <td className="p-1 border-r border-slate-200 text-right">{group.taxable.toFixed(2)}</td>
                                            <td className="p-1 border-r border-slate-200 text-right">
                                                {!isInterstate ? (group.tax / 2).toFixed(2) : '-'}
                                            </td>
                                            <td className="p-1 border-r border-slate-200 text-right">
                                                {!isInterstate ? (group.tax / 2).toFixed(2) : '-'}
                                            </td>
                                            <td className="p-1 border-r border-slate-200 text-right">
                                                {isInterstate ? group.tax.toFixed(2) : '-'}
                                            </td>
                                            <td className="p-1 text-right font-bold">{group.tax.toFixed(2)}</td>
                                        </tr>
                                    ));
                                })()}
                            </tbody>
                            <tfoot className="bg-slate-50 font-bold border-t border-slate-200">
                                <tr>
                                    <td className="p-1 border-r border-slate-200">Total</td>
                                    <td className="p-1 border-r border-slate-200 text-right">{parseFloat(sale.subTotal).toFixed(2)}</td>
                                    <td className="p-1 border-r border-slate-200 text-right">
                                        {/* Simple check for footer totals based on overall sale, or sum of groups */}
                                        {(() => {
                                            const getSafeState = (str) => (str || '').toLowerCase().trim();
                                            const custState = getSafeState(sale.placeOfSupply || sale.customer?.state || 'kerala');
                                            const isInterstate = company.state && (getSafeState(company.state) !== custState);
                                            return !isInterstate ? (parseFloat(sale.taxAmount) / 2).toFixed(2) : '-';
                                        })()}
                                    </td>
                                    <td className="p-1 border-r border-slate-200 text-right">
                                        {(() => {
                                            const getSafeState = (str) => (str || '').toLowerCase().trim();
                                            const custState = getSafeState(sale.placeOfSupply || sale.customer?.state || 'kerala');
                                            const isInterstate = company.state && (getSafeState(company.state) !== custState);
                                            return !isInterstate ? (parseFloat(sale.taxAmount) / 2).toFixed(2) : '-';
                                        })()}
                                    </td>
                                    <td className="p-1 border-r border-slate-200 text-right">
                                        {(() => {
                                            const getSafeState = (str) => (str || '').toLowerCase().trim();
                                            const custState = getSafeState(sale.placeOfSupply || sale.customer?.state || 'kerala');
                                            const isInterstate = company.state && (getSafeState(company.state) !== custState);
                                            return isInterstate ? parseFloat(sale.taxAmount).toFixed(2) : '-';
                                        })()}
                                    </td>
                                    <td className="p-1 text-right">{parseFloat(sale.taxAmount).toFixed(2)}</td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>

                    {settings?.bankDetails && (
                        <div className="text-[10px]">
                            <h4 className="font-bold mb-1">Bank Details</h4>
                            <pre className="font-sans text-slate-600 whitespace-pre-wrap">{settings.bankDetails}</pre>
                        </div>
                    )}
                </div>

                <div className="w-72">
                    <div className="border border-slate-300 rounded overflow-hidden">
                        <div className="flex justify-between p-2 border-b border-slate-200 text-sm">
                            <span className="text-slate-600">Sub Total</span>
                            <span className="font-bold">₹{parseFloat(sale.subTotal).toFixed(2)}</span>
                        </div>
                        {parseFloat(sale.taxAmount) > 0 && (
                            <div className="flex justify-between p-2 border-b border-slate-200 text-sm">
                                <span className="text-slate-600">GST Total</span>
                                <span className="font-bold">₹{parseFloat(sale.taxAmount).toFixed(2)}</span>
                            </div>
                        )}
                        {sale.discountAmount > 0 && (
                            <div className="flex justify-between p-2 border-b border-slate-200 text-sm text-red-600">
                                <span>Discount</span>
                                <span>- ₹{parseFloat(sale.discountAmount).toFixed(2)}</span>
                            </div>
                        )}
                        {parseFloat(sale.roundOffAmount) !== 0 && (
                            <div className="flex justify-between p-2 border-b border-slate-200 text-sm text-slate-500 italic">
                                <span>Round Off</span>
                                <span>{parseFloat(sale.roundOffAmount) > 0 ? '+' : ''} ₹{parseFloat(sale.roundOffAmount).toFixed(2)}</span>
                            </div>
                        )}
                        <div className="flex justify-between p-3 bg-slate-800 text-white font-bold text-lg">
                            <span>Grand Total</span>
                            <span>₹{parseFloat(sale.totalAmount).toFixed(2)}</span>
                        </div>
                    </div>

                    {/* Cash Counter Specific: Payment Details */}
                    {(parseFloat(sale.paidAmount) > 0 || parseFloat(sale.balanceAmount) > 0) && (
                        <div className="mt-2 border border-slate-300 rounded overflow-hidden">
                            <div className="flex justify-between p-2 border-b border-slate-100 bg-slate-50/50 text-[11px]">
                                <span className="font-bold uppercase opacity-60">Amount Paid</span>
                                <span className="font-bold">₹{parseFloat(sale.paidAmount || 0).toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between p-2 bg-slate-100 text-[12px]">
                                <span className="font-black uppercase tracking-tight">Balance Due</span>
                                <span className="font-black text-red-600">₹{parseFloat(sale.balanceAmount || 0).toFixed(2)}</span>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            <div className="mt-12 pt-4 border-t border-slate-300 flex justify-between items-end text-xs">
                <div className="text-center w-40">
                    <p className="font-bold border-t border-slate-400 pt-2">Customer Signature</p>
                </div>
                <div className="text-center w-40">
                    <p className="mb-4 font-bold">For {company.companyName}</p>
                    <p className="font-bold border-t border-slate-400 pt-2">Authorised Signatory</p>
                </div>
            </div>
            <div className="text-center mt-8 text-[10px] text-slate-400">
                This is a computer generated invoice.
            </div>
        </div>
    );
});

TaxInvoicePrint.displayName = 'TaxInvoicePrint';
export default TaxInvoicePrint;
