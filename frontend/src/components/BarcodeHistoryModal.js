import { useState, useEffect } from 'react';
import { FiX, FiActivity, FiUser, FiClock, FiArrowRight } from 'react-icons/fi';
import api from '@/lib/api';
import { formatDate } from '@/utils/dateUtils';

export default function BarcodeHistoryModal({ isOpen, onClose, barcodeId, barcodeNumber }) {
    const [history, setHistory] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (isOpen && barcodeId) {
            fetchHistory();
        }
    }, [isOpen, barcodeId]);

    const fetchHistory = async () => {
        setLoading(true);
        try {
            const { data } = await api.get(`/barcodes/${barcodeId}/history`);
            setHistory(data);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60] backdrop-blur-sm p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                    <div>
                        <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                            <FiActivity className="text-primary" />
                            Barcode History
                        </h3>
                        <p className="text-xs text-slate-500 font-medium mt-0.5">
                            Timeline for <span className="font-mono text-slate-700 bg-slate-200 px-1.5 py-0.5 rounded">{barcodeNumber}</span>
                        </p>
                    </div>
                    <button onClick={onClose} className="text-slate-400 hover:text-slate-600 p-2 hover:bg-slate-100 rounded-full transition-colors">
                        <FiX size={20} />
                    </button>
                </div>

                <div className="p-6 max-h-[60vh] overflow-y-auto">
                    {loading ? (
                        <div className="flex flex-col items-center justify-center py-10 text-slate-400 gap-3">
                            <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary border-t-transparent"></div>
                            <span className="text-xs font-semibold uppercase tracking-wider">Loading Timeline...</span>
                        </div>
                    ) : history.length === 0 ? (
                        <div className="text-center py-10 text-slate-400">
                            <p className="text-sm">No history found for this item.</p>
                        </div>
                    ) : (
                        <div className="relative border-l-2 border-slate-100 ml-3 space-y-8 pb-2">
                            {history.map((event, index) => (
                                <div key={index} className="relative pl-6">
                                    {/* Timeline Dot */}
                                    <div className={`absolute -left-[9px] top-1.5 w-[18px] h-[18px] rounded-full border-4 border-white shadow-sm flex items-center justify-center
                                        ${event.action === 'Created' ? 'bg-primary' :
                                            event.action === 'Stock In' ? 'bg-green-500' :
                                                event.action === 'Stock Out' ? 'bg-amber-500' :
                                                    event.action === 'Locked' ? 'bg-amber-400' :
                                                        event.action === 'Unlocked' ? 'bg-slate-400' :
                                                            event.action === 'Reversed' ? 'bg-red-500' :
                                                                'bg-slate-400'}`}
                                    >
                                    </div>

                                    <div className="flex flex-col gap-1">
                                        <div className="flex justify-between items-start">
                                            <span className={`text-sm font-bold 
                                                ${event.action === 'Created' ? 'text-primary' : 'text-slate-800'}`}>
                                                {event.action}
                                            </span>
                                            <span className="text-[10px] bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full font-bold">
                                                {formatDate(event.date)}
                                            </span>
                                        </div>

                                        <div className="bg-slate-50 p-3 rounded-lg border border-slate-100 text-sm shadow-sm mt-1">
                                            <p className="text-slate-600 mb-2">{event.details}</p>
                                            <div className="flex items-center gap-3 text-xs text-slate-400 border-t border-slate-100 pt-2">
                                                <span className="flex items-center gap-1.5">
                                                    <FiUser size={12} /> {event.user}
                                                </span>
                                                <span className="flex items-center gap-1.5">
                                                    <FiClock size={12} /> {new Date(event.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <div className="bg-slate-50 px-6 py-4 border-t border-slate-100 flex justify-end">
                    <button onClick={onClose} className="text-sm font-bold text-slate-600 hover:text-slate-800 px-4 py-2 hover:bg-slate-200/50 rounded-lg transition-colors">
                        Close
                    </button>
                </div>
            </div>
        </div>
    );
}
