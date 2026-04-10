import { useState, useEffect, useRef, Fragment } from 'react';
import api from '@/lib/api';
import {
    FiDownload, FiCheckCircle, FiPackage, FiInfo, FiClock, FiPrinter,
    FiPlus, FiSearch, FiTrash2, FiChevronDown, FiChevronUp,
    FiSave, FiArrowLeft, FiAlertCircle, FiFilter, FiSettings,
    FiZap, FiPieChart, FiBarChart2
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
        if (unverifiedItems.length > 0) {
            if (!confirm(`There are ${unverifiedItems.length} items still unverified. Do you want to finalize anyway?`)) {
                return;
            }
        } else {
            if (!confirm('All items verified. Approve and update stock?')) return;
        }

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

    const ItemRow = ({ item, isVerified }) => (
        <div className={`p-4 rounded-xl border flex items-center justify-between transition-all ${
            isVerified ? 'bg-green-50/50 border-green-100' : 'bg-white border-slate-100 shadow-sm hover:border-indigo-200'
        }`}>
            <div className="flex items-center gap-4">
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${isVerified ? 'bg-green-100 text-green-600' : 'bg-slate-100 text-slate-400'}`}>
                    <FaBarcode size={18} />
                </div>
                <div>
                    <div className="font-black text-slate-800 tracking-tight leading-tight">{item.skuCode}</div>
                    <div className="text-[10px] text-slate-400 font-bold uppercase tracking-tight">{item.categoryName} | {item.modelName}</div>
                </div>
            </div>
            <div className="text-right">
                <div className="font-black text-slate-700 font-mono text-sm">{parseFloat(item.grossWeight).toFixed(3)}g</div>
                <div className="text-[10px] text-slate-400 font-bold uppercase">{item.purity}</div>
            </div>
        </div>
    );

    const PendingOrdersView = () => (
        <div className="space-y-4">
            {error ? (
                <div className="bg-white p-20 rounded-3xl border border-red-100 flex flex-col items-center justify-center text-center">
                    <div className="w-20 h-20 bg-red-50 rounded-full flex items-center justify-center text-red-500 mb-4 animate-pulse">
                        <FiAlertCircle size={40} />
                    </div>
                    <h3 className="text-xl font-black text-slate-800 tracking-tight">Unable to Load Shipments</h3>
                    <p className="text-slate-400 text-sm max-w-xs mt-2 mb-6">
                        {error}
                    </p>
                    <button 
                        onClick={fetchIncomingOrders}
                        className="px-8 py-3 bg-red-500 text-white rounded-2xl font-black text-sm shadow-xl shadow-red-200 hover:bg-red-600 transition-all active:scale-95"
                    >
                        Try Again
                    </button>
                </div>
            ) : incomingOrders.length === 0 ? (
                <div className="bg-white p-20 rounded-3xl border border-dashed border-slate-200 flex flex-col items-center justify-center text-center">
                    <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center text-slate-300 mb-4">
                        <FiPackage size={40} />
                    </div>
                    <h3 className="text-xl font-black text-slate-800 tracking-tight">No Pending Shipments</h3>
                    <p className="text-slate-400 text-sm max-w-xs mt-2">All incoming branch transfers have been processed. New shipments will appear here.</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {incomingOrders.map(order => (
                        <div key={order.id} className="bg-white rounded-3xl border border-slate-100 shadow-sm hover:shadow-xl hover:border-indigo-200 transition-all group p-6">
                            <div className="flex justify-between items-start mb-6">
                                <div className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${
                                    order.status === 'DISPATCHED' ? 'bg-blue-50 text-blue-600' : 'bg-slate-50 text-slate-500'
                                }`}>
                                    {order.status}
                                </div>
                                <div className="text-[10px] text-slate-300 font-bold">{new Date(order.transferDate).toLocaleDateString()}</div>
                            </div>
                            <h3 className="text-xl font-black text-slate-800 tracking-tighter mb-1">{order.transferNo}</h3>
                            <div className="flex items-center gap-2 text-slate-500 text-xs font-bold uppercase mb-6">
                                <span>{order.fromBranch?.name}</span>
                                <span className="h-1 w-1 bg-slate-300 rounded-full" />
                                <span>{order._count.items} Items</span>
                            </div>
                            <button
                                onClick={() => startVerification(order.id)}
                                className="w-full py-4 rounded-2xl flex items-center justify-center gap-2 font-black text-sm text-white transition-all active:scale-95"
                                style={{ backgroundColor: theme.primaryColor, boxShadow: `0 8px 16px ${theme.primaryColor}30` }}
                            >
                                <FiZap className="fill-current" /> {order.onlineReceive ? 'Continue Verification' : 'Initialize Verification'}
                            </button>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );

    const VerificationView = () => {
        if (!session) return null;
        
        const totalItems = verifiedItems.length + unverifiedItems.length;
        const totalVerifiedWt = verifiedItems.reduce((acc, i) => acc + parseFloat(i.grossWeight), 0).toFixed(3);
        const totalUnverifiedWt = unverifiedItems.reduce((acc, i) => acc + parseFloat(i.grossWeight), 0).toFixed(3);

        return (
            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                {/* Header Info */}
                <div className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div>
                        <div className="flex items-center gap-3 mb-2">
                            <h2 className="text-3xl font-black text-slate-800 tracking-tighter">{session.receiptNo}</h2>
                            <span className="bg-indigo-50 text-indigo-600 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest">
                                Online Verification
                            </span>
                        </div>
                        <p className="text-slate-400 text-sm font-bold uppercase flex items-center gap-2">
                            Incoming from <span className="text-slate-600 underline decoration-indigo-200 underline-offset-4">{session.fromBranch?.name || 'Main Branch'}</span>
                        </p>
                    </div>
                    <div className="flex gap-4">
                        <button
                            onClick={() => setActiveTab('pending_orders')}
                            className="px-6 py-3 rounded-2xl bg-slate-100 text-slate-600 font-black text-sm hover:bg-slate-200 transition-all"
                        >
                            Cancel Session
                        </button>
                        <button
                            onClick={finalizeReceive}
                            className="px-8 py-3 rounded-2xl text-white font-black text-sm shadow-xl transition-all active:scale-95"
                            style={{ backgroundColor: theme.primaryColor, boxShadow: `0 8px 24px ${theme.primaryColor}30` }}
                        >
                            Complete & Update Stock
                        </button>
                    </div>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    <StatsCard 
                        label="Total Items" 
                        value={totalItems} 
                        icon={FiPackage} 
                        color="bg-slate-100 text-slate-500" 
                    />
                    <StatsCard 
                        label="Verified Items" 
                        value={verifiedItems.length} 
                        subValue={`Wt: ${totalVerifiedWt}g`}
                        icon={FiCheckCircle} 
                        color="bg-green-100 text-green-600" 
                    />
                    <StatsCard 
                        label="Pending Items" 
                        value={unverifiedItems.length} 
                        subValue={`Wt: ${totalUnverifiedWt}g`}
                        icon={FiClock} 
                        color="bg-amber-100 text-amber-600" 
                    />
                    <StatsCard 
                        label="Verification Rate" 
                        value={`${Math.round((verifiedItems.length / totalItems) * 100)}%`} 
                        icon={FiPieChart} 
                        color="bg-indigo-100 text-indigo-600" 
                    />
                </div>

                {/* Scanner Input */}
                <div className="bg-slate-800 p-8 rounded-3xl shadow-2xl relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-12 opacity-5 scale-150 rotate-12 group-hover:scale-125 transition-transform duration-1000">
                        <FaBarcode size={150} />
                    </div>
                    <div className="relative z-10">
                        <label className="text-indigo-300 text-[10px] font-black uppercase tracking-widest mb-4 block">Scanning Barcode Mode Active</label>
                        <form onSubmit={handleBarcodeScan} className="flex gap-6">
                            <div className="relative flex-1">
                                <FaBarcode className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-500" size={24} />
                                <input
                                    ref={barcodeInputRef}
                                    type="text"
                                    className="w-full bg-slate-700/50 border-2 border-slate-600 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-400/10 rounded-2xl pl-16 pr-6 py-5 text-2xl font-black text-white placeholder:text-slate-500 transition-all outline-none"
                                    placeholder="SCAN BARCODE TO VERIFY..."
                                    value={barcode}
                                    onChange={e => setBarcode(e.target.value.toUpperCase())}
                                />
                            </div>
                            <button
                                type="submit"
                                className="px-10 rounded-2xl bg-indigo-500 text-white font-black hover:bg-indigo-400 transition-all shadow-lg"
                            >
                                VERIFY
                            </button>
                        </form>
                    </div>
                </div>

                {/* Split View */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    {/* Left: Unverified */}
                    <div className="space-y-4">
                        <div className="flex items-center justify-between px-2">
                            <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight">Pending Verification ({unverifiedItems.length})</h3>
                        </div>
                        <div className="space-y-3 max-h-[600px] overflow-y-auto pr-2 scrollbar-hide">
                            {unverifiedItems.map(item => (
                                <ItemRow key={item.id} item={item} isVerified={false} />
                            ))}
                        </div>
                    </div>

                    {/* Right: Verified */}
                    <div className="space-y-4">
                        <div className="flex items-center justify-between px-2">
                            <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight text-green-600">Verified Items ({verifiedItems.length})</h3>
                        </div>
                        <div className="space-y-3 max-h-[600px] overflow-y-auto pr-2 scrollbar-hide font-bold italic">
                            {verifiedItems.length === 0 ? (
                                <div className="p-12 border-2 border-dashed border-slate-100 rounded-3xl flex flex-col items-center justify-center text-slate-300">
                                    <FiCheckCircle size={32} className="mb-2 opacity-20" />
                                    <span className="text-sm font-bold italic lowercase">no items verified yet</span>
                                </div>
                            ) : (
                                verifiedItems.map(item => (
                                    <ItemRow key={item.id} item={item} isVerified={true} />
                                ))
                            )}
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    const HistoryView = () => (
        <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden text-bold">
            <table className="w-full text-sm text-left font-black italic">
                <thead className="bg-slate-50 text-slate-400 font-black uppercase text-[10px] tracking-widest border-b border-slate-100 italic">
                    <tr>
                        <th className="p-6">Receipt No</th>
                        <th className="p-6">Reference</th>
                        <th className="p-6">Total Items</th>
                        <th className="p-6">Weight Details</th>
                        <th className="p-6">Status</th>
                        <th className="p-6 text-right">Action</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                    {history.map(r => (
                        <tr key={r.id} className="hover:bg-slate-50/50 transition-colors uppercase">
                            <td className="p-6">
                                <div className="font-black text-slate-800">{r.receiptNo}</div>
                                <div className="text-[10px] text-slate-300">{new Date(r.receiptDate).toLocaleDateString()}</div>
                            </td>
                            <td className="p-6 font-bold text-slate-600">{r.fromBranch?.name || 'N/A'}</td>
                            <td className="p-6 font-bold text-slate-600">{r._count.items} Products</td>
                            <td className="p-6 font-black text-indigo-600">
                                {parseFloat(r.totalGrossWt).toFixed(3)}g Gr / {parseFloat(r.totalNetWt).toFixed(3)}g Net
                            </td>
                            <td className="p-6">
                                <span className="bg-green-50 text-green-600 px-3 py-1 rounded-full text-[10px] font-black italic">
                                    {r.status}
                                </span>
                            </td>
                            <td className="p-6 text-right">
                                <button className="p-3 text-slate-300 hover:text-indigo-500 transition-colors">
                                    <FiPrinter size={20} />
                                </button>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );

    return (
        <div className="p-4 md:p-8 min-h-screen bg-slate-50/30">
            <Head>
                <title>Online Sale Receive | {theme.companyProfile?.companyName || 'ERP'}</title>
            </Head>

            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-10">
                <div>
                    <h1 className="text-4xl font-black text-slate-900 tracking-tighter flex items-center gap-4">
                        <FiPackage className="text-indigo-500" />
                        Online Sale Receive
                    </h1>
                    <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px] mt-1 ml-14">
                        Branch-wise Stock Verification & Acceptance
                    </p>
                </div>
                
                <div className="flex bg-white p-1.5 rounded-2xl shadow-sm border border-slate-100">
                    <button
                        onClick={() => { setActiveTab('pending_orders'); setSession(null); }}
                        className={`px-6 py-2.5 rounded-xl text-xs font-black transition-all ${
                            activeTab === 'pending_orders' || activeTab === 'verification' ? 'bg-indigo-500 text-white shadow-lg shadow-indigo-200' : 'text-slate-400 hover:text-slate-600'
                        }`}
                    >
                        PENDING SHIPMENTS
                    </button>
                    <button
                        onClick={() => setActiveTab('history')}
                        className={`px-6 py-2.5 rounded-xl text-xs font-black transition-all ${
                            activeTab === 'history' ? 'bg-indigo-500 text-white shadow-lg shadow-indigo-200' : 'text-slate-400 hover:text-slate-600'
                        }`}
                    >
                        HISTORY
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
                <div className="fixed inset-0 bg-white/50 backdrop-blur-sm z-50 flex items-center justify-center">
                    <div className="w-16 h-16 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                </div>
            )}
        </div>
    );
}
