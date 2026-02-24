import React, { useMemo } from 'react';
import { getServerUrl } from '@/lib/api';

// Reuse helper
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

const EstimatePrint = React.forwardRef(({ data, estimate, company: companyProp }, ref) => {
    // Support both: `data={{ sale, company }}` (from POS) and `estimate={}` + `company={}` (from Sales Estimates page)
    const sale = data?.sale || estimate;
    const company = data?.company || companyProp;

    const amountInWords = useMemo(() => {
        if (!sale?.totalAmount) return '';
        return numberToWords(parseFloat(sale.totalAmount));
    }, [sale?.totalAmount]);

    if (!sale || !company) return null;

    // Split items into Sale (Jewellery) and Other (Charges/Services)
    const saleItems = sale.items.filter(i => (i.netWeight && parseFloat(i.netWeight) > 0) || (i.purity));
    const otherItems = sale.items.filter(i => !((i.netWeight && parseFloat(i.netWeight) > 0) || (i.purity)));

    // Calculate Subtotals (tax-inclusive grand total per section)
    const saleTotal = saleItems.reduce((acc, i) => acc + parseFloat(i.total || 0) + parseFloat(i.taxAmount || 0), 0);
    const otherTotal = otherItems.reduce((acc, i) => acc + parseFloat(i.total || 0) + parseFloat(i.taxAmount || 0), 0);

    return (
        <div ref={ref} className="bg-white text-black font-sans" style={{ width: '210mm', minHeight: '297mm', padding: '20px' }}>

            {/* Header (Simplified) */}
            <h1 className="text-center text-xl font-bold uppercase underline tracking-wide mb-4">Sales Estimate</h1>

            <div className="flex justify-between text-xs mb-2 font-bold">
                <div>
                    <p>SI No #: <span className="ml-2">{sale.id}</span></p>
                    <p className="mt-1">Customer Name <span className="uppercase ml-2">{sale.customer?.name || sale.customerName}</span></p>
                    <p className="mt-1">Sales Man Name <span className="uppercase ml-2">{sale.salesman?.name || 'ADMIN'}</span></p>
                </div>
                <div>
                    <p>Estimate No. # <span className="ml-2 font-mono">{sale.invoiceNumber}</span></p>
                    <p className="mt-1">Billing Date <span className="ml-2">{new Date(sale.saleDate).toLocaleDateString('en-GB')}</span></p>
                </div>
            </div>

            <div className="border-t-2 border-black my-2"></div>

            {/* 1. Sale Items Table */}
            <div className="mb-4">
                <h3 className="font-bold text-sm mb-1">Sale</h3>
                <table className="w-full text-xs border-collapse">
                    <thead>
                        <tr className="border-b border-black">
                            <th className="text-left py-1">Description</th>
                            <th className="text-center py-1">Qty</th>
                            <th className="text-right py-1">Gross Wt.</th>
                            <th className="text-right py-1">Stone Wt.</th>
                            <th className="text-right py-1">Net Wt.</th>
                            <th className="text-center py-1">Touch</th>
                            <th className="text-right py-1">Pure Weight</th>
                            <th className="text-right py-1">Sale Amount</th>
                        </tr>
                    </thead>
                    <tbody>
                        {saleItems.map((item, idx) => {
                            // Grand total per item (tax-inclusive)
                            const itemGrand = parseFloat(item.total || 0) + parseFloat(item.taxAmount || 0);
                            const touch = parseFloat(item.salesTouch || item.productTouch || item.purity || 0);
                            return (
                                <tr key={idx} className="border-b border-gray-200">
                                    <td className="py-1">{item.product?.name || item.name}</td>
                                    <td className="text-center py-1">{item.quantity}</td>
                                    <td className="text-right py-1">{parseFloat(item.grossWeight || 0).toFixed(3)}</td>
                                    <td className="text-right py-1">{parseFloat(item.stoneWeight || 0).toFixed(3)}</td>
                                    <td className="text-right py-1">{parseFloat(item.netWeight || 0).toFixed(3)}</td>
                                    <td className="text-center py-1">{touch > 0 ? touch : '-'}</td>
                                    <td className="text-right py-1">{item.pureWeight ? parseFloat(item.pureWeight).toFixed(3) : '-'}</td>
                                    <td className="text-right py-1 font-bold">{itemGrand.toFixed(2)}</td>
                                </tr>
                            );
                        })}
                        {/* Sale Total Row */}
                        <tr className="border-t border-gray-300 font-bold bg-gray-50">
                            <td className="py-1 text-gray-500">(Sale Total)</td>
                            <td className="text-center py-1">{saleItems.reduce((s, i) => s + i.quantity, 0)}</td>
                            <td className="text-right py-1">{saleItems.reduce((s, i) => s + parseFloat(i.grossWeight || 0), 0).toFixed(3)}</td>
                            <td className="text-right py-1">{saleItems.reduce((s, i) => s + parseFloat(i.stoneWeight || 0), 0).toFixed(3)}</td>
                            <td className="text-right py-1">{saleItems.reduce((s, i) => s + parseFloat(i.netWeight || 0), 0).toFixed(3)}</td>
                            <td></td>
                            <td className="text-right py-1">{saleItems.reduce((s, i) => s + parseFloat(i.pureWeight || i.netWeight * (i.purity / 100) || 0), 0).toFixed(3)}</td>
                            <td className="text-right py-1">{saleTotal.toFixed(2)}</td>
                        </tr>
                    </tbody>
                </table>
            </div>

            {/* 2. Other Items Table */}
            {otherItems.length > 0 && (
                <div className="mb-4">
                    <h3 className="font-bold text-sm mb-1">Other</h3>
                    <table className="w-full text-xs border-collapse">
                        <thead>
                            <tr className="border-b border-black">
                                <th className="text-left py-1">Description</th>
                                <th className="text-center py-1">Qty</th>
                                <th className="text-right py-1">Gross Wt.</th>
                                <th className="text-right py-1">Stone Wt.</th>
                                <th className="text-right py-1">Net Wt.</th>
                                <th className="text-center py-1">Touch</th>
                                <th className="text-right py-1">Pure Weight</th>
                                <th className="text-right py-1">Sale Amount</th>
                            </tr>
                        </thead>
                        <tbody>
                            {otherItems.map((item, idx) => (
                                <tr key={idx} className="border-b border-gray-200">
                                    <td className="py-1">{item.product?.name || item.name}</td>
                                    <td className="text-center py-1">{item.quantity}</td>
                                    <td className="text-right py-1">0.000</td>
                                    <td className="text-right py-1">0.000</td>
                                    <td className="text-right py-1">0.000</td>
                                    <td className="text-center py-1">-</td>
                                    <td className="text-right py-1">0.000</td>
                                    <td className="text-right py-1 font-bold">{parseFloat(item.total).toFixed(2)}</td>
                                </tr>
                            ))}
                            {/* Other Total Row */}
                            <tr className="border-t border-gray-300 font-bold bg-gray-50">
                                <td className="py-1 text-gray-500">(Other Total)</td>
                                <td className="text-center py-1">{otherItems.reduce((s, i) => s + i.quantity, 0)}</td>
                                <td className="text-right py-1">0.000</td>
                                <td className="text-right py-1">0.000</td>
                                <td className="text-right py-1">0.000</td>
                                <td></td>
                                <td className="text-right py-1">0.000</td>
                                <td className="text-right py-1">{otherTotal.toFixed(2)}</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            )}

            {/* Global Totals Line */}
            <div className="bg-gray-200 py-1 px-2 font-bold text-xs flex justify-between border-t border-black mb-6">
                <span>Items Total</span>
                <div className="flex gap-8">
                    <span>{sale.items.length}</span>
                    <span className="w-16 text-right">{sale.items.reduce((s, i) => s + parseFloat(i.grossWeight || 0), 0).toFixed(3)}</span>
                    <span className="w-16 text-right">{sale.items.reduce((s, i) => s + parseFloat(i.stoneWeight || 0), 0).toFixed(3)}</span>
                    <span className="w-16 text-right">{sale.items.reduce((s, i) => s + parseFloat(i.netWeight || 0), 0).toFixed(3)}</span>
                    <span className="w-12">0.000</span>
                    <span className="w-16 text-right">{saleItems.reduce((s, i) => s + parseFloat(i.pureWeight || i.netWeight * (i.purity / 100) || 0), 0).toFixed(3)}</span>
                    <span className="w-20 text-right">{parseFloat(sale.totalAmount).toFixed(2)}</span>
                </div>
            </div>

            {/* Grand Totals Section */}
            <div className="flex justify-between items-start text-xs">
                <div className="w-1/2">
                    {/* Paid Info */}
                    {parseFloat(sale.paidAmount) > 0 && (
                        <div className="space-y-1">
                            <div className="flex justify-between bg-gray-50 p-1 border border-gray-200 w-64">
                                <span>Cash Received</span>
                                <span className="font-bold">{parseFloat(sale.paidAmount).toFixed(2)}</span>
                            </div>
                            {parseFloat(sale.balanceAmount) > 0 && (
                                <div className="flex justify-between bg-red-50 p-1 border border-red-200 w-64 text-red-700">
                                    <span>Balance</span>
                                    <span className="font-bold">{parseFloat(sale.balanceAmount).toFixed(2)}</span>
                                </div>
                            )}
                        </div>
                    )}
                </div>

                <div className="w-64 space-y-1">
                    <div className="flex justify-between">
                        <span>Bill Gross Amount (Excl. GST)</span>
                        <span className="font-bold">{parseFloat(sale.subTotal || 0).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                        <span>GST Amount</span>
                        <span className="font-bold">{parseFloat(sale.taxAmount || 0).toFixed(2)}</span>
                    </div>
                    {parseFloat(sale.discountAmount) > 0 && (
                        <div className="flex justify-between">
                            <span>Discount</span>
                            <span>{parseFloat(sale.discountAmount).toFixed(2)}</span>
                        </div>
                    )}
                    {parseFloat(sale.roundOffAmount) !== 0 && (
                        <div className="flex justify-between">
                            <span>Round Off</span>
                            <span>{parseFloat(sale.roundOffAmount).toFixed(2)}</span>
                        </div>
                    )}
                    <div className="flex justify-between border-t border-black pt-1 mt-1">
                        <span>Bill Amount</span>
                        <span className="font-bold">{parseFloat(sale.totalAmount).toFixed(3)}</span>
                    </div>
                    <div className="flex justify-between bg-gray-300 p-1 font-bold text-sm">
                        <span>Bill Net Payed</span>
                        <span>{parseFloat(sale.totalAmount).toFixed(2)}</span>
                    </div>
                </div>
            </div>

            <div className="mt-12 text-xs">
                <p className="font-bold italic text-gray-600 mb-1">Amount In Words</p>
                <p className="font-bold italic text-lg text-slate-700">{amountInWords}</p>
            </div>

            <div className="mt-16 flex justify-between text-xs font-bold items-end">
                <div>
                    <p className="border-t border-black pt-1 w-32 text-center">Customer Sign</p>
                </div>
                <div>
                    <p className="border-t border-black pt-1 w-32 text-center">Authorised Sign</p>
                </div>
            </div>

        </div>
    );
});

EstimatePrint.displayName = 'EstimatePrint';
export default EstimatePrint;
