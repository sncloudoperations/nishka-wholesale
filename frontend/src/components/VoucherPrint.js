import { useState, useEffect } from 'react';
import api, { getServerUrl } from '../lib/api';
import { FiPrinter, FiX } from 'react-icons/fi';

const numberToWords = (num) => {
    if (num === 0) return 'Zero';
    const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
        'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
    const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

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

    let result = 'Rupees ' + convert(rupees).trim();
    if (paise > 0) result += ' and ' + convert(paise).trim() + ' Paise';
    return result + ' Only';
};

export default function VoucherPrint({ voucher, onClose, autoPrint = true }) {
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

        if (autoPrint) {
            const timer = setTimeout(() => {
                window.print();
            }, 1000);
            return () => clearTimeout(timer);
        }
    }, [autoPrint]);

    if (!voucher || !company) return null;

    const isDebitNote = voucher.voucherType === 'DEBIT_NOTE';
    const isCreditNote = voucher.voucherType === 'CREDIT_NOTE';
    const isVendorInvoice = voucher.voucherType === 'VENDOR_INVOICE';

    let voucherTitle = 'V O U C H E R';
    if (isDebitNote) voucherTitle = 'D E B I T   N O T E';
    else if (isCreditNote) voucherTitle = 'C R E D I T   N O T E';
    else if (isVendorInvoice) voucherTitle = 'V E N D O R   I N V O I C E';

    const isInterstate = voucher.placeOfSupply && company?.state && voucher.placeOfSupply.toUpperCase() !== company.state.toUpperCase();

    return (
        <>
            <div id="print-voucher-root" className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[999999] overflow-auto flex justify-center py-10 print:p-0 print:bg-white print:block">
                {/* A4 Container (Safe Frame) */}
                <div className="relative bg-white font-sans text-slate-900 shadow-2xl overflow-hidden print:shadow-none print:border-none"
                    style={{ width: '210mm', height: '286mm', boxSizing: 'border-box' }}>

                    {/* Controls Bar (Hidden in Print) */}
                    <div className="absolute top-4 right-4 flex items-center gap-2 print:hidden z-[100]">
                        {!autoPrint && (
                            <button
                                onClick={() => window.print()}
                                className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-indigo-500 shadow-lg shadow-indigo-200 transition-all active:scale-95"
                            >
                                <FiPrinter size={14} /> Print Now
                            </button>
                        )}
                        <button
                            onClick={onClose}
                            className="bg-white/90 backdrop-blur shadow-md hover:bg-white text-slate-500 hover:text-red-500 p-2 rounded-xl transition-all border border-slate-100 active:scale-95"
                            title="Close Preview"
                        >
                            <FiX size={18} />
                        </button>
                    </div>

                    {/* --- MAIN PRINT AREA --- */}
                    <div className="p-[12mm] h-full flex flex-col">
                        {/* Company Header */}
                        <div className="flex justify-between items-start mb-4">
                            <div className="w-48">
                                <img src={company.logoUrl ? `${getServerUrl()}${company.logoUrl}` : '/logo.png'} alt="Logo" className="h-16 object-contain" />
                            </div>
                            <div className="text-right">
                                <h1 className="text-2xl font-black text-slate-900 print:text-black uppercase tracking-tight">{company.companyName}</h1>
                                <p className="text-[11px] font-bold text-slate-800 print:text-black leading-tight uppercase mt-0.5">{company.address}</p>
                                <p className="text-[11px] font-bold text-slate-800 print:text-black mt-0.5">Ph: {company.phone || 'N/A'}</p>
                                <p className="text-[11px] font-bold text-slate-800 print:text-black mt-0.5">{company.email || ''}</p>
                                <p className="text-[11px] font-black text-slate-900 print:text-black mt-0.5 uppercase tracking-wide">GSTIN: {company.gstNumber}</p>
                            </div>
                        </div>

                        {/* Title Block */}
                        <div className="text-right mb-6 border-t border-slate-300 pt-2">
                            <h2 className="text-[14px] font-black uppercase text-slate-900 print:text-black leading-none">GST Invoice</h2>
                            <p className="text-[9px] font-bold text-slate-500 print:text-black mt-1">(See Section 31 _Rule 46 CGST ACT Rules ,2017)</p>
                        </div>

                        {/* Metadata Row */}
                        <div className="grid grid-cols-2 gap-8 mb-6 text-[11px] border-t border-slate-100 pt-4 font-sans">
                            <div className="space-y-3">
                                <div className="flex gap-4"><span className="w-24 font-bold text-slate-500 uppercase">Vendor Name</span><span className="font-black uppercase">{voucher.partyName || '-'}</span></div>
                                <div className="flex gap-4"><span className="w-24 font-bold text-slate-500 uppercase">Mobile Number</span><span className="font-bold">{voucher.partyPhone || '-'}</span></div>
                                <div className="flex gap-4"><span className="w-24 font-bold text-slate-500 uppercase">Address</span><span className="flex-1 font-medium">{voucher.partyAddress || '-'}{voucher.pinCode ? ` - ${voucher.pinCode}` : ''}</span></div>
                                <div className="flex gap-4 mt-4 border-t border-slate-50 pt-3"><span className="w-24 font-bold text-slate-500 uppercase">GSTIN Number</span><span className="font-black tracking-wider uppercase">{voucher.partyGstin || 'URD'}</span></div>
                            </div>
                            <div className="space-y-3">
                                <div className="flex gap-4"><span className="w-32 font-bold text-slate-500 uppercase">Voucher Number</span><span className="font-black uppercase">{voucher.voucherNumber}</span></div>
                                <div className="flex gap-4"><span className="w-32 font-bold text-slate-500 uppercase">Bill Date</span><span className="font-bold">{new Date(voucher.date).toLocaleDateString('en-GB')}</span></div>
                            </div>
                        </div>

                        {/* Items Table */}
                        <div className="flex-grow">
                            <table className="w-full text-[11px] text-slate-900 print:text-black">
                                <thead className="bg-[#E7EBF0] border-y border-slate-300">
                                    <tr>
                                        <th className="py-2.5 px-3 text-left font-black uppercase">Description</th>
                                        <th className="py-2.5 px-3 text-center font-black uppercase w-20">HSN/SAC</th>
                                        <th className="py-2.5 px-3 text-center font-black uppercase w-16">Quantity</th>
                                        <th className="py-2.5 px-3 text-center font-black uppercase w-20">Rate</th>
                                        <th className="py-2.5 px-3 text-right font-black uppercase w-24">Amount</th>
                                        <th className="py-2.5 px-3 text-right font-black uppercase w-28">GST Amount</th>
                                        <th className="py-2.5 px-3 text-right font-black uppercase w-28">TDS Amount</th>
                                        <th className="py-2.5 px-3 text-right font-black uppercase w-32">Total Amount</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 italic font-medium">
                                    {(voucher.noteItems || []).map((item, idx) => (
                                        <tr key={idx} className="align-top">
                                            <td className="py-3 px-3 uppercase">
                                                <div>{item.description}</div>
                                                {item.ledger?.name && <div className="text-[8px] font-bold text-slate-500 mt-0.5 italic">A/C: {item.ledger.name}</div>}
                                            </td>
                                            <td className="py-3 px-3 text-center">{item.hsnCode || '-'}</td>
                                            <td className="py-3 px-3 text-center">{parseFloat(item.quantity || 1)}</td>
                                            <td className="py-3 px-3 text-center tabular-nums">{parseFloat(item.rate || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                            <td className="py-3 px-3 text-right tabular-nums">{parseFloat(item.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                            <td className="py-3 px-3 text-right tabular-nums">{parseFloat(item.gstAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                            <td className="py-3 px-3 text-right tabular-nums">{parseFloat(item.tdsAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                            <td className="py-3 px-3 text-right font-bold tabular-nums">₹{parseFloat(item.totalAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {/* Totals & Payments */}
                        <div className="mt-4 border-t border-slate-300 pt-6">
                            <div className="grid grid-cols-2 gap-12">
                                <div className="space-y-4">
                                    <div className="flex flex-col gap-1">
                                        <span className="text-[9px] font-bold text-slate-400 uppercase italic">Payment Mode</span>
                                        <div className="bg-[#F3F4F6] border border-slate-200 w-64 h-10 flex items-center px-4 font-black text-slate-800 uppercase text-[11px] mb-2">{voucher.paymentMode || 'CASH'}</div>
                                        <div className="bg-[#F3F4F6] border border-slate-200 w-64 h-10 flex items-center px-4 font-black text-slate-800 uppercase text-[11px]">{voucher.paymentRef || ''}</div>
                                    </div>
                                    <div className="mt-8">
                                        <p className="text-[11px] font-black text-slate-900 print:text-black uppercase italic">{numberToWords(Math.round(parseFloat(voucher.totalAmount || 0) - parseFloat(voucher.tdsAmount || 0)))}</p>
                                    </div>
                                </div>

                                <div className="space-y-3">
                                    <div className="flex justify-between text-[13px] font-bold text-slate-600 uppercase">
                                        <span>Total Amount</span>
                                        <span className="tabular-nums">₹{parseFloat(voucher.taxableAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 3 })}</span>
                                    </div>
                                    {isInterstate ? (
                                        <div className="flex justify-between text-[13px] font-bold text-slate-600 uppercase">
                                            <span>IGST Amount</span>
                                            <span className="tabular-nums">₹{parseFloat(voucher.taxAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 3 })}</span>
                                        </div>
                                    ) : (
                                        <>
                                            <div className="flex justify-between text-[13px] font-bold text-slate-600 uppercase">
                                                <span>CGST Amount</span>
                                                <span className="tabular-nums">₹{(parseFloat(voucher.taxAmount || 0) / 2).toLocaleString('en-IN', { minimumFractionDigits: 3 })}</span>
                                            </div>
                                            <div className="flex justify-between text-[13px] font-bold text-slate-600 uppercase">
                                                <span>SGST Amount</span>
                                                <span className="tabular-nums">₹{(parseFloat(voucher.taxAmount || 0) / 2).toLocaleString('en-IN', { minimumFractionDigits: 3 })}</span>
                                            </div>
                                        </>
                                    )}
                                    <div className="flex justify-between text-[13px] font-bold text-slate-600 uppercase">
                                        <span>TDS Amount</span>
                                        <span className="tabular-nums">₹{parseFloat(voucher.tdsAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 3 })}</span>
                                    </div>
                                    <div className="flex justify-between items-center bg-[#F3F4F6] px-4 py-3 rounded-xl border-y border-slate-200 mt-4">
                                        <span className="text-[13px] font-black text-slate-900 uppercase">Total Amount</span>
                                        <span className="text-[20px] font-black text-slate-900 tabular-nums">
                                            ₹{(parseFloat(voucher.totalAmount || 0) - parseFloat(voucher.tdsAmount || 0)).toLocaleString('en-IN', { minimumFractionDigits: 3 })}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Signatures */}
                        <div className="mt-12 pt-12 flex justify-between items-end text-[11px]">
                            <div className="w-48 border-t border-slate-300 pt-2 font-bold text-slate-900 uppercase italic text-center">Customer Signature</div>
                            <div className="w-48 border-t border-slate-300 pt-2 text-center font-bold text-slate-900 uppercase italic">Authorised Signature</div>
                        </div>
                    </div>
                </div>
            </div>

            <style jsx global>{`
                @media print {
                    @page { size: A4 portrait; margin: 0; }
                    body { margin: 0 !important; padding: 0 !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; overflow: hidden !important; }
                    #print-voucher-root { position: absolute !important; top: 0 !important; left: 0 !important; width: 210mm !important; height: 297mm !important; margin: 0 !important; padding: 0 !important; background: white !important; z-index: 999999 !important; visibility: visible !important; overflow: hidden !important; }
                    #print-voucher-root * { visibility: visible !important; }
                    #print-voucher-root > div { width: 210mm !important; height: 297mm !important; margin: 0 !important; position: relative !important; box-sizing: border-box !important; overflow: hidden !important; }
                    body * { visibility: hidden !important; }
                    .print-hidden, button { display: none !important; }
                }
            `}</style>
        </>
    );
}
