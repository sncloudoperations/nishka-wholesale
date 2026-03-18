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
    const [pageSize, setPageSize] = useState('A4'); // A4 or A5
    const [orientation, setOrientation] = useState('portrait'); // portrait or landscape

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

    const isA5 = pageSize === 'A5';
    const isLandscape = orientation === 'landscape';

    // Dimensions in mm
    const dims = {
        A4: { p: [210, 297], l: [297, 210] },
        A5: { p: [148, 210], l: [210, 148] }
    };

    const currentWidth = dims[pageSize][isLandscape ? 'l' : 'p'][0];
    const currentHeight = dims[pageSize][isLandscape ? 'l' : 'p'][1];

    let totalDebit = 0;
    let totalCredit = 0;

    const content = (
        <div className={`relative bg-white font-sans text-slate-900 ${standalone ? 'shadow-2xl' : ''} overflow-hidden print:shadow-none print:border-none mx-auto transition-all duration-300`}
            style={{ 
                width: `${currentWidth}mm`, 
                minHeight: `${currentHeight}mm`, 
                boxSizing: 'border-box' 
            }}>

            {/* Controls Bar (Hidden in Print) */}
            {standalone && (
                <div className="absolute top-4 right-4 flex items-center gap-2 print:hidden z-[100]">
                    <div className="flex bg-white/90 backdrop-blur rounded-xl border border-slate-100 p-1 gap-1 shadow-md">
                        <button
                            onClick={() => setPageSize('A4')}
                            className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase transition-all ${pageSize === 'A4' ? 'bg-slate-800 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-100'}`}
                        >
                            A4
                        </button>
                        <button
                            onClick={() => setPageSize('A5')}
                            className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase transition-all ${pageSize === 'A5' ? 'bg-slate-800 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-100'}`}
                        >
                            A5
                        </button>
                    </div>

                    <div className="flex bg-white/90 backdrop-blur rounded-xl border border-slate-100 p-1 gap-1 shadow-md">
                        <button
                            onClick={() => setOrientation('portrait')}
                            className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase transition-all ${orientation === 'portrait' ? 'bg-slate-800 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-100'}`}
                        >
                            Portrait
                        </button>
                        <button
                            onClick={() => setOrientation('landscape')}
                            className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase transition-all ${orientation === 'landscape' ? 'bg-slate-800 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-100'}`}
                        >
                            Landscape
                        </button>
                    </div>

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

            {/* --- MAIN PRINT AREA --- */}
            <div className={`${isA5 ? 'p-[8mm]' : 'p-[15mm]'} h-full flex flex-col justify-between`}>
                
                {/* Header Section */}
                <div className={`flex justify-between items-start border-b-[3px] border-slate-800 ${isA5 ? 'pb-2 mb-3' : 'pb-4 mb-6'}`}>
                    <div className="flex items-start gap-4">
                        {company.logoUrl && (
                            <img src={`${getServerUrl()}${company.logoUrl}`} alt="Logo" className={`${isA5 ? 'h-14' : 'h-20'} object-contain`} />
                        )}
                        <div>
                            <h1 className={`${isA5 ? 'text-xl' : 'text-3xl'} font-black text-slate-900 uppercase tracking-tight`}>{company.companyName}</h1>
                            <p className={`${isA5 ? 'text-[10px]' : 'text-sm'} font-medium text-slate-700 mt-0.5`}>{voucher.branch?.address || company.address}</p>
                            <div className={`flex flex-wrap gap-x-4 gap-y-1 mt-1 ${isA5 ? 'text-[9px]' : 'text-[11px]'} font-bold text-slate-600`}>
                                {(voucher.branch?.phone || company.phone) && <span>Ph: {voucher.branch?.phone || company.phone}</span>}
                                {(voucher.branch?.email || company.email) && <span>Email: {voucher.branch?.email || company.email}</span>}
                                {(voucher.branch?.gstin || company.gstNumber) && <span className="uppercase">GST: {voucher.branch?.gstin || company.gstNumber}</span>}
                            </div>
                        </div>
                    </div>
                    <div className="text-right">
                        <div className={`inline-block border-2 border-slate-800 ${isA5 ? 'px-3 py-1.5' : 'px-6 py-2'} rounded-lg bg-slate-50`}>
                            <h2 className={`${isA5 ? 'text-base' : 'text-2xl'} font-black uppercase text-slate-900 tracking-widest`}>{voucherTitle}</h2>
                        </div>
                    </div>
                </div>

                {/* Metadata Section */}
                <div className={`grid grid-cols-4 gap-4 ${isA5 ? 'mb-3' : 'mb-6'} bg-slate-50 ${isA5 ? 'p-2' : 'p-4'} border border-slate-200 rounded-lg`}>
                    <div className="flex flex-col">
                        <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider">Voucher No</span>
                        <span className={`${isA5 ? 'text-xs' : 'text-sm'} font-black text-slate-900 uppercase`}>{voucher.voucherNumber}</span>
                    </div>
                    <div className="flex flex-col">
                        <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider">Date</span>
                        <span className={`${isA5 ? 'text-xs' : 'text-sm'} font-bold text-slate-900`}>{new Date(voucher.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                    </div>
                    <div className="flex flex-col">
                        <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider">Branch</span>
                        <span className={`${isA5 ? 'text-xs' : 'text-sm'} font-bold text-slate-900 uppercase`}>{voucher.branch?.name || '-'}</span>
                    </div>
                    <div className="flex flex-col">
                        <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider">Ref</span>
                        <span className={`${isA5 ? 'text-xs' : 'text-sm'} font-bold text-slate-900 uppercase`}>{voucher.reference || '-'}</span>
                    </div>
                </div>

                {/* Ledger Entries Table */}
                <div className="flex-grow">
                    <table className="w-full text-sm text-slate-900 border-collapse">
                        <thead className="bg-slate-800 text-white">
                            <tr>
                                <th className={`${isA5 ? 'py-1.5 px-3' : 'py-3 px-4'} text-left font-bold uppercase tracking-wider w-[5%] border border-slate-800 ${isA5 ? 'text-[10px]' : ''}`}>#</th>
                                <th className={`${isA5 ? 'py-1.5 px-3' : 'py-3 px-4'} text-left font-bold uppercase tracking-wider border border-slate-800 ${isA5 ? 'text-[10px]' : ''}`}>Account Particulars</th>
                                {voucher.voucherType !== 'RECEIPT' && (
                                    <th className={`${isA5 ? 'py-1.5 px-3' : 'py-3 px-4'} text-right font-bold uppercase tracking-wider w-[20%] border border-slate-800 ${isA5 ? 'text-[10px]' : ''}`}>Debit (₹)</th>
                                )}
                                {voucher.voucherType !== 'PAYMENT' && (
                                    <th className={`${isA5 ? 'py-1.5 px-3' : 'py-3 px-4'} text-right font-bold uppercase tracking-wider w-[20%] border border-slate-800 ${isA5 ? 'text-[10px]' : ''}`}>Credit (₹)</th>
                                )}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 border border-slate-300">
                            {(() => {
                                let displayedEntries = voucher.entries || [];
                                const isPayment = voucher.voucherType === 'PAYMENT';
                                const isReceipt = voucher.voucherType === 'RECEIPT';

                                // Calculate all totals for footer (including hidden entries)
                                let tempTotalDebit = 0;
                                let tempTotalCredit = 0;
                                voucher.entries?.forEach(e => {
                                    const amt = parseFloat(e.amount || 0);
                                    if (e.debitLedgerId) tempTotalDebit += amt;
                                    else tempTotalCredit += amt;
                                });
                                totalDebit = tempTotalDebit;
                                totalCredit = tempTotalCredit;

                                // Filter for display if Payment/Receipt
                                if (isPayment) {
                                    displayedEntries = displayedEntries.filter(e => !!e.debitLedgerId);
                                } else if (isReceipt) {
                                    displayedEntries = displayedEntries.filter(e => !e.debitLedgerId);
                                }

                                return displayedEntries.map((entry, idx) => {
                                    const amount = parseFloat(entry.amount || 0);
                                    const isDebit = !!entry.debitLedgerId;

                                    return (
                                        <tr key={idx} className="align-top">
                                            <td className={`${isA5 ? 'py-1.5 px-3' : 'py-3 px-4'} text-center font-medium border-x border-slate-300 ${isA5 ? 'text-[11px]' : ''}`}>{idx + 1}</td>
                                            <td className={`${isA5 ? 'py-1.5 px-3' : 'py-3 px-4'} border-x border-slate-300`}>
                                                <div className={`font-bold ${isA5 ? 'text-sm' : 'text-base'}`}>
                                                    {isDebit ? 'By ' : 'To '} 
                                                    {entry.debitLedger?.name || entry.creditLedger?.name}
                                                </div>
                                                {entry.description && (
                                                    <div className={`${isA5 ? 'text-[10px]' : 'text-xs'} font-medium text-slate-600 italic mt-0.5 bg-slate-50 ${isA5 ? 'p-1' : 'p-1.5'} rounded inline-block`}>
                                                        Narration: {entry.description}
                                                    </div>
                                                )}
                                            </td>
                                            {isReceipt ? null : (
                                                <td className={`${isA5 ? 'py-1.5 px-3' : 'py-3 px-4'} text-right font-semibold tabular-nums border-x border-slate-300 ${isA5 ? 'text-[11px]' : ''}`}>
                                                    {isDebit ? amount.toLocaleString('en-IN', { minimumFractionDigits: 2 }) : ''}
                                                </td>
                                            )}
                                            {isPayment ? null : (
                                                <td className={`${isA5 ? 'py-1.5 px-3' : 'py-3 px-4'} text-right font-semibold tabular-nums border-x border-slate-300 ${isA5 ? 'text-[11px]' : ''}`}>
                                                    {!isDebit ? amount.toLocaleString('en-IN', { minimumFractionDigits: 2 }) : ''}
                                                </td>
                                            )}
                                        </tr>
                                    );
                                });
                            })()}
                        </tbody>
                        <tfoot>
                            <tr className={`bg-slate-100 font-black border-2 border-slate-800 ${isA5 ? 'text-[11px]' : ''}`}>
                                <td colSpan="2" className={`${isA5 ? 'py-2 px-3' : 'py-3 px-4'} text-right uppercase tracking-wider border-r border-slate-800 text-slate-700`}>
                                    Total Amount
                                </td>
                                {voucher.voucherType !== 'RECEIPT' && (
                                    <td className={`${isA5 ? 'py-2 px-3' : 'py-3 px-4'} text-right tabular-nums ${voucher.voucherType !== 'PAYMENT' ? 'border-r border-slate-800' : ''}`}>
                                        ₹{totalDebit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                    </td>
                                )}
                                {voucher.voucherType !== 'PAYMENT' && (
                                    <td className={`${isA5 ? 'py-2 px-3' : 'py-3 px-4'} text-right tabular-nums`}>
                                        ₹{totalCredit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                    </td>
                                )}
                            </tr>
                        </tfoot>
                    </table>
                </div>

                {/* Footer Section */}
                <div className={`mt-6 border-t-[3px] border-slate-800 ${isA5 ? 'pt-3' : 'pt-6'}`}>
                    <div className={`grid ${isA5 ? 'grid-cols-1 gap-4' : 'grid-cols-2 gap-8'}`}>
                        <div className="space-y-4">
                            {voucher.narration && (
                                <div>
                                    <span className={`${isA5 ? 'text-[9px]' : 'text-[11px]'} font-bold text-slate-500 uppercase tracking-wider block mb-1`}>Narration / Remarks</span>
                                    <p className={`${isA5 ? 'text-[11px] p-2' : 'text-sm p-3'} font-medium text-slate-800 italic bg-slate-50 rounded-lg border border-slate-200`}>
                                        {voucher.narration}
                                    </p>
                                </div>
                            )}
                            <div>
                                <span className={`${isA5 ? 'text-[9px]' : 'text-[11px]'} font-bold text-slate-500 uppercase tracking-wider block mb-1`}>Amount (in words)</span>
                                <p className={`${isA5 ? 'text-[11px]' : 'text-sm'} font-black text-slate-900 uppercase leading-tight`}>
                                    {numberToWords(Math.max(totalDebit, totalCredit))}
                                </p>
                            </div>
                        </div>

                        {/* Signatures */}
                        <div className={`flex justify-between items-end ${isA5 ? 'mt-4 pt-8 border-t border-slate-100' : 'pl-8'}`}>
                            <div className={`${isA5 ? 'w-full' : 'w-40'} border-t-2 border-slate-400 pt-2 text-center`}>
                                <span className={`${isA5 ? 'text-[9px]' : 'text-xs'} font-bold text-slate-600 uppercase tracking-wider`}>Prepared By</span>
                            </div>
                            <div className={`${isA5 ? 'w-full mx-4' : 'w-40 mx-0'} border-t-2 border-slate-400 pt-2 text-center`}>
                                <span className={`${isA5 ? 'text-[9px]' : 'text-xs'} font-bold text-slate-600 uppercase tracking-wider`}>Checked By</span>
                            </div>
                            <div className={`${isA5 ? 'w-full' : 'w-48'} border-t-2 border-slate-800 pt-2 text-center`}>
                                <span className={`${isA5 ? 'text-[9px]' : 'text-xs'} font-black text-slate-900 uppercase tracking-wider`}>Authorised Sign</span>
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
                    @page { size: ${pageSize} ${orientation}; margin: 0; }
                    body { margin: 0 !important; padding: 0 !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; overflow: hidden !important; }
                    #print-voucher-root { position: absolute !important; top: 0 !important; left: 0 !important; width: ${currentWidth}mm !important; height: ${currentHeight}mm !important; margin: 0 !important; padding: 0 !important; background: white !important; z-index: 999999 !important; visibility: visible !important; overflow: hidden !important; }
                    #print-voucher-root * { visibility: visible !important; }
                    #print-voucher-root > div { width: ${currentWidth}mm !important; height: ${currentHeight}mm !important; margin: 0 !important; position: relative !important; box-sizing: border-box !important; overflow: hidden !important; }
                    body * { visibility: hidden !important; }
                    .print-hidden, button { display: none !important; }
                }
            `}</style>
        </>
    );
}
