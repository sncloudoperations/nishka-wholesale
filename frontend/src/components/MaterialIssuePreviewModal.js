import { useRef } from 'react';
import { FiX, FiPrinter, FiDownload, FiInfo, FiUser } from 'react-icons/fi';
import { useReactToPrint } from 'react-to-print';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import MaterialIssuePrint from './MaterialIssuePrint';

export default function MaterialIssuePreviewModal({ issue, onClose }) {
    const componentRef = useRef();

    const handlePrint = useReactToPrint({
        contentRef: componentRef,
    });

    const handleDownloadPdf = async () => {
        if (!componentRef.current) return;
        
        try {
            // Temporarily adjust styling for capture if needed, though react-to-print handles its own cloning.
            // For html2canvas, the element must be in the document and visible. 
            // We use absolute positioning off-screen to keep it rendered but hidden.
            const element = componentRef.current;
            
            const canvas = await html2canvas(element, {
                scale: 2,
                useCORS: true,
                logging: false,
                windowWidth: 1200 // Ensure wide enough for desktop view
            });
            
            const imgData = canvas.toDataURL('image/png');
            const pdf = new jsPDF('p', 'mm', 'a4');
            const pdfWidth = pdf.internal.pageSize.getWidth();
            const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
            
            pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
            pdf.save(`Material_Issue_${issue.issueNumber}.pdf`);
        } catch (error) {
            console.error("Failed to generate PDF", error);
        }
    };

    if (!issue) return null;

    const totalWeight = issue.items?.reduce((s, i) => s + (parseFloat(i.weight) || 0), 0) || 0;
    const totalPureWeight = issue.items?.reduce((s, i) => s + (parseFloat(i.pureWeight) || 0), 0) || 0;

    return (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm" onClick={onClose}>
            <div className="bg-white rounded-3xl shadow-2xl w-full max-w-4xl flex flex-col overflow-hidden animate-in fade-in zoom-in duration-200" onClick={e => e.stopPropagation()}>
                {/* Header */}
                <div className="p-6 border-b border-slate-100 bg-slate-50 flex justify-between items-center shrink-0">
                    <div>
                        <div className="flex items-center gap-2 mb-1">
                            <span className="bg-primary/10 text-primary text-[10px] font-black uppercase px-2 py-0.5 rounded">Material Issue</span>
                            <span className="text-slate-400 text-[10px] font-bold">#{issue.issueNumber}</span>
                        </div>
                        <h2 className="text-xl font-black text-slate-800">Issue Details</h2>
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
                            <FiPrinter /> Print Issue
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
                            <p className="text-[10px] font-black text-slate-400 uppercase mb-3 tracking-widest flex items-center gap-1.5"><FiInfo size={12}/> Issue Info</p>
                            <div className="space-y-3">
                                <div className="flex justify-between">
                                    <span className="text-xs text-slate-500 font-medium">Issue No</span>
                                    <span className="text-xs text-slate-800 font-black">{issue.issueNumber}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-xs text-slate-500 font-medium">Date</span>
                                    <span className="text-xs text-slate-800 font-bold">{new Date(issue.date).toLocaleDateString('en-IN')}</span>
                                </div>
                                <div className="flex justify-between items-center">
                                    <span className="text-xs text-slate-500 font-medium">Status</span>
                                    <span className={`text-[10px] font-black px-2 py-0.5 rounded uppercase ${issue.status === 'RECEIVED' ? 'bg-green-100 text-green-600' : 'bg-orange-100 text-orange-600'}`}>
                                        {issue.status}
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div className="p-5 bg-slate-50 rounded-2xl border border-slate-100">
                            <p className="text-[10px] font-black text-slate-400 uppercase mb-3 tracking-widest flex items-center gap-1.5"><FiUser size={12}/> Worker Details</p>
                            <div className="space-y-3">
                                <div className="flex justify-between">
                                    <span className="text-xs text-slate-500 font-medium">Name</span>
                                    <span className="text-xs text-slate-800 font-black">{issue.worker?.name || 'N/A'}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-xs text-slate-500 font-medium">Process</span>
                                    <span className="text-xs text-slate-800 font-bold uppercase">{typeof issue.processType === 'object' ? issue.processType?.name || 'N/A' : issue.processType || 'N/A'}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-xs text-slate-500 font-medium">Job Card</span>
                                    <span className="text-xs text-slate-800 font-bold">{issue.jobCard?.jobCardNumber || 'N/A'}</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="p-5 bg-primary/5 rounded-2xl border border-primary/10">
                         <div className="flex justify-between items-center">
                            <div>
                                <p className="text-[10px] font-black text-primary/60 uppercase mb-1 tracking-widest">Total Issued</p>
                                <p className="text-2xl font-black text-primary">{totalWeight.toFixed(3)}g</p>
                            </div>
                            <div className="text-right">
                                <p className="text-[10px] font-black text-slate-500 uppercase mb-1 tracking-widest">Total Pure Wt</p>
                                <p className="text-xl font-bold text-slate-800">{totalPureWeight.toFixed(3)}g</p>
                            </div>
                            <div className="text-right">
                                <p className="text-[10px] font-black text-slate-500 uppercase mb-1 tracking-widest">Items</p>
                                <p className="text-xl font-bold text-slate-800">{issue.items?.length || 0} Pcs</p>
                            </div>
                         </div>
                    </div>
                </div>

                {/* Print Template (Hidden from screen view but rendered in DOM for capture) */}
                <div style={{ position: 'absolute', left: '-9999px', top: '-9999px' }}>
                    <MaterialIssuePrint
                        ref={componentRef}
                        issue={issue}
                    />
                </div>
            </div>
        </div>
    );
}
