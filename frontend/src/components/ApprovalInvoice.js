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

export default function ApprovalInvoice({ voucher, onClose }) {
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

    if (!voucher || !company) return null;

    const branch = voucher.branch || {};
    const supplier = voucher.supplier || {};
    const customer = voucher.customer || {};
    const party = supplier.id ? supplier : customer;

    // Calculate tax groups
    const taxGroups = {};
    const displayItems = (voucher.items || []).map(i => ({ ...i }));

    displayItems.forEach(item => {
        const hsn = item.hsn || "998892";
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
        const taxable = parseFloat(item.metalValue) + (parseFloat(item.otherCharges) || 0);
        const tax = parseFloat(item.taxAmount) || 0;

        taxGroups[hsn].taxable += taxable;

        // Split tax logic (Intrastate vs Interstate)
        const isInterstate = party.state !== branch.state;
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
    const totalInvoiceValue = parseFloat(voucher.grandTotal) || 0;

    return (
        <div className="fixed inset-0 bg-white z-[9999] overflow-auto p-4 print:p-0">
            <div className="max-w-[900px] mx-auto p-4 flex flex-col font-sans text-slate-900 bg-white min-h-screen">
                <button
                    onClick={onClose}
                    className="absolute top-4 right-4 bg-slate-100 p-2 rounded-full hover:bg-slate-200 print:hidden text-xs font-bold"
                >
                    ✕
                </button>

                {/* Top Header */}
                <div className="flex justify-between items-start mb-6">
                    <div className="flex flex-col">
                        <img
                            src={company.logoUrl ? `${getServerUrl()}${company.logoUrl}` : '/logo.png'}
                            alt="Logo"
                            className="h-12 object-contain mb-1"
                        />
                        <div className="text-[12px] font-bold text-slate-400 uppercase tracking-widest leading-none">GOLD & DIAMONDS</div>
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
                <div className="text-center mb-6 border-y-2 border-slate-800 py-1.5 bg-slate-50">
                    <span className="text-xl font-black uppercase tracking-[0.4em] text-slate-800">
                        {voucher.type === 'ISSUE' ? 'Approval Issue Voucher' : 'Approval Receipt Voucher'}
                    </span>
                </div>

                {/* Party & Voucher Info Section */}
                <div className="grid grid-cols-[1fr_auto_1fr] gap-4 mb-6 items-start">
                    <div className="space-y-1 overflow-hidden">
                        <div className="flex gap-2">
                            <span className="text-[10px] font-bold text-slate-400 uppercase w-24 shrink-0">Party Name</span>
                            <span className="text-[11px] font-black text-slate-900 uppercase">: {party.name}</span>
                        </div>
                        <div className="flex gap-2">
                            <span className="text-[10px] font-bold text-slate-400 uppercase w-24 shrink-0">Phone Number</span>
                            <span className="text-[11px] font-black text-slate-900">: {party.phone || 'N/A'}</span>
                        </div>
                        <div className="flex gap-2">
                            <span className="text-[10px] font-bold text-slate-400 uppercase w-24 shrink-0">Address</span>
                            <span className="text-[11px] font-bold text-slate-700 leading-tight">: {party.address}</span>
                        </div>
                        <div className="flex gap-2">
                            <span className="text-[10px] font-bold text-slate-400 uppercase w-24 shrink-0">GSTIN</span>
                            <span className="text-[11px] font-black text-slate-900 uppercase">: {party.gstin || 'URD'}</span>
                        </div>
                    </div>

                    <div className="px-4 border-x border-slate-100 flex items-center justify-center">
                        <div className="p-1 border border-slate-200 rounded-lg bg-white shadow-sm">
                            <QRCodeCanvas value={voucher.voucherNumber} size={60} />
                        </div>
                    </div>

                    <div className="space-y-1">
                        <div className="flex gap-2 justify-end">
                            <span className="text-[10px] font-bold text-slate-400 uppercase w-32 shrink-0 text-right">Voucher Number</span>
                            <span className="text-[11px] font-black text-slate-800 uppercase">: {voucher.voucherNumber}</span>
                        </div>
                        <div className="flex gap-2 justify-end">
                            <span className="text-[10px] font-bold text-slate-400 uppercase w-32 shrink-0 text-right">Date</span>
                            <span className="text-[11px] font-black text-slate-800">: {new Date(voucher.date).toLocaleDateString()}</span>
                        </div>
                        <div className="flex gap-2 justify-end">
                            <span className="text-[10px] font-bold text-slate-400 uppercase w-32 shrink-0 text-right">Board Rate (22K)</span>
                            <span className="text-[11px] font-black text-slate-800">: ₹{(parseFloat(voucher.boardRate) || 0).toLocaleString()}</span>
                        </div>
                    </div>
                </div>

                {/* Items Table */}
                <table className="w-full border-collapse mb-1 mt-4 text-[11px]">
                    <thead className="bg-slate-100/80 border-y border-slate-200">
                        <tr>
                            <th className="py-2 text-left font-black uppercase text-slate-500 tracking-wider w-6 pl-2">SL</th>
                            <th className="py-2 text-left font-black uppercase text-slate-500 tracking-wider">Item Details</th>
                            <th className="py-2 text-center font-black uppercase text-slate-500 tracking-wider w-8">Qty</th>
                            <th className="py-2 text-right font-black uppercase text-slate-500 tracking-wider">Gross</th>
                            <th className="py-2 text-right font-black uppercase text-slate-500 tracking-wider">Stone</th>
                            <th className="py-2 text-right font-black uppercase text-slate-500 tracking-wider">Net Wt</th>
                            <th className="py-2 text-right font-black uppercase text-slate-500 tracking-wider">Rate</th>
                            <th className="py-2 text-right font-black uppercase text-slate-500 tracking-wider">Taxable</th>
                            <th className="py-2 text-right font-black uppercase text-slate-500 tracking-wider">GST</th>
                            <th className="py-2 text-right font-black uppercase text-slate-500 tracking-wider pr-2">Total</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {voucher.items?.map((item, idx) => {
                            const taxable = parseFloat(item.metalValue) + (parseFloat(item.otherCharges) || 0);
                            const tax = parseFloat(item.taxAmount) || 0;
                            return (
                                <tr key={idx} className="font-bold border-b border-slate-50 last:border-0 hover:bg-slate-50/50 transition-colors">
                                    <td className="py-1.5 text-slate-400 pl-2">{idx + 1}</td>
                                    <td className="py-1.5">
                                        <div className="flex flex-col">
                                            <span className="text-slate-900 uppercase font-black">{item.category?.name}</span>
                                            <span className="text-[9px] text-slate-500 italic">{item.productName}</span>
                                        </div>
                                    </td>
                                    <td className="py-1.5 text-center text-slate-900">{item.quantity}</td>
                                    <td className="py-1.5 text-right text-slate-600">{(parseFloat(item.grossWeight) || 0).toFixed(3)}</td>
                                    <td className="py-1.5 text-right text-slate-600">{(parseFloat(item.stoneWeight) || 0).toFixed(3)}</td>
                                    <td className="py-1.5 text-right text-slate-900">{(parseFloat(item.netWeight) || 0).toFixed(3)}</td>
                                    <td className="py-1.5 text-right text-slate-600">{(parseFloat(item.metalRate) || 0).toLocaleString()}</td>
                                    <td className="py-1.5 text-right text-slate-900">₹{taxable.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                    <td className="py-1.5 text-right text-slate-600">₹{tax.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                    <td className="py-1.5 text-right text-slate-900 pr-2">₹{(parseFloat(item.totalAmount) || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                </tr>
                            );
                        })}
                    </tbody>
                    <tfoot className="border-y border-slate-200 bg-slate-50/50 font-black text-[12px]">
                        <tr>
                            <td colSpan="2" className="py-2 pl-2 uppercase tracking-widest text-slate-500">Totals</td>
                            <td className="py-2 text-center text-slate-900">{voucher.items?.reduce((s, i) => s + i.quantity, 0)}</td>
                            <td className="py-2 text-right text-slate-600">{(voucher.items?.reduce((s, i) => s + (parseFloat(i.grossWeight) || 0), 0) || 0).toFixed(3)}</td>
                            <td className="py-2 text-right text-slate-600">{(voucher.items?.reduce((s, i) => s + (parseFloat(i.stoneWeight) || 0), 0) || 0).toFixed(3)}</td>
                            <td className="py-2 text-right text-slate-900">{(voucher.items?.reduce((s, i) => s + (parseFloat(i.netWeight) || 0), 0) || 0).toFixed(3)}</td>
                            <td></td>
                            <td className="py-2 text-right text-slate-900 font-black">₹{(voucher.items?.reduce((s, i) => s + parseFloat(i.metalValue) + (parseFloat(i.otherCharges) || 0), 0) || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                            <td className="py-2 text-right text-slate-600 font-bold">₹{(voucher.items?.reduce((s, i) => s + (parseFloat(i.taxAmount) || 0), 0) || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                            <td className="py-2 text-right text-slate-900 font-black pr-2">₹{totalInvoiceValue.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                        </tr>
                    </tfoot>
                </table>

                {/* GST Breakdown Table */}
                <table className="w-full border-collapse mt-8">
                    <thead className="bg-slate-100/50 border-y border-slate-200">
                        <tr>
                            <th className="py-2 text-left text-[10px] font-black uppercase text-slate-500 w-32 pl-2">HSN / SAC</th>
                            <th className="py-2 text-right text-[10px] font-black uppercase text-slate-500">Taxable</th>
                            <th className="py-2 text-center text-[10px] font-black uppercase text-slate-500">SGST %</th>
                            <th className="py-2 text-center text-[10px] font-black uppercase text-slate-500">CGST %</th>
                            <th className="py-2 text-center text-[10px] font-black uppercase text-slate-500">IGST %</th>
                            <th className="py-2 text-right text-[10px] font-black uppercase text-slate-500">SGST</th>
                            <th className="py-2 text-right text-[10px] font-black uppercase text-slate-500">CGST</th>
                            <th className="py-2 text-right text-[10px] font-black uppercase text-slate-500 pr-2">IGST</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {taxRows.map((tr, ti) => (
                            <tr key={ti} className="text-[12px] font-bold text-slate-700">
                                <td className="py-2 pl-2">{tr.hsn}</td>
                                <td className="py-2 text-right">{tr.taxable.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                <td className="py-2 text-center">{tr.sgstRate > 0 ? tr.sgstRate.toFixed(1) + '%' : ''}</td>
                                <td className="py-2 text-center">{tr.cgstRate > 0 ? tr.cgstRate.toFixed(1) + '%' : ''}</td>
                                <td className="py-2 text-center">{tr.igstRate > 0 ? tr.igstRate.toFixed(1) + '%' : ''}</td>
                                <td className="py-2 text-right">{tr.sgstAmount > 0 ? tr.sgstAmount.toLocaleString(undefined, { minimumFractionDigits: 2 }) : ''}</td>
                                <td className="py-2 text-right">{tr.cgstAmount > 0 ? tr.cgstAmount.toLocaleString(undefined, { minimumFractionDigits: 2 }) : ''}</td>
                                <td className="py-2 text-right pr-2">{tr.igstAmount > 0 ? tr.igstAmount.toLocaleString(undefined, { minimumFractionDigits: 2 }) : ''}</td>
                            </tr>
                        ))}
                    </tbody>
                    <tfoot className="border-y border-slate-200 bg-slate-50/50 font-black text-[12px]">
                        <tr>
                            <td className="py-2 pl-2 text-slate-500 uppercase">GST Total</td>
                            <td className="py-2 text-right text-slate-900">{taxRows.reduce((a, b) => a + b.taxable, 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                            <td colSpan="3"></td>
                            <td className="py-2 text-right text-slate-900">{taxRows.reduce((a, b) => a + (parseFloat(b.sgstAmount) || 0), 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                            <td className="py-2 text-right text-slate-900">{taxRows.reduce((a, b) => a + (parseFloat(b.cgstAmount) || 0), 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                            <td className="py-2 text-right text-slate-900 pr-2">{taxRows.reduce((a, b) => a + (parseFloat(b.igstAmount) || 0), 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                        </tr>
                    </tfoot>
                </table>

                {/* Final Calculation & Words */}
                <div className="mt-6 border-t border-slate-200 pt-4">
                    <div className="flex justify-between items-start gap-12">
                        <div className="flex-1 space-y-4">
                            <div>
                                <h4 className="text-[10px] font-black uppercase text-slate-400 mb-0.5 tracking-widest">Amount in Words</h4>
                                <div className="text-[12px] font-black text-slate-900 uppercase italic leading-tight">
                                    {numberToWords(totalInvoiceValue)}
                                </div>
                            </div>
                            <div className="text-[10px] text-slate-500 leading-tight">
                                <p className="font-bold underline mb-1 uppercase tracking-widest">Memo Terms:</p>
                                <p>1. These goods are sent on approval only for a maximum period of 7 days.</p>
                                <p>2. Risk of loss or damage if any, shall be on the receiver from the time of receipt.</p>
                                <p>3. Title to goods remains with {branch.name || company.companyName} until fully invoiced or paid.</p>
                            </div>
                        </div>

                        <div className="w-80 space-y-1 bg-slate-50 p-4 rounded-xl border border-slate-200 shadow-sm">
                            <div className="flex justify-between text-[12px] font-bold text-slate-500 mb-1">
                                <span className="uppercase tracking-wider">Net Amount</span>
                                <span>₹{totalInvoiceValue.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                            </div>
                            <div className="flex justify-between text-[20px] font-black text-slate-900 border-t border-slate-300 pt-3 mt-2">
                                <span className="uppercase tracking-tight">Grand Total</span>
                                <span>₹{totalInvoiceValue.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Signature Area */}
                <div className="mt-12 flex justify-between items-end pb-4 px-4 font-black">
                    <div className="text-center w-56 pt-2 border-t border-slate-300">
                        <p className="text-[10px] uppercase text-slate-400 tracking-widest mb-1">Receiver Sign</p>
                        <p className="text-[12px] text-slate-800 uppercase tabular-nums">{party.name}</p>
                    </div>
                    <div className="text-center w-64 pt-2 border-t-2 border-slate-900">
                        <p className="text-[10px] uppercase text-slate-900 tracking-widest mb-1">Authorized Signatory</p>
                        <p className="text-[10px] text-slate-500 uppercase tabular-nums">For {branch.name || company.companyName}</p>
                    </div>
                </div>

                <div className="mt-auto pt-6 text-center border-t border-slate-100">
                    <p className="text-[9px] font-black text-slate-300 uppercase tracking-[0.3em]">This is a Computer Generated Document</p>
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
                }
            `}</style>
        </div>
    );
}
