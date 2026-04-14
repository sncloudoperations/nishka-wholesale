import { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import api from '@/lib/api';
import {
  FiPlus, FiTrash2, FiSend, FiPrinter, FiSearch, FiLayers, FiChevronDown,
  FiChevronRight, FiCheck, FiX, FiAlertTriangle, FiClock, FiPackage,
  FiFilter, FiRefreshCw, FiDownload, FiEye, FiMaximize, FiMinimize, FiArrowRight, FiUser, FiArrowDownLeft, FiShoppingCart, FiTruck, FiBox, FiCheckCircle
} from 'react-icons/fi';
import { useReactToPrint } from 'react-to-print';
import { toast } from 'react-toastify';
import SearchableSelect from '@/components/SearchableSelect';
import { useTheme } from '@/context/ThemeContext';
import useFullScreen from '@/hooks/useFullScreen';

export default function PRNGenerate() {
  const { theme } = useTheme();
  const { isFullscreen, toggleFullScreen } = useFullScreen();
  const moduleRef = useRef(null);
  const isModuleFullscreen = isFullscreen && !!document.fullscreenElement && document.fullscreenElement === moduleRef.current;
  
  const [activeTab, setActiveTab] = useState('new');
  const [currentUser, setCurrentUser] = useState(null);
  const [branches, setBranches] = useState([]);
  const [products, setProducts] = useState([]);
  const [company, setCompany] = useState(null);

  // PO Selection State
  const [openPOs, setOpenPOs] = useState([]);
  const [selectedPO, setSelectedPO] = useState(null);
  const [loadingPOs, setLoadingPOs] = useState(false);

  // New PRN State
  const [branchId, setBranchId] = useState('');
  const [receiptDate, setReceiptDate] = useState(new Date().toISOString().split('T')[0]);
  const [remarks, setRemarks] = useState('');
  const [items, setItems] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  // History State
  const [prns, setPrns] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [filterStatus, setFilterStatus] = useState('');

  // ─── Init ─────────────────────────────────────────────────────
  useEffect(() => {
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    setCurrentUser(user);
    setBranchId(user.branchId?.toString() || '');
    
    api.get('/branches').then(r => setBranches(r.data)).catch(console.error);
    api.get('/company').then(r => setCompany(r.data)).catch(console.error);
    api.get('/products').then(r => setProducts(r.data)).catch(console.error);
    fetchOpenPOs(user.branchId);
  }, []);

  useEffect(() => {
    if (activeTab === 'history') fetchHistory();
  }, [activeTab, filterStatus]);

  const fetchOpenPOs = async (bId) => {
    setLoadingPOs(true);
    try {
      const { data } = await api.get('/purchase-orders', { 
        params: { branchId: bId, status: 'ORDERED' } 
      });
      const partials = await api.get('/purchase-orders', { 
        params: { branchId: bId, status: 'PARTIAL' } 
      });
      setOpenPOs([...data, ...partials.data]);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingPOs(false);
    }
  };

  const fetchHistory = async () => {
    setLoadingHistory(true);
    try {
      const { data } = await api.get('/prns', { 
        params: { branchId, status: filterStatus } 
      });
      setPrns(data);
    } catch (e) {
      console.error(e);
      toast.error('Failed to fetch history');
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleSelectPO = (poId) => {
    const po = openPOs.find(p => p.id.toString() === poId);
    if (!po) return;
    
    setSelectedPO(po);
    setItems(po.items.map(it => ({
      purchaseOrderItemId: it.id,
      productId: it.productId,
      product: it.product,
      description: it.description,
      quantity: it.quantity - it.receivedQty,
      pendingQty: it.quantity - it.receivedQty,
      grossWeight: it.grossWeight || '',
      stoneWeight: 0,
      netWeight: it.netWeight || '',
      unitCost: it.unitCost,
      totalCost: ((it.quantity - it.receivedQty) * parseFloat(it.unitCost)).toFixed(2),
      purity: it.purity
    })).filter(it => it.pendingQty > 0));
  };

  const updateItem = (piId, field, value) => {
    setItems(prev => prev.map(i => {
      if (i.purchaseOrderItemId !== piId) return i;
      const updated = { ...i, [field]: value };
      
      if (field === 'quantity' || field === 'unitCost') {
         updated.totalCost = (parseFloat(updated.quantity || 0) * parseFloat(updated.unitCost || 0)).toFixed(2);
      }
      return updated;
    }));
  };

  const totals = items.reduce((acc, i) => {
    acc.count += (parseInt(i.quantity) || 0);
    acc.amount += (parseFloat(i.totalCost) || 0);
    return acc;
  }, { count: 0, amount: 0 });

  const handleSubmit = async () => {
    if (!branchId) return toast.error('Required: Select branch');
    if (!selectedPO) return toast.error('Required: No Purchase Order selected');
    if (!selectedPO.supplierId) return toast.error('Required: Supplier information missing in PO');
    if (items.length === 0) return toast.error('Required: No items to receive');
    if (items.some(i => !i.quantity || i.quantity <= 0)) return toast.error('Validation: Quantity must be greater than zero');
    
    const totalValue = items.reduce((acc, i) => acc + (parseFloat(i.totalCost) || 0), 0);
    if (totalValue <= 0) {
        return toast.error('Validation: Receipt total value must be greater than zero');
    }

    setSubmitting(true);
    try {
      const payload = {
        purchaseOrderId: selectedPO.id,
        supplierId: selectedPO.supplierId,
        branchId: parseInt(branchId),
        receiptDate,
        remarks,
        items: items.map(i => ({
          purchaseOrderItemId: i.purchaseOrderItemId,
          productId: i.productId,
          description: i.description,
          quantity: parseInt(i.quantity),
          grossWeight: parseFloat(i.grossWeight) || null,
          stoneWeight: parseFloat(i.stoneWeight) || 0,
          netWeight: parseFloat(i.netWeight) || null,
          unitCost: parseFloat(i.unitCost) || 0,
          totalCost: parseFloat(i.totalCost) || 0,
          purity: i.purity
        }))
      };
      await api.post('/prns', payload);
      toast.success('PRN Generated successfully');
      setItems([]);
      setSelectedPO(null);
      setRemarks('');
      setActiveTab('history');
      fetchOpenPOs(branchId);
    } catch (err) {
      const errorMsg = err.response?.data?.error || 'Failed to generate PRN. Please check connection and data.';
      toast.error(errorMsg);
      console.error('Submit PRN Error:', err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div 
      ref={moduleRef}
      className={`flex flex-col ${isModuleFullscreen ? 'h-screen p-6 overflow-auto bg-white' : 'min-h-screen bg-slate-50/50'} transition-all duration-500`}
    >
      <Head>
        <title>PRN Generate | {company?.companyName || 'Jewellery ERP'}</title>
      </Head>

      {/* ── Page Header ── */}
      <div className={`bg-white border-b border-slate-200 px-6 py-4 sticky top-0 z-30 ${isModuleFullscreen ? 'rounded-t-2xl' : ''}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl flex items-center justify-center shadow-inner" style={{ backgroundColor: `${theme.primaryColor}10`, border: `1px solid ${theme.primaryColor}20` }}>
              <FiTruck size={22} style={{ color: theme.primaryColor }} />
            </div>
            <div>
              <h1 className="text-xl font-black text-slate-900 tracking-tight">PRN Generate</h1>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">Goods Receipt Note from Purchase Orders</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => toggleFullScreen(moduleRef.current)}
              className="p-3 rounded-xl border border-slate-200 text-slate-400 hover:text-primary transition-all shadow-sm"
            >
              {isModuleFullscreen ? <FiMinimize size={20} /> : <FiMaximize size={20} />}
            </button>
            <button
               onClick={() => { setActiveTab('new'); setItems([]); setSelectedPO(null); }}
               className="px-6 py-3 rounded-xl text-xs font-black uppercase tracking-wider text-white shadow-xl transition-all active:scale-95 flex items-center gap-2"
               style={{ backgroundColor: theme.primaryColor }}
            >
               <FiPlus size={16} /> New PRN
            </button>
          </div>
        </div>

        <div className="flex gap-2 mt-5">
          {[
            { key: 'new', label: 'Generate PRN', icon: FiBox },
            { key: 'history', label: 'Receipt History', icon: FiClock }
          ].map(tab => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-2.5 px-6 py-2.5 rounded-xl text-[11px] font-black uppercase tracking-widest transition-all ${activeTab === tab.key
                ? 'text-white shadow-lg'
                : 'text-slate-500 hover:bg-slate-100 hover:text-slate-700'
                }`}
              style={activeTab === tab.key ? { backgroundColor: theme.primaryColor } : {}}
            >
              <tab.icon size={14} />
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {activeTab === 'new' && (
        <div className="p-8 max-w-7xl mx-auto space-y-6 w-full animate-in fade-in slide-in-from-bottom-4 duration-700">
           {/* PO Selection Section */}
           <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 bg-white p-7 rounded-[2rem] border border-slate-200/60 shadow-xl relative overflow-hidden">
               <div className="relative">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Source Branch</label>
                  <SearchableSelect
                    options={branches.map(b => ({ value: b.id.toString(), label: b.name }))}
                    value={branchId}
                    onChange={(v) => { setBranchId(v); fetchOpenPOs(v); }}
                    placeholder="Select branch..."
                    disabled={currentUser?.role !== 'admin'}
                  />
               </div>
               <div className="relative">
                  <label className="text-[10px] font-black text-indigo-500 uppercase tracking-widest mb-2 block">Select Open PO to Receive</label>
                  <SearchableSelect
                    options={openPOs.map(p => ({ value: p.id.toString(), label: `${p.poNumber} — ${p.supplier?.name} (${p.status})` }))}
                    value={selectedPO?.id.toString() || ''}
                    onChange={handleSelectPO}
                    placeholder={loadingPOs ? "Loading POs..." : "Search Order # or Supplier..."}
                  />
               </div>
               <div className="relative">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Receipt Date</label>
                  <input 
                    type="date" 
                    className="w-full h-11 px-4 bg-slate-50/50 border-2 border-transparent hover:border-slate-100 focus:bg-white focus:border-primary/20 rounded-xl font-bold text-sm transition-all outline-none" 
                    value={receiptDate} 
                    onChange={e => setReceiptDate(e.target.value)} 
                  />
               </div>
           </div>

           {selectedPO && (
             <div className="flex items-center gap-4 animate-in fade-in slide-in-from-top-2">
                <div className="px-5 py-3 rounded-2xl bg-indigo-50 border border-indigo-100 flex-1">
                   <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                         <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center border border-indigo-200 shadow-sm">
                            <FiShoppingCart className="text-indigo-500" />
                         </div>
                         <div>
                            <p className="text-[9px] font-black text-indigo-400 uppercase tracking-[0.15em]">Sourced from Order</p>
                            <p className="text-sm font-black text-indigo-900">{selectedPO.poNumber}</p>
                         </div>
                      </div>
                      <div className="text-right">
                         <p className="text-[9px] font-black text-indigo-400 uppercase">Supplier</p>
                         <p className="text-xs font-bold text-indigo-900 uppercase">{selectedPO.supplier?.name}</p>
                      </div>
                   </div>
                </div>
             </div>
           )}

           <div className="bg-white rounded-[2.5rem] border border-slate-200/60 shadow-2xl overflow-hidden min-h-[400px] flex flex-col">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                   <thead>
                      <tr className="bg-slate-50/50 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100">
                         <th className="px-6 py-5 text-left uppercase tracking-[0.1em]">Product Description</th>
                         <th className="px-4 py-5 text-center">Pending</th>
                         <th className="px-4 py-5 text-center w-32">Receiving Qty</th>
                         <th className="px-4 py-5 text-right w-32">Gross Wt</th>
                         <th className="px-4 py-5 text-right w-32">Net Wt</th>
                         <th className="px-6 py-5 text-right w-48 uppercase tracking-[0.1em]">Line Valuation</th>
                      </tr>
                   </thead>
                   <tbody className="divide-y divide-slate-50">
                      {items.map((item) => (
                         <tr key={item.purchaseOrderItemId} className="hover:bg-slate-50/30 group transition-all">
                            <td className="px-6 py-4">
                               <div className="flex flex-col">
                                  <span className="text-slate-900 font-bold uppercase">{item.product?.name}</span>
                                  <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{item.description}</span>
                               </div>
                            </td>
                            <td className="px-4 py-4 text-center">
                               <span className="px-3 py-1 bg-amber-50 text-amber-600 rounded-full font-black text-[10px]">{item.pendingQty}</span>
                            </td>
                            <td className="px-4 py-4 text-center">
                               <input 
                                 type="number" 
                                 max={item.pendingQty}
                                 className="w-24 text-center font-black text-indigo-600 bg-indigo-50 rounded-xl py-1.5 border-2 border-transparent focus:border-indigo-200 transition-all outline-none" 
                                 value={item.quantity} 
                                 onChange={e => updateItem(item.purchaseOrderItemId, 'quantity', e.target.value)} 
                               />
                            </td>
                            <td className="px-4 py-4 text-right">
                               <input type="number" className="w-24 text-right font-bold text-slate-500 bg-transparent outline-none" value={item.grossWeight} placeholder="0.000g" onChange={e => updateItem(item.purchaseOrderItemId, 'grossWeight', e.target.value)} />
                            </td>
                            <td className="px-4 py-4 text-right font-black text-slate-800">
                               <input type="number" className="w-24 text-right font-black text-slate-800 bg-transparent outline-none" value={item.netWeight} placeholder="0.000g" onChange={e => updateItem(item.purchaseOrderItemId, 'netWeight', e.target.value)} />
                            </td>
                            <td className="px-6 py-4 text-right font-black text-slate-900 text-base">
                               ₹{parseFloat(item.totalCost || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                            </td>
                         </tr>
                      ))}
                      {items.length === 0 && (
                        <tr>
                          <td colSpan={6} className="py-28 text-center">
                             <div className="flex flex-col items-center justify-center space-y-4 opacity-20">
                                <div className="p-8 rounded-[2.5rem] bg-slate-100">
                                   <FiPackage size={56} className="text-slate-400" />
                                </div>
                                <div className="space-y-1">
                                   <p className="font-black uppercase tracking-[0.2em] text-[10px] text-slate-900">Select a Purchase Order to begin</p>
                                   <p className="text-[9px] font-bold text-slate-500">Receipts are linked to valid, open orders</p>
                                </div>
                             </div>
                          </td>
                        </tr>
                      )}
                   </tbody>
                </table>
              </div>

              <div className="mt-auto border-t border-slate-100 bg-slate-50/50 p-8 flex items-center justify-between">
                 <div className="flex gap-16">
                    <div className="space-y-1">
                       <p className="text-[10px] font-black text-slate-400 uppercase">Received Units</p>
                       <p className="text-3xl font-black text-slate-900 tracking-tighter">{totals.count}</p>
                    </div>
                    <div className="space-y-1">
                       <p className="text-[10px] font-black text-slate-400 uppercase">Total Receipt Value</p>
                       <p className="text-3xl font-black text-slate-900 tracking-tighter">₹{totals.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</p>
                    </div>
                 </div>
                 <div className="flex gap-4">
                    <button 
                      onClick={handleSubmit}
                      disabled={submitting || items.length === 0}
                      className="group px-14 py-4 rounded-[1.25rem] text-[11px] font-black uppercase tracking-[0.2em] text-white shadow-2xl transition-all hover:scale-[1.03] active:scale-95 flex items-center gap-3 disabled:opacity-50"
                      style={{ backgroundColor: theme.primaryColor, boxShadow: `0 15px 30px -8px ${theme.primaryColor}60` }}
                    >
                       {submitting ? 'Generating Note...' : <><FiCheckCircle /> Confirm & Generate PRN</>}
                    </button>
                 </div>
              </div>
           </div>
        </div>
      )}

      {activeTab === 'history' && (
        <div className="p-8 max-w-7xl mx-auto space-y-6 w-full animate-in fade-in duration-700">
           <div className="bg-white p-5 rounded-3xl border border-slate-200/60 shadow-lg flex items-center gap-6">
              <div className="flex items-center gap-2 text-slate-400">
                 <FiFilter size={18} />
                 <span className="text-[10px] font-black uppercase tracking-widest">Receipt Filter</span>
              </div>
              <div className="flex gap-2">
                 {['', 'PENDING', 'CONVERTED', 'CANCELLED'].map(s => (
                   <button 
                     key={s} 
                     onClick={() => setFilterStatus(s)}
                     className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider transition-all border-2 ${filterStatus === s ? 'bg-slate-900 border-slate-900 text-white' : 'bg-white border-slate-100 text-slate-400 hover:border-slate-300'}`}
                   >
                      {s || 'All Receipts'}
                   </button>
                 ))}
              </div>
              <button 
                onClick={fetchHistory}
                className={`ml-auto p-2.5 rounded-xl bg-slate-50 text-slate-400 hover:text-primary transition-all ${loadingHistory ? 'animate-spin' : ''}`}
              >
                 <FiRefreshCw size={18} />
              </button>
           </div>

           <div className="bg-white rounded-[2.5rem] border border-slate-200/60 shadow-xl overflow-hidden min-h-[500px]">
              <table className="w-full text-sm">
                 <thead>
                    <tr className="bg-slate-50/50 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100">
                       <th className="px-8 py-5 text-left">PRN Reference</th>
                       <th className="px-6 py-5 text-left">Supplier</th>
                       <th className="px-6 py-5 text-left">Linked PO</th>
                       <th className="px-6 py-5 text-right">Receipt Value</th>
                       <th className="px-6 py-5 text-center">Status</th>
                       <th className="px-8 py-5 text-right whitespace-nowrap">Actions</th>
                    </tr>
                 </thead>
                 <tbody className="divide-y divide-slate-50">
                    {loadingHistory ? (
                       <tr><td colSpan={6} className="py-24 text-center">
                          <div className="w-10 h-10 border-4 border-slate-200 border-t-primary rounded-full animate-spin mx-auto mb-3" style={{ borderTopColor: theme.primaryColor }}></div>
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Loading receipts...</p>
                       </td></tr>
                    ) : prns.map(p => (
                       <tr key={p.id} className="hover:bg-slate-50/50 group transition-all">
                          <td className="px-8 py-5">
                             <div className="flex flex-col">
                                <span className="font-mono font-black text-slate-900 text-xs tracking-tight">{p.prnNumber}</span>
                                <span className="text-[10px] font-bold text-slate-400 uppercase mt-0.5">{new Date(p.receiptDate).toLocaleDateString()}</span>
                             </div>
                          </td>
                          <td className="px-6 py-5">
                             <span className="font-black text-slate-700 uppercase text-xs">{p.supplier?.name}</span>
                          </td>
                          <td className="px-6 py-5 text-xs font-mono font-black text-indigo-500">{p.purchaseOrder?.poNumber || 'MANUAL'}</td>
                          <td className="px-6 py-5 text-right font-black text-slate-900">
                             ₹{parseFloat(p.totalAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </td>
                          <td className="px-6 py-5 text-center">
                             <span className={`px-4 py-1 rounded-full text-[9px] font-black uppercase tracking-widest ${
                               p.status === 'PENDING' ? 'bg-amber-100 text-amber-600' :
                               p.status === 'CONVERTED' ? 'bg-emerald-100 text-emerald-600' :
                               'bg-red-100 text-red-600'
                             }`}>
                                {p.status}
                             </span>
                          </td>
                          <td className="px-8 py-5 text-right">
                             <div className="flex items-center justify-end gap-1.5 grayscale group-hover:grayscale-0 transition-all">
                                <button className="p-2.5 rounded-xl bg-slate-50 text-slate-400 hover:text-primary hover:bg-slate-100 transition-all border border-transparent hover:border-slate-200">
                                   <FiEye size={17} />
                                </button>
                                <button className="p-2.5 rounded-xl bg-slate-50 text-slate-400 hover:text-black transition-all">
                                   <FiPrinter size={17} />
                                </button>
                             </div>
                          </td>
                       </tr>
                    ))}
                 </tbody>
              </table>
           </div>
        </div>
      )}
    </div>
  );
}
