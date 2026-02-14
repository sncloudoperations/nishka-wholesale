export default function VoucherPrint({ voucher, onClose }) {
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
        }, 1000);

        return () => clearTimeout(timer);
    }, []);

    if (!voucher) return null;

    const debitEntries = voucher.entries.filter(e => e.debitLedgerId);
    const creditEntries = voucher.entries.filter(e => e.creditLedgerId);

    const isDebitNote = voucher.voucherType === 'DEBIT_NOTE';
    const isCreditNote = voucher.voucherType === 'CREDIT_NOTE';
    const isAdvanced = !!voucher.noteItems?.length;

    const voucherTitle = isDebitNote ? 'Debit Note' : isCreditNote ? 'Credit Note' : 'Account Voucher';

    // Calculate tax splits if not provided
    const totalGst = parseFloat(voucher.taxAmount || 0);
    const isInterstate = voucher.placeOfSupply && company?.state && voucher.placeOfSupply.toUpperCase() !== company.state.toUpperCase();

    return (
        <div className="fixed inset-0 bg-white z-[9999] overflow-auto p-4 print:p-0">
            <div className="max-w-[900px] mx-auto border border-slate-400 p-8 min-h-[1100px] flex flex-col font-sans text-slate-800 bg-white">
                {/* Close Button */}
                <button
                    onClick={onClose}
                    className="absolute top-4 right-4 bg-slate-100 p-2 rounded-full hover:bg-slate-200 print:hidden text-xs font-bold"
                >
                    Close
                </button>

                {/* Header Title */}
                <div className="flex justify-end mb-6">
                    <h1 className="text-3xl font-bold text-slate-400 uppercase tracking-tight">{voucherTitle}</h1>
                </div>

                {/* Main Header Logic */}
                <div className="flex justify-between items-start mb-8">
                    {/* Left: Voucher Info */}
                    <div className="space-y-1 text-sm">
                        <div className="flex gap-4">
                            <span className="font-bold w-20">{voucherTitle} :</span>
                            <span className="font-black">{voucher.voucherNumber}</span>
                        </div>
                        <div className="flex gap-4">
                            <span className="font-bold w-20">Date :</span>
                            <span className="font-black">{new Date(voucher.date).toLocaleDateString('en-GB')}</span>
                        </div>
                    </div>

                    {/* Right: Company Info */}
                    <div className="text-right max-w-sm">
                        <h2 className="text-lg font-black text-slate-900 uppercase leading-none mb-1">{company?.companyName || 'SITAARE GOLD AND DIAMONDS LIMITED'}</h2>
                        <p className="text-[10px] text-slate-600 leading-tight whitespace-pre-wrap">
                            {company?.address}
                        </p>
                        <p className="text-[10px] text-slate-600">{company?.phone} | {company?.email}</p>
                        <p className="text-[11px] font-black text-slate-900 mt-1 uppercase">GSTIN: {company?.gstNumber || '36ABPCS0971F1Z'}</p>
                    </div>
                </div>

                {/* Party Details & Reference Info */}
                <div className="grid grid-cols-2 border-y border-slate-300 py-4 mb-6">
                    {/* Party Details */}
                    <div className="pr-4 border-r border-slate-100 min-h-[120px]">
                        <p className="text-[11px] font-bold text-slate-900 mb-1">Vendor Address:</p>
                        <div className="space-y-0.5">
                            <p className="text-sm font-black text-slate-900 uppercase">{voucher.partyName || debitEntries[0]?.debitLedger?.name || creditEntries[0]?.creditLedger?.name}</p>
                            <p className="text-[11px] text-slate-600 leading-tight whitespace-pre-wrap uppercase">
                                {voucher.partyAddress || '0'}
                            </p>
                            <p className="text-[11px] text-slate-600 uppercase">{voucher.placeOfSupply || 'UNKNOWN'}</p>
                            <p className="text-[11px] text-slate-600">{voucher.partyEmail}</p>
                            <p className="text-[11px] font-black text-slate-900 mt-2">GSTIN Number: <span className="uppercase">{voucher.partyGstin || '27AAJCB8639C1Z'}</span></p>
                        </div>
                    </div>

                    {/* Reference Info */}
                    <div className="pl-8 space-y-2">
                        <div className="grid grid-cols-2 text-[11px]">
                            <span className="font-bold">Org. Invoice</span>
                            <span className="before:content-[':'] before:mr-4 font-black">{voucher.orgInvoiceNo || '-'}</span>
                        </div>
                        <div className="grid grid-cols-2 text-[11px]">
                            <span className="font-bold">Org. Invoice Date</span>
                            <span className="before:content-[':'] before:mr-4 font-black">{voucher.orgInvoiceDate ? new Date(voucher.orgInvoiceDate).toLocaleDateString('en-GB') : '-'}</span>
                        </div>
                        <div className="grid grid-cols-2 text-[11px]">
                            <span className="font-bold">Place Of Supply</span>
                            <span className="before:content-[':'] before:mr-4 font-black uppercase">{voucher.placeOfSupply || '-'}</span>
                        </div>
                        <div className="grid grid-cols-2 text-[11px]">
                            <span className="font-bold">Tax payable on reverse charge Y/N</span>
                            <span className="before:content-[':'] before:mr-4 font-black uppercase text-right">{voucher.isReverseCharge ? 'Yes' : 'No'}</span>
                        </div>
                    </div>
                </div>

                {/* Items Table */}
                <div className="flex-grow">
                    <table className="w-full border-collapse border border-slate-900">
                        <thead>
                            <tr className="bg-white border-b border-slate-900 text-[10px]">
                                <th className="px-2 py-2 text-center border-r border-slate-900 w-10">Slno</th>
                                <th className="px-2 py-2 text-left border-r border-slate-900">Item & Description</th>
                                <th className="px-2 py-2 text-center border-r border-slate-900 w-20">HSN/SAC</th>
                                <th className="px-2 py-2 text-center border-r border-slate-900 w-16">Quantity</th>
                                <th className="px-2 py-2 text-right border-r border-slate-900 w-24">Rate</th>
                                <th className="px-2 py-2 text-right border-r border-slate-900 w-24">Amount</th>
                                <th className="px-2 py-2 text-center border-r border-slate-900 w-16">GST</th>
                                <th className="px-2 py-2 text-right border-r border-slate-900 w-24">GSTAmount</th>
                                <th className="px-2 py-2 text-right w-24">Grandtotal</th>
                            </tr>
                        </thead>
                        <tbody>
                            {(voucher.noteItems || []).map((item, idx) => (
                                <tr key={idx} className="text-[11px] border-b border-slate-100 last:border-b-0 h-8">
                                    <td className="px-2 py-1.5 text-center border-r border-slate-900/10">{idx + 1}</td>
                                    <td className="px-2 py-1.5 border-r border-slate-900/10 font-bold">{item.description}</td>
                                    <td className="px-2 py-1.5 text-center border-r border-slate-900/10">{item.hsnCode}</td>
                                    <td className="px-2 py-1.5 text-center border-r border-slate-900/10">{parseFloat(item.quantity)}</td>
                                    <td className="px-2 py-1.5 text-right border-r border-slate-900/10 tabular-nums">{parseFloat(item.rate).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                    <td className="px-2 py-1.5 text-right border-r border-slate-900/10 tabular-nums">{parseFloat(item.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                    <td className="px-2 py-1.5 text-center border-r border-slate-900/10 tabular-nums">{parseFloat(item.gstPercent).toFixed(2)}%</td>
                                    <td className="px-2 py-1.5 text-right border-r border-slate-900/10 tabular-nums">{parseFloat(item.gstAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                    <td className="px-2 py-1.5 text-right tabular-nums">{parseFloat(item.totalAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                </tr>
                            ))}
                            {/* Empty rows to maintain table height if few items */}
                            {Array.from({ length: Math.max(0, 15 - (voucher.noteItems?.length || 0)) }).map((_, i) => (
                                <tr key={`empty-${i}`} className="h-8">
                                    <td className="border-r border-slate-900/10"></td>
                                    <td className="border-r border-slate-900/10"></td>
                                    <td className="border-r border-slate-900/10"></td>
                                    <td className="border-r border-slate-900/10"></td>
                                    <td className="border-r border-slate-900/10"></td>
                                    <td className="border-r border-slate-900/10"></td>
                                    <td className="border-r border-slate-900/10"></td>
                                    <td className="border-r border-slate-900/10"></td>
                                    <td></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {/* Footer Logic: Totals & Signature */}
                <div className="mt-8 space-y-6">
                    <div className="flex justify-between items-start">
                        {/* Summary in Words */}
                        <div className="max-w-md">
                            <p className="text-xs font-bold uppercase mb-4">{numberToWords(Math.round(voucher.totalAmount))}</p>
                            <div className="space-y-1">
                                <p className="text-[11px] font-bold italic">Notes</p>
                                <p className="text-[11px] min-h-[40px] text-slate-500 uppercase">{voucher.narration || ''}</p>
                            </div>
                        </div>

                        {/* Summary Numbers */}
                        <div className="w-[300px] space-y-2">
                            <div className="flex justify-between text-[11px]">
                                <span className="font-bold text-slate-500">Taxable Amount:</span>
                                <span className="font-black tabular-nums">{parseFloat(voucher.taxableAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                            </div>

                            {isInterstate ? (
                                <div className="flex justify-between text-[11px]">
                                    <span className="font-bold text-slate-500">IGST Amount :</span>
                                    <span className="font-black tabular-nums">{parseFloat(voucher.taxAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                </div>
                            ) : (
                                <>
                                    <div className="flex justify-between text-[11px]">
                                        <span className="font-bold text-slate-500">CGST Amount :</span>
                                        <span className="font-black tabular-nums">{(parseFloat(voucher.taxAmount || 0) / 2).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                    </div>
                                    <div className="flex justify-between text-[11px]">
                                        <span className="font-bold text-slate-500">SGST Amount :</span>
                                        <span className="font-black tabular-nums">{(parseFloat(voucher.taxAmount || 0) / 2).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                    </div>
                                </>
                            )}

                            <div className="flex justify-between text-sm bg-slate-50 p-2 mt-4">
                                <span className="font-black uppercase">Total Amount:</span>
                                <span className="font-black tabular-nums tracking-wider">{parseFloat(voucher.totalAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                            </div>
                        </div>
                    </div>

                    {/* Signature */}
                    <div className="pt-12 flex justify-between items-end">
                        <div className="w-64 border-t border-slate-900 pt-2 text-center">
                            <p className="text-[10px] font-black uppercase">Receiver's Signature</p>
                        </div>
                        <div className="w-64 border-t border-slate-900 pt-2 text-center">
                            <p className="text-[10px] font-black uppercase">Authorised Signature</p>
                        </div>
                    </div>
                </div>
            </div>

            <style jsx global>{`
                @page {
                    size: A4;
                    margin: 0;
                }
                @media print {
                    body {
                        background: #fff;
                    }
                    .fixed {
                        position: static !important;
                        overflow: visible !important;
                        padding: 0 !important;
                    }
                    .max-w-[900px] {
                        max-width: 100% !important;
                        border: none !important;
                        padding: 10mm !important;
                        margin: 0 !important;
                    }
                    button {
                        display: none !important;
                    }
                }
            `}</style>
        </div>
    );
}
