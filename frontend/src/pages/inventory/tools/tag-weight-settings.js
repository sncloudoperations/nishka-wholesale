import { useState, useEffect, useRef, useMemo } from 'react';
import api from '@/lib/api';
import { useTheme } from '@/context/ThemeContext';
import { toast } from 'react-toastify';
import { 
    FiSave, FiRefreshCw, FiCheckCircle, FiAlertTriangle, FiPackage, 
    FiSearch, FiArrowRight, FiArrowLeft, FiFilter, FiX 
} from 'react-icons/fi';
import Head from 'next/head';
import BarcodeReader from 'react-barcode-reader';
import useWeighingScale from '@/hooks/useWeighingScale';

export default function TagWeightSettings() {
    const { theme } = useTheme();
    const [pendingBarcodes, setPendingBarcodes] = useState([]);
    const [verifiedBarcodes, setVerifiedBarcodes] = useState([]);
    const [selectedBarcode, setSelectedBarcode] = useState(null);
    const [totalWeight, setTotalWeight] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [scanning, setScanning] = useState(false);
    
    // Filters
    const [categories, setCategories] = useState([]);
    const [products, setProducts] = useState([]);
    const [branches, setBranches] = useState([]);
    const [selectedCategory, setSelectedCategory] = useState('');
    const [selectedProduct, setSelectedProduct] = useState('');
    const [selectedBranch, setSelectedBranch] = useState('');
    const [fromDate, setFromDate] = useState('');
    const [toDate, setToDate] = useState('');
    const [includeOptional, setIncludeOptional] = useState(false);

    const weightInputRef = useRef(null);
    const searchInputRef = useRef(null);

    // Derived Tag Weight
    const calculatedTagWeight = useMemo(() => {
        if (!selectedBarcode || !totalWeight) return 0;
        const total = parseFloat(totalWeight);
        const gross = parseFloat(selectedBarcode.grossWeight);
        if (isNaN(total) || total < gross) return 0;
        return (total - gross).toFixed(3);
    }, [selectedBarcode, totalWeight]);

    // Weighing scale integration
    const { currentWeight, isConnected, connect, isStable } = useWeighingScale();

    useEffect(() => {
        fetchInitialData();
        fetchBarcodes();
    }, [selectedCategory, selectedProduct, selectedBranch, includeOptional, fromDate, toDate]);

    // Auto-fill weight from scale when stable
    useEffect(() => {
        if (isConnected && isStable && selectedBarcode) {
            setTotalWeight(currentWeight.toFixed(3));
        }
    }, [currentWeight, isStable, isConnected, selectedBarcode]);

    const fetchInitialData = async () => {
        try {
            const [catRes, branchRes] = await Promise.all([
                api.get('/categories'),
                api.get('/branches')
            ]);
            setCategories(catRes.data);
            setBranches(branchRes.data);
        } catch (err) {
            console.error("Failed to fetch master data", err);
        }
    };

    // Fetch products based on category
    useEffect(() => {
        if (selectedCategory) {
            api.get(`/products?categoryId=${selectedCategory}`).then(res => setProducts(res.data));
        } else {
            setProducts([]);
        }
    }, [selectedCategory]);

    const fetchBarcodes = async () => {
        setLoading(true);
        try {
            const params = {
                categoryId: selectedCategory,
                productId: selectedProduct,
                branchId: selectedBranch,
                includeOptional: includeOptional,
                fromDate,
                toDate
            };

            const [pendingRes, verifiedRes] = await Promise.all([
                api.get('/barcodes/tag-weight/pending', { params }),
                api.get('/barcodes/tag-weight/verified', { params })
            ]);
            
            setPendingBarcodes(pendingRes.data);
            setVerifiedBarcodes(verifiedRes.data);
        } catch (err) {
            console.error(err);
            toast.error('Failed to load barcodes');
        } finally {
            setLoading(false);
        }
    };

    const handleScan = (data) => {
        setScanning(false);
        const barcode = pendingBarcodes.find(b => b.barcodeNo === data) || 
                        verifiedBarcodes.find(b => b.barcodeNo === data);
        
        if (barcode) {
            handleSelectBarcode(barcode);
        } else {
            toast.warning('Barcode not found in current list');
        }
    };

    const handleSelectBarcode = (barcode) => {
        setSelectedBarcode(barcode);
        setTotalWeight(barcode.totalWeight > 0 ? barcode.totalWeight.toString() : (barcode.tagWeight > 0 ? (Number(barcode.grossWeight) + Number(barcode.tagWeight)).toString() : ''));
        setError('');
        setTimeout(() => weightInputRef.current?.focus(), 100);
    };

    const handleSave = async (e) => {
        e.preventDefault();
        if (!selectedBarcode) return;

        const total = parseFloat(totalWeight);
        const gross = parseFloat(selectedBarcode.grossWeight);

        if (isNaN(total) || total < gross) {
            setError(`Total weight must be >= gross weight (${gross}g)`);
            return;
        }

        const tagWt = parseFloat(calculatedTagWeight);
        const min = parseFloat(selectedBarcode.product.minTagWeight || 0);
        const max = parseFloat(selectedBarcode.product.maxTagWeight || 0);

        // Warning logic
        if (min > 0 && max > 0) {
            if (tagWt < min || tagWt > max) {
                if (!window.confirm(`Warning: Calculated Tag Weight (${tagWt}g) is outside the expected range (${min}g - ${max}g). Proceed?`)) {
                    return;
                }
            }
        }

        try {
            setLoading(true);
            await api.put(`/barcodes/${selectedBarcode.id}/tag-weight`, { totalWeight: total });
            toast.success(`Tag Weight Saved for ${selectedBarcode.barcodeNo}`);
            setSelectedBarcode(null);
            setTotalWeight('');
            fetchBarcodes();
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to save weight');
        } finally {
            setLoading(false);
        }
    };

    const handleReverse = async (barcode) => {
        if (!window.confirm(`Reverse tag weight for ${barcode.barcodeNo}?`)) return;
        
        try {
            setLoading(true);
            await api.put(`/barcodes/${barcode.id}/reverse`);
            toast.success(`Tag weight reversed for ${barcode.barcodeNo}`);
            fetchBarcodes();
        } catch (err) {
            toast.error('Failed to reverse tag weight');
        } finally {
            setLoading(false);
        }
    };

    const primaryColor = theme.primaryColor || '#0f172a';
    const surfaceColor = '#ffffff';
    const borderColor = '#e2e8f0';

    return (
        <div className="flex flex-col h-screen bg-slate-50 overflow-hidden font-sans">
            <Head>
                <title>Tag Weight Settings | {theme.companyProfile?.companyName}</title>
            </Head>

            <BarcodeReader onError={(err) => console.error(err)} onScan={handleScan} />

            {/* Header */}
            <header className="px-6 py-4 flex justify-between items-center bg-white border-b shadow-sm z-30">
                <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                        <FiPackage className="text-primary text-xl" style={{ color: primaryColor }} />
                    </div>
                    <div>
                        <h1 className="text-xl font-black text-slate-800 tracking-tight">Tag Weight Settings</h1>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">Inventory Tools • Operational Workflow</p>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    <div className="flex items-center gap-3 px-4 py-2 bg-slate-50 rounded-2xl border border-slate-200">
                        <span className={`text-[10px] font-black uppercase tracking-widest ${includeOptional ? 'text-slate-800' : 'text-slate-400'}`}>
                            Show Non-Mandatory
                        </span>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input
                                type="checkbox"
                                className="sr-only peer"
                                checked={includeOptional}
                                onChange={e => setIncludeOptional(e.target.checked)}
                            />
                            <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary"></div>
                        </label>
                    </div>

                    <button 
                        onClick={fetchBarcodes} 
                        className="p-2.5 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 text-slate-500 transition-all shadow-sm"
                    >
                        <FiRefreshCw className={loading ? 'animate-spin' : ''} />
                    </button>
                    
                    <button 
                        onClick={() => !isConnected && connect()}
                        className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border transition-all flex items-center gap-2 ${isConnected ? 'bg-emerald-50 border-emerald-200 text-emerald-600' : 'bg-white border-slate-200 text-slate-500'}`}
                    >
                        <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'}`}></div>
                        {isConnected ? 'Scale Connected' : 'Connect Scale'}
                    </button>
                </div>
            </header>

            {/* Filters Bar */}
            <div className="px-6 py-4 bg-white border-b flex flex-wrap lg:flex-nowrap gap-4 items-end">
                <div className="flex flex-col gap-1.5 min-w-[180px]">
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Category</span>
                    <select 
                        value={selectedCategory}
                        onChange={e => { setSelectedCategory(e.target.value); setSelectedProduct(''); }}
                        className="h-11 rounded-xl bg-slate-50 border border-slate-200 px-3 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20"
                    >
                        <option value="">All Categories</option>
                        {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                </div>

                <div className="flex flex-col gap-1.5 min-w-[200px]">
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Product</span>
                    <select 
                        value={selectedProduct}
                        onChange={e => setSelectedProduct(e.target.value)}
                        className="h-11 rounded-xl bg-slate-50 border border-slate-200 px-3 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20"
                    >
                        <option value="">All Products</option>
                        {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                </div>

                <div className="flex flex-col gap-1.5 min-w-[150px]">
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Branch</span>
                    <select 
                        value={selectedBranch}
                        onChange={e => setSelectedBranch(e.target.value)}
                        className="h-11 rounded-xl bg-slate-50 border border-slate-200 px-3 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20"
                    >
                        <option value="">All Branches</option>
                        {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                    </select>
                </div>

                <div className="flex flex-col gap-1.5 min-w-[130px]">
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">From Date</span>
                    <input 
                        type="date"
                        value={fromDate}
                        onChange={e => setFromDate(e.target.value)}
                        className="h-11 rounded-xl bg-slate-50 border border-slate-200 px-3 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                </div>

                <div className="flex flex-col gap-1.5 min-w-[130px]">
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">To Date</span>
                    <input 
                        type="date"
                        value={toDate}
                        onChange={e => setToDate(e.target.value)}
                        className="h-11 rounded-xl bg-slate-50 border border-slate-200 px-3 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                </div>

                <div className="flex-1 min-w-[300px]">
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1.5 block">Search Barcode</span>
                    <div className="relative">
                        <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input 
                            placeholder="TYPE OR SCAN BARCODE..."
                            className="w-full h-11 pl-11 pr-4 rounded-xl bg-slate-50 border-2 border-transparent focus:border-primary focus:bg-white text-sm font-black text-slate-800 uppercase tracking-wider transition-all outline-none"
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                    handleScan(e.target.value);
                                    e.target.value = '';
                                }
                            }}
                        />
                    </div>
                </div>

                <button 
                    onClick={() => { 
                        setSelectedCategory(''); 
                        setSelectedProduct(''); 
                        setSelectedBranch(''); 
                        setIncludeOptional(false); 
                        setFromDate(''); 
                        setToDate(''); 
                    }}
                    className="h-11 px-4 text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-red-500 transition-colors"
                >
                    Reset
                </button>
            </div>

            {/* Main Content: Split Screen */}
            <div className="flex-1 flex gap-6 p-6 overflow-hidden">
                
                {/* Pending Column */}
                <div className="flex-1 flex flex-col bg-white rounded-[2rem] border border-slate-200 shadow-sm overflow-hidden">
                    <div className="px-6 py-4 bg-slate-50/50 border-b flex justify-between items-center">
                        <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-xl bg-amber-50 flex items-center justify-center border border-amber-100">
                                <FiAlertTriangle className="text-amber-500" />
                            </div>
                            <h2 className="font-black text-slate-800 tracking-tight">Pending Tag Weights</h2>
                        </div>
                        <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-700 text-[10px] font-black">
                            {pendingBarcodes.length} ITEMS
                        </span>
                    </div>

                    <div className="flex-1 overflow-auto thin-scrollbar">
                        <table className="w-full text-left border-separate border-spacing-0">
                            <thead className="bg-white sticky top-0 z-10">
                                <tr className="text-[10px] font-black text-slate-400 uppercase tracking-widest border-b">
                                    <th className="px-6 py-4 border-b">Barcode</th>
                                    <th className="px-6 py-4 border-b">Product</th>
                                    <th className="px-6 py-4 border-b text-right">G.Wt</th>
                                    <th className="px-6 py-4 border-b text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {pendingBarcodes.length === 0 ? (
                                    <tr>
                                        <td colSpan="4" className="px-6 py-20 text-center opacity-40">
                                            <FiCheckCircle className="text-4xl text-slate-200 mx-auto mb-3" />
                                            <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">All Items Verified</p>
                                        </td>
                                    </tr>
                                ) : (
                                    pendingBarcodes.map(item => (
                                        <tr key={item.id} className={`hover:bg-slate-50 transition-colors group ${selectedBarcode?.id === item.id ? 'bg-primary/5' : ''}`}>
                                            <td className="px-6 py-4">
                                                <div className="text-xs font-black text-slate-700 font-mono tracking-wider">{item.barcodeNo}</div>
                                                {item.product?.isTagWeightMandatory && (
                                                    <span className="text-[8px] font-black text-rose-500 uppercase tracking-tighter">Required</span>
                                                )}
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="text-xs font-bold text-slate-800 line-clamp-1">{item.product?.name}</div>
                                                <div className="text-[10px] text-slate-400 uppercase tracking-widest">{item.product?.category?.name}</div>
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <span className="text-xs font-black text-slate-700">{Number(item.grossWeight).toFixed(3)}g</span>
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <button 
                                                    onClick={() => handleSelectBarcode(item)}
                                                    className="p-2 rounded-lg bg-slate-50 text-slate-400 hover:bg-primary/10 hover:text-primary transition-all border border-transparent hover:border-primary/20"
                                                >
                                                    <FiArrowRight />
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Center Input Panel (Appears when item selected) */}
                {selectedBarcode && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-md animate-in fade-in duration-300">
                        <div className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-lg overflow-hidden border border-slate-100 transform transition-all animate-in zoom-in-95 duration-200">
                            <div className="p-8 border-b flex justify-between items-center relative overflow-hidden">
                                <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full -mr-16 -mt-16"></div>
                                <div className="z-10">
                                    <h3 className="text-2xl font-black text-slate-800 tracking-tight">Assign Weight</h3>
                                    <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mt-1">Barcode: {selectedBarcode.barcodeNo}</p>
                                </div>
                                <button onClick={() => setSelectedBarcode(null)} className="p-3 bg-slate-50 text-slate-400 hover:text-slate-600 rounded-2xl transition-all z-10"><FiX size={20} /></button>
                            </div>

                            <form onSubmit={handleSave} className="p-10 space-y-8">
                                {/* Item Summary */}
                                <div className="bg-slate-50 rounded-3xl p-6 flex items-center gap-6 border border-slate-100">
                                    <div className="w-16 h-16 rounded-2xl bg-white shadow-sm flex items-center justify-center text-primary font-black text-2xl" style={{ color: primaryColor }}>
                                        {selectedBarcode.product?.name?.charAt(0)}
                                    </div>
                                    <div className="flex-1">
                                        <h4 className="font-black text-slate-800 text-lg leading-tight">{selectedBarcode.product?.name}</h4>
                                        <div className="flex gap-4 mt-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                            <span>Gross: <b className="text-slate-600">{Number(selectedBarcode.grossWeight).toFixed(3)}g</b></span>
                                            <span>Net: <b className="text-slate-600">{Number(selectedBarcode.netWeight).toFixed(3)}g</b></span>
                                        </div>
                                    </div>
                                </div>

                                {/* Range Info */}
                                {selectedBarcode.product?.minTagWeight > 0 && (
                                    <div className="flex items-center gap-3 px-6 py-4 bg-emerald-50/50 rounded-2xl border border-emerald-100/50">
                                        <FiCheckCircle className="text-emerald-500" />
                                        <span className="text-xs font-black text-emerald-700 uppercase tracking-widest">
                                            Valid Range: {selectedBarcode.product.minTagWeight}g — {selectedBarcode.product.maxTagWeight}g
                                        </span>
                                    </div>
                                )}

                                {/* Input */}
                                <div className="space-y-6">
                                    <div className="space-y-2">
                                        <div className="flex justify-between items-end px-1">
                                            <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest">Enter Total Weight (Incl. Tag)</label>
                                            {isConnected && isStable && (
                                                <span className="text-[10px] font-bold text-emerald-500 animate-pulse flex items-center gap-1">
                                                    <FiCheckCircle /> Reading Stable
                                                    </span>
                                            )}
                                        </div>
                                        <div className="relative group">
                                            <input 
                                                ref={weightInputRef}
                                                type="number"
                                                step="0.001"
                                                className={`w-full h-20 px-8 rounded-3xl bg-slate-50 border-4 ${error ? 'border-rose-200' : 'border-slate-100'} focus:border-primary focus:bg-white text-4xl font-black text-slate-800 transition-all outline-none placeholder:text-slate-200`}
                                                placeholder="0.000"
                                                value={totalWeight}
                                                onChange={e => setTotalWeight(e.target.value)}
                                                style={{ caretColor: primaryColor }}
                                                autoFocus
                                            />
                                            <span className="absolute right-8 top-1/2 -translate-y-1/2 text-2xl font-black text-slate-300 tracking-tight">grams</span>
                                        </div>
                                    </div>

                                    {/* Calculated View */}
                                    <div className="bg-primary/5 rounded-3xl p-6 border border-primary/10 flex justify-between items-center">
                                        <div>
                                            <p className="text-[10px] font-black text-primary uppercase tracking-[0.2em]">Tag Weight (Auto Calculated)</p>
                                            <p className="text-3xl font-black text-slate-800 tracking-tight mt-1">{calculatedTagWeight} <span className="text-sm text-slate-400">g</span></p>
                                        </div>
                                        <div className="w-12 h-12 rounded-2xl bg-white shadow-sm flex items-center justify-center text-primary">
                                            <FiRefreshCw className={loading ? 'animate-spin' : ''} />
                                        </div>
                                    </div>
                                    
                                    {error && (
                                        <div className="flex items-center gap-2 px-2 text-rose-500 animate-bounce">
                                            <FiAlertTriangle size={14} />
                                            <span className="text-[10px] font-black uppercase tracking-widest">{error}</span>
                                        </div>
                                    )}
                                </div>

                                <div className="flex gap-4 pt-2">
                                    <button 
                                        type="button" 
                                        onClick={() => setSelectedBarcode(null)}
                                        className="flex-1 h-16 rounded-2xl font-black text-xs uppercase tracking-widest text-slate-400 hover:bg-slate-50 transition-all"
                                    >
                                        Cancel
                                    </button>
                                    <button 
                                        type="submit"
                                        disabled={loading || !totalWeight}
                                        className="flex-[2] h-16 rounded-2xl bg-primary text-white font-black text-xs uppercase tracking-widest shadow-xl shadow-primary/30 transition-all active:scale-95 disabled:grayscale"
                                        style={{ backgroundColor: primaryColor }}
                                    >
                                        {loading ? <FiRefreshCw className="animate-spin mx-auto text-lg" /> : 'Confirm & Save'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}

                {/* Verified Column */}
                <div className="flex-1 flex flex-col bg-white rounded-[2rem] border border-slate-200 shadow-sm overflow-hidden">
                    <div className="px-6 py-4 bg-slate-50/50 border-b flex justify-between items-center">
                        <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-xl bg-emerald-50 flex items-center justify-center border border-emerald-100">
                                <FiCheckCircle className="text-emerald-500" />
                            </div>
                            <h2 className="font-black text-slate-800 tracking-tight">Tag Weight Verified</h2>
                        </div>
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-700 text-[10px] font-black font-mono">
                            {verifiedBarcodes.length} ITEMS
                        </span>
                    </div>

                    <div className="flex-1 overflow-auto thin-scrollbar">
                        <table className="w-full text-left border-separate border-spacing-0">
                            <thead className="bg-white sticky top-0 z-10">
                                <tr className="text-[10px] font-black text-slate-400 uppercase tracking-widest border-b">
                                    <th className="px-6 py-4 border-b">Barcode</th>
                                    <th className="px-6 py-4 border-b text-right">Tag Weight</th>
                                    <th className="px-6 py-4 border-b text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {verifiedBarcodes.length === 0 ? (
                                    <tr>
                                        <td colSpan="3" className="px-6 py-20 text-center opacity-40">
                                            <FiRefreshCw className="text-4xl text-slate-200 mx-auto mb-3" />
                                            <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">Ready to Verify</p>
                                        </td>
                                    </tr>
                                ) : (
                                    verifiedBarcodes.map(item => (
                                        <tr key={item.id} className="hover:bg-slate-50 transition-colors group">
                                            <td className="px-6 py-4">
                                                <div className="text-xs font-black text-emerald-600 font-mono tracking-wider">{item.barcodeNo}</div>
                                                <div className="text-[10px] font-bold text-slate-400 line-clamp-1">{item.product?.name}</div>
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <div className="text-sm font-black text-slate-800">{Number(item.tagWeight).toFixed(3)}g</div>
                                                <div className="text-[8px] font-black text-slate-300 uppercase">Gross: {Number(item.grossWeight).toFixed(3)}g</div>
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <div className="flex justify-end gap-2">
                                                    <button 
                                                        onClick={() => handleSelectBarcode(item)}
                                                        className="p-2 rounded-lg text-slate-400 hover:text-primary transition-all"
                                                    >
                                                        <FiSearch />
                                                    </button>
                                                    <button 
                                                        onClick={() => handleReverse(item)}
                                                        className="p-2 rounded-lg text-slate-400 hover:text-rose-500 transition-all"
                                                        title="Reverse to Pending"
                                                    >
                                                        <FiArrowLeft />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

            </div>

            {/* Custom Styles */}
            <style jsx>{`
                .thin-scrollbar::-webkit-scrollbar { width: 4px; height: 4px; }
                .thin-scrollbar::-webkit-scrollbar-track { background: transparent; }
                .thin-scrollbar::-webkit-scrollbar-thumb { background: #e2e8f0; border-radius: 10px; }
                .thin-scrollbar::-webkit-scrollbar-thumb:hover { background: #cbd5e1; }
            `}</style>
        </div>
    );
}
