import { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import api from '@/lib/api';
import {
  FiPlus, FiTrash2, FiSend, FiPrinter, FiSearch, FiLayers, FiChevronDown,
  FiChevronRight, FiCheck, FiX, FiAlertTriangle, FiClock, FiPackage,
  FiFilter, FiRefreshCw, FiDownload, FiEye, FiMaximize, FiMinimize, FiArrowRight, FiUser, FiArrowDownLeft
} from 'react-icons/fi';
import { FaBarcode } from 'react-icons/fa';
import { useReactToPrint } from 'react-to-print';
import { toast } from 'react-toastify';
import SearchableSelect from '@/components/SearchableSelect';
import { useTheme } from '@/context/ThemeContext';
import useFullScreen from '@/hooks/useFullScreen';

export default function OldGoldPurchase() {
  const { theme } = useTheme();
  const { isFullscreen, toggleFullScreen } = useFullScreen();
  const moduleRef = useRef(null);
  const isModuleFullscreen = isFullscreen && !!document.fullscreenElement && document.fullscreenElement === moduleRef.current;
  
  const [activeTab, setActiveTab] = useState('new');
  const [currentUser, setCurrentUser] = useState(null);
  const [branches, setBranches] = useState([]);
  const [company, setCompany] = useState(null);
  const [categories, setCategories] = useState([]);
  const [customers, setCustomers] = useState([]);

  // New Purchase State
  const [branchId, setBranchId] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().split('T')[0]);
  const [remarks, setRemarks] = useState('');
  const [items, setItems] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  // History State
  const [purchases, setPurchases] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [selectedForPrint, setSelectedForPrint] = useState(null);

  const printRef = useRef(null);
  const handlePrint = useReactToPrint({ contentRef: printRef });

  // ─── Init ─────────────────────────────────────────────────────
  useEffect(() => {
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    setCurrentUser(user);
    setBranchId(user.branchId?.toString() || '');
    
    api.get('/branches').then(r => setBranches(r.data)).catch(console.error);
    api.get('/company').then(r => setCompany(r.data)).catch(console.error);
    api.get('/categories').then(r => setCategories(r.data)).catch(console.error);
    api.get('/customers').then(r => setCustomers(r.data.map(c => ({ value: c.id.toString(), label: `${c.name} - ${c.phone || ''}` })))).catch(console.error);
  }, []);

  useEffect(() => {
    if (activeTab === 'history') fetchHistory();
  }, [activeTab]);

  const fetchHistory = async () => {
    setLoadingHistory(true);
    try {
      const { data } = await api.get('/old-gold', { params: { branchId } });
      setPurchases(data);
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
      description: '',
      categoryId: '',
      grossWeight: '',
      stoneWeight: '0',
      netWeight: '',
      touch: '92',
      rate: '',
      amount: ''
    };
    setItems([...items, newItem]);
  };

  const removeItem = (id) => setItems(prev => prev.filter(i => i.id !== id));

  const updateItem = (id, field, value) => {
    setItems(prev => prev.map(i => {
      if (i.id !== id) return i;
      const updated = { ...i, [field]: value };
      
      if (field === 'grossWeight' || field === 'stoneWeight') {
        updated.netWeight = (parseFloat(updated.grossWeight || 0) - parseFloat(updated.stoneWeight || 0)).toFixed(3);
      }
      
      if (field === 'netWeight' || field === 'rate' || field === 'grossWeight' || field === 'stoneWeight') {
         updated.amount = (parseFloat(updated.netWeight || 0) * parseFloat(updated.rate || 0)).toFixed(2);
      }
      
      return updated;
    }));
  };

  const totals = items.reduce((acc, i) => {
    acc.count++;
    acc.gw += parseFloat(i.grossWeight || 0);
    acc.nw += parseFloat(i.netWeight || 0);
    acc.amount += parseFloat(i.amount || 0);
    return acc;
  }, { count: 0, gw: 0, nw: 0, amount: 0 });

  const handleSubmit = async () => {
    if (!branchId) return toast.error('Select branch');
    if (items.length === 0) return toast.error('Add items');
    if (items.some(i => !i.categoryId || !i.netWeight || !i.amount)) return toast.error('Please complete item details');

    setSubmitting(true);
    try {
      const payload = {
        branchId: parseInt(branchId),
        customerId: customerId ? parseInt(customerId) : null,
        purchaseDate,
        remarks,
        items: items.map(i => ({
          description: i.description,
          categoryId: parseInt(i.categoryId),
          grossWeight: parseFloat(i.grossWeight),
          stoneWeight: parseFloat(i.stoneWeight),
          netWeight: parseFloat(i.netWeight),
          touch: parseFloat(i.touch),
          rate: parseFloat(i.rate),
          amount: parseFloat(i.amount)
        }))
      };
      await api.post('/old-gold', payload);
      toast.success('Old Gold Purchase saved');
      setItems([]);
      setCustomerId('');
      setRemarks('');
      setActiveTab('history');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to save');
    } finally {
      setSubmitting(false);
    }
  };

  const triggerPrint = (p) => {
    setSelectedForPrint(p);
    setTimeout(() => handlePrint(), 300);
  };

  return (
    <div 
      ref={moduleRef}
      className={`flex flex-col ${isModuleFullscreen ? 'h-screen p-6 overflow-auto bg-white' : 'min-h-screen bg-slate-50/50'} transition-all duration-500`}
    >
      <Head>
        <title>Old Gold Purchase | {company?.companyName || 'Jewellery ERP'}</title>
      </Head>

      {/* ── Page Header ── */}
      <div className={`bg-white border-b border-slate-200 px-6 py-4 sticky top-0 z-30 ${isModuleFullscreen ? 'rounded-t-2xl' : ''}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ backgroundColor: `${theme.primaryColor}15` }}>
              <FiArrowDownLeft size={20} style={{ color: theme.primaryColor }} />
            </div>
            <div>
              <h1 className="text-lg font-black text-slate-800 tracking-tight">Old Gold Purchase</h1>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Inventory Inward from Customer</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => toggleFullScreen(moduleRef.current)}
              className="p-2.5 rounded-xl border border-slate-200 text-slate-400 hover:text-primary transition-all shadow-sm"
            >
              {isModuleFullscreen ? <FiMinimize size={18} /> : <FiMaximize size={18} />}
            </button>
            <button
               onClick={() => { setActiveTab('new'); setItems([]); setCustomerId(''); }}
               className="px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider text-white shadow-lg transition-all active:scale-95"
               style={{ backgroundColor: theme.primaryColor }}
            >
               + New Purchase
            </button>
          </div>
        </div>

        <div className="flex gap-1 mt-4">
          {[
            { key: 'new', label: 'New Purchase', icon: FiPlus },
            { key: 'history', label: 'Purchase History', icon: FiClock }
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

      {activeTab === 'new' && (
        <div className="p-6 max-w-7xl mx-auto space-y-5 w-full">
           <div className="grid grid-cols-1 md:grid-cols-4 gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm animate-in fade-in slide-in-from-top-4 duration-500">
               <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 block">Branch</label>
                  <SearchableSelect
                    options={branches.map(b => ({ value: b.id.toString(), label: b.name }))}
                    value={branchId}
                    onChange={setBranchId}
                    placeholder="Select branch..."
                    disabled={currentUser?.role !== 'admin'}
                  />
               </div>
               <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 block text-primary">Customer / Party</label>
                  <SearchableSelect
                    options={customers}
                    value={customerId}
                    onChange={setCustomerId}
                    placeholder="Search customer..."
                  />
               </div>
               <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 block">Date</label>
                  <input 
                    type="date" 
                    className="input w-full h-10 font-bold text-sm" 
                    value={purchaseDate} 
                    onChange={e => setPurchaseDate(e.target.value)} 
                  />
               </div>
               <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 block">Remarks</label>
                  <input 
                    type="text" 
                    className="input w-full h-10 text-sm" 
                    placeholder="Transaction notes" 
                    value={remarks} 
                    onChange={e => setRemarks(e.target.value)} 
                  />
               </div>
           </div>

           <div className="flex justify-end p-2">
              <button 
                onClick={addNewItem}
                className="btn bg-white border-2 border-slate-200 text-slate-700 hover:border-primary hover:text-primary px-6 h-12 rounded-xl flex items-center gap-2 font-black uppercase text-xs tracking-wider transition-all shadow-sm"
              >
                 <FiPlus /> Add Old Gold Item
              </button>
           </div>

           <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden min-h-[400px] flex flex-col">
              <table className="w-full text-sm">
                 <thead>
                    <tr className="bg-slate-50/80 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100">
                       <th className="px-5 py-4 text-left">Description</th>
                       <th className="px-5 py-4 text-left">Category</th>
                       <th className="px-5 py-4 text-right">Gr. Wt</th>
                       <th className="px-5 py-4 text-right">St. Wt</th>
                       <th className="px-5 py-4 text-right">Net Wt</th>
                       <th className="px-5 py-4 text-center">Touch</th>
                       <th className="px-5 py-4 text-right">Rate</th>
                       <th className="px-5 py-4 text-right">Total</th>
                       <th className="px-5 py-4 text-center">Action</th>
                    </tr>
                 </thead>
                 <tbody className="divide-y divide-slate-50">
                    {items.map(item => (
                       <tr key={item.id} className="hover:bg-slate-50/50 group transition-all">
                          <td className="px-2 py-3">
                             <input 
                               className="w-full px-3 py-1.5 rounded-lg border-2 border-transparent hover:border-slate-100 focus:bg-white focus:border-primary/30 transition-all font-bold text-slate-700 outline-none"
                               placeholder="e.g. Old Bangle"
                               value={item.description}
                               onChange={e => updateItem(item.id, 'description', e.target.value)}
                             />
                          </td>
                          <td className="px-2 py-3 min-w-[150px]">
                             <select
                               className="w-full px-2 py-1.5 rounded-lg border-2 border-transparent hover:border-slate-100 font-bold text-slate-600 outline-none"
                               value={item.categoryId}
                               onChange={e => updateItem(item.id, 'categoryId', e.target.value)}
                             >
                                <option value="">Select</option>
                                {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                             </select>
                          </td>
                          <td className="px-2 py-3 text-right">
                             <input type="number" className="w-20 text-right font-black text-slate-700 outline-none" value={item.grossWeight} onChange={e => updateItem(item.id, 'grossWeight', e.target.value)} />
                          </td>
                          <td className="px-2 py-3 text-right">
                             <input type="number" className="w-20 text-right text-slate-400 outline-none" value={item.stoneWeight} onChange={e => updateItem(item.id, 'stoneWeight', e.target.value)} />
                          </td>
                          <td className="px-2 py-3 text-right">
                             <input type="number" className="w-20 text-right font-black text-primary outline-none" value={item.netWeight} onChange={e => updateItem(item.id, 'netWeight', e.target.value)} />
                          </td>
                          <td className="px-2 py-3 text-center">
                             <input type="number" className="w-14 text-center px-1 py-1 rounded-md bg-slate-100 font-bold text-xs" value={item.touch} onChange={e => updateItem(item.id, 'touch', e.target.value)} />
                          </td>
                          <td className="px-2 py-3 text-right">
                             <input type="number" className="w-24 text-right font-bold text-slate-800 outline-none" value={item.rate} onChange={e => updateItem(item.id, 'rate', e.target.value)} />
                          </td>
                          <td className="px-5 py-3 text-right font-black text-teal-600">
                             ₹{parseFloat(item.amount || 0).toLocaleString()}
                          </td>
                          <td className="px-5 py-3 text-center">
                             <button onClick={() => removeItem(item.id)} className="p-2 text-red-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all opacity-0 group-hover:opacity-100">
                                <FiTrash2 size={16} />
                             </button>
                          </td>
                       </tr>
                    ))}
                    {items.length === 0 && (
                      <tr>
                        <td colSpan={9} className="py-20 text-center flex flex-col items-center justify-center space-y-3 opacity-30">
                           <FiPackage size={48} className="text-slate-200" />
                           <p className="font-black uppercase tracking-widest text-xs">No Items Added</p>
                        </td>
                      </tr>
                    )}
                 </tbody>
              </table>

              <div className="mt-auto border-t border-slate-100 bg-slate-50/50 p-6 flex items-center justify-between">
                 <div className="flex gap-10">
                    <div className="text-center">
                       <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Total Items</p>
                       <p className="text-lg font-black text-slate-800">{totals.count}</p>
                    </div>
                    <div className="text-center">
                       <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Net Weight</p>
                       <p className="text-lg font-black text-primary">{totals.nw.toFixed(3)}g</p>
                    </div>
                    <div className="text-center px-6 border-l border-slate-200">
                       <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Total Payable</p>
                       <p className="text-2xl font-black text-teal-600">₹{totals.amount.toLocaleString()}</p>
                    </div>
                 </div>
                 <div className="flex gap-3">
                    <button 
                      onClick={handleSubmit}
                      disabled={submitting}
                      className="px-10 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest text-white shadow-2xl transition-all hover:scale-[1.02] active:scale-95 flex items-center gap-2"
                      style={{ backgroundColor: theme.primaryColor, boxShadow: `0 15px 30px -5px ${theme.primaryColor}55` }}
                    >
                       {submitting ? 'Saving...' : <><FiSend /> Save & Post</>}
                    </button>
                 </div>
              </div>
           </div>
        </div>
      )}

      {activeTab === 'history' && (
        <div className="p-6 max-w-7xl mx-auto space-y-4 w-full">
           <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
              <table className="w-full text-sm">
                 <thead>
                    <tr className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                       <th className="px-6 py-4 text-left">Invoice No</th>
                       <th className="px-6 py-4 text-left">Date</th>
                       <th className="px-6 py-4 text-left">Customer</th>
                       <th className="px-6 py-4 text-right">Items</th>
                       <th className="px-6 py-4 text-right">Amount</th>
                       <th className="px-6 py-4 text-right">Action</th>
                    </tr>
                 </thead>
                 <tbody className="divide-y divide-slate-100">
                    {loadingHistory ? (
                       <tr><td colSpan={6} className="py-20 text-center italic text-slate-400">Loading history...</td></tr>
                    ) : purchases.map(p => (
                       <tr key={p.id} className="hover:bg-slate-50 transition-all">
                          <td className="px-6 py-4 font-mono font-black text-xs">{p.invoiceNumber}</td>
                          <td className="px-6 py-4 text-xs font-bold text-slate-500">{new Date(p.purchaseDate).toLocaleDateString()}</td>
                          <td className="px-6 py-4 font-bold text-slate-700 capitalize">{p.customer?.name}</td>
                          <td className="px-6 py-4 text-right font-bold text-slate-600">{p.items?.length || 0}</td>
                          <td className="px-6 py-4 text-right font-black text-slate-800">₹{parseFloat(p.totalAmount).toLocaleString()}</td>
                          <td className="px-6 py-4 text-right">
                             <button onClick={() => triggerPrint(p)} className="p-2 text-slate-400 hover:text-black transition-all">
                                <FiPrinter size={16} />
                             </button>
                          </td>
                       </tr>
                    ))}
                 </tbody>
              </table>
           </div>
        </div>
      )}

      {/* Print Overlay */}
      <div style={{ display: 'none' }}>
         <div ref={printRef} className="p-16 bg-white text-black font-sans" style={{ width: '210mm' }}>
            <div className="flex justify-between border-b-4 border-black pb-8 mb-10">
               <div>
                  <h1 className="text-4xl font-black mb-1 uppercase tracking-tighter">Old Gold Purchase</h1>
                  <p className="text-sm font-bold opacity-60">Invoice: #{selectedForPrint?.invoiceNumber}</p>
               </div>
               <div className="text-right">
                  <h2 className="text-2xl font-black">{company?.companyName}</h2>
               </div>
            </div>
            <table className="w-full mb-12 border-y border-black">
               <thead>
                  <tr className="text-[11px] font-black uppercase text-left border-b border-black">
                     <th className="py-2">Description</th>
                     <th className="py-2 text-right">Weight</th>
                     <th className="py-2 text-right">Amount</th>
                  </tr>
               </thead>
               <tbody>
                  {selectedForPrint?.items?.map(it => (
                    <tr key={it.id} className="text-sm border-b">
                       <td className="py-4 font-bold">{it.description}</td>
                       <td className="py-4 text-right font-mono">{parseFloat(it.netWeight).toFixed(3)}g</td>
                       <td className="py-4 text-right font-black">₹{parseFloat(it.amount).toLocaleString()}</td>
                    </tr>
                  ))}
               </tbody>
            </table>
            <div className="flex justify-end pt-4 font-black text-xl">
               Total: ₹{parseFloat(selectedForPrint?.totalAmount || 0).toLocaleString()}
            </div>
         </div>
      </div>
    </div>
  );
}
