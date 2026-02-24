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

    // Placeholder for scanned item display (Top Bar)
    const lastScanned = session?.items?.[0];

    return (
        <div className="flex flex-col h-screen bg-slate-100 overflow-hidden font-sans">
            <Head>
                <title>Stock Verification</title>
            </Head>

            {/* 1. Header Bar */}
            <header className="bg-[var(--primary)] text-white px-4 py-2 flex justify-between items-center shadow-md z-10">
                <div className="flex items-center gap-4">
                    <h1 className="text-xl font-bold tracking-tight">Stock Verification</h1>
                    {session && (
                        <span className="text-xs bg-[var(--primary-dark)] px-2 py-1 rounded border border-[var(--primary-dark)]">
                            {session.status} | Started: {new Date(session.startDate).toLocaleTimeString()}
                        </span>
                    )}
                </div>

                <div className="flex items-center gap-6">
                    {/* Toggle Switch */}
                    <label className="flex items-center cursor-pointer gap-2 select-none">
                        <div className="relative">
                            <input
                                type="checkbox"
                                className="sr-only"
                                checked={isEditMode}
                                onChange={e => setIsEditMode(e.target.checked)}
                            />
                            <div className={`block w-10 h-6 rounded-full transition-colors ${isEditMode ? 'bg-yellow-400' : 'bg-slate-600'}`}></div>
                            <div className={`dot absolute left-1 top-1 bg-white w-4 h-4 rounded-full transition-transform ${isEditMode ? 'translate-x-4' : ''}`}></div>
                        </div>
                        <span className={`font-semibold text-sm ${isEditMode ? 'text-yellow-400' : 'text-slate-300'}`}>
                            Verify With Data Edit
                        </span>
                    </label>

                    <span className="text-sm font-mono opacity-80">Machine ID: PCSN0002</span>

                    <button onClick={() => fetchSessionData(session?.id)} className="p-2 hover:bg-[var(--primary-dark)] rounded-full" title="Refresh">
                        <FiRefreshCw className={loading ? "animate-spin" : ""} />
                    </button>
                    {!session && (
                        <button onClick={startSession} className="bg-yellow-500 hover:bg-yellow-600 text-black px-4 py-1.5 rounded-md text-sm font-bold">
                            Start New Session
                        </button>
                    )}
                </div>
            </header>

            {/* 2. Top Input & Stats Panel */}
            <div className="bg-white p-3 border-b border-slate-200 shadow-sm flex flex-wrap gap-4 items-end">
                {/* Filters */}
                <div className="flex gap-2">
                    <select
                        className="input h-10 text-sm w-32 bg-slate-50 border-slate-300 focus:border-[var(--primary)]"
                        value={selectedCategory}
                        onChange={(e) => {
                            setSelectedCategory(e.target.value);
                            setSelectedProduct(''); // Reset product when category changes
                        }}
                    >
                        <option value="">All Categories</option>
                        {categories.map(c => (
                            <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                    </select>
                    <select
                        className="input h-10 text-sm w-40 bg-slate-50 border-slate-300 focus:border-[var(--primary)]"
                        value={selectedProduct}
                        onChange={(e) => setSelectedProduct(e.target.value)}
                    >
                        <option value="">All Products</option>
                        {filteredProducts.map(p => (
                            <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                    </select>
                </div>

                {/* Barcode Input */}
                <div className="flex-1 max-w-md relative">
                    <label className="text-[10px] font-bold text-slate-500 uppercase">Scan Barcode</label>
                    <form onSubmit={handleScan} className="flex gap-2">
                        <input
                            ref={inputRef}
                            value={barcode}
                            onChange={e => setBarcode(e.target.value)}
                            disabled={verifying || !session}
                            className="input h-10 w-full font-mono text-lg font-bold border-2 focus:border-[var(--primary)]"
                            placeholder="Scan..."
                            autoFocus
                        />
                    </form>
                    {error && <p className="absolute text-xs text-red-600 font-bold mt-1">{error}</p>}
                </div>

                {/* Active Item Stats */}
                <div className="flex gap-6 bg-slate-50 px-4 py-1.5 rounded-lg border border-slate-200 ml-auto">
                    <div>
                        <span className="text-[10px] text-slate-400 block uppercase font-bold">Gross Weight</span>
                        <span className="text-lg font-bold text-slate-800">{Number(lastScanned?.scannedGrossWt || 0).toFixed(3)}</span>
                    </div>
                    <div>
                        <span className="text-[10px] text-slate-400 block uppercase font-bold">Tag Weight</span>
                        <span className="text-lg font-bold text-slate-800">{Number(lastScanned?.systemGrossWt || 0).toFixed(3)}</span>
                    </div>
                    <div>
                        <span className="text-[10px] text-slate-400 block uppercase font-bold">Total Weight</span>
                        <span className="text-lg font-bold text-[var(--primary)]">{Number(lastScanned?.scannedNetWt || 0).toFixed(3)}</span>
                    </div>
                </div>
            </div>

            {/* 3. Main Split View */}
            <div className="flex-1 flex overflow-hidden">

                {/* Left: Non Verified */}
                <div className="flex-1 flex flex-col border-r border-slate-300 bg-white">
                    <div className="px-4 py-2 bg-slate-100 border-b border-slate-200 flex justify-between items-center">
                        <div className="flex items-center gap-2">
                            <h2 className="font-bold text-slate-700 text-lg">Non Verified</h2>
                            <span className="text-xs font-mono bg-slate-200 text-slate-600 px-1.5 rounded">{nonVerifiedItems.length}</span>
                        </div>
                        <FiPrinter className="text-slate-400" />
                    </div>

                    <div className="flex-1 overflow-auto">
                        <table className="w-full text-sm text-left">
                            <thead className="bg-slate-800 text-white sticky top-0 z-1 text-xs uppercase">
                                <tr>
                                    <th className="px-2 py-2">Barcode</th>
                                    <th className="px-2 py-2">Product</th>
                                    <th className="px-2 py-2 text-right">Qty</th>
                                    <th className="px-2 py-2 text-right">G.Wt</th>
                                    <th className="px-2 py-2 text-right">St.Wt</th>
                                    <th className="px-2 py-2 text-right">N.Wt</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {nonVerifiedItems.map(item => (
                                    <tr key={item.id} className="hover:bg-red-50 group">
                                        <td className="px-2 py-1.5 font-mono text-xs">{item.barcodeNo}</td>
                                        <td className="px-2 py-1.5 text-xs text-slate-600">{item.product?.name || item.productId}</td>
                                        <td className="px-2 py-1.5 text-right font-medium">1</td>
                                        <td className="px-2 py-1.5 text-right">{Number(item.grossWeight).toFixed(3)}</td>
                                        <td className="px-2 py-1.5 text-right text-slate-400">{Number(item.stoneWeight).toFixed(3)}</td>
                                        <td className="px-2 py-1.5 text-right font-bold text-slate-700">{Number(item.netWeight).toFixed(3)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {/* Footer Left */}
                    <div className="bg-slate-50 p-2 border-t border-slate-300 flex justify-between items-center text-xs font-bold text-slate-700 shadow-inner">
                        <div className="flex flex-col items-center px-4">
                            <span className="text-slate-400 font-normal">Total Quantity</span>
                            <span className="text-lg">{nonVerifiedStats.qty}</span>
                        </div>
                        <div className="flex flex-col items-center px-4 border-l border-slate-200">
                            <span className="text-slate-400 font-normal">Total Gross Weight</span>
                            <span className="text-lg text-red-600">{Number(nonVerifiedStats.grossWt).toFixed(3)}</span>
                        </div>
                        <div className="flex flex-col items-center px-4 border-l border-slate-200">
                            <span className="text-slate-400 font-normal">Total Stone Wt</span>
                            <span className="text-lg">{Number(nonVerifiedStats.stoneWt).toFixed(3)}</span>
                        </div>
                        <div className="flex flex-col items-center px-4 border-l border-slate-200">
                            <span className="text-slate-400 font-normal">Total Net Weight</span>
                            <span className="text-lg">{Number(nonVerifiedStats.netWt).toFixed(3)}</span>
                        </div>
                    </div>
                </div>

                {/* Right: Verified */}
                <div className="flex-1 flex flex-col bg-white">
                    <div className="px-4 py-2 bg-slate-100 border-b border-slate-200 flex justify-between items-center">
                        <div className="flex items-center gap-2">
                            <h2 className="font-bold text-[var(--primary)] text-lg">Verified</h2>
                            <span className="text-xs font-mono bg-[var(--primary-light)] text-[var(--primary-dark)] px-1.5 rounded">{session?.items?.length || 0}</span>
                        </div>
                        <FiRefreshCw className="text-slate-400" />
                    </div>

                    <div className="flex-1 overflow-auto">
                        <table className="w-full text-sm text-left">
                            <thead className="bg-[var(--primary-dark)] text-white sticky top-0 z-1 text-xs uppercase">
                                <tr>
                                    <th className="px-2 py-2">Barcode</th>
                                    <th className="px-2 py-2">Product</th>
                                    <th className="px-2 py-2 text-right">Qty</th>
                                    <th className="px-2 py-2 text-right">G.Wt</th>
                                    <th className="px-2 py-2 text-right">St.Wt</th>
                                    <th className="px-2 py-2 text-right">N.Wt</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {session?.items?.map(item => (
                                    <tr key={item.id} className="hover:bg-[var(--primary-light)] group">
                                        <td className="px-2 py-1.5 font-mono text-xs font-bold text-[var(--primary-dark)] flex items-center gap-2">
                                            {item.barcode}
                                            {item.isEdited && <FiEdit2 className="text-[10px] text-yellow-600" />}
                                        </td>
                                        <td className="px-2 py-1.5 text-xs text-slate-600">{item.product?.name}</td>
                                        <td className="px-2 py-1.5 text-right font-medium">1</td>
                                        <td className="px-2 py-1.5 text-right">{Number(item.scannedGrossWt).toFixed(3)}</td>
                                        <td className="px-2 py-1.5 text-right text-slate-400">{Number(item.scannedStoneWt).toFixed(3)}</td>
                                        <td className="px-2 py-1.5 text-right font-bold text-slate-700">{Number(item.scannedNetWt).toFixed(3)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {/* Footer Right */}
                    <div className="bg-slate-50 p-2 border-t border-slate-300 flex justify-between items-center text-xs font-bold text-slate-700 shadow-inner">
                        <div className="flex flex-col items-center px-4">
                            <span className="text-slate-400 font-normal">Total Quantity</span>
                            <span className="text-lg">{verifiedStats.qty}</span>
                        </div>
                        <div className="flex flex-col items-center px-4 border-l border-slate-200">
                            <span className="text-slate-400 font-normal">Total Gross Weight</span>
                            <span className="text-lg text-[var(--primary)]">{Number(verifiedStats.grossWt).toFixed(3)}</span>
                        </div>
                        <div className="flex flex-col items-center px-4 border-l border-slate-200">
                            <span className="text-slate-400 font-normal">Total Stone Wt</span>
                            <span className="text-lg">{Number(verifiedStats.stoneWt).toFixed(3)}</span>
                        </div>
                        <div className="flex flex-col items-center px-4 border-l border-slate-200">
                            <span className="text-slate-400 font-normal">Total Net Weight</span>
                            <span className="text-lg">{Number(verifiedStats.netWt).toFixed(3)}</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Edit Modal */}
            {editItem && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center backdrop-blur-sm">
                    <div className="bg-white rounded-xl shadow-2xl p-6 w-96 animate-in fade-in zoom-in duration-200">
                        <h3 className="text-lg font-bold mb-4 flex justify-between items-center">
                            Edit Item Details
                            <span className="text-xs bg-slate-100 px-2 py-1 rounded font-mono">{editItem.barcode}</span>
                        </h3>

                        <form onSubmit={handleUpdateItem} className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Gross Weight</label>
                                <input
                                    type="number" step="0.001"
                                    className="input w-full text-lg font-bold"
                                    value={editItem.scannedGrossWt}
                                    onChange={e => setEditItem({ ...editItem, scannedGrossWt: e.target.value })}
                                    autoFocus
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Stone Weight</label>
                                <input
                                    type="number" step="0.001"
                                    className="input w-full text-lg font-bold"
                                    value={editItem.scannedStoneWt}
                                    onChange={e => setEditItem({ ...editItem, scannedStoneWt: e.target.value })}
                                />
                            </div>

                            <div className="pt-2 flex gap-3">
                                <button type="button" onClick={() => setEditItem(null)} className="flex-1 py-3 rounded-lg border border-slate-200 font-bold text-slate-600 hover:bg-slate-50">Cancel</button>
                                <button type="submit" className="flex-1 py-3 rounded-lg bg-[var(--primary)] text-white font-bold hover:bg-[var(--primary-dark)] shadow-lg shadow-[var(--primary-light)]">Update</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
