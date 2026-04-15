import { useState, useEffect, useRef } from 'react';
import { FiX, FiPackage, FiCpu, FiUser, FiClock, FiDollarSign, FiBox, FiEdit2, FiCheck, FiChevronDown, FiChevronUp, FiSend, FiCheckCircle, FiXCircle, FiLock, FiTrash, FiPlus, FiInfo } from 'react-icons/fi';
import api, { getServerUrl } from '@/lib/api';
import { formatDate } from '@/utils/dateUtils';
import { getSocket } from '@/utils/socket';
import { toast } from 'react-toastify';
import { useTheme } from '@/context/ThemeContext';

export default function BarcodeDetailsModal({ isOpen, onClose, barcodeId, directEdit = false }) {
    const { theme } = useTheme();
    const [details, setDetails] = useState(null);
    const [loading, setLoading] = useState(true);
    const [isEditing, setIsEditing] = useState(false);
    const [editForm, setEditForm] = useState({});
    const [zoom, setZoom] = useState(false);
    const [lensPos, setLensPos] = useState({ x: 0, y: 0 });
    const imgRef = useRef(null);

    // Collapsed state for each card — all expanded by default
    const [collapsed, setCollapsed] = useState({
        header: false,
        stock: false,
        pricing: false,
        tracking: false,
        stones: false,
    });

    const toggleCard = (key) => setCollapsed(prev => ({ ...prev, [key]: !prev[key] }));
    const formatTouch = (value) => value !== undefined && value !== null && value !== '' ? `${value}%` : '-';

    // --- Edit Request Workflow State ---
    const [editRequest, setEditRequest] = useState(null); // { status, id, adminName, adminNote }
    const [showRequestModal, setShowRequestModal] = useState(false);
    const [requestReason, setRequestReason] = useState('');
    const [requestLoading, setRequestLoading] = useState(false);
    const [branchAdmins, setBranchAdmins] = useState([]);
    const [selectedAdminId, setSelectedAdminId] = useState('');
    const pollingRef = useRef(null);

    // Socket listener for real-time approval
    useEffect(() => {
        let socket;
        try { socket = getSocket(); } catch { return; }
        if (!socket) return;
        const handler = (data) => {
            if (data.barcodeId === parseInt(barcodeId)) {
                setEditRequest(prev => ({ ...prev, status: data.status, adminNote: data.adminNote }));
                if (data.status === 'APPROVED') {
                    setIsEditing(true);
                    toast.success('Barcode edit request APPROVED! You can now edit details.');
                } else if (data.status === 'REJECTED') {
                    toast.error(`Edit request rejected: ${data.adminNote || 'No reason provided'}`);
                }
            }
        };
        socket.on('barcode_edit_request_response', handler);
        return () => socket.off('barcode_edit_request_response', handler);
    }, [barcodeId]);

    // Polling fallback
    const startPolling = (id) => {
        if (pollingRef.current) clearInterval(pollingRef.current);
        pollingRef.current = setInterval(async () => {
            try {
                const { data } = await api.get(`/barcodes/${barcodeId}/edit-request/status`);
                if (data.status && data.status !== 'PENDING') {
                    clearInterval(pollingRef.current);
                    pollingRef.current = null;
                    setEditRequest(data);
                    if (data.status === 'APPROVED') {
                        setIsEditing(true);
                        toast.success('Barcode edit request APPROVED!');
                    }
                }
            } catch (e) { /* ignore */ }
        }, 5000);
    };

    useEffect(() => {
        return () => { if (pollingRef.current) clearInterval(pollingRef.current); };
    }, []);

    useEffect(() => {
        if (isOpen && barcodeId) {
            fetchDetails();
            if (directEdit) {
                setIsEditing(true);
            } else {
                setIsEditing(false);
            }
            setCollapsed({ header: false, stock: false, pricing: false, tracking: false, stones: false });
        }
    }, [isOpen, barcodeId, directEdit]);

    const fetchDetails = async () => {
        setLoading(true);
        try {
            const { data } = await api.get(`/barcodes/${barcodeId}`);
            setDetails(data);
            setEditForm({
                touch: data.touch || '',
                stoneCharge: data.stoneCharge || '',
                priceSpec: data.priceSpec || '',
                stones: (data.stones || []).map(s => ({
                    stoneId: s.stoneId,
                    stoneName: s.stone?.name || 'Direct Stone',
                    pieces: s.pieces,
                    weight: s.weight,
                    rate: s.rate,
                    amount: s.amount,
                    unit: s.unit
                }))
            });

            // Fetch edit request status only if not directEdit
            if (!directEdit) {
                const { data: reqData } = await api.get(`/barcodes/${barcodeId}/edit-request/status`);
                setEditRequest(reqData.status === 'NONE' ? null : reqData);
                if (reqData.status === 'PENDING') startPolling(barcodeId);
            }

        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const initiateRequest = async () => {
        try {
            const { data } = await api.get('/barcodes/branch-admins');
            setBranchAdmins(data || []);
            if (data?.length === 1) setSelectedAdminId(String(data[0].id));
            setShowRequestModal(true);
        } catch {
            toast.error('Failed to load admins');
        }
    };

    const submitRequest = async () => {
        if (branchAdmins.length > 1 && !selectedAdminId) {
            return toast.warning('Please select an admin');
        }
        setRequestLoading(true);
        try {
            const { data } = await api.post(`/barcodes/${barcodeId}/edit-request`, {
                reason: requestReason,
                adminId: selectedAdminId || undefined
            });
            toast.info('Request sent. Waiting for approval...');
            setShowRequestModal(false);
            setEditRequest({ status: 'PENDING', id: data.requestId });
            startPolling(barcodeId);
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to send request');
        } finally {
            setRequestLoading(false);
        }
    };

    const handleUpdate = async () => {
        try {
            const payload = {
                ...editForm,
                ...(directEdit ? {} : { requestId: editRequest?.status === 'APPROVED' ? editRequest.id : undefined })
            };
            await api.put(`/barcodes/${barcodeId}`, payload);
            if (!directEdit) {
                setIsEditing(false);
            } else {
                 onClose();
            }
            toast.success('Details updated successfully');
            if(!directEdit) fetchDetails();
        } catch (err) {
            console.error(err);
            toast.error(err.response?.data?.error || 'Failed to update details');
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
                {/* Modal Header */}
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
                                <button onClick={() => directEdit ? onClose() : setIsEditing(false)} className="text-xs font-bold text-slate-500 hover:text-slate-700 px-3 py-1.5 rounded hover:bg-slate-100 transition-colors">
                                    Cancel
                                </button>
                                <button onClick={handleUpdate} className="text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 px-3 py-1.5 rounded flex items-center gap-1 transition-colors shadow-sm">
                                    <FiCheck size={14} /> Save
                                </button>
                            </>
                        ) : editRequest?.status === 'APPROVED' ? (
                            <button onClick={() => setIsEditing(true)} className="text-amber-500 hover:text-amber-600 p-2 hover:bg-amber-50 rounded-full transition-colors animate-pulse" title="Approved - Click to Edit">
                                <FiEdit2 size={18} />
                            </button>
                        ) : editRequest?.status === 'PENDING' ? (
                            <div className="flex items-center gap-2 px-3 py-1.5 bg-yellow-50 text-yellow-700 rounded-lg border border-yellow-100">
                                <FiClock size={14} className="animate-spin" />
                                <span className="text-[10px] font-black uppercase tracking-widest">Pending</span>
                            </div>
                        ) : !directEdit ? (
                            <button onClick={initiateRequest} className="group flex items-center gap-2 px-3 py-1.5 bg-white border border-slate-200 text-slate-500 rounded-lg shadow-sm transition-all" style={{ borderColor: `${theme.primaryColor}30` }}>
                                <FiLock size={14} style={{ color: theme.primaryColor }} />
                                <span className="text-[10px] font-black uppercase tracking-widest">Request Edit</span>
                            </button>
                        ) : null}
                        <button onClick={onClose} className="text-slate-400 hover:text-slate-600 p-2 hover:bg-slate-100 rounded-full transition-colors ml-1">
                            <FiX size={20} />
                        </button>
                    </div>
                </div>

                <div className="p-4 max-h-[72vh] overflow-y-auto space-y-3">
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
                        <>
                            {/* ── 1. Image & Main Info ── */}
                            <CollapsibleCard
                                icon={<FiPackage className="text-primary" />}
                                title="Product Overview"
                                isCollapsed={collapsed.header}
                                onToggle={() => toggleCard('header')}
                            >
                                <div className="flex flex-col md:flex-row gap-5">
                                    <div
                                        className="w-full md:w-28 h-28 bg-white rounded-2xl border border-slate-200 overflow-hidden flex-shrink-0 relative group cursor-crosshair"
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
                                                {zoom && (
                                                    <div
                                                        className="absolute left-full ml-4 top-0 w-60 h-60 z-[100] bg-white rounded-2xl border border-slate-200 shadow-[0_20px_50px_rgba(0,0,0,0.15)] overflow-hidden pointer-events-none"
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
                                        <h2 className="text-xl font-black text-slate-800 leading-tight">{details.product?.name}</h2>
                                        <div className="flex flex-wrap gap-x-8 gap-y-2 mt-2">
                                            <HeaderDetail label="Design Code" value={details.productModel?.designCode || details.designCode || '-'} />
                                            <HeaderDetail label="Purity" value={details.purity || details.product?.purity || '-'} />
                                            <HeaderDetail label="HUID" value={details.huid || '-'} />
                                        </div>
                                    </div>
                                </div>
                            </CollapsibleCard>

                            {/* ── 2. Stock & Weight + Pricing side by side ── */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {/* Stock & Weight */}
                                <CollapsibleCard
                                    icon={<FiBox className="text-slate-400" />}
                                    title="Stock & Weight"
                                    isCollapsed={collapsed.stock}
                                    onToggle={() => toggleCard('stock')}
                                >
                                    <div className="space-y-2.5">
                                        <DetailRow label="Gross Weight" value={`${Number(details.grossWeight).toFixed(3)} g`} />
                                        <DetailRow label="Stone Weight" value={`${Number(details.stoneWeight).toFixed(3)} g`} />
                                        <DetailRow label="Net Weight" value={`${Number(details.netWeight).toFixed(3)} g`} highlight />
                                        <div className="pt-2 border-t border-slate-200/60 space-y-2.5">
                                            {isEditing ? (
                                                <>
                                                    <DetailRow label="Base Touch" value={formatTouch(details.baseTouch)} />
                                                    <div className="flex justify-between items-center">
                                                        <span className="text-xs text-slate-500 font-medium">Touch (Entered)</span>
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
                                                    <DetailRow label="Base Touch" value={formatTouch(details.baseTouch)} />
                                                    <DetailRow label="Touch (Entered)" value={formatTouch(details.touch)} />
                                                    <DetailRow label="Stone Charge" value={Number(details.stoneCharge) ? `₹ ${Number(details.stoneCharge).toFixed(2)}` : '-'} />
                                                </>
                                            )}
                                            <DetailRow label="Purchase Cost" value={Number(details.purchaseCost) ? `₹ ${Number(details.purchaseCost).toLocaleString()}` : '-'} />
                                        </div>
                                    </div>
                                </CollapsibleCard>

                                {/* Pricing & Logic */}
                                <CollapsibleCard
                                    icon={<FiDollarSign className="text-slate-400" />}
                                    title="Pricing & Logic"
                                    isCollapsed={collapsed.pricing}
                                    onToggle={() => toggleCard('pricing')}
                                >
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
                                            {isEditing ? (
                                                <div className="flex justify-between items-center">
                                                    <span className="text-xs text-slate-500 font-medium">Price Spec</span>
                                                    <input
                                                        type="text"
                                                        value={editForm.priceSpec}
                                                        onChange={e => setEditForm({ ...editForm, priceSpec: e.target.value })}
                                                        placeholder="e.g. 91.6% Touch"
                                                        className="w-32 text-right text-sm font-bold border rounded px-1.5 py-0.5 outline-none focus:ring-1 ring-teal-500"
                                                    />
                                                </div>
                                            ) : (
                                                <DetailRow label="Price Spec" value={details.priceSpec || '-'} highlight />
                                            )}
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
                                            <div className="pt-2 border-t border-slate-200/60 space-y-2.5">
                                                <DetailRow label="Model Touch" value={`${details.productModel.touchPercent}%`} />
                                                <DetailRow label="Touch Code" value={details.productModel.touchCode || '-'} />
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="flex flex-col items-center justify-center space-y-2">
                                            {isEditing ? (
                                                <div className="w-full flex justify-between items-center">
                                                    <span className="text-xs text-slate-500 font-medium">Price Spec</span>
                                                    <input
                                                        type="text"
                                                        value={editForm.priceSpec}
                                                        onChange={e => setEditForm({ ...editForm, priceSpec: e.target.value })}
                                                        className="w-32 text-right text-sm font-bold border rounded px-1.5 py-0.5 outline-none"
                                                    />
                                                </div>
                                            ) : (
                                                <DetailRow label="Price Spec" value={details.priceSpec || '-'} highlight />
                                            )}
                                            <div className="flex flex-col items-center justify-center h-16 text-slate-400 italic">
                                                <span className="text-[10px]">No linked model data</span>
                                            </div>
                                        </div>
                                    )}
                                </CollapsibleCard>
                            </div>

                            {/* ── 3. Tracking Info ── */}
                            <CollapsibleCard
                                icon={<FiUser className="text-slate-400" />}
                                title="Tracking Info"
                                isCollapsed={collapsed.tracking}
                                onToggle={() => toggleCard('tracking')}
                            >
                                <div className="grid grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-3">
                                    <DetailRow label="Supplier" value={details.purchase?.supplier?.name || details.retailPurchase?.supplier?.name || '-'} />
                                    <DetailRow label="Invoice" value={details.purchase?.invoiceNumber || details.retailPurchase?.invoiceNumber || '-'} />
                                    <DetailRow label="Status" value={
                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${details.status === 'Approved' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
                                            {details.status}
                                        </span>
                                    } />
                                    <DetailRow label="Created By" value={details.createdBy?.name || 'System'} />
                                    <DetailRow label="Created On" value={formatDate(details.createdAt)} />
                                </div>
                            </CollapsibleCard>

                            {/* ── 4. Stone Split-up ── */}
                            <CollapsibleCard
                                icon={<FiBox className="text-amber-500" />}
                                title="Stone Splitup Details"
                                badge={`${details.stones?.length || 0} Items`}
                                isCollapsed={collapsed.stones}
                                onToggle={() => toggleCard('stones')}
                            >
                                {editForm.stones?.length > 0 || isEditing ? (
                                    <div className="overflow-x-auto -mx-4 -mb-2">
                                        <table className="w-full text-[11px] text-left">
                                            <thead className="bg-slate-50/50 text-slate-500 uppercase text-[9px] font-black tracking-wider">
                                                <tr>
                                                    <th className="px-4 py-2">Stone Name</th>
                                                    <th className="px-4 py-2 text-center">Pcs</th>
                                                    <th className="px-4 py-2 text-right">Weight</th>
                                                    <th className="px-4 py-2 text-right">Rate</th>
                                                    <th className="px-4 py-2 text-right">Amount</th>
                                                    {isEditing && <th className="px-4 py-2 text-center w-8">Action</th>}
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-50">
                                                {editForm.stones.map((s, idx) => (
                                                    <tr key={idx} className="hover:bg-slate-50/80 transition-colors group">
                                                        <td className="px-4 py-2">
                                                            {isEditing ? (
                                                                <input
                                                                    className="w-full bg-transparent font-bold text-slate-700 outline-none"
                                                                    value={s.stoneName}
                                                                    onChange={e => {
                                                                        const ns = [...editForm.stones];
                                                                        ns[idx].stoneName = e.target.value;
                                                                        setEditForm({ ...editForm, stones: ns });
                                                                    }}
                                                                />
                                                            ) : (
                                                                <span className="font-bold text-slate-700">{s.stoneName}</span>
                                                            )}
                                                        </td>
                                                        <td className="px-4 py-2 text-center">
                                                            {isEditing ? (
                                                                <input
                                                                    type="number"
                                                                    className="w-12 bg-transparent text-center font-medium text-slate-500 outline-none border-b border-dashed border-slate-300 focus:border-teal-500"
                                                                    value={s.pieces}
                                                                    onChange={e => {
                                                                        const ns = [...editForm.stones];
                                                                        ns[idx].pieces = parseInt(e.target.value) || 0;
                                                                        setEditForm({ ...editForm, stones: ns });
                                                                    }}
                                                                />
                                                            ) : s.pieces}
                                                        </td>
                                                        <td className="px-4 py-2 text-right">
                                                            {isEditing ? (
                                                                <div className="flex items-center justify-end">
                                                                    <input
                                                                        type="number" step="0.001"
                                                                        className="w-16 bg-transparent text-right font-black text-slate-800 outline-none border-b border-dashed border-slate-300 focus:border-teal-500"
                                                                        value={s.weight}
                                                                        onChange={e => {
                                                                            const ns = [...editForm.stones];
                                                                            ns[idx].weight = e.target.value;
                                                                            setEditForm({ ...editForm, stones: ns });
                                                                        }}
                                                                    />
                                                                    <span className="text-[8px] text-slate-400 ml-1 font-bold">{s.unit}</span>
                                                                </div>
                                                            ) : (
                                                                <span className="font-black text-slate-800">{Number(s.weight).toFixed(3)} <span className="text-[8px] text-slate-400">{s.unit}</span></span>
                                                            )}
                                                        </td>
                                                        <td className="px-4 py-2 text-right">
                                                            {isEditing ? (
                                                                <input
                                                                    type="number"
                                                                    className="w-20 bg-transparent text-right text-slate-500 outline-none border-b border-dashed border-slate-300 focus:border-teal-500"
                                                                    value={s.rate}
                                                                    onChange={e => {
                                                                        const ns = [...editForm.stones];
                                                                        ns[idx].rate = e.target.value;
                                                                        ns[idx].amount = (parseFloat(e.target.value) || 0) * (parseFloat(ns[idx].weight) || 0);
                                                                        setEditForm({ ...editForm, stones: ns });
                                                                    }}
                                                                />
                                                            ) : `₹${Number(s.rate).toLocaleString()}`}
                                                        </td>
                                                        <td className="px-4 py-2 text-right">
                                                            {isEditing ? (
                                                                <input
                                                                    type="number"
                                                                    className="w-20 bg-transparent text-right font-black text-teal-600 outline-none border-b border-dashed border-slate-300 focus:border-teal-500"
                                                                    value={s.amount}
                                                                    onChange={e => {
                                                                        const ns = [...editForm.stones];
                                                                        ns[idx].amount = e.target.value;
                                                                        setEditForm({ ...editForm, stones: ns });
                                                                    }}
                                                                />
                                                            ) : <span className="font-black text-teal-600">₹{Number(s.amount).toLocaleString()}</span>}
                                                        </td>
                                                        {isEditing && (
                                                            <td className="px-4 py-2 text-center">
                                                                <button
                                                                    onClick={() => {
                                                                        const ns = editForm.stones.filter((_, i) => i !== idx);
                                                                        setEditForm({ ...editForm, stones: ns });
                                                                    }}
                                                                    className="text-slate-300 hover:text-rose-500 transition-colors"
                                                                >
                                                                    <FiTrash size={12} />
                                                                </button>
                                                            </td>
                                                        )}
                                                    </tr>
                                                ))}

                                                {isEditing && (
                                                    <tr>
                                                        <td colSpan={6} className="px-4 py-2">
                                                            <button
                                                                onClick={() => {
                                                                    const ns = [...editForm.stones, { stoneId: null, stoneName: 'New Stone', pieces: 0, weight: 0, rate: 0, amount: 0, unit: 'G' }];
                                                                    setEditForm({ ...editForm, stones: ns });
                                                                }}
                                                                className="w-full py-2 border border-dashed border-slate-200 rounded-lg text-[9px] font-black uppercase text-slate-400 hover:bg-slate-50 hover:text-primary transition-all flex items-center justify-center gap-2"
                                                            >
                                                                <FiPlus /> Add Stone Entry
                                                            </button>
                                                        </td>
                                                    </tr>
                                                )}

                                                <tr className="bg-slate-50/30 font-black">
                                                    <td className="px-4 py-2 text-slate-400 uppercase text-[9px]">Total</td>
                                                    <td className="px-4 py-2 text-center">{editForm.stones.reduce((sum, s) => sum + (parseInt(s.pieces) || 0), 0)}</td>
                                                    <td className="px-4 py-2 text-right">{editForm.stones.reduce((sum, s) => sum + (parseFloat(s.weight) || 0), 0).toFixed(3)}</td>
                                                    <td className="px-4 py-2"></td>
                                                    <td className="px-4 py-2 text-right text-teal-700">₹{editForm.stones.reduce((sum, s) => sum + (parseFloat(s.amount) || 0), 0).toLocaleString()}</td>
                                                    {isEditing && <td></td>}
                                                </tr>
                                            </tbody>
                                        </table>
                                    </div>
                                ) : (
                                    <div className="py-6 text-center text-slate-400 italic text-xs">
                                        No stone split-up details found.
                                    </div>
                                )}
                            </CollapsibleCard>
                        </>
                    )}
                </div>

                <div className="bg-slate-50 px-6 py-3 border-t border-slate-100 flex justify-end">
                    <button onClick={onClose} className="text-sm font-bold text-slate-600 hover:text-slate-800 px-4 py-2 hover:bg-slate-200/50 rounded-lg transition-colors">
                        Close
                    </button>
                </div>

                {/* ── Edit Request Modal ── */}
                {showRequestModal && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => setShowRequestModal(false)}>
                        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden" onClick={e => e.stopPropagation()}>
                            <div className="px-6 py-5 border-b flex items-center justify-between" style={{ backgroundColor: `${theme.primaryColor}08` }}>
                                <div className="flex items-center gap-3">
                                    <div className="p-2.5 rounded-xl" style={{ backgroundColor: `${theme.primaryColor}15`, color: theme.primaryColor }}>
                                        <FiLock size={18} />
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-black uppercase tracking-widest mb-0.5" style={{ color: theme.primaryColor }}>Permission Required</p>
                                        <h3 className="text-lg font-black text-slate-900 leading-tight">Request Barcode Edit</h3>
                                    </div>
                                </div>
                                <button onClick={() => setShowRequestModal(false)} className="text-slate-400 hover:text-rose-500 transition-colors">
                                    <FiX size={20} />
                                </button>
                            </div>
                            <div className="p-6 space-y-6">
                                <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                                    <div className="flex items-center gap-3 mb-2">
                                        <FiInfo style={{ color: theme.primaryColor }} />
                                        <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Request Details</span>
                                    </div>
                                    <div className="space-y-1">
                                        <p className="text-xs font-bold text-slate-700">SKU: <span className="font-mono text-slate-600">{details?.barcodeNo}</span></p>
                                        <p className="text-xs text-slate-500">{details?.product?.name}</p>
                                    </div>
                                    <div className="mt-3 pt-3 border-t border-slate-200/50">
                                        <p className="text-[10px] text-slate-500 leading-relaxed font-medium italic">
                                            Your request will be sent to an admin for approval. Once approved, the edit mode will be unlocked for you automatically.
                                        </p>
                                    </div>
                                </div>

                                {branchAdmins.length > 1 && (
                                    <div>
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 pl-1">Target Admin</label>
                                        <div className="space-y-2">
                                            {branchAdmins.map(admin => (
                                                <button
                                                    key={admin.id}
                                                    onClick={() => setSelectedAdminId(String(admin.id))}
                                                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border-2 transition-all ${selectedAdminId === String(admin.id)
                                                        ? 'bg-slate-50 shadow-sm'
                                                        : 'border-slate-100 bg-white text-slate-600 hover:bg-slate-50'
                                                        }`}
                                                    style={{ borderColor: selectedAdminId === String(admin.id) ? theme.primaryColor : undefined }}
                                                >
                                                    <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center text-[10px] font-black text-slate-400 shrink-0">
                                                        {(admin.name || admin.username || '?')[0].toUpperCase()}
                                                    </div>
                                                    <div className="flex-1 text-left font-bold text-sm">
                                                        {admin.name || admin.username}
                                                    </div>
                                                    {selectedAdminId === String(admin.id) && <span className="font-black" style={{ color: theme.primaryColor }}>✓</span>}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                <div>
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 pl-1">Reason for modification</label>
                                    <textarea
                                        rows={3}
                                        value={requestReason}
                                        onChange={e => setRequestReason(e.target.value)}
                                        placeholder="e.g. Correction in stone weight or pricing correction..."
                                        className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm font-bold outline-none resize-none transition-all placeholder:text-slate-300"
                                        style={{ '--tw-ring-color': `${theme.primaryColor}20` }}
                                    />
                                </div>
                            </div>
                            <div className="px-6 py-5 border-t bg-slate-50/50 flex justify-end gap-3">
                                <button
                                    onClick={() => setShowRequestModal(false)}
                                    className="px-6 py-2.5 border border-slate-200 text-slate-500 text-xs font-black uppercase tracking-widest rounded-xl hover:bg-white hover:text-slate-700 transition-all"
                                >
                                    Cancel
                                </button>
                                <button
                                    disabled={requestLoading}
                                    onClick={submitRequest}
                                    className="px-8 py-2.5 text-white text-xs font-black uppercase tracking-widest rounded-xl shadow-lg transition-all flex items-center gap-2 disabled:opacity-50 active:scale-95"
                                    style={{ backgroundColor: theme.primaryColor, shadowColor: `${theme.primaryColor}40` }}
                                >
                                    {requestLoading ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <FiSend />}
                                    Send Request
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

/* ─── Reusable Collapsible Card ─── */
function CollapsibleCard({ icon, title, badge, isCollapsed, onToggle, children }) {
    return (
        <div className="bg-slate-50 rounded-xl border border-slate-100 overflow-hidden">
            <button
                onClick={onToggle}
                className="w-full flex justify-between items-center px-4 py-3 hover:bg-slate-100/70 transition-colors"
            >
                <h4 className="text-xs font-black uppercase text-slate-500 flex items-center gap-2">
                    {icon} {title}
                </h4>
                <div className="flex items-center gap-2">
                    {badge && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 bg-amber-100 text-amber-700 rounded-full">
                            {badge}
                        </span>
                    )}
                    {isCollapsed
                        ? <FiChevronDown size={15} className="text-slate-400" />
                        : <FiChevronUp size={15} className="text-slate-400" />
                    }
                </div>
            </button>

            {!isCollapsed && (
                <div className="px-4 pb-4 pt-1 border-t border-slate-100 animate-in slide-in-from-top-1 duration-150">
                    {children}
                </div>
            )}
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
