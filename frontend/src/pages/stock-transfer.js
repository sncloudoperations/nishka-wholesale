// Refreshing imports for focus mode
import React, { useState, useEffect, useRef, useCallback } from 'react';
import Head from 'next/head';
import api from '@/lib/api';
import {
  FiPlus, FiTrash2, FiSend, FiPrinter, FiSearch, FiLayers, FiChevronDown,
  FiChevronRight, FiCheck, FiX, FiAlertTriangle, FiClock, FiTruck, FiPackage,
  FiFilter, FiRefreshCw, FiDownload, FiEye, FiMaximize, FiMinimize
} from 'react-icons/fi';
import { FaBarcode } from 'react-icons/fa';
import { BsGridFill } from 'react-icons/bs';
import { useReactToPrint } from 'react-to-print';
import { toast } from 'react-toastify';
import SearchableSelect from '@/components/SearchableSelect';
import { useTheme } from '@/context/ThemeContext';
import StockTransferBulkModal from '@/components/StockTransferBulkModal';
import useFullScreen from '@/hooks/useFullScreen';

// ─── Status Config ────────────────────────────────────────────────
const STATUS_CONFIG = {
  DRAFT: { label: 'Draft', color: 'bg-slate-100 text-slate-600', dot: 'bg-slate-400' },
  PENDING: { label: 'Pending Approval', color: 'bg-amber-100 text-amber-700', dot: 'bg-amber-400' },
  APPROVED: { label: 'Approved', color: 'bg-blue-100 text-blue-700', dot: 'bg-blue-400' },
  DISPATCHED: { label: 'Dispatched', color: 'bg-indigo-100 text-indigo-700', dot: 'bg-indigo-400' },
  RECEIVED: { label: 'Received', color: 'bg-emerald-100 text-emerald-700', dot: 'bg-emerald-400' },
  CANCELLED: { label: 'Cancelled', color: 'bg-red-100 text-red-600', dot: 'bg-red-400' },
};

const TRANSFER_TYPES = ['NORMAL', 'CONSIGNMENT', 'REPAIR'];

