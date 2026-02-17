import { useState, useEffect } from 'react';
import { FiX, FiPackage, FiCpu, FiUser, FiClock, FiDollarSign, FiBox } from 'react-icons/fi';
import api from '@/lib/api';
import { formatDate } from '@/utils/dateUtils';

export default function BarcodeDetailsModal({ isOpen, onClose, barcodeId }) {
    const [details, setDetails] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (isOpen && barcodeId) {
            fetchDetails();
        }
    }, [isOpen, barcodeId]);

    const fetchDetails = async () => {
        setLoading(true);
        try {
            const { data } = await api.get(`/barcodes/${barcodeId}`);
            setDetails(data);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60] backdrop-blur-sm p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                    <div>
                        <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                            <FiPackage className="text-primary" />
                            Barcode Details
                        </h3>
                        {details && (
                            <p className="text-xs text-slate-500 font-medium mt-0.5">
                                SKU: <span className="font-mono text-slate-700 bg-slate-200 px-1.5 py-0.5 rounded">{details.barcodeNo}</span>
                            </p>
                        )}
                    </div>
                    <button onClick={onClose} className="text-slate-400 hover:text-slate-600 p-2 hover:bg-slate-100 rounded-full transition-colors">
                        <FiX size={20} />
                    </button>
                </div>

                <div className="p-6 max-h-[70vh] overflow-y-auto">
                    {loading ? (
                        <div className="flex flex-col items-center justify-center py-10 text-slate-400 gap-3">
                            <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary border-t-transparent"></div>
                            <span className="text-xs font-semibold uppercase tracking-wider">Loading Details...</span>
                        </div>
                    ) : !details ? (
                        <div className="text-center py-10 text-slate-400">
                            <p className="text-sm">Details not available.</p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {/* Product Info Card */}
                            <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                                <h4 className="text-xs font-black uppercase text-slate-400 mb-3 flex items-center gap-2">
                                    <FiBox /> Product Info
                                </h4>
                                <div className="space-y-3">
                                    <DetailRow label="Product Name" value={details.product?.name} />
                                    <DetailRow label="Category" value={details.product?.category?.name || '-'} />
                                    <DetailRow label="Design ID" value={details.designCode || details.designId || '-'} />
                                    <DetailRow label="Purity" value={details.purity || details.product?.purity || (details.touch ? `${details.touch}%` : '-')} />
                                    <DetailRow label="HUID" value={details.huid || '-'} />
                                </div>
                            </div>

                            {/* Weight Info Card */}
                            <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                                <h4 className="text-xs font-black uppercase text-slate-400 mb-3 flex items-center gap-2">
                                    <FiDollarSign /> Weight & Value
                                </h4>
                                <div className="space-y-3">
                                    <DetailRow label="Gross Weight" value={`${Number(details.grossWeight).toFixed(3)} g`} />
                                    <DetailRow label="Stone Weight" value={`${Number(details.stoneWeight).toFixed(3)} g`} />
                                    <DetailRow label="Net Weight" value={`${Number(details.netWeight).toFixed(3)} g`} highlight />
                                    <DetailRow label="Touch" value={details.touch ? `${details.touch}%` : '-'} />
                                    <DetailRow label="Touch Code" value={details.touchCode || '-'} />
                                    <DetailRow label="Stone Charge" value={Number(details.stoneCharge) ? `₹ ${Number(details.stoneCharge).toFixed(2)}` : '-'} />
                                    <DetailRow label="Purchase Cost" value={Number(details.purchaseCost) ? `₹ ${Number(details.purchaseCost).toFixed(2)}` : '-'} />
                                </div>
                            </div>

                            {/* Origin Info */}
                            <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 col-span-1 md:col-span-2">
                                <h4 className="text-xs font-black uppercase text-slate-400 mb-3 flex items-center gap-2">
                                    <FiUser /> Origin & Status
                                </h4>
                                <div className="grid grid-cols-2 gap-x-8 gap-y-3">
                                    <DetailRow label="Created By" value={details.createdBy?.name || details.createdBy?.username || 'System'} />
                                    <DetailRow label="Created On" value={formatDate(details.createdAt)} />
                                    <DetailRow label="Supplier" value={details.purchase?.supplier?.name || '-'} />
                                    <DetailRow label="Purchase Invoice" value={details.purchase?.invoiceNumber || '-'} />
                                    <DetailRow label="Current Status" value={
                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${details.status === 'Approved' ? 'bg-green-100 text-green-700' :
                                            details.status === 'Draft' ? 'bg-amber-100 text-amber-700' :
                                                'bg-slate-100 text-slate-600'
                                            }`}>
                                            {details.status}
                                        </span>
                                    } />
                                </div>
                            </div>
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

function DetailRow({ label, value, highlight = false }) {
    return (
        <div className="flex justify-between items-start">
            <span className="text-xs text-slate-500 font-medium">{label}</span>
            <span className={`text-xs font-bold ${highlight ? 'text-primary' : 'text-slate-700'} text-right`}>{value}</span>
        </div>
    );
}
