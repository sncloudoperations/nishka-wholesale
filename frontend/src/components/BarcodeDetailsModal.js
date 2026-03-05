import { useState, useEffect, useRef } from 'react';
import { FiX, FiPackage, FiCpu, FiUser, FiClock, FiDollarSign, FiBox, FiEdit2, FiCheck } from 'react-icons/fi';
import api, { getServerUrl } from '@/lib/api';
import { formatDate } from '@/utils/dateUtils';

export default function BarcodeDetailsModal({ isOpen, onClose, barcodeId }) {
    const [details, setDetails] = useState(null);
    const [loading, setLoading] = useState(true);
    const [isEditing, setIsEditing] = useState(false);
    const [editForm, setEditForm] = useState({});
    const [zoom, setZoom] = useState(false);
    const [lensPos, setLensPos] = useState({ x: 0, y: 0 });
    const imgRef = useRef(null);

    useEffect(() => {
        if (isOpen && barcodeId) {
            fetchDetails();
            setIsEditing(false);
        }
    }, [isOpen, barcodeId]);

    const fetchDetails = async () => {
        setLoading(true);
        try {
            const { data } = await api.get(`/barcodes/${barcodeId}`);
            setDetails(data);
            setEditForm({
                touch: data.touch || '',
                stoneCharge: data.stoneCharge || ''
            });
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const handleUpdate = async () => {
        try {
            await api.put(`/barcodes/${barcodeId}`, editForm);
            setIsEditing(false);
            fetchDetails();
        } catch (err) {
            console.error(err);
            alert('Failed to update details');
        }
    };

    const handleMouseMove = (e) => {
        if (!imgRef.current) return;
        const { left, top, width, height } = imgRef.current.getBoundingClientRect();
        const x = ((e.pageX - left - window.scrollX) / width) * 100;
        const y = ((e.pageY - top - window.scrollY) / height) * 100;
        setLensPos({ x, y });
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
                    <div className="flex items-center gap-2">
                        {isEditing ? (
                            <>
                                <button onClick={() => setIsEditing(false)} className="text-xs font-bold text-slate-500 hover:text-slate-700 px-3 py-1.5 rounded hover:bg-slate-100 transition-colors">
                                    Cancel
                                </button>
                                <button onClick={handleUpdate} className="text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 px-3 py-1.5 rounded flex items-center gap-1 transition-colors shadow-sm">
                                    <FiCheck size={14} /> Save
                                </button>
                            </>
                        ) : (
                            <button onClick={() => setIsEditing(true)} className="text-slate-400 hover:text-teal-600 p-2 hover:bg-teal-50 rounded-full transition-colors" title="Edit Details">
                                <FiEdit2 size={18} />
                            </button>
                        )}
                        <button onClick={onClose} className="text-slate-400 hover:text-slate-600 p-2 hover:bg-slate-100 rounded-full transition-colors ml-1">
                            <FiX size={20} />
                        </button>
                    </div>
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
                            {/* Image & Main Info Header */}
                            <div className="md:col-span-2 flex flex-col md:flex-row gap-6 p-4 bg-slate-50 rounded-xl border border-slate-100">
                                <div
                                    className="w-full md:w-32 h-32 bg-white rounded-2xl border border-slate-200 overflow-hidden flex-shrink-0 relative group cursor-crosshair"
                                    onMouseEnter={() => setZoom(true)}
                                    onMouseLeave={() => setZoom(false)}
                                    onMouseMove={handleMouseMove}
                                >
                                    {(details.productModel?.imageUrl || details.product?.imageUrl) ? (
                                        <>
                                            <img
                                                ref={imgRef}
                                                src={getServerUrl(details.productModel?.imageUrl || details.product?.imageUrl)}
                                                alt="Product"
                                                className="w-full h-full object-cover"
                                            />
                                            {/* Lens Zoom Overlay */}
                                            {zoom && (
                                                <div
                                                    className="absolute left-full ml-4 top-0 w-64 h-64 z-[100] bg-white rounded-2xl border border-slate-200 shadow-[0_20px_50px_rgba(0,0,0,0.15)] overflow-hidden pointer-events-none transition-all duration-200"
                                                    style={{
                                                        backgroundImage: `url(${getServerUrl(details.productModel?.imageUrl || details.product?.imageUrl)})`,
                                                        backgroundPosition: `${lensPos.x}% ${lensPos.y}%`,
                                                        backgroundSize: '400%',
                                                        backgroundRepeat: 'no-repeat'
                                                    }}
                                                >
                                                    <div className="absolute inset-0 border-[6px] border-white/20 pointer-events-none rounded-2xl" />
                                                </div>
                                            )}
                                        </>
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center text-slate-300">
                                            <FiPackage size={32} />
                                        </div>
                                    )}
                                </div>
                                <div className="flex-grow space-y-2">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="text-xs font-bold px-2 py-0.5 bg-primary/10 text-primary rounded-full uppercase">
                                            {details.product?.category?.name || 'Uncategorized'}
                                        </span>
                                        {details.productModel?.name && (
                                            <span className="text-xs font-bold px-2 py-0.5 bg-teal-100 text-teal-700 rounded-full uppercase">
                                                Model: {details.productModel.name}
                                            </span>
                                        )}
                                    </div>
                                    <h2 className="text-xl font-black text-slate-800 leading-tight">
                                        {details.product?.name}
                                    </h2>
                                    <div className="flex flex-wrap gap-x-8 gap-y-2 mt-3">
                                        <HeaderDetail label="Design Code" value={details.productModel?.designCode || details.designCode || '-'} />
                                        <HeaderDetail label="Purity" value={details.purity || details.product?.purity || '-'} />
                                        <HeaderDetail label="HUID" value={details.huid || '-'} />
                                    </div>
                                </div>
                            </div>

                            {/* Stock & Measurement Info */}
                            <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                                <h4 className="text-xs font-black uppercase text-slate-400 mb-3 flex items-center gap-2">
                                    <FiBox /> Stock & Weight
                                </h4>
                                <div className="space-y-2.5">
                                    <DetailRow label="Gross Weight" value={`${Number(details.grossWeight).toFixed(3)} g`} />
                                    <DetailRow label="Stone Weight" value={`${Number(details.stoneWeight).toFixed(3)} g`} />
                                    <DetailRow label="Net Weight" value={`${Number(details.netWeight).toFixed(3)} g`} highlight />

                                    <div className="pt-2 border-t border-slate-200/60 mt-2 space-y-2.5">
                                        {isEditing ? (
                                            <>
                                                <div className="flex justify-between items-center">
                                                    <span className="text-xs text-slate-500 font-medium">Touch</span>
                                                    <div className="flex items-center gap-1 justify-end w-24">
                                                        <input
                                                            type="number" step="0.01"
                                                            value={editForm.touch}
                                                            onChange={e => setEditForm({ ...editForm, touch: e.target.value })}
                                                            className="w-full text-right text-sm font-bold border rounded px-1.5 py-0.5 outline-none focus:ring-1 ring-teal-500"
                                                        />
                                                        <span className="text-[10px] text-slate-400 font-bold">%</span>
                                                    </div>
                                                </div>
                                                <div className="flex justify-between items-center">
                                                    <span className="text-xs text-slate-500 font-medium">Stone Charge</span>
                                                    <div className="flex items-center gap-1 justify-end w-24">
                                                        <span className="text-[10px] text-slate-400 font-bold">₹</span>
                                                        <input
                                                            type="number" step="0.01"
                                                            value={editForm.stoneCharge}
                                                            onChange={e => setEditForm({ ...editForm, stoneCharge: e.target.value })}
                                                            className="w-full text-right text-sm font-bold border rounded px-1.5 py-0.5 outline-none focus:ring-1 ring-teal-500"
                                                        />
                                                    </div>
                                                </div>
                                            </>
                                        ) : (
                                            <>
                                                <DetailRow label="Billing Touch" value={details.touch ? `${details.touch}%` : '-'} />
                                                <DetailRow label="Stone Charge" value={Number(details.stoneCharge) ? `₹ ${Number(details.stoneCharge).toFixed(2)}` : '-'} />
                                            </>
                                        )}
                                        <DetailRow label="Purchase Cost" value={Number(details.purchaseCost) ? `₹ ${Number(details.purchaseCost).toLocaleString()}` : '-'} />
                                    </div>
                                </div>
                            </div>

                            {/* Pricing & Logic Card */}
                            <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                                <h4 className="text-xs font-black uppercase text-slate-400 mb-3 flex items-center gap-2">
                                    <FiDollarSign /> Pricing & Logic
                                </h4>
                                {details.productModel ? (
                                    <div className="space-y-2.5">
                                        <DetailRow
                                            label="Making Charge"
                                            value={
                                                details.productModel.makingChargePercent > 0 ? `${details.productModel.makingChargePercent}%` :
                                                    details.productModel.makingChargePerGram > 0 ? `₹ ${details.productModel.makingChargePerGram}/g` :
                                                        details.productModel.makingChargeFixed > 0 ? `₹ ${details.productModel.makingChargeFixed} (Fixed)` : '-'
                                            }
                                        />
                                        <DetailRow
                                            label="MRP Info"
                                            value={details.productModel.mrpRate > 0 ? `₹ ${details.productModel.mrpRate} (${details.productModel.isMrpTaxInclusive ? 'Incl' : 'Excl'})` : 'Board Rate'}
                                        />
                                        <DetailRow
                                            label="Calculation"
                                            value={
                                                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${details.productModel.useTouchCalculation ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-200 text-slate-700'}`}>
                                                    {details.productModel.useTouchCalculation ? 'TOUCH BASED' : 'STANDARD'}
                                                </span>
                                            }
                                        />
                                        <div className="pt-2 border-t border-slate-200/60 mt-2 space-y-2.5">
                                            <DetailRow label="Model Touch" value={`${details.productModel.touchPercent}%`} />
                                            <DetailRow label="Touch Code" value={details.productModel.touchCode || '-'} />
                                        </div>
                                    </div>
                                ) : (
                                    <div className="flex flex-col items-center justify-center h-32 text-slate-400 italic">
                                        <span className="text-[10px]">No linked model data available</span>
                                    </div>
                                )}
                            </div>

                            {/* Origin & Status */}
                            <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 col-span-1 md:col-span-2">
                                <h4 className="text-xs font-black uppercase text-slate-400 mb-3 flex items-center gap-2">
                                    <FiUser /> Tracking Info
                                </h4>
                                <div className="grid grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-3">
                                    <DetailRow label="Supplier" value={details.purchase?.supplier?.name || '-'} />
                                    <DetailRow label="Invoice" value={details.purchase?.invoiceNumber || '-'} />
                                    <DetailRow label="Status" value={
                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${details.status === 'Approved' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
                                            {details.status}
                                        </span>
                                    } />
                                    <DetailRow label="Created By" value={details.createdBy?.name || 'System'} />
                                    <DetailRow label="Created On" value={formatDate(details.createdAt)} />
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

function HeaderDetail({ label, value }) {
    return (
        <div className="flex flex-col">
            <span className="text-[10px] font-black uppercase text-slate-400 leading-none mb-1">{label}</span>
            <span className="text-sm font-bold text-slate-700">{value}</span>
        </div>
    );
}
