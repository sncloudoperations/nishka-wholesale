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

export default function JobWorkIssueChallan({ issue, onClose, autoPrint = true }) {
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
    const totalNetWeight = (issue.items || []).reduce((sum, item) => sum + parseFloat(item.netWeight || 0), 0);
    const totalAmount = parseFloat(issue.totalAmount || 0);

    const content = (
        <div className="relative bg-white font-sans text-slate-900 overflow-hidden print:shadow-none print:border-none shadow-2xl"
            style={{ width: '210mm', minHeight: '286mm', boxSizing: 'border-box', margin: '0 auto' }}>

            {/* Controls Bar */}
            <div className="absolute top-4 right-4 flex items-center gap-2 print:hidden z-[100]">
                <button
                    onClick={() => window.print()}
                    className="flex items-center gap-2 bg-primary text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-primary-dark shadow-lg shadow-primary/20 transition-all active:scale-95"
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

            <div className="p-[12mm] h-full flex flex-col">
                {/* Header Section */}
                <div className="flex justify-between items-start mb-6 border-b-2 border-slate-900 pb-4">
                    <div className="w-1/4">
                       <img src={company.logoUrl ? `${getServerUrl()}${company.logoUrl}` : '/logo.png'} alt="Logo" className="h-20 object-contain" />
                    </div>
                    <div className="w-3/4 text-right">
                        <h1 className="text-3xl font-black text-slate-900 uppercase tracking-tight">{company.companyName}</h1>
                        <p className="text-[12px] font-bold text-slate-800 leading-tight uppercase mt-1">{company.address}</p>
                        <p className="text-[12px] font-bold text-slate-800 mt-1">{company.city}, {company.state} - {company.pincode}</p>
                        <p className="text-[12px] font-bold text-slate-800">Phone: {company.phone || 'N/A'} | Email: {company.email || 'N/A'}</p>
                        <p className="text-[13px] font-black text-slate-900 mt-1 uppercase tracking-wider">GSTIN: {company.registrationNumber || company.gstNumber}</p>
                    </div>
                </div>

                {/* Title Section */}
                <div className="text-center mb-6">
                    <h2 className="text-[20px] font-black uppercase text-slate-900 tracking-[0.2em] border-2 border-slate-900 inline-block px-8 py-2">
                        DELIVERY CHALLAN
                    </h2>
                    <p className="text-[10px] font-bold uppercase text-slate-500 mt-2 tracking-widest italic">
                        "As per applicable GST rules"
                    </p>
                </div>

                {/* Info Grid */}
                <div className="grid grid-cols-2 gap-0 border border-slate-900 mb-6">
                    {/* Left Column: Receiver Details */}
                    <div className="border-r border-slate-900 p-4">
                        <h3 className="text-[11px] font-black uppercase text-slate-400 mb-3 border-b border-slate-100 pb-1">Receiver Details (Consignee)</h3>
                        <div className="space-y-1.5">
                            <p className="text-[13px] font-black uppercase">{issue.supplier?.name}</p>
                            <p className="text-[11px] font-bold text-slate-600 uppercase leading-relaxed">{issue.supplier?.address || 'Address Not Provided'}</p>
                            <p className="text-[11px] font-bold text-slate-600 uppercase">State: {issue.supplier?.state || 'N/A'}</p>
                            <p className="text-[11px] font-black text-slate-900 uppercase mt-2">GSTIN: {issue.supplier?.gstNumber || 'N/A'}</p>
                        </div>
                    </div>

                    {/* Right Column: Challan Details */}
                    <div className="p-4 bg-slate-50/50">
                        <h3 className="text-[11px] font-black uppercase text-slate-400 mb-3 border-b border-slate-100 pb-1">Challan Information</h3>
                        <div className="space-y-2 text-[11px]">
                            <div className="flex justify-between">
                                <span className="font-bold text-slate-500 uppercase">Challan No:</span>
                                <span className="font-black uppercase">{issue.issueNumber}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="font-bold text-slate-500 uppercase">Challan Date:</span>
                                <span className="font-bold text-slate-900">{new Date(issue.issueDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="font-bold text-slate-500 uppercase">State of Supply:</span>
                                <span className="font-bold text-slate-900 uppercase">{company.state || 'N/A'}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="font-bold text-slate-500 uppercase">Transport Mode:</span>
                                <span className="font-bold text-slate-900 uppercase">{issue.transactionMode || 'N/A'}</span>
                            </div>
                            <div className="flex justify-between pt-1 border-t border-slate-200 mt-1">
                                <span className="font-bold text-slate-500 uppercase">Vehicle No:</span>
                                <span className="font-black text-slate-900 uppercase">{issue.vehicleNumber || 'N/A'}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="font-bold text-slate-500 uppercase">Delivered By:</span>
                                <span className="font-bold text-slate-900 uppercase">{issue.deliveredBy || 'N/A'}</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Items Table */}
                <div className="flex-grow border border-slate-900 overflow-hidden">
                    <table className="w-full text-[11px] border-collapse">
                        <thead>
                            <tr className="bg-slate-900 text-white font-black uppercase tracking-wider">
                                <th className="py-2.5 px-3 text-left border-r border-slate-700 w-10">SN</th>
                                <th className="py-2.5 px-3 text-left border-r border-slate-700">Description of Goods</th>
                                <th className="py-2.5 px-3 text-center border-r border-slate-700 w-24">HSN</th>
                                <th className="py-2.5 px-3 text-right border-r border-slate-700 w-20">Rate</th>
                                <th className="py-2.5 px-3 text-right border-r border-slate-700 w-24">Gross (gm)</th>
                                <th className="py-2.5 px-3 text-right border-r border-slate-700 w-24">Net (gm)</th>
                                <th className="py-2.5 px-3 text-right w-28">Amount (₹)</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 font-bold">
                            {issue.items?.map((item, idx) => (
                                <tr key={idx} className="align-top">
                                    <td className="py-3 px-3 text-center border-r border-slate-200">{idx + 1}</td>
                                    <td className="py-3 px-3 uppercase border-r border-slate-200">{item.product?.name}</td>
                                    <td className="py-3 px-3 text-center border-r border-slate-200">{item.product?.hsnCode || '-'}</td>
                                    <td className="py-3 px-3 text-right border-r border-slate-200">₹{parseFloat(item.metalRate).toLocaleString('en-IN')}</td>
                                    <td className="py-3 px-3 text-right border-r border-slate-200 font-mono">{parseFloat(item.grossWeight).toFixed(3)}</td>
                                    <td className="py-3 px-3 text-right border-r border-slate-200 font-black font-mono">{parseFloat(item.netWeight).toFixed(3)}</td>
                                    <td className="py-3 px-3 text-right font-black font-mono">₹{parseFloat(item.totalAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                </tr>
                            ))}
                            {/* Empty rows to maintain layout if few items */}
                            {[...Array(Math.max(0, 8 - (issue.items?.length || 0)))].map((_, i) => (
                                <tr key={`empty-${i}`} className="h-10">
                                    <td className="border-r border-slate-200"></td>
                                    <td className="border-r border-slate-200"></td>
                                    <td className="border-r border-slate-200"></td>
                                    <td className="border-r border-slate-200"></td>
                                    <td className="border-r border-slate-200"></td>
                                    <td className="border-r border-slate-200"></td>
                                    <td></td>
                                </tr>
                            ))}
                        </tbody>
                        <tfoot className="border-t-2 border-slate-900 font-black bg-slate-50 uppercase text-[12px]">
                            <tr>
                                <td colSpan="4" className="py-3 px-4 text-right">Total Weight & Amount</td>
                                <td className="py-3 px-3 text-right border-l border-slate-900 font-mono">{totalGross.toFixed(3)}</td>
                                <td className="py-3 px-3 text-right border-l border-slate-900 font-black font-mono">{totalNetWeight.toFixed(3)}</td>
                                <td className="py-3 px-3 text-right border-l border-slate-900 font-black font-mono">₹{totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                            </tr>
                        </tfoot>
                    </table>
                </div>

                {/* Amount in words & Remarks */}
                <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                    <div className="space-y-4">
                        <div>
                            <p className="text-[10px] font-black uppercase text-slate-400 mb-1 italic tracking-widest">Amount in Words</p>
                            <p className="text-[12px] font-black uppercase italic text-slate-800 leading-tight">
                                {numberToWords(totalAmount)}
                            </p>
                        </div>
                        <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                            <p className="text-[10px] font-black uppercase text-slate-400 mb-1 tracking-widest">Remarks / Special Instructions</p>
                            <p className="text-[11px] font-semibold text-slate-700 italic">
                                {issue.remarks || 'No additional remarks provided.'}
                            </p>
                        </div>
                    </div>
                    <div className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-slate-200 rounded-2xl">
                        <p className="text-[14px] font-black text-slate-900 uppercase tracking-[0.2em] animate-pulse">
                            NOT FOR SALE
                        </p>
                        <p className="text-[10px] font-bold text-slate-500 uppercase mt-1 tracking-widest">
                            FOR JOB WORK PURPOSE ONLY
                        </p>
                    </div>
                </div>

                {/* Footer Signatures */}
                <div className="mt-12 flex justify-between items-end">
                    <div className="text-center w-64">
                         <div className="border-t border-slate-400 pt-2 font-bold uppercase text-[10px] text-slate-500 tracking-tighter mb-1">Receiver's Acknowledgement</div>
                         <p className="text-[11px] font-black uppercase tracking-widest">{issue.supplier?.name}</p>
                    </div>
                    
                    <div className="text-center w-72">
                        <p className="text-[10px] font-black uppercase text-slate-500 mb-12 italic tracking-widest">Authorised Signatory</p>
                        <div className="border-t-2 border-slate-900 pt-2 font-black uppercase text-[12px] tracking-widest">
                            For {company.companyName}
                        </div>
                    </div>
                </div>

                {/* Compliance Text */}
                <div className="mt-auto pt-8 text-[9px] text-slate-400 italic text-center leading-relaxed">
                    Declaration: We declare that this challan shows the actual quantity of goods and that all particulars are true and correct.
                    These goods are being sent to the worker for job work and are to be returned after the completion of the assigned work.
                </div>
            </div>
        </div>
    );

    return (
        <>
            <div id="print-job-challan-root" className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[999999] overflow-auto flex justify-center py-10 print:p-0 print:bg-white print:block">
                {content}
            </div>
            <style jsx global>{`
                @media print {
                    @page { size: A4 portrait; margin: 0; }
                    body { margin: 0 !important; padding: 0 !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; overflow: hidden !important; }
                    #print-job-challan-root { position: absolute !important; top: 0 !important; left: 0 !important; width: 210mm !important; height: 297mm !important; margin: 0 !important; padding: 0 !important; background: white !important; z-index: 999999 !important; visibility: visible !important; overflow: hidden !important; }
                    #print-job-challan-root * { visibility: visible !important; }
                    body * { visibility: hidden !important; }
                    .print-hidden, button { display: none !important; }
                    
                    .bg-slate-900 { background-color: #0f172a !important; color: white !important; }
                    .text-white { color: white !important; }
                }
                
                #print-job-challan-root {
                    scrollbar-width: thin;
                    scrollbar-color: #cbd5e1 transparent;
                }
                #print-job-challan-root::-webkit-scrollbar {
                    width: 6px;
                }
                #print-job-challan-root::-webkit-scrollbar-thumb {
                    background-color: #cbd5e1;
                    border-radius: 10px;
                }
            `}</style>
        </>
    );
}
