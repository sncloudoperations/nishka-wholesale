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

export default function AccountingVoucherPrint({ voucher, company: propsCompany, onClose, autoPrint = true, standalone = true }) {
    const [company, setCompany] = useState(propsCompany || null);

    useEffect(() => {
        if (propsCompany) {
            setCompany(propsCompany);
            return;
        }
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
    }, [autoPrint, propsCompany]);

    if (!voucher || !company) return null;

    let voucherTitle = 'ACCOUNTING VOUCHER';
    if (voucher.voucherType === 'RECEIPT') voucherTitle = 'RECEIPT VOUCHER';
    else if (voucher.voucherType === 'PAYMENT') voucherTitle = 'PAYMENT VOUCHER';
    else if (voucher.voucherType === 'CONTRA') voucherTitle = 'CONTRA VOUCHER';
    else if (voucher.voucherType === 'JOURNAL') voucherTitle = 'JOURNAL VOUCHER';

    let totalDebit = 0;
    let totalCredit = 0;

    const content = (
        <div className={`relative bg-white font-sans text-slate-900 ${standalone ? 'shadow-2xl' : ''} overflow-hidden print:shadow-none print:border-none mx-auto`}
            style={{ width: '297mm', minHeight: '210mm', boxSizing: 'border-box' }}>

            {/* Controls Bar (Hidden in Print) */}
            {standalone && (
                <div className="absolute top-4 right-4 flex items-center gap-2 print:hidden z-[100]">
                    {!autoPrint && (
                        <button
                            onClick={() => window.print()}
                            className="flex items-center gap-2 bg-primary text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-primary-dark shadow-lg shadow-primary/20 transition-all active:scale-95"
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
            )}

            {/* --- MAIN PRINT AREA (A4 Landscape) --- */}
            <div className="p-[15mm] h-full flex flex-col justify-between">
                
                {/* Header Section */}
                <div className="flex justify-between items-start border-b-[3px] border-slate-800 pb-4 mb-6">
                    <div className="flex items-start gap-6">
                        {company.logoUrl && (
                            <img src={`${getServerUrl()}${company.logoUrl}`} alt="Logo" className="h-20 object-contain" />
                        )}
                        <div>
                            <h1 className="text-3xl font-black text-slate-900 uppercase tracking-tight">{company.companyName}</h1>
                            <p className="text-sm font-medium text-slate-700 mt-1">{company.address}</p>
                            <div className="flex gap-4 mt-1 text-[11px] font-bold text-slate-600">
                                {company.phone && <span>Phone: {company.phone}</span>}
                                {company.email && <span>Email: {company.email}</span>}
                                {company.gstNumber && <span className="uppercase">GSTIN: {company.gstNumber}</span>}
                            </div>
                        </div>
                    </div>
                    <div className="text-right">
                        <div className="inline-block border-2 border-slate-800 px-6 py-2 rounded-lg bg-slate-50">
                            <h2 className="text-2xl font-black uppercase text-slate-900 tracking-widest">{voucherTitle}</h2>
                        </div>
                    </div>
                </div>

                {/* Metadata Section */}
                <div className="grid grid-cols-4 gap-4 mb-6 bg-slate-50 p-4 border border-slate-200 rounded-lg">
                    <div className="flex flex-col">
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Voucher Number</span>
                        <span className="text-sm font-black text-slate-900 uppercase">{voucher.voucherNumber}</span>
                    </div>
                    <div className="flex flex-col">
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Date</span>
                        <span className="text-sm font-bold text-slate-900">{new Date(voucher.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                    </div>
                    <div className="flex flex-col">
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Branch</span>
                        <span className="text-sm font-bold text-slate-900 uppercase">{voucher.branch?.name || '-'}</span>
                    </div>
                    <div className="flex flex-col">
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Reference</span>
                        <span className="text-sm font-bold text-slate-900 uppercase">{voucher.reference || '-'}</span>
                    </div>
                </div>

                {/* Ledger Entries Table */}
                <div className="flex-grow">
                    <table className="w-full text-sm text-slate-900 border-collapse">
                        <thead className="bg-slate-800 text-white">
                            <tr>
                                <th className="py-3 px-4 text-left font-bold uppercase tracking-wider w-[5%] border border-slate-800">#</th>
                                <th className="py-3 px-4 text-left font-bold uppercase tracking-wider border border-slate-800">Account Particulars</th>
                                <th className="py-3 px-4 text-right font-bold uppercase tracking-wider w-[18%] border border-slate-800">Debit (₹)</th>
                                <th className="py-3 px-4 text-right font-bold uppercase tracking-wider w-[18%] border border-slate-800">Credit (₹)</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 border border-slate-300">
                            {voucher.entries?.map((entry, idx) => {
                                const amount = parseFloat(entry.amount || 0);
                                const isDebit = !!entry.debitLedgerId;
                                if (isDebit) totalDebit += amount;
                                else totalCredit += amount;

                                return (
                                    <tr key={idx} className="align-top">
                                        <td className="py-3 px-4 text-center font-medium border-x border-slate-300">{idx + 1}</td>
                                        <td className="py-3 px-4 border-x border-slate-300">
                                            <div className="font-bold text-base">
                                                {isDebit ? 'By ' : 'To '} 
                                                {entry.debitLedger?.name || entry.creditLedger?.name}
                                            </div>
                                            {entry.description && (
                                                <div className="text-xs font-medium text-slate-600 italic mt-1 bg-slate-50 p-1.5 rounded inline-block">
                                                    Narration: {entry.description}
                                                </div>
                                            )}
                                        </td>
                                        <td className="py-3 px-4 text-right font-semibold tabular-nums border-x border-slate-300">
                                            {isDebit ? amount.toLocaleString('en-IN', { minimumFractionDigits: 2 }) : ''}
                                        </td>
                                        <td className="py-3 px-4 text-right font-semibold tabular-nums border-x border-slate-300">
                                            {!isDebit ? amount.toLocaleString('en-IN', { minimumFractionDigits: 2 }) : ''}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                        <tfoot>
                            <tr className="bg-slate-100 font-black border-2 border-slate-800">
                                <td colSpan="2" className="py-3 px-4 text-right uppercase tracking-wider border-r border-slate-800 text-slate-700">
                                    Total Amount
                                </td>
                                <td className="py-3 px-4 text-right tabular-nums border-r border-slate-800">
                                    ₹{totalDebit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                </td>
                                <td className="py-3 px-4 text-right tabular-nums">
                                    ₹{totalCredit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                </td>
                            </tr>
                        </tfoot>
                    </table>
                </div>

                {/* Footer Section */}
                <div className="mt-8 border-t-[3px] border-slate-800 pt-6">
                    <div className="grid grid-cols-2 gap-8">
                        <div>
                            {voucher.narration && (
                                <div className="mb-4">
                                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1">Overall Narration / Remarks</span>
                                    <p className="text-sm font-medium text-slate-800 italic bg-slate-50 p-3 rounded-lg border border-slate-200">
                                        {voucher.narration}
                                    </p>
                                </div>
                            )}
                            <div>
                                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1">Amount (in words)</span>
                                <p className="text-sm font-black text-slate-900 uppercase">
                                    {numberToWords(Math.max(totalDebit, totalCredit))}
                                </p>
                            </div>
                        </div>

                        {/* Signatures */}
                        <div className="flex justify-between items-end pl-8">
                            <div className="w-40 border-t-2 border-slate-400 pt-2 text-center">
                                <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">Prepared By</span>
                            </div>
                            <div className="w-40 border-t-2 border-slate-400 pt-2 text-center">
                                <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">Checked By</span>
                            </div>
                            <div className="w-48 border-t-2 border-slate-800 pt-2 text-center">
                                <span className="text-xs font-black text-slate-900 uppercase tracking-wider">Authorised Signatory</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );

    if (!standalone) return content;

    return (
        <>
            <div id="print-voucher-root" className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[999999] overflow-auto flex justify-center py-10 print:p-0 print:bg-white print:block">
                {content}
            </div>

            <style jsx global>{`
                @media print {
                    @page { size: A4 landscape; margin: 0; }
                    body { margin: 0 !important; padding: 0 !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; overflow: hidden !important; }
                    #print-voucher-root { position: absolute !important; top: 0 !important; left: 0 !important; width: 297mm !important; height: 210mm !important; margin: 0 !important; padding: 0 !important; background: white !important; z-index: 999999 !important; visibility: visible !important; overflow: hidden !important; }
                    #print-voucher-root * { visibility: visible !important; }
                    #print-voucher-root > div { width: 297mm !important; height: 210mm !important; margin: 0 !important; position: relative !important; box-sizing: border-box !important; overflow: hidden !important; }
                    body * { visibility: hidden !important; }
                    .print-hidden, button { display: none !important; }
                }
            `}</style>
        </>
    );
}
