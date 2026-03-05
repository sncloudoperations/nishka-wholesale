import { useState, useRef } from 'react';
import { FiImage, FiLayers, FiMaximize2, FiTrash2, FiChevronDown } from 'react-icons/fi';
import { getServerUrl } from '@/lib/api';
import { useTheme } from '@/context/ThemeContext';

export default function ModelCard({ model, onClear }) {
    const { theme } = useTheme();
    const [zoom, setZoom] = useState(false);
    const [expanded, setExpanded] = useState(false);
    const [lensPos, setLensPos] = useState({ x: 0, y: 0 });
    const imgRef = useRef(null);

    if (!model) return null;

    const handleMouseMove = (e) => {
        if (!imgRef.current) return;
        const { left, top, width, height } = imgRef.current.getBoundingClientRect();
        const x = ((e.pageX - left - window.scrollX) / width) * 100;
        const y = ((e.pageY - top - window.scrollY) / height) * 100;
        setLensPos({ x, y });
    };

    return (
        <div className="mt-4 p-4 bg-white rounded-2xl border border-slate-200 shadow-sm animate-in fade-in slide-in-from-top-2 duration-300">
            <div className="flex gap-4">
                {/* Image Section with Lens Zoom */}
                <div
                    className="relative group cursor-crosshair"
                    onMouseEnter={() => setZoom(true)}
                    onMouseLeave={() => setZoom(false)}
                    onMouseMove={handleMouseMove}
                >
                    <div className="w-24 h-24 rounded-2xl bg-slate-50 border border-slate-100 overflow-hidden flex items-center justify-center text-slate-300 shadow-inner">
                        {model.imageUrl ? (
                            <img
                                ref={imgRef}
                                src={`${getServerUrl()}${model.imageUrl}`}
                                alt={model.name}
                                className="w-full h-full object-cover transition-opacity duration-300"
                            />
                        ) : (
                            <FiLayers size={32} className="opacity-20" />
                        )}
                    </div>

                    {/* Lens Zoom Overlay */}
                    {zoom && model.imageUrl && (
                        <div
                            className="absolute left-full ml-4 top-0 w-64 h-64 z-[10000] bg-white rounded-2xl border border-slate-200 shadow-[0_20px_50px_rgba(0,0,0,0.15)] overflow-hidden pointer-events-none transition-all duration-200"
                            style={{
                                backgroundImage: `url(${getServerUrl()}${model.imageUrl})`,
                                backgroundPosition: `${lensPos.x}% ${lensPos.y}%`,
                                backgroundSize: '400%',
                                backgroundRepeat: 'no-repeat'
                            }}
                        >
                            <div className="absolute inset-0 border-[6px] border-white/20 pointer-events-none rounded-2xl" />
                        </div>
                    )}
                </div>

                {/* Details Section */}
                <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-start mb-2">
                        <div>
                            <h3 className="text-sm font-black text-slate-800 uppercase tracking-tight truncate leading-tight">
                                {model.name}
                            </h3>
                            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">
                                {model.category?.name || 'Uncategorized'}
                            </p>
                        </div>
                        <div className="flex items-center gap-1">
                            <button
                                onClick={() => setExpanded(!expanded)}
                                className={`p-1.5 hover:bg-slate-100 rounded-lg transition-all ${expanded ? 'rotate-180' : ''}`}
                                style={{ color: theme.primaryColor }}
                                title="Pricing Details"
                            >
                                <FiChevronDown size={14} />
                            </button>
                            {onClear && (
                                <button
                                    onClick={onClear}
                                    className="p-1 text-slate-300 hover:text-rose-500 transition-colors"
                                >
                                    <FiTrash2 size={14} />
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-x-6 gap-y-2 mt-3">
                        <div className="flex flex-col">
                            <span className="text-[8px] font-black text-slate-400 uppercase tracking-[0.2em] mb-0.5">Design Code</span>
                            <span className="text-xs font-black text-primary truncate" style={{ color: theme.primaryColor }}>
                                {model.designCode || '-'}
                            </span>
                        </div>
                        <div className="flex flex-col">
                            <span className="text-[8px] font-black text-slate-400 uppercase tracking-[0.2em] mb-0.5">Touch %</span>
                            <span className="text-xs font-black text-slate-700">
                                {parseFloat(model.touchPercent || 0).toFixed(2)}%
                            </span>
                        </div>
                        <div className="flex flex-col">
                            <span className="text-[8px] font-black text-slate-400 uppercase tracking-[0.2em] mb-0.5">Status</span>
                            <div className="flex items-center gap-1">
                                <div className={`w-1.5 h-1.5 rounded-full ${model.isActive ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                                <span className="text-[10px] font-bold text-slate-500 uppercase">{model.isActive ? 'Active' : 'Inactive'}</span>
                            </div>
                        </div>
                        {model.size && (
                            <div className="flex flex-col">
                                <span className="text-[8px] font-black text-slate-400 uppercase tracking-[0.2em] mb-0.5">Size</span>
                                <span className="text-xs font-black text-slate-700">{model.size}</span>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Collapsible Pricing Details */}
            {expanded && (
                <div className="mt-4 pt-4 border-t border-slate-100 animate-in slide-in-from-top-2 duration-200">
                    <div className="grid grid-cols-2 gap-4">
                        <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-100/50">
                            <span className="text-[9px] font-black uppercase text-slate-400 mb-1.5 block tracking-widest">Making Charges</span>
                            <div className="flex flex-col gap-1">
                                {parseFloat(model.makingChargePercent) > 0 && <span className="text-[11px] font-black text-slate-700">{model.makingChargePercent}% Rate</span>}
                                {parseFloat(model.makingChargePerGram) > 0 && <span className="text-[11px] font-black text-slate-700">₹{model.makingChargePerGram}/g</span>}
                                {parseFloat(model.makingChargeFixed) > 0 && <span className="text-[11px] font-black text-slate-700">₹{model.makingChargeFixed} Fix</span>}
                                {!parseFloat(model.makingChargePercent) && !parseFloat(model.makingChargePerGram) && !parseFloat(model.makingChargeFixed) &&
                                    <span className="text-[11px] font-bold text-slate-300 italic">Not set</span>
                                }
                            </div>
                        </div>
                        <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-100/50">
                            <span className="text-[9px] font-black uppercase text-slate-400 mb-1.5 block tracking-widest">MRP Info</span>
                            <div className="flex flex-col gap-1">
                                <span className="text-[11px] font-black text-slate-900">₹{model.mrpRate || 0}</span>
                                <span className="text-[9px] font-bold text-slate-400 capitalize">{model.isMrpTaxInclusive ? 'Tax Inclusive' : 'Tax Exclusive'}</span>
                            </div>
                        </div>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between px-2 py-1.5 bg-slate-50/50 rounded-lg">
                        <span className="text-[9px] font-bold text-slate-400 uppercase">Logic</span>
                        <span className={`text-[9px] font-black uppercase ${model.useTouchCalculation ? 'text-green-600' : 'text-slate-400'}`}>
                            {model.useTouchCalculation ? 'Touch Based' : 'Standard'}
                        </span>
                    </div>
                </div>
            )}
        </div>
    );
}
