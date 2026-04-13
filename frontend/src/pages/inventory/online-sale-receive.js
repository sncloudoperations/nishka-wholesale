import { useState, useEffect, useRef, Fragment } from 'react';
import api, { getServerUrl } from '@/lib/api';
import {
    FiDownload, FiCheckCircle, FiPackage, FiInfo, FiClock, FiPrinter,
    FiPlus, FiSearch, FiTrash2, FiChevronDown, FiChevronUp,
    FiSave, FiArrowLeft, FiAlertCircle, FiFilter, FiSettings,
    FiZap, FiPieChart, FiBarChart2, FiGrid, FiList
} from 'react-icons/fi';
import { FaBarcode } from 'react-icons/fa';
import { toast } from 'react-toastify';
import { useTheme } from '@/context/ThemeContext';
import Head from 'next/head';

const BEEP_SUCCESS = 'https://assets.mixkit.co/active_storage/sfx/2568/2568-preview.mp3';
const BEEP_ERROR = 'https://assets.mixkit.co/active_storage/sfx/2573/2573-preview.mp3';

export default function OnlineSaleReceive() {
    const { theme } = useTheme();
    const [activeTab, setActiveTab] = useState('pending_orders'); // 'pending_orders' | 'verification' | 'history'
    const [loading, setLoading] = useState(false);
    
    // Lists
    const [incomingOrders, setIncomingOrders] = useState([]);
    const [history, setHistory] = useState([]);
    const [error, setError] = useState(null);
    
    // Active Verification Session
    const [session, setSession] = useState(null);
    const [unverifiedItems, setUnverifiedItems] = useState([]);
    const [verifiedItems, setVerifiedItems] = useState([]);
    const [barcode, setBarcode] = useState('');
    const [viewType, setViewType] = useState('card'); // 'card' | 'grid'
    const [expandedItemId, setExpandedItemId] = useState(null); // inline expand state
    
    const audioSuccess = useRef(null);
    const audioError = useRef(null);
    const barcodeInputRef = useRef(null);

    useEffect(() => {
        audioSuccess.current = new Audio(BEEP_SUCCESS);
        audioError.current = new Audio(BEEP_ERROR);
        fetchIncomingOrders();
    }, []);

    useEffect(() => {
        if (activeTab === 'pending_orders') fetchIncomingOrders();
        if (activeTab === 'history') fetchHistory();
        if (activeTab === 'verification' && barcodeInputRef.current) {
            barcodeInputRef.current.focus();
        }
    }, [activeTab]);

    useEffect(() => {
        const savedView = localStorage.getItem('receiveViewType');
        if (savedView) setViewType(savedView);
    }, []);

    const toggleViewType = (type) => {
        setViewType(type);
        localStorage.setItem('receiveViewType', type);
    };

    const fetchIncomingOrders = async () => {
        try {
            setLoading(true);
            setError(null);
            const { data } = await api.get('/online-sale-receive/incoming-transfers');
            setIncomingOrders(data || []);
        } catch (err) {
            const errorMsg = err.response?.data?.error || err.message || 'Failed to connect to server';
            setError(errorMsg);
            toast.error(`Error: ${errorMsg}`);
        } finally {
            setLoading(false);
        }
    };

    const fetchHistory = async () => {
        try {
            setLoading(true);
            const { data } = await api.get('/online-sale-receive/history', { params: { status: 'APPROVED' } });
            setHistory(data || []);
        } catch (err) {
            toast.error('Failed to load history');
        } finally {
            setLoading(false);
        }
    };

    const playSound = (isSuccess) => {
        const audio = isSuccess ? audioSuccess.current : audioError.current;
        if (audio) {
            audio.currentTime = 0;
            audio.play().catch(e => console.log('Audio failed', e));
        }
    };

    const startVerification = async (transferId) => {
        try {
            setLoading(true);
            const { data } = await api.post(`/online-sale-receive/start-verification/${transferId}`);
            setSession(data);
            setUnverifiedItems(data.items.filter(i => i.verificationStatus === 'PENDING'));
            setVerifiedItems(data.items.filter(i => i.verificationStatus === 'VERIFIED'));
            setActiveTab('verification');
            toast.success('Verification session started');
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to start verification');
        } finally {
            setLoading(false);
        }
    }

    const handleBarcodeScan = async (e) => {
        if (e) e.preventDefault();
        const code = barcode.trim();
        if (!code) return;

        try {
            const { data } = await api.post(`/online-sale-receive/${session.id}/verify-barcode`, { barcode: code });
            
            // Move item from unverified to verified
            const item = data.item;
            setUnverifiedItems(prev => prev.filter(i => i.skuCode !== item.skuCode));
            setVerifiedItems(prev => [item, ...prev]);
            
            playSound(true);
            setBarcode('');
            toast.success(`Verified: ${item.skuCode}`, { autoClose: 1000 });
        } catch (err) {
            playSound(false);
            toast.error(err.response?.data?.error || 'Verification failed');
        }
    };

    const finalizeReceive = async () => {
        // Strict Validation: Block if any items are unverified
        if (unverifiedItems.length > 0) {
            toast.error(`Please verify all items before updating stock. (${unverifiedItems.length} items pending)`);
            return;
        }

        if (!confirm('All items verified. Approve and update stock?')) return;

        try {
            setLoading(true);
            await api.post(`/online-sale-receive/${session.id}/approve`);
            toast.success('Inventory updated successfully!');
            setActiveTab('history');
            setSession(null);
        } catch (err) {
            toast.error(err.response?.data?.error || 'Finalization failed');
        } finally {
            setLoading(false);
        }
    };

    const StatsCard = ({ label, value, subValue, icon: Icon, color }) => (
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-5">
            <div className={`p-4 rounded-xl ${color}`}>
                <Icon size={24} />
            </div>
            <div>
                <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">{label}</div>
                <div className="text-2xl font-black text-slate-800 leading-none">{value}</div>
                {subValue && <div className="text-[10px] text-slate-400 font-bold mt-1">{subValue}</div>}
            </div>
        </div>
    );

    const fmt = (v, decimals = 3) => (parseFloat(v) || 0).toFixed(decimals);
    const fmtCur = (v) => `₹${(parseFloat(v) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const detailCell = (label, value, highlight = false) => (
        <div className="flex flex-col gap-0.5">
            <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">{label}</span>
            <span className={`text-[10px] font-bold ${highlight ? 'text-primary' : 'text-slate-700'}`}>{value || '—'}</span>
        </div>
    );

    const ExpandableItemRow = ({ item, isVerified }) => {
        const isExpanded = expandedItemId === item.id;
        const [fullDetails, setFullDetails] = useState(null);
        const [loadingDetails, setLoadingDetails] = useState(false);
        const [zoom, setZoom] = useState(false);
        const [lensPos, setLensPos] = useState({ x: 0, y: 0 });
        const imgRef = useRef(null);

        const toggle = () => setExpandedItemId(isExpanded ? null : item.id);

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

        const handleMouseMove = (e) => {
            if (!imgRef.current) return;
            const { left, top, width, height } = imgRef.current.getBoundingClientRect();
            const x = ((e.pageX - left - window.scrollX) / width) * 100;
            const y = ((e.pageY - top - window.scrollY) / height) * 100;
            setLensPos({ x, y });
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
                            <div className="font-bold text-slate-800 tracking-tight leading-tight text-xs">{item.skuCode}</div>
                            <div className="text-[9px] text-slate-400 font-bold uppercase tracking-tight truncate max-w-[160px]">
                                {item.categoryName} · {item.modelName}
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        <div className="text-right">
                            <div className="font-black text-slate-700 font-mono text-[11px]">{fmt(item.grossWeight)}g</div>
                            <div className="text-[9px] text-slate-400 font-bold uppercase tracking-tighter">{item.purity}</div>
                        </div>

                        <button
                            type="button"
                            onClick={toggle}
                            className={`w-6 h-6 rounded-full flex items-center justify-center transition-all bg-slate-100 text-slate-400 hover:bg-slate-200 hover:text-slate-600 ${isExpanded ? 'bg-slate-200 text-slate-600' : ''}`}
                        >
                            <FiChevronDown size={12} className={`transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`} />
                        </button>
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
                                <div className="flex flex-col md:flex-row gap-5">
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
                                        <div className="text-[10px] font-black uppercase text-primary tracking-widest mb-1">Product Overview</div>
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
                                            <p className="text-xs font-black text-slate-700">{fmtCur(fullDetails ? d.metalCost : item.goldCost)}</p>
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
                                            <p className="text-sm font-black text-primary">{fmtCur(d.grandTotal || d.totalCost || d.salePrice)}</p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </div>
        );
    };

    const PendingOrdersView = () => (
        <div className="space-y-4">
            <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                    <FiPackage className="text-slate-400" size={14} />
                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Live Pool</span>
                </div>
                <div className="flex bg-slate-100 p-0.5 rounded-lg border border-slate-200">
                    <button 
                        onClick={() => toggleViewType('card')}
                        className={`p-1.5 rounded-md transition-all ${viewType === 'card' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
                        title="Card View"
                    >
                        <FiGrid size={14} />
                    </button>
                    <button 
                        onClick={() => toggleViewType('grid')}
                        className={`p-1.5 rounded-md transition-all ${viewType === 'grid' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
                        title="Table View"
                    >
                        <FiList size={14} />
                    </button>
                </div>
            </div>

            {error ? (
                <div className="bg-white p-16 rounded-3xl border border-red-100 flex flex-col items-center justify-center text-center">
                    <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center text-red-500 mb-4 animate-pulse">
                        <FiAlertCircle size={32} />
                    </div>
                    <h3 className="text-lg font-black text-slate-800 tracking-tight">Unable to Load Shipments</h3>
                    <p className="text-slate-400 text-xs max-w-xs mt-2 mb-6">
                        {error}
                    </p>
                    <button 
                        onClick={fetchIncomingOrders}
                        className="px-6 py-2.5 bg-red-500 text-white rounded-xl font-black text-xs uppercase tracking-widest shadow-xl shadow-red-200 hover:bg-red-600 transition-all active:scale-95"
                    >
                        Try Again
                    </button>
                </div>
            ) : incomingOrders.length === 0 ? (
                <div className="bg-white p-20 rounded-3xl border border-dashed border-slate-200 flex flex-col items-center justify-center text-center opacity-40">
                    <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center text-slate-300 mb-4">
                        <FiPackage size={32} />
                    </div>
                    <h3 className="text-lg font-black text-slate-800 tracking-tight">No Pending Shipments</h3>
                    <p className="text-slate-400 text-xs max-w-xs mt-2 uppercase font-black tracking-widest">Everything is up to date</p>
                </div>
            ) : viewType === 'card' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {incomingOrders.map(order => (
                        <div key={order.id} className="bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-lg hover:border-slate-200 transition-all group p-5">
                            <div className="flex justify-between items-start mb-4">
                                <div className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest ${
                                    order.status === 'DISPATCHED' ? 'bg-sky-50 text-sky-600 border border-sky-100' : 'bg-slate-50 text-slate-500'
                                }`}>
                                    {order.status}
                                </div>
                                <div className="text-[9px] text-slate-300 font-bold uppercase">{new Date(order.transferDate).toLocaleDateString()}</div>
                            </div>
                            <h3 className="text-lg font-black text-slate-800 tracking-tighter mb-1">{order.transferNo}</h3>
                            <div className="flex items-center gap-1.5 text-slate-400 text-[10px] font-black uppercase tracking-widest mb-6">
                                <span className="text-slate-600">{order.fromBranch?.name}</span>
                                <span className="h-1 w-1 bg-slate-200 rounded-full" />
                                <span>{order._count.items} Items</span>
                            </div>
                            <button
                                onClick={() => startVerification(order.id)}
                                className="w-full py-3 rounded-xl flex items-center justify-center gap-2 font-black text-xs uppercase tracking-widest text-white transition-all active:scale-95 shadow-md"
                                style={{ backgroundColor: theme.primaryColor, boxShadow: `0 4px 12px ${theme.primaryColor}30` }}
                            >
                                <FiZap className="fill-current" /> Initialize
                            </button>
                        </div>
                    ))}
                </div>
            ) : (
                <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden animate-in fade-in duration-300">
                    <table className="w-full text-[11px] text-left">
                        <thead className="bg-slate-50 text-slate-400 font-black uppercase tracking-widest border-b border-slate-100">
                            <tr>
                                <th className="px-5 py-3">Order No</th>
                                <th className="px-5 py-3">Date</th>
                                <th className="px-4 py-3">Branches</th>
                                <th className="px-4 py-3">Items</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-4 py-3 text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                            {incomingOrders.map(order => (
                                <tr key={order.id} className="hover:bg-slate-50/50 transition-colors">
                                    <td className="px-5 py-4 font-black text-slate-800 mono">{order.transferNo}</td>
                                    <td className="px-5 py-4 text-slate-500 font-bold uppercase">{new Date(order.transferDate).toLocaleDateString()}</td>
                                    <td className="px-4 py-4">
                                        <div className="text-[10px] font-black text-slate-700 uppercase">{order.fromBranch?.name}</div>
                                        <div className="text-[9px] text-slate-400 font-bold uppercase">to {order.toBranch?.name || 'Current'}</div>
                                    </td>
                                    <td className="px-4 py-4">
                                        <span className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded-full font-black uppercase tracking-tighter border border-slate-200/50">{order._count.items} Items</span>
                                    </td>
                                    <td className="px-4 py-4">
                                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest ${
                                            order.status === 'DISPATCHED' ? 'bg-sky-50 text-sky-600 border border-sky-100' : 'bg-slate-50 text-slate-500'
                                        }`}>
                                            {order.status}
                                        </span>
                                    </td>
                                    <td className="px-4 py-4 text-right">
                                        <button
                                            onClick={() => startVerification(order.id)}
                                            className="px-6 py-2 rounded-xl text-white shadow-md hover:opacity-90 transition-all font-black text-[9px] uppercase tracking-widest flex items-center gap-1.5 ml-auto"
                                            style={{ backgroundColor: theme.primaryColor }}
                                        >
                                            <FiZap size={12} /> Initialize
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )
        }
        </div>
    );

    const VerificationView = () => {
        if (!session) return null;
        
        const totalItems = verifiedItems.length + unverifiedItems.length;
        const totalVerifiedWt = verifiedItems.reduce((acc, i) => acc + parseFloat(i.grossWeight), 0).toFixed(3);
        const totalUnverifiedWt = unverifiedItems.reduce((acc, i) => acc + parseFloat(i.grossWeight), 0).toFixed(3);

        return (
            <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
                {/* Header Info - More Compact */}
                <div className="bg-white px-5 py-4 rounded-2xl border border-slate-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-2 mb-0.5">
                            <h2 className="text-xl font-black text-slate-800 tracking-tight">{session.receiptNo}</h2>
                            <span className="bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest border border-slate-200/50">
                                Verification
                            </span>
                        </div>
                        <p className="text-slate-400 text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5">
                            From <span className="text-slate-600 underline decoration-slate-200 underline-offset-4">{session.fromBranch?.name || 'Main Branch'}</span>
                        </p>
                    </div>
                    <div className="flex gap-2">
                        <button
                            onClick={() => setActiveTab('pending_orders')}
                            className="px-4 py-2 rounded-xl bg-slate-50 text-slate-500 font-black text-[10px] uppercase tracking-widest hover:bg-slate-100 transition-all border border-slate-200/50"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={finalizeReceive}
                            className="px-5 py-2 rounded-xl text-white font-black text-[10px] uppercase tracking-widest shadow-lg transition-all active:scale-95"
                            style={{ backgroundColor: theme.primaryColor, boxShadow: `0 4px 12px ${theme.primaryColor}30` }}
                        >
                            Update Stock
                        </button>
                    </div>
                </div>

                {/* Stats Grid - Compact */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    {[
                        { label: 'Total', value: totalItems, icon: FiPackage, bg: 'bg-slate-100', text: 'text-slate-500' },
                        { label: 'Verified', value: verifiedItems.length, sub: `${totalVerifiedWt}g`, icon: FiCheckCircle, bg: 'bg-emerald-50', text: 'text-emerald-600' },
                        { label: 'Pending', value: unverifiedItems.length, sub: `${totalUnverifiedWt}g`, icon: FiClock, bg: 'bg-amber-50', text: 'text-amber-600' },
                        { label: 'Rate', value: `${Math.round((verifiedItems.length / totalItems) * 100)}%`, icon: FiPieChart, bg: 'bg-slate-50', text: 'text-slate-800' }
                    ].map((s, idx) => (
                        <div key={idx} className="bg-white p-3 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-3">
                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${s.bg} ${s.text}`}>
                                <s.icon size={16} />
                            </div>
                            <div>
                                <div className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none mb-0.5">{s.label}</div>
                                <div className="flex items-baseline gap-1.5">
                                    <span className="text-sm font-black text-slate-800 tracking-tight">{s.value}</span>
                                    {s.sub && <span className="text-[9px] text-slate-400 font-bold">{s.sub}</span>}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>

                {/* Scanner Input - Clean & Theme Integrated */}
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden">
                    <div className="absolute -top-4 -right-4 p-8 opacity-[0.03] scale-150 rotate-12">
                        <FaBarcode size={100} />
                    </div>
                    <div className="relative z-10">
                        <label className="text-slate-400 text-[9px] font-black uppercase tracking-widest mb-3 flex items-center gap-2">
                             Scan Barcode Section
                        </label>
                        <form onSubmit={handleBarcodeScan} className="flex gap-4">
                            <div className="relative flex-1 group">
                                <FaBarcode className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-slate-500 transition-colors" size={18} />
                                <input
                                    ref={barcodeInputRef}
                                    type="text"
                                    className="w-full bg-slate-50 border border-slate-200 focus:border-slate-400 focus:bg-white rounded-xl pl-12 pr-4 py-3 text-lg font-black text-slate-800 placeholder:text-slate-300 transition-all outline-none"
                                    placeholder="SCAN BARCODE..."
                                    style={{ '--tw-ring-color': theme.primaryColor + '20' }}
                                    value={barcode}
                                    onChange={e => setBarcode(e.target.value.toUpperCase())}
                                />
                            </div>
                            <button
                                type="submit"
                                className="px-8 rounded-xl text-white font-black text-xs uppercase tracking-widest transition-all shadow-md active:scale-95"
                                style={{ backgroundColor: theme.primaryColor }}
                            >
                                Verify
                            </button>
                        </form>
                    </div>
                </div>

                {/* Split View - Compact */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Left: Unverified */}
                    <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm space-y-3">
                        <div className="flex items-center justify-between border-b border-slate-50 pb-2">
                            <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Pending Verification ({unverifiedItems.length})</h3>
                        </div>
                        <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1 scrollbar-hide">
                            {unverifiedItems.map(item => (
                                <ExpandableItemRow key={item.id} item={item} isVerified={false} />
                            ))}
                        </div>
                    </div>

                    {/* Right: Verified */}
                    <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm space-y-3">
                        <div className="flex items-center justify-between border-b border-slate-50 pb-2">
                            <h3 className="text-[10px] font-black text-emerald-500 uppercase tracking-widest">Verified Items ({verifiedItems.length})</h3>
                        </div>
                        <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1 scrollbar-hide">
                            {verifiedItems.length === 0 ? (
                                <div className="py-12 flex flex-col items-center justify-center text-slate-300 opacity-40">
                                    <FiCheckCircle size={24} className="mb-2" />
                                    <span className="text-[10px] font-black uppercase tracking-widest">no verified items</span>
                                </div>
                            ) : (
                                verifiedItems.map(item => (
                                    <ExpandableItemRow key={item.id} item={item} isVerified={true} />
                                ))
                            )}
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    const HistoryView = () => (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            <table className="w-full text-[11px] text-left">
                <thead className="bg-slate-50 text-slate-400 font-black uppercase tracking-widest border-b border-slate-100">
                    <tr>
                        <th className="px-5 py-3">Receipt No</th>
                        <th className="px-5 py-3">Reference</th>
                        <th className="px-5 py-3">Details</th>
                        <th className="px-5 py-3">Weight Breakdown</th>
                        <th className="px-5 py-3">Status</th>
                        <th className="px-5 py-3 text-right">Action</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                    {history.map(r => (
                        <tr key={r.id} className="hover:bg-slate-50/50 transition-colors uppercase">
                            <td className="px-5 py-3">
                                <div className="font-black text-slate-800">{r.receiptNo}</div>
                                <div className="text-[9px] text-slate-300 font-bold tracking-tight">{new Date(r.receiptDate).toLocaleDateString()}</div>
                            </td>
                            <td className="px-5 py-3 font-bold text-slate-600">{r.fromBranch?.name || 'N/A'}</td>
                            <td className="px-5 py-3 font-bold text-slate-500">
                                <span className="px-1.5 py-0.5 bg-slate-100 rounded text-slate-600 mr-2">{r._count.items}</span> Items
                            </td>
                            <td className="px-5 py-3 font-black text-slate-700">
                                <span style={{ color: theme.primaryColor }}>{parseFloat(r.totalGrossWt).toFixed(3)}g</span> Gr / {parseFloat(r.totalNetWt).toFixed(3)}g Net
                            </td>
                            <td className="px-5 py-3">
                                <span className="bg-emerald-50 text-emerald-600 border border-emerald-100 px-2 py-0.5 rounded-full text-[9px] font-black uppercase">
                                    {r.status}
                                </span>
                            </td>
                            <td className="px-5 py-3 text-right">
                                <button className="p-2 text-slate-300 hover:text-slate-600 transition-colors">
                                    <FiPrinter size={16} />
                                </button>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );

    return (
        <div className="p-4 md:p-6 min-h-screen bg-slate-50/50">
            <Head>
                <title>Online Sale Receive | {theme.companyProfile?.companyName || 'ERP'}</title>
            </Head>



            {/* Header - More Compact */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-100" style={{ backgroundColor: theme.primaryColor }}>
                        <FiPackage className="text-white" size={20} />
                    </div>
                    <div>
                        <h1 className="text-xl font-black text-slate-900 tracking-tight">
                            Online Sale Receive
                        </h1>
                        <p className="text-slate-400 font-black uppercase tracking-widest text-[9px] mt-0.5">
                            Stock Verification & Acceptance
                        </p>
                    </div>
                </div>
                
                <div className="flex bg-white p-1 rounded-xl shadow-sm border border-slate-100">
                    <button
                        onClick={() => { setActiveTab('pending_orders'); setSession(null); }}
                        className={`px-5 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                            activeTab === 'pending_orders' || activeTab === 'verification' 
                                ? 'bg-slate-900 text-white shadow-md' 
                                : 'text-slate-400 hover:text-slate-800'
                        }`}
                        style={activeTab === 'pending_orders' || activeTab === 'verification' ? { backgroundColor: theme.primaryColor } : {}}
                    >
                        Pending
                    </button>
                    <button
                        onClick={() => setActiveTab('history')}
                        className={`px-5 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                            activeTab === 'history' ? 'bg-slate-900 text-white shadow-md' : 'text-slate-400 hover:text-slate-800'
                        }`}
                        style={activeTab === 'history' ? { backgroundColor: theme.primaryColor } : {}}
                    >
                        History
                    </button>
                </div>
            </div>

            {/* Content Area */}
            <div className="max-w-[1600px] mx-auto">
                {activeTab === 'pending_orders' && <PendingOrdersView />}
                {activeTab === 'verification' && <VerificationView />}
                {activeTab === 'history' && <HistoryView />}
            </div>
            
            {loading && (
                <div className="fixed inset-0 bg-white/40 backdrop-blur-[2px] z-[500] flex items-center justify-center">
                    <div className="w-10 h-10 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin" style={{ borderTopColor: theme.primaryColor }} />
                </div>
            )}
        </div>
    );
}