function StatusBadge({ status }) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.DRAFT;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${cfg.color}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`}></span>
      {cfg.label}
    </span>
  );
}

// ─── Main Component ───────────────────────────────────────────────
export default function StockTransfer() {
  const { theme } = useTheme();
  const { isFullscreen, toggleFullScreen } = useFullScreen();
  const moduleRef = useRef(null);
  const isModuleFullscreen = isFullscreen && !!document.fullscreenElement && document.fullscreenElement === moduleRef.current;
  
  const [activeTab, setActiveTab] = useState('new');
  const [currentUser, setCurrentUser] = useState(null);
  const [branches, setBranches] = useState([]);
  const [company, setCompany] = useState(null);

  // New Transfer State
  const [fromBranchId, setFromBranchId] = useState('');
  const [toBranchId, setToBranchId] = useState('');
  const [transferType, setTransferType] = useState('NORMAL');
  const [remarks, setRemarks] = useState('');
  const [items, setItems] = useState([]);
  const [barcodeInput, setBarcodeInput] = useState('');
  const [scanning, setScanning] = useState(false);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [expandedRows, setExpandedRows] = useState(new Set());
  const [headerCollapsed, setHeaderCollapsed] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // History State
  const [transfers, setTransfers] = useState([]);
  const [totalTransfers, setTotalTransfers] = useState(0);
  const [historyTab, setHistoryTab] = useState('outgoing');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterBranchId, setFilterBranchId] = useState('');
  const [filterSearch, setFilterSearch] = useState('');
  const [historyPage, setHistoryPage] = useState(1);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [selectedForPrint, setSelectedForPrint] = useState(null);
  const [confirmConfig, setConfirmConfig] = useState({ show: false, title: '', message: '', action: null, type: 'primary' });

  const barcodeRef = useRef(null);
  const printRef = useRef(null);
  const handlePrint = useReactToPrint({ contentRef: printRef });

  // ─── Init ─────────────────────────────────────────────────────
  useEffect(() => {
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    setCurrentUser(user);
    setFromBranchId(user.branchId?.toString() || '');
    api.get('/branches').then(r => setBranches(r.data)).catch(console.error);
    api.get('/company').then(r => setCompany(r.data)).catch(console.error);
  }, []);

  useEffect(() => {
    if (activeTab === 'history') fetchHistory();
  }, [activeTab, historyTab, filterStatus, filterSearch, historyPage]);

  useEffect(() => {
    if (scanning && barcodeRef.current) barcodeRef.current.focus();
  }, [scanning]);

  // ─── Fetch History ────────────────────────────────────────────
  const fetchHistory = async () => {
    setLoadingHistory(true);
    try {
      const { data } = await api.get('/transfers', {
        params: {
          type: historyTab,
          status: filterStatus || undefined,
          search: filterSearch || undefined,
          branchId: filterBranchId || undefined,
          page: historyPage
        }
      });
      setTransfers(data.transfers || data);
      setTotalTransfers(data.total || (data.transfers || data).length);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingHistory(false);
    }
  };

  // ─── Barcode Scan ──────────────────────────────────────────────
  const handleBarcodeScan = async (e) => {
    if (e.key !== 'Enter') return;
    const code = barcodeInput.trim();
    if (!code) return;

    if (items.some(i => i.barcodeNo === code)) {
      toast.warning(`⚠️ SKU "${code}" already added!`);
      setBarcodeInput('');
      return;
    }

    try {
      const { data } = await api.get(`/transfers/sku/${code}`, { params: { branchId: fromBranchId } });
      addItem(data);
      setBarcodeInput('');
      toast.success(`✅ ${data.barcodeNo} — ${data.modelName} added`);
      try { new Audio('/beep.mp3').play(); } catch (_) { }
    } catch (err) {
      toast.error(err.response?.data?.error || 'SKU not found');
      setBarcodeInput('');
    }
  };

  const addItem = (sku) => {
    setItems(prev => [...prev, {
      ...sku,
      quantity: 1,
      metalCost: parseFloat(sku.purchaseCost || 0),
      stoneCost: parseFloat(sku.stoneCharge || 0),
      makingCost: 0,
      _newlyAdded: true
    }]);
    setTimeout(() => {
      setItems(prev => prev.map(i => i.barcodeNo === sku.barcodeNo ? { ...i, _newlyAdded: false } : i));
    }, 2000);
  };

  const handleBulkAdd = (selected) => {
    const newItems = selected.filter(s => !items.some(i => i.barcodeNo === s.barcodeNo));
    if (newItems.length < selected.length) {
      toast.warning(`${selected.length - newItems.length} duplicate(s) skipped`);
    }
    setItems(prev => [...prev, ...newItems.map(s => ({
      ...s,
      quantity: 1,
      metalCost: parseFloat(s.purchaseCost || 0),
      stoneCost: parseFloat(s.stoneCharge || 0),
      makingCost: 0,
    }))]);
    setShowBulkModal(false);
    toast.success(`${newItems.length} items added`);
  };

  const removeItem = (barcodeNo) => setItems(prev => prev.filter(i => i.barcodeNo !== barcodeNo));

  const updateItem = (barcodeNo, field, value) => {
    setItems(prev => prev.map(i => i.barcodeNo === barcodeNo ? { ...i, [field]: value } : i));
  };

  const totals = items.reduce((acc, i) => {
    const q = parseFloat(i.quantity || 1);
    acc.grossWt += parseFloat(i.grossWeight || 0) * q;
    acc.netWt += parseFloat(i.netWeight || 0) * q;
    acc.stoneWt += parseFloat(i.stoneWeight || 0) * q;
    acc.metalCost += parseFloat(i.metalCost || 0) * q;
    acc.stoneCost += parseFloat(i.stoneCost || 0) * q;
    acc.makingCost += parseFloat(i.makingCost || 0) * q;
    acc.totalValue += (parseFloat(i.metalCost || 0) + parseFloat(i.stoneCost || 0) + parseFloat(i.makingCost || 0)) * q;
    return acc;
  }, { grossWt: 0, netWt: 0, stoneWt: 0, metalCost: 0, stoneCost: 0, makingCost: 0, totalValue: 0 });

  const handleSubmit = async (statusOverride = 'SUBMITTED') => {
    if (!fromBranchId) { toast.error('Select source branch'); return; }
    if (!toBranchId) { toast.error('Select destination branch'); return; }
    if (items.length === 0) { toast.error('Add items to transfer'); return; }
    if (toBranchId.toString() === fromBranchId.toString()) { toast.error('Source and destination cannot be same'); return; }

    setSubmitting(true);
    try {
      const payload = {
        fromBranchId, toBranchId, transferType, remarks,
        status: statusOverride,
        items: items.map(i => ({
          barcodeId: i.barcodeId,
          barcodeNo: i.barcodeNo,
          productId: i.productId,
          quantity: i.quantity,
          metalCost: i.metalCost,
          stoneCost: i.stoneCost,
          makingCost: i.makingCost,
          grossWeight: i.grossWeight,
          netWeight: i.netWeight,
          stoneWeight: i.stoneWeight,
          purity: i.purity,
          designCode: i.designCode,
          modelName: i.modelName,
          categoryName: i.categoryName,
          salePrice: i.salePrice,
        }))
      };
      const { data } = await api.post('/transfers', payload);
      const isSubmitted = statusOverride === 'SUBMITTED';
      toast.success(`Transfer ${data.transferNo} ${isSubmitted ? 'submitted!' : 'saved as draft!'}`);
      setItems([]);
      setToBranchId('');
      setRemarks('');
      setActiveTab('history');
      setHistoryTab('outgoing');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Transfer failed');
    } finally {
      setSubmitting(false);
    }
  };

  const workflowAction = async (id, action) => {
    const configs = {
      approve: { title: 'Approve Transfer', message: 'Are you sure you want to approve this transfer? This will lock the items for movement.', type: 'primary' },
      dispatch: { title: 'Dispatch Transfer', message: 'Confirm dispatch of this stock. Items will be marked as IN_TRANSIT.', type: 'indigo' },
      receive: { title: 'Receive Stock', message: 'Mark this transfer as received? Items will be added to your branch inventory.', type: 'emerald' },
      cancel: { title: 'Cancel Transfer', message: 'Are you sure you want to cancel this transfer? Stock will be released back to the source branch.', type: 'red' }
    };

    const config = configs[action];
    setConfirmConfig({
      show: true,
      title: config.title,
      message: config.message,
      type: config.type,
      action: async () => {
        const labels = { approve: 'approved', dispatch: 'dispatched', receive: 'received', cancel: 'cancelled' };
        try {
          await api.put(`/transfers/${id}/${action}`);
          toast.success(`Transfer ${labels[action]}!`);
          fetchHistory();
        } catch (err) {
          toast.error(err.response?.data?.error || `Failed to ${action}`);
        }
        setConfirmConfig(prev => ({ ...prev, show: false }));
      }
    });
  };

  const triggerPrint = (t) => {
    setSelectedForPrint(t);
    setTimeout(() => handlePrint(), 200);
  };

  const toggleRow = (barcodeNo) => {
    setExpandedRows(prev => {
      const next = new Set(prev);
      next.has(barcodeNo) ? next.delete(barcodeNo) : next.add(barcodeNo);
      return next;
    });
  };

  return (
    <div 
      ref={moduleRef}
      className={`flex flex-col ${isModuleFullscreen ? 'h-screen p-6 overflow-auto bg-white' : 'min-h-screen bg-slate-50/50'} transition-all duration-500`}
    >
      <Head>
        <title>Stock Transfer | {company?.companyName || 'Jewellery ERP'}</title>
      </Head>

      {/* ── Page Header ── */}
      <div className={`bg-white border-b border-slate-200 px-6 py-4 sticky top-0 z-30 ${isModuleFullscreen ? 'rounded-t-2xl' : ''}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ backgroundColor: `${theme.primaryColor}15` }}>
              <FiTruck size={18} style={{ color: theme.primaryColor }} />
            </div>
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-lg font-black text-slate-800 tracking-tight">Stock Transfer</h1>
                <button
                    onClick={() => toggleFullScreen(moduleRef.current)}
                    className="text-slate-400 p-1.5 rounded-lg hover:bg-slate-100 hover:text-primary transition-all flex items-center gap-2 border border-slate-200 shadow-sm"
                    title={isModuleFullscreen ? "Exit Module Full Screen" : "Module Full Screen"}
                >
                    {isModuleFullscreen ? <FiMinimize size={14} className="animate-pulse text-amber-500" /> : <FiMaximize size={14} />}
                    <span className="text-[10px] font-bold uppercase tracking-tighter">Focus Mode</span>
                </button>
              </div>
              <p className="text-[10px] text-slate-400 font-medium uppercase tracking-widest">SKU-Level Branch Movement</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => { setActiveTab('new'); setItems([]); setToBranchId(''); setRemarks(''); }}
              className="px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors"
            >
              + New Transfer
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mt-4">
          {[
            { key: 'new', label: 'New Transfer', icon: FiPlus },
            { key: 'history', label: 'Transfer History', icon: FiClock }
          ].map(tab => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-black uppercase tracking-wider transition-all ${activeTab === tab.key
                ? 'text-white shadow-sm'
                : 'text-slate-500 hover:bg-slate-100'
                }`}
              style={activeTab === tab.key ? { backgroundColor: theme.primaryColor } : {}}
            >
              <tab.icon size={13} />
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* ══════════════════════ NEW TRANSFER TAB ══════════════════════ */}
      {activeTab === 'new' && (
        <div className="p-6 max-w-7xl mx-auto space-y-5 w-full">
          {/* Transfer Header Card */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div
              className="px-6 py-3 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between cursor-pointer select-none hover:bg-slate-100/80 transition-colors"
              onClick={() => setHeaderCollapsed(c => !c)}
            >
              <div className="flex items-center gap-2">
                <FiLayers size={14} className="text-slate-400" />
                <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Transfer Details</span>
                {headerCollapsed && toBranchId && (
                  <span className="ml-3 text-[10px] font-bold text-slate-600">
                    → {branches.find(b => b.id.toString() === toBranchId)?.name}
                    {' '}<span className="px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-500">{transferType}</span>
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 text-slate-400">
                <span className="text-[9px] uppercase tracking-widest font-bold">{headerCollapsed ? 'Expand' : 'Collapse'}</span>
                {headerCollapsed ? <FiChevronRight size={14} /> : <FiChevronDown size={14} />}
              </div>
            </div>
            {!headerCollapsed && (
              <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">From Branch *</label>
                  <div className={`h-10 ${currentUser?.role !== 'admin' ? 'pointer-events-none opacity-60' : ''}`}>
                    <SearchableSelect
                      options={branches.map(b => ({ value: b.id.toString(), label: b.name }))}
                      value={fromBranchId}
                      onChange={setFromBranchId}
                      placeholder="Source branch…"
                      disabled={currentUser?.role !== 'admin'}
                    />
                  </div>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">To Branch *</label>
                  <SearchableSelect
                    fixed
                    options={branches.filter(b => b.id.toString() !== fromBranchId).map(b => ({ value: b.id.toString(), label: b.name }))}
                    value={toBranchId}
                    onChange={setToBranchId}
                    placeholder="Select destination…"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Transfer Type</label>
                  <select
                    className="input h-10 w-full font-bold text-sm"
                    value={transferType}
                    onChange={e => setTransferType(e.target.value)}
                  >
                    {TRANSFER_TYPES.map(t => <option key={t}>{t}</option>)}
                  </select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Remarks</label>
                  <input
                    className="input h-10 w-full text-sm"
                    placeholder="Internal notes…"
                    value={remarks}
                    onChange={e => setRemarks(e.target.value)}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Scan Bar */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-6 py-3 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FaBarcode size={14} className="text-slate-400" />
                <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">SKU Entry</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setScanning(s => !s)}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${scanning ? 'bg-emerald-500 text-white' : 'border border-slate-200 text-slate-500 hover:bg-slate-50'
                    }`}
                >
                  <FaBarcode size={11} />
                  {scanning ? '● SCAN MODE ON' : 'Enable Scan Mode'}
                </button>
                <button
                  onClick={() => setShowBulkModal(true)}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider border border-indigo-200 text-indigo-600 hover:bg-indigo-50 transition-all"
                >
                  <BsGridFill size={11} />
                  Bulk Select
                </button>
              </div>
            </div>
            <div className="p-4">
              <div className="relative max-w-lg">
                <FaBarcode className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300" size={18} />
                <input
                  ref={barcodeRef}
                  className={`w-full pl-12 pr-4 py-3 font-mono text-sm border rounded-xl transition-all ${scanning
                    ? 'border-emerald-400 ring-2 ring-emerald-200 bg-emerald-50/30 focus:outline-none'
                    : 'border-slate-200 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50'
                    }`}
                  placeholder={scanning ? '▶ Scan barcode…' : 'Type SKU and press Enter…'}
                  value={barcodeInput}
                  onChange={e => setBarcodeInput(e.target.value)}
                  onKeyDown={handleBarcodeScan}
                  autoComplete="off"
                />
              </div>
            </div>
          </div>

          {/* Items Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex-1 overflow-y-auto">
            <div className="px-6 py-3 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FiPackage size={14} className="text-slate-400" />
                <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                  Transfer Items {items.length > 0 && <span className="ml-2 px-2 py-0.5 rounded-full text-white text-[9px]" style={{ backgroundColor: theme.primaryColor }}>{items.length}</span>}
                </span>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left border-b border-slate-100 bg-slate-50/50">
                    <th className="py-3 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest w-6"></th>
                    <th className="py-3 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">SKU / Model</th>
                    <th className="py-3 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Category</th>
                    <th className="py-3 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Purity</th>
                    <th className="py-3 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Gr.Wt</th>
                    <th className="py-3 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Net.Wt</th>
                    <th className="py-3 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">St.Wt</th>
                    <th className="py-3 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Metal Cost</th>
                    <th className="py-3 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Stone Cost</th>
                    <th className="py-3 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Total</th>
                    <th className="py-3 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {items.map((item) => (
                    <React.Fragment key={item.barcodeNo}>
                      <tr className={`transition-all ${item._newlyAdded ? 'bg-emerald-50' : 'hover:bg-slate-50/50'}`}>
                        <td className="py-3 px-4">
                          {item.stones?.length > 0 && (
                            <button
                              onClick={() => toggleRow(item.barcodeNo)}
                              className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                            >
                              {expandedRows.has(item.barcodeNo) ? <FiChevronDown size={14} /> : <FiChevronRight size={14} />}
                            </button>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex flex-col">
                            <span className="font-black text-slate-800 tracking-tighter text-[11px] font-mono">{item.barcodeNo}</span>
                            <span className="text-xs font-bold text-slate-600 mt-0.5">{item.modelName}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">{item.categoryName || '-'}</td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black" style={{ backgroundColor: `${theme.primaryColor}10`, color: theme.primaryColor }}>
                            {item.purity || '-'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-slate-700 text-xs">{parseFloat(item.grossWeight || 0).toFixed(3)}g</td>
                        <td className="py-3 px-4 text-right font-bold text-slate-700 text-xs">{parseFloat(item.netWeight || 0).toFixed(3)}g</td>
                        <td className="py-3 px-4 text-right text-xs text-slate-500">{parseFloat(item.stoneWeight || 0).toFixed(3)}g</td>
                        <td className="py-3 px-2 text-right">
                          <input
                            type="number"
                            className="w-24 text-right text-xs font-bold bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 focus:outline-none focus:ring-1 focus:border-primary/50"
                            value={item.metalCost}
                            onChange={e => updateItem(item.barcodeNo, 'metalCost', e.target.value)}
                          />
                        </td>
                        <td className="py-3 px-2 text-right">
                          <input
                            type="number"
                            className="w-24 text-right text-xs font-bold bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 focus:outline-none focus:ring-1 focus:border-primary/50"
                            value={item.stoneCost}
                            onChange={e => updateItem(item.barcodeNo, 'stoneCost', e.target.value)}
                          />
                        </td>
                        <td className="py-3 px-4 text-right font-black text-slate-800 text-xs text-teal-600">
                          ₹{((parseFloat(item.metalCost || 0) + parseFloat(item.stoneCost || 0) + parseFloat(item.makingCost || 0))).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <button
                            onClick={() => removeItem(item.barcodeNo)}
                            className="w-7 h-7 rounded-full bg-red-50 text-red-400 hover:bg-red-500 hover:text-white transition-all flex items-center justify-center mx-auto"
                          >
                            <FiTrash2 size={12} />
                          </button>
                        </td>
                      </tr>
                      {expandedRows.has(item.barcodeNo) && item.stones?.length > 0 && (
                        <tr className="bg-amber-50/30">
                          <td colSpan={11} className="px-10 py-3">
                            <div className="border border-amber-100 rounded-xl overflow-hidden bg-white">
                              <table className="w-full text-xs">
                                <thead>
                                  <tr className="bg-amber-50/50 text-amber-700 text-[9px] uppercase font-black tracking-wider">
                                    <th className="px-4 py-2 text-left">Stone</th>
                                    <th className="px-4 py-2 text-center">Pcs</th>
                                    <th className="px-4 py-2 text-right">Weight</th>
                                    <th className="px-4 py-2 text-right">Amount</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {item.stones.map((s, si) => (
                                    <tr key={si} className="border-t border-amber-50">
                                      <td className="px-4 py-2 font-bold text-slate-700">{s.stoneName}</td>
                                      <td className="px-4 py-2 text-center text-slate-600">{s.pieces}</td>
                                      <td className="px-4 py-2 text-right text-slate-600">{parseFloat(s.weight || 0).toFixed(3)} ct</td>
                                      <td className="px-4 py-2 text-right font-bold text-slate-800">₹{parseFloat(s.amount || 0).toLocaleString()}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  ))}
                  {items.length === 0 && (
                    <tr>
                      <td colSpan={11} className="py-20 text-center text-slate-300 font-bold uppercase tracking-widest text-xs">No items added</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            
            {/* Totals & Actions Sticky Footer */}
            <div className={`border-t border-slate-100 ${isModuleFullscreen ? 'sticky bottom-0 bg-white z-20' : 'bg-slate-50'}`}>
                <div className="px-6 py-4 grid grid-cols-3 md:grid-cols-6 gap-4 border-b border-slate-100">
                  {[
                    { label: 'Gross Wt', value: `${totals.grossWt.toFixed(3)}g` },
                    { label: 'Net Wt', value: `${totals.netWt.toFixed(3)}g` },
                    { label: 'Stone Wt', value: `${totals.stoneWt.toFixed(3)}g` },
                    { label: 'Metal Cost', value: `₹${totals.metalCost.toLocaleString()}` },
                    { label: 'Stone Cost', value: `₹${totals.stoneCost.toLocaleString()}` },
                    { label: 'Total Value', value: `₹${totals.totalValue.toLocaleString()}`, highlight: true },
                  ].map((t, i) => (
                    <div key={i} className={`text-center ${t.highlight ? 'rounded-xl p-2 text-white' : ''}`} style={t.highlight ? { backgroundColor: theme.primaryColor } : {}}>
                      <div className={`text-[9px] font-black uppercase tracking-widest mb-0.5 ${t.highlight ? 'text-white/70' : 'text-slate-400'}`}>{t.label}</div>
                      <div className={`font-black text-sm ${t.highlight ? 'text-white' : 'text-slate-800'}`}>{t.value}</div>
                    </div>
                  ))}
                </div>
                <div className="px-6 py-4 flex justify-between items-center bg-white">
                  <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{items.length} items ready for movement</div>
                  <div className="flex gap-3">
                    <button onClick={() => handleSubmit('DRAFT')} className="px-6 py-2 rounded-xl text-xs font-black uppercase tracking-wider border border-slate-200 text-slate-500 hover:bg-slate-50 transition-all">Draft</button>
                    <button onClick={() => handleSubmit('SUBMITTED')} className="px-6 py-2 rounded-xl text-xs font-black uppercase tracking-wider text-white shadow-lg transition-all active:scale-95" style={{ backgroundColor: theme.primaryColor }}>Submit Transfer</button>
                  </div>
                </div>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════ HISTORY TAB ══════════════════════ */}
      {activeTab === 'history' && (
        <div className="p-6 max-w-7xl mx-auto space-y-4 w-full">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 flex flex-wrap gap-3 items-center">
              <div className="flex gap-1 bg-slate-100 p-1 rounded-xl">
                {[{ k: 'outgoing', l: 'Outgoing' }, { k: 'incoming', l: 'Incoming' }].map(t => (
                  <button
                    key={t.k}
                    onClick={() => { setHistoryTab(t.k); setHistoryPage(1); }}
                    className={`px-4 py-2 rounded-lg text-xs font-black uppercase tracking-wider transition-all ${historyTab === t.k ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:bg-white/50'}`}
                  >
                    {t.l}
                  </button>
                ))}
              </div>
              <div className="w-40">
                <select className="input h-10 w-full text-xs font-bold" value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
                    <option value="">All Status</option>
                    {Object.entries(STATUS_CONFIG).map(([k,v]) => <option key={k} value={k}>{v.label}</option>)}
                </select>
              </div>
              <div className="flex-1 max-w-xs">
                <input className="input h-10 w-full text-xs font-medium" placeholder="Search Transfer No / SKU..." value={filterSearch} onChange={e => setFilterSearch(e.target.value)} />
              </div>
              <button onClick={fetchHistory} className="p-2 rounded-xl border border-slate-200 text-slate-400 hover:text-slate-800 transition-colors"><FiRefreshCw size={16} /></button>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden overflow-x-auto">
              <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50/50 text-[10px] text-slate-400 font-black uppercase tracking-widest border-b border-slate-100">
                      <tr>
                          <th className="px-6 py-4">Transfer No</th>
                          <th className="px-6 py-4">Date</th>
                          <th className="px-6 py-4">From → To</th>
                          <th className="px-6 py-4 text-right">Items</th>
                          <th className="px-6 py-4 text-right">Value</th>
                          <th className="px-6 py-4">Status</th>
                          <th className="px-6 py-4 text-right">Action</th>
                      </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                      {loadingHistory ? (
                          <tr><td colSpan={7} className="p-10 text-center text-slate-400 italic">Loading transfers...</td></tr>
                      ) : transfers.length === 0 ? (
                        <tr><td colSpan={7} className="p-10 text-center text-slate-400 font-bold uppercase tracking-widest text-[10px]">No records found</td></tr>
                      ) : transfers.map(t => (
                        <tr key={t.id} className="hover:bg-slate-50/50 transition-colors">
                            <td className="px-6 py-4 font-mono font-black text-slate-700 text-[11px]">{t.transferNo}</td>
                            <td className="px-6 py-4 text-xs font-bold text-slate-500">{new Date(t.createdAt).toLocaleDateString()}</td>
                            <td className="px-6 py-4">
                                <div className="flex items-center gap-2 text-xs font-black text-slate-700">
                                    <span className="truncate max-w-[100px]">{t.fromBranch?.name}</span>
                                    <FiArrowRight size={10} className="text-slate-300" />
                                    <span className="truncate max-w-[100px] text-primary">{t.toBranch?.name}</span>
                                </div>
                            </td>
                            <td className="px-6 py-4 text-right font-bold text-slate-600">{t.items?.length || 0}</td>
                            <td className="px-6 py-4 text-right font-black text-slate-800">₹{parseFloat(t.totalValue || 0).toLocaleString()}</td>
                            <td className="px-6 py-4"><StatusBadge status={t.status} /></td>
                            <td className="px-6 py-4 text-right">
                                <div className="flex justify-end gap-1">
                                    <button onClick={() => triggerPrint(t)} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 transition-colors"><FiPrinter size={14}/></button>
                                    {t.status === 'PENDING' && historyTab === 'outgoing' && (
                                        <button onClick={() => workflowAction(t.id, 'approve')} className="px-2 py-1 rounded bg-blue-50 text-blue-600 text-[9px] font-black uppercase">Approve</button>
                                    )}
                                    {t.status === 'APPROVED' && historyTab === 'outgoing' && (
                                        <button onClick={() => workflowAction(t.id, 'dispatch')} className="px-2 py-1 rounded bg-indigo-50 text-indigo-600 text-[9px] font-black uppercase">Dispatch</button>
                                    )}
                                    {t.status === 'DISPATCHED' && historyTab === 'incoming' && (
                                        <button onClick={() => workflowAction(t.id, 'receive')} className="px-2 py-1 rounded bg-emerald-50 text-emerald-600 text-[9px] font-black uppercase">Receive</button>
                                    )}
                                </div>
                            </td>
                        </tr>
                      ))}
                  </tbody>
              </table>
          </div>
        </div>
      )}

      {/* Modals & Popups */}
      <StockTransferBulkModal
        isOpen={showBulkModal}
        onClose={() => setShowBulkModal(false)}
        onConfirm={handleBulkAdd}
        branchId={fromBranchId}
        excludeBarcodes={items.map(i => i.barcodeNo)}
      />

      {confirmConfig.show && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-8 text-center">
              <div className={`w-16 h-16 rounded-2xl mx-auto mb-4 flex items-center justify-center bg-${confirmConfig.type}-50`}>
                <FiAlertTriangle size={32} className={`text-${confirmConfig.type}-500`} />
              </div>
              <h3 className="text-lg font-black text-slate-800 mb-2">{confirmConfig.title}</h3>
              <p className="text-sm text-slate-500 leading-relaxed font-medium">{confirmConfig.message}</p>
            </div>
            <div className="px-6 py-4 bg-slate-50 flex gap-3">
              <button onClick={() => setConfirmConfig({ ...confirmConfig, show: false })} className="flex-1 py-3 rounded-xl text-xs font-black uppercase tracking-wider text-slate-400 hover:text-slate-600 transition-colors">Cancel</button>
              <button onClick={confirmConfig.action} className="flex-1 py-3 rounded-xl text-xs font-black uppercase tracking-wider text-white shadow-lg shadow-indigo-200" style={{ backgroundColor: theme.primaryColor }}>Confirm</button>
            </div>
          </div>
        </div>
      )}

      <div style={{ display: 'none' }}>
        <div ref={printRef} className="p-10 bg-white text-black" style={{ fontFamily: 'sans-serif', width: '210mm' }}>
             {/* Print content... (Simplified for this rewrite) */}
             <h1 className="text-2xl font-black uppercase border-b-2 border-black pb-4 mb-6">Stock Transfer Challan</h1>
             {selectedForPrint && (
                 <div className="space-y-6">
                     <div className="flex justify-between text-sm">
                         <div>
                             <p className="font-bold text-slate-400 uppercase text-[10px]">Transfer From</p>
                             <p className="text-lg font-black">{selectedForPrint.fromBranch?.name}</p>
                         </div>
                         <div className="text-right">
                             <p className="font-bold text-slate-400 uppercase text-[10px]">Transfer To</p>
                             <p className="text-lg font-black">{selectedForPrint.toBranch?.name}</p>
                         </div>
                     </div>
                     <table className="w-full border-collapse">
                         <thead>
                             <tr className="border-b-2 border-slate-200 text-[10px] uppercase font-black text-slate-400">
                                 <th className="py-2 text-left">SKU</th>
                                 <th className="py-2 text-left">Product</th>
                                 <th className="py-2 text-right">Gr.Wt</th>
                                 <th className="py-2 text-right">Net.Wt</th>
                             </tr>
                         </thead>
                         <tbody>
                             {selectedForPrint.items?.map(i => (
                                 <tr key={i.id} className="border-b border-slate-100 text-xs font-bold">
                                     <td className="py-2 font-mono">{i.barcodeNo}</td>
                                     <td className="py-2">{i.modelName}</td>
                                     <td className="py-2 text-right">{parseFloat(i.grossWeight).toFixed(3)}g</td>
                                     <td className="py-2 text-right">{parseFloat(i.netWeight).toFixed(3)}g</td>
                                 </tr>
                             ))}
                         </tbody>
                     </table>
                 </div>
             )}
        </div>
      </div>
    </div>
  );
}
