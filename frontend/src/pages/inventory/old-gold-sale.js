import { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import api from '@/lib/api';
import {
  FiPlus, FiTrash2, FiSend, FiPrinter, FiSearch, FiLayers, FiChevronDown,
  FiChevronRight, FiCheck, FiX, FiAlertTriangle, FiClock, FiPackage,
  FiFilter, FiRefreshCw, FiDownload, FiEye, FiMaximize, FiMinimize, FiArrowRight, FiUser,
  FiDollarSign
} from 'react-icons/fi';
import { FaBarcode } from 'react-icons/fa';
import { BsGridFill } from 'react-icons/bs';
import { useReactToPrint } from 'react-to-print';
import { toast } from 'react-toastify';
import SearchableSelect from '@/components/SearchableSelect';
import TableSearchableSelect from '@/components/TableSearchableSelect';
import { useTheme } from '@/context/ThemeContext';
import useFullScreen from '@/hooks/useFullScreen';

export default function OldGoldSale() {
  const { theme } = useTheme();
  const { isFullscreen, toggleFullScreen } = useFullScreen();
  const moduleRef = useRef(null);
  const isModuleFullscreen = isFullscreen && !!document.fullscreenElement && document.fullscreenElement === moduleRef.current;
  
  const [activeTab, setActiveTab] = useState('new');
  const [currentUser, setCurrentUser] = useState(null);
  const [branches, setBranches] = useState([]);
  const [company, setCompany] = useState(null);
  const [categories, setCategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]);

  const [branchId, setBranchId] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [saleDate, setSaleDate] = useState(new Date().toISOString().split('T')[0]);
  const [remarks, setRemarks] = useState('');
  const [items, setItems] = useState([]);
  const [barcodeInput, setBarcodeInput] = useState('');
  const [scanning, setScanning] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // History State
  const [sales, setSales] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [selectedForPrint, setSelectedForPrint] = useState(null);

  const barcodeRef = useRef(null);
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
    api.get('/suppliers').then(r => setSuppliers(r.data.map(s => ({ value: s.id.toString(), label: `${s.name} - ${s.phone || ''}` })))).catch(console.error);
  }, []);

  useEffect(() => {
    if (activeTab === 'history') fetchHistory();
  }, [activeTab]);

  useEffect(() => {
    if (scanning && barcodeRef.current) barcodeRef.current.focus();
  }, [scanning]);

  const fetchHistory = async () => {
    setLoadingHistory(true);
    try {
      const { data } = await api.get('/old-gold-sale', { params: { branchId } });
      setSales(data);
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
      amount: '',
      isBarcode: false
    };
    setItems([...items, newItem]);
  };

  const handleBarcodeScan = async (e) => {
    if (e.key !== 'Enter') return;
    const code = barcodeInput.trim();
    if (!code) return;

    try {
      const { data } = await api.get(`/barcodes/${code}`);
      const newItem = {
        id: Date.now(),
        barcodeNo: data.barcodeNo,
        description: `${data.product?.name || data.modelName || ''} (${data.barcodeNo})`,
        categoryId: data.categoryId || data.product?.categoryId || '',
        grossWeight: data.grossWeight,
        stoneWeight: data.stoneWeight || 0,
        netWeight: data.netWeight,
        touch: data.purity || 92,
        rate: '',
        amount: '',
        isBarcode: true
      };
      setItems([...items, newItem]);
      setBarcodeInput('');
      toast.success(`SKU ${code} added`);
    } catch (err) {
      toast.error('SKU not found');
      setBarcodeInput('');
    }
  };

  const removeItem = (id) => setItems(prev => prev.filter(i => i.id !== id));

  const updateItem = (id, field, value) => {
    setItems(prev => prev.map(i => {
      if (i.id !== id) return i;
      const updated = { ...i, [field]: value };
      
      // Auto-calculate Net Weight if Gross or Stone changes
      if (field === 'grossWeight' || field === 'stoneWeight') {
        updated.netWeight = (parseFloat(updated.grossWeight || 0) - parseFloat(updated.stoneWeight || 0)).toFixed(3);
      }
      
      // Auto-calculate Amount if Net Wt or Rate changes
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
        supplierId: supplierId ? parseInt(supplierId) : null,
        saleDate,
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
      await api.post('/old-gold-sale', payload);
      toast.success('Old Gold Sale record saved');
      setItems([]);
      setSupplierId('');
      setRemarks('');
      setActiveTab('history');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to save');
    } finally {
      setSubmitting(false);
    }
  };

  const triggerPrint = (sale) => {
    setSelectedForPrint(sale);
    setTimeout(() => handlePrint(), 300);
  };

  return (
    <div 
      ref={moduleRef}
      className={`flex flex-col ${isModuleFullscreen ? 'h-screen p-6 overflow-auto bg-white' : 'min-h-screen bg-slate-50/50'} transition-all duration-500`}
    >
      <Head>
        <title>Old Gold Metal Sale | {company?.companyName || 'Jewellery ERP'}</title>
      </Head>

      {/* ── Page Header ── */}
      <div className={`bg-white border-b border-slate-200 px-6 py-4 sticky top-0 z-30 ${isModuleFullscreen ? 'rounded-t-2xl' : ''}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ backgroundColor: `${theme.primaryColor}15` }}>
              <FiDollarSign size={20} style={{ color: theme.primaryColor }} />
            </div>
            <div>
              <h1 className="text-lg font-black text-slate-800 tracking-tight">Old Gold Metal Sale</h1>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Inventory & Branch Movement</p>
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
               onClick={() => { setActiveTab('new'); setItems([]); setSupplierId(''); }}
               className="px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider text-white shadow-lg transition-all active:scale-95"
               style={{ backgroundColor: theme.primaryColor }}
            >
               + New Sale
            </button>
          </div>
        </div>

        <div className="flex gap-1 mt-4">
          {[
            { key: 'new', label: 'New Transaction', icon: FiPlus },
            { key: 'history', label: 'Transaction History', icon: FiClock }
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
           {/* Header Info */}
           <div className="grid grid-cols-1 md:grid-cols-4 gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm animate-in fade-in slide-in-from-top-4 duration-500">
               <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 block">Source Branch</label>
                  <SearchableSelect
                    options={branches.map(b => ({ value: b.id.toString(), label: b.name }))}
                    value={branchId}
                    onChange={setBranchId}
                    placeholder="Select branch..."
                    disabled={currentUser?.role !== 'admin'}
                  />
               </div>
               <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 block text-primary">Supplier / Party</label>
                  <SearchableSelect
                    options={suppliers}
                    value={supplierId}
                    onChange={setSupplierId}
                    placeholder="Search supplier..."
                  />
               </div>
               <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 block">Sale Date</label>
                  <input 
                    type="date" 
                    className="input w-full h-10 font-bold text-sm" 
                    value={saleDate} 
                    onChange={e => setSaleDate(e.target.value)} 
                  />
               </div>
               <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 block">Internal Remarks</label>
                  <input 
                    type="text" 
                    className="input w-full h-10 text-sm" 
                    placeholder="Refinery, Melting, etc" 
                    value={remarks} 
                    onChange={e => setRemarks(e.target.value)} 
                  />
               </div>
           </div>

           {/* SKU Barcode Bar */}
           <div className="flex gap-4 items-center bg-teal-50/50 p-4 rounded-2xl border border-teal-100 shadow-sm">
              <div className="relative flex-1 max-w-md">
                 <FaBarcode className="absolute left-4 top-1/2 -translate-y-1/2 text-teal-400" size={18} />
                 <input
                    ref={barcodeRef}
                    className={`w-full pl-12 pr-4 py-3 font-mono text-sm border-2 rounded-xl transition-all border-teal-200 bg-white focus:outline-none focus:ring-4 focus:ring-teal-100`}
                    placeholder="Scan Stock Barcode..."
                    value={barcodeInput}
                    onChange={e => setBarcodeInput(e.target.value)}
                    onKeyDown={handleBarcodeScan}
                 />
              </div>
              <div className="flex-1"></div>
              <button 
                onClick={addNewItem}
                className="btn bg-white border-2 border-slate-200 text-slate-700 hover:border-primary hover:text-primary px-6 h-12 rounded-xl flex items-center gap-2 font-black uppercase text-xs tracking-wider transition-all shadow-sm"
              >
                 <FiPlus /> Add Manual Item
              </button>
           </div>

           {/* Items Table */}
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
                               placeholder="e.g. Old Gold Chain"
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
                             <input 
                               type="number"
                               className="w-20 text-right font-black text-slate-700 outline-none"
                               value={item.grossWeight}
                               onChange={e => updateItem(item.id, 'grossWeight', e.target.value)}
                               placeholder="0.00"
                             />
                          </td>
                          <td className="px-2 py-3 text-right">
                             <input 
                               type="number"
                               className="w-20 text-right text-slate-400 outline-none"
                               value={item.stoneWeight}
                               onChange={e => updateItem(item.id, 'stoneWeight', e.target.value)}
                             />
                          </td>
                          <td className="px-2 py-3 text-right">
                             <input 
                               type="number"
                               className="w-20 text-right font-black text-primary outline-none"
                               value={item.netWeight}
                               onChange={e => updateItem(item.id, 'netWeight', e.target.value)}
                             />
                          </td>
                          <td className="px-2 py-3 text-center">
                             <input 
                               type="number"
                               className="w-14 text-center px-1 py-1 rounded-md bg-slate-100 font-bold text-xs"
                               value={item.touch}
                               onChange={e => updateItem(item.id, 'touch', e.target.value)}
                             />
                          </td>
                          <td className="px-2 py-3 text-right">
                             <input 
                               type="number"
                               className="w-24 text-right font-bold text-slate-800 outline-none"
                               value={item.rate}
                               onChange={e => updateItem(item.id, 'rate', e.target.value)}
                             />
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
                           <button onClick={addNewItem} className="text-primary text-[10px] font-bold underline hover:no-underline underline-offset-4">Click to add manual item</button>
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
                       <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Gross Weight</p>
                       <p className="text-lg font-black text-slate-800">{totals.gw.toFixed(3)}g</p>
                    </div>
                    <div className="text-center">
                       <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Net Weight</p>
                       <p className="text-lg font-black text-primary">{totals.nw.toFixed(3)}g</p>
                    </div>
                    <div className="text-center px-6 border-l border-slate-200">
                       <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Total Value</p>
                       <p className="text-2xl font-black text-teal-600">₹{totals.amount.toLocaleString()}</p>
                    </div>
                 </div>
                 <div className="flex gap-3">
                    <button className="px-8 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest bg-white border-2 border-slate-200 text-slate-500 hover:bg-slate-50 transition-all">Draft</button>
                    <button 
                      onClick={handleSubmit}
                      disabled={submitting}
                      className="px-10 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest text-white shadow-2xl transition-all hover:scale-[1.02] active:scale-95 flex items-center gap-2"
                      style={{ backgroundColor: theme.primaryColor, boxShadow: `0 15px 30px -5px ${theme.primaryColor}55` }}
                    >
                       {submitting ? 'Submitting...' : <><FiSend /> Finalize Invoice</>}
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
                       <th className="px-6 py-4 text-left">Party</th>
                       <th className="px-6 py-4 text-right">Items</th>
                       <th className="px-6 py-4 text-right">Amount</th>
                       <th className="px-6 py-4 text-center">Status</th>
                       <th className="px-6 py-4 text-right">Action</th>
                    </tr>
                 </thead>
                 <tbody className="divide-y divide-slate-100">
                    {loadingHistory ? (
                       <tr><td colSpan={7} className="py-20 text-center italic text-slate-400">Loading history...</td></tr>
                    ) : sales.map(s => (
                       <tr key={s.id} className="hover:bg-slate-50 transition-all">
                          <td className="px-6 py-4 font-mono font-black text-xs">{s.invoiceNumber}</td>
                          <td className="px-6 py-4 text-xs font-bold text-slate-500">{new Date(s.saleDate).toLocaleDateString()}</td>
                          <td className="px-6 py-4 font-bold text-slate-700 capitalize">{s.supplier?.name || 'Manual Supplier'}</td>
                          <td className="px-6 py-4 text-right font-bold text-slate-600">{s.items?.length || 0}</td>
                          <td className="px-6 py-4 text-right font-black text-slate-800">₹{parseFloat(s.totalAmount).toLocaleString()}</td>
                          <td className="px-6 py-4 text-center">
                             <span className="px-3 py-1 bg-emerald-100 text-emerald-700 rounded-full text-[9px] font-black uppercase">{s.status}</span>
                          </td>
                          <td className="px-6 py-4 text-right">
                             <button onClick={() => triggerPrint(s)} className="p-2 text-slate-400 hover:text-black transition-all">
                                <FiPrinter size={16} />
                             </button>
                          </td>
                       </tr>
                    ))}
                    {sales.length === 0 && !loadingHistory && (
                        <tr><td colSpan={7} className="py-20 text-center text-slate-300 font-black uppercase text-xs tracking-widest">No Sales Found</td></tr>
                    )}
                 </tbody>
              </table>
           </div>
        </div>
      )}

      {/* Hidden Print Area */}
      <div style={{ display: 'none' }}>
         <div ref={printRef} className="p-16 bg-white text-black font-sans" style={{ width: '210mm' }}>
            <div className="flex justify-between border-b-4 border-black pb-8 mb-10">
               <div>
                  <h1 className="text-4xl font-black mb-1 uppercase tracking-tighter">Old Gold Metal Sale</h1>
                  <p className="text-sm font-bold opacity-60">Invoice: #{selectedForPrint?.invoiceNumber}</p>
               </div>
               <div className="text-right">
                  <h2 className="text-2xl font-black">{company?.companyName}</h2>
                  <p className="text-xs font-medium opacity-60">{selectedForPrint?.branch?.name}</p>
               </div>
            </div>

            <div className="grid grid-cols-2 gap-10 mb-12">
               <div>
                  <h3 className="text-[10px] font-black uppercase tracking-widest opacity-40 mb-3">Supplier Details</h3>
                  <div className="flex items-center gap-3 mb-1">
                     <FiUser size={14} />
                     <p className="text-lg font-black">{selectedForPrint?.supplier?.name || 'Manual Supplier'}</p>
                  </div>
                  <p className="text-sm font-medium opacity-60">{selectedForPrint?.supplier?.phone}</p>
               </div>
               <div className="text-right">
                  <h3 className="text-[10px] font-black uppercase tracking-widest opacity-40 mb-3">Invoice Details</h3>
                  <p className="text-sm font-bold">Date: {new Date(selectedForPrint?.saleDate).toLocaleDateString()}</p>
                  <p className="text-sm font-bold">Branch ID: {selectedForPrint?.branchId}</p>
               </div>
            </div>

            <table className="w-full mb-12 border-y-2 border-black border-collapse">
               <thead>
                  <tr className="text-[11px] font-black uppercase text-left border-b border-black">
                     <th className="py-4">No</th>
                     <th className="py-4">Description</th>
                     <th className="py-4 text-right">Weight (Net)</th>
                     <th className="py-4 text-center">Touch</th>
                     <th className="py-4 text-right">Rate</th>
                     <th className="py-4 text-right">Amount</th>
                  </tr>
               </thead>
               <tbody className="divide-y divide-slate-100">
                  {selectedForPrint?.items?.map((it, idx) => (
                    <tr key={it.id} className="text-sm font-bold">
                       <td className="py-4">{idx + 1}</td>
                       <td className="py-4">
                          <p>{it.description}</p>
                          <p className="text-[10px] opacity-40 font-black">{it.category?.name}</p>
                       </td>
                       <td className="py-4 text-right">{parseFloat(it.netWeight).toFixed(3)}g</td>
                       <td className="py-4 text-center">{parseFloat(it.touch).toFixed(1)}%</td>
                       <td className="py-4 text-right">₹{parseFloat(it.rate).toLocaleString()}</td>
                       <td className="py-4 text-right font-black">₹{parseFloat(it.amount).toLocaleString()}</td>
                    </tr>
                  ))}
               </tbody>
               <tfoot>
                  <tr className="bg-slate-50 font-black">
                     <td colSpan={5} className="py-4 text-right px-4 uppercase text-[10px]">Grand Total</td>
                     <td className="py-4 text-right text-lg">₹{parseFloat(selectedForPrint?.totalAmount || 0).toLocaleString()}</td>
                  </tr>
               </tfoot>
            </table>

            <div className="mt-20 flex justify-between">
               <div className="w-48 pt-4 border-t border-black text-center text-xs font-black uppercase opacity-40">Customer Signature</div>
               <div className="w-48 pt-4 border-t border-black text-center text-xs font-black uppercase opacity-40">Authorized Seal</div>
            </div>
         </div>
      </div>
    </div>
  );
}
