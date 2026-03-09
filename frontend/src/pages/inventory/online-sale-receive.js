// Force recompile after icon fix
import { useState, useEffect, useRef, Fragment } from 'react';
import api, { getServerUrl } from '@/lib/api';
import {
    FiDownload, FiCheckCircle, FiPackage, FiInfo, FiClock, FiPrinter,
    FiPlus, FiSearch, FiTrash2, FiChevronDown, FiChevronUp,
    FiSave, FiArrowLeft, FiAlertCircle, FiFilter, FiSettings
} from 'react-icons/fi';
import { FaBarcode } from 'react-icons/fa';
import { useReactToPrint } from 'react-to-print';
import { toast } from 'react-toastify';
import { useTheme } from '@/context/ThemeContext';
import Head from 'next/head';

const BEEP_SOUND = 'https://assets.mixkit.co/active_storage/sfx/2568/2568-preview.mp3';

export default function OnlineSaleReceive() {
    const { theme } = useTheme();
    const [activeTab, setActiveTab] = useState('list'); // 'list' | 'new' | 'history'
    const [loading, setLoading] = useState(false);
    const [receipts, setReceipts] = useState([]);
    const [branches, setBranches] = useState([]);
    const [suppliers, setSuppliers] = useState([]);
    const [user, setUser] = useState(null);
    const [goldRates, setGoldRates] = useState({});
    const [scanMode, setScanMode] = useState(false);

    // New Receipt State
    const [header, setHeader] = useState({
        receiptNo: '',
        receiptDate: new Date().toISOString().split('T')[0],
        receiptType: 'PURCHASE', // PURCHASE | TRANSFER | MANUFACTURING
        supplierId: '',
        fromBranchId: '',
        branchId: '',
        invoiceNo: '',
        invoiceDate: '',
        remarks: ''
    });

    const [items, setItems] = useState([]);
    const [searchSKU, setSearchSKU] = useState('');
    const [expandedItems, setExpandedItems] = useState({});

    const stockPrintRef = useRef();
    const handlePrint = useReactToPrint({ contentRef: stockPrintRef });
    const [selectedForPrint, setSelectedForPrint] = useState(null);

    const audioRef = useRef(null);

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            const u = JSON.parse(storedUser);
            setUser(u);
            setHeader(prev => ({ ...prev, branchId: u.branchId }));
        }
        fetchData();
        audioRef.current = new Audio(BEEP_SOUND);
    }, []);

    useEffect(() => {
        if (activeTab === 'list' || activeTab === 'history') {
            fetchReceipts();
        }
    }, [activeTab]);

    const fetchData = async () => {
        try {
            const [bData, sData, mData] = await Promise.all([
                api.get('/branches'),
                api.get('/suppliers'),
                api.get('/metal-prices')
            ]);
            setBranches(bData.data);
            setSuppliers(sData.data);

            const rates = {};
            mData.data.forEach(r => {
                rates[r.purity] = parseFloat(r.rate);
            });
            setGoldRates(rates);
        } catch (err) {
            console.error('Failed to fetch initial data', err);
        }
    };

    const fetchReceipts = async () => {
        try {
            setLoading(true);
            const params = {
                status: activeTab === 'list' ? 'DRAFT,VERIFIED' : 'APPROVED'
            };
            const { data } = await api.get('/online-sale-receive/history', { params });
            setReceipts(data);
        } catch (err) {
            toast.error('Failed to load receipts');
        } finally {
            setLoading(false);
        }
    };

    const playBeep = () => {
        if (audioRef.current) {
            audioRef.current.play().catch(e => console.log('Audio play failed', e));
        }
    };

    const handleSkuSearch = async (code) => {
        if (!code) return;
        try {
            if (items.some(i => i.skuCode === code)) {
                toast.warning('SKU already added');
                playBeep();
                return;
            }

            const { data } = await api.get(`/barcodes/details/${code}`);
            if (data) {
                addItem(data);
                if (scanMode) playBeep();
            }
        } catch (err) {
            if (header.receiptType === 'PURCHASE') {
                addItem({ barcodeNo: code, isManual: true });
                if (scanMode) playBeep();
            } else {
                toast.error('SKU not found');
            }
        }
        setSearchSKU('');
    };

    const addItem = (skuData) => {
        const goldRate = goldRates[skuData.purity || '22K'] || 0;
        const newItem = {
            id: Date.now(),
            skuCode: skuData.barcodeNo || skuData.skuCode || '',
            productId: skuData.productId || null,
            modelId: skuData.designId || skuData.modelId || null,
            modelName: skuData.modelName || skuData.design?.name || '',
            categoryName: skuData.categoryName || skuData.product?.category?.name || '',
            purity: skuData.purity || '22K',
            grossWeight: skuData.grossWeight || 0,
            stoneWeight: skuData.stoneWeight || 0,
            netWeight: skuData.netWeight || 0,
            goldRate: goldRate,
            makingCharge: skuData.makingCharge || 0,
            goldCost: 0,
            stoneCost: skuData.stoneCharge || 0,
            makingCost: 0,
            otherCharges: 0,
            totalCost: skuData.purchaseCost || 0,
            salePrice: skuData.salePrice || 0,
            stones: skuData.stones || []
        };

        setItems(prev => [newItem, ...prev]);
        calculateCosts(newItem);
    };

    const calculateCosts = (item) => {
        const netWt = parseFloat(item.grossWeight) - parseFloat(item.stoneWeight);
        const goldCost = netWt * parseFloat(item.goldRate);
        const makingCost = netWt * parseFloat(item.makingCharge);
        const stoneCost = item.stones.reduce((acc, s) => acc + (parseFloat(s.amount) || 0), 0);
        const total = goldCost + makingCost + stoneCost + parseFloat(item.otherCharges);

        setItems(prev => prev.map(i => i.id === item.id ? {
            ...i,
            netWeight: netWt.toFixed(3),
            goldCost: goldCost.toFixed(2),
            makingCost: makingCost.toFixed(2),
            stoneCost: stoneCost.toFixed(2),
            totalCost: total.toFixed(2),
            salePrice: (total * 1.25).toFixed(2)
        } : i));
    };

    const handleItemChange = (id, field, value) => {
        setItems(prev => prev.map(item => {
            if (item.id === id) {
                const updated = { ...item, [field]: value };
                return updated;
            }
            return item;
        }));

        if (['grossWeight', 'stoneWeight', 'goldRate', 'makingCharge', 'otherCharges'].includes(field)) {
            const item = items.find(i => i.id === id);
            calculateCosts({ ...item, [field]: value });
        }
    };

    const handleStoneChange = (itemId, stoneIdx, field, value) => {
        setItems(prev => prev.map(item => {
            if (item.id === itemId) {
                const newStones = [...item.stones];
                newStones[stoneIdx] = { ...newStones[stoneIdx], [field]: value };
                if (field === 'weight' || field === 'rate') {
                    newStones[stoneIdx].amount = (parseFloat(newStones[stoneIdx].weight || 0) * parseFloat(newStones[stoneIdx].rate || 0)).toFixed(2);
                }
                const updated = { ...item, stones: newStones };
                calculateCosts(updated);
                return updated;
            }
            return item;
        }));
    };

    const addStone = (itemId) => {
        setItems(prev => prev.map(item => {
            if (item.id === itemId) {
                return {
                    ...item,
                    stones: [...item.stones, { stoneType: 'Diamond', pieces: 0, weight: 0, rate: 0, amount: 0 }]
                };
            }
            return item;
        }));
    };

    const removeStone = (itemId, idx) => {
        setItems(prev => prev.map(item => {
            if (item.id === itemId) {
                const newStones = item.stones.filter((_, i) => i !== idx);
                const updated = { ...item, stones: newStones };
                calculateCosts(updated);
                return updated;
            }
            return item;
        }));
    };

    const handleSave = async (status = 'DRAFT') => {
        if (items.length === 0) return toast.error('No items added');
        if (header.receiptType === 'PURCHASE' && !header.supplierId) return toast.error('Supplier required');
        if (header.receiptType === 'TRANSFER' && !header.fromBranchId) return toast.error('Source branch required');

        try {
            setLoading(true);
            const payload = { ...header, status, items };
            const { data } = await api.post('/online-sale-receive/create', payload);
            toast.success(`Online Receipt saved as ${status}`);
            setActiveTab('list');
            setItems([]);
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to save receipt');
        } finally {
            setLoading(false);
        }
    };

    const handleApprove = async (id) => {
        if (!confirm('Approve and update inventory? This action cannot be undone.')) return;
        try {
            await api.post(`/online-sale-receive/${id}/approve`);
            toast.success('Inventory updated successfully!');
            fetchReceipts();
        } catch (err) {
            toast.error(err.response?.data?.error || 'Approval failed');
        }
    };

    const toggleExpand = (id) => {
        setExpandedItems(prev => ({ ...prev, [id]: !prev[id] }));
    };

    const ListView = () => (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
            <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-500 font-bold uppercase text-[10px] tracking-widest border-b border-slate-100 italic">
                    <tr>
                        <th className="p-4 pl-6">Receipt Info</th>
                        <th className="p-4">Source</th>
                        <th className="p-4">Details</th>
                        <th className="p-4">Total Weight</th>
                        <th className="p-4">Status</th>
                        <th className="p-4 text-right pr-6">Action</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                    {receipts.map(r => (
                        <tr key={r.id} className="hover:bg-slate-50/50 transition-colors">
                            <td className="p-4 pl-6">
                                <div className="font-bold text-slate-800">{r.receiptNo}</div>
                                <div className="text-[10px] text-slate-400 font-medium uppercase tracking-tight">
                                    {new Date(r.receiptDate).toLocaleDateString()}
                                </div>
                            </td>
                            <td className="p-4 text-xs">
                                <span className="font-bold text-slate-700 block uppercase">{r.receiptType}</span>
                                <span className="text-slate-500">{r.supplier?.name || r.fromBranch?.name || 'In-House'}</span>
                            </td>
                            <td className="p-4 text-xs font-medium text-slate-600">
                                {r._count.items} Items | ₹{parseFloat(r.totalValue).toLocaleString()}
                            </td>
                            <td className="p-4 text-xs font-bold text-indigo-600">
                                {parseFloat(r.totalGrossWt).toFixed(3)}g Gr | {parseFloat(r.totalNetWt).toFixed(3)}g Net
                            </td>
                            <td className="p-4">
                                <span className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-tighter ${r.status === 'APPROVED' ? 'bg-green-100 text-green-700' :
                                    r.status === 'VERIFIED' ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-500'
                                    }`}>
                                    {r.status}
                                </span>
                            </td>
                            <td className="p-4 text-right pr-6">
                                <div className="flex justify-end gap-2">
                                    {r.status !== 'APPROVED' && (
                                        <button
                                            onClick={() => handleApprove(r.id)}
                                            className="text-primary hover:bg-primary/5 border border-primary/20 px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1"
                                            style={{ color: theme.primaryColor, borderColor: `${theme.primaryColor}30` }}
                                        >
                                            <FiCheckCircle size={14} /> Approve
                                        </button>
                                    )}
                                    <button className="text-slate-400 hover:text-primary transition-colors">
                                        <FiPrinter size={16} />
                                    </button>
                                </div>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );

    const NewReceiptView = () => (
        <div className="space-y-6">
            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6 sticky top-0 z-10">
                <div className="grid grid-cols-1 md:grid-cols-4 lg:grid-cols-5 gap-6">
                    <div className="space-y-1">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Receipt Type</label>
                        <select
                            className="input w-full bg-slate-50/50"
                            value={header.receiptType}
                            onChange={e => setHeader({ ...header, receiptType: e.target.value })}
                        >
                            <option value="PURCHASE">Purchase</option>
                            <option value="TRANSFER">Branch Transfer</option>
                            <option value="MANUFACTURING">Manufacturing</option>
                        </select>
                    </div>
                    <div className="space-y-1">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Source</label>
                        {header.receiptType === 'PURCHASE' ? (
                            <select className="input w-full" value={header.supplierId} onChange={e => setHeader({ ...header, supplierId: e.target.value })}>
                                <option value="">Select Supplier</option>
                                {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                            </select>
                        ) : header.receiptType === 'TRANSFER' ? (
                            <select className="input w-full" value={header.fromBranchId} onChange={e => setHeader({ ...header, fromBranchId: e.target.value })}>
                                <option value="">Select From Branch</option>
                                {branches.filter(b => b.id !== user?.branchId).map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                            </select>
                        ) : (
                            <input type="text" className="input w-full" placeholder="Manufacturing Job" />
                        )}
                    </div>
                    <div className="space-y-1">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Receipt Date</label>
                        <input type="date" className="input w-full" value={header.receiptDate} onChange={e => setHeader({ ...header, receiptDate: e.target.value })} />
                    </div>
                    <div className="space-y-1">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Invoice / Reference</label>
                        <input type="text" className="input w-full" placeholder="INV-2024-001" value={header.invoiceNo} onChange={e => setHeader({ ...header, invoiceNo: e.target.value })} />
                    </div>
                    <div className="flex items-end gap-2">
                        <button
                            onClick={() => handleSave('DRAFT')}
                            disabled={loading}
                            className="flex-1 bg-slate-100 text-slate-600 font-bold px-4 py-3 rounded-xl hover:bg-slate-200 transition-all flex items-center justify-center gap-2 text-xs"
                        >
                            <FiSave /> Save Draft
                        </button>
                        <button
                            onClick={() => handleSave('VERIFIED')}
                            disabled={loading}
                            className="flex-1 text-white font-bold px-4 py-3 rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 text-xs"
                            style={{ backgroundColor: theme.primaryColor, boxShadow: `0 8px 16px ${theme.primaryColor}30` }}
                        >
                            <FiCheckCircle /> Finalize
                        </button>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-12 space-y-4">
                    <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-4 flex items-center gap-4">
                        <div className={`p-2 rounded-lg transition-colors ${scanMode ? 'bg-red-50 text-red-500' : 'bg-slate-50 text-slate-400'}`}>
                            <FaBarcode size={20} />
                        </div>
                        <div className="flex-1">
                            <input
                                type="text"
                                className="w-full bg-transparent border-none focus:ring-0 text-lg font-bold placeholder:text-slate-300"
                                placeholder={scanMode ? "ALIGNED SCANNER: PLACING ITEMS..." : "Scan or enter SKU to receive..."}
                                value={searchSKU}
                                autoFocus
                                onChange={e => setSearchSKU(e.target.value)}
                                onKeyDown={e => e.key === 'Enter' && handleSkuSearch(searchSKU)}
                            />
                        </div>
                        <div className="flex items-center gap-4">
                            <label className="flex items-center gap-2 cursor-pointer group">
                                <span className="text-[10px] font-black text-slate-400 uppercase tracking-tighter group-hover:text-primary transition-colors">Scan Mode</span>
                                <div
                                    onClick={() => setScanMode(!scanMode)}
                                    className={`w-10 h-5 rounded-full relative transition-colors ${scanMode ? 'bg-red-500' : 'bg-slate-200'}`}
                                >
                                    <div className={`absolute top-1 w-3 h-3 bg-white rounded-full transition-transform ${scanMode ? 'translate-x-6' : 'translate-x-1'}`} />
                                </div>
                            </label>
                        </div>
                    </div>

                    <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-visible">
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm text-left border-collapse">
                                <thead className="bg-slate-50 text-slate-400 font-bold uppercase text-[9px] tracking-widest border-b border-slate-100">
                                    <tr className="italic">
                                        <th className="p-4 w-12 text-center">#</th>
                                        <th className="p-4">SKU / Model</th>
                                        <th className="p-4">Purity</th>
                                        <th className="p-4">Gross Wt</th>
                                        <th className="p-4">Stone Wt</th>
                                        <th className="p-4">Net Wt</th>
                                        <th className="p-4">Gold Rate</th>
                                        <th className="p-4">Cost</th>
                                        <th className="p-4 text-center">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-50">
                                    {items.map((item, idx) => (
                                        <Fragment key={item.id}>
                                            <tr className={`group transition-colors ${expandedItems[item.id] ? 'bg-slate-50/50' : 'hover:bg-slate-50/30'}`}>
                                                <td className="p-4 text-center text-slate-300 font-mono text-xs">{items.length - idx}</td>
                                                <td className="p-4">
                                                    <div className="flex flex-col">
                                                        <span className="font-bold text-slate-800 tracking-tight">{item.skuCode}</span>
                                                        <span className="text-[10px] text-slate-400 font-medium">{item.modelName || 'Custom Design'}</span>
                                                    </div>
                                                </td>
                                                <td className="p-4">
                                                    <input type="text" className="bg-transparent border-none p-0 w-12 font-black text-indigo-500 focus:ring-0 text-sm" value={item.purity} readOnly />
                                                </td>
                                                <td className="p-4">
                                                    <input type="number" className="bg-transparent border-none p-0 w-16 font-bold text-slate-700 focus:ring-0" value={item.grossWeight} onChange={e => handleItemChange(item.id, 'grossWeight', e.target.value)} />
                                                </td>
                                                <td className="p-4">
                                                    <input type="number" className="bg-transparent border-none p-0 w-16 font-bold text-slate-500 focus:ring-0" value={item.stoneWeight} onChange={e => handleItemChange(item.id, 'stoneWeight', e.target.value)} />
                                                </td>
                                                <td className="p-4">
                                                    <span className="font-black text-indigo-600 font-mono">{parseFloat(item.netWeight).toFixed(3)}</span>
                                                </td>
                                                <td className="p-4">
                                                    <input type="number" className="bg-transparent border-none p-0 w-20 font-bold text-slate-600 focus:ring-0" value={item.goldRate} onChange={e => handleItemChange(item.id, 'goldRate', e.target.value)} />
                                                </td>
                                                <td className="p-4">
                                                    <span className="font-bold text-slate-800">₹{parseFloat(item.totalCost).toLocaleString()}</span>
                                                </td>
                                                <td className="p-4">
                                                    <div className="flex items-center justify-center gap-2">
                                                        <button onClick={() => toggleExpand(item.id)} className={`p-2 rounded-lg transition-all ${expandedItems[item.id] ? 'bg-primary text-white shadow-lg' : 'text-slate-400 hover:bg-slate-100'}`} style={expandedItems[item.id] ? { backgroundColor: theme.primaryColor } : {}}>
                                                            {expandedItems[item.id] ? <FiChevronUp /> : <FiChevronDown />}
                                                        </button>
                                                        <button onClick={() => setItems(prev => prev.filter(i => i.id !== item.id))} className="p-2 text-slate-300 hover:text-red-500">
                                                            <FiTrash2 />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                            {expandedItems[item.id] && (
                                                <tr>
                                                    <td colSpan="9" className="p-6 bg-slate-50/80 border-y border-slate-100 text-xs">
                                                        Detailed stones and costing information registered in backend.
                                                    </td>
                                                </tr>
                                            )}
                                        </Fragment>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );

    return (
        <div className="p-4 md:p-8 min-h-screen bg-slate-50/50">
            <Head>
                <title>Online Sale Receive | {theme.companyProfile?.companyName || 'Jewellery ERP'}</title>
            </Head>
            <div className="flex justify-between items-end mb-8">
                <div>
                    <h1 className="text-3xl font-black text-slate-800 tracking-tighter">Online Sale Receive</h1>
                    <p className="text-slate-500 text-sm font-medium">Acceptance & SKU Verification for Online Orders</p>
                </div>
                <div className="flex gap-2">
                    {activeTab !== 'new' && (
                        <button
                            onClick={() => setActiveTab('new')}
                            className="text-white font-black px-6 py-3 rounded-2xl flex items-center gap-2 shadow-xl transition-all active:scale-95"
                            style={{ backgroundColor: theme.primaryColor, boxShadow: `0 8px 24px ${theme.primaryColor}30` }}
                        >
                            <FiPlus size={20} /> New Receipt
                        </button>
                    )}
                    {activeTab === 'new' && (
                        <button
                            onClick={() => setActiveTab('list')}
                            className="bg-white text-slate-600 font-bold px-6 py-3 rounded-2xl flex items-center gap-2 border border-slate-200 hover:bg-slate-50 transition-all"
                        >
                            <FiArrowLeft size={18} /> Cancel
                        </button>
                    )}
                </div>
            </div>

            <div className="flex gap-8 mb-8 border-b border-slate-200 text-sm font-bold uppercase tracking-widest text-[10px]">
                <button
                    onClick={() => setActiveTab('list')}
                    className={`pb-4 px-2 border-b-2 transition-all ${activeTab === 'list' ? 'border-primary text-primary' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
                    style={activeTab === 'list' ? { borderColor: theme.primaryColor, color: theme.primaryColor } : {}}
                >
                    Pending / Drafts
                </button>
                <button
                    onClick={() => setActiveTab('history')}
                    className={`pb-4 px-2 border-b-2 transition-all ${activeTab === 'history' ? 'border-primary text-primary' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
                    style={activeTab === 'history' ? { borderColor: theme.primaryColor, color: theme.primaryColor } : {}}
                >
                    Received History
                </button>
            </div>

            {activeTab === 'new' ? <NewReceiptView /> : <ListView />}
        </div>
    );
}
