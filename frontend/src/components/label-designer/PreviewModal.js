import React, { useState, useEffect } from 'react';
import { FiX, FiPrinter, FiCopy } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { LABEL_SHAPES } from './labelShapes';
import api from '@/lib/api';

const PreviewModal = ({ isOpen, onClose, zpl, width, height, dpmm = 8, shape, batchData, templateId }) => {
    const [imageUrl, setImageUrl] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => {
        if (isOpen && (zpl || (batchData && batchData.length > 0))) {
            fetchPreview();
        }
        return () => {
            if (imageUrl) URL.revokeObjectURL(imageUrl);
        };
    }, [isOpen, zpl, width, height, dpmm, batchData, templateId]);

    const fetchPreview = async () => {
        setLoading(true);
        setError(null);
        try {
            let zplToPreview = zpl;

            // If batch data is provided, generate ZPL from backend
            if (batchData && batchData.length > 0 && templateId) {
                const { data } = await api.post('/label-template-routes/preview-batch', {
                    templateId,
                    batchData
                });
                zplToPreview = data.zpl;
            }

            if (!zplToPreview) {
                if (!batchData) throw new Error('No ZPL code available');
                return; // Just return if no ZPL yet and no batch data error
            }

            const widthInch = (width / 25.4).toFixed(2);
            const heightInch = (height / 25.4).toFixed(2);

            // Use POST to avoid URL length limits
            const response = await fetch(`http://api.labelary.com/v1/printers/${dpmm}dpmm/labels/${widthInch}x${heightInch}/0/`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: zplToPreview
            });

            if (!response.ok) throw new Error('Failed to generate preview');

            const blob = await response.blob();
            const url = URL.createObjectURL(blob);
            setImageUrl(url);
        } catch (err) {
            console.error(err);
            setError(err.message || 'Failed to load preview');
        } finally {
            setLoading(false);
        }
    };

    if (!isOpen) return null;

    const handleCopy = () => {
        navigator.clipboard.writeText(zpl || ''); // Handle undefined zpl if batch
        toast.success('ZPL Copied to clipboard');
    };

    const handlePrint = () => {
        if (imageUrl) {
            const printWindow = window.open('', '_blank');
            if (printWindow) {
                printWindow.document.write(`
                    <html>
                        <head><title>Print Label</title></head>
                        <body style="margin:0; display:flex; justify-content:center; align-items:center; height:100vh;">
                            <img src="${imageUrl}" style="max-width:100%; max-height:100%;" onload="window.print();" />
                        </body>
                    </html>
                `);
                printWindow.document.close();
            }
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in duration-200">
                {/* Header */}
                <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                    <h2 className="text-xl font-black text-slate-800 tracking-tight">Label Preview</h2>
                    <button onClick={onClose} className="p-2 hover:bg-slate-200 rounded-full transition-colors text-slate-500 hover:text-red-500">
                        <FiX size={20} />
                    </button>
                </div>

                {/* Body */}
                <div className="flex-1 overflow-hidden flex flex-col md:flex-row">
                    {/* Visual Preview */}
                    <div className="flex-1 bg-slate-100 p-8 flex items-center justify-center overflow-auto border-b md:border-b-0 md:border-r border-slate-200">
                        <div className="relative shadow-xl border border-slate-300 bg-white">
                            {loading ? (
                                <div className="p-10 flex flex-col items-center text-slate-400">
                                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mb-2"></div>
                                    <span className="text-xs font-bold">Generating Preview...</span>
                                </div>
                            ) : error ? (
                                <div className="p-10 text-red-500 font-bold text-center">
                                    {error}
                                </div>
                            ) : imageUrl && (
                                <img
                                    src={imageUrl}
                                    alt="Label Preview"
                                    className="max-w-full max-h-[60vh] object-contain"
                                />
                            )}
                            {/* Shape Mask Overlay */}
                            {(() => {
                                const currentShape = LABEL_SHAPES.find(s => s.id === shape) || LABEL_SHAPES[0];
                                return currentShape.mask ? (
                                    <div className="absolute inset-0 pointer-events-none">
                                        {currentShape.mask(width, height)}
                                    </div>
                                ) : null;
                            })()}
                        </div>
                    </div>

                    {/* ZPL Code - Hide if batch? Or show concatenated? Show message if batch */}
                    <div className="w-full md:w-1/3 flex flex-col bg-slate-900 text-slate-300">
                        <div className="px-4 py-3 border-b border-slate-800 bg-slate-950 flex justify-between items-center">
                            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Raw ZPL</span>
                            <button onClick={handleCopy} className="text-xs hover:text-white flex items-center gap-1 transition-colors">
                                <FiCopy /> Copy
                            </button>
                        </div>
                        <div className="flex-1 p-4 overflow-auto font-mono text-xs whitespace-pre-wrap">
                            {batchData ? (
                                <span className="text-slate-500 italic">Batch ZPL hidden for performance ({batchData.length} items)</span>
                            ) : zpl}
                        </div>
                    </div>
                </div>

                {/* Footer */}
                <div className="px-6 py-4 border-t border-slate-100 bg-white flex justify-end gap-3">
                    <button onClick={onClose} className="px-4 py-2 text-slate-600 font-bold hover:bg-slate-100 rounded-lg transition-colors">
                        Close
                    </button>
                    <button onClick={handlePrint} className="px-4 py-2 bg-primary hover:bg-primary/90 text-white font-bold rounded-lg shadow-lg shadow-primary/20 flex items-center gap-2 transition-transform active:scale-95">
                        <FiPrinter /> Print Label
                    </button>
                </div>
            </div>
        </div>
    );
};

export default PreviewModal;
