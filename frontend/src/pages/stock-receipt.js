// Refreshing imports for focus mode
import React, { useState, useEffect, useRef } from 'react';
import api, { getServerUrl } from '@/lib/api';
import {
  FiDownload, FiCheckCircle, FiPackage, FiInfo, FiClock, FiPrinter,
  FiPlus, FiSearch, FiTrash2, FiChevronDown, FiChevronUp,
  FiSave, FiArrowLeft, FiAlertCircle, FiFilter, FiSettings, FiMaximize, FiMinimize
} from 'react-icons/fi';
import { FaBarcode } from 'react-icons/fa';
import { useReactToPrint } from 'react-to-print';
import { toast } from 'react-toastify';
import { useTheme } from '@/context/ThemeContext';
import useFullScreen from '@/hooks/useFullScreen';

const BEEP_SOUND = 'https://assets.mixkit.co/active_storage/sfx/2568/2568-preview.mp3';

export default function StockReceipt() {
  const { theme } = useTheme();
  const { isFullscreen, toggleFullScreen } = useFullScreen();
  const moduleRef = useRef(null);
  const isModuleFullscreen = isFullscreen && !!document.fullscreenElement && document.fullscreenElement === moduleRef.current;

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
      const { data } = await api.get('/stock-receipts/history', { params });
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
      // Duplicate prevention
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
      // If SKU doesn't exist, allow manual entry for PURCHASE type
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
      salePrice: (total * 1.25).toFixed(2) // Suggested 25% margin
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

    // Trigger recalculation if weight or rates change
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

        // Auto calc stone amount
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
      const { data } = await api.post('/stock-receipts/create', payload);
      toast.success(`Receipt saved as ${status}`);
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
      await api.post(`/stock-receipts/${id}/approve`);
      toast.success('Inventory updated successfully!');
      fetchReceipts();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Approval failed');
    }
  };

  const toggleExpand = (id) => {
    setExpandedItems(prev => ({ ...prev, [id]: !prev[id] }));
  };

  // ─── Sub-Components ──────────────────────────────────────────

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
      {/* Header Form */}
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
              className="flex-1 bg-primary text-white font-bold px-4 py-3 rounded-xl hover:bg-primary-dark shadow-lg shadow-primary/20 transition-all flex items-center justify-center gap-2 text-xs"
            >
              <FiCheckCircle /> Finalize
            </button>
          </div>
        </div>
      </div>

      {/* Item Entry Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Entry Panel */}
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
              <button className="text-[10px] font-black bg-indigo-50 text-indigo-600 px-3 py-2 rounded-lg uppercase tracking-tighter hover:bg-indigo-100 transition-all">
                Bulk SKU Paste
              </button>
            </div>
          </div>

          {/* Grid */}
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
                          <input
                            type="text"
                            className="bg-transparent border-none p-0 w-12 font-black text-indigo-500 focus:ring-0 text-sm"
                            value={item.purity}
                            onChange={e => handleItemChange(item.id, 'purity', e.target.value)}
                          />
                        </td>
                        <td className="p-4">
                          <input
                            type="number"
                            className="bg-transparent border-none p-0 w-16 font-bold text-slate-700 focus:ring-0"
                            value={item.grossWeight}
                            onChange={e => handleItemChange(item.id, 'grossWeight', e.target.value)}
                          />
                        </td>
                        <td className="p-4">
                          <input
                            type="number"
                            className="bg-transparent border-none p-0 w-16 font-bold text-slate-500 focus:ring-0"
                            value={item.stoneWeight}
                            onChange={e => handleItemChange(item.id, 'stoneWeight', e.target.value)}
                          />
                        </td>
                        <td className="p-4">
                          <span className="font-black text-indigo-600 font-mono">{parseFloat(item.netWeight).toFixed(3)}</span>
                        </td>
                        <td className="p-4">
                          <input
                            type="number"
                            className="bg-transparent border-none p-0 w-20 font-bold text-slate-600 focus:ring-0"
                            value={item.goldRate}
                            onChange={e => handleItemChange(item.id, 'goldRate', e.target.value)}
                          />
                        </td>
                        <td className="p-4">
                          <span className="font-bold text-slate-800">₹{parseFloat(item.totalCost).toLocaleString()}</span>
                        </td>
                        <td className="p-4">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              onClick={() => toggleExpand(item.id)}
                              className={`p-2 rounded-lg transition-all ${expandedItems[item.id] ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-slate-400 hover:bg-slate-100'}`}
                              title="Stones & Details"
                            >
                              {expandedItems[item.id] ? <FiChevronUp /> : <FiChevronDown />}
                            </button>
                            <button
                              onClick={() => setItems(prev => prev.filter(i => i.id !== item.id))}
                              className="p-2 text-slate-300 hover:text-red-500 transition-colors"
                            >
                              <FiTrash2 />
                            </button>
                          </div>
                        </td>
                      </tr>
                      {expandedItems[item.id] && (
                        <tr>
                          <td colSpan="9" className="p-6 bg-slate-50/80 border-y border-slate-100">
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                              {/* Stone Details */}
                              <div className="space-y-4">
                                <div className="flex justify-between items-center">
                                  <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Stone Split-up</h4>
                                  <button
                                    onClick={() => addStone(item.id)}
                                    className="text-[10px] font-bold text-primary hover:underline flex items-center gap-1"
                                  >
                                    <FiPlus /> Add Stone
                                  </button>
                                </div>
                                <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
                                  <table className="w-full text-xs">
                                    <thead className="bg-slate-100 text-slate-500 font-bold uppercase text-[9px] tracking-tight">
                                      <tr>
                                        <th className="p-2 pl-4">Type</th>
                                        <th className="p-2 text-center">Pcs</th>
                                        <th className="p-2 text-center">Weight</th>
                                        <th className="p-2 text-right">Rate</th>
                                        <th className="p-2 text-right pr-4">Amount</th>
                                        <th className="p-2 w-8"></th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                      {item.stones.map((stone, sIdx) => (
                                        <tr key={sIdx}>
                                          <td className="p-2 pl-4">
                                            <input
                                              type="text"
                                              className="w-full bg-transparent border-none p-0 text-slate-700 focus:ring-0 text-xs font-bold"
                                              value={stone.stoneType}
                                              onChange={e => handleStoneChange(item.id, sIdx, 'stoneType', e.target.value)}
                                            />
                                          </td>
                                          <td className="p-2">
                                            <input
                                              type="number"
                                              className="w-full bg-transparent border-none p-0 text-center text-slate-600 focus:ring-0 text-xs"
                                              value={stone.pieces}
                                              onChange={e => handleStoneChange(item.id, sIdx, 'pieces', e.target.value)}
                                            />
                                          </td>
                                          <td className="p-2">
                                            <input
                                              type="number"
                                              className="w-full bg-transparent border-none p-0 text-center text-slate-600 focus:ring-0 text-xs font-mono"
                                              value={stone.weight}
                                              onChange={e => handleStoneChange(item.id, sIdx, 'weight', e.target.value)}
                                            />
                                          </td>
                                          <td className="p-2">
                                            <input
                                              type="number"
                                              className="w-full bg-transparent border-none p-0 text-right text-slate-600 focus:ring-0 text-xs"
                                              value={stone.rate}
                                              onChange={e => handleStoneChange(item.id, sIdx, 'rate', e.target.value)}
                                            />
                                          </td>
                                          <td className="p-2 pr-4 text-right font-bold text-slate-800">
                                            ₹{parseFloat(stone.amount).toLocaleString()}
                                          </td>
                                          <td className="p-2">
                                            <button onClick={() => removeStone(item.id, sIdx)} className="text-slate-300 hover:text-red-500">
                                              <FiTrash2 size={12} />
                                            </button>
                                          </td>
                                        </tr>
                                      ))}
                                      {item.stones.length === 0 && (
                                        <tr>
                                          <td colSpan="6" className="p-4 text-center text-slate-300 italic text-[10px]">No stones added</td>
                                        </tr>
                                      )}
                                    </tbody>
                                  </table>
                                </div>
                              </div>

                              {/* Costing Splitup */}
                              <div className="space-y-4">
                                <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Cost Component Split-up</h4>
                                <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-sm">
                                  <div className="flex justify-between items-center pb-2 border-b border-slate-50 italic">
                                    <span className="text-[10px] text-slate-500 font-bold uppercase">Gold Value</span>
                                    <span className="text-sm font-black text-slate-700">₹{parseFloat(item.goldCost).toLocaleString()}</span>
                                  </div>
                                  <div className="flex justify-between items-center pb-2 border-b border-slate-50 italic uppercase tracking-tighter">
                                    <span className="text-[10px] text-slate-500 font-bold">Stone Value Total</span>
                                    <span className="text-sm font-black text-slate-700">₹{parseFloat(item.stoneCost).toLocaleString()}</span>
                                  </div>
                                  <div className="flex justify-between items-center pb-2 border-b border-slate-50 italic">
                                    <span className="text-[10px] text-slate-500 font-bold uppercase">Making / Lab Cost</span>
                                    <div className="flex items-center gap-2">
                                      <span className="text-[9px] text-slate-300">@{item.makingCharge}/g</span>
                                      <span className="text-sm font-black text-slate-700">₹{parseFloat(item.makingCost).toLocaleString()}</span>
                                    </div>
                                  </div>
                                  <div className="flex justify-between items-center pb-2 border-b border-slate-50 italic uppercase">
                                    <span className="text-[10px] text-slate-500 font-bold">Other Charges</span>
                                    <input
                                      type="number"
                                      className="bg-transparent border-none p-0 w-20 text-right font-black text-slate-700 focus:ring-0 text-sm"
                                      value={item.otherCharges}
                                      onChange={e => handleItemChange(item.id, 'otherCharges', e.target.value)}
                                    />
                                  </div>
                                  <div className="flex justify-between items-center pt-1 italic font-black text-primary">
                                    <span className="text-xs uppercase">Total Landing Cost</span>
                                    <span className="text-lg">₹{parseFloat(item.totalCost).toLocaleString()}</span>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
                  {items.length === 0 && (
                    <tr>
                      <td colSpan="9" className="p-20 text-center">
                        <div className="flex flex-col items-center gap-4">
                          <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center text-slate-200">
                            <FiSearch size={40} />
                          </div>
                          <div className="space-y-1">
                            <p className="font-bold text-slate-400">Inventory Entry Panel Empty</p>
                            <p className="text-xs text-slate-300">Scan barcode or enter SKU code to begin receiving stock</p>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div
      ref={moduleRef}
      className={`p-4 md:p-8 animate-in fade-in duration-500 ${isModuleFullscreen ? 'fixed inset-0 z-50 bg-white overflow-auto' : ''}`}
    >
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold text-slate-800">Stock Receipt</h1>
          <button
            onClick={() => toggleFullScreen(moduleRef.current)}
            className="text-slate-400 p-1.5 rounded-lg hover:bg-slate-100 hover:text-primary transition-all flex items-center gap-2 border border-slate-200 shadow-sm"
            title={isModuleFullscreen ? "Exit Module Full Screen" : "Module Full Screen"}
          >
            {isModuleFullscreen ? <FiMinimize size={14} className="animate-pulse text-amber-500" /> : <FiMaximize size={14} />}
            <span className="text-[10px] font-bold uppercase tracking-tighter">Focus Mode</span>
          </button>
        </div>
        <div className="flex gap-2">
          {activeTab !== 'new' && (
            <button
              onClick={() => setActiveTab('new')}
              className="bg-primary text-white font-black px-6 py-3 rounded-2xl flex items-center gap-2 hover:bg-primary-dark shadow-xl shadow-primary/30 transition-all active:scale-95"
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
        >
          Pending / Drafts
        </button>
        <button
          onClick={() => setActiveTab('history')}
          className={`pb-4 px-2 border-b-2 transition-all ${activeTab === 'history' ? 'border-primary text-primary' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
        >
          Received History
        </button>
      </div>

      {activeTab === 'new' ? <NewReceiptView /> : <ListView />}

      {/* Background Alerts */}
      {scanMode && activeTab === 'new' && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 bg-red-600 text-white px-8 py-4 rounded-2xl shadow-2xl flex items-center gap-4 z-50 animate-bounce">
          <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center animate-pulse">
            <FaBarcode size={24} />
          </div>
          <div>
            <p className="font-black text-sm uppercase tracking-widest">Scanning Mode Active</p>
            <p className="text-[10px] font-bold opacity-80">System is ready for rapid barcode input</p>
          </div>
        </div>
      )}
    </div>
  );
}
