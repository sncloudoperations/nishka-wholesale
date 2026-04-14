import { useState, useEffect, useRef } from 'react';
import api, { getServerUrl } from '@/lib/api';
import { FiChevronDown, FiPackage, FiRotateCcw } from 'react-icons/fi';
import { FaBarcode } from 'react-icons/fa';

/**
 * Reusable component for displaying an expandable row with rich barcode details.
 * Used in Online Sale Receive and Online Sale History details.
 */
export default function ExpandableBarcodeRow({ 
    item, 
    isVerified = false, 
    isInitiallyExpanded = false,
    onToggle = null, // Optional controlled state
    currentlyExpandedId = null, // Optional controlled state
    onReverse = null // Optional reverse action
}) {
    // Internal expansion state if not controlled
    const [internalExpanded, setInternalExpanded] = useState(isInitiallyExpanded);
    const isExpanded = onToggle ? (currentlyExpandedId === item.id) : internalExpanded;

    const [fullDetails, setFullDetails] = useState(null);
    const [loadingDetails, setLoadingDetails] = useState(false);
    const [zoom, setZoom] = useState(false);
    const [lensPos, setLensPos] = useState({ x: 0, y: 0 });
    const imgRef = useRef(null);

    useEffect(() => {
        if (isExpanded && item.barcodeId && !fullDetails) {
            fetchFullDetails();
        }
    }, [isExpanded, item.barcodeId]);

    const fetchFullDetails = async () => {
        setLoadingDetails(true);
        try {
            const { data } = await api.get(`/barcodes/${item.barcodeId}`);
            setFullDetails(data);
        } catch (err) {
            console.error("Failed to fetch barcode details:", err);
        } finally {
            setLoadingDetails(false);
        }
    };

    const toggle = () => {
        if (onToggle) {
            onToggle(item.id);
        } else {
            setInternalExpanded(!internalExpanded);
        }
    };

    const handleMouseMove = (e) => {
        if (!imgRef.current) return;
        const { left, top, width, height } = imgRef.current.getBoundingClientRect();
        const x = ((e.pageX - left - window.scrollX) / width) * 100;
        const y = ((e.pageY - top - window.scrollY) / height) * 100;
        setLensPos({ x, y });
    };

    // Helpers
    const fmt = (v, decimals = 3) => (parseFloat(v) || 0).toFixed(decimals);
    const fmtCur = (v) => `₹${(parseFloat(v) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const detailCell = (label, value, highlight = false) => (
        <div className="flex flex-col gap-0.5">
            <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">{label}</span>
            <span className={`text-[10px] font-bold ${highlight ? 'text-primary' : 'text-slate-700'}`}>{value || '—'}</span>
        </div>
    );

    const getDisplayName = (data) => {
        // user wants Product Name as Primary
        return data.product?.name || data.productName || data.categoryName || 'Unknown Product';
    };

    const getModelName = (data) => {
        // user wants Model Name as Secondary
        return data.productModel?.name || data.modelName || '';
    };

    const d = fullDetails || item; // Fallback to basic item if not fetched

    return (
        <div className={`rounded-xl border overflow-hidden transition-all ${
            isVerified ? 'bg-emerald-50/30 border-emerald-100' : 'bg-white border-slate-100 shadow-sm'
        }`}>
            {/* Summary Row */}
            <div className="p-2.5 flex items-center justify-between cursor-default">
                <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
                        isVerified ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-50 text-slate-400'
                    }`}>
                        <FaBarcode size={13} />
                    </div>
                    <div>
                        <div className="font-black text-primary tracking-tighter uppercase text-[10px] leading-none mb-0.5">
                            {item.productName || getDisplayName(d)}
                        </div>
                        <div className="flex items-center gap-1.5">
                            <span className="font-bold text-slate-800 tracking-tight leading-none text-[9px]">{item.skuCode || item.barcodeNo}</span>
                            <span className="text-[8px] text-slate-400 font-bold uppercase tracking-widest truncate">
                                {item.categoryName} {getModelName(d) ? `· ${getModelName(d)}` : ''}
                            </span>
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    <div className="text-right">
                        <div className="font-black text-slate-700 font-mono text-[11px]">{fmt(item.grossWeight)}g</div>
                        <div className="text-[9px] text-slate-400 font-bold uppercase tracking-tighter">{item.purity}</div>
                    </div>

                    <div className="flex items-center gap-1.5">
                        {isVerified && onReverse && (
                            <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); onReverse(); }}
                                title="Reverse Verification"
                                className="w-6 h-6 rounded-full flex items-center justify-center transition-all bg-amber-50 text-amber-500 hover:bg-amber-100 border border-amber-100 shadow-sm"
                            >
                                <FiRotateCcw size={10} />
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={toggle}
                            className={`w-6 h-6 rounded-full flex items-center justify-center transition-all bg-slate-100 text-slate-400 hover:bg-slate-200 hover:text-slate-600 ${isExpanded ? 'bg-slate-200 text-slate-600' : ''}`}
                        >
                            <FiChevronDown size={12} className={`transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`} />
                        </button>
                    </div>
                </div>
            </div>

            {/* Inline Expand Panel */}
            {isExpanded && (
                <div className="border-t border-slate-100 bg-white animate-in slide-in-from-top-2 duration-200">
                    {loadingDetails ? (
                        <div className="p-10 flex flex-col items-center justify-center gap-3 text-slate-400">
                            <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                            <span className="text-[10px] font-black uppercase tracking-widest">Fetching Rich Details...</span>
                        </div>
                    ) : (
                        <div className="p-4 space-y-5">
                            {/* Row 1: Image & Overview */}
                            <div className="flex flex-col md:flex-row gap-5 text-slate-900">
                                <div
                                    className="w-24 h-24 bg-white rounded-xl border border-slate-200 overflow-hidden flex-shrink-0 relative cursor-crosshair group"
                                    onMouseEnter={() => setZoom(true)}
                                    onMouseLeave={() => setZoom(false)}
                                    onMouseMove={handleMouseMove}
                                >
                                    {(d.productModel?.imageUrl || d.product?.imageUrl) ? (
                                        <>
                                            <img
                                                ref={imgRef}
                                                src={getServerUrl(d.productModel?.imageUrl || d.product?.imageUrl)}
                                                alt="Product"
                                                className="w-full h-full object-cover"
                                            />
                                            {zoom && (
                                                <div
                                                    className="absolute left-full ml-4 top-0 w-48 h-48 z-[10] bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden pointer-events-none"
                                                    style={{
                                                        backgroundImage: `url(${getServerUrl(d.productModel?.imageUrl || d.product?.imageUrl)})`,
                                                        backgroundPosition: `${lensPos.x}% ${lensPos.y}%`,
                                                        backgroundSize: '400%',
                                                        backgroundRepeat: 'no-repeat'
                                                    }}
                                                />
                                            )}
                                        </>
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center text-slate-200">
                                            <FiPackage size={24} />
                                        </div>
                                    )}
                                </div>
                                <div className="flex-grow">
                                    <div className="mb-4">
                                        <div className="text-[9px] font-black uppercase text-primary tracking-widest mb-1">Product Details</div>
                                        <h3 className="text-xl font-black text-slate-800 tracking-tight leading-none uppercase">{getDisplayName(d)}</h3>
                                    </div>
                                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                                        {detailCell('Design Code', d.productModel?.designCode || d.designCode || '—')}
                                        {detailCell('HUID', d.huid || '—')}
                                        {detailCell('Purity', d.purity || (d.product?.purity) || '—')}
                                        {detailCell('Metal Type', d.product?.metalType || d.metalType || 'GOLD')}
                                    </div>
                                    <div className="mt-3 p-2 bg-slate-50 rounded-lg border border-slate-100">
                                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-0.5">Supplier / Origin</span>
                                        <span className="text-[11px] font-bold text-slate-600">{d.purchase?.supplier?.name || d.supplierName || 'Internal Transfer'}</span>
                                    </div>
                                </div>
                            </div>

                            {/* Row 2: Weights & Logic Grid */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-slate-50/50 p-4 rounded-xl border border-slate-100">
                                {/* Weights */}
                                <div className="space-y-3">
                                    <div className="text-[9px] font-black uppercase text-slate-400 tracking-widest flex items-center gap-2">
                                        <span className="w-2 h-2 rounded-full bg-indigo-400" /> Stock & Weight
                                    </div>
                                    <div className="grid grid-cols-2 gap-x-4 gap-y-3">
                                        {detailCell('Gross Weight', `${fmt(d.grossWeight)} g`)}
                                        {detailCell('Stone Weight', `${fmt(d.stoneWeight)} g`)}
                                        {detailCell('Net Weight', `${fmt(d.netWeight)} g`, true)}
                                        {detailCell('Purchase Cost', d.purchaseCost ? `₹${Number(d.purchaseCost).toLocaleString()}` : '—')}
                                    </div>
                                </div>

                                {/* Pricing Logic */}
                                <div className="space-y-3">
                                    <div className="text-[9px] font-black uppercase text-slate-400 tracking-widest flex items-center gap-2">
                                        <span className="w-2 h-2 rounded-full bg-amber-400" /> Pricing & Logic
                                    </div>
                                    <div className="grid grid-cols-2 gap-x-4 gap-y-3">
                                        {detailCell('Making Logic', 
                                            d.productModel?.makingChargePercent > 0 ? `${d.productModel.makingChargePercent}%` :
                                            d.productModel?.makingChargePerGram > 0 ? `₹${d.productModel.makingChargePerGram}/g` :
                                            d.productModel?.makingChargeFixed > 0 ? `₹${d.productModel.makingChargeFixed} (Fixed)` : 'Board Rate'
                                        )}
                                        {detailCell('Price Spec', d.priceSpec || '—', true)}
                                        {detailCell('MRP Info', d.productModel?.mrpRate > 0 ? `₹${d.productModel.mrpRate} (${d.productModel.isMrpTaxInclusive ? 'Incl' : 'Excl'})` : 'Board Rate')}
                                        {detailCell('Billing Touch', d.touch ? `${d.touch}%` : d.productModel?.touchPercent ? `${d.productModel.touchPercent}%` : '—')}
                                    </div>
                                </div>
                            </div>

                            {/* Row 3: Metal & Pricing Breakdown */}
                            <div>
                                <div className="text-[10px] font-black uppercase text-slate-400 tracking-widest mb-3 flex items-center gap-2">
                                    Pricing Breakdown <span className="h-px bg-slate-100 flex-grow" />
                                </div>
                                <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                                    <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-sm">
                                        <p className="text-[9px] font-black text-slate-400 uppercase mb-1">Metal Value</p>
                                        <p className="text-xs font-black text-slate-700">{fmtCur(fullDetails ? d.metalCost : (item.goldCost || item.metalCost || item.unitCost))}</p>
                                    </div>
                                    <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-sm">
                                        <p className="text-[9px] font-black text-slate-400 uppercase mb-1">Stone Value</p>
                                        <p className="text-xs font-black text-slate-700">{fmtCur(d.stoneCost || d.stoneCharge)}</p>
                                    </div>
                                    <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-sm">
                                        <p className="text-[9px] font-black text-slate-400 uppercase mb-1">Making Charge</p>
                                        <p className="text-xs font-black text-slate-700">{fmtCur(d.makingCost)}</p>
                                    </div>
                                    <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-sm">
                                        <p className="text-[9px] font-black text-slate-400 uppercase mb-1">Other Charges</p>
                                        <p className="text-xs font-black text-slate-700">{fmtCur(d.otherCost || d.otherCharges)}</p>
                                    </div>
                                    <div className="bg-primary/5 p-3 rounded-xl border border-primary/20 shadow-sm">
                                        <p className="text-[9px] font-black text-primary uppercase mb-1">Total Value</p>
                                        <p className="text-sm font-black text-primary">{fmtCur(d.grandTotal || d.totalValue || d.totalCost || d.salePrice)}</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
