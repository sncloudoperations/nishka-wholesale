import { useState, useEffect } from 'react';
import { useTheme } from '../context/ThemeContext';
import { Resizable } from 'react-resizable';
import api from '@/lib/api';
import { FiPlus, FiTrash, FiSave, FiTruck, FiEye, FiRefreshCw, FiPrinter, FiPlusCircle, FiHexagon } from 'react-icons/fi';
import { toast } from 'react-toastify';
import ConfirmationModal from '@/components/ConfirmationModal';
import SearchableSelect from '@/components/SearchableSelect';
import DatePicker from 'react-datepicker';
import "react-datepicker/dist/react-datepicker.css";
import JewelleryPurchaseCalculationEngine from '../utils/jewelleryPurchaseCalculationEngine';
import StoneSplitupModal from '@/components/StoneSplitupModal';


export default function Purchase() {
  const { theme } = useTheme();

  // Stone Splitup State
  const [showStoneModal, setShowStoneModal] = useState(false);
  const [currentStones, setCurrentStones] = useState([]);

  // Resizable Grid State
  const [rowHeight, setRowHeight] = useState('compact'); // 'compact' | 'standard' | 'comfortable'
  const [colWidths, setColWidths] = useState({
    index: 40,
    category: 150,
    product: 250,
    qty: 70,
    gross: 100,
    stone: 100,
    net: 100,
    base: 90,
    touch: 90,
    pure: 100,
    board: 110,
    rate995: 110,
    margin: 100,
    conv: 90,
    final: 110,
    stRate: 100,
    makeRate: 100,
    makeAmt: 110,
    stValue: 110,
    tax: 80,
    tds: 80,
    total: 130,
    action: 80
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
      <th className={`group relative h-7 px-2 text-[11px] font-semibold text-slate-500 uppercase tracking-widest border-b border-slate-200 bg-slate-50 select-none ${align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : 'text-left'}`} style={{ width: colWidths[colKey] }}>
        <span className="truncate block w-full">{title}</span>
        <div className="absolute right-0 top-1 bottom-1 w-px bg-slate-200" />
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
    categoryId: '',
    productId: '',
    productName: '',
    productCode: '',
    quantity: 1,
    grossWeight: 0,
    stoneWeight: 0,
    netWeight: 0,
    baseTouch: 0,
    purity: '92.000',
    pureWeight: 0,
    boardRate: 0,
    rate995: 0,
    marginPerGram: 0,
    conversionFactor: 99.5,
    metalRate: 0,
    stoneRate: 0,
    makingChargePerGram: 0,
    makingTotal: 0,
    stoneValue: 0,
    otherCharges: 0,
    taxPercent: 3,
    taxAmount: 0,
    taxableAmount: 0,
    metalAmount: 0,
    tdsPercent: 0,
    totalAmount: 0,
    stones: [] // Array of stone details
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

  // Quick Add Supplier State
  const [showSupplierModal, setShowSupplierModal] = useState(false);
  const [states, setStates] = useState([]);
  const [supplierFormData, setSupplierFormData] = useState({
    name: '',
    phone: '',
    state: '',
    gstNumber: '',
    address: '',
    city: '',
    pincode: ''
  });
  const [isSubmittingSupplier, setIsSubmittingSupplier] = useState(false);
  const [verifyingGST, setVerifyingGST] = useState(false);
  const [gstVerified, setGstVerified] = useState(false);

  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    // Init User and Load Persistence
    const storedUser = localStorage.getItem('user');
    let u = null;
    if (storedUser) {
      u = JSON.parse(storedUser);
      setUser(u);
      // Defaults if no persistence
      setSelectedBranch(u.branchId?.toString() || '');
      setCostCenter(u.branchName || 'Main');
      if (u.role === 'admin') {
        api.get('/branches').then(res => setBranches(res.data)).catch(console.error);
      }
    }

    // Load Persisted State
    const savedState = localStorage.getItem('purchaseEntryState');
    if (savedState) {
      try {
        const parsed = JSON.parse(savedState);
        if (parsed.supplier) setSupplier(parsed.supplier);
        if (parsed.date) setDate(parsed.date);
        if (parsed.rows) setRows(parsed.rows);
        if (parsed.paymentMethod) setPaymentMethod(parsed.paymentMethod);
        if (parsed.invoiceNo) setInvoiceNo(parsed.invoiceNo);
        if (parsed.invoiceDate) setInvoiceDate(parsed.invoiceDate);
        if (parsed.costCenter) setCostCenter(parsed.costCenter);
        if (parsed.selectedBranch) setSelectedBranch(parsed.selectedBranch);
        if (parsed.purchaseTypeId) setPurchaseTypeId(parsed.purchaseTypeId);
        if (parsed.transactionType) setTransactionType(parsed.transactionType);
        if (parsed.boardRate) setBoardRate(parsed.boardRate);
        if (parsed.manualRoundOff) setManualRoundOff(parsed.manualRoundOff);
      } catch (e) {
        console.error("Failed to load persistence", e);
      }
    }

    setIsLoaded(true);
  }, []);

  // Save State on Change
  useEffect(() => {
    if (!isLoaded) return;
    const stateToSave = {
      supplier,
      date,
      rows,
      paymentMethod,
      invoiceNo,
      invoiceDate,
      costCenter,
      selectedBranch,
      purchaseTypeId,
      transactionType,
      boardRate,
      manualRoundOff
    };
    localStorage.setItem('purchaseEntryState', JSON.stringify(stateToSave));
  }, [supplier, date, rows, paymentMethod, invoiceNo, invoiceDate, costCenter, selectedBranch, purchaseTypeId, transactionType, boardRate, manualRoundOff, isLoaded]);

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

      // Fetch states for supplier creation
      const { data: stateData } = await api.get('/states');
      setStates(stateData);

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
    // Basic weight calculation
    const gross = parseFloat(entry.grossWeight) || 0;
    const stoneWt = parseFloat(entry.stoneWeight) || 0;
    const net = gross - stoneWt;

    // Use centralized calculation engine
    const results = JewelleryPurchaseCalculationEngine.calculateRow({
      netWeight: net,
      baseTouch: entry.baseTouch,
      touch: entry.purity,
      boardRate: entry.boardRate || boardRate,
      gstPercent: entry.taxPercent,
      stoneAmount: entry.stoneValue // Manual stone amount
    });

    setEntry(prev => ({
      ...prev,
      netWeight: results.netWeight,
      pureWeight: results.pureWeight,
      makingChargePerGram: results.makingPerGram,
      makingTotal: results.makingAmount,
      taxAmount: results.gstAmount,
      metalRate: results.finalRate,
      totalAmount: parseFloat(results.grandTotal),
      rate995: results.rate995,
      metalAmount: results.metalAmount,
      taxableAmount: results.taxableAmount
    }));
  }, [entry.grossWeight, entry.stoneWeight, entry.purity, entry.boardRate, boardRate, entry.stoneValue, entry.taxPercent, entry.baseTouch]);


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
    };
    setRows([...rows, newRow]);

    // Reset Entry (keep some fields like Board Rate/Touch?)
    setEntry(prev => ({
      ...prev,
      productId: '', productName: '', productCode: '',
      quantity: 1, grossWeight: 0, stoneWeight: 0, netWeight: 0, pureWeight: 0,
      metalRate: 0, rate995: 0, metalAmount: 0,
      makingChargePerGram: 0, makingTotal: 0, stoneValue: 0, otherCharges: 0,
      taxAmount: 0, taxableAmount: 0, totalAmount: 0, stones: []
    }));
  };

  const removeRow = (index) => {
    setRows(rows.filter((_, i) => i !== index));
  };

  const handleSubmit = async () => {
    console.log('FRONTEND: Purchase Save Button Clicked');
    try {
      // Step 1: Frontend Validation
      if (!supplier) {
        console.warn('VALIDATION FAILED: No supplier selected');
        toast.error('Please select a supplier');
        return;
      }

      if (rows.length === 0) {
        console.warn('VALIDATION FAILED: No products added');
        toast.error('Please add at least one product before saving');
        return;
      }

      // Check each row for mandatory data
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        if (parseFloat(r.netWeight) <= 0) {
          console.warn(`VALIDATION FAILED: Row ${i + 1} has zero/negative net weight`);
          toast.error(`Product ${r.productName} has invalid Net Weight`);
          return;
        }
        if (parseFloat(r.metalRate) <= 0) {
          console.warn(`VALIDATION FAILED: Row ${i + 1} has zero metal rate`);
          toast.error(`Product ${r.productName} has no metal rate configured`);
          return;
        }
        if (parseFloat(r.taxAmount) < 0) {
          console.warn(`VALIDATION FAILED: Row ${i + 1} has negative tax`);
          toast.error(`Product ${r.productName} has invalid GST calculation`);
          return;
        }
      }

      console.log('VALIDATION SUCCESS: Proceeding to API call');

      const user = JSON.parse(localStorage.getItem('user'));
      const branchIdToUse = user.branchId || selectedBranch;

      if (!branchIdToUse || branchIdToUse === 'all') {
        toast.error('Please select a valid branch');
        return;
      }

      const selectedSupplier = suppliers.find(s => s.id == supplier);

      const payload = {
        supplierId: parseInt(supplier),
        supplierName: selectedSupplier?.name || 'Unknown',
        purchaseDate: date,
        paymentMethod: paymentMethod,
        branchId: parseInt(branchIdToUse),
        invoiceNumber: invoiceNo,
        invoiceDate: invoiceDate,
        costCenter: costCenter,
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
          makingAmount: parseFloat(r.makingTotal) || 0,
          stoneAmount: parseFloat(r.stoneValue) || 0,
          metalAmount: parseFloat(r.metalAmount) || 0,
          baseTouch: parseFloat(r.baseTouch) || 0,
          boardRate: parseFloat(r.boardRate) || 0,
          unitCost: parseFloat(r.metalRate) || 0,
          taxPercent: parseFloat(r.taxPercent) || 0,
          taxAmount: parseFloat(r.taxAmount) || 0,
          totalAmount: parseFloat(r.totalAmount) || 0,
          stones: r.stones
        })),
        roundOffAmount: manualRoundOff !== '' ? parseFloat(manualRoundOff) : (Math.round(rows.reduce((sum, r) => sum + (parseFloat(r.totalAmount) || 0), 0)) - rows.reduce((sum, r) => sum + (parseFloat(r.totalAmount) || 0), 0))
      };

      const response = await api.post('/purchases', payload);
      console.log('API RESPONSE SUCCESS:', response.data);

      toast.success(`Purchase Saved! Voucher: ${response.data.voucherNumber || 'N/A'}`);
      setRows([]);
      setSupplier('');
      setManualRoundOff('');
      setPaymentMethod('Cash');
      localStorage.removeItem('purchaseEntryState'); // Clear Persistence
      fetchHistory();
    } catch (err) {
      console.error('API RESPONSE FAILED:', err.response?.data || err.message);
      toast.error(err.response?.data?.error || 'Failed to save purchase. Check if Posting Rules are configured.');
    }
  };

  const handleSupplierSubmit = async (e) => {
    e.preventDefault();
    if (!supplierFormData.name) {
      toast.error("Supplier name is required");
      return;
    }
    setIsSubmittingSupplier(true);
    try {
      const response = await api.post('/suppliers', supplierFormData);
      toast.success("Supplier added successfully");

      // Refresh suppliers list
      const supRes = await api.get('/suppliers');
      setSuppliers(supRes.data);

      // Select the newly created supplier
      setSupplier(response.data.id);

      setShowSupplierModal(false);
      setSupplierFormData({ name: '', phone: '', state: '', gstNumber: '' });
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.error || "Failed to add supplier");
    } finally {
      setIsSubmittingSupplier(false);
    }
  };

  const verifyGSTIN = async () => {
    const gstin = supplierFormData.gstNumber.trim().toUpperCase();
    if (gstin.length !== 15) {
      toast.error("Enter valid 15-digit GSTIN");
      return;
    }
    setVerifyingGST(true);
    try {
      const { data } = await api.get(`/gst/verify/${gstin}`);
      if (data.valid) {
        setSupplierFormData(prev => ({
          ...prev,
          gstNumber: data.gstin,
          name: data.legalName || data.tradeName || prev.name,
          address: data.address || prev.address,
          city: data.city || prev.city,
          state: data.state || prev.state,
          pincode: data.pincode || prev.pincode
        }));
        setGstVerified(true);
        if (data.manualEntry) {
          toast.warning(data.message || "Please enter details manually.");
        } else {
          toast.success(`Verified: ${data.legalName || data.tradeName}`);
        }
      } else {
        toast.error(data.error || "Invalid GSTIN");
      }
    } catch (err) {
      toast.error("GST Verification failed");
    } finally {
      setVerifyingGST(false);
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
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-xl font-semibold tracking-tighter text-slate-900 uppercase">Purchase Entry</h1>
          <p className="text-slate-500 text-[11px] mt-1 font-semibold tracking-wide uppercase opacity-70">Inventory Management System</p>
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
      <div className="flex gap-6 mb-6 border-b border-slate-200">
        <button
          onClick={() => setActiveTab('entry')}
          className={`pb-2 px-1 font-semibold uppercase tracking-widest flex items-center gap-2 transition-all border-b-2 ${activeTab === 'entry' ? 'border-primary text-primary text-[11px]' : 'border-transparent text-slate-400 hover:text-slate-600 text-[11px]'}`}
        >
          <FiPlusCircle /> New Entry
        </button>
        <button
          onClick={() => setActiveTab('history')}
          className={`pb-2 px-1 font-semibold uppercase tracking-widest flex items-center gap-2 transition-all border-b-2 ${activeTab === 'history' ? 'border-primary text-primary text-[11px]' : 'border-transparent text-slate-400 hover:text-slate-600 text-[11px]'}`}
        >
          <FiTruck /> History
        </button>
      </div>

      {activeTab === 'entry' ? (
        <div className="flex flex-col h-[calc(100vh-140px)] overflow-hidden">
          {/* Top Toolbar */}
          <div className="bg-white p-2 rounded-xl border-slate-200 border shadow-sm mb-3 flex items-center justify-between">
            <div className="flex gap-2">
              <button
                className="flex items-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-lg hover:bg-slate-800 shadow-md transition-all font-semibold text-[11px] uppercase tracking-widest"
                onClick={handleSubmit}
              >
                <FiPlus size={14} /> Create Purchase
              </button>
              <button
                className="flex items-center gap-2 px-3 py-2 bg-white text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 transition-all font-semibold text-[11px] uppercase tracking-widest"
                onClick={() => setRows([])}
              >
                <FiRefreshCw size={12} /> Reset
              </button>
            </div>
            <div className="flex gap-4 items-center">
              <div className="flex flex-col items-end mr-4">
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-[0.2em] mb-0.5">Global Rate (24K)</span>
                <div className="flex items-center gap-1">
                  <span className="text-primary font-semibold text-[11px]">₹</span>
                  <input
                    type="number"
                    className="bg-transparent font-semibold text-primary text-sm focus:outline-none w-24 text-right"
                    value={boardRate}
                    onChange={(e) => setBoardRate(e.target.value)}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Transaction Header Info */}
          <div className="bg-white p-5 rounded-xl border border-slate-200 mb-4 shadow-sm">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">

              {/* Supplier Selection */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-[0.2em] mb-1">Supplier</label>
                <div className="flex gap-2">
                  <div className="flex-1">
                    <SearchableSelect
                      options={suppliers.map(s => ({ value: s.id, label: s.name }))}
                      value={supplier}
                      onChange={val => setSupplier(val)}
                      placeholder="Select Supplier"
                      className="h-8 text-[11px] border-slate-200 rounded-lg bg-slate-50 focus:bg-white transition-all font-semibold"
                    />
                  </div>
                  <button
                    onClick={() => setShowSupplierModal(true)}
                    className="h-8 w-8 bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors flex items-center justify-center shadow-sm"
                    title="Add New Supplier"
                  >
                    <FiPlusCircle size={16} />
                  </button>
                </div>
              </div>

              {/* Invoice Number */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-[0.2em] mb-1">Invoice Number</label>
                <input
                  className="w-full h-8 px-3 text-[11px] border border-slate-200 rounded-lg focus:ring-2 focus:ring-slate-900/5 focus:border-slate-400 outline-none transition-all font-semibold text-slate-700 bg-slate-50 focus:bg-white"
                  value={invoiceNo}
                  onChange={e => setInvoiceNo(e.target.value)}
                  placeholder="Enter Invoice No"
                />
              </div>

              {/* Invoice Date */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-[0.2em] mb-1">Invoice Date</label>
                <div className="relative">
                  <DatePicker
                    selected={invoiceDate ? new Date(invoiceDate) : null}
                    onChange={(date) => setInvoiceDate(date ? date.toISOString().split('T')[0] : '')}
                    className="w-full h-8 px-3 border border-slate-200 rounded-lg focus:ring-2 focus:ring-slate-900/5 focus:border-slate-400 outline-none transition-all text-slate-700 font-semibold text-[11px] bg-slate-50 focus:bg-white"
                    placeholderText="Select Date"
                    dateFormat="dd-MM-yyyy"
                  />
                </div>
              </div>

              {/* Payment Method */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-[0.2em] mb-1">Payment Method</label>
                <select
                  className="w-full h-8 px-3 border border-slate-200 rounded-lg focus:ring-2 focus:ring-slate-900/5 focus:border-slate-400 outline-none transition-all text-slate-700 font-semibold text-[11px] bg-slate-50 focus:bg-white appearance-none cursor-pointer"
                  value={paymentMethod}
                  onChange={e => setPaymentMethod(e.target.value)}
                >
                  <option value="Cash">Cash Transaction</option>
                  <option value="Credit">Credit Transaction</option>
                </select>
              </div>

              {/* Second Row of Header (Branch / Types) */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-[0.2em] mb-1">Branch / Store</label>
                <SearchableSelect
                  options={branches.map(b => ({ value: b.name, label: b.name }))}
                  value={costCenter}
                  onChange={val => {
                    setCostCenter(val);
                    const br = branches.find(b => b.name === val);
                    if (br) setSelectedBranch(br.id.toString());
                  }}
                  placeholder="Select Branch"
                  className="h-8 text-[11px] border-slate-200 rounded-lg font-semibold bg-slate-50"
                  disabled={user?.role !== 'admin'}
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-[0.2em] mb-1">Purchase Type</label>
                <SearchableSelect
                  options={purchaseTypes.map(pt => ({ value: pt.id, label: pt.name }))}
                  value={purchaseTypeId}
                  onChange={val => {
                    setPurchaseTypeId(val);
                    const pt = purchaseTypes.find(p => p.id == val);
                    if (pt) setPurchaseType(pt.name);
                  }}
                  placeholder="Select Type"
                  className="h-8 text-[11px] border-slate-200 rounded-lg font-semibold bg-slate-50"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-[0.2em] mb-1">Transaction Setup</label>
                <SearchableSelect
                  options={transactionTypes.map(tt => ({ value: tt.id, label: tt.name }))}
                  value={selectedTransactionType?.id}
                  onChange={val => {
                    const type = transactionTypes.find(t => t.id === val);
                    setSelectedTransactionType(type);
                    setTransactionType(type?.name || '');
                  }}
                  placeholder="Select Transaction"
                  className="h-8 text-[11px] border-slate-200 rounded-lg font-semibold bg-slate-50"
                />
              </div>
            </div>
          </div>


          {/* Professional Data Grid (Screenshot Style) */}
          <div className="flex-1 bg-white border border-slate-200 rounded-lg shadow-sm min-h-[150px] relative flex flex-col overflow-hidden">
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
                  {/* Input Row - Sticky below header */}
                  <tr className="bg-slate-50 sticky top-[28px] z-30 transition-colors border-b-2 border-slate-200 shadow-sm">
                    <td className="border-r border-slate-100 text-center font-black text-slate-400 bg-slate-50 text-[9px] uppercase tracking-tighter">NEW</td>
                    <td className="border-r border-slate-100 p-0 bg-white">
                      <SearchableSelect
                        variant="grid"
                        options={categories.map(c => ({ value: c.id, label: c.name }))}
                        value={entry.categoryId}
                        onChange={val => { handleEntryChange('categoryId', val); handleEntryChange('productId', ''); }}
                        placeholder="Cat"
                        className="h-7 text-[10px] font-black bg-white"
                      />
                    </td>
                    <td className="border-r border-slate-100 p-0 bg-white shadow-inner">
                      <SearchableSelect
                        variant="grid"
                        options={products.filter(p => !entry.categoryId || p.categoryId === entry.categoryId).map(p => ({ value: p.id, label: p.name }))}
                        value={entry.productId}
                        onChange={val => {
                          const p = products.find(x => x.id == val);
                          setEntry(prev => ({
                            ...prev, productId: val, productName: p?.name, productCode: p?.barcode,
                            categoryId: p?.categoryId || prev.categoryId,
                            baseTouch: p?.baseTouch ? parseFloat(p.baseTouch) : 0,
                            purity: p?.baseTouch ? parseFloat(p.baseTouch) : '92.000',
                            makingChargePerGram: p?.makingChargeType === 'per_gram' ? parseFloat(p?.makingCharge) : prev.makingChargePerGram,
                            makingTotal: p?.makingChargeType === 'fixed' ? parseFloat(p?.makingCharge) : prev.makingTotal,
                            taxPercent: p?.taxRate ? parseFloat(p?.taxRate) : (prev.taxPercent || 3)
                          }));
                        }}
                        placeholder="Product"
                        className="h-7 text-[11px] font-semibold bg-white"
                      />
                    </td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 focus:ring-1 focus:ring-inset focus:ring-slate-900 bg-white font-semibold" placeholder="0" value={entry.quantity || 0} onChange={e => handleEntryChange('quantity', e.target.value)} /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 focus:ring-1 focus:ring-inset focus:ring-slate-900 bg-white font-semibold" placeholder="0.000" value={entry.grossWeight || 0} onChange={e => handleEntryChange('grossWeight', e.target.value)} /></td>
                    <td className="border-r border-slate-100 p-0 bg-white shadow-inner">
                      <div className="flex items-center justify-between px-1">
                        <input
                          type="number"
                          className="w-full h-7 px-1 text-right text-[11px] border-0 focus:ring-0 bg-transparent font-semibold"
                          placeholder="0.000"
                          value={entry.stoneWeight || 0}
                          onChange={e => handleEntryChange('stoneWeight', e.target.value)}
                        />
                        <button
                          onClick={() => {
                            setCurrentStones(entry.stones || []);
                            setShowStoneModal(true);
                          }}
                          className="ml-1 p-0.5 text-primary hover:bg-primary-light rounded transition-colors"
                          title="Manage Stones"
                        >
                          <FiHexagon size={12} />
                        </button>
                      </div>
                    </td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 bg-slate-50 text-slate-800 font-semibold cursor-not-allowed" value={entry.netWeight || 0} disabled /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 bg-slate-50 text-slate-500 cursor-not-allowed font-medium" value={entry.baseTouch || 0} disabled /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 focus:ring-1 focus:ring-inset focus:ring-slate-900 bg-white font-semibold text-slate-900" placeholder="0.00" value={entry.purity || ''} onChange={e => handleEntryChange('purity', e.target.value)} /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 bg-slate-50 text-slate-900 font-semibold cursor-not-allowed" value={entry.pureWeight || 0} disabled /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 bg-slate-50 text-slate-500 cursor-not-allowed font-medium" value={entry.boardRate || boardRate || 0} disabled /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 bg-slate-50 text-slate-900 font-semibold cursor-not-allowed" value={entry.rate995 || 0} disabled /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 focus:ring-1 focus:ring-inset focus:ring-slate-900 bg-white" placeholder="0.00" value={entry.marginPerGram || 0} onChange={e => handleEntryChange('marginPerGram', e.target.value)} /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 focus:ring-1 focus:ring-inset focus:ring-slate-900 bg-white" placeholder="0.00" value={entry.conversionFactor || 99.5} onChange={e => handleEntryChange('conversionFactor', e.target.value)} /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 bg-slate-50 text-slate-900 font-semibold cursor-not-allowed" value={entry.metalRate ? parseFloat(entry.metalRate).toFixed(2) : '0.00'} disabled /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 focus:ring-1 focus:ring-inset focus:ring-slate-900 bg-white" placeholder="0.00" value={entry.stoneRate || 0} onChange={e => handleEntryChange('stoneRate', e.target.value)} /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 focus:ring-1 focus:ring-inset focus:ring-slate-900 bg-white font-semibold" placeholder="0.00" value={entry.makingChargePerGram || 0} onChange={e => handleEntryChange('makingChargePerGram', e.target.value)} /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 bg-slate-50 text-slate-500 cursor-not-allowed font-medium" value={entry.makingTotal || 0} disabled /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 focus:ring-1 focus:ring-inset focus:ring-slate-900 bg-white font-semibold" placeholder="0.00" value={entry.stoneValue || 0} onChange={e => handleEntryChange('stoneValue', e.target.value)} /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 focus:ring-1 focus:ring-inset focus:ring-slate-900 bg-white font-semibold text-slate-900" placeholder="0.00" value={entry.taxPercent || 3} onChange={e => handleEntryChange('taxPercent', e.target.value)} /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 focus:ring-1 focus:ring-inset focus:ring-slate-900 bg-white font-semibold text-slate-800" placeholder="0.00" value={entry.tdsPercent || 0} onChange={e => handleEntryChange('tdsPercent', e.target.value)} /></td>
                    <td className="border-r border-slate-100 text-right px-2 font-semibold text-slate-900 bg-slate-100/50 flex items-center justify-end h-7 text-[11px]">₹{(parseFloat(entry.totalAmount) || 0).toFixed(2)}</td>
                    <td className="p-0.5 text-center bg-slate-50">
                      <button
                        className="w-full h-6 bg-slate-900 text-white flex items-center justify-center gap-1 transition-all font-semibold text-[11px] uppercase rounded-md shadow-sm hover:bg-slate-800 active:scale-95"
                        title="Add Row"
                        onClick={addEntryToGrid}
                      >
                        <FiPlusCircle size={10} /> ADD
                      </button>
                    </td>
                  </tr>

                  {/* Data Rows */}
                  {rows.length > 0 ? (
                    rows.map((row, index) => (
                      <tr key={index} className="hover:bg-slate-50 group border-b border-slate-100 transition-colors">
                        <td className="border-r border-slate-100 text-center px-1 py-1 text-[11px] font-semibold text-slate-400">{index + 1}</td>
                        <td className="border-r border-slate-100 px-2 py-1">
                          <span className="px-1.5 py-0.5 bg-blue-50 text-blue-600 rounded-md text-[11px] font-semibold uppercase tracking-tighter">
                            {categories.find(c => c.id === row.categoryId)?.name?.substring(0, 10) || '-'}
                          </span>
                        </td>
                        <td className="border-r border-slate-100 px-2 py-1 text-[11px] text-slate-900 truncate font-semibold">{row.productName}</td>
                        <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-slate-600 font-semibold">{row.quantity}</td>
                        <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-slate-600 font-semibold">{(parseFloat(row.grossWeight) || 0).toFixed(3)}</td>
                        <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-slate-600 font-semibold">
                          <div className="flex items-center justify-end gap-1">
                            {(parseFloat(row.stoneWeight) || 0).toFixed(3)}
                            {row.stones?.length > 0 && (
                              <span className="text-[9px] bg-slate-100 px-1 rounded text-slate-500 font-bold" title={`${row.stones.length} stones`}>
                                {row.stones.length}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-slate-900 font-semibold bg-slate-50/30">{(parseFloat(row.netWeight) || 0).toFixed(3)}</td>
                        <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-slate-400 font-medium">{row.baseTouch}</td>
                        <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-slate-900 font-semibold">{(parseFloat(row.purity) || 0).toFixed(3)}%</td>
                        <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-slate-900 font-semibold bg-slate-50/30">{(parseFloat(row.pureWeight) || 0).toFixed(3)}</td>
                        <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-slate-400 font-medium">{(parseFloat(row.boardRate) || 0).toLocaleString()}</td>
                        <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-slate-900 font-semibold bg-slate-50/30">{(parseFloat(row.rate995) || 0).toLocaleString()}</td>
                        <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-slate-600 font-medium">{(parseFloat(row.marginPerGram) || 0).toFixed(2)}</td>
                        <td className="border-r border-slate-100 text-right px-2 py-1 text-[10px] text-slate-400 italic">{(parseFloat(row.conversionFactor) || 0).toFixed(1)}%</td>
                        <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-slate-900 font-semibold">{(parseFloat(row.metalRate) || 0).toLocaleString()}</td>
                        <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-slate-600 font-medium">{(parseFloat(row.stoneRate) || 0).toFixed(0)}</td>
                        <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-slate-600 font-semibold">{(parseFloat(row.makingChargePerGram) || 0).toFixed(2)}</td>
                        <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-slate-500 font-medium">{(parseFloat(row.makingTotal) || 0).toFixed(0)}</td>
                        <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-slate-800 font-semibold">{(parseFloat(row.stoneValue) || 0).toFixed(0)}</td>
                        <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-slate-900 font-semibold">{(parseFloat(row.taxPercent) || 0)}%</td>
                        <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-slate-400 font-medium">{(parseFloat(row.tdsPercent) || 0)}%</td>
                        <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] font-semibold text-slate-900 bg-slate-100/50">₹{(parseFloat(row.totalAmount) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                        <td className="text-center py-1 px-1">
                          <button onClick={() => removeRow(index)} className="text-slate-300 hover:text-red-500 transition-all p-1 rounded-md hover:bg-red-50 active:scale-95 shadow-none">
                            <FiTrash size={12} />
                          </button>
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

          {/* Footer Totals - Professional Summary Area */}
          <div className="bg-white border-t border-slate-200 mt-auto">
            <div className="flex flex-col lg:flex-row divide-y lg:divide-y-0 lg:divide-x divide-slate-100">

              {/* Left Side: Inventory Stats Section */}
              <div className="flex-1 p-3 flex flex-wrap items-center gap-x-8 gap-y-4 bg-slate-50/30">
                <div className="flex flex-col">
                  <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-widest mb-1 opacity-80">Total Qty</span>
                  <div className="flex items-baseline gap-1">
                    <span className="text-base font-semibold text-slate-900 leading-none">{rows.reduce((sum, r) => sum + (parseFloat(r.quantity) || 0), 0)}</span>
                    <span className="text-[11px] font-semibold text-slate-400 uppercase">Items</span>
                  </div>
                </div>

                <div className="h-6 w-px bg-slate-200 hidden md:block" />

                <div className="flex flex-col">
                  <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-widest mb-1 opacity-80">Gross Wt</span>
                  <div className="flex items-baseline gap-1">
                    <span className="text-[11px] font-semibold text-slate-700 leading-none">{rows.reduce((sum, r) => sum + (parseFloat(r.grossWeight) || 0), 0).toFixed(3)}</span>
                    <span className="text-[11px] font-semibold text-slate-400 uppercase">g</span>
                  </div>
                </div>

                <div className="flex flex-col">
                  <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-widest mb-1 opacity-80">Stone Wt</span>
                  <div className="flex items-baseline gap-1">
                    <span className="text-[11px] font-semibold text-slate-700 leading-none">{rows.reduce((sum, r) => sum + (parseFloat(r.stoneWeight) || 0), 0).toFixed(3)}</span>
                    <span className="text-[11px] font-semibold text-slate-400 uppercase">g</span>
                  </div>
                </div>

                <div className="flex flex-col">
                  <span className="text-[11px] font-semibold text-slate-900 uppercase tracking-widest mb-1">Net Weight</span>
                  <div className="flex items-baseline gap-1">
                    <span className="text-base font-semibold text-slate-900 leading-none">{rows.reduce((sum, r) => sum + (parseFloat(r.netWeight) || 0), 0).toFixed(3)}</span>
                    <span className="text-[11px] font-semibold text-slate-900 uppercase">g</span>
                  </div>
                </div>

                <div className="h-6 w-px bg-slate-200 hidden md:block" />

                <div className="flex flex-col">
                  <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-widest mb-1 opacity-80">Pure Wt</span>
                  <div className="flex items-baseline gap-1">
                    <span className="text-[11px] font-semibold text-slate-900 leading-none">{rows.reduce((sum, r) => sum + (parseFloat(r.pureWeight) || 0), 0).toFixed(3)}</span>
                    <span className="text-[11px] font-semibold text-slate-500 uppercase">g</span>
                  </div>
                </div>
              </div>

              {/* Right Side: Financial Summary & Actions */}
              <div className="w-full lg:w-[400px] p-4 bg-white flex flex-col gap-4">
                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Taxable Amt</span>
                    <span className="text-[11px] font-semibold text-slate-700">₹ {rows.reduce((sum, r) => sum + (parseFloat(r.taxableAmount || r.metalAmount + r.makingTotal + r.stoneValue) || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">GST Total</span>
                    <span className="text-[11px] font-semibold text-slate-700">₹ {rows.reduce((sum, r) => sum + (parseFloat(r.taxAmount) || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                  </div>
                  <div className="flex justify-between items-center pt-2 border-t border-slate-50">
                    <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Round Off</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        step="0.01"
                        className="w-20 text-right font-semibold text-slate-600 border border-slate-200 rounded px-1.5 py-0.5 focus:border-slate-900 focus:outline-none bg-slate-50 text-[11px]"
                        value={manualRoundOff}
                        onChange={(e) => setManualRoundOff(e.target.value)}
                        placeholder="0.00"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <div className="bg-slate-900 px-4 py-3 rounded-xl flex justify-between items-center shadow-lg shadow-slate-200 transition-all hover:scale-[1.01]">
                    <span className="text-white/60 font-semibold uppercase text-[11px] tracking-[0.2em]">Grand Total</span>
                    <span className="text-white font-semibold text-2xl tracking-tight">
                      ₹ {(rows.reduce((sum, r) => sum + (parseFloat(r.totalAmount) || 0), 0) + (manualRoundOff !== '' ? parseFloat(manualRoundOff) : (Math.round(rows.reduce((sum, r) => sum + (parseFloat(r.totalAmount) || 0), 0)) - rows.reduce((sum, r) => sum + (parseFloat(r.totalAmount) || 0), 0)))).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>

                  <button
                    onClick={handleSubmit}
                    disabled={rows.length === 0}
                    className={`w-full py-3 rounded-xl font-semibold text-[11px] uppercase tracking-[0.25em] shadow-sm transition-all flex items-center justify-center gap-2
                      ${rows.length > 0
                        ? 'bg-primary text-white hover:bg-primary-dark active:scale-[0.98]'
                        : 'bg-slate-100 text-slate-400 cursor-not-allowed'}`}
                  >
                    <FiSave size={14} />
                    Complete Save
                  </button>
                </div>
              </div>

            </div>
          </div>
        </div>
      ) : (
        <div>
          {/* Filters */}
          <div className="card mb-4 border-0 shadow-sm bg-white p-4 rounded-xl flex flex-wrap gap-4 items-end">
            <div className="min-w-[150px]">
              <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-widest mb-1.5 opacity-80 uppercase">Branch</label>
              <select
                value={selectedBranch}
                onChange={e => setSelectedBranch(e.target.value)}
                className="w-full h-8 px-3 text-[11px] border border-slate-200 rounded-lg focus:ring-2 focus:ring-slate-900/5 focus:border-slate-400 outline-none transition-all font-semibold text-slate-700 bg-slate-50 focus:bg-white appearance-none cursor-pointer"
                disabled={user?.role !== 'admin'}
              >
                <option value="all">All Branches</option>
                {branches.map(b => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </div>
            <div className="flex-1 min-w-[200px]">
              <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-widest mb-1.5 opacity-80 uppercase">Search Supplier / Inv #</label>
              <input
                type="text"
                placeholder="Search..."
                className="w-full h-8 px-3 text-[11px] border border-slate-200 rounded-lg focus:ring-2 focus:ring-slate-900/5 focus:border-slate-400 outline-none transition-all font-semibold text-slate-700 bg-slate-50 focus:bg-white"
                value={histSearch}
                onChange={e => setHistSearch(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-widest mb-1.5 opacity-80 uppercase">Start Date</label>
              <DatePicker
                selected={histStartDate ? new Date(histStartDate) : null}
                onChange={(date) => setHistStartDate(date ? date.toISOString().split('T')[0] : '')}
                className="w-full h-8 px-3 text-[11px] border border-slate-200 rounded-lg focus:ring-2 focus:ring-slate-900/5 focus:border-slate-400 outline-none transition-all font-semibold text-slate-700 bg-slate-50 focus:bg-white"
                placeholderText="Start Date"
                dateFormat="dd-MM-yyyy"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-widest mb-1.5 opacity-80 uppercase">End Date</label>
              <DatePicker
                selected={histEndDate ? new Date(histEndDate) : null}
                onChange={(date) => setHistEndDate(date ? date.toISOString().split('T')[0] : '')}
                className="w-full h-8 px-3 text-[11px] border border-slate-200 rounded-lg focus:ring-2 focus:ring-slate-900/5 focus:border-slate-400 outline-none transition-all font-semibold text-slate-700 bg-slate-50 focus:bg-white"
                placeholderText="End Date"
                dateFormat="dd-MM-yyyy"
              />
            </div>
            <button
              className="text-[11px] uppercase tracking-widest font-semibold text-red-500 hover:bg-red-50 px-3 h-8 rounded-lg flex items-center gap-2 transition-colors border border-red-100"
              onClick={() => { setHistSearch(''); setHistStartDate(''); setHistEndDate(''); }}
            >
              <FiRefreshCw size={12} /> Clear
            </button>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
                <tr>
                  <th className="p-4 text-[11px] font-semibold uppercase">Date</th>
                  <th className="p-4 text-[11px] font-semibold uppercase">Supplier</th>
                  <th className="p-4 text-[11px] font-semibold uppercase">Inv No (Ref)</th>
                  <th className="p-4 text-right text-[11px] font-semibold uppercase">Total Amount</th>
                  <th className="p-4 text-center text-[11px] font-semibold uppercase">Method</th>
                  <th className="p-4 text-center text-[11px] font-semibold uppercase">Status</th>
                  <th className="p-4 text-center text-[11px] font-semibold uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPurchases.length === 0 ? (
                  <tr><td colSpan="7" className="p-8 text-center text-slate-400 font-semibold text-[11px]">No purchase records match your search</td></tr>
                ) : (
                  filteredPurchases.map(p => (
                    <tr key={p.id} className="hover:bg-slate-50/50">
                      <td className="p-4 font-semibold text-[11px]">{new Date(p.purchaseDate).toLocaleDateString()}</td>
                      <td className="p-4 text-[11px] font-semibold text-slate-700">{p.supplier?.name || "Unknown"}</td>
                      <td className="p-4 font-mono text-[11px] text-slate-500 font-semibold">#{p.id}</td>
                      <td className="p-4 text-right font-semibold text-slate-700 text-[11px]">₹{parseFloat(p.totalAmount).toFixed(2)}</td>
                      <td className="p-4 text-center">
                        <span className="text-[11px] font-semibold text-slate-400 border border-slate-200 px-2 py-0.5 rounded uppercase">{p.paymentMethod || 'Cash'}</span>
                      </td>
                      <td className="p-4 text-center">
                        <span className={`px-2 py-1 rounded-full text-[11px] font-semibold uppercase ${p.status === 'CANCELLED' ? 'bg-red-100 text-red-700' : 'bg-primary-light text-primary-dark'}`}>{p.status}</span>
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
                  <h3 className="text-xl font-semibold text-slate-800 uppercase tracking-tight">Purchase Details #{selectedPurchase.id}</h3>
                  <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">{new Date(selectedPurchase.purchaseDate).toDateString()} • {selectedPurchase.supplier?.name}</p>
                </div>
                <button onClick={() => setSelectedPurchase(null)} className="text-slate-400 hover:text-slate-600">✕</button>
              </div>

              <div className="p-0 max-h-[60vh] overflow-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-100/50 text-slate-600 font-semibold uppercase">
                    <tr>
                      <th className="p-3 text-left pl-6 text-[11px]">Product</th>
                      <th className="p-3 text-center text-[11px]">Qty</th>
                      <th className="p-3 text-right text-[11px]">Cost</th>
                      <th className="p-3 text-right pr-6 text-[11px]">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedPurchase.items?.map(item => (
                      <tr key={item.id}>
                        <td className="p-3 pl-6 text-[11px] font-semibold">{item.product?.name || "Deleted Product"}</td>
                        <td className="p-3 text-center text-[11px] font-semibold">{item.quantity}</td>
                        <td className="p-3 text-right text-[11px] font-semibold">₹{parseFloat(item.unitCost).toFixed(2)}</td>
                        <td className="p-3 text-right pr-6 font-semibold text-[11px]">₹{(item.quantity * item.unitCost).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="p-6 bg-slate-50 border-t flex justify-between items-center">
                <span className="text-slate-500 font-semibold text-[11px] uppercase">Total Items: {selectedPurchase.items?.reduce((s, i) => s + i.quantity, 0)}</span>
                <div className="text-lg font-semibold text-slate-800 uppercase">
                  <span className="text-[11px] text-slate-400 uppercase mr-3">Paid via {selectedPurchase.paymentMethod || 'Cash'}</span>
                  Total: <span className="text-primary">₹{parseFloat(selectedPurchase.totalAmount).toFixed(2)}</span>
                </div>
              </div>
            </div>
          </div>
        )
      }

      <StoneSplitupModal
        isOpen={showStoneModal}
        onClose={() => setShowStoneModal(false)}
        initialStones={currentStones}
        onSave={(updatedStones, totalWt, totalVal) => {
          setEntry(prev => ({
            ...prev,
            stones: updatedStones,
            stoneWeight: totalWt,
            stoneValue: totalVal
          }));
        }}
      />

      <ConfirmationModal
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={confirmDelete}
        title="Cancel Purchase?"
        message="Are you sure you want to cancel this purchase? This will revert the stock inventory. This action cannot be undone."
      />

      {/* Quick Add Supplier Modal */}
      {showSupplierModal && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => setShowSupplierModal(false)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden" onClick={e => e.stopPropagation()}>
            <div className="p-6 border-b flex justify-between items-center bg-slate-50">
              <h3 className="text-lg font-bold text-slate-800 uppercase tracking-tight">Quick Add Supplier</h3>
              <button onClick={() => { setShowSupplierModal(false); setGstVerified(false); }} className="text-slate-400 hover:text-slate-600 text-xl font-bold">✕</button>
            </div>

            <form onSubmit={handleSupplierSubmit} className="p-6 space-y-4 max-h-[70vh] overflow-y-auto custom-scrollbar">
              {/* GST Lookup */}
              <div className="bg-slate-900 text-white p-4 rounded-xl space-y-3 shadow-lg">
                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400">GST Number Lookup</label>
                <div className="flex gap-2">
                  <input
                    className="flex-1 h-9 px-3 bg-white/10 border border-white/20 rounded-lg text-sm font-mono uppercase focus:bg-white/20 outline-none transition-all"
                    placeholder="15-DIGIT GSTIN"
                    value={supplierFormData.gstNumber}
                    onChange={e => {
                      setSupplierFormData({ ...supplierFormData, gstNumber: e.target.value.toUpperCase() });
                      setGstVerified(false);
                    }}
                    maxLength={15}
                  />
                  <button
                    type="button"
                    onClick={verifyGSTIN}
                    disabled={verifyingGST || supplierFormData.gstNumber.length !== 15}
                    className={`px-4 h-9 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${gstVerified ? 'bg-green-500 hover:bg-green-600' : 'bg-amber-500 hover:bg-amber-600'} disabled:opacity-50`}
                  >
                    {verifyingGST ? '...' : gstVerified ? '✓ Verified' : 'Verify'}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-1">Supplier Name *</label>
                <input
                  required
                  className="w-full h-9 px-3 text-sm border border-slate-200 rounded-lg focus:ring-2 focus:ring-slate-900/5 focus:border-slate-400 outline-none transition-all font-medium"
                  value={supplierFormData.name}
                  onChange={e => setSupplierFormData({ ...supplierFormData, name: e.target.value })}
                  placeholder={gstVerified ? "Auto-filled from GST" : "Enter supplier name"}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-1">Phone Number</label>
                  <input
                    className="w-full h-9 px-3 text-sm border border-slate-200 rounded-lg focus:ring-2 focus:ring-slate-900/5 focus:border-slate-400 outline-none transition-all font-medium"
                    value={supplierFormData.phone}
                    onChange={e => setSupplierFormData({ ...supplierFormData, phone: e.target.value })}
                    placeholder="Phone"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-1">State</label>
                  <select
                    className="w-full h-9 px-3 text-sm border border-slate-200 rounded-lg focus:ring-2 focus:ring-slate-900/5 focus:border-slate-400 outline-none transition-all font-medium bg-slate-50"
                    value={supplierFormData.state}
                    onChange={e => setSupplierFormData({ ...supplierFormData, state: e.target.value })}
                  >
                    <option value="">Select State</option>
                    {states.map(s => (
                      <option key={s.id} value={s.name}>{s.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-1">Address</label>
                <textarea
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:ring-2 focus:ring-slate-900/5 focus:border-slate-400 outline-none transition-all font-medium"
                  rows="2"
                  value={supplierFormData.address}
                  onChange={e => setSupplierFormData({ ...supplierFormData, address: e.target.value })}
                  placeholder="Business address"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-1">City</label>
                  <input
                    className="w-full h-9 px-3 text-sm border border-slate-200 rounded-lg focus:ring-2 focus:ring-slate-900/5 focus:border-slate-400 outline-none transition-all font-medium"
                    value={supplierFormData.city}
                    onChange={e => setSupplierFormData({ ...supplierFormData, city: e.target.value })}
                    placeholder="City"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-1">Pincode</label>
                  <input
                    className="w-full h-9 px-3 text-sm border border-slate-200 rounded-lg focus:ring-2 focus:ring-slate-900/5 focus:border-slate-400 outline-none transition-all font-medium"
                    value={supplierFormData.pincode}
                    onChange={e => setSupplierFormData({ ...supplierFormData, pincode: e.target.value })}
                    placeholder="Pincode"
                  />
                </div>
              </div>

              <div className="pt-4 flex gap-3 sticky bottom-0 bg-white border-t mt-4">
                <button
                  type="button"
                  onClick={() => { setShowSupplierModal(false); setGstVerified(false); }}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 font-bold text-[11px] uppercase tracking-widest text-slate-500 hover:bg-slate-50 transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingSupplier}
                  className="flex-1 py-2.5 rounded-xl bg-slate-900 text-white font-bold text-[11px] uppercase tracking-widest hover:bg-slate-800 transition-all shadow-lg shadow-slate-200 disabled:opacity-50"
                >
                  {isSubmittingSupplier ? 'Saving...' : 'Save Supplier'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div >
  );
}
