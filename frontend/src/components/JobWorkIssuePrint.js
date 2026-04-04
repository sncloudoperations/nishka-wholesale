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

export default function JobWorkIssuePrint({ issue, onClose, autoPrint = true }) {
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

    if (!issue || !company) return null;

    const totalGross = (issue.items || []).reduce((sum, item) => sum + parseFloat(item.grossWeight || 0), 0);
    const totalNet = (issue.items || []).reduce((sum, item) => sum + parseFloat(item.netWeight || 0), 0);
    const totalPure = (issue.items || []).reduce((sum, item) => sum + parseFloat(item.pureWeight || 0), 0);
    const totalGst = (issue.items || []).reduce((sum, item) => sum + parseFloat(item.gstAmount || 0), 0);

    const content = (
        <div className="relative bg-white font-sans text-slate-900 overflow-hidden print:shadow-none print:border-none shadow-2xl"
            style={{ width: '210mm', height: '286mm', boxSizing: 'border-box' }}>

            {/* Controls Bar */}
            <div className="absolute top-4 right-4 flex items-center gap-2 print:hidden z-[100]">
                <button
                    onClick={() => window.print()}
                    className="flex items-center gap-2 bg-primary text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-primary-dark shadow-lg shadow-primary/20 transition-all active:scale-95"
                >
                    <FiPrinter size={14} /> Print Now
                </button>
                <button
                    onClick={onClose}
                    className="bg-white/90 backdrop-blur shadow-md hover:bg-white text-slate-500 hover:text-red-500 p-2 rounded-xl transition-all border border-slate-100 active:scale-95"
                >
                    <FiX size={18} />
                </button>
            </div>

            <div className="p-[12mm] h-full flex flex-col">
                {/* Header */}
                <div className="flex justify-between items-start mb-4">
                    <img src={company.logoUrl ? `${getServerUrl()}${company.logoUrl}` : '/logo.png'} alt="Logo" className="h-16 object-contain" />
                    <div className="text-right">
                        <h1 className="text-2xl font-black text-slate-900 uppercase tracking-tight">{company.companyName}</h1>
                        <p className="text-[11px] font-bold text-slate-800 leading-tight uppercase mt-0.5">{company.address}</p>
                        <p className="text-[11px] font-bold text-slate-800 mt-0.5">Ph: {company.phone || 'N/A'}</p>
                        <p className="text-[11px] font-black text-slate-900 mt-0.5 uppercase tracking-wide">GSTIN: {company.gstNumber}</p>
                    </div>
                </div>

                <div className="text-center mb-6 border-y border-slate-200 py-2 bg-slate-50">
                    <h2 className="text-[16px] font-black uppercase text-slate-900 tracking-widest">Job Work Issue Voucher</h2>
                </div>

                {/* Metadata */}
                <div className="grid grid-cols-2 gap-8 mb-6 text-[11px]">
                    <div className="space-y-2">
                        <div className="flex gap-4"><span className="w-24 font-bold text-slate-500 uppercase">Worker/Supplier</span><span className="font-black uppercase">{issue.supplier?.name}</span></div>
                        <div className="flex gap-4"><span className="w-24 font-bold text-slate-500 uppercase">Branch</span><span className="font-bold uppercase">{issue.branch?.name || 'N/A'}</span></div>
                        <div className="flex gap-4"><span className="w-24 font-bold text-slate-500 uppercase">Process Type</span><span className="font-bold">{issue.processType?.name || 'N/A'}</span></div>
                        <div className="flex gap-4"><span className="w-24 font-bold text-slate-500 uppercase">Transaction</span><span className="font-bold">{issue.transactionMode || 'N/A'}</span></div>
                    </div>
                    <div className="space-y-2">
                        <div className="flex gap-4"><span className="w-32 font-bold text-slate-500 uppercase">Voucher Number</span><span className="font-black">{issue.issueNumber}</span></div>
                        <div className="flex gap-4"><span className="w-32 font-bold text-slate-500 uppercase">Issue Date</span><span className="font-bold">{new Date(issue.issueDate).toLocaleDateString('en-GB')}</span></div>
                        <div className="flex gap-4"><span className="w-32 font-bold text-slate-500 uppercase">Delivered By</span><span className="font-bold uppercase">{issue.deliveredBy || 'N/A'}</span></div>
                        <div className="flex gap-4"><span className="w-32 font-bold text-slate-500 uppercase">Rate Fixing</span><span className={`font-black uppercase ${issue.rateFixing ? 'text-emerald-600' : 'text-slate-400'}`}>{issue.rateFixing ? 'YES (FIXED)' : 'NO (NOT FIXED)'}</span></div>
                        {issue.vehicleNumber && <div className="flex gap-4"><span className="w-32 font-bold text-slate-500 uppercase">Vehicle No</span><span className="font-black uppercase">{issue.vehicleNumber}</span></div>}
                    </div>
                </div>

                {/* Items Table */}
                <div className="flex-grow">
                    <table className="w-full text-[10px]">
                        <thead className="bg-slate-100 border-y border-slate-300">
                            <tr>
                                <th className="py-2 px-3 text-left font-black uppercase">Product</th>
                                <th className="py-2 px-3 text-left font-black uppercase w-20">Barcode</th>
                                <th className="py-2 px-3 text-right font-black uppercase w-16">Gross</th>
                                <th className="py-2 px-3 text-right font-black uppercase w-16">Stone</th>
                                <th className="py-2 px-3 text-right font-black uppercase w-16">Net</th>
                                <th className="py-2 px-3 text-right font-black uppercase w-12">Tch%</th>
                                <th className="py-2 px-3 text-right font-black uppercase w-16">Pure</th>
                                <th className="py-2 px-3 text-right font-black uppercase w-20">Rate</th>
                                <th className="py-2 px-3 text-right font-black uppercase w-10">GST%</th>
                                <th className="py-2 px-3 text-right font-black uppercase w-20">GST Amt</th>
                                <th className="py-2 px-3 text-right font-black uppercase w-24">Total</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {issue.items?.map((item, idx) => (
                                <tr key={idx} className="align-top italic font-medium">
                                    <td className="py-2.5 px-3 uppercase font-bold">{item.product?.name}</td>
                                    <td className="py-2.5 px-3 uppercase">{item.barcodeNo || '-'}</td>
                                    <td className="py-2.5 px-3 text-right">{parseFloat(item.grossWeight).toFixed(3)}g</td>
                                    <td className="py-2.5 px-3 text-right">{parseFloat(item.stoneWeight).toFixed(3)}g</td>
                                    <td className="py-2.5 px-3 text-right font-bold">{parseFloat(item.netWeight).toFixed(3)}g</td>
                                    <td className="py-2.5 px-3 text-right">{parseFloat(item.touch)}%</td>
                                    <td className="py-2.5 px-3 text-right font-black text-slate-700">{parseFloat(item.pureWeight).toFixed(3)}g</td>
                                    <td className="py-2.5 px-3 text-right">{parseFloat(item.metalRate).toLocaleString()}</td>
                                    <td className="py-2.5 px-3 text-right">{parseFloat(item.gstPercent)}%</td>
                                    <td className="py-2.5 px-3 text-right font-bold">₹{parseFloat(item.gstAmount || 0).toFixed(2)}</td>
                                    <td className="py-2.5 px-3 text-right font-black">₹{parseFloat(item.totalAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                </tr>
                            ))}
                        </tbody>
                        <tfoot className="border-t-2 border-slate-300 font-black bg-slate-50 uppercase text-[10px]">
                            <tr>
                                <td colSpan="2" className="py-3 px-3">Grand Totals</td>
                                <td className="py-3 px-3 text-right">{totalGross.toFixed(3)}g</td>
                                <td className="py-3 px-3 text-right border-x border-slate-200/50 opacity-30">-</td>
                                <td className="py-3 px-3 text-right font-black">{totalNet.toFixed(3)}g</td>
                                <td className="py-3 px-3 text-right border-x border-slate-200/50 opacity-30">-</td>
                                <td className="py-3 px-3 text-right text-amber-700">{totalPure.toFixed(3)}g</td>
                                <td colSpan="2" className="py-3 px-3 text-right border-x border-slate-200/50 opacity-30">-</td>
                                <td className="py-3 px-3 text-right font-bold text-slate-500">₹{totalGst.toFixed(2)}</td>
                                <td className="py-3 px-3 text-right text-xs">₹{parseFloat(issue.totalAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                            </tr>
                        </tfoot>
                    </table>
                </div>

                {/* Footer */}
                <div className="mt-4 pt-6 border-t border-slate-200">
                    <div className="grid grid-cols-2 gap-8">
                        <div>
                            <p className="text-[10px] font-black uppercase text-slate-400 mb-1 italic">Amount in Words</p>
                            <p className="text-[11px] font-black uppercase italic">{numberToWords(issue.totalAmount)}</p>
                            <div className="mt-6">
                                <p className="text-[10px] font-black uppercase text-slate-400 mb-1">Remarks</p>
                                <p className="text-[11px] italic font-medium text-slate-700">{issue.remarks || 'N/A'}</p>
                            </div>
                        </div>
                        <div className="flex items-end justify-end">
                            <div className="text-center w-64 border-t border-slate-300 pt-2 font-black uppercase text-[11px] italic">Authorised Signature</div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );

    return (
        <>
            <div id="print-job-work-root" className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[999999] overflow-auto flex justify-center py-10 print:p-0 print:bg-white print:block">
                {content}
            </div>
            <style jsx global>{`
                @media print {
                    @page { size: A4 portrait; margin: 0; }
                    body { margin: 0 !important; padding: 0 !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; overflow: hidden !important; }
                    #print-job-work-root { position: absolute !important; top: 0 !important; left: 0 !important; width: 210mm !important; height: 297mm !important; margin: 0 !important; padding: 0 !important; background: white !important; z-index: 999999 !important; visibility: visible !important; overflow: hidden !important; }
                    #print-job-work-root * { visibility: visible !important; }
                    body * { visibility: hidden !important; }
                    .print-hidden, button { display: none !important; }
                }
            `}</style>
        </>
    );
}
