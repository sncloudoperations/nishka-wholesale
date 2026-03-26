import React, { useMemo } from 'react';
import Barcode from 'react-barcode';
import { getServerUrl } from '@/lib/api';

// Helper: Number to Words (Indian Format)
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

    let result = convert(rupees) + ' Rupees';
    if (paise > 0) {
        result += ' and ' + convert(paise) + ' Paise';
    }
    return result + ' Only';
};

const SalesInvoicePrint = React.forwardRef(({ data, pageSize = 'A4' }, ref) => {
    const { sale, company, settings } = data || {};

    const amountInWords = useMemo(() => {
        if (!sale?.totalAmount) return '';
        return numberToWords(Math.round(sale.totalAmount));
    }, [sale?.totalAmount]);

    // Group items by Product Name + Purity — one aggregated row per combination
    const groupedItems = useMemo(() => {
        if (!sale?.items) return [];
        const map = new Map();
        sale.items.forEach((item) => {
            const productName = item.product?.name || item.name || 'Other';
            const purity = item.purity || item.product?.purity || '';
            const key = `${productName}__${purity}`;
            if (!map.has(key)) {
                map.set(key, {
                    key,
                    productName,
                    purity,
                    metalRate: parseFloat(item.metalRate || 0),
                    qty: 0,
                    grossWeight: 0,
                    stoneWeight: 0,
                    netWeight: 0,
                    makingChargeTotal: 0,
                    stoneCharges: 0,
                    total: 0,
                });
            }
            const g = map.get(key);
            g.qty += (parseFloat(item.quantity) || 0);
            g.grossWeight += parseFloat(item.grossWeight || 0);
            g.stoneWeight += parseFloat(item.stoneWeight || 0);
            g.netWeight += parseFloat(item.netWeight || 0);
            g.makingChargeTotal += parseFloat(item.makingChargeTotal || 0);
            g.stoneCharges += parseFloat(item.stoneCharges || 0);
            g.total += parseFloat(item.total || 0);

            // Aggregate Stones (from SaleItemStone)
            if (item.stones && item.stones.length > 0) {
                if (!g.stonesMap) g.stonesMap = new Map();
                item.stones.forEach(s => {
                    const sKey = s.stoneId || s.id || 'Stone';
                    if (!g.stonesMap.has(sKey)) {
                        g.stonesMap.set(sKey, {
                            name: s.stone?.name || s.description || 'Stone',
                            pieces: 0,
                            weight: 0,
                            rate: parseFloat(s.rate || 0),
                            amount: 0,
                            unit: s.unit || 'ct'
                        });
                    }
                    const sg = g.stonesMap.get(sKey);
                    sg.pieces += (parseInt(s.pieces) || 0);
                    sg.weight += parseFloat(s.weight || 0);
                    sg.amount += parseFloat(s.amount || 0);
                });
            }
        });

        // Convert stonesMap to array for each group
        return Array.from(map.values()).map(g => ({
            ...g,
            stones: g.stonesMap ? Array.from(g.stonesMap.values()) : []
        }));
    }, [sale?.items]);

    // Calculate Tax Summary
    const taxSummary = useMemo(() => {
        if (!sale || !company) return [];
        const hsnGroups = {};
        const isInterstate = company.state && sale.placeOfSupply &&
            company.state.toLowerCase().trim() !== sale.placeOfSupply.toLowerCase().trim();

        sale.items.forEach(item => {
            const hsn = item.product?.hsnCode || 'GENERAL';
            if (!hsnGroups[hsn]) {
                hsnGroups[hsn] = {
                    hsn,
                    taxable: 0,
                    taxRate: item.taxRate || 3,
                    cgst: 0,
                    sgst: 0,
                    igst: 0
                };
            }
            const taxable = parseFloat(item.total) - parseFloat(item.taxAmount || 0);
            const tax = parseFloat(item.taxAmount || 0);

            hsnGroups[hsn].taxable += taxable;
            if (isInterstate) {
                hsnGroups[hsn].igst += tax;
            } else {
                hsnGroups[hsn].cgst += tax / 2;
                hsnGroups[hsn].sgst += tax / 2;
            }
        });
        return Object.values(hsnGroups);
    }, [sale?.items, company?.state, sale?.placeOfSupply]);

    const totalCalculatedGst = useMemo(() => {
        return taxSummary.reduce((sum, g) => sum + (g.cgst || 0) + (g.sgst || 0) + (g.igst || 0), 0);
    }, [taxSummary]);

    if (!sale || !company) return null;

    // Standard Page Sizing & Margins
    const isA5 = pageSize === 'A5';
    const pageBounds = isA5
        ? { width: '148mm', height: '210mm', padding: '10mm' }
        : { width: '210mm', height: '297mm', padding: '15mm' };

    return (
        <div ref={ref} className="bg-white text-black font-sans leading-tight relative flex flex-col overflow-hidden" style={pageBounds}>
            <style dangerouslySetInnerHTML={{
                __html: `
                @media print {
                    @page { 
                        size: ${isA5 ? 'A5' : 'A4'}; 
                        margin: 0; 
                    }
                    body { -webkit-print-color-adjust: exact; margin: 0; }
                    .no-break { break-inside: avoid; }
                }
                .invoice-table { width: 100%; border-collapse: collapse; border: none; }
                .invoice-table th { background-color: #dbeafe !important; border-bottom: 2px solid #000; padding: 6px 3px; font-size: 10px; font-weight: 600; text-transform: uppercase; color: #000; }
                .invoice-table td { border-bottom: 0.1px solid #eee; padding: 5px 3px; font-size: 11px; vertical-align: middle; }
                .invoice-table tr:nth-child(even) { background-color: #f2f2f2 !important; }
                
                .summary-table { width: 100%; border-collapse: collapse; border: none; }
                .summary-table th, .summary-table td { border-bottom: 1px solid #eee; padding: 4px; font-size: 10px; }
                
                .net-pay-box { background-color: #d1d5db !important; padding: 10px; }
            `}} />

            {/* Upper Section: Content that grows */}
            <div>
                {/* Header Section */}
                <div className="flex justify-between items-start mb-4 border-b border-black pb-4">
                    <div className="flex items-center gap-4">
                        {company.logoUrl && (
                            <img src={`${getServerUrl()}${company.logoUrl}`} alt="Logo" className="h-20 object-contain" />
                        )}
                    </div>
                    <div className="text-right">
                        <h1 className="text-xl font-bold uppercase text-black leading-none mb-1">{company.companyName}</h1>
                        <div className="text-[10px] text-black font-medium leading-relaxed max-w-[320px] ml-auto">
                            <p>{company.address}</p>
                            <p>{company.city}, {company.state} - {company.pincode}</p>
                            <p className="font-bold uppercase">GSTIN: {company.gstNumber}</p>
                            <p>Tel: {company.phone} | {company.email}</p>
                        </div>
                    </div>
                </div>

                {/* Title & Static Info */}
                <div className="flex justify-between items-end mb-4">
                    <div>
                        <h2 className="text-lg font-black uppercase tracking-widest leading-none">Tax Invoice</h2>
                        <p className="text-[8px] font-bold text-black mt-1 uppercase">(Section 31 Rule 46 CGST ACT Rules, 2017)</p>
                        <div className="mt-4">
                            <p className="text-lg font-bold tracking-tighter">{sale.invoiceNumber}</p>
                        </div>
                    </div>

                    <div className="flex flex-col items-end">
                        <Barcode
                            value={sale.invoiceNumber}
                            height={35}
                            width={1}
                            margin={0}
                            displayValue={false}
                            background="transparent"
                        />
                        <div className="text-right mt-2 grid grid-cols-2 gap-x-4 text-[11px]">
                            <span className="font-medium">Date</span> <span className="font-bold">: {new Date(sale.saleDate).toLocaleDateString('en-GB')}</span>
                            <span className="font-medium">Time</span> <span className="font-bold">: {new Date(sale.saleDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        </div>
                    </div>
                </div>

                {/* Parties Info Block */}
                <div className="grid grid-cols-12 gap-0 mb-6 border-y border-black py-4">
                    <div className="col-span-5 border-r border-black pr-4">
                        <div className="flex mb-1"><span className="w-24 text-[11px]">Billed to</span> <span className="w-4">:</span> <span className="flex-1 font-bold uppercase text-[11px]">{sale.customerName || sale.customer?.name}</span></div>
                        <div className="flex mb-1"><span className="w-24 text-[11px]">Address</span> <span className="w-4">:</span> <span className="flex-1 text-[11px]">{sale.customer?.address || '-'}</span></div>
                        <div className="flex mb-1"><span className="w-24 text-[11px]"></span> <span className="w-4"></span> <span className="flex-1 text-[11px]">{sale.customer?.city || ''} {sale.customer?.state || ''}</span></div>
                        <div className="flex mt-3 mb-1"><span className="w-24 text-[11px]">Pan No</span> <span className="w-4">:</span> <span className="flex-1 font-bold uppercase text-[11px]">{sale.customer?.panNo || '-'}</span></div>
                        <div className="flex mb-1"><span className="w-24 text-[11px]">GST No</span> <span className="w-4">:</span> <span className="flex-1 font-bold uppercase text-[11px]">{sale.customer?.gstin || '-'}</span></div>
                        <div className="flex mb-1"><span className="w-24 text-[11px]">Mobile</span> <span className="w-4">:</span> <span className="flex-1 font-bold text-[11px]">{sale.customer?.phone || '-'}</span></div>
                    </div>

                    <div className="col-span-4 border-r border-black px-4">
                        <div className="flex mb-1"><span className="w-24 text-[11px]">Shipped to</span> <span className="w-4">:</span> <span className="flex-1 font-bold uppercase text-[11px]">{sale.customerName || sale.customer?.name}</span></div>
                        <div className="flex mb-1"><span className="w-24 text-[11px]">Address</span> <span className="w-4">:</span> <span className="flex-1 text-[11px]">{sale.customer?.address || '-'}</span></div>
                        <div className="flex mt-6 mb-1"><span className="w-24 text-[11px]">Mobile</span> <span className="w-4">:</span> <span className="flex-1 font-bold text-[11px]">{sale.customer?.phone || '-'}</span></div>
                        <div className="flex mb-1"><span className="w-24 text-[11px]">S.Man</span> <span className="w-4">:</span> <span className="flex-1 font-bold uppercase text-[11px]">{sale.salesman?.name || sale.salesman || '-'}</span></div>
                    </div>

                    <div className="col-span-3 pl-4 space-y-1">
                        <div className="flex"><span className="w-28 text-[9px] font-bold uppercase">Gold Rate</span> <span className="flex-1 font-bold text-[11px]">: {sale.metalRate || '-'}</span></div>
                        <div className="flex"><span className="w-28 text-[9px] font-bold uppercase">Silver Rate</span> <span className="flex-1 font-bold text-[11px]">: {sale.silverRate || '-'}</span></div>
                        <div className="flex"><span className="w-28 text-[9px] font-bold uppercase">Place of Supply</span> <span className="flex-1 font-bold text-[11px] uppercase">: {sale.placeOfSupply || 'Kerala'}</span></div>
                        <div className="flex"><span className="w-28 text-[9px] font-bold uppercase">State Code</span> <span className="flex-1 font-bold text-[11px]">: {sale.stateCode || '32'}</span></div>
                    </div>
                </div>

                {/* Main Items Table with Colors */}
                <table className="invoice-table">
                    <thead>
                        <tr>
                            <th style={{ width: '4%' }}>No</th>
                            <th style={{ width: '22%' }} className="text-left">Description</th>
                            <th style={{ width: '8%' }}>Purity</th>
                            <th style={{ width: '6%' }}>Qty</th>
                            <th style={{ width: '9%' }} className="text-right">Gross Wt</th>
                            <th style={{ width: '8%' }} className="text-right">Stone Wt</th>
                            <th style={{ width: '9%' }} className="text-right">Net Wt</th>
                            <th style={{ width: '10%' }} className="text-right">Rate</th>
                            <th style={{ width: '8%' }} className="text-right">Making</th>
                            <th style={{ width: '8%' }} className="text-right">St Charge</th>
                            <th style={{ width: '11%' }} className="text-right">Total Amount</th>
                        </tr>
                    </thead>
                    <tbody>
                        {groupedItems.map((group, idx) => (
                            <tr key={group.key}>
                                <td className="text-center">{idx + 1}</td>
                                <td className="font-bold uppercase text-[10px]">
                                    {group.productName}
                                    {group.stones && group.stones.length > 0 && (
                                        <div className="mt-1 border-l border-slate-300 pl-2 font-normal normal-case text-[8px] text-slate-600">
                                            {group.stones.map((s, sIdx) => (
                                                <div key={sIdx} className="flex gap-2 mb-0.5">
                                                    <span className="font-bold">{s.name}</span>
                                                    <span>{s.pieces} Pcs | {s.weight.toFixed(3)} {s.unit}</span>
                                                    <span className="ml-auto">₹{s.rate.toLocaleString()} / {s.unit}</span>
                                                    <span className="font-bold text-black min-w-[50px] text-right">₹{s.amount.toLocaleString()}</span>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </td>
                                <td className="text-center font-bold">{group.purity}</td>
                                <td className="text-center font-bold">{group.qty % 1 === 0 ? group.qty : group.qty.toFixed(2)}</td>
                                <td className="text-right">{group.grossWeight.toFixed(3)}</td>
                                <td className="text-right">{group.stoneWeight.toFixed(3)}</td>
                                <td className="text-right font-bold">{group.netWeight.toFixed(3)}</td>
                                <td className="text-right tabular-nums">{group.metalRate.toLocaleString()}</td>
                                <td className="text-right">{group.makingChargeTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                <td className="text-right">{group.stoneCharges.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                <td className="text-right font-bold tabular-nums">{group.total.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                            </tr>
                        ))}
                        <tr className="bg-slate-200 font-bold border-t border-black">
                            <td colSpan="3" className="text-right p-1 uppercase text-[9px] tracking-widest">Grand Total</td>
                            <td className="text-center">{groupedItems.reduce((s, g) => s + g.qty, 0).toFixed(2)}</td>
                            <td className="text-right">{groupedItems.reduce((s, g) => s + g.grossWeight, 0).toFixed(3)}</td>
                            <td className="text-right">{groupedItems.reduce((s, g) => s + g.stoneWeight, 0).toFixed(3)}</td>
                            <td className="text-right">{groupedItems.reduce((s, g) => s + g.netWeight, 0).toFixed(3)}</td>
                            <td colSpan="3"></td>
                            <td className="text-right">₹{groupedItems.reduce((s, g) => s + g.total, 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                        </tr>
                    </tbody>
                </table>

                {/* Tax Computation Table - Directly Below Product lines */}
                <table className="invoice-table -mt-[0.5px]">
                    <thead>
                        <tr>
                            <th className="text-left bg-blue-100 !bg-[#dbeafe]">HSN / SAC Code</th>
                            <th className="text-right bg-blue-100 !bg-[#dbeafe]">Taxable Amount</th>
                            <th className="text-center bg-blue-100 !bg-[#dbeafe] w-12">SGST %</th>
                            <th className="text-center bg-blue-100 !bg-[#dbeafe] w-12">CGST %</th>
                            <th className="text-center bg-blue-100 !bg-[#dbeafe] w-12">IGST %</th>
                            <th className="text-right bg-blue-100 !bg-[#dbeafe] w-20">CGST</th>
                            <th className="text-right bg-blue-100 !bg-[#dbeafe] w-20">SGST</th>
                            <th className="text-right bg-blue-100 !bg-[#dbeafe] w-20">IGST</th>
                        </tr>
                    </thead>
                    <tbody>
                        {taxSummary.map((group, idx) => (
                            <tr key={idx} className="font-bold">
                                <td>{group.hsn}</td>
                                <td className="text-right">{group.taxable.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                <td className="text-center">{group.cgst > 0 ? (group.taxRate / 2) + '%' : ''}</td>
                                <td className="text-center">{group.cgst > 0 ? (group.taxRate / 2) + '%' : ''}</td>
                                <td className="text-center">{group.igst > 0 ? group.taxRate + '%' : ''}</td>
                                <td className="text-right">{group.cgst > 0 ? group.cgst.toLocaleString(undefined, { minimumFractionDigits: 2 }) : ''}</td>
                                <td className="text-right">{group.sgst > 0 ? group.sgst.toLocaleString(undefined, { minimumFractionDigits: 2 }) : ''}</td>
                                <td className="text-right">{group.igst > 0 ? group.igst.toLocaleString(undefined, { minimumFractionDigits: 2 }) : ''}</td>
                            </tr>
                        ))}
                        <tr className="bg-slate-200 font-bold border-t border-black text-[10px]">
                            <td className="text-right p-1 uppercase tracking-widest italic">Grand Total</td>
                            <td className="text-right">{taxSummary.reduce((s, g) => s + g.taxable, 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                            <td colSpan="3"></td>
                            <td className="text-right">{taxSummary.reduce((s, g) => s + g.cgst, 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                            <td className="text-right">{taxSummary.reduce((s, g) => s + g.sgst, 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                            <td className="text-right">{taxSummary.reduce((s, g) => s + g.igst, 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                        </tr>
                    </tbody>
                </table>
            </div>

            {/* Lower Section: Fixed at bottom */}
            <div className="no-break mt-auto pb-8">
                <div className="flex gap-4 items-start border-t border-black pt-4">
                    <div className="flex-1">
                        <div className="mb-4">
                            <h4 className="text-[10px] font-bold uppercase underline mb-1 tracking-widest">Bank Details</h4>
                            <div className="text-[10px] font-bold space-y-0.5">
                                <p><span className="w-32 inline-block">Bank Holder Name</span> : {settings?.bankHolderName || company.bankName || 'ICICI BANK'}</p>
                                <p><span className="w-32 inline-block">Account Number</span> : {settings?.accountNumber || company.accountNumber || '****074905500172'}</p>
                                <p><span className="w-32 inline-block">IFSC Code</span> : {settings?.ifscCode || company.ifscCode || 'ICIC0000749'}</p>
                            </div>
                        </div>
                    </div>

                    <div className="w-72 flex flex-col gap-1 text-[11px] font-bold">
                        <div className="flex justify-between"><span>Bill Gross Amount</span> <span>{parseFloat(sale.subTotal).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span></div>
                        <div className="flex justify-between"><span>Discount Value</span> <span>{parseFloat(sale.discountAmount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span></div>
                        <div className="flex justify-between"><span>Round Off</span> <span>{parseFloat(sale.roundOffAmount || 0).toFixed(2)}</span></div>
                        <div className="flex justify-between border-b border-black pb-1 mb-1"><span>Total GST Amount</span> <span>{totalCalculatedGst.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span></div>

                        <div className="net-pay-box flex justify-between items-center mt-1 mb-2">
                            <span className="text-[10px] uppercase font-bold tracking-widest">Net Pay Amount</span>
                            <span className="text-xl font-bold">{Math.round(sale.totalAmount).toLocaleString()}</span>
                        </div>

                        {/* Cash Counter Specific: Payment Details */}
                        {(parseFloat(sale.paidAmount) > 0 || parseFloat(sale.balanceAmount) > 0) && (
                            <div className="mt-1 border-t-2 border-slate-400">
                                <div className="flex justify-between p-1.5 border-b border-slate-200">
                                    <span className="font-bold uppercase text-[9px]">Receipt Amount</span>
                                    <span className="font-bold">₹{parseFloat(sale.paidAmount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                                </div>
                                <div className="flex justify-between p-1.5 bg-slate-200">
                                    <span className="font-black uppercase text-[10px]">Total Balance Due</span>
                                    <span className="font-black text-red-600">₹{parseFloat(sale.balanceAmount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                                </div>
                            </div>
                        )}

                        <p className="text-[10px] font-black uppercase leading-tight italic text-right border-t border-black pt-2">
                            {amountInWords}
                        </p>
                    </div>
                </div>

                <div className="mt-12 flex justify-between border-t border-black/10 pt-4 px-4">
                    <div className="text-center w-56 border-t border-black pt-1">
                        <p className="text-[10px] font-bold uppercase">Customer Sign</p>
                    </div>
                    <div className="text-center w-56 border-t border-black pt-1">
                        <p className="text-[10px] font-bold uppercase">Authorised Sign</p>
                    </div>
                </div>
            </div>

            <div className="absolute bottom-4 left-0 w-full text-center text-[8px] text-slate-300 font-bold uppercase tracking-[10px]">
                Computer Generated Tax Invoice
            </div>
        </div>
    );
});

SalesInvoicePrint.displayName = 'SalesInvoicePrint';
export default SalesInvoicePrint;
