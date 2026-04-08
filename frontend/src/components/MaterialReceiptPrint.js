import React, { useState, useEffect } from 'react';
import api, { getServerUrl } from '@/lib/api';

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

const MaterialReceiptPrint = React.forwardRef(({ receipt }, ref) => {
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
    }, []);

    if (!receipt || !company) return null;

    const branch = receipt.branch || {};
    const worker = receipt.worker || {};
    const issue = receipt.issue || {};

    const currentTotalWeight = receipt.items?.reduce((s, i) => s + (parseFloat(i.weight) || 0), 0) || 0;
    const currentTotalPureWeight = receipt.items?.reduce((s, i) => s + (parseFloat(i.pureWeight) || 0), 0) || 0;

    // Balance calculations
    const totalIssued = issue.items?.reduce((sum, item) => sum + parseFloat(item.weight || 0), 0) || 0;
    // We only count receipts that were NOT the current one (if we are editing) OR all receipts if viewing history
    // But since this is a "Print" of a specific receipt, we might want to show the balance AFTER this receipt.
    const totalPreviouslyReceived = issue.receipts?.filter(r => r.status !== 'CANCELLED' && r.id !== receipt.id).reduce((sum, r) => sum + r.items?.reduce((s, i) => s + parseFloat(i.weight || 0), 0), 0) || 0;
    const balanceBeforeThis = totalIssued - totalPreviouslyReceived;
    const balanceAfterThis = balanceBeforeThis - currentTotalWeight;

    return (
        <div ref={ref} className="w-full bg-white print:p-0">
            <div className="max-w-[900px] mx-auto p-4 flex flex-col font-sans text-slate-900 bg-white">

                {/* Top Header */}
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
                            GSTIN: {branch.gstin || company.registrationNumber}
                        </div>
                    </div>
                </div>

                {/* Document Title */}
                <div className="text-center mb-6 border-y-2 border-slate-800 py-1.5 bg-slate-50/50">
                    <span className="text-xl font-black uppercase tracking-[0.4em] text-slate-800"> Material Receipt Voucher</span>
                </div>

                {/* Party & Voucher Info Section */}
                <div className="grid grid-cols-2 gap-8 mb-6 items-start">
                    {/* Left: Worker Details */}
                    <div className="space-y-1 bg-slate-50/30 p-4 rounded-xl border border-slate-100">
                        <div className="flex gap-2">
                            <span className="text-[10px] font-bold text-slate-400 uppercase w-24 shrink-0">Smith / Worker</span>
                            <span className="text-[11px] font-black text-slate-900 uppercase">: {worker.name}</span>
                        </div>
                        <div className="flex gap-2">
                            <span className="text-[10px] font-bold text-slate-400 uppercase w-24 shrink-0">Worker Code</span>
                            <span className="text-[11px] font-black text-slate-900 uppercase">: {worker.code || 'N/A'}</span>
                        </div>
                        <div className="flex gap-2">
                            <span className="text-[10px] font-bold text-slate-400 uppercase w-24 shrink-0">Address</span>
                            <span className="text-[11px] font-bold text-slate-700 leading-tight">: {worker.address || 'N/A'}</span>
                        </div>
                    </div>

                    {/* Right: Voucher Meta */}
                    <div className="space-y-1 bg-slate-50/30 p-4 rounded-xl border border-slate-100">
                        <div className="flex gap-2 justify-end">
                            <span className="text-[10px] font-bold text-slate-400 uppercase w-32 shrink-0 text-right">Receipt Number</span>
                            <span className="text-[11px] font-black text-slate-800 uppercase">: {receipt.receiptNumber}</span>
                        </div>
                        <div className="flex gap-2 justify-end">
                            <span className="text-[10px] font-bold text-slate-400 uppercase w-32 shrink-0 text-right">Receipt Date</span>
                            <span className="text-[11px] font-black text-slate-800">: {new Date(receipt.date).toLocaleDateString()}</span>
                        </div>
                        {issue.issueNumber && (
                             <div className="flex gap-2 justify-end">
                                <span className="text-[10px] font-bold text-slate-400 uppercase w-32 shrink-0 text-right">Against Issue No</span>
                                <span className="text-[11px] font-black text-primary uppercase">: {issue.issueNumber}</span>
                            </div>
                        )}
                        <div className="flex gap-2 justify-end">
                            <span className="text-[10px] font-bold text-slate-400 uppercase w-32 shrink-0 text-right">Job Card Ref.</span>
                            <span className="text-[11px] font-black text-slate-800 uppercase">: {receipt.jobCard?.jobCardNumber || 'DIRECT RECEIPT'}</span>
                        </div>
                    </div>
                </div>

                {/* Items Table */}
                <table className="w-full border-collapse mb-1 mt-4 text-[11px]">
                    <thead className="bg-slate-100/80 border-y border-slate-200">
                        <tr>
                            <th className="py-2 px-2 text-left font-bold text-slate-600 tracking-wider w-8">Sl.</th>
                            <th className="py-2 px-2 text-left font-bold text-slate-600 tracking-wider">Received Item Description</th>
                            <th className="py-2 px-2 text-center font-bold text-slate-600 tracking-wider w-16">Qty</th>
                            <th className="py-2 px-2 text-right font-bold text-slate-600 tracking-wider">Base Touch</th>
                            <th className="py-2 px-2 text-right font-bold text-slate-600 tracking-wider">Weight (g)</th>
                            <th className="py-2 px-2 text-right font-bold text-slate-600 tracking-wider">Pure Wt (g)</th>
                            <th className="py-2 px-2 text-center font-bold text-slate-600 tracking-wider w-24">Type</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {receipt.items?.map((item, idx) => (
                            <tr key={idx} className="font-bold border-b border-slate-50 last:border-0">
                                <td className="py-2 px-2 text-slate-500">{idx + 1}</td>
                                <td className="py-2 px-2 text-slate-900 uppercase font-black">
                                    {item.product?.name || 'GENERIC METAL'}
                                </td>
                                <td className="py-2 px-2 text-center text-slate-900">{item.quantity}</td>
                                <td className="py-2 px-2 text-right text-slate-600">{(parseFloat(item.baseTouch) || 0).toFixed(2)}%</td>
                                <td className="py-2 px-2 text-right text-slate-900 font-bold">{(parseFloat(item.weight) || 0).toFixed(3)}</td>
                                <td className="py-2 px-2 text-right text-primary-dark font-black">{(parseFloat(item.pureWeight) || 0).toFixed(3)}</td>
                                <td className="py-2 px-2 text-center">
                                    {item.isSemiFinished ? (
                                        <span className="bg-purple-100 text-purple-700 px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-tighter">Semi-Finished</span>
                                    ) : (
                                        <span className="bg-green-100 text-green-700 px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-tighter">Finished</span>
                                    )}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                    <tfoot className="border-y border-slate-200 bg-slate-50/50">
                        <tr className="font-bold text-[12px]">
                            <td colSpan="2" className="py-3 px-2 text-slate-800 uppercase tracking-widest text-right">Current Receipt Total</td>
                            <td className="py-3 px-2 text-center text-slate-900">{receipt.items?.reduce((s, i) => s + (parseInt(i.quantity) || 0), 0)} Pcs</td>
                            <td className="py-3 px-2"></td>
                            <td className="py-3 px-2 text-right text-primary font-black text-sm">{currentTotalWeight.toFixed(3)}</td>
                            <td className="py-3 px-2 text-right text-primary-dark font-black text-sm">{currentTotalPureWeight.toFixed(3)}</td>
                            <td className="py-3 px-2"></td>
                        </tr>
                    </tfoot>
                </table>

                {/* Summary & Balance calculation */}
                <div className="grid grid-cols-2 gap-4 mt-6">
                    <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 space-y-2">
                        <h4 className="text-[10px] font-black uppercase text-slate-400 border-b border-slate-200 pb-1">Calculation Summary</h4>
                        <div className="flex justify-between text-[11px] font-bold">
                            <span className="text-slate-500">Total Issued weight:</span>
                            <span className="text-slate-900">{totalIssued.toFixed(3)}g</span>
                        </div>
                        <div className="flex justify-between text-[11px] font-bold">
                            <span className="text-slate-500">Prev. Received weight:</span>
                            <span className="text-slate-900">-{totalPreviouslyReceived.toFixed(3)}g</span>
                        </div>
                        <div className="flex justify-between text-[11px] font-black border-t border-slate-200 pt-1">
                            <span className="text-slate-500 uppercase text-[9px]">Bal. Before This:</span>
                            <span className="text-primary">{balanceBeforeThis.toFixed(3)}g</span>
                        </div>
                         <div className="flex justify-between text-[11px] font-black bg-white p-2 rounded border border-slate-200 mt-1">
                            <span className="text-slate-500 uppercase text-[9px]">Remaining Balance:</span>
                            <span className={balanceAfterThis > 0.001 ? 'text-green-600' : 'text-red-600'}>
                                {balanceAfterThis.toFixed(3)}g
                            </span>
                        </div>
                    </div>

                    <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 flex flex-col justify-center">
                         <h4 className="text-[10px] font-black uppercase text-slate-400 mb-1">Total Weight Received</h4>
                         <div className="text-[14px] font-black text-slate-900 uppercase italic">
                            {numberToWords(currentTotalWeight).replace('Only', 'Grams Only')}
                        </div>
                    </div>
                </div>

                {/* Remarks Section */}
                {receipt.remarks && (
                    <div className="mt-4 p-4 border border-dashed border-slate-200 rounded-xl">
                        <h4 className="text-[10px] font-black uppercase text-slate-400 mb-1">Remarks</h4>
                        <p className="text-[11px] font-semibold text-slate-600 leading-relaxed italic">
                            "{receipt.remarks}"
                        </p>
                    </div>
                )}

                 {/* Signature Area */}
                 <div className="mt-auto pt-16 flex justify-between items-end pb-8">
                    <div className="text-center w-56 pt-2 border-t border-slate-200">
                        <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1">Worker's Signature</p>
                        <p className="text-[11px] font-black text-slate-800 uppercase">{worker.name}</p>
                    </div>
                    <div className="text-center w-64 pt-2 border-t-2 border-slate-900">
                        <p className="text-[10px] font-black uppercase text-slate-900 tracking-widest mb-1">Receiver's Signature</p>
                        <p className="text-[9px] font-bold text-slate-500 uppercase">For {branch.name || company.companyName}</p>
                    </div>
                </div>
            </div>

            <style jsx global>{`
                @media print {
                    @page {
                        size: A4 portrait;
                        margin: 10mm;
                    }
                }
            `}</style>
        </div>
    );
});

export default MaterialReceiptPrint;
