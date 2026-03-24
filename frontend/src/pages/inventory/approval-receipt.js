import React, { useState, useEffect, useRef } from 'react';
import { useTheme } from '@/context/ThemeContext';
import api from '@/lib/api';
import { 
  FiPlus, FiTrash2, FiSave, FiSearch, FiPrinter, FiClock, FiTruck, FiCalendar, 
  FiFileText, FiRefreshCw, FiChevronDown, FiChevronUp, FiPlusCircle, FiList, FiMaximize2, FiMinimize2
} from 'react-icons/fi';
import { Resizable } from 'react-resizable';
import { toast } from 'react-toastify';
import DatePicker from 'react-datepicker';
import "react-datepicker/dist/react-datepicker.css";
import SearchableSelect from '@/components/SearchableSelect';
import { showDeleteConfirm, showSuccess, showError } from '@/utils/sweetAlert';
import ApprovalInvoice from '@/components/ApprovalInvoice';
import { FiEye } from 'react-icons/fi';

export default function ApprovalReceipt() {
  const { theme } = useTheme();
  const [activeTab, setActiveTab] = useState('entry'); // 'entry' | 'history'
  const [loading, setLoading] = useState(false);
  const [suppliers, setSuppliers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [history, setHistory] = useState([]);
  const [rows, setRows] = useState([]);
  
  // Header State
  const [selectedSupplier, setSelectedSupplier] = useState(null);
  const [date, setDate] = useState(new Date());
  const [remarks, setRemarks] = useState('');
  const [boardRate, setBoardRate] = useState(0);
  const [headerCollapsed, setHeaderCollapsed] = useState(false);
  const [rowHeight, setRowHeight] = useState('compact');
  const [colWidths, setColWidths] = useState({
    index: 40,
    category: 150,
    product: 250,
    qty: 70,
    gross: 100,
    stone: 100,
    net: 100,
    purity: 90,
    rate: 110,
    other: 100,
    taxable: 110,
    tax: 70,
    gst: 100,
    total: 130,
    action: 80
  });

  const onResize = (event, { size }, colKey) => {
    event.stopPropagation();
    setColWidths(prev => ({ ...prev, [colKey]: size.width }));
  };

  const ResizableHeader = ({ colKey, title, align = 'left' }) => (
    <Resizable
      width={colWidths[colKey]}
      height={0}
      handle={
        <span
          className="react-resizable-handle"
          onClick={(e) => e.stopPropagation()}
          style={{ width: '4px', height: '100%', position: 'absolute', right: '0', bottom: 0, cursor: 'col-resize', zIndex: 10 }}
        />
      }
      onResize={(e, data) => onResize(e, data, colKey)}
    >
      <th 
        className={`px-2 py-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-200 bg-slate-50 ${align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : 'text-left'}`}
        style={{ width: colWidths[colKey] }}
      >
        <span className="truncate block">{title}</span>
      </th>
    </Resizable>
  );

  // Line Item Entry State
  const [entry, setEntry] = useState({
    categoryId: '',
    categoryName: '',
    productId: '',
    productName: '',
    quantity: 1,
    grossWeight: 0,
    stoneWeight: 0,
    netWeight: 0,
    purity: '22K',
    metalRate: 0,
    metalValue: 0,
    taxPercent: 3,
    taxAmount: 0,
    otherCharges: 0,
    totalAmount: 0
  });

  const [showPrint, setShowPrint] = useState(false);
  const [printingVoucher, setPrintingVoucher] = useState(null);

  useEffect(() => {
    fetchDependencies();
    fetchHistory();
    fetchLatestMetalRate();
    fetchBranches();
  }, []);

  const [branches, setBranches] = useState([]);
  const [selectedBranch, setSelectedBranch] = useState('all');
  const [user, setUser] = useState(null);

  useEffect(() => {
    fetchHistory();
  }, [selectedBranch]);

  // History Filter State
  const [historySearch, setHistorySearch] = useState('');
  const [historyDateFrom, setHistoryDateFrom] = useState(null);
  const [historyDateTo, setHistoryDateTo] = useState(null);
  const [historyParty, setHistoryParty] = useState('all');

  const filteredHistory = history.filter(h => {
    let match = true;
    if (historyDateFrom) {
      const from = new Date(historyDateFrom);
      from.setHours(0, 0, 0, 0);
      match = match && new Date(h.date) >= from;
    }
    if (historyDateTo) {
      const to = new Date(historyDateTo);
      to.setHours(23, 59, 59, 999);
      match = match && new Date(h.date) <= to;
    }
    if (historyParty !== 'all') {
      const partyId = h.supplierId?.toString() || h.customerId?.toString();
      match = match && partyId === historyParty;
    }
    if (historySearch) {
      const s = historySearch.toLowerCase();
      const vNo = h.voucherNumber?.toLowerCase() || '';
      const rem = h.remarks?.toLowerCase() || '';
      const pName = (h.supplier?.name || h.customer?.name || '').toLowerCase();
      match = match && (vNo.includes(s) || rem.includes(s) || pName.includes(s));
    }
    return match;
  });

  const fetchBranches = async () => {
    try {
      const { data } = await api.get('/branches');
      setBranches(data);
      const userRes = await api.get('/auth/me');
      setUser(userRes.data);
      if (userRes.data?.branchId) setSelectedBranch(userRes.data.branchId);
    } catch (err) { console.error(err); }
  };

  const fetchDependencies = async () => {
    try {
      const [supRes, catRes, prodRes] = await Promise.all([
        api.getWithCache('/suppliers'),
        api.getWithCache('/categories'),
        api.getWithCache('/products')
      ]);
      setSuppliers(supRes.data.map(s => ({ 
        value: s.id, 
        label: `${s.name} - ${s.phone || ''}`,
        state: s.state 
      })));
      setCategories(catRes.data);
      setProducts(prodRes.data);
    } catch (err) {
      console.error('Failed to fetch dependencies', err);
    }
  };

  const fetchHistory = async () => {
    try {
      const params = { type: 'RECEIPT' };
      if (selectedBranch !== 'all') params.branchId = selectedBranch;
      const { data } = await api.get('/approvals', { params });
      setHistory(data);
    } catch (err) {
      toast.error('Failed to fetch history');
    }
  };

  const fetchLatestMetalRate = async () => {
    try {
      const { data } = await api.get('/metal-prices');
      const gold22 = data.find(r => r.metalType === 'Gold' && r.purity === '22K');
      if (gold22) setBoardRate(parseFloat(gold22.rate));
    } catch (err) {
      console.error('Failed to fetch metal rates');
    }
  };

  const calculateRow = (e) => {
    const qty = parseInt(e.quantity) || 0;
    const net = parseFloat(e.netWeight) || 0;
    const rate = parseFloat(e.metalRate) || 0;
    const other = parseFloat(e.otherCharges) || 0;
    
    const metalVal = net * rate;
    const taxable = metalVal + other;
    const tax = (taxable * (parseFloat(e.taxPercent) || 0)) / 100;
    const total = taxable + tax;

    return {
      ...e,
      metalValue: metalVal.toFixed(2),
      taxableAmount: taxable.toFixed(2),
      taxAmount: tax.toFixed(2),
      totalAmount: total.toFixed(2)
    };
  };

  const handleEntryChange = (field, value) => {
    setEntry(prev => {
      let newEntry = { ...prev, [field]: value };
      
      if (field === 'grossWeight' || field === 'stoneWeight') {
        const gross = parseFloat(field === 'grossWeight' ? value : prev.grossWeight) || 0;
        const stone = parseFloat(field === 'stoneWeight' ? value : prev.stoneWeight) || 0;
        newEntry.netWeight = (gross - stone).toFixed(3);
      }

      if (['quantity', 'netWeight', 'metalRate', 'taxPercent', 'otherCharges'].includes(field)) {
        newEntry = calculateRow(newEntry);
      }

      return newEntry;
    });
  };

  const addRow = () => {
    if (!entry.productName) return toast.warning('Please enter product name');
    setRows([...rows, { ...entry, id: Date.now() }]);
    setEntry({
      ...entry,
      productId: '',
      productName: '',
      quantity: 1,
      grossWeight: 0,
      stoneWeight: 0,
      netWeight: 0,
      metalValue: 0,
      taxableAmount: 0,
      taxAmount: 0,
      totalAmount: 0
    });
  };

  const removeRow = (id) => {
    setRows(rows.filter(r => r.id !== id));
  };

  const handleSubmit = async () => {
    if (!selectedSupplier) return toast.warning('Please select a supplier');
    if (rows.length === 0) return toast.warning('Please add at least one item');

    setLoading(true);
    try {
      const payload = {
        type: 'RECEIPT',
        supplierId: selectedSupplier.value,
        branchId: selectedBranch === 'all' ? (user?.branchId || branches[0]?.id) : parseInt(selectedBranch),
        date,
        remarks,
        boardRate,
        items: rows.map(r => ({
          categoryId: r.categoryId,
          productName: r.productName,
          quantity: r.quantity,
          grossWeight: r.grossWeight,
          stoneWeight: r.stoneWeight,
          netWeight: r.netWeight,
          purity: r.purity,
          metalRate: r.metalRate,
          metalValue: r.metalValue,
          taxPercent: r.taxPercent,
          taxAmount: r.taxAmount,
          otherCharges: r.otherCharges,
          totalAmount: r.totalAmount
        }))
      };

      const { data } = await api.post('/approvals', payload);
      showSuccess('Approval Receipt Created Successfully');
      setRows([]);
      setSelectedSupplier(null);
      setRemarks('');
      fetchHistory();
      setPrintingVoucher(data);
      setShowPrint(true);
    } catch (err) {
      showError(err.response?.data?.error || 'Failed to save approval');
    } finally {
      setLoading(false);
    }
  };

  const subTotal = rows.reduce((sum, r) => sum + parseFloat(r.metalValue || 0) + parseFloat(r.otherCharges || 0), 0);
  const totalTax = rows.reduce((sum, r) => sum + parseFloat(r.taxAmount || 0), 0);
  const grandTotal = subTotal + totalTax;

  // GST Split Logic
  const activeBranchObj = branches.find(b => b.id.toString() === selectedBranch.toString());
  const isInterstate = selectedSupplier && activeBranchObj && 
    selectedSupplier.state?.toLowerCase() !== activeBranchObj.state?.toLowerCase();
  
  const cgst = !isInterstate ? totalTax / 2 : 0;
  const sgst = !isInterstate ? totalTax / 2 : 0;
  const igst = isInterstate ? totalTax : 0;

  return (
    <div className="flex flex-col h-[calc(100vh-140px)] gap-4 p-2 pb-16 relative bg-slate-50/50">
      {/* Header Tabs */}
      <div className="flex justify-between items-center mb-4">
        <div className="flex items-center gap-4">
          <div>
            <h1 className="text-2xl font-black text-slate-800 tracking-tight">Approval Receipt</h1>
            <p className="text-slate-500 text-[11px] font-medium uppercase tracking-widest">Receive items on memo/approval (No Stock Effect)</p>
          </div>
          <button 
            onClick={() => setHeaderCollapsed(!headerCollapsed)}
            className="p-2 hover:bg-slate-100 rounded-lg text-slate-400 transition-colors"
          >
            {headerCollapsed ? <FiChevronDown /> : <FiChevronUp />}
          </button>
        </div>
        <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200">
          <button 
            onClick={() => setActiveTab('entry')}
            className={`px-4 py-1.5 rounded-lg text-[11px] font-black uppercase tracking-widest transition-all flex items-center gap-2 ${activeTab === 'entry' ? 'bg-white text-primary shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >
            <FiPlusCircle /> Entry
          </button>
          <button 
            onClick={() => { setActiveTab('history'); fetchHistory(); }}
            className={`px-4 py-1.5 rounded-lg text-[11px] font-black uppercase tracking-widest transition-all flex items-center gap-2 ${activeTab === 'history' ? 'bg-white text-primary shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >
            <FiClock /> History
          </button>
        </div>
      </div>

      {activeTab === 'entry' ? (
        <div className="flex-1 flex flex-col min-h-0">
          {!headerCollapsed && (
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 mb-4 flex-none">
            {/* Supplier & Date Info */}
            <div className="lg:col-span-3 card p-4 border-slate-200">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase mb-1 block">Supplier</label>
                  <SearchableSelect
                    options={suppliers}
                    value={selectedSupplier}
                    onChange={setSelectedSupplier}
                    placeholder="Search Supplier..."
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase mb-1 block">Date</label>
                  <DatePicker
                    selected={date}
                    onChange={setDate}
                    className="input w-full"
                    dateFormat="dd/MM/yyyy"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase mb-1 block">Board Rate (22K)</label>
                  <input
                    type="number"
                    className="input w-full font-mono"
                    value={boardRate}
                    onChange={(e) => setBoardRate(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 p-4 bg-slate-900 text-white flex flex-col justify-center shadow-2xl relative overflow-hidden group">
              <div className="absolute -right-4 -bottom-4 opacity-10 group-hover:scale-110 transition-transform">
                <FiTruck size={100} />
              </div>
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] relative z-10">Grand Total</span>
              <span className="text-3xl font-black font-mono relative z-10">₹ {grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
            </div>
          </div>
          )}

          {/* Professional Grid Section */}
          <div className="flex-1 flex flex-col min-h-0 bg-white rounded-xl shadow-xl border border-slate-200 overflow-hidden mb-4">
            <div className="overflow-auto flex-1 relative text-[11px]">
              <table className="w-full text-left border-collapse table-fixed">
                <thead className="sticky top-0 z-40 bg-white">
                  <tr className="bg-slate-50">
                    <ResizableHeader colKey="index" title="#" align="center" />
                    <ResizableHeader colKey="category" title="Category" />
                    <ResizableHeader colKey="product" title="Product" />
                    <ResizableHeader colKey="qty" title="Qty" align="right" />
                    <ResizableHeader colKey="gross" title="Gross" align="right" />
                    <ResizableHeader colKey="stone" title="Stone" align="right" />
                    <ResizableHeader colKey="net" title="Net" align="right" />
                    <ResizableHeader colKey="purity" title="Purity" align="center" />
                    <ResizableHeader colKey="rate" title="Rate" align="right" />
                    <ResizableHeader colKey="other" title="Other" align="right" />
                    <ResizableHeader colKey="taxable" title="Taxable" align="right" />
                    <ResizableHeader colKey="tax" title="Tax%" align="right" />
                    <ResizableHeader colKey="gst" title="GST Amt" align="right" />
                    <ResizableHeader colKey="total" title="Total" align="right" />
                    <ResizableHeader colKey="action" title="Actions" align="center" />
                  </tr>
                  
                  {/* Sticky Input Row */}
                  <tr className="bg-primary/5 shadow-sm sticky top-[33px] z-30">
                    <td className="p-0 border-r border-slate-100 text-center font-black text-primary/40 text-[9px]">NEW</td>
                    <td className="p-0 border-r border-slate-100 bg-white">
                      <SearchableSelect
                        variant="grid"
                        options={categories.map(c => ({ value: c.id, label: c.name }))}
                        value={entry.categoryId}
                        onChange={(val) => {
                          const cat = categories.find(c => c.id === parseInt(val));
                          setEntry(prev => ({
                            ...prev,
                            categoryId: val,
                            categoryName: cat?.name || '',
                            productId: ''
                          }));
                        }}
                        placeholder="Category"
                        className="h-8 text-[11px] font-bold"
                      />
                    </td>
                    <td className="p-0 border-r border-slate-100 bg-white">
                      <SearchableSelect
                        variant="grid"
                        options={products.filter(p => !entry.categoryId || p.categoryId == entry.categoryId).map(p => ({ value: p.id, label: p.name }))}
                        value={entry.productId}
                        onChange={(val) => {
                          const p = products.find(x => x.id == val);
                          setEntry(prev => {
                            let updated = { 
                              ...prev, 
                              productId: val, 
                              productName: p?.name || '' 
                            };
                            if (p?.categoryId) {
                              const cat = categories.find(c => c.id === p.categoryId);
                              updated.categoryId = p.categoryId;
                              updated.categoryName = cat?.name || '';
                            }
                            return updated;
                          });
                        }}
                        placeholder="Product"
                        className="h-8 text-[11px] font-semibold"
                      />
                    </td>
                    <td className="p-0 border-r border-slate-100 px-1">
                      <input type="number" className="w-full h-8 bg-transparent text-right text-[11px] outline-none font-mono" value={entry.quantity} onChange={(e) => handleEntryChange('quantity', e.target.value)} />
                    </td>
                    <td className="p-0 border-r border-slate-100 px-1">
                      <input type="number" className="w-full h-8 bg-transparent text-right text-[11px] outline-none font-mono" value={entry.grossWeight} onChange={(e) => handleEntryChange('grossWeight', e.target.value)} />
                    </td>
                    <td className="p-0 border-r border-slate-100 px-1">
                      <input type="number" className="w-full h-8 bg-transparent text-right text-[11px] outline-none font-mono" value={entry.stoneWeight} onChange={(e) => handleEntryChange('stoneWeight', e.target.value)} />
                    </td>
                    <td className="p-0 border-r border-slate-100 px-1">
                      <input type="number" className="w-full h-8 bg-slate-100/50 text-right text-[11px] outline-none font-bold font-mono" value={entry.netWeight} readOnly />
                    </td>
                    <td className="p-0 border-r border-slate-100 bg-white">
                      <SearchableSelect
                        variant="grid"
                        options={[{value: "22K", label: "22K"}, {value: "24K", label: "24K"}, {value: "18K", label: "18K"}]}
                        value={entry.purity}
                        onChange={(val) => handleEntryChange('purity', val)}
                        placeholder="Purity"
                        className="h-8 text-[11px] font-bold"
                      />
                    </td>
                    <td className="p-0 border-r border-slate-100 px-1">
                      <input type="number" className="w-full h-8 bg-transparent text-right text-[11px] outline-none font-bold text-primary" value={entry.metalRate} onChange={(e) => handleEntryChange('metalRate', e.target.value)} />
                    </td>
                    <td className="p-0 border-r border-slate-100 px-1">
                      <input type="number" className="w-full h-8 bg-transparent text-right text-[11px] outline-none font-mono" value={entry.otherCharges} onChange={(e) => handleEntryChange('otherCharges', e.target.value)} />
                    </td>
                    <td className="p-0 border-r border-slate-100 bg-slate-50/50 px-1">
                      <div className="w-full h-8 flex items-center justify-end text-[11px] font-black text-slate-500 font-mono">
                        {parseFloat(entry.taxableAmount).toLocaleString()}
                      </div>
                    </td>
                    <td className="p-0 border-r border-slate-100 px-1">
                      <input type="number" className="w-full h-8 bg-transparent text-right text-[11px] outline-none" value={entry.taxPercent} onChange={(e) => handleEntryChange('taxPercent', e.target.value)} />
                    </td>
                    <td className="p-0 border-r border-slate-100 bg-slate-50/50 px-1">
                      <div className="w-full h-8 flex items-center justify-end text-[11px] font-black text-slate-400 font-mono">
                        {parseFloat(entry.taxAmount).toLocaleString()}
                      </div>
                    </td>
                    <td className="p-0 border-r border-slate-100 bg-primary/10 px-1">
                      <div className="w-full h-8 flex items-center justify-end text-[11px] font-black text-primary font-mono">
                        {parseFloat(entry.totalAmount).toLocaleString()}
                      </div>
                    </td>
                    <td className="p-0.5 text-center bg-slate-50">
                      <button 
                        onClick={addRow} 
                        className="w-full h-6 bg-primary text-white flex items-center justify-center gap-1 hover:opacity-90 active:scale-95 transition-all font-semibold text-[11px] uppercase rounded-md shadow-sm"
                      >
                        <FiPlusCircle size={10} /> ADD
                      </button>
                    </td>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {rows.map((row, idx) => (
                    <tr key={row.id} className={`${rowHeight === 'compact' ? 'h-8' : rowHeight === 'standard' ? 'h-10' : 'h-12'} hover:bg-slate-50 transition-colors group cursor-default`}>
                      <td className="text-center text-[10px] font-bold text-slate-300 border-r border-slate-50">{idx + 1}</td>
                      <td className="px-2 border-r border-slate-50 truncate"><span className="text-[10px] font-black uppercase bg-slate-100 px-1 py-0.5 rounded text-slate-500">{row.categoryName}</span></td>
                      <td className="px-2 border-r border-slate-50 truncate font-semibold text-slate-700">{row.productName}</td>
                      <td className="px-2 border-r border-slate-50 text-right font-mono">{row.quantity}</td>
                      <td className="px-2 border-r border-slate-50 text-right font-mono">{parseFloat(row.grossWeight).toFixed(3)}</td>
                      <td className="px-2 border-r border-slate-50 text-right font-mono text-slate-400">{parseFloat(row.stoneWeight).toFixed(3)}</td>
                      <td className="px-2 border-r border-slate-50 text-right font-mono font-bold text-slate-900 bg-slate-50/50">{parseFloat(row.netWeight).toFixed(3)}</td>
                      <td className="px-2 border-r border-slate-50 text-center text-[10px] font-black text-slate-500">{row.purity}</td>
                      <td className="px-2 border-r border-slate-50 text-right font-mono font-black text-primary">{parseFloat(row.metalRate).toLocaleString()}</td>
                      <td className="px-2 border-r border-slate-50 text-right font-mono text-slate-500">{parseFloat(row.otherCharges).toLocaleString()}</td>
                      <td className="px-2 border-r border-slate-50 text-right font-mono font-bold text-slate-600 bg-slate-50/30">{parseFloat(row.taxableAmount).toLocaleString()}</td>
                      <td className="px-2 border-r border-slate-50 text-right text-[10px] text-slate-400 font-bold">{row.taxPercent}%</td>
                      <td className="px-2 border-r border-slate-50 text-right font-mono text-slate-400">{parseFloat(row.taxAmount).toLocaleString()}</td>
                      <td className="px-2 border-r border-slate-50 text-right font-mono font-black bg-primary/5 text-primary">₹ {parseFloat(row.totalAmount).toLocaleString()}</td>
                      <td className="text-center group-hover:bg-red-50 transition-colors py-1 px-1">
                        <button onClick={() => removeRow(row.id)} className="text-slate-300 hover:text-red-500 transition-all p-1 rounded-md hover:bg-red-50 active:scale-95 shadow-none">
                          <FiTrash2 size={12} />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan="15" className="py-20 text-center">
                        <div className="flex flex-col items-center opacity-20">
                          <FiList size={40} className="mb-2" />
                          <p className="text-xs font-black uppercase tracking-widest">No Items Added Yet</p>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Professional Sticky Footer Bar */}
          <div className="flex-none bg-white border-t border-slate-300 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.1)] rounded-xl overflow-hidden mt-2">
            <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between px-4 py-3 gap-4" style={{ backgroundColor: theme.primaryColor || '#0f172a', color: 'white' }}>
              <div className="flex flex-wrap gap-3 items-center">
                <div className="flex border border-white/20 rounded overflow-hidden h-9 shadow-inner bg-black/10">
                  <div className="bg-white/10 px-2.5 flex items-center border-r border-white/10 text-[9px] font-black uppercase tracking-tighter text-white/70">Gross</div>
                  <div className="px-3 flex items-center text-sm font-black font-mono">{rows.reduce((s, r) => s + (parseFloat(r.grossWeight) || 0), 0).toFixed(3)}</div>
                </div>
                <div className="flex border border-white/20 rounded overflow-hidden h-9 shadow-inner bg-black/10">
                  <div className="bg-white/10 px-2.5 flex items-center border-r border-white/10 text-[9px] font-black uppercase tracking-tighter text-white/70">Stone</div>
                  <div className="px-3 flex items-center text-sm font-black font-mono">{rows.reduce((s, r) => s + (parseFloat(r.stoneWeight) || 0), 0).toFixed(3)}</div>
                </div>
                <div className="flex border border-white/20 rounded overflow-hidden h-9 shadow-inner bg-black/20 ring-1 ring-white/10">
                  <div className="bg-white/20 px-2.5 flex items-center border-r border-white/10 text-[9px] font-black uppercase tracking-tighter text-white">Net Weight</div>
                  <div className="px-3 flex items-center text-sm font-black font-mono text-white">
                    {rows.reduce((s, r) => s + (parseFloat(r.netWeight) || 0), 0).toFixed(3)}
                  </div>
                </div>

                <div className="h-8 w-px bg-white/10 mx-1 hidden lg:block" />

                <div className="flex border border-white/20 rounded overflow-hidden h-9 shadow-inner bg-black/10">
                  <div className="bg-white/10 px-2.5 flex items-center border-r border-white/10 text-[9px] font-black uppercase tracking-tighter text-white/70">Taxable</div>
                  <div className="px-3 flex items-center text-sm font-black font-mono">₹ {rows.reduce((s, r) => s + (parseFloat(r.taxableAmount) || 0), 0).toLocaleString()}</div>
                </div>

                <div className="flex border border-white/20 rounded overflow-hidden h-9 shadow-inner bg-black/10">
                  <div className="bg-white/10 px-2.5 flex items-center border-r border-white/10 text-[9px] font-black uppercase tracking-tighter text-white/70">GST</div>
                  <div className="px-3 flex items-center text-sm font-black font-mono">₹ {rows.reduce((s, r) => s + (parseFloat(r.taxAmount) || 0), 0).toLocaleString()}</div>
                </div>

                <div className="h-8 w-px bg-white/10 mx-1 hidden lg:block" />

                <div className="flex flex-col text-[10px] leading-tight">
                  <span className="text-white/50 font-bold uppercase tracking-widest mb-0.5">Tax Breakdown</span>
                  <div className="flex gap-4 font-mono font-bold text-white">
                    {!isInterstate ? (
                      <>
                        <span>CGST: ₹{cgst.toFixed(2)}</span>
                        <span>SGST: ₹{sgst.toFixed(2)}</span>
                      </>
                    ) : (
                      <span>IGST: ₹{igst.toFixed(2)}</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-6">
                <div className="flex flex-col text-right">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-white/60">Grand Total</span>
                  <span className="text-2xl font-black font-mono text-white whitespace-nowrap drop-shadow-sm">₹ {grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                </div>
                
                <div className="h-10 w-px bg-white/20 hidden sm:block" />

                <button 
                  onClick={handleSubmit}
                  disabled={loading || rows.length === 0}
                  className={`px-8 h-10 rounded-lg text-[11px] font-black uppercase tracking-[0.2em] shadow-xl transition-all
                    ${loading || rows.length === 0 
                      ? 'bg-white/10 text-white/40 cursor-not-allowed border border-white/5' 
                      : 'bg-white text-slate-900 hover:bg-slate-100 active:scale-95 shadow-primary/20'}`}
                >
                  {loading ? 'Processing...' : 'Complete Save'}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* History Tab */
        <div className="flex-1 flex flex-col min-h-0">
          {/* History Header Filters */}
          <div className="flex flex-col gap-4 mb-6 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm animate-in fade-in slide-in-from-top-4">
            <div className="flex flex-col lg:flex-row gap-4 lg:items-end">
              <div className="flex-1 min-w-[200px]">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block pl-1">Search</label>
                <div className="relative">
                  <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={historySearch}
                    onChange={e => setHistorySearch(e.target.value)}
                    placeholder="Search voucher, party or remarks..."
                    className="w-full h-10 pl-10 pr-3 text-[11px] border border-slate-200 rounded-xl bg-slate-50 outline-none font-bold text-slate-700 focus:ring-4 focus:ring-primary/10 transition-all"
                  />
                </div>
              </div>
              <div className="w-full lg:w-auto">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block pl-1">Date Range</label>
                <div className="flex items-center gap-2">
                  <DatePicker
                    selected={historyDateFrom}
                    onChange={setHistoryDateFrom}
                    placeholderText="From Date"
                    className="w-full lg:w-32 h-10 px-3 text-[11px] border border-slate-200 rounded-xl bg-slate-50 outline-none font-bold text-slate-700 focus:ring-4 focus:ring-primary/10 transition-all"
                    dateFormat="dd/MM/yyyy"
                    isClearable
                  />
                  <span className="text-slate-300">-</span>
                  <DatePicker
                    selected={historyDateTo}
                    onChange={setHistoryDateTo}
                    placeholderText="To Date"
                    className="w-full lg:w-32 h-10 px-3 text-[11px] border border-slate-200 rounded-xl bg-slate-50 outline-none font-bold text-slate-700 focus:ring-4 focus:ring-primary/10 transition-all"
                    dateFormat="dd/MM/yyyy"
                    isClearable
                  />
                </div>
              </div>
              <div className="w-full lg:w-auto min-w-[150px]">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block pl-1">Party</label>
                <select 
                  className="w-full h-10 px-3 text-[11px] border border-slate-200 rounded-xl bg-slate-50 outline-none font-bold text-slate-700 focus:ring-4 focus:ring-primary/10 transition-all"
                  value={historyParty}
                  onChange={e => setHistoryParty(e.target.value)}
                >
                  <option value="all">All Parties</option>
                  {suppliers.map(s => <option key={`sup-${s.value}`} value={s.value}>{s.label}</option>)}
                </select>
              </div>
              <div className="w-full lg:w-auto min-w-[150px]">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block pl-1">Active Branch</label>
                <select 
                  className="w-full h-10 px-3 text-[11px] border border-slate-200 rounded-xl bg-slate-50 outline-none font-bold text-slate-700 focus:ring-4 focus:ring-primary/10 transition-all"
                  value={selectedBranch}
                  onChange={e => setSelectedBranch(e.target.value)}
                  disabled={user?.role !== 'admin'}
                >
                  <option value="all">All Branches</option>
                  {branches.map(b => <option key={`br-${b.id}`} value={b.id}>{b.name}</option>)}
                </select>
              </div>
              
              <div className="flex items-center gap-2 lg:ml-auto">
                <button 
                  onClick={fetchHistory}
                  className="w-full lg:w-auto p-3 bg-slate-100 text-slate-500 rounded-xl hover:bg-primary hover:text-white transition-all shadow-sm active:scale-95 flex items-center justify-center"
                  title="Refresh History"
                >
                  <FiRefreshCw className={loading ? 'animate-spin' : ''} />
                </button>
              </div>
            </div>
          </div>

          <div className="flex-1 card border-slate-200 overflow-hidden shadow-xl ring-1 ring-slate-200/50 bg-white flex flex-col min-h-0">
            <div className="overflow-x-auto flex-1">
              <table className="w-full min-w-[1200px] border-collapse sticky-header">
                <thead className="sticky top-0 z-20 bg-slate-50/90 backdrop-blur-sm shadow-sm">
                  <tr className="border-b border-slate-200">
                    <th className="p-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] w-12 pl-6">#</th>
                    <th className="p-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Actions</th>
                    <th className="p-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Voucher Info</th>
                    <th className="p-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Party Details</th>
                    <th className="p-4 text-center text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Branch</th>
                    <th className="p-4 text-right text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Items</th>
                    <th className="p-4 text-right text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Gross (g)</th>
                    <th className="p-4 text-right text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Stone (g)</th>
                    <th className="p-4 text-right text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Net (g)</th>
                    <th className="p-4 text-right text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] pr-8 text-primary">Total Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredHistory.length === 0 ? (
                    <tr>
                      <td colSpan="11" className="p-20 text-center">
                        <div className="flex flex-col items-center gap-3 grayscale opacity-30">
                          <FiList size={48} className="text-slate-200" />
                          <p className="text-sm font-black text-slate-400 uppercase tracking-widest">No receipt records found</p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredHistory.map((h, i) => {
                      const totalGross = (h.items || []).reduce((sum, item) => sum + (parseFloat(item.grossWeight) || 0), 0);
                      const totalStone = (h.items || []).reduce((sum, item) => sum + (parseFloat(item.stoneWeight) || 0), 0);
                      const totalNet = (h.items || []).reduce((sum, item) => sum + (parseFloat(item.netWeight) || 0), 0);

                      return (
                        <tr key={h.id} className="group hover:bg-slate-50/80 transition-all duration-200">
                          <td className="p-4 pl-6 text-[11px] font-black text-slate-300 group-hover:text-primary transition-colors">{i + 1}</td>
                          <td className="p-4">
                            <div className="flex items-center gap-2">
                              <button 
                                onClick={() => { setPrintingVoucher(h); setShowPrint(true); }}
                                className="p-2 text-slate-400 hover:text-white hover:bg-primary rounded-xl transition-all shadow-sm hover:shadow-primary/20 active:scale-90"
                                title="Print Voucher"
                              >
                                <FiPrinter size={16} />
                              </button>
                              <button 
                                onClick={async () => {
                                  const result = await showDeleteConfirm('Delete Approval?', 'This will permanently remove this approval receipt voucher.');
                                  if (result.isConfirmed) {
                                    try {
                                      await api.delete(`/approvals/${h.id}`);
                                      showSuccess('Deleted Successfully');
                                      fetchHistory();
                                    } catch (err) { showError('Failed to delete'); }
                                  }
                                }}
                                className="p-2 text-slate-400 hover:text-white hover:bg-red-500 rounded-xl transition-all shadow-sm hover:shadow-red-500/20 active:scale-90"
                                title="Delete Voucher"
                              >
                                <FiTrash2 size={16} />
                              </button>
                            </div>
                          </td>
                          <td className="p-4">
                            <div className="flex flex-col">
                              <span className="text-[12px] font-black text-slate-800 tracking-tight leading-none mb-1 group-hover:text-primary transition-colors">
                                {h.voucherNumber}
                              </span>
                              <div className="flex items-center gap-2">
                                <span className="text-[9px] font-bold bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded leading-none uppercase tracking-widest flex items-center gap-1">
                                  <FiCalendar className="text-[10px]" /> {new Date(h.date).toLocaleDateString()}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="p-4">
                            <div className="flex flex-col">
                              <span className="text-[12px] font-black text-slate-800 tracking-tight leading-none mb-1 group-hover:text-primary transition-colors">
                                {h.supplier?.name || h.customer?.name}
                              </span>
                              <span className="text-[10px] font-bold text-slate-400 uppercase leading-none truncate max-w-[200px]">
                                {h.remarks || 'No remarks provided'}
                              </span>
                            </div>
                          </td>
                          <td className="p-4 text-center">
                            <span className="text-[10px] font-black bg-primary/10 text-primary-dark px-2.5 py-1 rounded-lg uppercase tracking-wider ring-1 ring-primary/20">
                              {h.branch?.name}
                            </span>
                          </td>
                          <td className="p-4 text-right">
                            <div className="inline-flex items-center font-mono font-black text-[12px] text-slate-600 bg-slate-100 px-2.5 py-1 rounded-lg group-hover:bg-white transition-colors">
                              {h.items?.length || 0}
                            </div>
                          </td>
                          <td className="p-4 text-right">
                            <span className="text-[12px] font-mono font-bold text-slate-600">{totalGross.toFixed(3)}</span>
                          </td>
                          <td className="p-4 text-right">
                            <span className="text-[12px] font-mono font-bold text-slate-600">{totalStone.toFixed(3)}</span>
                          </td>
                          <td className="p-4 text-right">
                            <span className="text-[12px] font-mono font-bold text-primary">{totalNet.toFixed(3)}</span>
                          </td>
                          <td className="p-4 text-right pr-8">
                            <div className="flex flex-col items-end">
                              <span className="text-[14px] font-black text-slate-900 group-hover:text-primary transition-colors">
                                ₹{parseFloat(h.grandTotal).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                              </span>
                              <span className="text-[9px] font-black text-primary uppercase tracking-[0.2em] opacity-40 group-hover:opacity-100 transition-opacity leading-none mt-1">
                                Memo Receipt
                              </span>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
                {filteredHistory.length > 0 && (
                  <tfoot className="sticky bottom-0 bg-slate-50 border-t-2 border-slate-200">
                    <tr>
                      <td colSpan="5" className="p-4 text-right text-[11px] font-black text-slate-500 uppercase tracking-widest">
                        Grand Totals
                      </td>
                      <td className="p-4 text-right">
                        <span className="text-[12px] font-mono font-black text-slate-800 bg-slate-200/50 px-2.5 py-1 rounded-lg">
                          {filteredHistory.reduce((sum, h) => sum + (h.items?.length || 0), 0)}
                        </span>
                      </td>
                      <td className="p-4 text-right">
                        <span className="text-[12px] font-mono font-bold text-slate-800">
                          {filteredHistory.reduce((sum, h) => sum + (h.items || []).reduce((s, i) => s + (parseFloat(i.grossWeight) || 0), 0), 0).toFixed(3)}
                        </span>
                      </td>
                      <td className="p-4 text-right">
                        <span className="text-[12px] font-mono font-bold text-slate-800">
                          {filteredHistory.reduce((sum, h) => sum + (h.items || []).reduce((s, i) => s + (parseFloat(i.stoneWeight) || 0), 0), 0).toFixed(3)}
                        </span>
                      </td>
                      <td className="p-4 text-right">
                        <span className="text-[13px] font-mono font-black text-primary">
                          {filteredHistory.reduce((sum, h) => sum + (h.items || []).reduce((s, i) => s + (parseFloat(i.netWeight) || 0), 0), 0).toFixed(3)}
                        </span>
                      </td>
                      <td className="p-4 text-right pr-8">
                        <div className="flex flex-col items-end">
                          <span className="text-[15px] font-black text-slate-900">
                            ₹{filteredHistory.reduce((sum, h) => sum + parseFloat(h.grandTotal || 0), 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                          </span>
                        </div>
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        </div>
      )}

      {showPrint && (
        <ApprovalInvoice 
          voucher={printingVoucher} 
          onClose={() => setShowPrint(false)} 
        />
      )}
    </div>
  );
}
