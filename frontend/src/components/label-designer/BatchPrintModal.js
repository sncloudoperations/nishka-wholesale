import React, { useState, useEffect } from 'react';
import { FiX, FiPrinter, FiSettings, FiLoader } from 'react-icons/fi';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import Link from 'next/link';

export default function BatchPrintModal({ isOpen, onClose, batchData }) {
    const [templates, setTemplates] = useState([]);
    const [selectedTemplateId, setSelectedTemplateId] = useState('');
    const [loading, setLoading] = useState(false);
    const [generating, setGenerating] = useState(false);
    const [pdfUrl, setPdfUrl] = useState(null);

    useEffect(() => {
        if (isOpen) {
            fetchTemplates();
            setPdfUrl(null); // Reset on open
        }
    }, [isOpen]);

    const fetchTemplates = async () => {
        setLoading(true);
        try {
            const res = await api.get('/label-templates');
            setTemplates(res.data);
            // Auto-select updated/created or default
            if (res.data.length > 0) {
                // Try to find a default or just first
                const def = res.data.find(t => t.isDefault) || res.data[0];
                setSelectedTemplateId(def.id);
            }
        } catch (err) {
            console.error(err);
            toast.error('Failed to load label templates');
        } finally {
            setLoading(false);
        }
    };

    const handleGeneratePrint = async () => {
        if (!selectedTemplateId) return toast.error('Please select a label template');
        if (!batchData || batchData.length === 0) return toast.error('No items to print');

        setGenerating(true);
        try {
            // 1. Get Batch ZPL from Backend
            const { data: { zpl } } = await api.post('/label-template-routes/preview-batch', {
                templateId: selectedTemplateId,
                batchData
            });

            if (!zpl) throw new Error('No ZPL generated');

            // 2. Get Template Details for Dimensions
            const template = templates.find(t => t.id == selectedTemplateId);
            const widthInch = (template.widthMm / 25.4).toFixed(4);
            const heightInch = (template.heightMm / 25.4).toFixed(4);
            const dpmm = template.printerDpi === 300 ? 12 : 8;

            // 3. Request PDF from Labelary
            const response = await fetch(`http://api.labelary.com/v1/printers/${dpmm}dpmm/labels/${widthInch}x${heightInch}/0/`, {
                method: 'POST',
                headers: {
                    'Accept': 'application/pdf',
                    'Content-Type': 'application/x-www-form-urlencoded'
                },
                body: zpl
            });

            if (!response.ok) throw new Error('Labelary API failed');

            const blob = await response.blob();
            const url = URL.createObjectURL(blob);
            setPdfUrl(url);

        } catch (err) {
            console.error(err);
            toast.error('Failed to generate print file');
        } finally {
            setGenerating(false);
        }
    };

    const handlePrint = () => {
        if (!pdfUrl) return;
        const printWindow = window.open(pdfUrl, '_blank');
        if (printWindow) {
            printWindow.focus();
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
            <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
                {/* Header */}
                <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                    <div>
                        <h2 className="text-lg font-black text-slate-800 tracking-tight">Batch Print Labels</h2>
                        <p className="text-xs text-slate-500 font-medium">{batchData?.length || 0} items selected for printing</p>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-slate-200 rounded-full text-slate-400 hover:text-red-500 transition-colors">
                        <FiX size={20} />
                    </button>
                </div>

                {/* Body */}
                <div className="p-6 space-y-6 overflow-y-auto">

                    {/* Template Selection */}
                    <div>
                        <div className="flex justify-between items-end mb-2">
                            <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">Select Label Template</label>
                            <Link href="/barcode-designer" target="_blank" className="text-[10px] font-bold text-primary hover:text-primary-dark flex items-center gap-1">
                                <FiSettings size={10} /> Manage Templates
                            </Link>
                        </div>

                        {loading ? (
                            <div className="h-10 bg-slate-100 rounded animate-pulse" />
                        ) : templates.length === 0 ? (
                            <div className="p-4 border border-dashed border-slate-300 rounded-lg text-center">
                                <p className="text-sm text-slate-500 mb-2">No templates found.</p>
                                <Link href="/barcode-designer" className="text-xs font-bold text-primary hover:underline">Create a Template</Link>
                            </div>
                        ) : (
                            <select
                                className="w-full form-select rounded-xl border-slate-200 py-2.5 text-sm font-bold text-slate-700 focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                                value={selectedTemplateId}
                                onChange={(e) => {
                                    setSelectedTemplateId(e.target.value);
                                    setPdfUrl(null); // Reset preview on change
                                }}
                            >
                                {templates.map(t => (
                                    <option key={t.id} value={t.id}>{t.name} ({t.widthMm}x{t.heightMm}mm)</option>
                                ))}
                            </select>
                        )}
                    </div>

                    {/* Preview / Action Area */}
                    <div className="bg-slate-50 rounded-xl border border-slate-200 p-6 flex flex-col items-center justify-center min-h-[160px]">
                        {generating ? (
                            <div className="text-center">
                                <FiLoader className="animate-spin text-primary mx-auto mb-3" size={32} />
                                <p className="text-xs font-bold text-slate-600">Generating PDF...</p>
                                <p className="text-[10px] text-slate-400">Processing {batchData?.length} items with Labelary</p>
                            </div>
                        ) : pdfUrl ? (
                            <div className="text-center w-full">
                                <div className="bg-emerald-50 text-emerald-600 rounded-lg p-3 mb-4 inline-flex items-center gap-2 text-xs font-bold">
                                    <FiPrinter size={16} /> Ready to Print
                                </div>
                                <div className="flex flex-col gap-2">
                                    <button
                                        onClick={handlePrint}
                                        className="w-full py-3 bg-primary hover:bg-primary-dark text-white rounded-xl shadow-lg shadow-primary/20 font-bold text-sm transition-all transform active:scale-95 flex items-center justify-center gap-2"
                                    >
                                        <FiPrinter size={18} /> Open Print Dialog
                                    </button>
                                    <a
                                        href={pdfUrl}
                                        download={`labels-${new Date().toISOString().slice(0, 10)}.pdf`}
                                        className="text-xs font-bold text-slate-500 hover:text-slate-700 underline mt-2 block"
                                    >
                                        Download PDF
                                    </a>
                                </div>
                            </div>
                        ) : (
                            <div className="text-center text-slate-400">
                                <FiPrinter size={32} className="mx-auto mb-2 opacity-50" />
                                <p className="text-xs">Select a template and click 'Generate' to create print file.</p>
                            </div>
                        )}
                    </div>
                </div>

                {/* Footer */}
                <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-3">
                    <button
                        onClick={onClose}
                        className="px-5 py-2.5 text-slate-600 font-bold text-xs uppercase tracking-widest hover:bg-slate-200 rounded-xl transition-all"
                    >
                        Close
                    </button>
                    {!pdfUrl && (
                        <button
                            onClick={handleGeneratePrint}
                            disabled={generating || !selectedTemplateId || templates.length === 0}
                            className="px-6 py-2.5 bg-slate-900 text-white font-bold text-xs uppercase tracking-widest rounded-xl hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg transition-all flex items-center gap-2"
                        >
                            {generating ? 'Generating...' : 'Generate Labels'}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
