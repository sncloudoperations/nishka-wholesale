import { useRef } from 'react';
import { FiX, FiPrinter, FiDownload, FiInfo, FiUser, FiPackage } from 'react-icons/fi';
import { useReactToPrint } from 'react-to-print';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import MaterialReceiptPrint from './MaterialReceiptPrint';

export default function MaterialReceiptPreviewModal({ receipt, onClose }) {
    const componentRef = useRef();

    const handlePrint = useReactToPrint({
        contentRef: componentRef,
    });

    const handleDownloadPdf = async () => {
        if (!componentRef.current) return;
        
        try {
            const element = componentRef.current;
            const canvas = await html2canvas(element, {
                scale: 2,
                useCORS: true,
                logging: false,
                windowWidth: 1200
            });
            
            const imgData = canvas.toDataURL('image/png');
            const pdf = new jsPDF('p', 'mm', 'a4');
            const pdfWidth = pdf.internal.pageSize.getWidth();
            const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
            
            pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
            pdf.save(`Material_Receipt_${receipt.receiptNumber}.pdf`);
        } catch (error) {
            console.error("Failed to generate PDF", error);
        }
    };

    if (!receipt) return null;

    const currentTotalWeight = receipt.items?.reduce((s, i) => s + (parseFloat(i.weight) || 0), 0) || 0;
    const currentTotalPureWeight = receipt.items?.reduce((s, i) => s + (parseFloat(i.pureWeight) || 0), 0) || 0;
    const isCancelled = receipt.status === 'CANCELLED';

    return (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm" onClick={onClose}>
            <div className="bg-white rounded-3xl shadow-2xl w-full max-w-4xl flex flex-col overflow-hidden animate-in fade-in zoom-in duration-200" onClick={e => e.stopPropagation()}>
                {/* Header */}
                <div className="p-6 border-b border-slate-100 bg-slate-50 flex justify-between items-center shrink-0">
                    <div>
                        <div className="flex items-center gap-2 mb-1">
                            <span className="bg-primary/10 text-primary text-[10px] font-black uppercase px-2 py-0.5 rounded">Material Receipt</span>
                            <span className="text-slate-400 text-[10px] font-bold">#{receipt.receiptNumber}</span>
                        </div>
                        <h2 className="text-xl font-black text-slate-800">Receipt Details</h2>
                    </div>
                    <div className="flex items-center gap-3">
                        <button
                            onClick={handleDownloadPdf}
                            className="flex items-center gap-2 bg-white text-slate-700 border border-slate-200 px-4 py-2 rounded-xl font-bold hover:bg-slate-50 transition-all text-sm"
                        >
                            <FiDownload /> Download PDF
                        </button>
                        <button
                            onClick={() => handlePrint()}
                            className="flex items-center gap-2 bg-slate-900 text-white px-4 py-2 rounded-xl font-bold hover:bg-slate-800 transition-all shadow-lg text-sm"
                        >
                            <FiPrinter /> Print Receipt
                        </button>
                        <div className="w-px h-8 bg-slate-200 mx-1"></div>
                        <button onClick={onClose} className="w-10 h-10 rounded-full bg-slate-200 text-slate-500 hover:bg-slate-300 font-bold transition flex items-center justify-center">
                            <FiX size={20} />
                        </button>
                    </div>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto p-6 space-y-6">
                    {/* Basic Info Cards */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="p-5 bg-slate-50 rounded-2xl border border-slate-100">
                            <p className="text-[10px] font-black text-slate-400 uppercase mb-3 tracking-widest flex items-center gap-1.5"><FiInfo size={12}/> Receipt Info</p>
                            <div className="space-y-3">
                                <div className="flex justify-between">
                                    <span className="text-xs text-slate-500 font-medium">Receipt No</span>
                                    <span className={`text-xs font-black ${isCancelled ? 'text-gray-400 line-through' : 'text-slate-800'}`}>{receipt.receiptNumber}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-xs text-slate-500 font-medium">Date</span>
                                    <span className="text-xs text-slate-800 font-bold">{new Date(receipt.date).toLocaleDateString('en-IN')}</span>
                                </div>
                                <div className="flex justify-between items-center">
                                    <span className="text-xs text-slate-500 font-medium">Status</span>
                                    <span className={`text-[10px] font-black px-2 py-0.5 rounded uppercase ${isCancelled ? 'bg-red-100 text-red-600' : 'bg-green-100 text-green-600'}`}>
                                        {receipt.status}
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div className="p-5 bg-slate-50 rounded-2xl border border-slate-100">
                            <p className="text-[10px] font-black text-slate-400 uppercase mb-3 tracking-widest flex items-center gap-1.5"><FiUser size={12}/> Origin Details</p>
                            <div className="space-y-3">
                                <div className="flex justify-between">
                                    <span className="text-xs text-slate-500 font-medium">From Worker</span>
                                    <span className="text-xs text-slate-800 font-black">{receipt.worker?.name || 'N/A'}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-xs text-slate-500 font-medium">Issue Ref</span>
                                    <span className="text-xs text-slate-800 font-bold uppercase">{receipt.issue?.issueNumber || 'N/A'}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-xs text-slate-500 font-medium">Job Card</span>
                                    <span className="text-xs text-slate-800 font-bold">{receipt.jobCard?.jobCardNumber || 'N/A'}</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="p-5 bg-primary/5 rounded-2xl border border-primary/10">
                         <div className="flex justify-between items-center">
                            <div>
                                <p className="text-[10px] font-black text-primary/60 uppercase mb-1 tracking-widest">Total Received</p>
                                <p className="text-2xl font-black text-primary">{currentTotalWeight.toFixed(3)}g</p>
                            </div>
                            <div className="text-right">
                                <p className="text-[10px] font-black text-slate-500 uppercase mb-1 tracking-widest">Semi Finished</p>
                                <p className="text-xl font-bold text-slate-800">{receipt.items?.filter(i => i.isSemiFinished).reduce((s, i) => s + (parseFloat(i.weight) || 0), 0).toFixed(3)}g</p>
                            </div>
                            <div className="text-right text-red-600">
                                <p className="text-[10px] font-black text-red-400 uppercase mb-1 tracking-widest">Wastage</p>
                                <p className="text-xl font-bold">{parseFloat(receipt.wastageWeight || 0).toFixed(3)}g</p>
                            </div>
                         </div>
                    </div>
                </div>

                {/* Print Template (Hidden from screen view but rendered in DOM for HTML2Canvas) */}
                <div style={{ position: 'absolute', left: '-9999px', top: '-9999px' }}>
                    <MaterialReceiptPrint
                        ref={componentRef}
                        receipt={receipt}
                    />
                </div>
            </div>
        </div>
    );
}
