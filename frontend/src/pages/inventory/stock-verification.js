import { useState, useEffect, useRef, useMemo } from 'react';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { FiRefreshCw, FiCheckCircle, FiAlertTriangle, FiPrinter, FiSave, FiEdit2 } from 'react-icons/fi';
import Head from 'next/head';
import { useTheme } from '@/context/ThemeContext';

export default function StockVerification() {
    const { theme } = useTheme();
    const [session, setSession] = useState(null);
    const [barcode, setBarcode] = useState('');
    const [loading, setLoading] = useState(false);
    const [verifying, setVerifying] = useState(false);
    const [error, setError] = useState('');
    const [nonVerifiedItems, setNonVerifiedItems] = useState([]);
    const [nonVerifiedStats, setNonVerifiedStats] = useState({ qty: 0, grossWt: 0, stoneWt: 0, netWt: 0 });

    // Filters
    const [categories, setCategories] = useState([]);
    const [products, setProducts] = useState([]);
    const [selectedCategory, setSelectedCategory] = useState('');
    const [selectedProduct, setSelectedProduct] = useState('');

    // "Verify With Data Edit" Mode
    const [isEditMode, setIsEditMode] = useState(false);
    const [editItem, setEditItem] = useState(null);

    const inputRef = useRef(null);

    // Initial Load
    useEffect(() => {
        const user = JSON.parse(localStorage.getItem('user') || '{}');
        fetchInitialData();
    }, []);

    // Reload session data when filters change
    useEffect(() => {
        if (session?.id) {
            fetchSessionData(session.id);
        }
    }, [selectedCategory, selectedProduct]);

    const fetchInitialData = async () => {
        try {
            const [catRes, prodRes] = await Promise.all([
                api.get('/categories'),
                api.get('/products') // Optimally this should be filtered by category if selected, but loading all for now is fine for smaller datasets
            ]);
            setCategories(catRes.data);
            setProducts(prodRes.data);
        } catch (err) {
            console.error("Failed to fetch master data", err);
        }
    };

    const startSession = async () => {
        const user = JSON.parse(localStorage.getItem('user') || '{}');
        if (!user.branchId) {
            toast.error("User Branch not found in local storage. Please re-login.");
            return;
        }

        try {
            setLoading(true);
            const res = await api.post('/stock-verification/sessions', {
                branchId: user.branchId,
                userId: user.id,
                filters: {},
                remarks: "Started via Web UI"
            });
            setSession(res.data);
            fetchSessionData(res.data.id);
            toast.success("Session Started Successfully");
        } catch (err) {
            console.error(err);
            const msg = err.response?.data?.error || "Failed to start session. Ensure database schema is updated.";
            toast.error(msg);
        } finally {
            setLoading(false);
        }
    };

    const fetchSessionData = async (sessionId) => {
        if (!sessionId) return;
        setLoading(true);
        try {
            // Pass filters as query params
            const params = {};
            if (selectedCategory) params.categoryId = selectedCategory;
            if (selectedProduct) params.productId = selectedProduct;

            const res = await api.get(`/stock-verification/sessions/${sessionId}`, { params });
            setSession(res.data.session);
            setNonVerifiedItems(res.data.nonVerifiedItems);
            setNonVerifiedStats(res.data.nonVerifiedStats);
        } catch (err) {
            console.error(err);
            toast.error("Failed to sync session data");
        } finally {
            setLoading(false);
            if (inputRef.current) inputRef.current.focus();
        }
    };

    const handleScan = async (e) => {
        e.preventDefault();
        if (!barcode || !session) return;

        setVerifying(true);
        setError('');

        try {
            const res = await api.post('/stock-verification/scan', {
                verificationId: session.id,
                barcode: barcode
            });

            const newItem = res.data;
            toast.success(`Verified: ${newItem.barcode}`);

            // Optimistic Update

            // 1. Remove from Non Verified List (only if it was there)
            const wasInNonVerified = nonVerifiedItems.find(i => i.barcodeNo === newItem.barcode);
            if (wasInNonVerified) {
                setNonVerifiedItems(prev => prev.filter(i => i.barcodeNo !== newItem.barcode));
                // Update Stats only if it was in the list
                setNonVerifiedStats(prev => ({
                    qty: prev.qty - 1,
                    grossWt: parseFloat(prev.grossWt || 0) - parseFloat(newItem.systemGrossWt || 0),
                    stoneWt: parseFloat(prev.stoneWt || 0) - parseFloat(newItem.systemStoneWt || 0),
                    netWt: parseFloat(prev.netWt || 0) - parseFloat(newItem.systemNetWt || 0)
                }));
            }

            // 2. Add to Verified Items (Always add to session)
            setSession(prev => ({
                ...prev,
                items: [newItem, ...(prev.items || [])],
                totalScannedQty: (prev.totalScannedQty || 0) + 1,
                totalScannedWt: parseFloat(prev.totalScannedWt || 0) + parseFloat(newItem.scannedGrossWt || 0)
            }));

            // Check for edit mode
            if (isEditMode) {
                setEditItem(newItem);
            }

            setBarcode('');

        } catch (err) {
            console.error(err);
            const msg = err.response?.data?.error || "Scan failed";
            setError(msg);
            toast.error(msg);
            // Audio feedback can be added here
        } finally {
            setVerifying(false);
            if (!isEditMode) {
                inputRef.current?.focus();
            }
        }
    };

    const handleUpdateItem = async (e) => {
        e.preventDefault();
        if (!editItem) return;

        try {
            const res = await api.put(`/stock-verification/items/${editItem.id}`, {
                itemId: editItem.id,
                scannedGrossWt: editItem.scannedGrossWt,
                scannedStoneWt: editItem.scannedStoneWt
            });

            // Update session item list
            setSession(prev => ({
                ...prev,
                items: prev.items.map(i => i.id === editItem.id ? res.data : i)
            }));

            toast.success("Item Updated");
            setEditItem(null);
            inputRef.current?.focus();
        } catch (err) {
            toast.error("Failed to update item");
        }
    };

    // Derived Totals for Verified List
    const verifiedStats = useMemo(() => {
        if (!session?.items) return { qty: 0, grossWt: 0, stoneWt: 0, netWt: 0 };
        return session.items.reduce((acc, item) => ({
            qty: acc.qty + 1,
            grossWt: acc.grossWt + parseFloat(item.scannedGrossWt || 0),
            stoneWt: acc.stoneWt + parseFloat(item.scannedStoneWt || 0),
            netWt: acc.netWt + parseFloat(item.scannedNetWt || 0)
        }), { qty: 0, grossWt: 0, stoneWt: 0, netWt: 0 });
    }, [session?.items]);

    // Filtered Products for Dropdown
    const filteredProducts = useMemo(() => {
        if (!selectedCategory) return products;
        return products.filter(p => p.categoryId == selectedCategory || p.category?.id == selectedCategory);
    }, [products, selectedCategory]);

    const primaryColor = theme.primaryColor || '#0f172a';
    const secondaryColor = theme.secondaryColor || '#334155';
    const surfaceColor = theme.surface || '#ffffff';
    const borderColor = theme.border || '#e2e8f0';

    // Placeholder for scanned item display (Top Bar)
    const lastScanned = session?.items?.[0];

    return (
        <div className="flex flex-col h-screen bg-slate-50 overflow-hidden font-sans">
            <Head>
                <title>Stock Verification | {theme.companyProfile?.companyName}</title>
            </Head>

            {/* 1. Clean Toolbar Header */}
            <header className="px-6 py-3 flex justify-between items-center bg-white border-b shadow-sm z-30" style={{ borderColor }}>
                <div className="flex items-center gap-6">
                    <div className="flex flex-col">
                        <h1 className="text-xl font-black text-slate-800 tracking-tight flex items-center gap-2">
                            <FiCheckCircle style={{ color: primaryColor }} />
                            Stock Verification
                        </h1>
                        {session && (
                            <div className="flex items-center gap-2 mt-0.5">
                                <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                    Session Active • Started {new Date(session.startDate).toLocaleTimeString()}
                                </span>
                            </div>
                        )}
                    </div>

                    {session && (
                        <div className="hidden md:flex items-center gap-3 px-4 py-1.5 bg-slate-50 rounded-2xl border" style={{ borderColor }}>
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Machine</span>
                            <span className="text-xs font-bold text-slate-700 font-mono">PCSN-0002-BLR</span>
                        </div>
                    )}
                </div>

                <div className="flex items-center gap-4">
                    {/* Toggle Switch */}
                    <div className="flex items-center gap-3 px-4 py-2 bg-slate-50 rounded-2xl border" style={{ borderColor }}>
                        <span className={`text-[10px] font-black uppercase tracking-widest ${isEditMode ? 'text-slate-800' : 'text-slate-400'}`}>
                            Auto-Edit Mode
                        </span>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input
                                type="checkbox"
                                className="sr-only peer"
                                checked={isEditMode}
                                onChange={e => setIsEditMode(e.target.checked)}
                            />
                            <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-500"></div>
                        </label>
                    </div>

                    <button 
                        onClick={() => session ? fetchSessionData(session.id) : startSession()} 
                        className={`px-6 py-2 rounded-2xl text-xs font-black uppercase tracking-widest transition-all shadow-sm active:scale-95 flex items-center gap-2`}
                        style={{ 
                            backgroundColor: session ? 'transparent' : primaryColor,
                            color: session ? primaryColor : '#ffffff',
                            border: session ? `1px solid ${primaryColor}` : 'none'
                        }}
                    >
                        {session ? <><FiRefreshCw className={loading ? 'animate-spin' : ''} /> Sync Data</> : 'Start New Session'}
                    </button>
                </div>
            </header>

            {/* 2. Top Input & Stats Panel */}
            <div className={`p-6 border-b bg-white flex flex-col lg:flex-row gap-8 items-end transition-all duration-300 ${!session ? 'opacity-50 pointer-events-none grayscale' : ''}`} style={{ borderColor }}>
                {/* Filters */}
                <div className="flex flex-col gap-2">
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Filter Inventory</span>
                    <div className="flex gap-3">
                        <select
                            className="h-12 w-48 rounded-2xl bg-slate-50 border border-slate-200 px-4 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 transition-all"
                            style={{ '--tw-ring-color': `${primaryColor}20` }}
                            value={selectedCategory}
                            onChange={(e) => {
                                setSelectedCategory(e.target.value);
                                setSelectedProduct('');
                            }}
                        >
                            <option value="">All Categories</option>
                            {categories.map(c => (
                                <option key={c.id} value={c.id}>{c.name}</option>
                            ))}
                        </select>
                        <select
                            className="h-12 w-56 rounded-2xl bg-slate-50 border border-slate-200 px-4 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 transition-all"
                            style={{ '--tw-ring-color': `${primaryColor}20` }}
                            value={selectedProduct}
                            onChange={(e) => setSelectedProduct(e.target.value)}
                        >
                            <option value="">All Products</option>
                            {filteredProducts.map(p => (
                                <option key={p.id} value={p.id}>{p.name}</option>
                            ))}
                        </select>
                    </div>
                </div>

                {/* Barcode Input */}
                <div className="flex-1 w-full max-w-xl group">
                    <div className="flex justify-between items-center mb-2 px-1">
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Active Scan Area</span>
                        {error && <span className="text-[10px] font-bold text-red-500 animate-bounce">{error}</span>}
                    </div>
                    <form onSubmit={handleScan} className="relative">
                        <div className="absolute left-5 top-1/2 -translate-y-1/2 z-10">
                            <FiRefreshCw className={`text-xl ${verifying ? 'animate-spin text-primary' : 'text-slate-300'}`} style={verifying ? { color: primaryColor } : {}} />
                        </div>
                        <input
                            ref={inputRef}
                            value={barcode}
                            onChange={e => setBarcode(e.target.value)}
                            disabled={verifying || !session}
                            className="w-full h-14 pl-14 pr-6 rounded-2xl bg-slate-50 border-2 font-mono text-xl font-black text-slate-800 focus:outline-none focus:bg-white transition-all placeholder:text-slate-300 uppercase tracking-widest"
                            style={{ borderColor: barcode ? primaryColor : borderColor }}
                            placeholder="SCAN OR TYPE BARCODE..."
                            autoFocus
                        />
                        <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-2">
                             <kbd className="hidden sm:inline-block px-2 py-1 bg-white border rounded text-[10px] font-black text-slate-400 shadow-sm">ENTER</kbd>
                        </div>
                    </form>
                </div>

                {/* Summary Cards */}
                <div className="grid grid-cols-3 gap-3 w-full lg:w-auto">
                    {[
                        { label: 'Gross Weight', value: Number(lastScanned?.scannedGrossWt || 0).toFixed(3), color: 'text-slate-500' },
                        { label: 'Tag Weight', value: Number(lastScanned?.systemGrossWt || 0).toFixed(3), color: 'text-slate-500' },
                        { label: 'Total Weight', value: Number(lastScanned?.scannedNetWt || 0).toFixed(3), color: 'text-white', bg: primaryColor, highlight: true }
                    ].map((stat, i) => (
                        <div key={i} className={`px-6 py-3 rounded-2xl border flex flex-col items-center justify-center min-w-[130px] transition-all ${stat.highlight ? 'shadow-lg' : 'bg-white'}`} 
                             style={{ 
                                 borderColor: stat.highlight ? primaryColor : borderColor,
                                 backgroundColor: stat.bg || '#ffffff',
                                 boxShadow: stat.highlight ? `0 10px 15px -3px ${primaryColor}40` : 'none'
                             }}>
                            <span className={`text-lg font-black leading-none ${stat.color}`}>{stat.value}</span>
                            <span className={`text-[8px] font-black uppercase tracking-widest mt-1.5 ${stat.highlight ? 'text-white/60' : 'text-slate-400'}`}>{stat.label}</span>
                        </div>
                    ))}
                </div>
            </div>

            {/* 3. Main Split View */}
            <div className="flex-1 flex flex-col lg:flex-row overflow-hidden p-6 gap-6 bg-slate-50">
                
                {/* Left: Non Verified Card */}
                <div className="flex-1 flex flex-col bg-white rounded-[2rem] border shadow-sm overflow-hidden transition-all" style={{ borderColor }}>
                    <div className="px-6 py-4 bg-slate-50 border-b flex justify-between items-center" style={{ borderColor }}>
                        <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-xl bg-red-50 flex items-center justify-center border border-red-100">
                                <FiAlertTriangle className="text-red-500" />
                            </div>
                            <h2 className="font-black text-slate-800 tracking-tight">Non Verified</h2>
                            <span className="px-2 py-0.5 rounded-lg bg-red-100 text-red-600 text-[10px] font-black font-mono">
                                {nonVerifiedItems.length} ITEMS
                            </span>
                        </div>
                        <button className="p-2 hover:bg-white rounded-xl transition-all border border-transparent hover:border-slate-200">
                            <FiPrinter className="text-slate-400" />
                        </button>
                    </div>

                    <div className="flex-1 overflow-auto thin-scrollbar">
                        {nonVerifiedItems.length === 0 ? (
                            <div className="h-full flex flex-col items-center justify-center p-12 text-center opacity-40">
                                <div className="w-20 h-20 rounded-full bg-slate-100 flex items-center justify-center mb-4">
                                    <FiCheckCircle className="text-3xl text-slate-400" />
                                </div>
                                <p className="text-sm font-bold text-slate-500 uppercase tracking-widest">All Items Verified</p>
                                <p className="text-xs text-slate-400 mt-1">Great job! No items left to scan.</p>
                            </div>
                        ) : (
                            <table className="w-full text-left border-separate border-spacing-0">
                                <thead className="bg-white sticky top-0 z-10">
                                    <tr>
                                        {['Barcode', 'Product', 'Qty', 'G.Wt', 'St.Wt', 'N.Wt'].map((h, i) => (
                                            <th key={i} className={`px-4 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b ${i >= 2 ? 'text-right' : ''}`} style={{ borderColor }}>{h}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {nonVerifiedItems.map((item, idx) => (
                                        <tr key={item.id} className={`hover:bg-slate-50 transition-colors group ${idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/30'}`}>
                                            <td className="px-4 py-3 font-mono text-[11px] font-bold text-slate-700">{item.barcodeNo}</td>
                                            <td className="px-4 py-3">
                                                <div className="text-xs font-bold text-slate-800">{item.product?.name || item.productId}</div>
                                                <div className="text-[10px] text-slate-400 uppercase">{item.category?.name}</div>
                                            </td>
                                            <td className="px-4 py-3 text-right text-xs font-black text-slate-600">1</td>
                                            <td className="px-4 py-3 text-right text-xs font-bold text-slate-700">{Number(item.grossWeight).toFixed(3)}</td>
                                            <td className="px-4 py-3 text-right text-xs text-slate-400">{Number(item.stoneWeight).toFixed(3)}</td>
                                            <td className="px-4 py-3 text-right text-xs font-black text-slate-900">{Number(item.netWeight).toFixed(3)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </div>

                    {/* Footer Left */}
                    <div className="bg-slate-50 p-4 border-t grid grid-cols-4 gap-4 shadow-inner" style={{ borderColor }}>
                        {[
                            { label: 'Total Qty', value: nonVerifiedStats.qty },
                            { label: 'G.Wt', value: Number(nonVerifiedStats.grossWt).toFixed(3), color: 'text-red-500' },
                            { label: 'St.Wt', value: Number(nonVerifiedStats.stoneWt).toFixed(3) },
                            { label: 'N.Wt', value: Number(nonVerifiedStats.netWt).toFixed(3) }
                        ].map((s, i) => (
                            <div key={i} className="flex flex-col items-center">
                                <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">{s.label}</span>
                                <span className={`text-sm font-black ${s.color || 'text-slate-800'}`}>{s.value}</span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Right: Verified Card */}
                <div className="flex-1 flex flex-col bg-white rounded-[2rem] border shadow-sm overflow-hidden transition-all" style={{ borderColor }}>
                    <div className="px-6 py-4 bg-slate-50 border-b flex justify-between items-center" style={{ borderColor }}>
                        <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-xl flex items-center justify-center border" style={{ backgroundColor: `${primaryColor}10`, borderColor: `${primaryColor}20` }}>
                                <FiCheckCircle style={{ color: primaryColor }} />
                            </div>
                            <h2 className="font-black text-slate-800 tracking-tight">Verified</h2>
                            <span className="px-2 py-0.5 rounded-lg text-[10px] font-black font-mono" style={{ backgroundColor: `${primaryColor}15`, color: primaryColor }}>
                                {session?.items?.length || 0} ITEMS
                            </span>
                        </div>
                        <button onClick={() => fetchSessionData(session?.id)} className="p-2 hover:bg-white rounded-xl transition-all border border-transparent hover:border-slate-200">
                            <FiRefreshCw className={`text-slate-400 ${loading ? 'animate-spin' : ''}`} />
                        </button>
                    </div>

                    <div className="flex-1 overflow-auto thin-scrollbar">
                        {!session?.items?.length ? (
                            <div className="h-full flex flex-col items-center justify-center p-12 text-center opacity-40">
                                <div className="w-20 h-20 rounded-full bg-slate-100 flex items-center justify-center mb-4">
                                    <FiRefreshCw className="text-3xl text-slate-400" />
                                </div>
                                <p className="text-sm font-bold text-slate-500 uppercase tracking-widest">Ready to Scan</p>
                                <p className="text-xs text-slate-400 mt-1">Items you verify will appear here.</p>
                            </div>
                        ) : (
                            <table className="w-full text-left border-separate border-spacing-0">
                                <thead className="bg-white sticky top-0 z-10">
                                    <tr>
                                        {['Barcode', 'Product', 'Qty', 'G.Wt', 'St.Wt', 'N.Wt'].map((h, i) => (
                                            <th key={i} className={`px-4 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b ${i >= 2 ? 'text-right' : ''}`} style={{ borderColor }}>{h}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {session.items.map((item, idx) => (
                                        <tr key={item.id} className={`hover:bg-slate-50 transition-colors group ${idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/30'}`}>
                                            <td className="px-4 py-3 font-mono text-[11px] font-black" style={{ color: primaryColor }}>
                                                <div className="flex items-center gap-2">
                                                    {item.barcode}
                                                    {item.isEdited && <FiEdit2 className="text-[10px] text-amber-500" />}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="text-xs font-bold text-slate-800">{item.product?.name}</div>
                                                <div className="text-[10px] text-slate-400 uppercase">{item.product?.category?.name}</div>
                                            </td>
                                            <td className="px-4 py-3 text-right text-xs font-black text-slate-600">1</td>
                                            <td className="px-4 py-3 text-right text-xs font-bold text-slate-700">{Number(item.scannedGrossWt).toFixed(3)}</td>
                                            <td className="px-4 py-3 text-right text-xs text-slate-400">{Number(item.scannedStoneWt).toFixed(3)}</td>
                                            <td className="px-4 py-3 text-right text-xs font-black text-slate-900">{Number(item.scannedNetWt).toFixed(3)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </div>

                    {/* Footer Right */}
                    <div className="bg-slate-50 p-4 border-t grid grid-cols-4 gap-4 shadow-inner" style={{ borderColor }}>
                        {[
                            { label: 'Total Qty', value: verifiedStats.qty },
                            { label: 'G.Wt', value: Number(verifiedStats.grossWt).toFixed(3), color: primaryColor },
                            { label: 'St.Wt', value: Number(verifiedStats.stoneWt).toFixed(3) },
                            { label: 'N.Wt', value: Number(verifiedStats.netWt).toFixed(3) }
                        ].map((s, i) => (
                            <div key={i} className="flex flex-col items-center">
                                <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">{s.label}</span>
                                <span className={`text-sm font-black ${s.color || 'text-slate-800'}`} style={s.color === primaryColor ? { color: primaryColor } : {}}>{s.value}</span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Edit Modal */}
            {editItem && (
                <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
                    <div className="bg-white rounded-[2rem] shadow-2xl w-full max-w-md overflow-hidden border border-slate-100 animate-in fade-in zoom-in duration-200">
                        <div className="px-8 py-6 border-b flex justify-between items-center" style={{ borderColor }}>
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-2xl bg-slate-100 flex items-center justify-center">
                                    <FiEdit2 className="text-slate-600" />
                                </div>
                                <div>
                                    <h3 className="font-black text-slate-800 tracking-tight text-lg">Edit Scanned Data</h3>
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{editItem.barcode}</p>
                                </div>
                            </div>
                            <button onClick={() => setEditItem(null)} className="p-2 hover:bg-slate-50 rounded-xl transition-all">
                                <FiX className="text-slate-400" />
                            </button>
                        </div>

                        <form onSubmit={handleUpdateItem} className="p-8 space-y-6">
                            <div className="grid grid-cols-2 gap-6">
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Gross Weight</label>
                                    <input
                                        type="number" step="0.001"
                                        className="w-full h-14 px-5 rounded-2xl bg-slate-50 border-2 font-black text-lg text-slate-800 focus:outline-none focus:bg-white transition-all"
                                        style={{ borderColor }}
                                        value={editItem.scannedGrossWt}
                                        onChange={e => setEditItem({ ...editItem, scannedGrossWt: e.target.value })}
                                        onFocus={e => (e.target.style.borderColor = primaryColor)}
                                        onBlur={e => (e.target.style.borderColor = borderColor)}
                                        autoFocus
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Stone Weight</label>
                                    <input
                                        type="number" step="0.001"
                                        className="w-full h-14 px-5 rounded-2xl bg-slate-50 border-2 font-black text-lg text-slate-800 focus:outline-none focus:bg-white transition-all"
                                        style={{ borderColor }}
                                        value={editItem.scannedStoneWt}
                                        onChange={e => setEditItem({ ...editItem, scannedStoneWt: e.target.value })}
                                        onFocus={e => (e.target.style.borderColor = primaryColor)}
                                        onBlur={e => (e.target.style.borderColor = borderColor)}
                                    />
                                </div>
                            </div>

                            <div className="flex gap-3 pt-2">
                                <button type="button" onClick={() => setEditItem(null)} className="flex-1 h-14 rounded-2xl font-black text-xs uppercase tracking-widest text-slate-400 hover:bg-slate-50 transition-all">Cancel</button>
                                <button type="submit" className="flex-1 h-14 rounded-2xl font-black text-xs uppercase tracking-widest text-white shadow-lg transition-all active:scale-95" 
                                        style={{ 
                                            backgroundColor: primaryColor,
                                            boxShadow: `0 8px 15px -3px ${primaryColor}40`
                                        }}>
                                    Update Item
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

const FiX = ({ className }) => (
    <svg className={className} stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
);

