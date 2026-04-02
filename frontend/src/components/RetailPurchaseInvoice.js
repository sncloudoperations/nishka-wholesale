import React, { useState, useEffect } from 'react';
import api, { getServerUrl } from '@/lib/api';
import { QRCodeCanvas } from 'qrcode.react';

const numberToWords = (num) => {
    const a = ['', 'One ', 'Two ', 'Three ', 'Four ', 'Five ', 'Six ', 'Seven ', 'Eight ', 'Nine ', 'Ten ', 'Eleven ', 'Twelve ', 'Thirteen ', 'Fourteen ', 'Fifteen ', 'Sixteen ', 'Seventeen ', 'Eighteen ', 'Nineteen '];
    const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

    const convert = (n) => {
        if (n < 20) return a[n];
        let digit = n % 10;
        if (n < 100) return b[Math.floor(n / 10)] + (digit !== 0 ? ' ' + a[digit] : '');
        if (n < 1000) return a[Math.floor(n / 100)] + ' Hundred' + (n % 100 !== 0 ? ' and ' + convert(n % 100) : '');
        if (n < 100000) return convert(Math.floor(n / 1000)) + ' Thousand' + (n % 1000 !== 0 ? ' ' + convert(n % 1000) : '');
        if (n < 10000000) return convert(Math.floor(n / 100000)) + ' Lakh' + (n % 100000 !== 0 ? ' ' + convert(n % 100000) : '');
        return convert(Math.floor(n / 10000000)) + ' Crore' + (n % 10000000 !== 0 ? ' ' + convert(n % 10000000) : '');
    };

    if (num === 0) return 'Zero Only';
    let str = convert(Math.floor(num));
    let paise = Math.round((num - Math.floor(num)) * 100);
    if (paise > 0) {
        str += ' and ' + convert(paise) + ' Paise';
    }
    return str + ' Only';
};

