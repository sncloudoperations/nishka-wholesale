import { useState, useEffect } from 'react';
import api, { getServerUrl } from '../lib/api';
import { FiPrinter, FiX, FiCheckCircle } from 'react-icons/fi';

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

export default function SchemeEMIPrint({ data, onClose, autoPrint = true }) {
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

    if (!data || !company) return null;

    const { emi, updatedReg, payments } = data;

    return (
        <>
            <div id="print-emi-root" className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[999999] overflow-auto flex justify-center py-10 print:p-0 print:bg-white print:block">
                {/* Receipt Container */}
                <div className="relative bg-white font-sans text-slate-900 shadow-2xl overflow-hidden print:shadow-none print:border-none"
                    style={{ width: '210mm', minHeight: '148mm', boxSizing: 'border-box' }}>

                    {/* Controls Bar (Hidden in Print) */}
                    <div className="absolute top-4 right-4 flex items-center gap-2 print:hidden z-[100]">
                        <button
                            onClick={() => window.print()}
                            className="flex items-center gap-2 bg-primary text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-primary/90 shadow-lg transition-all active:scale-95"
                        >
                            <FiPrinter size={14} /> Print
                        </button>
                        <button
                            onClick={onClose}
                            className="bg-white/90 backdrop-blur shadow-md hover:bg-white text-slate-500 hover:text-red-500 p-2 rounded-xl transition-all border border-slate-100 active:scale-95"
                        >
                            <FiX size={18} />
                        </button>
                    </div>

                    {/* --- MAIN PRINT AREA --- */}
                    <div className="p-[15mm]">
                        {/* Header Section */}
                        <div className="flex justify-between items-start border-b-2 border-slate-900 pb-6 mb-8">
                            <div className="flex gap-4 items-center">
                                <img src={company.logoUrl ? `${getServerUrl()}${company.logoUrl}` : '/logo.png'} alt="Logo" className="h-16 w-16 object-contain" />
                                <div>
                                    <h1 className="text-2xl font-black tracking-tighter uppercase leading-none">{company.companyName}</h1>
                                    <p className="text-[10px] font-bold text-slate-500 uppercase mt-1 tracking-wider">{company.address}</p>
                                    <p className="text-[10px] font-bold text-slate-500">GSTIN: {company.gstNumber}</p>
                                </div>
                            </div>
                            <div className="text-right">
                                <div className="bg-slate-900 text-white px-4 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-[0.2em] mb-3 inline-block">EMI Receipt</div>
                                <div className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Receipt #</div>
                                <div className="text-lg font-black tracking-tight">{emi.receiptNumber}</div>
                            </div>
                        </div>

                        {/* Info Grid */}
                        <div className="grid grid-cols-2 gap-12 mb-10">
                            <div className="space-y-4">
                                <div>
                                    <h4 className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Customer Details</h4>
                                    <div className="text-sm font-black uppercase">{updatedReg.customer?.name}</div>
                                    <div className="text-xs font-bold text-slate-600 italic">PH: {updatedReg.customer?.phone}</div>
                                </div>
                                <div className="pt-2 border-t border-dashed border-slate-200">
                                    <h4 className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Account Number</h4>
                                    <div className="text-sm font-black tracking-tight text-primary">{updatedReg.accountNumber}</div>
                                </div>
                            </div>
                            <div className="space-y-4 text-right">
                                <div>
                                    <h4 className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Date</h4>
                                    <div className="text-sm font-black uppercase text-slate-700">{new Date(emi.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
                                </div>
                                <div className="pt-2 border-t border-dashed border-slate-200">
                                    <h4 className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Scheme Name</h4>
                                    <div className="text-sm font-black uppercase text-slate-700">{updatedReg.scheme?.name}</div>
                                </div>
                            </div>
                        </div>

                        {/* Financial Table */}
                        <div className="mb-8 overflow-hidden rounded-2xl border border-slate-200">
                            <table className="w-full text-left">
                                <thead className="bg-slate-50 border-b border-slate-200">
                                    <tr>
                                        <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">Description</th>
                                        <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400 text-right">Amount</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    <tr>
                                        <td className="px-6 py-4">
                                            <div className="font-black text-sm uppercase">EMI Installment #{emi.emiNumber}</div>
                                            <div className="text-[10px] font-bold text-slate-400 uppercase mt-0.5">Payment for the month of {new Date(emi.createdAt).toLocaleString('default', { month: 'long', year: 'numeric' })}</div>
                                        </td>
                                        <td className="px-6 py-4 text-right font-black text-lg tracking-tight">₹{Number(emi.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>

                        {/* Payment Breakdown */}
                        {payments && payments.length > 0 && (
                            <div className="mb-8">
                                <h4 className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-3 italic underline decoration-slate-200 underline-offset-4">Payment Methods Used</h4>
                                <div className="flex flex-wrap gap-4">
                                    {payments.map((p, idx) => (
                                        <div key={idx} className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 flex-1 min-w-[200px]">
                                            <div className="flex justify-between items-center mb-1">
                                                <span className="text-[9px] font-black text-slate-400 uppercase tracking-tight">{p.mode}</span>
                                                <span className="text-sm font-black tracking-tight">₹{Number(p.amount).toLocaleString('en-IN')}</span>
                                            </div>
                                            {p.reference && <div className="text-[10px] font-bold text-slate-500 tabular-nums">REF: {p.reference}</div>}
                                            {p.description && p.description.includes('| Bank:') && (
                                                <div className="text-[10px] font-bold text-slate-500 truncate italic">
                                                    {p.description.split('| Bank:')[1].trim()}
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Summary Footer */}
                        <div className="bg-slate-900 text-white rounded-3xl p-8 flex justify-between items-center shadow-2xl">
                            <div className="flex-1 pr-6 border-r border-white/10">
                                <div className="text-[9px] font-black text-white/40 uppercase tracking-widest mb-1">Amount in Words</div>
                                <div className="text-xs font-bold italic text-white/90 leading-relaxed uppercase">{numberToWords(Number(emi.amount))}</div>
                            </div>
                            <div className="pl-10 text-right">
                                <div className="text-[9px] font-black text-white/40 uppercase tracking-widest mb-1">Total Paid This Receipt</div>
                                <div className="text-3xl font-black tracking-tighter tabular-nums">₹{Number(emi.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
                            </div>
                        </div>

                        {/* Footer Signature */}
                        <div className="mt-12 flex justify-between items-end">
                            <div className="text-center w-48 border-t border-slate-200 pt-2">
                                <div className="text-[10px] font-black uppercase text-slate-400 tracking-widest mb-4 italic">Customer Signature</div>
                                <div className="h-6"></div>
                            </div>
                            <div className="text-center w-48 border-t border-slate-200 pt-2">
                                <div className="text-[10px] font-black uppercase text-slate-400 tracking-widest mb-4 italic">Authorised By</div>
                                <div className="h-6"></div>
                            </div>
                        </div>

                        <div className="mt-8 text-center">
                            <p className="text-[9px] font-bold text-slate-300 uppercase tracking-[0.3em]">Thank you for your trust</p>
                            <p className="text-[8px] italic text-slate-300 mt-1">This is a computer generated document.</p>
                        </div>
                    </div>
                </div>
            </div>

            <style jsx global>{`
                @media print {
                    @page { size: A4 portrait; margin: 0; }
                    body { margin: 0 !important; padding: 0 !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; overflow: hidden !important; }
                    #print-emi-root { position: absolute !important; top: 0 !important; left: 0 !important; width: 210mm !important; margin: 0 !important; padding: 0 !important; background: white !important; z-index: 999999 !important; visibility: visible !important; }
                    #print-emi-root * { visibility: visible !important; }
                    body * { visibility: hidden !important; }
                    .print-hidden, button { display: none !important; }
                }
            `}</style>
        </>
    );
}
