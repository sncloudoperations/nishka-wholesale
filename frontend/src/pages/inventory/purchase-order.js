import { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import api from '@/lib/api';
import {
  FiPlus, FiTrash2, FiSend, FiPrinter, FiSearch, FiLayers, FiChevronDown,
  FiChevronRight, FiCheck, FiX, FiAlertTriangle, FiClock, FiPackage,
  FiFilter, FiRefreshCw, FiDownload, FiEye, FiMaximize, FiMinimize, FiArrowRight, FiUser, FiArrowDownLeft, FiShoppingCart, FiClock as FiClockIcon
} from 'react-icons/fi';
import { useReactToPrint } from 'react-to-print';
import { toast } from 'react-toastify';
import SearchableSelect from '@/components/SearchableSelect';
import { useTheme } from '@/context/ThemeContext';
import useFullScreen from '@/hooks/useFullScreen';

export default function PurchaseOrder() {
  const { theme } = useTheme();
  const { isFullscreen, toggleFullScreen } = useFullScreen();
  const moduleRef = useRef(null);
  const isModuleFullscreen = isFullscreen && !!document.fullscreenElement && document.fullscreenElement === moduleRef.current;
  
  const [activeTab, setActiveTab] = useState('new');
  const [currentUser, setCurrentUser] = useState(null);
  const [branches, setBranches] = useState([]);
  const [company, setCompany] = useState(null);
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);

  // New PO State
  const [branchId, setBranchId] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [orderDate, setOrderDate] = useState(new Date().toISOString().split('T')[0]);
  const [expectedDate, setExpectedDate] = useState('');
  const [remarks, setRemarks] = useState('');
  const [items, setItems] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  // History State
  const [purchaseOrders, setPurchaseOrders] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [filterStatus, setFilterStatus] = useState('');
  const [selectedForView, setSelectedForView] = useState(null);

  const printRef = useRef(null);
  const handlePrint = useReactToPrint({ contentRef: printRef });

  // ─── Init ─────────────────────────────────────────────────────
  useEffect(() => {
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    setCurrentUser(user);
    setBranchId(user.branchId?.toString() || '');
    
    api.get('/branches').then(r => setBranches(r.data)).catch(console.error);
    api.get('/company').then(r => setCompany(r.data)).catch(console.error);
    api.get('/suppliers', { params: { approvalStatus: 'Approved' } })
       .then(r => setSuppliers(r.data.map(s => ({ value: s.id.toString(), label: `${s.name} - ${s.phone || ''}` }))))
       .catch(console.error);
    api.get('/products').then(r => setProducts(r.data)).catch(console.error);
  }, []);

  useEffect(() => {
    if (activeTab === 'history') fetchHistory();
  }, [activeTab, filterStatus]);

  const fetchHistory = async () => {
    setLoadingHistory(true);
    try {
      const { data } = await api.get('/purchase-orders', { 
        params: { branchId, status: filterStatus } 
      });
      setPurchaseOrders(data);
    } catch (e) {
      console.error(e);
      toast.error('Failed to fetch history');
    } finally {
      setLoadingHistory(false);
    }
  };

  // ─── Item Management ──────────────────────────────────────────
  const addNewItem = () => {
    const newItem = {
      id: Date.now(),
      productId: '',
      description: '',
      quantity: 1,
      grossWeight: '',
      netWeight: '',
      unitCost: '',
      totalCost: 0,
      purity: ''
    };
    setItems([...items, newItem]);
  };

  const removeItem = (id) => setItems(prev => prev.filter(i => i.id !== id));

  const updateItem = (id, field, value) => {
    setItems(prev => prev.map(i => {
      if (i.id !== id) return i;
      const updated = { ...i, [field]: value };
      
      if (field === 'productId') {
        const prod = products.find(p => p.id.toString() === value);
        if (prod) {
          updated.description = prod.name;
          updated.purity = prod.purity || '';
          updated.unitCost = prod.costPrice || prod.price || '';
          updated.grossWeight = prod.grossWeight || '';
          updated.netWeight = prod.netWeight || '';
        }
      }
      
      if (field === 'quantity' || field === 'unitCost' || field === 'productId') {
         const qty = parseInt(updated.quantity) || 0;
         const rate = parseFloat(updated.unitCost) || 0;
         updated.totalCost = (qty * rate).toFixed(2);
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
    if (!branchId) return toast.error('Select branch');
    if (!supplierId) return toast.error('Select supplier');
    if (items.length === 0) return toast.error('Add items');
    if (items.some(i => !i.productId || !i.quantity)) return toast.error('Please complete item details');

    setSubmitting(true);
    try {
      const payload = {
        branchId: parseInt(branchId),
        supplierId: parseInt(supplierId),
        orderDate,
        expectedDate,
        remarks,
        items: items.map(i => ({
          productId: parseInt(i.productId),
          description: i.description,
          quantity: parseInt(i.quantity),
          grossWeight: parseFloat(i.grossWeight) || null,
          netWeight: parseFloat(i.netWeight) || null,
          unitCost: parseFloat(i.unitCost) || 0,
          totalCost: parseFloat(i.totalCost) || 0,
          purity: i.purity
        }))
      };
      await api.post('/purchase-orders', payload);
      toast.success('Purchase Order created successfully');
      setItems([]);
      setSupplierId('');
      setRemarks('');
      setExpectedDate('');
      setActiveTab('history');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to create PO');
    } finally {
      setSubmitting(false);
    }
  };

  const updateStatus = async (id, newStatus) => {
    try {
      await api.put(`/purchase-orders/${id}/status`, { status: newStatus });
      toast.success(`PO status updated to ${newStatus}`);
      fetchHistory();
      if (selectedForView?.id === id) setSelectedForView(prev => ({ ...prev, status: newStatus }));
    } catch (e) {
      toast.error('Failed to update status');
    }
  };

  const deletePO = async (id) => {
    if (!window.confirm('Are you sure you want to delete this DRAFT PO?')) return;
    try {
      await api.delete(`/purchase-orders/${id}`);
      toast.success('PO deleted');
      fetchHistory();
    } catch (e) {
      toast.error(e.response?.data?.error || 'Deletion failed');
    }
  };

  return (
    <div 
      ref={moduleRef}
      className={`flex flex-col ${isModuleFullscreen ? 'h-screen p-6 overflow-auto bg-white' : 'min-h-screen bg-slate-50/50'} transition-all duration-500`}
    >
      <Head>
        <title>Purchase Order | {company?.companyName || 'Jewellery ERP'}</title>
      </Head>

      {/* ── Page Header ── */}
      <div className={`bg-white border-b border-slate-200 px-6 py-4 sticky top-0 z-30 ${isModuleFullscreen ? 'rounded-t-2xl' : ''}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl flex items-center justify-center shadow-inner" style={{ backgroundColor: `${theme.primaryColor}10`, border: `1px solid ${theme.primaryColor}20` }}>
              <FiShoppingCart size={22} style={{ color: theme.primaryColor }} />
            </div>
            <div>
              <h1 className="text-xl font-black text-slate-900 tracking-tight">Purchase Order</h1>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">Inventory Procurement Workflow</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => toggleFullScreen(moduleRef.current)}
              className="p-3 rounded-xl border border-slate-200 text-slate-400 hover:text-primary transition-all shadow-sm hover:bg-slate-50"
            >
              {isModuleFullscreen ? <FiMinimize size={20} /> : <FiMaximize size={20} />}
            </button>
            <button
               onClick={() => { setActiveTab('new'); setItems([]); setSupplierId(''); }}
               className="px-6 py-3 rounded-xl text-xs font-black uppercase tracking-wider text-white shadow-xl transition-all active:scale-95 flex items-center gap-2"
               style={{ backgroundColor: theme.primaryColor, boxShadow: `0 10px 20px -5px ${theme.primaryColor}50` }}
            >
               <FiPlus size={16} /> New PO
            </button>
          </div>
        </div>

        <div className="flex gap-2 mt-5">
          {[
            { key: 'new', label: 'Create Order', icon: FiPlus },
            { key: 'history', label: 'Order History', icon: FiClockIcon }
          ].map(tab => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-2.5 px-6 py-2.5 rounded-xl text-[11px] font-black uppercase tracking-widest transition-all ${activeTab === tab.key
                ? 'text-white shadow-lg'
                : 'text-slate-500 hover:bg-slate-100 hover:text-slate-700'
                }`}
              style={activeTab === tab.key ? { backgroundColor: theme.primaryColor, transform: 'translateY(-2px)' } : {}}
            >
              <tab.icon size={14} />
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {activeTab === 'new' && (
        <div className="p-8 max-w-7xl mx-auto space-y-6 w-full animate-in fade-in slide-in-from-bottom-4 duration-700">
           {/* Form Header Section */}
           <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 bg-white p-7 rounded-[2rem] border border-slate-200/60 shadow-xl shadow-slate-200/40 relative overflow-hidden">
               <div className="absolute top-0 right-0 w-32 h-32 bg-slate-50 rounded-full -mr-16 -mt-16 opacity-50"></div>
               <div className="relative">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Source Branch</label>
                  <SearchableSelect
                    options={branches.map(b => ({ value: b.id.toString(), label: b.name }))}
                    value={branchId}
                    onChange={setBranchId}
                    placeholder="Select branch..."
                    disabled={currentUser?.role !== 'admin'}
                  />
               </div>
               <div className="relative">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Select Supplier</label>
                  <SearchableSelect
                    options={suppliers}
                    value={supplierId}
                    onChange={setSupplierId}
                    placeholder="Search supplier..."
                  />
               </div>
               <div className="relative">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Order Date</label>
                  <input 
                    type="date" 
                    className="w-full h-11 px-4 bg-slate-50/50 border-2 border-transparent hover:border-slate-100 focus:bg-white focus:border-primary/20 rounded-xl font-bold text-sm transition-all outline-none" 
                    value={orderDate} 
                    onChange={e => setOrderDate(e.target.value)} 
                  />
               </div>
               <div className="relative">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block text-amber-500">Expected Receipt</label>
                  <input 
                    type="date" 
                    className="w-full h-11 px-4 bg-amber-50/30 border-2 border-transparent hover:border-amber-100 focus:bg-white focus:border-amber-500/20 rounded-xl font-bold text-sm transition-all outline-none text-amber-900" 
                    value={expectedDate} 
                    onChange={e => setExpectedDate(e.target.value)} 
                  />
               </div>
               <div className="lg:col-span-4 relative">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Internal Remarks / Special Instructions</label>
                  <input 
                    type="text" 
                    className="w-full h-11 px-4 bg-slate-50/50 border-2 border-transparent hover:border-slate-100 focus:bg-white focus:border-primary/20 rounded-xl text-sm transition-all outline-none" 
                    placeholder="Enter any additional details for this procurement order..." 
                    value={remarks} 
                    onChange={e => setRemarks(e.target.value)} 
                  />
               </div>
           </div>

           <div className="flex justify-between items-center px-2">
              <h2 className="text-sm font-black text-slate-800 uppercase tracking-tight flex items-center gap-2">
                 <div className="w-1.5 h-4 bg-primary rounded-full" style={{ backgroundColor: theme.primaryColor }}></div>
                 Items list ({items.length})
              </h2>
              <button 
                onClick={addNewItem}
                className="group px-6 py-3 rounded-2xl bg-white border-2 border-slate-100 text-slate-500 hover:border-primary hover:text-primary transition-all shadow-sm flex items-center gap-2 font-black uppercase text-[10px] tracking-widest"
              >
                 <FiPlus className="group-hover:rotate-90 transition-transform duration-500" /> Add Product to order
              </button>
           </div>

           <div className="bg-white rounded-[2.5rem] border border-slate-200/60 shadow-2xl shadow-slate-200/50 overflow-hidden min-h-[450px] flex flex-col border-b-8" style={{ borderBottomColor: theme.primaryColor }}>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                   <thead>
                      <tr className="bg-slate-50/50 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100">
                         <th className="px-6 py-5 text-left w-64 uppercase tracking-[0.2em]">Product / SKU</th>
                         <th className="px-4 py-5 text-center">Purity</th>
                         <th className="px-4 py-5 text-center w-28">Quantity</th>
                         <th className="px-4 py-5 text-right w-32">Avg Gross</th>
                         <th className="px-4 py-5 text-right w-32">Avg Net</th>
                         <th className="px-4 py-5 text-right w-40">Est. Unit Cost</th>
                         <th className="px-6 py-5 text-right w-48 uppercase tracking-[0.2em]">Total Est.</th>
                         <th className="px-4 py-5 text-center w-20"></th>
                      </tr>
                   </thead>
                   <tbody className="divide-y divide-slate-50">
                      {items.map((item, idx) => (
                         <tr key={item.id} className="hover:bg-slate-50/30 group transition-all animate-in slide-in-from-left-4 fade-in duration-300" style={{ animationDelay: `${idx * 50}ms` }}>
                            <td className="px-4 py-4">
                               <SearchableSelect
                                 options={products.map(p => ({ value: p.id.toString(), label: `${p.name} (${p.sku || 'No SKU'})` }))}
                                 value={item.productId}
                                 onChange={v => updateItem(item.id, 'productId', v)}
                                 placeholder="Select Product..."
                                 className="border-none shadow-none bg-transparent"
                               />
                            </td>
                            <td className="px-2 py-4 text-center">
                               <input 
                                 className="w-full text-center py-1 rounded-lg bg-slate-50 border-none font-bold text-slate-500 text-xs uppercase"
                                 value={item.purity}
                                 onChange={e => updateItem(item.id, 'purity', e.target.value)}
                                 placeholder="Karats"
                               />
                            </td>
                            <td className="px-2 py-4 text-center">
                               <input type="number" className="w-20 text-center font-black text-slate-900 border-2 border-transparent focus:border-primary/20 bg-slate-50/50 rounded-lg py-1 transition-all" value={item.quantity} onChange={e => updateItem(item.id, 'quantity', e.target.value)} />
                            </td>
                            <td className="px-2 py-4 text-right">
                               <input type="number" className="w-24 text-right font-bold text-slate-500 bg-transparent outline-none" value={item.grossWeight} placeholder="0.000g" onChange={e => updateItem(item.id, 'grossWeight', e.target.value)} />
                            </td>
                            <td className="px-2 py-4 text-right font-black text-slate-800">
                               <input type="number" className="w-24 text-right font-black text-slate-800 bg-transparent outline-none" value={item.netWeight} placeholder="0.000g" onChange={e => updateItem(item.id, 'netWeight', e.target.value)} />
                            </td>
                            <td className="px-2 py-4 text-right">
                               <div className="flex items-center justify-end gap-1 font-bold text-slate-500">
                                 <span>₹</span>
                                 <input type="number" className="w-32 text-right bg-transparent outline-none" value={item.unitCost} onChange={e => updateItem(item.id, 'unitCost', e.target.value)} />
                               </div>
                            </td>
                            <td className="px-6 py-4 text-right font-black text-slate-900 text-base">
                               ₹{parseFloat(item.totalCost || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                            </td>
                            <td className="px-4 py-4 text-center">
                               <button onClick={() => removeItem(item.id)} className="w-9 h-9 flex items-center justify-center text-red-300 hover:text-white hover:bg-red-500 rounded-xl transition-all opacity-0 group-hover:opacity-100 shadow-sm">
                                  <FiTrash2 size={16} />
                               </button>
                            </td>
                         </tr>
                      ))}
                      {items.length === 0 && (
                        <tr>
                          <td colSpan={8} className="py-28 text-center">
                             <div className="flex flex-col items-center justify-center space-y-4 opacity-20">
                                <div className="p-8 rounded-[2.5rem] bg-slate-100">
                                   <FiShoppingCart size={64} className="text-slate-400" />
                                </div>
                                <div className="space-y-1">
                                   <p className="font-black uppercase tracking-[0.3em] text-[11px] text-slate-900">Your order is empty</p>
                                   <p className="text-[10px] font-bold text-slate-500">Add products above to start creating this Purchase Order</p>
                                </div>
                             </div>
                          </td>
                        </tr>
                      )}
                   </tbody>
                </table>
              </div>

              <div className="mt-auto border-t border-slate-100 bg-slate-50/30 p-8 flex items-center justify-between">
                 <div className="flex gap-16">
                    <div className="space-y-1">
                       <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Total Items</p>
                       <p className="text-3xl font-black text-slate-900 tracking-tighter">{totals.count.toLocaleString()}</p>
                    </div>
                    <div className="space-y-1 relative">
                       <div className="absolute left-0 -ml-8 top-1/2 -translate-y-1/2 w-1.5 h-8 bg-slate-200 rounded-full"></div>
                       <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Est. Order Value</p>
                       <p className="text-3xl font-black text-emerald-600 tracking-tighter">₹{totals.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</p>
                    </div>
                 </div>
                 <div className="flex gap-4">
                    <button 
                      onClick={() => { setItems([]); setSupplierId(''); }}
                      className="px-8 py-4 rounded-2xl text-[11px] font-black uppercase tracking-widest text-slate-400 hover:bg-white hover:text-red-500 transition-all active:scale-95"
                    >
                       Clear form
                    </button>
                    <button 
                      onClick={handleSubmit}
                      disabled={submitting}
                      className="group px-14 py-4 rounded-[1.25rem] text-[11px] font-black uppercase tracking-[0.2em] text-white shadow-2xl transition-all hover:scale-[1.03] active:scale-95 flex items-center gap-3 disabled:opacity-50"
                      style={{ backgroundColor: theme.primaryColor, boxShadow: `0 20px 40px -10px ${theme.primaryColor}60` }}
                    >
                       {submitting ? 'Generating PO...' : <><FiSend className="group-hover:translate-x-1 transition-transform" /> Create & Save DRAFT PO</>}
                    </button>
                 </div>
              </div>
           </div>
        </div>
      )}

      {activeTab === 'history' && (
        <div className="p-8 max-w-7xl mx-auto space-y-6 w-full animate-in fade-in duration-700">
           {/* Filters */}
           <div className="bg-white p-5 rounded-3xl border border-slate-200/60 shadow-lg flex items-center gap-6">
              <div className="flex items-center gap-2 text-slate-400">
                 <FiFilter size={18} />
                 <span className="text-[10px] font-black uppercase tracking-widest">Quick Filters</span>
              </div>
              <div className="flex gap-2">
                 {['', 'DRAFT', 'ORDERED', 'PARTIAL', 'COMPLETED', 'CANCELLED'].map(s => (
                   <button 
                     key={s} 
                     onClick={() => setFilterStatus(s)}
                     className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider transition-all border-2 ${filterStatus === s ? 'bg-slate-900 border-slate-900 text-white' : 'bg-white border-slate-100 text-slate-400 hover:border-slate-300'}`}
                   >
                      {s || 'All Orders'}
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
                       <th className="px-8 py-5 text-left">Order Reference</th>
                       <th className="px-6 py-5 text-left">Supplier / Party</th>
                       <th className="px-6 py-5 text-left">Branch</th>
                       <th className="px-6 py-5 text-center">Items</th>
                       <th className="px-6 py-5 text-right">Value</th>
                       <th className="px-6 py-5 text-center">Status</th>
                       <th className="px-8 py-5 text-right whitespace-nowrap">Actions</th>
                    </tr>
                 </thead>
                 <tbody className="divide-y divide-slate-50">
                    {loadingHistory ? (
                       <tr><td colSpan={7} className="py-24 text-center">
                          <div className="flex flex-col items-center gap-3">
                             <div className="w-10 h-10 border-4 border-slate-200 border-t-primary rounded-full animate-spin" style={{ borderTopColor: theme.primaryColor }}></div>
                             <p className="text-xs font-black text-slate-400 tracking-widest uppercase">Fetching history...</p>
                          </div>
                       </td></tr>
                    ) : purchaseOrders.length === 0 ? (
                       <tr><td colSpan={7} className="py-32 text-center text-slate-400">
                          <FiShoppingCart size={48} className="mx-auto mb-4 opacity-10" />
                          <p className="text-sm font-black uppercase tracking-widest opacity-30">No Procurement records found</p>
                       </td></tr>
                    ) : purchaseOrders.map(p => (
                       <tr key={p.id} className="hover:bg-slate-50/50 group transition-all">
                          <td className="px-8 py-5">
                             <div className="flex flex-col">
                                <span className="font-mono font-black text-slate-900 text-xs tracking-tight">{p.poNumber}</span>
                                <span className="text-[10px] font-bold text-slate-400 uppercase mt-0.5">{new Date(p.orderDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                             </div>
                          </td>
                          <td className="px-6 py-5">
                             <div className="flex items-center gap-2">
                                <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center font-black text-[10px] text-slate-500">{p.supplier?.name?.[0]}</div>
                                <span className="font-black text-slate-700 uppercase text-xs">{p.supplier?.name}</span>
                             </div>
                          </td>
                          <td className="px-6 py-5 text-xs font-bold text-slate-500 uppercase">{p.branch?.name}</td>
                          <td className="px-6 py-5 text-center font-black text-slate-800 text-xs">
                             <span className="px-2.5 py-1 rounded-full bg-slate-100">{p.items?.length || 0}</span>
                          </td>
                          <td className="px-6 py-5 text-right font-black text-slate-900">
                             ₹{parseFloat(p.totalAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </td>
                          <td className="px-6 py-5 text-center">
                             <span className={`px-4 py-1 rounded-full text-[9px] font-black uppercase tracking-widest ${
                               p.status === 'DRAFT' ? 'bg-slate-100 text-slate-500' :
                               p.status === 'ORDERED' ? 'bg-blue-100 text-blue-600' :
                               p.status === 'PARTIAL' ? 'bg-amber-100 text-amber-600' :
                               p.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-600' :
                               'bg-red-100 text-red-600'
                             }`}>
                                {p.status}
                             </span>
                          </td>
                          <td className="px-8 py-5 text-right">
                             <div className="flex items-center justify-end gap-1.5 grayscale group-hover:grayscale-0 transition-all">
                                <button onClick={() => setSelectedForView(p)} className="p-2.5 rounded-xl bg-slate-50 text-slate-400 hover:text-primary hover:bg-slate-100 transition-all border border-transparent hover:border-slate-200">
                                   <FiEye size={17} />
                                </button>
                                {p.status === 'DRAFT' && (
                                  <>
                                    <button onClick={() => updateStatus(p.id, 'ORDERED')} className="p-2.5 rounded-xl bg-blue-50 text-blue-500 hover:bg-blue-500 hover:text-white transition-all border border-blue-100 shadow-sm" title="Mark as Ordered">
                                       <FiSend size={17} />
                                    </button>
                                    <button onClick={() => deletePO(p.id)} className="p-2.5 rounded-xl bg-red-50 text-red-400 hover:bg-red-500 hover:text-white transition-all border border-red-100 shadow-sm">
                                       <FiTrash2 size={17} />
                                    </button>
                                  </>
                                )}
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

      {/* PO Detail Modal Overlay */}
      {selectedForView && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6">
           <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-[10px] animate-in fade-in" onClick={() => setSelectedForView(null)}></div>
           <div className="relative bg-white w-full max-w-4xl rounded-[2.5rem] shadow-[0_40px_100px_-20px_rgba(15,23,42,0.5)] overflow-hidden flex flex-col md:max-h-[85vh] animate-in zoom-in-95 duration-500 border border-white/50">
              <div className="p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                 <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 flex items-center justify-center shadow-sm">
                       <FiShoppingCart size={24} style={{ color: theme.primaryColor }} />
                    </div>
                    <div>
                       <h3 className="text-lg font-black text-slate-900 tracking-tight">{selectedForView.poNumber}</h3>
                       <div className="flex items-center gap-2 mt-0.5">
                          <span className={`text-[9px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full ${
                             selectedForView.status === 'DRAFT' ? 'bg-slate-200 text-slate-600' :
                             selectedForView.status === 'ORDERED' ? 'bg-blue-100 text-blue-600' :
                             selectedForView.status === 'PARTIAL' ? 'bg-amber-100 text-amber-600' :
                             selectedForView.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-600' :
                             'bg-red-100 text-red-600'
                          }`}>
                             {selectedForView.status}
                          </span>
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{new Date(selectedForView.orderDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' })}</span>
                       </div>
                    </div>
                 </div>
                 <button onClick={() => setSelectedForView(null)} className="p-3 rounded-2xl bg-white text-slate-400 hover:text-slate-900 transition-all shadow-sm">
                    <FiX size={20} />
                 </button>
              </div>

              <div className="p-8 overflow-y-auto space-y-8 bg-slate-50/20 flex-1">
                 <div className="grid grid-cols-2 gap-12">
                    <div className="space-y-4">
                       <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Supplier Details</h4>
                       <div className="p-5 bg-white rounded-3xl border border-slate-100 shadow-sm flex flex-col gap-2">
                          <span className="text-sm font-black text-slate-900 uppercase">{selectedForView.supplier?.name}</span>
                          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">{selectedForView.supplier?.address || 'No Address provided'}</span>
                          <span className="text-xs font-black text-slate-400 mt-2">GSTIN: {selectedForView.supplier?.gstNumber || 'URD'}</span>
                       </div>
                    </div>
                    <div className="space-y-4">
                       <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Order Context</h4>
                       <div className="p-5 bg-white rounded-3xl border border-slate-100 shadow-sm grid grid-cols-2 gap-4">
                          <div className="flex flex-col gap-1">
                             <span className="text-[9px] font-black uppercase text-slate-300">Target Branch</span>
                             <span className="text-xs font-bold text-slate-700 uppercase">{selectedForView.branch?.name}</span>
                          </div>
                          <div className="flex flex-col gap-1">
                             <span className="text-[9px] font-black uppercase text-slate-300">Expected Reception</span>
                             <span className="text-xs font-bold text-amber-600 uppercase italic">{selectedForView.expectedDate ? new Date(selectedForView.expectedDate).toLocaleDateString() : '—'}</span>
                          </div>
                       </div>
                    </div>
                 </div>

                 <div className="space-y-4">
                    <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Line Items ({selectedForView.items?.length})</h4>
                    <div className="bg-white rounded-[2rem] border border-slate-100 overflow-hidden shadow-sm">
                       <table className="w-full text-xs">
                          <thead>
                             <tr className="bg-slate-50/50 text-slate-400 font-black border-b border-slate-100">
                                <th className="px-6 py-4 text-left">Product / SKU</th>
                                <th className="px-6 py-4 text-center">Qty</th>
                                <th className="px-6 py-4 text-center">Net Wt</th>
                                <th className="px-6 py-4 text-right">Unit Rate</th>
                                <th className="px-6 py-4 text-right">Total Est</th>
                                <th className="px-6 py-4 text-center">Received</th>
                             </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-50">
                             {selectedForView.items?.map(it => (
                               <tr key={it.id} className="text-slate-700 font-bold">
                                  <td className="px-6 py-4">
                                     <div className="flex flex-col">
                                        <span className="text-slate-900 uppercase">{it.product?.name}</span>
                                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest mt-0.5">{it.product?.sku || 'NO SKU'}</span>
                                     </div>
                                  </td>
                                  <td className="px-6 py-4 text-center">{it.quantity}</td>
                                  <td className="px-6 py-4 text-center">{parseFloat(it.netWeight || 0).toFixed(3)}g</td>
                                  <td className="px-6 py-4 text-right">₹{parseFloat(it.unitCost).toLocaleString()}</td>
                                  <td className="px-6 py-4 text-right font-black text-slate-900">₹{parseFloat(it.totalCost).toLocaleString()}</td>
                                  <td className="px-6 py-4 text-center">
                                     <span className={`px-2 py-0.5 rounded-full font-black text-[10px] ${it.receivedQty >= it.quantity ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-100 text-slate-400'}`}>
                                        {it.receivedQty} / {it.quantity}
                                     </span>
                                  </td>
                               </tr>
                             ))}
                          </tbody>
                       </table>
                    </div>
                 </div>

                 {selectedForView.remarks && (
                    <div className="space-y-2">
                       <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Order Notes</h4>
                       <p className="p-5 bg-amber-50/50 border border-amber-100/50 rounded-2xl text-[11px] font-bold text-amber-900 italic leading-relaxed">
                          " {selectedForView.remarks} "
                       </p>
                    </div>
                 )}
              </div>

              <div className="p-8 border-t border-slate-100 bg-slate-50/80 flex items-center justify-between">
                 <div>
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">Total Order Valuation</span>
                    <span className="text-3xl font-black text-emerald-600 tracking-tighter">₹{parseFloat(selectedForView.totalAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                 </div>
                 <div className="flex gap-3">
                    {selectedForView.status === 'DRAFT' && (
                       <button 
                         onClick={() => updateStatus(selectedForView.id, 'ORDERED')} 
                         className="px-8 py-3.5 rounded-2xl bg-blue-500 text-white font-black text-xs uppercase tracking-widest shadow-xl shadow-blue-500/20 active:scale-95 transition-all"
                       >
                          Finalize & Order
                       </button>
                    )}
                    <button className="px-8 py-3.5 rounded-2xl bg-white border border-slate-200 text-slate-400 font-black text-xs uppercase tracking-widest hover:bg-slate-50 transition-all flex items-center gap-2">
                       <FiPrinter size={15} /> Print PDF
                    </button>
                 </div>
              </div>
           </div>
        </div>
      )}
    </div>
  );
}