export default function RetailPurchaseInvoice({ purchase, onClose }) {
    const [company, setCompany] = useState(null);

    useEffect(() => {
        const fetchCompany = async () => {
            try {
                const res = await api.get('/company');
                setCompany(res.data);
            } catch (err) {
                console.error('Failed to fetch company info', err);
            }
        };
        fetchCompany();

        const timer = setTimeout(() => {
            window.print();
        }, 800);

        return () => clearTimeout(timer);
    }, []);

    if (!purchase || !company) return null;

    const branch = purchase.branch || {};
    const supplier = purchase.supplier || {};

    // Calculate tax groups (by HSN if available, otherwise general)
    const taxGroups = {};
    // Combine items and other charges for display
    const displayItems = [
        ...(purchase.items || []).map(i => ({ ...i, isCharge: false })),
        ...(Array.isArray(purchase.otherChargeDetails) ? purchase.otherChargeDetails.map(c => ({
            ...c,
            isCharge: true,
            product: { name: c.name },
            totalCost: c.amount, // taxable value
            taxAmount: c.gstAmount,
            taxPercent: c.gstPercent,
            hsn: c.hsn
        })) : [])
    ];

    displayItems.forEach(item => {
        const hsn = item.hsn || item.product?.hsn || "998892";
        if (!taxGroups[hsn]) {
            taxGroups[hsn] = {
                hsn,
                taxable: 0,
                cgstAmount: 0,
                sgstAmount: 0,
                igstAmount: 0,
                cgstRate: 0,
                sgstRate: 0,
                igstRate: 0
            };
        }
        const taxable = parseFloat(item.totalCost) || 0;
        const tax = parseFloat(item.taxAmount) || 0;

        taxGroups[hsn].taxable += taxable;

        // Split tax logic (Intrastate vs Interstate)
        const isInterstate = supplier.state !== branch.state; // Simple check
        if (isInterstate) {
            taxGroups[hsn].igstAmount += tax;
            taxGroups[hsn].igstRate = (tax / taxable) * 100;
        } else {
            taxGroups[hsn].cgstAmount += tax / 2;
            taxGroups[hsn].sgstAmount += tax / 2;
            taxGroups[hsn].cgstRate = (tax / 2 / taxable) * 100;
            taxGroups[hsn].sgstRate = (tax / 2 / taxable) * 100;
        }
    });

    const taxRows = Object.values(taxGroups);

    // QR Code data - Link to view page
    const baseUrl = typeof window !== 'undefined' ? window.location.origin : '';
    const qrData = `${baseUrl}/view-purchase/${purchase.id}`;

    const totalInvoiceValue = taxRows.reduce((a, b) => a + b.taxable + b.sgstAmount + b.cgstAmount + b.igstAmount, 0) + (parseFloat(purchase.roundOffAmount) || 0);

    return (
        <div className="fixed inset-0 bg-white z-[9999] overflow-auto p-4 print:p-0">
            <div className="max-w-[900px] mx-auto p-4 flex flex-col font-sans text-slate-900 bg-white min-h-screen">
                {/* Close Button */}
                <button
                    onClick={onClose}
                    className="absolute top-4 right-4 bg-slate-100 p-2 rounded-full hover:bg-slate-200 print:hidden text-xs font-bold"
                >
                    ✕
                </button>

                {/* Top Header: Logo + Branch Info */}
                <div className="flex justify-between items-start mb-6">
                    <div className="flex flex-col">
                        <img
                            src={company.logoUrl ? `${getServerUrl()}${company.logoUrl}` : '/logo.png'}
                            alt="Logo"
                            className="h-12 object-contain mb-1"
                        />
                    </div>

                    <div className="text-right flex flex-col items-end">
                        <h1 className="text-xl font-black text-slate-800 tracking-tight uppercase leading-none mb-1">{branch.name || company.companyName}</h1>
                        <div className="text-[9px] font-bold text-slate-700 max-w-[250px] leading-tight uppercase">
                            {branch.address || company.address}
                        </div>
                        <div className="text-[10px] font-bold text-slate-800 mt-0.5">
                            {branch.phone || company.phone}
                        </div>
                        <div className="text-[11px] font-black text-slate-900 mt-0.5">
                            GSTIN: {branch.gstin || company.registrationNumber || "32AADFZ8415D1ZC"}
                        </div>
                    </div>
                </div>

                {/* Document Title */}
                <div className="text-center mb-6 border-y-2 border-slate-800 py-1.5">
                    <span className="text-xl font-black uppercase tracking-[0.4em] text-slate-800">Retail Tax Purchase Invoice</span>
                </div>

                {/* Party & Invoice Info Section */}
                <div className="grid grid-cols-[1fr_auto_1fr] gap-4 mb-6 items-start">
                    {/* Left: Party Details */}
                    <div className="space-y-1 overflow-hidden">
                        <div className="flex gap-2">
                            <span className="text-[10px] font-bold text-slate-400 uppercase w-24 shrink-0">Party Name</span>
                            <span className="text-[11px] font-black text-slate-900 uppercase">: {supplier.name}</span>
                        </div>
                        <div className="flex gap-2">
                            <span className="text-[10px] font-bold text-slate-400 uppercase w-24 shrink-0">Phone Number</span>
                            <span className="text-[11px] font-black text-slate-900">: {supplier.phone || 'N/A'}</span>
                        </div>
                        <div className="flex gap-2">
                            <span className="text-[10px] font-bold text-slate-400 uppercase w-24 shrink-0">Address</span>
                            <span className="text-[11px] font-bold text-slate-700 leading-tight">: {supplier.address}</span>
                        </div>
                        <div className="flex gap-2">
                            <span className="text-[10px] font-bold text-slate-400 uppercase w-24 shrink-0">GSTIN</span>
                            <span className="text-[11px] font-black text-slate-900 uppercase">: {supplier.gstin || 'URD'}</span>
                        </div>
                    </div>

                    {/* Middle: QR Code */}
                    <div className="px-4 border-x border-slate-100 flex items-center justify-center">
                        <div className="p-1 border border-slate-200 rounded-lg bg-white shadow-sm">
                            <QRCodeCanvas value={qrData} size={80} />
                        </div>
                    </div>

                    {/* Right: Invoice Meta */}
                    <div className="space-y-1">
                        <div className="flex gap-2 justify-end">
                            <span className="text-[10px] font-bold text-slate-400 uppercase w-32 shrink-0 text-right">Invoice Number</span>
                            <span className="text-[11px] font-black text-slate-800 uppercase">: {purchase.invoiceNumber}</span>
                        </div>
                        <div className="flex gap-2 justify-end">
                            <span className="text-[10px] font-bold text-slate-400 uppercase w-32 shrink-0 text-right">Invoice Date</span>
                            <span className="text-[11px] font-black text-slate-800">: {new Date(purchase.purchaseDate).toLocaleDateString()}</span>
                        </div>
                        <div className="flex gap-2 justify-end">
                            <span className="text-[10px] font-bold text-slate-400 uppercase w-32 shrink-0 text-right">Voucher Ref.</span>
                            <span className="text-[11px] font-black text-slate-800 uppercase">: PUR/{purchase.id}/{new Date(purchase.purchaseDate).getFullYear()}</span>
                        </div>
                        <div className="flex gap-2 justify-end">
                            <span className="text-[10px] font-bold text-slate-400 uppercase w-32 shrink-0 text-right">Global Rate (24k)</span>
                            <span className="text-[11px] font-black text-slate-800">: {(parseFloat(purchase.boardRate) || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                        </div>
                    </div>
                </div>

                {/* Items Table */}
                <table className="w-full border-collapse mb-1 mt-4 text-[11px]">
                    <thead className="bg-slate-100/80 border-y border-slate-200">
                        <tr>
                            <th className="py-2 px-1 text-left font-bold text-slate-600 tracking-wider w-6">Sl.</th>
                            <th className="py-2 px-1 text-left font-bold text-slate-600 tracking-wider">Item</th>
                            <th className="py-2 px-1 text-center font-bold text-slate-600 tracking-wider w-8">Qty</th>
                            <th className="py-2 px-1 text-right font-bold text-slate-600 tracking-wider">Gross</th>
                            <th className="py-2 px-1 text-right font-bold text-slate-600 tracking-wider">Stone</th>
                            <th className="py-2 px-1 text-right font-bold text-slate-600 tracking-wider text-[9px]">Plt Wt</th>
                            <th className="py-2 px-1 text-right font-bold text-slate-600 tracking-wider">Net Wt</th>
                            <th className="py-2 px-1 text-right font-bold text-slate-600 tracking-wider w-12">Purity</th>
                            <th className="py-2 px-1 text-right font-bold text-slate-600 tracking-wider">Pure Wt</th>
                            <th className="py-2 px-1 text-right font-bold text-slate-600 tracking-wider">Rate</th>
                            <th className="py-2 px-1 text-right font-bold text-slate-600 tracking-wider">Making</th>
                            <th className="py-2 px-1 text-right font-bold text-slate-600 tracking-wider">Stn Val</th>
                            <th className="py-2 px-1 text-right font-bold text-slate-600 tracking-wider">Other</th>
                            <th className="py-2 px-1 text-right font-bold text-slate-600 tracking-wider">Amount</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {displayItems.map((item, idx) => {
                            if (item.isCharge) {
                                return (
                                    <tr key={idx} className="font-bold border-b border-slate-50 last:border-0 bg-slate-50/30">
                                        <td className="py-1.5 text-slate-400">{idx + 1}</td>
                                        <td className="py-1.5 text-primary uppercase font-black" colSpan={10}>
                                            {item.product?.name} <span className="text-[9px] text-slate-400 ml-2 font-bold italic underline decoration-primary/20">SERVICE / OTHER CHARGE</span>
                                        </td>
                                        <td className="py-1.5 text-right text-slate-400">-</td>
                                        <td className="py-1.5 text-right text-slate-900 font-black">₹{(parseFloat(item.totalCost) || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                    </tr>
                                );
                            }

                            const netWeight = parseFloat(item.netWeight) || 0;
                            const purity = parseFloat(item.purity) || 0;
                            const pureWt = parseFloat(item.itemPureWeight || item.pureWeight || ((netWeight * purity) / 100));
                            const totalCost = parseFloat(item.totalCost) || 0;
                            const metalValue = parseFloat(item.metalValue || 0);
                            const displayRate = parseFloat(item.unitCost || 0); // unitCost in Purchase is the Metal Rate per gram (touch/pure)

                            return (
                                <tr key={idx} className="font-bold border-b border-slate-50 last:border-0 hover:bg-slate-50/50 transition-colors">
                                    <td className="py-1.5 px-1 text-slate-500">{idx + 1}</td>
                                    <td className="py-1.5 px-1 text-slate-900 capitalize font-black">{item.product?.name?.toLowerCase()}</td>
                                    <td className="py-1.5 px-1 text-center text-slate-900">{item.quantity}</td>
                                    <td className="py-1.5 px-1 text-right text-slate-600">{(parseFloat(item.grossWeight) || 0).toFixed(3)}</td>
                                    <td className="py-1.5 px-1 text-right text-slate-600">{(parseFloat(item.stoneWeight) || 0).toFixed(3)}</td>
                                    <td className="py-1.5 px-1 text-right text-slate-600">{(parseFloat(item.platinumWeight || 0) || 0).toFixed(3)}</td>
                                    <td className="py-1.5 px-1 text-right text-slate-900">{(parseFloat(item.netWeight) || 0).toFixed(3)}</td>
                                    <td className="py-1.5 px-1 text-right text-slate-600">{(parseFloat(item.purity) || 0).toFixed(2)}%</td>
                                    <td className="py-1.5 px-1 text-right text-slate-900 font-bold">{pureWt.toFixed(3)}</td>
                                    <td className="py-1.5 px-1 text-right text-primary-dark font-bold">{displayRate.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                    <td className="py-1.5 px-1 text-right text-slate-600">{(parseFloat(item.makingCharges || 0)).toLocaleString()}</td>
                                    <td className="py-1.5 px-1 text-right text-slate-600">{(parseFloat(item.stoneValue || 0)).toLocaleString()}</td>
                                    <td className="py-1.5 px-1 text-right text-slate-400">{(parseFloat(item.otherCharges || 0)).toLocaleString()}</td>
                                    <td className="py-1.5 px-1 text-right text-slate-900">₹{totalCost.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                </tr>
                            );
                        })}
                    </tbody>
                    <tfoot className="border-y border-slate-200 bg-slate-50/50">
                        <tr className="font-bold text-[12px]">
                            <td colSpan="2" className="py-2 px-1 text-slate-600 capitalize">Item Total</td>
                            <td className="py-2 px-1 text-center text-slate-900">{purchase.items?.reduce((s, i) => s + i.quantity, 0)} Pcs</td>
                            <td className="py-2 px-1 text-right text-slate-600">{(purchase.items?.reduce((s, i) => s + (parseFloat(i.grossWeight) || 0), 0) || 0).toFixed(3)}</td>
                            <td className="py-2 px-1 text-right text-slate-600">{(purchase.items?.reduce((s, i) => s + (parseFloat(i.stoneWeight) || 0), 0) || 0).toFixed(3)}</td>
                            <td className="py-2 px-1 text-right text-slate-600">{(purchase.items?.reduce((s, i) => s + (parseFloat(i.platinumWeight) || 0), 0) || 0).toFixed(3)}</td>
                            <td className="py-2 px-1 text-right text-slate-900">{(purchase.items?.reduce((s, i) => s + (parseFloat(i.netWeight) || 0), 0) || 0).toFixed(3)}</td>
                            <td className="py-2 px-1"></td>
                             <td className="py-2 px-1 text-right text-slate-900">{(purchase.items?.reduce((s, i) => s + (parseFloat(i.itemPureWeight || i.pureWeight || 0)), 0) || 0).toFixed(3)}</td>
                            <td className="py-2 px-1"></td>
                            <td className="py-2 px-1 text-right text-slate-600">{(purchase.items?.reduce((s, i) => s + (parseFloat(i.makingCharges) || 0), 0) || 0).toLocaleString()}</td>
                            <td className="py-2 px-1 text-right text-slate-600">{(purchase.items?.reduce((s, i) => s + (parseFloat(i.stoneValue) || 0), 0) || 0).toLocaleString()}</td>
                            <td className="py-2 px-1 text-right text-slate-400">{(purchase.items?.reduce((s, i) => s + (parseFloat(i.otherCharges) || 0), 0) || 0).toLocaleString()}</td>
                            <td className="py-2 px-1 text-right text-slate-900 font-bold">₹{displayItems.reduce((s, i) => s + (parseFloat(i.totalCost) || 0), 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                        </tr>
                    </tfoot>
                </table>

                {/* GST Breakdown Table */}
                <table className="w-full border-collapse mt-8">
                    <thead className="bg-slate-100/50 border-y border-slate-200">
                        <tr>
                            <th className="py-2 text-left text-[10px] font-black uppercase text-slate-500">HSN / SAC Code</th>
                            <th className="py-2 text-right text-[10px] font-black uppercase text-slate-500">Taxable Amount</th>
                            <th className="py-2 text-center text-[10px] font-black uppercase text-slate-500">SGST %</th>
                            <th className="py-2 text-center text-[10px] font-black uppercase text-slate-500">CGST %</th>
                            <th className="py-2 text-center text-[10px] font-black uppercase text-slate-500">IGST %</th>
                            <th className="py-2 text-right text-[10px] font-black uppercase text-slate-500">SGST</th>
                            <th className="py-2 text-right text-[10px] font-black uppercase text-slate-500">CGST</th>
                            <th className="py-2 text-right text-[10px] font-black uppercase text-slate-500">IGST</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {taxRows.map((tr, ti) => (
                            <tr key={ti} className="text-[12px] font-bold text-slate-700">
                                <td className="py-2">{tr.hsn}</td>
                                <td className="py-2 text-right">{tr.taxable.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                <td className="py-2 text-center">{tr.sgstRate > 0 ? tr.sgstRate.toFixed(1) + '%' : ''}</td>
                                <td className="py-2 text-center">{tr.cgstRate > 0 ? tr.cgstRate.toFixed(1) + '%' : ''}</td>
                                <td className="py-2 text-center">{tr.igstRate > 0 ? tr.igstRate.toFixed(1) + '%' : ''}</td>
                                <td className="py-2 text-right">{tr.sgstAmount > 0 ? tr.sgstAmount.toLocaleString(undefined, { minimumFractionDigits: 2 }) : ''}</td>
                                <td className="py-2 text-right">{tr.cgstAmount > 0 ? tr.cgstAmount.toLocaleString(undefined, { minimumFractionDigits: 2 }) : ''}</td>
                                <td className="py-2 text-right">{tr.igstAmount > 0 ? tr.igstAmount.toLocaleString(undefined, { minimumFractionDigits: 2 }) : ''}</td>
                            </tr>
                        ))}
                    </tbody>
                    <tfoot className="border-y border-slate-200 bg-slate-50/50 font-black text-[12px]">
                        <tr>
                            <td className="py-2 uppercase tracking-widest text-slate-500">Grand Total</td>
                            <td className="py-2 text-right text-slate-900">{taxRows.reduce((a, b) => a + b.taxable, 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                            <td colSpan="3"></td>
                            <td className="py-2 text-right text-slate-900">{taxRows.reduce((a, b) => a + b.sgstAmount, 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                            <td className="py-2 text-right text-slate-900">{taxRows.reduce((a, b) => a + b.cgstAmount, 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                            <td className="py-2 text-right text-slate-900">{taxRows.reduce((a, b) => a + b.igstAmount, 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                        </tr>
                        <tr className="border-t border-slate-200">
                            <td colSpan="5" className="py-2 text-right uppercase tracking-widest text-slate-400 text-[10px]">Total Invoice Value</td>
                            <td colSpan="3" className="py-2 text-right text-slate-900 text-sm">₹{(totalInvoiceValue - (parseFloat(purchase.roundOffAmount) || 0)).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                        </tr>
                    </tfoot>
                </table>

                {/* Final Calculation & Words */}
                <div className="mt-4">
                    <div className="flex justify-between items-start gap-12">
                        <div className="flex-1 space-y-2">
                            <div>
                                <h4 className="text-[10px] font-black uppercase text-slate-400 mb-0.5">Amount in Words</h4>
                                <div className="text-[11px] font-black text-slate-900 uppercase italic leading-tight">
                                    {numberToWords(totalInvoiceValue)}
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4 pt-2">
                                <div>
                                    <h4 className="text-[10px] font-black uppercase text-slate-400 mb-1">Terms & Conditions</h4>
                                    <ul className="text-[8px] text-slate-500 list-disc pl-3 space-y-0.5 font-semibold">
                                        <li>Goods once sold will not be taken back.</li>
                                        <li>Interest @ 18% p.a. will be charged after due date.</li>
                                        <li>All disputes are subject to local jurisdiction.</li>
                                    </ul>
                                </div>
                                <div>
                                    <h4 className="text-[10px] font-black uppercase text-slate-400 mb-1">Declaration</h4>
                                    <p className="text-[8px] text-slate-500 leading-tight font-semibold">
                                        Certified that the particulars given above are true and correct and the amount indicated represents the price actually charged.
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div className="w-80 space-y-1 bg-slate-50 p-4 rounded-xl border border-slate-200">
                            <div className="flex justify-between text-[12px] font-bold text-slate-500">
                                <span className="uppercase tracking-wider">Gross Total</span>
                                <span>₹{(totalInvoiceValue - (parseFloat(purchase.roundOffAmount) || 0)).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                            </div>
                            <div className="flex justify-between text-[12px] font-bold text-slate-500">
                                <span className="uppercase tracking-wider">TDS Amount (-)</span>
                                <span>0.00</span>
                            </div>
                            <div className="flex justify-between text-[12px] font-bold text-slate-500">
                                <span className="uppercase tracking-wider">Round Off</span>
                                <span>₹{(parseFloat(purchase.roundOffAmount) || 0).toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between text-[18px] font-black text-slate-900 border-t border-slate-300 pt-2 mt-2">
                                <span className="uppercase tracking-tight">Net Payable</span>
                                <span>₹{totalInvoiceValue.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Signature Area */}
                <div className="mt-8 flex justify-between items-end pb-4">
                    <div className="text-center w-56 pt-2 border-t border-slate-200">
                        <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1">Received By</p>
                        <p className="text-[11px] font-black text-slate-800 uppercase">{supplier.name}</p>
                    </div>
                    <div className="text-center w-64 pt-2 border-t-2 border-slate-900">
                        <p className="text-[10px] font-black uppercase text-slate-900 tracking-widest mb-1">Authorized Signatory</p>
                        <p className="text-[9px] font-bold text-slate-500 uppercase">For {branch.name || company.companyName}</p>
                    </div>
                </div>
            </div>

            <style jsx global>{`
                @page {
                    size: A4 portrait;
                    margin: 10mm;
                }
                @media print {
                    body * {
                        visibility: hidden;
                    }
                    .print\:p-0, .print\:p-0 * {
                        visibility: visible;
                    }
                    .print\:p-0 {
                        position: absolute;
                        left: 0;
                        top: 0;
                        width: 100%;
                        padding: 0;
                        margin: 0;
                        background: white;
                        overflow: hidden !important;
                    }
                    /* Hide scrollbars in print */
                    ::-webkit-scrollbar {
                        display: none !important;
                    }
                    * {
                        scrollbar-width: none !important;
                        -ms-overflow-style: none !important;
                    }
                    button {
                        display: none !important;
                    }
                }
            `}</style>
        </div>
    );
}
