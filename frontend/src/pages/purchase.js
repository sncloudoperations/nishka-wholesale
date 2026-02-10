import { useState, useEffect } from 'react';
import { useTheme } from '../context/ThemeContext';
import { Resizable } from 'react-resizable';
import api from '@/lib/api';
import { FiPlus, FiTrash, FiSave, FiTruck, FiEye, FiRefreshCw, FiPrinter, FiPlusCircle } from 'react-icons/fi';
import { toast } from 'react-toastify';
import ConfirmationModal from '@/components/ConfirmationModal';
import SearchableSelect from '@/components/SearchableSelect';
import DatePicker from 'react-datepicker';
import "react-datepicker/dist/react-datepicker.css";

export default function Purchase() {
  const { theme } = useTheme();

  // Resizable Grid State
  const [rowHeight, setRowHeight] = useState('compact'); // 'compact' | 'standard' | 'comfortable'
  const [colWidths, setColWidths] = useState({
    index: 40,
    category: 100,
    product: 200,
    qty: 60,
    gross: 80,
    stone: 80,
    net: 80,
    base: 70,
    touch: 80,
    pure: 80,
    board: 80,
    rate995: 90,
    margin: 80, // Added missing margin
    conv: 70,
    final: 90,
    stRate: 80,
    makeRate: 70,
    makeAmt: 80,
    stValue: 80,
    tax: 60,
    tds: 60,
    total: 100,
    action: 70
  });

  const onResize = (event, { size }, colKey) => {
    event.stopPropagation(); // Stop propagation to prevent sorting if applicable
    setColWidths(prev => ({ ...prev, [colKey]: size.width }));
  };

  const getRowHeightClass = () => {
    switch (rowHeight) {
      case 'standard': return 'h-10';
      case 'comfortable': return 'h-12';
      case 'compact': default: return 'h-8';
    }
  };

  /* Professional Resizable Header Component (Screenshot Style) */
  const ResizableHeader = ({ colKey, title, align = 'left' }) => (
    <Resizable
      width={colWidths[colKey]}
      height={0}
      handle={
        <span
          className="react-resizable-handle group-hover:bg-blue-400/50 transition-colors"
          onClick={(e) => e.stopPropagation()}
          style={{ width: '4px', height: '100%', position: 'absolute', right: '0', bottom: 0, cursor: 'col-resize', zIndex: 10 }}
        />
      }
      onResize={(e, data) => onResize(e, data, colKey)}
      draggableOpts={{ enableUserSelectHack: false }}
    >
      <th className={`group relative h-9 px-3 text-xs font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200 bg-slate-50 select-none ${align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : 'text-left'}`} style={{ width: colWidths[colKey] }}>
        <span className="truncate block w-full">{title}</span>
        <div className="absolute right-0 top-2 bottom-2 w-px bg-slate-200" />
      </th>
    </Resizable>
  );

  // ... rest of component
  const [activeTab, setActiveTab] = useState('entry'); // 'entry' | 'history'
  const [products, setProducts] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [metalRates, setMetalRates] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [rows, setRows] = useState([]); // Empty initially, added via Entry form
  const [selectedPurchaseType, setSelectedPurchaseType] = useState(null);
  const [transactionTypes, setTransactionTypes] = useState([]);
  const [selectedTransactionType, setSelectedTransactionType] = useState(null);

  const [supplier, setSupplier] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [paymentMethod, setPaymentMethod] = useState('Cash');

  // New Header Fields
  const [invoiceNo, setInvoiceNo] = useState(''); // Purchase Invoice Number
  const [invoiceDate, setInvoiceDate] = useState('');
  const [costCenter, setCostCenter] = useState('Main');
  const [purchaseType, setPurchaseType] = useState('Purchase');
  const [transactionType, setTransactionType] = useState('Credit');
  const [boardRate, setBoardRate] = useState(0); // 24k Board Rate
  const [customerName, setCustomerName] = useState('');
  const [manualRoundOff, setManualRoundOff] = useState(''); // Allow manual override

  // Line Item Entry State
  const [entry, setEntry] = useState({
    category: '',
    productId: '',
    quantity: 1,
    grossWeight: 0, // g
    stoneWeight: 0, // g
    netWeight: 0, // g (Gross - Stone)
    purity: '92.000', // Purchase Touch %
    pureWeight: 0, // (Net * Touch) / 100
    boardRate: 0, // Rate/g
    marginPerGram: 0,
    makingChargePerGram: 0,
    makingTotal: 0,
    stoneRate: 0,
    stoneValue: 0,
    otherCharges: 0,
    totalAmount: 0,
    productName: '', // For display
    productCode: ''
  });

  // Details Modal
  const [selectedPurchase, setSelectedPurchase] = useState(null);

  // Filter State
  const [histStartDate, setHistStartDate] = useState('');
  const [histEndDate, setHistEndDate] = useState('');
  const [histSearch, setHistSearch] = useState('');

  // Branch Logic
  const [branches, setBranches] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedBranch, setSelectedBranch] = useState('');
  const [user, setUser] = useState(null);

  // Delete Modal State
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [purchaseToDelete, setPurchaseToDelete] = useState(null);


  const [purchaseTypes, setPurchaseTypes] = useState([]);
  const [purchaseTypeId, setPurchaseTypeId] = useState('');

  useEffect(() => {
    // Init User
    const storedUser = localStorage.getItem('user');
    if (storedUser) {
      const u = JSON.parse(storedUser);
      setUser(u);
      setSelectedBranch(u.branchId?.toString() || '');
      setCostCenter(u.branchName || 'Main');
      if (u.role === 'admin') {
        api.get('/branches').then(res => setBranches(res.data)).catch(console.error);
      }
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const storedUser = localStorage.getItem('user');
      const branchId = storedUser ? JSON.parse(storedUser).branchId : null;

      const [prodRes, supRes, rateRes, branchRes, catRes] = await Promise.all([
        api.get('/products', { params: { branchId } }),
        api.get('/suppliers'),
        api.get('/metal-prices'),
        api.get('/branches'),
        api.get('/categories'),
      ]);
      const { data: ptData } = await api.get('/purchase-types');
      setPurchaseTypes(ptData.filter(pt => pt.isActive));

      const { data: ttData } = await api.get('/transaction-types');
      setTransactionTypes(ttData.filter(tt => tt.isActive && tt.linkedType === 'Purchase')); // Filter by linkedType

      setProducts(prodRes.data);
      setSuppliers(supRes.data);
      setMetalRates(rateRes.data || []);
      setBranches(branchRes.data || []);
      setCategories(catRes.data || []);

      // Set default active purchase type if available
      if (ptData && ptData.length > 0) {
        const defaultType = ptData.find(pt => pt.name === 'Purchase') || ptData[0];
        setSelectedPurchaseType(defaultType);
        setPurchaseType(defaultType.name);
      }
      // Set default active transaction type if available
      if (ttData && ttData.length > 0) {
        const defaultType = ttData.find(tt => tt.name === 'Credit') || ttData[0];
        setSelectedTransactionType(defaultType);
        setTransactionType(defaultType.name);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const fetchHistory = async () => {
    try {
      // Use selectedBranch if available (for admins filtering), else user branch (default)
      // For history, we want to see ALL if admin selects 'all'
      const queryBranchId = selectedBranch === 'all' ? undefined : selectedBranch;
      const res = await api.get('/purchases', { params: { branchId: queryBranchId } });
      setPurchases(res.data);
    } catch (err) {
      toast.error("Failed to load history");
    }
  };

  useEffect(() => {
    if (activeTab === 'history' && selectedBranch) {
      fetchHistory();
    }
  }, [activeTab, selectedBranch]);

  const filteredPurchases = purchases.filter(p => {
    const matchSearch = (p.supplier?.name || "").toLowerCase().includes(histSearch.toLowerCase()) ||
      p.id.toString().includes(histSearch);

    const pDate = new Date(p.purchaseDate);
    const matchStart = histStartDate ? pDate >= new Date(histStartDate) : true;
    const matchEnd = histEndDate ? pDate <= new Date(new Date(histEndDate).setHours(23, 59, 59)) : true;

    return matchSearch && matchStart && matchEnd;
  });

  // Calculation Logic
  useEffect(() => {
    // Auto-calculate Net, Pure, and Total when inputs change
    const gross = parseFloat(entry.grossWeight) || 0;
    const stone = parseFloat(entry.stoneWeight) || 0;
    const net = gross - stone;

    const touch = parseFloat(entry.purity) || 0;
    const pure = (net * touch) / 100;

    // Use entry's board rate if set, otherwise fallback to global boardRate state
    // Note: boardRate state is available in component scope
    const bRate = entry.boardRate !== '' ? (parseFloat(entry.boardRate) || 0) : (parseFloat(boardRate) || 0);
    const margin = parseFloat(entry.marginPerGram) || 0;
    const grossRate = bRate + margin;

    // Reverse Tax Calculation Logic
    // If taxPercent is explicitly entered (even 0), use it.
    // If empty/undefined, default to 3.
    const taxP = entry.taxPercent !== '' && !isNaN(parseFloat(entry.taxPercent))
      ? parseFloat(entry.taxPercent)
      : 3;

    // --- EXACT LOGIC IMPLEMENTATION BASED ON USER CRITERIA ---

    // 1. GST Rate (Input is "Board Rate" which is Treated as GST Inclusive) -> GST Less
    // Screenshot: [GST Rate] / 103 * 100
    // We assume input taxP (e.g., 3%).
    const gstRateInput = bRate; // The input field
    const gstLessRate = gstRateInput / (1 + (taxP / 100));

    // 2. 995 Rate (Conversion Basis)
    // Screenshot: [GST Less] / [Conversion]
    // Note: conversionFactor is percentage (e.g. 99.5), so we div by (conv/100)
    const convFactor = entry.conversionFactor !== '' && !isNaN(parseFloat(entry.conversionFactor))
      ? parseFloat(entry.conversionFactor)
      : 99.5;

    const rate995 = gstLessRate / (convFactor / 100);

    // 3. Actual Metal Rate for Item = rate995 * (touch / 100)
    // Note: purity is usually 91.6, so divided by 100 => 0.916
    const actualMetalRate = rate995 * (touch / 100);

    const metalValue = net * actualMetalRate;

    const mcPerGram = parseFloat(entry.makingChargePerGram) || 0;
    const mcTotalInput = parseFloat(entry.makingTotal) || 0;

    // Logic: If MC Total is manually entered, use it. Else if MC/g is entered, calc total.
    let finalMC = mcTotalInput;
    if (mcPerGram > 0 && mcTotalInput === 0) {
      finalMC = net * mcPerGram;
    }

    const stRate = parseFloat(entry.stoneRate) || 0;
    const stValue = stone * stRate;

    const other = parseFloat(entry.otherCharges) || 0;

    // Calculate Total Margin
    const marginAmount = parseFloat(entry.marginPerGram) || 0;
    const totalMargin = net * marginAmount;

    let taxable = 0;

    // If "Margin" > 0, use Margin Rule (Taxable = Margin).
    // Else Taxable = Metal + Making + Stone + Other.
    if (totalMargin > 0) {
      taxable = totalMargin;
    } else {
      taxable = metalValue + finalMC + stValue + other;
    }

    // 5. GST (on Taxable Amount)
    const taxPct = parseFloat(entry.taxPercent) || 0;
    const taxAmt = taxable * (taxPct / 100);

    // 6. TDS (on Taxable Amount)
    const tdsPct = parseFloat(entry.tdsPercent) || 0;
    const tdsAmt = taxable * (tdsPct / 100);

    // 7. Grand Total
    const total = taxable + taxAmt;

    setEntry(prev => ({
      ...prev,
      netWeight: net.toFixed(3),
      pureWeight: pure.toFixed(3),
      stoneValue: stValue,
      makingTotal: finalMC, // Update total if calculated
      taxAmount: taxAmt,
      tdsAmount: tdsAmt,
      metalRate: actualMetalRate, // Store calculated Final Rate
      totalAmount: Math.round(total) // Rounding off usually done at end
    }));
  }, [entry.grossWeight, entry.stoneWeight, entry.purity, entry.boardRate, boardRate, entry.marginPerGram, entry.makingChargePerGram, entry.makingTotal, entry.stoneRate, entry.otherCharges, entry.taxPercent, entry.tdsPercent, entry.conversionFactor]);

  const handleEntryChange = (field, value) => {
    setEntry(prev => ({ ...prev, [field]: value }));
  };

  const addEntryToGrid = () => {
    if (!entry.productId) { toast.error("Select a product"); return; }
    if (parseFloat(entry.grossWeight) <= 0) { toast.error("Gross Weight required"); return; }

    const newRow = {
      ...entry,
      id: Date.now(),
      boardRate: entry.boardRate || boardRate,
      conversionFactor: entry.conversionFactor || 99.5,
      taxPercent: entry.taxPercent || 3,
      tdsPercent: entry.tdsPercent || 0
    }; // Temp ID
    setRows([...rows, newRow]);

    // Reset Entry (keep some fields like Board Rate/Touch?)
    setEntry(prev => ({
      ...prev,
      productId: '', productName: '', productCode: '',
      grossWeight: 0, stoneWeight: 0, netWeight: 0, pureWeight: 0,
      makingTotal: 0, stoneValue: 0, otherCharges: 0, totalAmount: 0
    }));
  };

  const removeRow = (index) => {
    setRows(rows.filter((_, i) => i !== index));
  };

  const handleSubmit = async () => {
    try {
      if (!supplier) {
        toast.error('Please select a supplier');
        return;
      }

      const user = JSON.parse(localStorage.getItem('user'));
      // Use user's branch if available, otherwise use selected branch (for super admins)
      const branchIdToUse = user.branchId || selectedBranch;

      if (!branchIdToUse || branchIdToUse === 'all') {
        toast.error('Please select a valid branch');
        return;
      }

      const selectedSupplier = suppliers.find(s => s.id === parseInt(supplier));

      const payload = {
        supplierId: parseInt(supplier),
        supplierName: selectedSupplier?.name || 'Unknown',
        purchaseDate: date,
        paymentMethod: paymentMethod,
        branchId: parseInt(branchIdToUse),
        // New Fields (Pass as metadata or explicit fields if supported)
        invoiceNumber: invoiceNo,
        invoiceDate: invoiceDate,
        costCenter: costCenter,
        amount: parseFloat(0), // Assuming paidAmount is 0 for now, or needs to be defined
        purchaseTypeId: selectedPurchaseType?.id,
        transactionTypeId: selectedTransactionType?.id,
        boardRate: parseFloat(boardRate) || 0,
        items: rows.map(r => ({
          productId: parseInt(r.productId),
          quantity: parseInt(r.quantity),
          grossWeight: parseFloat(r.grossWeight) || 0,
          stoneWeight: parseFloat(r.stoneWeight) || 0,
          netWeight: parseFloat(r.netWeight) || 0,
          purity: parseFloat(r.purity) || 0,
          pureWeight: parseFloat(r.pureWeight) || 0,
          makingCharges: parseFloat(r.makingTotal) || 0,
          stoneValue: parseFloat(r.stoneValue) || 0,
          unitCost: parseFloat(r.unitCost) || parseFloat(boardRate) || 0, // Rate per gram
          taxPercent: parseFloat(r.taxPercent) || 0, // Add tax field to grid if needed
          totalAmount: parseFloat(r.totalAmount) || 0
        })),
        roundOffAmount: manualRoundOff !== '' ? parseFloat(manualRoundOff) : (Math.round(rows.reduce((sum, r) => sum + (parseFloat(r.totalAmount) || 0), 0)) - rows.reduce((sum, r) => sum + (parseFloat(r.totalAmount) || 0), 0))
      };
      await api.post('/purchases', payload);
      toast.success('Purchase Saved & Stock Updated!');
      setRows([]);
      setSupplier('');
      setManualRoundOff(''); // Reset
      setPaymentMethod('Cash');
      // Optional: switch to history
      fetchHistory(); // Refresh history
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to save purchase');
    }
  };

  const handleDelete = (id) => {
    setPurchaseToDelete(id);
    setDeleteModalOpen(true);
  };

  const confirmDelete = async () => {
    if (!purchaseToDelete) return;
    try {
      await api.delete(`/purchases/${purchaseToDelete}`);
      toast.success('Purchase cancelled successfully');
      fetchHistory();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to cancel purchase');
    }
    setDeleteModalOpen(false);
    setPurchaseToDelete(null);
  };

  const grandTotal = rows.reduce((acc, row) => acc + (parseFloat(row.totalAmount) || 0), 0);

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Purchase Management</h1>
          <p className="text-slate-500 text-sm mt-1">Stock Inward & History</p>
        </div>

        {activeTab === 'entry' && (
          <div className="flex items-center gap-3 bg-primary-light px-4 py-2 rounded-xl border border-primary/20">
            <div className="text-right">
              <p className="text-xs text-primary font-medium uppercase tracking-wider">Estimate Total</p>
              <p className="text-2xl font-bold text-primary-dark">₹ {grandTotal.toFixed(2)}</p>
            </div>
            <FiTruck className="text-2xl text-primary" />
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-4 mb-6 border-b border-slate-200">
        <button
          onClick={() => setActiveTab('entry')}
          className={`pb-3 px-4 font-bold flex items-center gap-2 transition-colors border-b-2 ${activeTab === 'entry' ? 'border-primary text-primary' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
        >
          <FiPlus /> New Entry
        </button>
        <button
          onClick={() => setActiveTab('history')}
          className={`pb-3 px-4 font-bold flex items-center gap-2 transition-colors border-b-2 ${activeTab === 'history' ? 'border-primary text-primary' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
        >
          <FiTruck /> Purchase History
        </button>
      </div>

      {activeTab === 'entry' ? (
        <div className="flex flex-col h-[calc(100vh-200px)]">
          {/* Top Toolbar */}
          <div className="bg-white p-2 rounded-t-xl border-b flex gap-2 shadow-sm mb-4">
            <button className="p-2 bg-emerald-600 text-white rounded hover:bg-emerald-700 shadow-sm" title="Save" onClick={handleSubmit}>
              <FiSave size={20} />
            </button>
            <button className="p-2 bg-cyan-600 text-white rounded hover:bg-cyan-700 shadow-sm" title="Print">
              <FiPrinter size={20} />
            </button>
            <button className="p-2 bg-slate-500 text-white rounded hover:bg-slate-600 shadow-sm" title="Clear" onClick={() => setRows([])}>
              <FiRefreshCw size={20} />
            </button>
            <button className="p-2 bg-red-500 text-white rounded hover:bg-red-600 shadow-sm ml-auto" title="Close">
              <FiTrash size={20} />
            </button>
          </div>

          {/* Transaction Header */}
          <div className="bg-white p-6 rounded-xl border border-slate-200 mb-6 shadow-sm">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">

              {/* Row 1 */}
              <div className="md:col-span-1">
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">Reference No</label>
                <input
                  className="w-full h-10 px-3 text-sm border border-slate-300 rounded text-slate-500 bg-slate-50 font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
                  value="(New)"
                  disabled
                />
              </div>

              <div className="md:col-span-1">
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">Cost Center / Branch</label>
                <SearchableSelect
                  options={branches.map(b => ({ value: b.name, label: b.name }))}
                  value={costCenter}
                  onChange={val => {
                    setCostCenter(val);
                    const br = branches.find(b => b.name === val);
                    if (br) setSelectedBranch(br.id.toString());
                  }}
                  placeholder="Select Branch"
                  className="h-10 text-sm border-slate-300"
                  disabled={user?.role !== 'admin'}
                />
              </div>

              <div className="md:col-span-1">
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">Purchase Type</label>
                <SearchableSelect
                  options={purchaseTypes.map(pt => ({ value: pt.id, label: pt.name }))}
                  value={purchaseTypeId}
                  onChange={val => {
                    setPurchaseTypeId(val);
                    const pt = purchaseTypes.find(p => p.id == val);
                    if (pt) setPurchaseType(pt.name);
                  }}
                  placeholder="Select Type"
                  className="h-10 text-sm border-slate-300 font-medium text-slate-700"
                />
              </div>

              <div className="md:col-span-1">
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">Transaction Type</label>
                <SearchableSelect
                  options={transactionTypes.map(tt => ({ value: tt.id, label: tt.name }))}
                  value={selectedTransactionType?.id}
                  onChange={val => {
                    const type = transactionTypes.find(t => t.id === val);
                    setSelectedTransactionType(type);
                    setTransactionType(type?.name || '');
                  }}
                  placeholder="Select Transaction"
                  className="h-10 text-sm border-slate-300 font-medium"
                />
              </div>

              {/* Row 2 */}
              <div className="md:col-span-1">
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">Board Rate (24k)</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">₹</span>
                  <input
                    className="w-full h-10 pl-7 pr-3 text-sm border border-pink-200 rounded bg-pink-50/50 text-pink-700 font-bold focus:ring-2 focus:ring-pink-500/20 focus:border-pink-500 outline-none transition-all"
                    type="number"
                    value={boardRate}
                    onChange={e => setBoardRate(e.target.value)}
                  />
                </div>
              </div>

              <div className="md:col-span-1">
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">Supplier</label>
                <div className="flex gap-2">
                  <div className="flex-1">
                    <SearchableSelect
                      options={suppliers.map(s => ({ value: s.id, label: s.name }))}
                      value={supplier}
                      onChange={val => setSupplier(val)}
                      placeholder="Select Supplier"
                      className="h-10 text-sm border-slate-300"
                    />
                  </div>
                  <button className="h-10 w-10 bg-emerald-50 text-emerald-600 border border-emerald-200 rounded hover:bg-emerald-100 flex items-center justify-center transition-colors">
                    <FiPlus size={18} />
                  </button>
                </div>
              </div>


              <div className="md:col-span-1">
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">Invoice Number</label>
                <input
                  className="w-full h-10 px-3 text-sm border border-slate-300 rounded focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
                  value={invoiceNo}
                  onChange={e => setInvoiceNo(e.target.value)}
                  placeholder="Enter Invoice No"
                />
              </div>

              <div className="md:col-span-1">
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">Invoice Date</label>
                <div className="relative">
                  <DatePicker
                    selected={invoiceDate ? new Date(invoiceDate) : null}
                    onChange={(date) => setInvoiceDate(date ? date.toISOString().split('T')[0] : '')}
                    className="w-full h-10 px-3 border border-slate-300 rounded focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all text-slate-600 font-medium text-sm"
                    placeholderText="dd-mm-yyyy"
                    dateFormat="dd-MM-yyyy"
                    showMonthDropdown
                    showYearDropdown
                    dropdownMode="select"
                    portalId="portal-root"
                  />
                  <div className="absolute right-3 top-2.5 pointer-events-none text-slate-400">
                    <FiRefreshCw className="opacity-0" size={1} /> {/* Spacer/Hack if needed, using generic icon for now or just remove div if not needed. Actually, react-datepicker handles icon via custom input if desired, but native look is fine. */}
                  </div>
                </div>
              </div>
            </div>
          </div>


          {/* Professional Data Grid (Screenshot Style) */}
          <div className="flex-1 overflow-auto bg-white border border-slate-200 rounded-lg shadow-sm h-[calc(100vh-320px)] relative flex flex-col">
            <div className="flex-1 overflow-auto relative">
              <table className="table-fixed w-max min-w-full" style={{ width: Object.values(colWidths).reduce((a, b) => a + b, 0) }}>
                <thead className="sticky top-0 z-20">
                  <tr>
                    <ResizableHeader colKey="index" title="#" align="center" />
                    <ResizableHeader colKey="category" title="LEDGER NAME" />
                    <ResizableHeader colKey="product" title="PRODUCT" />
                    <ResizableHeader colKey="qty" title="QTY" align="right" />
                    <ResizableHeader colKey="gross" title="GROSS" align="right" />
                    <ResizableHeader colKey="stone" title="STONE" align="right" />
                    <ResizableHeader colKey="net" title="NET" align="right" />
                    <ResizableHeader colKey="base" title="BASE T" align="right" />
                    <ResizableHeader colKey="touch" title="TOUCH" align="right" />
                    <ResizableHeader colKey="pure" title="PURE" align="right" />
                    <ResizableHeader colKey="board" title="RATE" align="right" />
                    <ResizableHeader colKey="rate995" title="995 RATE" align="right" />
                    <ResizableHeader colKey="margin" title="MARGIN" align="right" />
                    <ResizableHeader colKey="conv" title="CONV%" align="right" />
                    <ResizableHeader colKey="final" title="FINAL" align="right" />
                    <ResizableHeader colKey="stRate" title="ST RATE" align="right" />
                    <ResizableHeader colKey="makeRate" title="MK/G" align="right" />
                    <ResizableHeader colKey="makeAmt" title="MK AMT" align="right" />
                    <ResizableHeader colKey="stValue" title="ST VAL" align="right" />
                    <ResizableHeader colKey="tax" title="TAX%" align="right" />
                    <ResizableHeader colKey="tds" title="TDS%" align="right" />
                    <ResizableHeader colKey="total" title="TOTAL" align="right" />
                    <ResizableHeader colKey="action" title="ACTIONS" align="center" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {/* Input Row */}
                  <tr className="bg-yellow-50/50 sticky top-9 z-30 transition-colors">
                    <td className="border-r border-slate-100 text-center font-bold text-slate-400 bg-yellow-50/50 text-[10px] uppercase">New</td>
                    <td className="border-r border-slate-100 p-0 bg-white">
                      <SearchableSelect
                        variant="grid"
                        options={categories.map(c => ({ value: c.id, label: c.name }))}
                        value={entry.categoryId}
                        onChange={val => { handleEntryChange('categoryId', val); handleEntryChange('productId', ''); }}
                        placeholder="Cat"
                        className="bg-transparent"
                      />
                    </td>
                    <td className="border-r border-slate-100 p-0 bg-white">
                      <SearchableSelect
                        variant="grid"
                        options={products.filter(p => !entry.categoryId || p.categoryId === parseInt(entry.categoryId)).map(p => ({ value: p.id, label: p.name }))}
                        value={entry.productId}
                        onChange={val => {
                          const p = products.find(x => x.id == val);
                          setEntry(prev => ({
                            ...prev, productId: val, productName: p?.name, productCode: p?.barcode,
                            categoryId: p?.categoryId || prev.categoryId,
                            baseTouch: p?.baseTouch ? parseFloat(p.baseTouch) : 0,
                            purity: p?.baseTouch ? parseFloat(p.baseTouch) : (prev.purity || 0),
                            makingChargePerGram: p?.makingChargeType === 'per_gram' ? parseFloat(p?.makingCharge) : prev.makingChargePerGram,
                            makingTotal: p?.makingChargeType === 'fixed' ? parseFloat(p?.makingCharge) : prev.makingTotal,
                            taxPercent: p?.taxRate ? parseFloat(p?.taxRate) : (prev.taxPercent || 0)
                          }));
                        }}
                        placeholder="Product"
                      />
                    </td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-9 px-2 text-right text-sm border-0 focus:ring-1 focus:ring-inset focus:ring-blue-500 bg-transparent placeholder-slate-300" placeholder="0" value={entry.quantity} onChange={e => handleEntryChange('quantity', e.target.value)} /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-9 px-2 text-right text-sm border-0 focus:ring-1 focus:ring-inset focus:ring-blue-500 bg-transparent placeholder-slate-300" placeholder="0.000" value={entry.grossWeight} onChange={e => handleEntryChange('grossWeight', e.target.value)} /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-9 px-2 text-right text-sm border-0 focus:ring-1 focus:ring-inset focus:ring-blue-500 bg-transparent placeholder-slate-300" placeholder="0.000" value={entry.stoneWeight} onChange={e => handleEntryChange('stoneWeight', e.target.value)} /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-9 px-2 text-right text-sm border-0 bg-slate-50 text-slate-500 cursor-not-allowed font-medium" value={entry.netWeight} disabled /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-9 px-2 text-right text-sm border-0 bg-slate-50 text-slate-500 cursor-not-allowed" value={entry.baseTouch || 0} disabled /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-9 px-2 text-right text-sm border-0 focus:ring-1 focus:ring-inset focus:ring-blue-500 bg-transparent placeholder-slate-300" placeholder="0.00" value={entry.purity} onChange={e => handleEntryChange('purity', e.target.value)} /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-9 px-2 text-right text-sm border-0 bg-slate-50 text-slate-500 cursor-not-allowed font-medium" value={entry.pureWeight} disabled /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-9 px-2 text-right text-sm border-0 bg-slate-50 text-slate-500 cursor-not-allowed" value={entry.boardRate || boardRate} disabled /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-9 px-2 text-right text-sm border-0 bg-slate-50 text-slate-500 cursor-not-allowed font-medium" value={(((entry.boardRate || boardRate || 0) / 1.03) / ((entry.conversionFactor || 99.5) / 100)).toFixed(2)} disabled /></td> {/* Purerate - 3% GST / Conversion % */}
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-9 px-2 text-right text-sm border-0 focus:ring-1 focus:ring-inset focus:ring-blue-500 bg-transparent placeholder-slate-300" placeholder="0.00" value={entry.marginPerGram} onChange={e => handleEntryChange('marginPerGram', e.target.value)} /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-9 px-2 text-right text-sm border-0 focus:ring-1 focus:ring-inset focus:ring-blue-500 bg-transparent placeholder-slate-300" placeholder="0.00" value={entry.conversionFactor} onChange={e => handleEntryChange('conversionFactor', e.target.value)} /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-9 px-2 text-right text-sm border-0 bg-slate-50 text-slate-500 font-semibold cursor-not-allowed" value={entry.metalRate ? parseFloat(entry.metalRate).toFixed(2) : '0.00'} disabled /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-9 px-2 text-right text-sm border-0 focus:ring-1 focus:ring-inset focus:ring-blue-500 bg-transparent placeholder-slate-300" placeholder="0.00" value={entry.stoneRate} onChange={e => handleEntryChange('stoneRate', e.target.value)} /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-9 px-2 text-right text-sm border-0 focus:ring-1 focus:ring-inset focus:ring-blue-500 bg-transparent placeholder-slate-300" placeholder="0.00" value={entry.makingChargePerGram} onChange={e => handleEntryChange('makingChargePerGram', e.target.value)} /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-9 px-2 text-right text-sm border-0 focus:ring-1 focus:ring-inset focus:ring-blue-500 bg-transparent placeholder-slate-300" placeholder="0.00" value={entry.makingTotal} onChange={e => handleEntryChange('makingTotal', e.target.value)} /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-9 px-2 text-right text-sm border-0 bg-slate-50 text-slate-500 cursor-not-allowed" value={entry.stoneValue} disabled /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-9 px-2 text-right text-sm border-0 focus:ring-1 focus:ring-inset focus:ring-blue-500 bg-transparent placeholder-slate-300" placeholder="0.00" value={entry.taxPercent} onChange={e => handleEntryChange('taxPercent', e.target.value)} /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-9 px-2 text-right text-sm border-0 focus:ring-1 focus:ring-inset focus:ring-blue-500 bg-transparent placeholder-slate-300" placeholder="0.00" value={entry.tdsPercent} onChange={e => handleEntryChange('tdsPercent', e.target.value)} /></td>
                    <td className="border-r border-slate-100 text-right px-3 font-bold text-slate-800 bg-yellow-50/50 flex items-center justify-end h-9">₹{entry.totalAmount.toFixed(2)}</td>
                    <td className="p-1 text-center bg-yellow-50/50">
                      <button
                        className="w-full h-7 text-white flex items-center justify-center gap-1 transition-colors font-bold text-[10px] uppercase rounded shadow-sm hover:opacity-90"
                        title="Add Row"
                        onClick={addEntryToGrid}
                        style={{ backgroundColor: theme.primaryColor }}
                      >
                        <FiPlus className="stroke-2" /> ADD
                      </button>
                    </td>
                  </tr>

                  {/* Data Rows */}
                  {rows.length > 0 ? (
                    rows.map((row, index) => (
                      <tr key={index} className="hover:bg-slate-50 group border-b border-slate-100 transition-colors">
                        <td className="border-r border-slate-100 text-center px-2 py-2 text-sm text-slate-500">{index + 1}</td>
                        <td className="border-r border-slate-100 px-3 py-2 text-sm text-slate-700 truncate font-medium">{categories.find(c => c.id === row.categoryId)?.name || '-'}</td>
                        <td className="border-r border-slate-100 px-3 py-2 text-sm text-slate-700 truncate">{row.productName}</td>
                        <td className="border-r border-slate-100 text-right px-3 py-2 text-sm text-slate-600">{row.quantity}</td>
                        <td className="border-r border-slate-100 text-right px-3 py-2 text-sm text-slate-600">{parseFloat(row.grossWeight).toFixed(3)}</td>
                        <td className="border-r border-slate-100 text-right px-3 py-2 text-sm text-slate-600">{parseFloat(row.stoneWeight).toFixed(3)}</td>
                        <td className="border-r border-slate-100 text-right px-3 py-2 text-sm text-slate-800 font-medium">{parseFloat(row.netWeight).toFixed(3)}</td>
                        <td className="border-r border-slate-100 text-right px-3 py-2 text-sm text-slate-600">{row.baseTouch}</td>
                        <td className="border-r border-slate-100 text-right px-3 py-2 text-sm text-slate-600">{parseFloat(row.purity).toFixed(3)}</td>
                        <td className="border-r border-slate-100 text-right px-3 py-2 text-sm text-slate-600">{parseFloat(row.pureWeight).toFixed(3)}</td>
                        <td className="border-r border-slate-100 text-right px-3 py-2 text-sm text-slate-600">{row.boardRate}</td>
                        <td className="border-r border-slate-100 text-right px-3 py-2 text-sm text-slate-800 font-semibold">{(((parseFloat(row.boardRate || 0) / 1.03) / ((parseFloat(row.conversionFactor) || 99.5) / 100))).toFixed(2)}</td> {/* New Display Cell */}
                        <td className="border-r border-slate-100 text-right px-3 py-2 text-sm text-slate-600">{row.marginPerGram}</td>
                        <td className="border-r border-slate-100 text-right px-3 py-2 text-sm text-slate-600">{row.conversionFactor}</td>
                        <td className="border-r border-slate-100 text-right px-3 py-2 text-sm text-slate-800 font-semibold">{parseFloat(row.metalRate).toFixed(2)}</td>
                        <td className="border-r border-slate-100 text-right px-3 py-2 text-sm text-slate-600">{row.stoneRate}</td>
                        <td className="border-r border-slate-100 text-right px-3 py-2 text-sm text-slate-600">{parseFloat(row.makingChargePerGram).toFixed(2)}</td>
                        <td className="border-r border-slate-100 text-right px-3 py-2 text-sm text-slate-600">{parseFloat(row.makingTotal).toFixed(2)}</td>
                        <td className="border-r border-slate-100 text-right px-3 py-2 text-sm text-slate-600">{row.stoneValue}</td>
                        <td className="border-r border-slate-100 text-right px-3 py-2 text-sm text-slate-600">{row.taxPercent}</td>
                        <td className="border-r border-slate-100 text-right px-3 py-2 text-sm text-slate-600">{row.tdsPercent}</td>
                        <td className="border-r border-slate-100 text-right px-3 py-2 text-sm font-bold text-slate-800">{parseFloat(row.totalAmount).toFixed(2)}</td>
                        <td className="text-center py-2 px-1">
                          <div className="flex items-center justify-center gap-2">
                            <button onClick={() => removeRow(index)} className="text-slate-400 hover:text-red-500 transition-colors p-1 rounded hover:bg-red-50">
                              <FiTrash size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))) : (
                    <tr>
                      <td colSpan={23} className="py-8 text-center text-slate-400 italic text-sm">
                        No items added yet. Use the form above to add products.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Footer Pagination / Summary */}
          </div>

          {/* Footer Totals - Simple & Clean */}
          {/* Footer Totals - Compact & Standard */}
          <div className="bg-gray-50 border-t border-gray-200">
            {/* Row 1: Weight & Quantity Totals */}
            <div className="flex justify-end items-center gap-6 px-4 py-2 border-b border-gray-200 text-xs">
              <div className="text-right">
                <span className="text-gray-500 font-semibold mr-2">Total Qty:</span>
                <span className="font-bold text-gray-700">{rows.reduce((sum, r) => sum + (parseFloat(r.quantity) || 0), 0)}</span>
              </div>
              <div className="text-right">
                <span className="text-gray-500 font-semibold mr-2">Total Gross:</span>
                <span className="font-bold text-gray-700">{rows.reduce((sum, r) => sum + (parseFloat(r.grossWeight) || 0), 0).toFixed(3)}</span>
              </div>
              <div className="text-right">
                <span className="text-gray-500 font-semibold mr-2">Total Stone:</span>
                <span className="font-bold text-gray-700">{rows.reduce((sum, r) => sum + (parseFloat(r.stoneWeight) || 0), 0).toFixed(3)}</span>
              </div>
              <div className="text-right">
                <span className="text-gray-500 font-semibold mr-2">Total Net Wt:</span>
                <span className="font-bold text-gray-800 text-sm">{rows.reduce((sum, r) => sum + (parseFloat(r.netWeight) || 0), 0).toFixed(3)} <span className="text-[10px] font-normal text-gray-400">g</span></span>
              </div>
              <div className="text-right">
                <span className="text-gray-500 font-semibold mr-2">Total Pure Wt:</span>
                <span className="font-bold text-gray-700">{rows.reduce((sum, r) => sum + (parseFloat(r.pureWeight) || 0), 0).toFixed(3)}</span>
              </div>
            </div>

            {/* Row 2: Value Totals */}
            <div className="flex justify-end items-center gap-6 px-4 py-2 text-xs bg-white">
              <div className="text-right">
                <span className="text-gray-500 font-semibold mr-2">Stone Value:</span>
                <span className="font-bold text-gray-700">₹{rows.reduce((sum, r) => sum + (parseFloat(r.stoneValue) || 0), 0).toFixed(2)}</span>
              </div>
              <div className="text-right">
                <span className="text-gray-500 font-semibold mr-2">Making Total:</span>
                <span className="font-bold text-gray-700">₹{rows.reduce((sum, r) => sum + (parseFloat(r.makingTotal) || 0), 0).toFixed(2)}</span>
              </div>
              <div className="text-right">
                <span className="text-gray-500 font-semibold mr-2">Total Tax:</span>
                <span className="font-bold text-gray-700">₹{rows.reduce((sum, r) => sum + (parseFloat(r.taxAmount) || 0), 0).toFixed(2)}</span>
              </div>
              <div className="text-right">
                <span className="text-gray-500 font-semibold mr-2">Total TDS:</span>
                <span className="font-bold text-gray-700">₹{rows.reduce((sum, r) => sum + (parseFloat(r.tdsAmount) || 0), 0).toFixed(2)}</span>
              </div>
              <div className="text-right flex items-center gap-2">
                <span className="text-gray-500 font-semibold text-[10px] uppercase">Rounded Off:</span>
                <input
                  type="number"
                  className="w-20 text-right font-bold text-gray-600 border-b border-gray-300 focus:border-blue-500 focus:outline-none bg-transparent h-6"
                  value={manualRoundOff}
                  placeholder={(Math.round(rows.reduce((sum, r) => sum + (parseFloat(r.totalAmount) || 0), 0)) - rows.reduce((sum, r) => sum + (parseFloat(r.totalAmount) || 0), 0)).toFixed(2)}
                  onChange={(e) => setManualRoundOff(e.target.value)}
                  onBlur={() => {
                    // Optional: validation or formatting
                  }}
                />
              </div>
              <div className="text-right bg-blue-50 px-3 py-1 rounded border border-blue-100 ml-2">
                <span className="text-gray-500 font-bold uppercase mr-2 text-[10px]">Net Payable:</span>
                <span className="font-bold text-blue-700 text-base">₹{(rows.reduce((sum, r) => sum + (parseFloat(r.totalAmount) || 0), 0) + (manualRoundOff !== '' ? parseFloat(manualRoundOff) : (Math.round(rows.reduce((sum, r) => sum + (parseFloat(r.totalAmount) || 0), 0)) - rows.reduce((sum, r) => sum + (parseFloat(r.totalAmount) || 0), 0)))).toFixed(2)}</span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div>
          {/* Filters */}
          <div className="card mb-4 border-0 shadow-sm bg-white p-4 rounded-xl flex flex-wrap gap-4 items-end">
            <div className="min-w-[150px]">
              <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Branch</label>
              <select
                value={selectedBranch}
                onChange={e => setSelectedBranch(e.target.value)}
                className="input text-sm p-2 h-10"
                disabled={user?.role !== 'admin'}
              >
                <option value="all">All Branches</option>
                {branches.map(b => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </div>
            <div className="flex-1 min-w-[200px]">
              <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Search Supplier / Inv #</label>
              <input
                type="text"
                placeholder="Search..."
                className="input w-full py-2 border rounded-lg px-3"
                value={histSearch}
                onChange={e => setHistSearch(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Start Date</label>
              <DatePicker
                selected={histStartDate ? new Date(histStartDate) : null}
                onChange={(date) => setHistStartDate(date ? date.toISOString().split('T')[0] : '')}
                className="input py-2 border rounded-lg px-3 w-full text-sm"
                placeholderText="Start Date"
                dateFormat="dd-MM-yyyy"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">End Date</label>
              <DatePicker
                selected={histEndDate ? new Date(histEndDate) : null}
                onChange={(date) => setHistEndDate(date ? date.toISOString().split('T')[0] : '')}
                className="input py-2 border rounded-lg px-3 w-full text-sm"
                placeholderText="End Date"
                dateFormat="dd-MM-yyyy"
              />
            </div>
            <button
              className="text-sm font-bold text-red-500 hover:bg-red-50 px-3 py-2 rounded-lg flex items-center gap-2 transition-colors"
              onClick={() => { setHistSearch(''); setHistStartDate(''); setHistEndDate(''); }}
            >
              <FiRefreshCw size={14} /> Clear
            </button>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
                <tr>
                  <th className="p-4">Date</th>
                  <th className="p-4">Supplier</th>
                  <th className="p-4">Inv No (Ref)</th>
                  <th className="p-4 text-right">Total Amount</th>
                  <th className="p-4 text-center">Method</th>
                  <th className="p-4 text-center">Status</th>
                  <th className="p-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPurchases.length === 0 ? (
                  <tr><td colSpan="6" className="p-8 text-center text-slate-400">No purchase records match your search</td></tr>
                ) : (
                  filteredPurchases.map(p => (
                    <tr key={p.id} className="hover:bg-slate-50/50">
                      <td className="p-4 font-medium">{new Date(p.purchaseDate).toLocaleDateString()}</td>
                      <td className="p-4">{p.supplier?.name || "Unknown"}</td>
                      <td className="p-4 font-mono text-xs text-slate-500">#{p.id}</td>
                      <td className="p-4 text-right font-bold text-slate-700">₹{parseFloat(p.totalAmount).toFixed(2)}</td>
                      <td className="p-4 text-center">
                        <span className="text-[10px] font-bold text-slate-400 border border-slate-200 px-2 py-0.5 rounded uppercase">{p.paymentMethod || 'Cash'}</span>
                      </td>
                      <td className="p-4 text-center">
                        <span className={`px-2 py-1 rounded-full text-xs font-bold uppercase ${p.status === 'CANCELLED' ? 'bg-red-100 text-red-700' : 'bg-primary-light text-primary-dark'}`}>{p.status}</span>
                      </td>
                      <td className="p-4 text-center flex justify-center gap-2">
                        <button
                          onClick={() => setSelectedPurchase(p)}
                          className="p-2 text-slate-400 hover:text-primary hover:bg-primary-light rounded-lg transition-all"
                          title="View Details"
                        >
                          <FiEye size={18} />
                        </button>
                        {p.status !== 'CANCELLED' && (
                          <button
                            onClick={() => handleDelete(p.id)}
                            className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                            title="Cancel Purchase"
                          >
                            <FiTrash size={18} />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )
      }

      {/* Details Modal */}
      {
        selectedPurchase && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={() => setSelectedPurchase(null)}>
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden" onClick={e => e.stopPropagation()}>
              <div className="p-6 border-b flex justify-between items-center bg-slate-50">
                <div>
                  <h3 className="text-xl font-bold text-slate-800">Purchase Details #{selectedPurchase.id}</h3>
                  <p className="text-sm text-slate-500">{new Date(selectedPurchase.purchaseDate).toDateString()} • {selectedPurchase.supplier?.name}</p>
                </div>
                <button onClick={() => setSelectedPurchase(null)} className="text-slate-400 hover:text-slate-600">✕</button>
              </div>

              <div className="p-0 max-h-[60vh] overflow-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-100/50 text-slate-600 font-medium">
                    <tr>
                      <th className="p-3 text-left pl-6">Product</th>
                      <th className="p-3 text-center">Qty</th>
                      <th className="p-3 text-right">Cost</th>
                      <th className="p-3 text-right pr-6">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedPurchase.items?.map(item => (
                      <tr key={item.id}>
                        <td className="p-3 pl-6">{item.product?.name || "Deleted Product"}</td>
                        <td className="p-3 text-center">{item.quantity}</td>
                        <td className="p-3 text-right">₹{parseFloat(item.unitCost).toFixed(2)}</td>
                        <td className="p-3 text-right pr-6 font-bold">₹{(item.quantity * item.unitCost).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="p-6 bg-slate-50 border-t flex justify-between items-center">
                <span className="text-slate-500 font-medium">Total Items: {selectedPurchase.items?.reduce((s, i) => s + i.quantity, 0)}</span>
                <div className="text-xl font-bold text-slate-800">
                  <span className="text-xs text-slate-400 uppercase mr-3">Paid via {selectedPurchase.paymentMethod || 'Cash'}</span>
                  Total: <span className="text-primary">₹{parseFloat(selectedPurchase.totalAmount).toFixed(2)}</span>
                </div>
              </div>
            </div>
          </div>
        )
      }

      <ConfirmationModal
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={confirmDelete}
        title="Cancel Purchase?"
        message="Are you sure you want to cancel this purchase? This will revert the stock inventory. This action cannot be undone."
      />
    </div >
  );
}
