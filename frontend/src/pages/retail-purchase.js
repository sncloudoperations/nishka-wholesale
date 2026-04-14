import React, { useState, useEffect } from 'react';
import { useTheme } from '../context/ThemeContext';
import { Resizable } from 'react-resizable';
import api, { getServerUrl } from '@/lib/api';
import { FiPlus, FiTrash, FiTrash2, FiSave, FiTruck, FiEye, FiRefreshCw, FiPrinter, FiPlusCircle, FiHexagon, FiChevronDown, FiChevronUp, FiSearch, FiTag, FiActivity, FiList, FiClock, FiUser, FiCalendar, FiUploadCloud, FiMaximize, FiMinimize, FiLayers, FiImage, FiEdit2, FiCheck, FiX } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { showDeleteConfirm, showSuccess, showError, showConfirm } from '@/utils/sweetAlert';
import SearchableSelect from '@/components/SearchableSelect';
import TableSearchableSelect from '@/components/TableSearchableSelect';
import useFullScreen from '@/hooks/useFullScreen';
import DatePicker from 'react-datepicker';
import "react-datepicker/dist/react-datepicker.css";
import OtherChargesModal from '@/components/OtherChargesModal';
import JewelleryRetailPurchaseCalculationEngine from '../utils/jewelleryRetailPurchaseCalculationEngine';
import StoneSplitupModal from '@/components/StoneSplitupModal';
import RetailPurchaseInvoice from '@/components/RetailPurchaseInvoice';
import DynamicInvoice from '@/components/DynamicInvoice';
import PlatinumSplitupModal from '@/components/PlatinumSplitupModal';
import { useReactToPrint } from 'react-to-print';
import { useRef } from 'react';
import Toggle from '@/components/Toggle';
import ExcelImportModal from '@/components/ExcelImportModal';

export default function RetailPurchase() {
  const { theme } = useTheme();
  const { isFullscreen, toggleFullScreen } = useFullScreen();
  const moduleRef = useRef(null);
  const isModuleFullscreen = isFullscreen;

  // Stone Splitup State
  const [showStoneModal, setShowStoneModal] = useState(false);
  const [currentStones, setCurrentStones] = useState([]);

  // Platinum Splitup State
  const [showPlatinumModal, setShowPlatinumModal] = useState(false);
  const [currentPlatinum, setCurrentPlatinum] = useState([]);

  // Resizable Grid State
  const [rowHeight, setRowHeight] = useState('compact'); // 'compact' | 'standard' | 'comfortable'
  const [colWidths, setColWidths] = useState({
    index: 40,
    category: 150,
    product: 250,
    qty: 70,
    gross: 100,
    stone: 100,
    platinum: 100,
    net: 100,
    base: 90,
    touch: 90,
    pure: 100,
    board: 110,
    rate995: 110,
    mrpType: 80,
    mkgPct: 80,
    mkgGram: 80,
    pcRate: 80,
    margin: 100,
    conv: 90,
    final: 110,
    hsn: 100,
    itemPure: 100,
    itemPure: 100,
    pureDiff: 100,
    metalVal: 110,
    stRate: 100,
    makeRate: 100,
    makeAmt: 110,
    stValue: 110,
    tax: 80,
    tds: 80,
    otherChg: 100,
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
  const ResizableHeader = ({ colKey, title, align = 'left', hidden = false }) => {
    if (hidden) return null;
    return (
      <Resizable
        width={colWidths[colKey]}
        height={0}
        handle={
          <span
            className="react-resizable-handle group-hover:bg-primary/50 transition-colors"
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
};

  // ... rest of component
  const [activeTab, setActiveTab] = useState('entry'); // 'entry' | 'history'
  const [headerCollapsed, setHeaderCollapsed] = useState(false);
  const [invoiceSettings, setInvoiceSettings] = useState(null);
  const [companyProfile, setCompanyProfile] = useState(null);
  const printRef = useRef();

  const handlePrint = useReactToPrint({
    contentRef: printRef,
  });

  useEffect(() => {
    fetchInvoiceSettings();
    api.get('/company').then(res => setCompanyProfile(res.data)).catch(console.error);
  }, []);

  const fetchInvoiceSettings = async () => {
    const user = JSON.parse(localStorage.getItem('user'));
    const branchId = user?.branchId;
    if (branchId) {
      try {
        const res = await api.get(`/branches/${branchId}`);
        setInvoiceSettings(res.data?.invoiceSettings);
      } catch (err) {
        console.error('Failed to fetch invoice settings', err);
      }
    }
  };
  const [products, setProducts] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [metalRates, setMetalRates] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [rows, setRows] = useState([]); // Empty initially, added via Entry form
  const [selectedPurchaseType, setSelectedPurchaseType] = useState(null);
  const [transactionTypes, setTransactionTypes] = useState([]);
  const [selectedTransactionType, setSelectedTransactionType] = useState(null);

  const [supplier, setSupplier] = useState('');
  const [date, setDate] = useState(theme.companyProfile?.billDate ? new Date(theme.companyProfile.billDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]);
  const [paymentMethod, setPaymentMethod] = useState('Credit');

  // New Header Fields
  const [invoiceNo, setInvoiceNo] = useState(''); // Purchase Invoice Number
  const [invoiceDate, setInvoiceDate] = useState('');
  const [costCenter, setCostCenter] = useState('Main');
  const [purchaseType, setPurchaseType] = useState('Purchase');
  const [transactionType, setTransactionType] = useState('Credit');
  const [boardRate, setBoardRate] = useState(0); // 24k Board Rate
  const [customerName, setCustomerName] = useState('');
  const [manualRoundOff, setManualRoundOff] = useState(''); // Allow manual override
  const [otherCharges, setOtherCharges] = useState([]); // Array of additional charges
  const [showOtherChargesModal, setShowOtherChargesModal] = useState(false);
  const [taxFree, setTaxFree] = useState(false);
  const [touchwise, setTouchwise] = useState(false);
  const [prnId, setPrnId] = useState('');
  const [prns, setPrns] = useState([]);
  const [loadingPrns, setLoadingPrns] = useState(false);

  // Line Item Entry State
  const [entry, setEntry] = useState({
    category: '',
    categoryId: '',
    productId: '',
    productName: '',
    productCode: '',
    hsn: '',
    quantity: 1,
    grossWeight: 0,
    stoneWeight: 0,
    platinumWeight: 0,
    netWeight: 0,
    baseTouch: 0,
    purity: '92.000',
    pureWeight: 0,
    itemPureWeight: 0,
    pureDifference: 0,
    metalValue: 0,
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
    platinumAmount: 0,
    totalAmount: 0,
    makingPercentage: '',
    makingGram: '',
    pieceRate: '',
    stones: [], // Array of stone details
    platinum: [] // Array of platinum details
  });

  // Inline Editing State
  const [editingRowIndex, setEditingRowIndex] = useState(null);
  const [editEntry, setEditEntry] = useState(null);
  const [showEditPuritySuggestions, setShowEditPuritySuggestions] = useState(false);
  const editPurityRef = useRef(null);

  // Details Modal
  const [selectedPurchase, setSelectedPurchase] = useState(null);
  const [expandedItems, setExpandedItems] = useState([]); // Array of item IDs to show stones for
  const [showPrintInvoice, setShowPrintInvoice] = useState(false);
  const [activeDetailsTab, setActiveDetailsTab] = useState('items'); // 'items' or 'skus'
  const [skuSearch, setSkuSearch] = useState('');
  const [expandedBarcodes, setExpandedBarcodes] = useState([]); // For full detail view of a barcode
  const [zoom, setZoom] = useState(null); // id of barcode being zoomed
  const [lensPos, setLensPos] = useState({ x: 0, y: 0 });
  const zoomImgRef = useRef(null);

  // History Tab Expansion State
  const [expandedHistoryRows, setExpandedHistoryRows] = useState([]);
  const toggleHistoryRow = (id) => {
    setExpandedHistoryRows(prev => 
      prev.includes(id) ? prev.filter(rid => rid !== id) : [...prev, id]
    );
  };

  const handleZoomMouseMove = (e) => {
    if (!zoomImgRef.current) return;
    const { left, top, width, height } = zoomImgRef.current.getBoundingClientRect();
    const x = ((e.pageX - left - window.scrollX) / width) * 100;
    const y = ((e.pageY - top - window.scrollY) / height) * 100;
    setLensPos({ x, y });
  };

  // Audit Trail State
  const [showAuditModal, setShowAuditModal] = useState(false);
  const [selectedVoucher, setSelectedVoucher] = useState(null);
  const [auditEntries, setAuditEntries] = useState([]);
  const [auditLoading, setAuditLoading] = useState(false);

  // Filter State
  const [histStartDate, setHistStartDate] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().split('T')[0];
  });
  const [histEndDate, setHistEndDate] = useState(new Date().toISOString().split('T')[0]);
  const [histSearch, setHistSearch] = useState('');

  // Branch Logic
  const [branches, setBranches] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedBranch, setSelectedBranch] = useState('');
  const purityOptions = [
    { value: '91.600', label: '22K (916)' },
    { value: '99.900', label: '24K (999)' },
    { value: '75.000', label: '18K (750)' },
    { value: '58.500', label: '14K (585)' },
    { value: '95.000', label: 'PT950 (Platinum)' },
    { value: '92.500', label: '925 (Silver)' },
    { value: '100.000', label: 'Pure (100)' }
  ];
  const [user, setUser] = useState(null);
  const [showImportModal, setShowImportModal] = useState(false);



  const [purchaseTypes, setPurchaseTypes] = useState([]);
  const [purchaseTypeId, setPurchaseTypeId] = useState('');
  const [showPuritySuggestions, setShowPuritySuggestions] = useState(false);
  const purityRef = useRef(null);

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
      // ALWAYS default to user's assigned branch on page load
      const initialBranchId = u.branchId?.toString() || '';
      setSelectedBranch(initialBranchId);
      setCostCenter(u.branchName || 'Main');
      const isGlobal = u.role === 'admin' || u.branchType === 'HEAD_OFFICE';
      if (isGlobal) {
        api.get('/branches').then(res => setBranches(res.data)).catch(console.error);
      }
    }

    // Load Persisted State
    const savedState = localStorage.getItem('retailPurchaseEntryState');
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
        // Do NOT restore selectedBranch from persistence to ensure it defaults to user's branch every time
        // if (parsed.selectedBranch) setSelectedBranch(parsed.selectedBranch);
        if (parsed.purchaseTypeId) setPurchaseTypeId(parsed.purchaseTypeId);
        if (parsed.transactionType) setTransactionType(parsed.transactionType);
        if (parsed.boardRate) setBoardRate(parsed.boardRate);
        if (parsed.manualRoundOff) setManualRoundOff(parsed.manualRoundOff);
        if (parsed.otherCharges) setOtherCharges(parsed.otherCharges);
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
      // selectedBranch removed from persistence
      purchaseTypeId,
      transactionType,
      boardRate,
      manualRoundOff,
      otherCharges
    };
    localStorage.setItem('retailPurchaseEntryState', JSON.stringify(stateToSave));
  }, [supplier, date, rows, paymentMethod, invoiceNo, invoiceDate, costCenter, purchaseTypeId, transactionType, boardRate, manualRoundOff, isLoaded]);

  useEffect(() => {
    function handleClickOutside(event) {
      if (purityRef.current && !purityRef.current.contains(event.target)) {
        setShowPuritySuggestions(false);
      }
      if (editPurityRef.current && !editPurityRef.current.contains(event.target)) {
        setShowEditPuritySuggestions(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [purityRef, editPurityRef]);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const storedUser = localStorage.getItem('user');
      const branchId = storedUser ? JSON.parse(storedUser).branchId : null;

      const [prodRes, supRes, rateRes, branchRes, catRes] = await Promise.all([
        api.get('/products', { params: { branchId } }),
        api.get('/suppliers', { params: { isActive: 'true', kycStatus: 'Verified', approvalStatus: 'Approved' } }),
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

      // Auto-populate Board Rate from 'Including Tax Rate' (TAX_INCLUSIVE) in Metal Rate Master
      const inclusiveRateEntry = (rateRes.data || []).find(r => r.purity === 'TAX_INCLUSIVE');
      if (inclusiveRateEntry) {
        setBoardRate(parseFloat(inclusiveRateEntry.rate) || 0);
      }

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

      // Set default date from branch if available
      const currentBranchId = selectedBranch || branchId;
      if (currentBranchId && branchRes.data) {
        const b = branchRes.data.find(b => b.id.toString() === currentBranchId.toString());
        if (b && b.billDate) {
          const bDate = new Date(b.billDate).toISOString().split('T')[0];
          setDate(bDate);
          setInvoiceDate(bDate);
        }
      }

      // Fetch Pending PRNs
      fetchPrns(currentBranchId || branchId);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchHistory = async () => {
    try {
      // Use selectedBranch if available (for admins filtering), else user branch (default)
      // For history, we want to see ALL if admin selects 'all'
      const queryBranchId = selectedBranch === 'all' ? undefined : selectedBranch;
      const res = await api.get('/retail/purchase-entry', { params: { branchId: queryBranchId } });
      setPurchases(res.data);
    } catch (err) {
      toast.error("Failed to load history");
    }
  };

  const fetchPrns = async (bId) => {
    if (!bId) return;
    setLoadingPrns(true);
    try {
      const { data } = await api.get('/prns', { params: { branchId: bId, status: 'PENDING' } });
      setPrns(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingPrns(false);
    }
  };

  const handlePrnSelect = (id) => {
    const selected = prns.find(p => p.id.toString() === id);
    if (!selected) {
      setPrnId('');
      return;
    }

    setPrnId(id);
    setSupplier(selected.supplierId.toString());
    
    // Convert PRN items to Retail Purchase rows
    const prnRows = selected.items.map(it => ({
      id: Date.now() + Math.random(),
      productId: it.productId.toString(),
      productName: it.product?.name || it.description,
      productCode: it.product?.sku || '',
      category: it.product?.category?.name || '',
      categoryId: it.product?.categoryId || '',
      hsn: it.product?.hsn || '',
      quantity: it.quantity,
      grossWeight: it.grossWeight || 0,
      stoneWeight: it.stoneWeight || 0,
      netWeight: it.netWeight || 0,
      purity: it.purity || '92.000',
      boardRate: boardRate,
      conversionFactor: 99.5,
      taxPercent: 3,
      unitCost: it.unitCost,
      metalRate: it.unitCost, // Falls back to PRN rate
      taxableAmount: it.totalCost,
      totalAmount: it.totalCost, // Simplified initial load
      stones: [],
      platinum: []
    }));
    
    setRows(prnRows);
    toast.info(`Loaded ${prnRows.length} items from PRN ${selected.prnNumber}`);
  };

  useEffect(() => {
    if (activeTab === 'history' && selectedBranch) {
      fetchHistory();
    }
  }, [activeTab, selectedBranch]);

  const filteredPurchases = purchases.filter(p => {
    const matchSearch = (p.supplier?.name || "").toLowerCase().includes(histSearch.toLowerCase()) ||
      (p.voucherNumber || "").toLowerCase().includes(histSearch.toLowerCase()) ||
      (p.invoiceNumber || "").toLowerCase().includes(histSearch.toLowerCase()) ||
      p.id.toString().includes(histSearch);

    const pDate = new Date(p.purchaseDate);
    const matchStart = histStartDate ? pDate >= new Date(histStartDate) : true;
    const matchEnd = histEndDate ? pDate <= new Date(new Date(histEndDate).setHours(23, 59, 59)) : true;

    return matchSearch && matchStart && matchEnd;
  }).sort((a, b) => {
    // Sort by Purchase Date descending, then ID descending
    const dateA = new Date(a.purchaseDate);
    const dateB = new Date(b.purchaseDate);
    if (dateB - dateA !== 0) return dateB - dateA;
    return b.id - a.id;
  });

  const historyTotals = filteredPurchases.reduce((acc, p) => {
    const pGross = p.items?.reduce((s, i) => s + (parseFloat(i.grossWeight) || 0), 0) || 0;
    const pStoneWt = p.items?.reduce((s, i) => s + (parseFloat(i.stoneWeight) || 0), 0) || 0;
    const pPlatinumWt = p.items?.reduce((s, i) => s + (parseFloat(i.platinumWeight || 0) || 0), 0) || 0;
    const pNet = p.items?.reduce((s, i) => s + (parseFloat(i.netWeight) || 0), 0) || 0;
    const pMetalVal = p.items?.reduce((s, i) => s + (parseFloat(i.metalValue || (parseFloat(i.unitCost) * parseFloat(i.netWeight))) || 0), 0) || 0;
    const pMaking = p.items?.reduce((s, i) => s + (parseFloat(i.makingCharges) || 0), 0) || 0;
    const pStoneAmt = p.items?.reduce((s, i) => s + (parseFloat(i.stoneValue) || 0), 0) || 0;
    const pPlatinumAmt = p.items?.reduce((s, i) => s + (parseFloat(i.platinumAmount || 0) || 0), 0) || 0;
    const pOtherChg = parseFloat(p.otherCharges) || 0;
    const pTds = parseFloat(p.tdsAmount) || 0;
    const pTax = parseFloat(p.taxAmount) || 0;
    const pTotal = parseFloat(p.totalAmount) || 0;

    return {
      gross: acc.gross + pGross,
      stoneWt: acc.stoneWt + pStoneWt,
      platinumWt: acc.platinumWt + pPlatinumWt,
      net: acc.net + pNet,
      metalVal: acc.metalVal + pMetalVal,
      making: acc.making + pMaking,
      stoneAmt: acc.stoneAmt + pStoneAmt,
      platinumAmt: acc.platinumAmt + pPlatinumAmt,
      otherChg: acc.otherChg + pOtherChg,
      tds: acc.tds + pTds,
      tax: acc.tax + pTax,
      total: acc.total + pTotal
    };
  }, { gross: 0, stoneWt: 0, platinumWt: 0, net: 0, metalVal: 0, making: 0, stoneAmt: 0, platinumAmt: 0, otherChg: 0, tds: 0, tax: 0, total: 0 });

  // Calculation Logic
  useEffect(() => {
    // Basic weight calculation
    const gross = parseFloat(entry.grossWeight) || 0;
    const stoneWt = parseFloat(entry.stoneWeight) || 0;
    const platinumWt = parseFloat(entry.platinumWeight) || 0;
    const net = gross - stoneWt - platinumWt;

    const activeBranch = branches.find(b => b.id.toString() === selectedBranch.toString());
    const purchaseFormulas = activeBranch?.calculationProfile?.formulas?.find(f => f.moduleName === 'PURCHASE')?.formulas || null;

    // Use centralized calculation engine
    const results = JewelleryRetailPurchaseCalculationEngine.calculateRow({
      netWeight: net,
      baseTouch: entry.baseTouch,
      touch: entry.purity,
      boardRate: entry.boardRate || boardRate,
      gstPercent: entry.taxPercent,
      tdsPercent: entry.tdsPercent,
      stoneAmount: entry.stoneValue, // Manual stone amount
      platinumAmount: entry.platinumAmount, // Manual platinum amount
      platinumWeight: entry.platinumWeight,
      otherCharges: entry.otherCharges, // Line-level other charges
      taxFree,
      makingPercentage: entry.makingPercentage,
      makingGram: entry.makingGram,
      pieceRate: entry.pieceRate,
      touchwise,
      conversionFactor: entry.conversionFactor,
      formulas: purchaseFormulas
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
      taxableAmount: results.taxableAmount,
      tdsAmount: results.tdsAmount,
      itemPureWeight: results.itemPureWeight,
      pureDifference: results.pureDifference,
      metalValue: results.metalValue
    }));
  }, [entry.grossWeight, entry.stoneWeight, entry.purity, entry.boardRate, boardRate, entry.stoneValue, entry.taxPercent, entry.baseTouch, entry.otherCharges, entry.tdsPercent, taxFree, entry.makingPercentage, entry.makingGram, entry.pieceRate, touchwise, entry.conversionFactor]);

  // Calculation Logic for Inline Edit
  useEffect(() => {
    if (!editEntry) return;

    // Basic weight calculation
    const gross = parseFloat(editEntry.grossWeight) || 0;
    const stoneWt = parseFloat(editEntry.stoneWeight) || 0;
    const platinumWt = parseFloat(editEntry.platinumWeight) || 0;
    const net = gross - stoneWt - platinumWt;

    const activeBranch = branches.find(b => b.id.toString() === selectedBranch.toString());
    const purchaseFormulas = activeBranch?.calculationProfile?.formulas?.find(f => f.moduleName === 'PURCHASE')?.formulas || null;

    // Use centralized calculation engine
    const results = JewelleryRetailPurchaseCalculationEngine.calculateRow({
      netWeight: net,
      baseTouch: editEntry.baseTouch,
      touch: editEntry.purity,
      boardRate: editEntry.boardRate || boardRate,
      gstPercent: editEntry.taxPercent,
      tdsPercent: editEntry.tdsPercent,
      stoneAmount: editEntry.stoneValue,
      platinumAmount: editEntry.platinumAmount,
      platinumWeight: editEntry.platinumWeight,
      otherCharges: editEntry.otherCharges,
      taxFree,
      makingPercentage: editEntry.makingPercentage,
      makingGram: editEntry.makingGram,
      pieceRate: editEntry.pieceRate,
      touchwise,
      conversionFactor: editEntry.conversionFactor,
      formulas: purchaseFormulas
    });

    setEditEntry(prev => ({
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
      taxableAmount: results.taxableAmount,
      tdsAmount: results.tdsAmount,
      itemPureWeight: results.itemPureWeight,
      pureDifference: results.pureDifference,
      metalValue: results.metalValue
    }));
  }, [editEntry?.grossWeight, editEntry?.stoneWeight, editEntry?.purity, editEntry?.boardRate, boardRate, editEntry?.stoneValue, editEntry?.taxPercent, editEntry?.baseTouch, editEntry?.otherCharges, editEntry?.tdsPercent, taxFree, editEntry?.makingPercentage, editEntry?.makingGram, editEntry?.pieceRate, touchwise, editEntry?.conversionFactor]);


  // Fix: Auto-select branch for staff/managers based on their assigned branch
  useEffect(() => {
    if (user && branches.length > 0 && user.role !== 'admin' && user.branchType !== 'HEAD_OFFICE') {
      const userBranch = branches.find(b => b.id === user.branchId);
      if (userBranch) {
        setSelectedBranch(userBranch.id.toString());
        setCostCenter(userBranch.name);
      }
    }
  }, [user, branches]);

  // Auto-populate TDS from selected supplier
  useEffect(() => {
    if (supplier && suppliers.length > 0) {
      const selectedSup = suppliers.find(s => s.id === parseInt(supplier));
      if (selectedSup && selectedSup.tds) {
        const panAvailable = !!selectedSup.panNumber;
        const rate = panAvailable ? parseFloat(selectedSup.tds.rateWithPan) : parseFloat(selectedSup.tds.rateWithoutPan);
        setEntry(prev => ({ ...prev, tdsPercent: rate }));
      } else {
        setEntry(prev => ({ ...prev, tdsPercent: 0 }));
      }
    }
  }, [supplier, suppliers]);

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
      tdsPercent: entry.tdsPercent || 0,
      makingPercentage: entry.makingPercentage || 0,
      makingGram: entry.makingGram || 0,
      pieceRate: entry.pieceRate || 0,
    };
    setRows([...rows, newRow]);

    // Reset Entry (keep some fields like Board Rate/Touch?)
    setEntry(prev => ({
      ...prev,
      productId: '', productName: '', productCode: '',
      quantity: 1, grossWeight: 0, stoneWeight: 0, platinumWeight: 0, netWeight: 0, pureWeight: 0,
      metalRate: 0, rate995: 0, metalAmount: 0,
      makingChargePerGram: 0, makingTotal: 0, stoneValue: 0, platinumAmount: 0,
      taxAmount: 0, taxableAmount: 0, totalAmount: 0, stones: [], platinum: [],
      makingPercentage: '', makingGram: '', pieceRate: ''
    }));
  };

  const removeRow = (index) => {
    if (editingRowIndex === index) setEditingRowIndex(null);
    setRows(rows.filter((_, i) => i !== index));
  };

  const startEditingRow = (index) => {
    setEditingRowIndex(index);
    setEditEntry({ ...rows[index] });
  };

  const cancelEditingRow = () => {
    setEditingRowIndex(null);
    setEditEntry(null);
    setShowEditPuritySuggestions(false);
  };

  const handleEditEntryChange = (field, value) => {
    setEditEntry(prev => ({ ...prev, [field]: value }));
  };

  const saveEditedRow = () => {
    if (!editEntry.productId) { toast.error("Select a product"); return; }
    if (parseFloat(editEntry.grossWeight) <= 0) { toast.error("Gross Weight required"); return; }

    const updatedRows = [...rows];
    updatedRows[editingRowIndex] = { ...editEntry };
    setRows(updatedRows);
    setEditingRowIndex(null);
    setEditEntry(null);
    toast.success("Row updated successfully");
  };

  const handleReset = async () => {
    const result = await showConfirm(
      'Reset Form?',
      'Are you sure you want to clear all entries and reset the form?',
      'Yes, Reset'
    );

    if (!result.isConfirmed) return;

    // 1. Clear Transactional State
    setRows([]);
    setSupplier('');
    setInvoiceNo('');
    setInvoiceDate('');
    setOtherCharges([]);
    setManualRoundOff('');
    setPaymentMethod('Credit');
    setTaxFree(false);
    setTouchwise(false);

    // 2. Clear Entry Form
    setEntry({
      category: '', categoryId: '', productId: '', productName: '', productCode: '',
      hsn: '', quantity: 1, grossWeight: 0, stoneWeight: 0, platinumWeight: 0,
      netWeight: 0, baseTouch: 0, purity: '92.000', pureWeight: 0, itemPureWeight: 0,
      pureDifference: 0, metalValue: 0, boardRate: 0, rate995: 0, marginPerGram: 0,
      conversionFactor: 99.5, metalRate: 0, stoneRate: 0, makingChargePerGram: 0,
      makingTotal: 0, stoneValue: 0, otherCharges: 0, taxPercent: 3, taxAmount: 0,
      taxableAmount: 0, metalAmount: 0, tdsPercent: 0, platinumAmount: 0,
      totalAmount: 0, makingPercentage: '', makingGram: '', pieceRate: '',
      stones: [], platinum: []
    });

    // 3. Re-initialize Branch to strictly the user's assigned branch
    if (user && user.branchId) {
      setSelectedBranch(user.branchId.toString());
      setCostCenter(user.branchName || 'Main');
    }

    // 4. Clear Persistence
    localStorage.removeItem('retailPurchaseEntryState');
    toast.success("Form reset successfully");
  };

  const handleSubmit = async () => {
    console.log('FRONTEND: Purchase Save Button Clicked');
    // Step 1: Frontend Validation
    if (!supplier) {
      console.warn('VALIDATION FAILED: No supplier selected');
      toast.error('Please select a supplier');
      return;
    }

    if (!invoiceNo) {
      console.warn('VALIDATION FAILED: No invoice number entered');
      toast.error('Please enter the Invoice Number');
      return;
    }

    if (!invoiceDate) {
      console.warn('VALIDATION FAILED: No invoice date selected');
      toast.error('Please select the Invoice Date');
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
      if (parseFloat(r.metalRate) < 0) {
        console.warn(`VALIDATION FAILED: Row ${i + 1} has negative metal rate`);
        toast.error(`Product ${r.productName} has negative metal rate`);
        return;
      }
      if (parseFloat(r.taxAmount) < 0) {
        console.warn(`VALIDATION FAILED: Row ${i + 1} has negative tax`);
        toast.error(`Product ${r.productName} has invalid GST calculation`);
        return;
      }
    }

    console.log('VALIDATION SUCCESS: Proceeding to API call');

    // Professional Confirmation Popup
    const result = await showConfirm(
      'Save Purchase?',
      `Are you sure you want to save this purchase for ₹${grandTotal.toFixed(2)}?`,
      'Yes, Save'
    );

    if (!result.isConfirmed) {
      console.log('USER CANCELLED: Save aborted');
      return;
    }

    const user = JSON.parse(localStorage.getItem('user'));
    const isGlobal = user.role === 'admin' || user.branchType === 'HEAD_OFFICE';
    const branchIdToUse = isGlobal ? selectedBranch : user.branchId;

    try { // Added missing try block
      if (!branchIdToUse || branchIdToUse === 'all') {
        toast.error('Please select a valid branch');
        return;
      }

      // Calculate Round Off
      const totalBeforeRound = rows.reduce((sum, r) => sum + (parseFloat(r.totalAmount) || 0), 0);
      const calculatedRoundOff = Math.round(totalBeforeRound) - totalBeforeRound;
      const finalRoundOff = manualRoundOff !== '' ? parseFloat(manualRoundOff) : calculatedRoundOff;

      const payload = {
        supplierId: parseInt(supplier),
        // supplierName: selectedSupplier?.name || 'Unknown', // Not needed if ID is sent? Let's keep it safe or check backend.
        // Backend 'createPurchase' uses: supplierId, branchId, invoiceNumber, purchaseDate, paymentMethod, roundOffAmount, otherCharges, otherChargeDetails, items

        branchId: parseInt(branchIdToUse),
        invoiceNumber: invoiceNo,
        purchaseDate: invoiceDate ? new Date(invoiceDate) : new Date(),
        paymentMethod: paymentMethod,
        roundOffAmount: parseFloat(finalRoundOff) || 0,
        touchwise,
        taxFree,

        // Other Charges
        // Other Charges
        otherCharges: rows.filter(r => r.isCharge).reduce((sum, r) => sum + (parseFloat(r.totalAmount) || 0), 0) + otherCharges.reduce((sum, c) => sum + (parseFloat(c.total) || 0), 0),
        otherChargeDetails: [
          ...rows.filter(r => r.isCharge).map(r => ({
            chargeId: r.chargeId,
            name: r.productName,
            quantity: r.quantity,
            rate: r.metalRate,
            amount: r.taxableAmount,
            gstPercent: r.taxPercent,
            gstAmount: r.taxAmount,
            total: r.totalAmount,
            ledgerId: r.ledgerId,
            hsn: r.hsn
          })),
          ...otherCharges
        ],
        items: rows.filter(r => !r.isCharge).map(r => ({
          productId: parseInt(r.productId),
          quantity: parseInt(r.quantity),
          grossWeight: parseFloat(r.grossWeight) || 0,
          stoneWeight: parseFloat(r.stoneWeight) || 0,
          platinumWeight: parseFloat(r.platinumWeight || 0) || 0,
          netWeight: parseFloat(r.netWeight) || 0,
          purity: parseFloat(r.purity) || 0,
          pureWeight: parseFloat(r.pureWeight) || 0,
          makingAmount: parseFloat(r.makingTotal || r.makingCharges || 0),
          stoneAmount: parseFloat(r.stoneValue || r.stoneAmount || 0),
          metalAmount: parseFloat(r.metalAmount || r.metalValue || 0),
          baseTouch: parseFloat(r.baseTouch) || 0,
          boardRate: parseFloat(r.boardRate) || 0,
          stoneRate: parseFloat(r.stoneRate) || 0,
          metalRate: parseFloat(r.metalRate) || 0, 
          makingCharges: parseFloat(r.makingTotal || r.makingCharges || 0),
          makingPercentage: r.makingPercentage ? parseFloat(r.makingPercentage) : null,
          makingGram: r.makingGram ? parseFloat(r.makingGram) : null,
          pieceRate: r.pieceRate ? parseFloat(r.pieceRate) : null,
          taxPercent: parseFloat(r.taxPercent) || 0,
          taxAmount: parseFloat(r.taxAmount) || 0,
          tdsPercent: parseFloat(r.tdsPercent) || 0,
          tdsAmount: parseFloat(r.tdsAmount) || 0,
          conversionFactor: parseFloat(r.conversionFactor) || 99.5,
          otherCharges: parseFloat(r.otherCharges || 0),
          totalCost: parseFloat(r.taxableAmount || r.totalCost || 0), // taxable amount
          totalAmount: parseFloat(r.totalAmount) || 0,
          metalValue: parseFloat(r.metalValue || r.metalAmount || 0),
          itemPureWeight: parseFloat(r.itemPureWeight || r.pureWeight || 0),
          pureDifference: parseFloat(r.pureDifference || 0),
          stones: r.stones
        })),
        prnId: prnId ? parseInt(prnId) : null
      };

      const response = await api.post('/retail/purchase-entry', payload);

      toast.success(`Purchase Saved! Number: ${response.data.invoiceNumber || response.data.voucherNumber || 'N/A'}`);

      // Reset via non-confirming function or simple states
      setRows([]);
      setSupplier('');
      setInvoiceNo('');
      setInvoiceDate('');
      setOtherCharges([]);
      setManualRoundOff('');
      setPaymentMethod('Credit');
      localStorage.removeItem('retailPurchaseEntryState'); 
      fetchHistory();

      // Branch re-init (same as handleReset logic)
      if (user) {
        const isGlobal = user.role === 'admin' || user.branchType === 'HEAD_OFFICE';
        const defaultBranch = branches.find(b => b.id === user.branchId) || branches[0];
        if (defaultBranch) {
          setSelectedBranch(defaultBranch.id.toString());
          setCostCenter(defaultBranch.name);
        }
      }
    } catch (err) {
      console.error('API RESPONSE FAILED:', err);
      const serverError = err.response?.data?.error;
      const fallbackError = 'Failed to save purchase. Check if Posting Rules are configured.';
      toast.error(serverError || fallbackError);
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

  const handleDelete = async (id) => {
    const result = await showDeleteConfirm('Cancel Purchase?', 'Are you sure you want to cancel this purchase? This action cannot be undone.');
    if (result.isConfirmed) {
      try {
        await api.delete(`/retail/purchase-entry/${id}`);
        showSuccess('Cancelled!', 'Purchase cancelled successfully');
        fetchHistory();
      } catch (err) {
        showError('Error!', err.response?.data?.error || 'Failed to cancel purchase');
      }
    }
  };

  const openAuditTrail = async (voucherId) => {
    if (!voucherId) return;
    setAuditLoading(true);
    setShowAuditModal(true);
    try {
      const { data } = await api.get(`/accounting/vouchers/${voucherId}`);
      setSelectedVoucher(data);
      setAuditEntries(data.entries || []);
    } catch (err) {
      toast.error("Failed to load audit trail details");
      setShowAuditModal(false);
    } finally {
      setAuditLoading(false);
    }
  };

  const grandTotal = (() => {
    const baseTotal = rows.reduce((sum, r) => sum + (parseFloat(r.totalAmount) || 0), 0) + otherCharges.reduce((sum, c) => sum + (parseFloat(c.total) || 0), 0);
    const tdsTotal = rows.reduce((sum, r) => sum + (parseFloat(r.tdsAmount) || 0), 0);
    const rOff = manualRoundOff !== '' ? parseFloat(manualRoundOff) : (Math.round(baseTotal - tdsTotal) - (baseTotal - tdsTotal));
    return (baseTotal - tdsTotal + rOff);
  })();

  return (
    <div id="retail-purchase-module" ref={moduleRef} className={`flex flex-col bg-slate-50 overflow-hidden ${isModuleFullscreen ? 'h-screen p-6' : 'h-[calc(100vh-245px)] p-4 sm:p-6 rounded-lg shadow-sm border border-gray-200'}`}>
      <div className="flex-none flex justify-between items-center mb-6 px-1">
        <div>
          <h1 className="text-xl font-semibold tracking-tighter text-primary uppercase">Retail Purchase Entry</h1>
          <p className="text-slate-500 text-[11px] mt-1 font-semibold tracking-wide uppercase opacity-70">Inventory Management System</p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowImportModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-xl shadow-md hover:bg-slate-800 transition-all font-bold text-xs tracking-wider uppercase"
          >
            <FiUploadCloud size={16} /> Import Excel
          </button>
          
          <button
            onClick={() => toggleFullScreen(moduleRef.current)}
            className="p-2.5 text-slate-500 hover:text-primary hover:bg-white border border-slate-200 rounded-xl transition-all shadow-sm"
            title={isModuleFullscreen ? "Exit Module View" : "Module Focus View"}
          >
            {isModuleFullscreen ? <FiMinimize className="text-xl" /> : <FiMaximize className="text-xl" />}
          </button>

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
      </div>

      {/* Tabs */}
      <div className="flex-none flex gap-6 mb-4 border-b border-slate-200 px-1">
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
        <div className={`flex-1 flex flex-col overflow-y-auto pr-1 ${isFullscreen ? 'min-h-0' : ''} thin-scrollbar`}>
          {/* Top Toolbar */}
          <div className="bg-white p-2 rounded-xl border-slate-200 border shadow-sm mb-3 flex items-center justify-between">
            <div className="flex gap-2">
              <button
                className={`flex items-center gap-2 px-4 py-2 rounded-lg shadow-md transition-all font-semibold text-[11px] uppercase tracking-widest
                  ${rows.length > 0
                    ? 'bg-primary text-white hover:opacity-90 active:scale-95'
                    : 'bg-slate-100 text-slate-400 cursor-not-allowed shadow-none'}`}
                onClick={handleSubmit}
                disabled={rows.length === 0}
              >
                <FiSave size={14} /> Complete Save
              </button>
              <button
                className="flex items-center gap-2 px-3 py-2 bg-white text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 transition-all font-semibold text-[11px] uppercase tracking-widest"
                onClick={handleReset}
              >
                <FiRefreshCw size={12} /> Reset
              </button>
            </div>
            <div className="flex gap-4 items-center">
              <Toggle 
                label="Touchwise" 
                checked={touchwise} 
                onChange={e => setTouchwise(e.target.checked)} 
              />
              <Toggle 
                label="Tax Free" 
                checked={taxFree} 
                onChange={e => setTaxFree(e.target.checked)} 
              />
              <div className="flex flex-col items-end mr-4 border-l pl-4 border-slate-200">
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-[0.2em] mb-0.5">Pure Rate</span>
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
          <div className="bg-white rounded-xl border border-slate-200 mb-4 shadow-sm">
            {/* Collapsible Header Bar */}
            <div
              className="flex items-center justify-between px-5 py-2.5 cursor-pointer select-none border-b border-slate-100 hover:bg-slate-50 transition-colors"
              onClick={() => setHeaderCollapsed(prev => !prev)}
            >
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Transaction Header</span>
                {headerCollapsed && (
                  <div className="flex items-center gap-3 ml-4">
                    {supplier && (
                      <span className="text-[10px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                        {suppliers.find(s => s.id === parseInt(supplier))?.name || ''}
                      </span>
                    )}
                    {invoiceNo && (
                      <span className="text-[10px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded">#{invoiceNo}</span>
                    )}
                    {invoiceDate && (
                      <span className="text-[10px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded">{invoiceDate}</span>
                    )}
                    {paymentMethod && (
                      <span className="text-[10px] font-bold text-primary bg-primary-light px-2 py-0.5 rounded">{paymentMethod}</span>
                    )}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-3 text-slate-400">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowOtherChargesModal(true);
                  }}
                  className="h-7 px-2 bg-primary/10 hover:bg-primary/20 text-primary rounded-lg flex items-center justify-center transition-all border border-primary/10 gap-1.5"
                  title="Add Other Charges"
                >
                  <FiPlusCircle size={14} />
                  <span className="text-[9px] font-black uppercase tracking-widest">Charges</span>
                </button>
                <div className="w-px h-4 bg-slate-200 mx-1" />
                <span className="text-[9px] font-bold uppercase tracking-widest mr-1">
                  {headerCollapsed ? 'Expand' : 'Collapse'}
                </span>
                {headerCollapsed ? <FiChevronDown size={14} /> : <FiChevronUp size={14} />}
              </div>
            </div>

            {/* Collapsible Content */}
            <div className={`transition-all duration-300 ease-in-out ${headerCollapsed ? 'max-h-0 overflow-hidden opacity-0 py-0' : 'max-h-[600px] opacity-100 p-5'}`}>
              
              {/* Link PRN Section (New) */}
              <div className="mb-4 p-3 bg-indigo-50/50 rounded-xl border border-indigo-100/50 flex items-center gap-4">
                 <div className="flex items-center gap-2 text-indigo-500">
                    <FiLayers size={16} />
                    <span className="text-[10px] font-black uppercase tracking-widest">Link PRN (Optional)</span>
                 </div>
                 <div className="flex-1 max-w-md">
                    <SearchableSelect
                      options={prns.map(p => ({ value: p.id.toString(), label: `${p.prnNumber} — ${p.supplier?.name} (₹${parseFloat(p.totalAmount).toLocaleString()})` }))}
                      value={prnId}
                      onChange={handlePrnSelect}
                      placeholder={loadingPrns ? "Loading receipts..." : "Auto-fill from Purchase Receipt..."}
                      className="bg-white"
                    />
                 </div>
                 {prnId && (
                    <button 
                       onClick={() => handlePrnSelect('')}
                       className="p-1 px-3 rounded-lg bg-indigo-100 text-indigo-600 text-[9px] font-black uppercase hover:bg-indigo-200"
                    >
                       Clear Link
                    </button>
                 )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">

                {/* Row 1: Supplier (4), Invoice No (4), Date (2), Payment (2) */}
                <div className="md:col-span-4">
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-1.5 ml-1">
                    Supplier <span className="text-red-500">*</span>
                  </label>
                  <div className="flex gap-2">
                    <div className="flex-1">
                      <TableSearchableSelect
                        options={suppliers.filter(s => s.kycStatus === 'Verified')}
                        value={supplier}
                        onChange={val => setSupplier(val)}
                        placeholder="Select Supplier"
                        labelField="name"
                        valueField="id"
                        columns={[
                          { label: 'Name', key: 'name' },
                          { label: 'Contact', key: 'phone' }
                        ]}
                        className="h-10 text-[11px] border-slate-200 rounded-lg bg-slate-50 focus:bg-white transition-all font-semibold shadow-sm focus:ring-2 focus:ring-primary/10"
                      />
                    </div>
                  </div>
                  {suppliers.length > 0 && suppliers.filter(s => s.kycStatus === 'Verified').length === 0 && (
                    <p className="text-[9px] text-red-500 font-bold mt-1 uppercase animate-pulse">
                      ⚠️ No KYC verified suppliers available. Please verify suppliers in Master first.
                    </p>
                  )}
                </div>

                <div className="md:col-span-4">
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-1.5 ml-1">
                    Invoice Number <span className="text-red-500">*</span>
                  </label>
                  <input
                    className="w-full h-10 px-3 text-[11px] border border-slate-200 rounded-lg focus:ring-2 focus:ring-primary/10 focus:border-primary outline-none transition-all font-bold text-slate-700 bg-slate-50 focus:bg-white shadow-sm"
                    value={invoiceNo}
                    onChange={e => setInvoiceNo(e.target.value)}
                    placeholder="Enter Invoice No"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-1.5 ml-1">
                    Invoice Date <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <DatePicker
                      selected={invoiceDate ? new Date(invoiceDate) : null}
                      onChange={(date) => setInvoiceDate(date ? date.toISOString().split('T')[0] : '')}
                      className="w-full h-10 px-3 border border-slate-200 rounded-lg focus:ring-2 focus:ring-primary/10 focus:border-primary outline-none transition-all text-slate-700 font-bold text-[11px] bg-slate-50 focus:bg-white shadow-sm"
                      placeholderText="Select Date"
                      dateFormat="dd-MM-yyyy"
                    />
                  </div>
                </div>

                <div className="md:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-1.5 ml-1">Payment Method</label>
                  <select
                    className="w-full h-10 px-3 border border-slate-200 rounded-lg focus:ring-2 focus:ring-primary/10 focus:border-primary outline-none transition-all text-slate-700 font-bold text-[11px] bg-slate-50 focus:bg-white appearance-none cursor-pointer shadow-sm"
                    value={paymentMethod}
                    onChange={e => setPaymentMethod(e.target.value)}
                  >
                    <option value="Credit">Credit Transaction</option>
                  </select>
                </div>

                {/* Row 2: Branch (4), Purchase Type (4), Transaction Setup (4) */}
                <div className="md:col-span-4">
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-1.5 ml-1">Branch / Store</label>
                  <SearchableSelect
                    options={branches
                      .filter(b => user?.role === 'admin' || user?.branchType === 'HEAD_OFFICE' || b.id === user?.branchId)
                      .map(b => ({ value: b.id.toString(), label: b.name }))}
                    value={selectedBranch}
                    onChange={val => {
                      setSelectedBranch(val);
                      const br = branches.find(b => b.id.toString() === val.toString());
                      if (br) setCostCenter(br.name);
                    }}
                    placeholder="Select Branch"
                    className="h-10 text-[11px] border-slate-200 rounded-lg font-bold bg-slate-50 shadow-sm"
                    disabled={user?.role !== 'admin' && user?.branchType !== 'HEAD_OFFICE'}
                  />
                </div>

                <div className="md:col-span-4">
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-1.5 ml-1">Purchase Type</label>
                  <SearchableSelect
                    options={purchaseTypes.map(pt => ({ value: pt.id, label: pt.name }))}
                    value={purchaseTypeId}
                    onChange={val => {
                      setPurchaseTypeId(val);
                      const pt = purchaseTypes.find(p => p.id == val);
                      if (pt) setPurchaseType(pt.name);
                    }}
                    placeholder="Select Type"
                    className="h-10 text-[11px] border-slate-200 rounded-lg font-bold bg-slate-50 shadow-sm"
                  />
                </div>

                <div className="md:col-span-4">
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-1.5 ml-1">Transaction Setup</label>
                  <SearchableSelect
                    options={transactionTypes.map(tt => ({ value: tt.id, label: tt.name }))}
                    value={selectedTransactionType?.id}
                    onChange={val => {
                      const type = transactionTypes.find(t => t.id === val);
                      setSelectedTransactionType(type);
                      setTransactionType(type?.name || '');
                    }}
                    placeholder="Select Transaction"
                    className="h-10 text-[11px] border-slate-200 rounded-lg font-bold bg-slate-50 shadow-sm"
                  />
                </div>
              </div>
            </div>
          </div>


          {/* Professional Data Grid (Screenshot Style) */}
          <div className="flex-1 bg-white border border-slate-200 rounded-lg shadow-sm min-h-0 relative flex flex-col overflow-hidden">
            <div className="flex-1 overflow-auto relative thin-scrollbar">
              <table className="table-fixed w-max min-w-full" style={{ width: Object.values(colWidths).reduce((a, b) => a + b, 0) }}>
                <thead className="sticky top-0 z-20">
                  <tr>
                    <ResizableHeader colKey="index" title="#" align="center" />
                    <ResizableHeader colKey="category" title="LEDGER NAME" />
                    <ResizableHeader colKey="product" title="PRODUCT" />
                    <ResizableHeader colKey="hsn" title="HSN" align="center" />
                    <ResizableHeader colKey="qty" title="QTY" align="right" />
                    <ResizableHeader colKey="gross" title="GROSS" align="right" />
                    <ResizableHeader colKey="stone" title="STONE" align="right" />
                    <ResizableHeader colKey="platinum" title="PLATINUM" align="right" />
                    <ResizableHeader colKey="net" title="NET" align="right" />
                    <ResizableHeader colKey="base" title="BASE T" align="right" />
                    <ResizableHeader colKey="touch" title="TOUCH" align="right" />
                    <ResizableHeader colKey="pure" title="PURE" align="right" />
                    <ResizableHeader colKey="itemPure" title="ITEM PURE" align="right" />
                    <ResizableHeader colKey="pureDiff" title="PURE DIFF" align="right" />
                    <ResizableHeader colKey="board" title="RATE" align="right" />
                    <ResizableHeader colKey="rate995" title="995 RATE" align="right" />
                    <ResizableHeader colKey="metalVal" title="METAL VALUE" align="right" />
                    <ResizableHeader colKey="mkgPct" title="MKG %" align="right" />
                    <ResizableHeader colKey="mkgGram" title="MKG/G" align="right" />
                    <ResizableHeader colKey="pcRate" title="PC RATE" align="right" />
                    <ResizableHeader colKey="margin" title="MARGIN" align="right" hidden />
                    <ResizableHeader colKey="conv" title="CONV%" align="right" />
                    <ResizableHeader colKey="final" title="FINAL" align="right" />
                    <ResizableHeader colKey="metalVal_old" title="METAL VAL" align="right" hidden />
                    <ResizableHeader colKey="stRate" title="ST RATE" align="right" hidden />
                    <ResizableHeader colKey="makeRate" title="MK/G" align="right" />
                    <ResizableHeader colKey="makeAmt" title="MK AMT" align="right" />
                    <ResizableHeader colKey="stValue" title="ST VAL" align="right" />
                    <ResizableHeader colKey="tax" title="TAX%" align="right" />
                    <ResizableHeader colKey="tds" title="TDS%" align="right" />
                    <ResizableHeader colKey="otherChg" title="TAX AMOUNT" align="right" />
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
                        options={products.filter(p => !entry.categoryId || p.categoryId == entry.categoryId).map(p => ({ value: p.id, label: p.name }))}
                        value={entry.productId}
                        onChange={val => {
                          const p = products.find(x => x.id == val);
                          setEntry(prev => ({
                            ...prev, productId: val, productName: p?.name, productCode: p?.barcode,
                            hsn: p?.hsnCode || '',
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
                    <td className="border-r border-slate-100 p-0 shadow-inner">
                      <input 
                        type="text" 
                        className="w-full h-7 px-2 text-center text-[11px] border-0 focus:ring-1 focus:ring-inset focus:ring-primary bg-white font-semibold" 
                        placeholder="HSN" 
                        value={entry.hsn || ''} 
                        onChange={e => handleEntryChange('hsn', e.target.value)} 
                      />
                    </td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 focus:ring-1 focus:ring-inset focus:ring-primary bg-white font-semibold" placeholder="0" value={entry.quantity || 0} onChange={e => handleEntryChange('quantity', e.target.value)} /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 focus:ring-1 focus:ring-inset focus:ring-primary bg-white font-semibold" placeholder="0.000" value={entry.grossWeight || 0} onChange={e => handleEntryChange('grossWeight', e.target.value)} /></td>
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
                    <td className="border-r border-slate-100 p-0 bg-white shadow-inner">
                      <div className="flex items-center justify-between px-1">
                        <input
                          type="number"
                          className="w-full h-7 px-1 text-right text-[11px] border-0 focus:ring-0 bg-transparent font-semibold"
                          placeholder="0.000"
                          value={entry.platinumWeight || 0}
                          onChange={e => handleEntryChange('platinumWeight', e.target.value)}
                        />
                        <button
                          onClick={() => setShowPlatinumModal(true)}
                          className="ml-1 p-0.5 text-primary hover:bg-primary-light rounded transition-colors"
                          title="Manage Platinum"
                        >
                          <FiHexagon size={12} />
                        </button>
                      </div>
                    </td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 bg-slate-50 text-slate-800 font-semibold cursor-not-allowed" value={entry.netWeight || 0} disabled /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 bg-slate-50 text-slate-500 cursor-not-allowed font-medium" value={entry.baseTouch || 0} disabled /></td>
                     <td className="border-r border-slate-100 p-0 shadow-sm relative" ref={purityRef}>
                      <div className="flex items-center h-full">
                        <input
                          type="number"
                          step="0.001"
                          className="w-full h-7 px-2 text-right text-[11px] font-bold text-primary border-0 focus:ring-1 focus:ring-inset focus:ring-primary bg-white"
                          value={entry.purity || ''}
                          onChange={e => handleEntryChange('purity', e.target.value)}
                          onFocus={() => setShowPuritySuggestions(true)}
                          placeholder="0.000"
                        />
                        <button 
                          className="px-1 text-slate-400 hover:text-primary transition-colors"
                          onClick={() => setShowPuritySuggestions(!showPuritySuggestions)}
                        >
                          <FiChevronDown size={12} className={`transition-transform ${showPuritySuggestions ? 'rotate-180' : ''}`} />
                        </button>
                      </div>

                      {showPuritySuggestions && (
                        <div className="absolute top-full left-0 w-48 bg-white border border-slate-200 shadow-xl rounded-lg z-[100] mt-1 py-1 max-h-60 overflow-y-auto">
                          {purityOptions.map((opt) => (
                            <button
                              key={opt.value}
                              className="w-full text-left px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-primary-light hover:text-primary transition-colors flex justify-between items-center"
                              onClick={() => {
                                handleEntryChange('purity', opt.value);
                                setShowPuritySuggestions(false);
                              }}
                            >
                              <span>{opt.label}</span>
                              <span className="text-[10px] text-slate-400">{opt.value}%</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 bg-slate-50 text-slate-900 font-semibold cursor-not-allowed" value={entry.pureWeight || 0} disabled /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 bg-slate-50 text-slate-900 font-semibold cursor-not-allowed" value={entry.itemPureWeight || 0} disabled /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 bg-slate-50 text-slate-900 font-semibold cursor-not-allowed" value={entry.pureDifference || 0} disabled /></td>
                    <td className="border-r border-slate-100 p-0">
                      <input
                        type="number"
                        className="w-full h-7 px-2 text-right text-[11px] border-0 focus:ring-1 focus:ring-inset focus:ring-primary bg-white font-black text-primary"
                        placeholder="0"
                        value={boardRate || ''}
                        onChange={e => setBoardRate(e.target.value)}
                      />
                    </td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 bg-slate-50 text-slate-900 font-semibold cursor-not-allowed" value={entry.rate995 || 0} disabled /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 bg-slate-100/50 text-primary font-black cursor-not-allowed" value={entry.metalValue || 0} disabled title="Metal Value = Pure x Final Rate" /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 focus:ring-1 focus:ring-inset focus:ring-primary bg-white font-semibold" placeholder="0" value={entry.makingPercentage || ''} onChange={e => handleEntryChange('makingPercentage', e.target.value)} /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 focus:ring-1 focus:ring-inset focus:ring-primary bg-white font-semibold" placeholder="0" value={entry.makingGram || ''} onChange={e => handleEntryChange('makingGram', e.target.value)} /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 focus:ring-1 focus:ring-inset focus:ring-primary bg-white font-semibold" placeholder="0" value={entry.pieceRate || ''} onChange={e => handleEntryChange('pieceRate', e.target.value)} /></td>
                    <td className="border-r border-slate-100 p-0 hidden leading-none"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 focus:ring-1 focus:ring-inset focus:ring-primary bg-white font-semibold text-slate-600" placeholder="0.00" value={entry.marginPerGram || 0} onChange={e => handleEntryChange('marginPerGram', e.target.value)} /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 focus:ring-1 focus:ring-inset focus:ring-primary bg-white" placeholder="0.00" value={entry.conversionFactor || 99.5} onChange={e => handleEntryChange('conversionFactor', e.target.value)} /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 bg-slate-50 text-slate-900 font-semibold cursor-not-allowed" value={entry.metalRate ? parseFloat(entry.metalRate).toFixed(2) : '0.00'} disabled /></td>
                    <td className="border-r border-slate-100 p-0 hidden leading-none"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 bg-slate-50 text-slate-900 font-semibold cursor-not-allowed" value={entry.metalValue || 0} disabled /></td>
                    <td className="border-r border-slate-100 p-0 hidden"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 focus:ring-1 focus:ring-inset focus:ring-primary bg-white" placeholder="0.00" value={entry.stoneRate || 0} onChange={e => handleEntryChange('stoneRate', e.target.value)} /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 focus:ring-1 focus:ring-inset focus:ring-primary bg-white font-semibold" placeholder="0.00" value={entry.makingChargePerGram || 0} onChange={e => handleEntryChange('makingChargePerGram', e.target.value)} /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 bg-slate-50 text-slate-500 cursor-not-allowed font-medium" value={entry.makingTotal || 0} disabled /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 focus:ring-1 focus:ring-inset focus:ring-primary bg-white font-semibold" placeholder="0.00" value={entry.stoneValue || 0} onChange={e => handleEntryChange('stoneValue', e.target.value)} /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 focus:ring-1 focus:ring-inset focus:ring-primary bg-white font-semibold text-primary" placeholder="0.00" value={entry.taxPercent || 3} onChange={e => handleEntryChange('taxPercent', e.target.value)} /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 focus:ring-1 focus:ring-inset focus:ring-primary bg-white font-semibold text-slate-800" placeholder="0.00" value={entry.tdsPercent || 0} onChange={e => handleEntryChange('tdsPercent', e.target.value)} /></td>
                    <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 bg-slate-50 text-slate-900 font-semibold cursor-not-allowed" placeholder="0.00" value={entry.taxAmount || 0} disabled /></td>
                    <td className="border-r border-slate-100 text-right px-2 font-semibold text-slate-900 bg-slate-100/50 flex items-center justify-end h-7 text-[11px]">₹{(parseFloat(entry.totalAmount) || 0).toFixed(2)}</td>
                    <td className="p-0.5 text-center bg-slate-50">
                      <button
                        className="w-full h-6 bg-primary text-white flex items-center justify-center gap-1 transition-all font-semibold text-[11px] uppercase rounded-md shadow-sm hover:opacity-90 active:scale-95"
                        title="Add Row"
                        onClick={addEntryToGrid}
                      >
                        <FiPlusCircle size={10} /> ADD
                      </button>
                    </td>
                  </tr>

                  {/* Data Rows */}
                  {rows.length > 0 ? (
                    rows.map((row, index) => {
                      if (row.isCharge) {
                        return (
                          <tr key={index} className="hover:bg-primary/5 group border-b border-primary/10 transition-colors bg-primary/[0.02]">
                            {/* 0: # */}
                            <td className="border-r border-slate-100 text-center px-1 py-1 text-[11px] font-semibold text-slate-400">{index + 1}</td>
                            
                            {/* 1: LEDGER NAME */}
                            <td className="border-r border-slate-100 px-2 py-1">
                              <span className="px-1.5 py-0.5 bg-primary text-white rounded text-[10px] font-black uppercase tracking-tighter">CHG</span>
                            </td>
                            
                            {/* 2: PRODUCT */}
                            <td className="border-r border-slate-100 px-2 py-1 flex items-center gap-2 overflow-hidden">
                              <span className="text-[11px] text-primary truncate font-black uppercase" title={row.productName}>{row.productName}</span>
                            </td>
                            
                            {/* 3: HSN */}
                            <td className="border-r border-slate-100 px-2 py-1 text-center text-[10px] text-slate-500 font-bold italic">{row.hsn || '-'}</td>
                            
                            {/* 4: QTY */}
                            <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-slate-900 font-semibold">{row.quantity}</td>
                            
                            {/* 5-13: Weight & Purity Columns (Empty for Charges) */}
                            <td className="border-r border-slate-100 bg-slate-50"></td> {/* GROSS */}
                            <td className="border-r border-slate-100 bg-slate-50"></td> {/* STONE */}
                            <td className="border-r border-slate-100 bg-slate-50"></td> {/* PLATINUM */}
                            <td className="border-r border-slate-100 bg-slate-50"></td> {/* NET */}
                            <td className="border-r border-slate-100 bg-slate-50"></td> {/* BASE T */}
                            <td className="border-r border-slate-100 bg-slate-50"></td> {/* TOUCH */}
                            <td className="border-r border-slate-100 bg-slate-50"></td> {/* PURE */}
                            <td className="border-r border-slate-100 bg-slate-50"></td> {/* ITEM PURE */}
                            <td className="border-r border-slate-100 bg-slate-50"></td> {/* PURE DIFF */}
                            
                            {/* 14: RATE */}
                            <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-slate-900 font-black">₹{(parseFloat(row.metalRate) || 0).toLocaleString()}</td>
                                            {/* 16-21: Additional Calculations (Empty for Charges) */}
                            <td className="border-r border-slate-100 bg-slate-50"></td> {/* 995 RATE */}
                            <td className="border-r border-slate-100 bg-slate-50 font-black text-primary/40"></td> {/* METAL VALUE */}
                            <td className="border-r border-slate-100 bg-slate-50"></td> {/* MKG % */}
                            <td className="border-r border-slate-100 bg-slate-50"></td> {/* MKG/G */}
                            <td className="border-r border-slate-100 bg-slate-50"></td> {/* PC RATE */}
                            <td className="border-r border-slate-100 bg-slate-50 hidden leading-none"></td> {/* MARGIN */}
                            <td className="border-r border-slate-100 bg-slate-50"></td> {/* CONV% */}
                            <td className="border-r border-slate-100 bg-slate-50"></td> {/* FINAL */}

                            {/* 22: METAL VAL (Charge Amount) - HIDDEN HERE, SHOWN AT START POSITION */}
                            <td className="border-r border-slate-100 bg-slate-50 hidden leading-none"></td>
                            
                            {/* 23: ST RATE (Hidden) */}
                            <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-slate-600 font-medium hidden"></td>

                            {/* 24-26: Making & Stone (Empty for Charges) */}
                            <td className="border-r border-slate-100 bg-slate-50"></td> {/* MK/G */}
                            <td className="border-r border-slate-100 bg-slate-50"></td> {/* MK AMT */}
                            <td className="border-r border-slate-100 bg-slate-50"></td> {/* ST VAL */}

                            {/* 27: TAX% */}
                            <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-slate-800 font-bold">{row.taxPercent}%</td>
                            
                            {/* 28: TDS% */}
                            <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-slate-400 font-medium">{row.tdsPercent || 0}%</td>
                            
                            {/* 29: TAX AMOUNT */}
                            <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-slate-600 font-medium">₹{(parseFloat(row.taxAmount) || 0).toLocaleString()}</td>
                            
                            {/* 30: TOTAL */}
                            <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] font-black text-primary bg-primary/5">₹{(parseFloat(row.totalAmount) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                            
                            {/* 31: ACTIONS */}
                            <td className="text-center py-1 px-1">
                              <button onClick={() => removeRow(index)} className="text-slate-300 hover:text-red-500 transition-all p-1 rounded-md hover:bg-red-50 active:scale-95 shadow-none">
                                <FiTrash size={12} />
                              </button>
                            </td>
                          </tr>
                        );
                      }

                      const isEditing = editingRowIndex === index;
                      const activeEntry = isEditing ? editEntry : row;

                      if (isEditing) {
                        return (
                          <tr key={index} className="bg-primary/5 border-b-2 border-primary/20 shadow-md animate-in fade-in duration-200">
                            <td className="border-r border-slate-100 text-center font-black text-primary bg-primary/5 text-[10px] uppercase">EDIT</td>
                            
                            {/* 1: LEDGER (Category) */}
                            <td className="border-r border-slate-100 p-0 bg-white">
                              <SearchableSelect
                                variant="grid"
                                options={categories.map(c => ({ value: c.id, label: c.name }))}
                                value={editEntry.categoryId}
                                onChange={val => { handleEditEntryChange('categoryId', val); handleEditEntryChange('productId', ''); }}
                                placeholder="Cat"
                                className="h-7 text-[10px] font-black bg-white"
                              />
                            </td>

                            {/* 2: PRODUCT */}
                            <td className="border-r border-slate-100 p-0 bg-white shadow-inner">
                              <SearchableSelect
                                variant="grid"
                                options={products.filter(p => !editEntry.categoryId || p.categoryId == editEntry.categoryId).map(p => ({ value: p.id, label: p.name }))}
                                value={editEntry.productId}
                                onChange={val => {
                                  const p = products.find(x => x.id == val);
                                  handleEditEntryChange('productId', val);
                                  handleEditEntryChange('productName', p?.name);
                                  handleEditEntryChange('productCode', p?.barcode);
                                  handleEditEntryChange('hsn', p?.hsnCode || '');
                                  handleEditEntryChange('categoryId', p?.categoryId || editEntry.categoryId);
                                  handleEditEntryChange('baseTouch', p?.baseTouch ? parseFloat(p.baseTouch) : 0);
                                  handleEditEntryChange('purity', p?.baseTouch ? parseFloat(p.baseTouch) : '92.000');
                                  if (p?.makingChargeType === 'per_gram') handleEditEntryChange('makingChargePerGram', parseFloat(p?.makingCharge));
                                  if (p?.makingChargeType === 'fixed') handleEditEntryChange('makingTotal', parseFloat(p?.makingCharge));
                                  if (p?.taxRate) handleEditEntryChange('taxPercent', parseFloat(p?.taxRate));
                                }}
                                placeholder="Product"
                                className="h-7 text-[11px] font-semibold bg-white"
                              />
                            </td>

                            {/* 3: HSN */}
                            <td className="border-r border-slate-100 p-0 shadow-inner">
                              <input type="text" className="w-full h-7 px-2 text-center text-[11px] border-0 focus:ring-1 focus:ring-inset focus:ring-primary bg-white font-semibold" value={editEntry.hsn || ''} onChange={e => handleEditEntryChange('hsn', e.target.value)} />
                            </td>

                            {/* 4: QTY */}
                            <td className="border-r border-slate-100 p-0">
                              <input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 focus:ring-1 focus:ring-inset focus:ring-primary bg-white font-semibold" value={editEntry.quantity || 0} onChange={e => handleEditEntryChange('quantity', e.target.value)} />
                            </td>

                            {/* 5: GROSS */}
                            <td className="border-r border-slate-100 p-0">
                              <input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 focus:ring-1 focus:ring-inset focus:ring-primary bg-white font-semibold" value={editEntry.grossWeight || 0} onChange={e => handleEditEntryChange('grossWeight', e.target.value)} />
                            </td>

                            {/* 6: STONE */}
                            <td className="border-r border-slate-100 p-0 bg-white">
                              <div className="flex items-center justify-between px-1">
                                <input type="number" className="w-full h-7 px-1 text-right text-[11px] border-0 focus:ring-0 bg-transparent font-semibold" value={editEntry.stoneWeight || 0} onChange={e => handleEditEntryChange('stoneWeight', e.target.value)} />
                                <button
                                  onClick={() => {
                                    setCurrentStones(editEntry.stones || []);
                                    setShowStoneModal(true);
                                    // Note: we'll need to update editEntry when modal saves
                                  }}
                                  className="ml-1 p-0.5 text-primary hover:bg-primary-light rounded transition-colors"
                                >
                                  <FiHexagon size={12} />
                                </button>
                              </div>
                            </td>

                            {/* 7: PLATINUM */}
                            <td className="border-r border-slate-100 p-0 bg-white">
                              <div className="flex items-center justify-between px-1">
                                <input type="number" className="w-full h-7 px-1 text-right text-[11px] border-0 focus:ring-0 bg-transparent font-semibold" value={editEntry.platinumWeight || 0} onChange={e => handleEditEntryChange('platinumWeight', e.target.value)} />
                                <button onClick={() => setShowPlatinumModal(true)} className="ml-1 p-0.5 text-primary hover:bg-primary-light rounded transition-colors"><FiHexagon size={12} /></button>
                              </div>
                            </td>

                            {/* 8: NET */}
                            <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 bg-slate-50 text-slate-800 font-semibold cursor-not-allowed" value={editEntry.netWeight || 0} disabled /></td>
                            
                            {/* 9: BASE T */}
                            <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 bg-slate-50 text-slate-500 cursor-not-allowed font-medium" value={editEntry.baseTouch || 0} disabled /></td>

                            {/* 10: TOUCH */}
                            <td className="border-r border-slate-100 p-0 shadow-sm relative" ref={editPurityRef}>
                              <div className="flex items-center h-full">
                                <input
                                  type="number" step="0.001"
                                  className="w-full h-7 px-2 text-right text-[11px] font-bold text-primary border-0 focus:ring-1 focus:ring-inset focus:ring-primary bg-white"
                                  value={editEntry.purity || ''}
                                  onChange={e => handleEditEntryChange('purity', e.target.value)}
                                  onFocus={() => setShowEditPuritySuggestions(true)}
                                />
                                <button className="px-1 text-slate-400 hover:text-primary transition-colors" onClick={() => setShowEditPuritySuggestions(!showEditPuritySuggestions)}>
                                  <FiChevronDown size={12} className={`transition-transform ${showEditPuritySuggestions ? 'rotate-180' : ''}`} />
                                </button>
                              </div>
                              {showEditPuritySuggestions && (
                                <div className="absolute top-full left-0 w-48 bg-white border border-slate-200 shadow-xl rounded-lg z-[100] mt-1 py-1 max-h-60 overflow-y-auto">
                                  {purityOptions.map((opt) => (
                                    <button key={opt.value} className="w-full text-left px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-primary-light hover:text-primary transition-colors flex justify-between items-center"
                                      onClick={() => { handleEditEntryChange('purity', opt.value); setShowEditPuritySuggestions(false); }}>
                                      <span>{opt.label}</span>
                                      <span className="text-[10px] text-slate-400">{opt.value}%</span>
                                    </button>
                                  ))}
                                </div>
                              )}
                            </td>

                            {/* 11: PURE */}
                            <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 bg-slate-50 text-slate-900 font-semibold cursor-not-allowed" value={editEntry.pureWeight || 0} disabled /></td>
                            
                            {/* 12: ITEM PURE */}
                            <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 bg-slate-50 text-slate-900 font-semibold cursor-not-allowed" value={editEntry.itemPureWeight || 0} disabled /></td>
                            
                            {/* 13: PURE DIFF */}
                            <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 bg-slate-50 text-slate-900 font-semibold cursor-not-allowed" value={editEntry.pureDifference || 0} disabled /></td>

                            {/* 14: RATE */}
                            <td className="border-r border-slate-100 p-0">
                               <input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 focus:ring-1 focus:ring-inset focus:ring-primary bg-white font-black text-primary" value={editEntry.boardRate || boardRate} onChange={e => handleEditEntryChange('boardRate', e.target.value)} />
                            </td>

                            {/* 15: 995 RATE */}
                            <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 bg-slate-50 text-slate-900 font-semibold cursor-not-allowed" value={editEntry.rate995 || 0} disabled /></td>

                            {/* 16: METAL VALUE */}
                            <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 bg-slate-100/50 text-primary font-black cursor-not-allowed" value={editEntry.metalValue || 0} disabled /></td>

                            {/* 17: MKG % */}
                            <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 focus:ring-1 focus:ring-inset focus:ring-primary bg-white font-semibold" value={editEntry.makingPercentage || ''} onChange={e => handleEditEntryChange('makingPercentage', e.target.value)} /></td>

                            {/* 18: MKG/G */}
                            <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 focus:ring-1 focus:ring-inset focus:ring-primary bg-white font-semibold" value={editEntry.makingGram || ''} onChange={e => handleEditEntryChange('makingGram', e.target.value)} /></td>

                            {/* 19: PC RATE */}
                            <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 focus:ring-1 focus:ring-inset focus:ring-primary bg-white font-semibold" value={editEntry.pieceRate || ''} onChange={e => handleEditEntryChange('pieceRate', e.target.value)} /></td>

                            {/* 20: MARGIN (Hidden) */}
                            <td className="border-r border-slate-100 p-0 hidden leading-none"></td>

                            {/* 21: CONV% */}
                            <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 focus:ring-1 focus:ring-inset focus:ring-primary bg-white" value={editEntry.conversionFactor || 99.5} onChange={e => handleEditEntryChange('conversionFactor', e.target.value)} /></td>

                            {/* 22: FINAL */}
                            <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 bg-slate-50 text-slate-900 font-semibold cursor-not-allowed" value={parseFloat(editEntry.metalRate || 0).toFixed(2)} disabled /></td>

                            {/* 23: METAL VAL (Hidden) */}
                            <td className="border-r border-slate-100 p-0 hidden leading-none"></td>

                            {/* 24: ST RATE (Hidden) */}
                            <td className="border-r border-slate-100 p-0 hidden"></td>

                            {/* 25: MK/G */}
                            <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 focus:ring-1 focus:ring-inset focus:ring-primary bg-white font-semibold" value={editEntry.makingChargePerGram || 0} onChange={e => handleEditEntryChange('makingChargePerGram', e.target.value)} /></td>

                            {/* 26: MK AMT */}
                            <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 bg-slate-50 text-slate-500 cursor-not-allowed font-medium" value={editEntry.makingTotal || 0} disabled /></td>

                            {/* 27: ST VAL */}
                            <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 focus:ring-1 focus:ring-inset focus:ring-primary bg-white font-semibold" value={editEntry.stoneValue || 0} onChange={e => handleEditEntryChange('stoneValue', e.target.value)} /></td>

                            {/* 28: TAX% */}
                            <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 focus:ring-1 focus:ring-inset focus:ring-primary bg-white font-semibold text-primary" value={editEntry.taxPercent || 3} onChange={e => handleEditEntryChange('taxPercent', e.target.value)} /></td>

                            {/* 29: TDS% */}
                            <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 focus:ring-1 focus:ring-inset focus:ring-primary bg-white font-semibold text-slate-800" value={editEntry.tdsPercent || 0} onChange={e => handleEditEntryChange('tdsPercent', e.target.value)} /></td>

                            {/* 30: TAX AMOUNT */}
                            <td className="border-r border-slate-100 p-0"><input type="number" className="w-full h-7 px-2 text-right text-[11px] border-0 bg-slate-50 text-slate-900 font-semibold cursor-not-allowed" value={editEntry.taxAmount || 0} disabled /></td>

                            {/* 31: TOTAL */}
                            <td className="border-r border-slate-100 text-right px-2 font-black text-primary bg-primary/10 flex items-center justify-end h-7 text-[11px]">₹{(parseFloat(editEntry.totalAmount) || 0).toFixed(2)}</td>

                            {/* 32: ACTIONS */}
                            <td className="p-0.5 text-center bg-slate-50">
                              <div className="flex flex-col gap-0.5">
                                <button onClick={saveEditedRow} className="w-full h-5 bg-green-600 text-white flex items-center justify-center rounded shadow-sm hover:bg-green-700 transition-colors" title="Save Changes"><FiCheck size={12} /></button>
                                <button onClick={cancelEditingRow} className="w-full h-5 bg-slate-400 text-white flex items-center justify-center rounded shadow-sm hover:bg-slate-500 transition-colors" title="Cancel Edit"><FiX size={12} /></button>
                              </div>
                            </td>
                          </tr>
                        );
                      }

                      return (
                        <tr key={index} className="hover:bg-slate-50 group border-b border-slate-100 transition-colors">
                          <td className="border-r border-slate-100 text-center px-1 py-1 text-[11px] font-semibold text-slate-400">{index + 1}</td>
                          <td className="border-r border-slate-100 px-2 py-1">
                            <span className="px-1.5 py-0.5 bg-primary-light text-primary rounded-md text-[11px] font-semibold uppercase tracking-tighter">
                              {categories.find(c => c.id === row.categoryId)?.name?.substring(0, 10) || '-'}
                            </span>
                          </td>
                          <td className="border-r border-slate-100 px-2 py-1 text-[11px] text-slate-900 truncate font-semibold">{row.productName}</td>
                          <td className="border-r border-slate-100 text-center px-2 py-1 text-[11px] text-slate-500 font-medium italic">{row.hsn || '-'}</td>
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
                          <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-slate-600 font-semibold">
                            <div className="flex items-center justify-end gap-1">
                              {(parseFloat(row.platinumWeight) || 0).toFixed(3)}
                              {row.platinum?.length > 0 && (
                                <span className="text-[9px] bg-slate-100 px-1 rounded text-slate-500 font-bold" title={`${row.platinum.length} platinum details`}>
                                  {row.platinum.length}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-slate-900 font-semibold bg-slate-50/30">{(parseFloat(row.netWeight) || 0).toFixed(3)}</td>
                          <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-slate-400 font-medium">{row.baseTouch}</td>
                          <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-slate-900 font-semibold">{(parseFloat(row.purity) || 0).toFixed(3)}%</td>
                          <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-slate-900 font-semibold bg-slate-50/30">{(parseFloat(row.pureWeight) || 0).toFixed(3)}</td>
                          <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-slate-900 font-semibold bg-slate-50/30">{(parseFloat(row.itemPureWeight) || 0).toFixed(3)}</td>
                          <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-slate-900 font-semibold bg-slate-50/30">{(parseFloat(row.pureDifference) || 0).toFixed(3)}</td>
                          <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-slate-400 font-medium">{(parseFloat(row.boardRate) || 0).toLocaleString()}</td>
                          <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-slate-900 font-semibold bg-slate-50/30">{(parseFloat(row.rate995) || 0).toLocaleString()}</td>
                          <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-primary font-black bg-primary-light/10">₹{(parseFloat(row.metalValue) || 0).toLocaleString()}</td>
                          <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-slate-600 font-medium">{row.makingPercentage ? `${row.makingPercentage}%` : '-'}</td>
                          <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-slate-600 font-medium">{row.makingGram ? row.makingGram : '-'}</td>
                          <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-slate-600 font-medium">{row.pieceRate ? row.pieceRate : '-'}</td>
                          <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-slate-600 font-medium hidden">{(parseFloat(row.marginPerGram) || 0).toFixed(2)}</td>
                          <td className="border-r border-slate-100 text-right px-2 py-1 text-[10px] text-slate-400 italic">{(parseFloat(row.conversionFactor) || 0).toFixed(1)}%</td>
                          <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-slate-900 font-semibold">{(parseFloat(row.metalRate) || 0).toLocaleString()}</td>
                          <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-slate-900 font-semibold bg-slate-50/30 hidden">₹{(parseFloat(row.metalValue) || 0).toLocaleString()}</td>
                          <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-slate-600 font-medium hidden">{(parseFloat(row.stoneRate) || 0).toFixed(0)}</td>
                          <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-slate-600 font-semibold">{(parseFloat(row.makingChargePerGram) || 0).toFixed(2)}</td>
                          <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-slate-500 font-medium">{(parseFloat(row.makingTotal) || 0).toFixed(0)}</td>
                          <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-slate-800 font-semibold">{(parseFloat(row.stoneValue) || 0).toFixed(0)}</td>
                          <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-slate-900 font-semibold">{row.taxPercent}%</td>
                          <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-slate-400 font-medium">{row.tdsPercent}%</td>
                          <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] text-slate-600 font-medium">₹{(parseFloat(row.taxAmount) || 0).toLocaleString()}</td>
                          <td className="border-r border-slate-100 text-right px-2 py-1 text-[11px] font-semibold text-slate-900 bg-slate-100/50">₹{(parseFloat(row.totalAmount) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                          <td className="text-center py-1 px-1">
                            <div className="flex items-center justify-center gap-1">
                              <button onClick={() => startEditingRow(index)} className="text-slate-300 hover:text-primary transition-all p-1 rounded-md hover:bg-primary-light active:scale-95 shadow-none" title="Edit Item"><FiEdit2 size={12} /></button>
                              <button onClick={() => removeRow(index)} className="text-slate-300 hover:text-red-500 transition-all p-1 rounded-md hover:bg-red-50 active:scale-95 shadow-none" title="Delete Item"><FiTrash size={12} /></button>
                            </div>
                          </td>
                        </tr>
                      );
                    }
                    )) : (
                    <tr>
                      <td colSpan={32} className="py-8 text-center text-slate-400 italic text-sm">
                        No items added yet. Use the form above to add products.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Footer Pagination / Summary */}
          </div>

          {/* Horizontal Footer Summary Bar - Aligned with POS */}
          <div className="flex-none bg-white border-t border-slate-300 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.1)] sticky bottom-0 z-50">
            <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between px-4 py-3 gap-4" style={{ backgroundColor: theme.primaryColor, color: 'white' }}>
              
              <div className="flex flex-wrap gap-3 items-center">
                {/* Physical Totals Group */}
                <div className="flex border border-white/20 rounded overflow-hidden h-9 shadow-inner bg-black/5">
                  <div className="bg-white/10 px-2.5 flex items-center border-r border-white/10 text-[10px] font-black uppercase tracking-tighter text-white/70">Gross</div>
                  <div className="px-3 flex items-center text-sm font-black font-mono">{rows.reduce((sum, r) => sum + (parseFloat(r.grossWeight) || 0), 0).toFixed(3)}</div>
                </div>

                <div className="flex border border-white/20 rounded overflow-hidden h-9 shadow-inner bg-black/5">
                  <div className="bg-white/10 px-2.5 flex items-center border-r border-white/10 text-[10px] font-black uppercase tracking-tighter text-white/70">Stone</div>
                  <div className="px-3 flex items-center text-sm font-black font-mono">{rows.reduce((sum, r) => sum + (parseFloat(r.stoneWeight) || 0), 0).toFixed(3)}</div>
                </div>

                <div className="flex border border-white/20 rounded overflow-hidden h-9 shadow-inner bg-black/5">
                  <div className="bg-white/10 px-2.5 flex items-center border-r border-white/10 text-[10px] font-black uppercase tracking-tighter text-white/70">Platinum</div>
                  <div className="px-3 flex items-center text-sm font-black font-mono">{rows.reduce((sum, r) => sum + (parseFloat(r.platinumWeight || 0) || 0), 0).toFixed(3)}</div>
                </div>

                <div className="flex border border-white/20 rounded overflow-hidden h-9 shadow-inner bg-black/10 ring-1 ring-white/10">
                  <div className="bg-white/20 px-2.5 flex items-center border-r border-white/10 text-[10px] font-black uppercase tracking-tighter text-white">Net</div>
                  <div className="px-3 flex items-center text-sm font-black font-mono">{rows.reduce((sum, r) => sum + (parseFloat(r.netWeight) || 0), 0).toFixed(3)}</div>
                </div>

                <div className="flex border border-yellow-400/30 rounded overflow-hidden h-9 shadow-inner bg-yellow-400/10">
                  <div className="bg-yellow-400/20 px-2.5 flex items-center border-r border-yellow-400/20 text-[10px] font-black uppercase tracking-tighter text-yellow-100">Pure</div>
                  <div className="px-3 flex items-center text-sm font-black font-mono text-white">{rows.reduce((sum, r) => sum + (parseFloat(r.pureWeight) || 0), 0).toFixed(3)}</div>
                </div>

                <div className="flex border border-white/20 rounded overflow-hidden h-9 shadow-inner bg-black/5">
                  <div className="bg-white/10 px-2.5 flex items-center border-r border-white/10 text-[10px] font-black uppercase tracking-tighter text-white/70">Metal Val</div>
                  <div className="px-3 flex items-center text-sm font-black font-mono text-white">₹{rows.reduce((sum, r) => sum + (parseFloat(r.metalValue) || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                </div>

                <div className="flex border border-white/20 rounded overflow-hidden h-9 shadow-inner bg-black/5">
                  <div className="bg-white/10 px-2.5 flex items-center border-r border-white/10 text-[10px] font-black uppercase tracking-tighter text-white/70">MK Amt</div>
                  <div className="px-3 flex items-center text-sm font-black font-mono text-white">₹{rows.reduce((sum, r) => sum + (parseFloat(r.makingTotal) || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                </div>

                <div className="flex border border-white/20 rounded overflow-hidden h-9 shadow-inner bg-black/5">
                  <div className="bg-white/10 px-2.5 flex items-center border-r border-white/10 text-[10px] font-black uppercase tracking-tighter text-white/70">ST Val</div>
                  <div className="px-3 flex items-center text-sm font-black font-mono text-white">₹{rows.reduce((sum, r) => sum + (parseFloat(r.stoneValue) || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                </div>

                <div className="h-8 w-px bg-white/10 mx-1 hidden lg:block" />

                {/* Financial Totals Group */}
                <div className="flex border border-white/20 rounded overflow-hidden h-9 shadow-inner bg-black/5">
                  <div className="bg-white/10 px-2.5 flex items-center border-r border-white/10 text-[10px] font-black uppercase tracking-tighter text-white/70">Taxable</div>
                  <div className="px-3 flex items-center text-sm font-black font-mono">₹{rows.reduce((sum, r) => sum + (parseFloat(r.taxableAmount) || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                </div>

                <div className="flex border border-white/20 rounded overflow-hidden h-9 shadow-inner bg-black/5">
                  <div className="bg-white/10 px-2.5 flex items-center border-r border-white/10 text-[10px] font-black uppercase tracking-tighter text-white/70">GST</div>
                  <div className="px-3 flex items-center text-sm font-black font-mono">₹{(rows.reduce((sum, r) => sum + (parseFloat(r.taxAmount) || 0), 0) + otherCharges.reduce((sum, c) => sum + (parseFloat(c.gstAmount || c.gst) || 0), 0)).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                </div>

                <div className="flex border border-orange-400/30 rounded overflow-hidden h-9 shadow-inner bg-orange-400/10">
                  <div className="bg-orange-400/20 px-2.5 flex items-center border-r border-orange-400/20 text-[10px] font-black uppercase tracking-tighter text-orange-100">TDS (-)</div>
                  <div className="px-3 flex items-center text-sm font-black font-mono text-white">₹{rows.reduce((sum, r) => sum + (parseFloat(r.tdsAmount) || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                </div>

                {/* Round Off Input Embedded in Bar */}
                <div className="flex border border-white/30 rounded overflow-hidden h-9 shadow-inner bg-white/10">
                  <div className="bg-white/20 px-2.5 flex items-center border-r border-white/10 text-[10px] font-black uppercase tracking-tighter text-white">R.Off</div>
                  <input
                    type="number"
                    step="0.01"
                    className="w-16 bg-transparent text-right font-black font-mono text-sm px-2 focus:outline-none placeholder-white/30"
                    value={manualRoundOff}
                    onChange={(e) => setManualRoundOff(e.target.value)}
                    placeholder="0.00"
                  />
                </div>
              </div>

              {/* Net Total & Actions */}
              <div className="flex items-center gap-4 border-t lg:border-t-0 border-white/10 pt-3 lg:pt-0">
                <div className="flex flex-col sm:flex-row items-end sm:items-center gap-2 sm:gap-4 mr-2">
                  <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-white/60 whitespace-nowrap">Net Balance Due</span>
                  <span className="text-xl sm:text-2xl font-bold tracking-tight font-mono leading-none drop-shadow-sm">
                    ₹{grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>

                <div className="h-10 w-px bg-white/20 hidden sm:block" />

                <div className="flex gap-2">

                  <button
                    onClick={handleSubmit}
                    disabled={rows.length === 0}
                    className={`h-10 px-6 rounded-lg font-black text-[11px] uppercase tracking-[0.2em] shadow-xl transition-all flex items-center justify-center gap-2
                      ${rows.length > 0
                        ? 'bg-white text-slate-900 hover:bg-slate-100 active:scale-95'
                        : 'bg-white/10 text-white/40 cursor-not-allowed border border-white/5'}`}
                  >
                                    Complete Save
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col overflow-y-auto pr-1 thin-scrollbar">
          {/* Filters */}
          <div className="card mb-4 border-0 shadow-sm bg-white p-4 rounded-xl flex flex-wrap gap-4 items-end">
            <div className="min-w-[150px]">
              <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-widest mb-1.5 opacity-80 uppercase">Branch</label>
              <select
                value={selectedBranch}
                onChange={e => setSelectedBranch(e.target.value)}
                className="w-full h-8 px-3 text-[11px] border border-slate-200 rounded-lg focus:ring-2 focus:ring-primary/5 focus:border-primary outline-none transition-all font-semibold text-slate-700 bg-slate-50 focus:bg-white appearance-none cursor-pointer"
                disabled={!(user?.role === 'admin' && (!user?.branchId || user?.branchType === 'HEAD_OFFICE'))}
              >
                {(user?.role === 'admin' || user?.branchType === 'HEAD_OFFICE' || !user?.branchId) && <option value="all">All Branches</option>}
                {branches
                  .filter(b => !(user?.role === 'admin' && (!user?.branchId || user?.branchType === 'HEAD_OFFICE')) ? b.id === user?.branchId : true)
                  .map(b => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
              </select>
            </div>
            <div className="flex-1 min-w-[200px]">
              <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-widest mb-1.5 opacity-80 uppercase">Search Supplier / Inv #</label>
              <input
                type="text"
                placeholder="Search..."
                className="w-full h-8 px-3 text-[11px] border border-slate-200 rounded-lg focus:ring-2 focus:ring-primary/5 focus:border-primary outline-none transition-all font-semibold text-slate-700 bg-slate-50 focus:bg-white"
                value={histSearch}
                onChange={e => setHistSearch(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-widest mb-1.5 opacity-80 uppercase">Start Date</label>
              <DatePicker
                selected={histStartDate ? new Date(histStartDate) : null}
                onChange={(date) => setHistStartDate(date ? date.toISOString().split('T')[0] : '')}
                className="w-full h-8 px-3 text-[11px] border border-slate-200 rounded-lg focus:ring-2 focus:ring-primary/5 focus:border-primary outline-none transition-all font-semibold text-slate-700 bg-slate-50 focus:bg-white"
                placeholderText="Start Date"
                dateFormat="dd-MM-yyyy"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-widest mb-1.5 opacity-80 uppercase">End Date</label>
              <DatePicker
                selected={histEndDate ? new Date(histEndDate) : null}
                onChange={(date) => setHistEndDate(date ? date.toISOString().split('T')[0] : '')}
                className="w-full h-8 px-3 text-[11px] border border-slate-200 rounded-lg focus:ring-2 focus:ring-primary/5 focus:border-primary outline-none transition-all font-semibold text-slate-700 bg-slate-50 focus:bg-white"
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

          <div className="flex-1 bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col min-h-0">
            <div className="overflow-auto flex-1 thin-scrollbar">
            <table className="w-full text-sm text-left table-auto min-w-[1200px]">
              <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
                <tr>
                  <th className="p-3 w-8 text-center border-b border-slate-200"></th>
                  <th className="p-3 text-center text-[10px] font-bold uppercase whitespace-nowrap">Actions</th>
                  <th className="p-3 text-[10px] font-bold uppercase whitespace-nowrap">Date</th>
                  <th className="p-3 text-[10px] font-bold uppercase whitespace-nowrap">Voucher #</th>
                  <th className="p-3 text-[10px] font-bold uppercase whitespace-nowrap">Branch</th>
                  <th className="p-3 text-[10px] font-bold uppercase whitespace-nowrap">Supplier</th>
                  <th className="p-3 text-right text-[10px] font-bold uppercase whitespace-nowrap">Gross Wt</th>
                  <th className="p-3 text-right text-[10px] font-bold uppercase whitespace-nowrap">Stone Wt</th>
                  <th className="p-3 text-right text-[10px] font-bold uppercase whitespace-nowrap">Plt Wt</th>
                  <th className="p-3 text-right text-[10px] font-bold uppercase whitespace-nowrap">Net Wt</th>
                  <th className="p-3 text-right text-[10px] font-bold uppercase whitespace-nowrap">Metal Value</th>
                  <th className="p-3 text-right text-[10px] font-bold uppercase whitespace-nowrap">Making</th>
                  <th className="p-3 text-right text-[10px] font-bold uppercase whitespace-nowrap">Stone</th>
                  <th className="p-3 text-right text-[10px] font-bold uppercase whitespace-nowrap">Other Chg</th>
                  <th className="p-3 text-right text-[10px] font-bold uppercase whitespace-nowrap">TDS</th>
                  <th className="p-3 text-right text-[10px] font-bold uppercase whitespace-nowrap">Tax</th>
                  <th className="p-3 text-right text-[10px] font-bold uppercase whitespace-nowrap">Total</th>
                  <th className="p-3 text-center text-[10px] font-bold uppercase whitespace-nowrap">Method</th>
                  <th className="p-3 text-center text-[10px] font-bold uppercase whitespace-nowrap">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPurchases.length === 0 ? (
                  <tr><td colSpan="18" className="p-8 text-center text-slate-400 font-semibold text-[11px]">No purchase records match your search</td></tr>
                ) : (
                  filteredPurchases.map(p => {
                    const grossWt = p.items?.reduce((s, i) => s + (parseFloat(i.grossWeight) || 0), 0) || 0;
                    const stoneWt = p.items?.reduce((s, i) => s + (parseFloat(i.stoneWeight) || 0), 0) || 0;
                    const netWt = p.items?.reduce((s, i) => s + (parseFloat(i.netWeight) || 0), 0) || 0;
                    const metalValue = p.items?.reduce((s, i) => s + (parseFloat(i.metalValue || (parseFloat(i.unitCost) * (p.touchwise === false ? parseFloat(i.pureWeight || 0) : parseFloat(i.netWeight || 0)))) || 0), 0) || 0;
                    const making = p.items?.reduce((s, i) => s + (parseFloat(i.makingCharges) || 0), 0) || 0;
                    const stoneAmt = p.items?.reduce((s, i) => s + (parseFloat(i.stoneValue) || 0), 0) || 0;
                    const otherChgAmt = p.items?.reduce((s, i) => s + (parseFloat(i.otherCharges) || 0), 0) || 0;
                    const tds = p.items?.reduce((s, i) => s + (parseFloat(i.tdsAmount) || 0), 0) || 0;
                    const tax = p.items?.reduce((s, i) => s + (parseFloat(i.taxAmount) || 0), 0) || 0;
                    const total = parseFloat(p.totalAmount) || 0;

                    return (
                      <React.Fragment key={p.id}>
                      <tr className={`hover:bg-slate-50 transition-all ${expandedHistoryRows.includes(p.id) ? 'bg-slate-50 border-l-4 border-l-primary' : ''}`}>
                        <td className="p-3 text-center">
                          <button 
                            onClick={() => toggleHistoryRow(p.id)}
                            className={`p-1.5 rounded-lg transition-all ${expandedHistoryRows.includes(p.id) ? 'bg-primary text-white scale-110 shadow-md' : 'text-slate-400 hover:bg-slate-100 hover:text-slate-800'}`}
                          >
                            {expandedHistoryRows.includes(p.id) ? <FiChevronUp /> : <FiChevronDown />}
                          </button>
                        </td>
                        <td className="p-3 text-center flex justify-center gap-1">
                          <button
                            onClick={() => {
                              if (p.voucherId) {
                                openAuditTrail(p.voucherId);
                              } else {
                                toast.info("No accounting voucher linked to this purchase yet.");
                              }
                            }}
                            className="p-1.5 text-slate-400 hover:text-primary hover:bg-primary-light rounded-lg transition-all"
                            title="Finance View (Audit Trail)"
                          >
                            <FiActivity size={16} />
                          </button>
                          <button
                            onClick={() => setSelectedPurchase(p)}
                            className="p-1.5 text-slate-400 hover:text-primary hover:bg-primary-light rounded-lg transition-all"
                            title="View Details"
                          >
                            <FiEye size={16} />
                          </button>
                          <button
                            onClick={() => {
                              setSelectedPurchase(p);
                              setShowPrintInvoice(true);
                            }}
                            className="p-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-all"
                            title="Print Invoice"
                          >
                            <FiPrinter size={16} />
                          </button>
                          {p.status !== 'CANCELLED' && (
                            <button
                              onClick={() => handleDelete(p.id)}
                              className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                              title="Cancel Purchase"
                            >
                              <FiTrash2 size={16} />
                            </button>
                          )}
                        </td>
                        <td className="p-3 font-semibold text-[11px] whitespace-nowrap">{new Date(p.purchaseDate).toLocaleDateString()}</td>
                        <td className="p-3 font-black text-primary text-[11px] whitespace-nowrap">
                          {p.invoiceNumber || `PUR-${p.id}`}
                          {p.voucherNumber && <span className="block text-[9px] text-slate-400 font-bold opacity-70 leading-none mt-0.5">FIN: {p.voucherNumber}</span>}
                        </td>
                        <td className="p-3 text-[11px] font-semibold text-slate-700 whitespace-nowrap">{p.branch?.name || "-"}</td>
                        <td className="p-3 text-[11px] font-semibold text-slate-700 whitespace-nowrap">{p.supplier?.name || "Unknown"}</td>
                        <td className="p-3 text-right font-semibold text-slate-600 text-[11px]">{grossWt.toFixed(3)}</td>
                        <td className="p-3 text-right font-semibold text-slate-600 text-[11px] text-red-400">{stoneWt.toFixed(3)}</td>
                        <td className="p-3 text-right font-semibold text-slate-600 text-[11px] text-slate-400">{(p.items?.reduce((s, i) => s + (parseFloat(i.platinumWeight || 0) || 0), 0) || 0).toFixed(3)}</td>
                        <td className="p-3 text-right font-black text-slate-800 text-[11px]">{netWt.toFixed(3)}</td>
                        <td className="p-3 text-right font-semibold text-slate-700 text-[11px]">₹{metalValue.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                        <td className="p-3 text-right font-semibold text-slate-700 text-[11px]">₹{making.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                        <td className="p-3 text-right font-semibold text-slate-700 text-[11px]">₹{stoneAmt.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                        <td className="p-3 text-right font-semibold text-primary text-[11px]">₹{otherChgAmt.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                        <td className="p-3 text-right font-semibold text-orange-500 text-[11px]">₹{tds.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                        <td className="p-3 text-right font-semibold text-blue-500 text-[11px]">₹{tax.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                        <td className="p-3 text-right font-black text-primary-dark text-[11px]">₹{parseFloat(p.totalAmount).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                        <td className="p-3 text-center">
                          <span className="text-[10px] font-bold text-slate-400 border border-slate-200 px-2 py-0.5 rounded uppercase">{p.paymentMethod || 'Cash'}</span>
                        </td>
                        <td className="p-3 text-center">
                          <span className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase ${p.status === 'CANCELLED' ? 'bg-red-100 text-red-700' : 'bg-primary-light text-primary-dark'}`}>{p.status}</span>
                        </td>
                      </tr>
                      {expandedHistoryRows.includes(p.id) && (
                        <tr>
                          <td colSpan={19} className="p-0 border-b border-slate-200 bg-slate-50/30 shadow-inner">
                            <div className="p-6 bg-white border mx-4 my-3 rounded-2xl shadow-sm border-slate-200 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-300">
                              <div className="flex items-center gap-2 mb-4 pb-2 border-b border-slate-100">
                                <div className="p-1.5 bg-primary text-white rounded-lg shadow-sm">
                                  <FiLayers size={14} />
                                </div>
                                <h4 className="text-[11px] font-black text-slate-700 uppercase tracking-[2px]">Detailed Item Breakdown</h4>
                                <span className="ml-auto text-[10px] font-bold text-slate-300 uppercase tracking-widest bg-slate-50 px-2 py-1 rounded-lg">INV: {p.invoiceNumber}</span>
                              </div>
                              <div className="overflow-x-auto thin-scrollbar">
                                <table className="w-full text-left border-collapse min-w-[1800px]">
                                <thead>
                                  <tr className="bg-slate-50 border-y border-slate-200">
                                    <th className="p-2 text-center text-[9px] font-black text-slate-400 tracking-widest uppercase border-r border-slate-100">#</th>
                                    <th className="p-2 text-[9px] font-black text-slate-400 tracking-widest uppercase border-r border-slate-100">Category</th>
                                    <th className="p-2 text-[9px] font-black text-slate-400 tracking-widest uppercase border-r border-slate-100">Product</th>
                                    <th className="p-2 text-center text-[9px] font-black text-slate-400 tracking-widest uppercase border-r border-slate-100">HSN</th>
                                    <th className="p-2 text-center text-[9px] font-black text-slate-400 tracking-widest uppercase border-r border-slate-100">Qty</th>
                                    <th className="p-2 text-right text-[9px] font-black text-slate-400 tracking-widest uppercase border-r border-slate-100">Gross</th>
                                    <th className="p-2 text-right text-[9px] font-black text-slate-400 tracking-widest uppercase border-r border-slate-100">Stone Wt</th>
                                    <th className="p-2 text-right text-[9px] font-black text-slate-400 tracking-widest uppercase border-r border-slate-100">Plt Wt</th>
                                    <th className="p-2 text-right text-[9px] font-black text-slate-400 tracking-widest uppercase border-r border-slate-100 bg-slate-100/30">Net Wt</th>
                                    <th className="p-2 text-right text-[9px] font-black text-slate-400 tracking-widest uppercase border-r border-slate-100">B.Touch</th>
                                    <th className="p-2 text-right text-[9px] font-black text-slate-400 tracking-widest uppercase border-r border-slate-100">Purity</th>
                                    <th className="p-2 text-right text-[9px] font-black text-slate-400 tracking-widest uppercase border-r border-slate-100 bg-slate-100/30">Pure Wt</th>
                                    <th className="p-2 text-right text-[9px] font-black text-slate-400 tracking-widest uppercase border-r border-slate-100">Itm Pure</th>
                                    <th className="p-2 text-right text-[9px] font-black text-slate-400 tracking-widest uppercase border-r border-slate-100">P.Diff</th>
                                    <th className="p-2 text-right text-[9px] font-black text-slate-400 tracking-widest uppercase border-r border-slate-100">Board</th>
                                    <th className="p-2 text-right text-[9px] font-black text-slate-400 tracking-widest uppercase border-r border-slate-100">995 Rate</th>
                                    <th className="p-2 text-right text-[9px] font-black text-slate-400 tracking-widest uppercase border-r border-slate-100 bg-primary/5 text-primary">Metal Val</th>
                                    <th className="p-2 text-right text-[9px] font-black text-slate-400 tracking-widest uppercase border-r border-slate-100">MKG %</th>
                                    <th className="p-2 text-right text-[9px] font-black text-slate-400 tracking-widest uppercase border-r border-slate-100">MKG/G</th>
                                    <th className="p-2 text-right text-[9px] font-black text-slate-400 tracking-widest uppercase border-r border-slate-100">Pc Rate</th>
                                    <th className="p-2 text-right text-[9px] font-black text-slate-400 tracking-widest uppercase border-r border-slate-100 italic">Conv %</th>
                                    <th className="p-2 text-right text-[9px] font-black text-slate-400 tracking-widest uppercase border-r border-slate-100">Rate</th>
                                    <th className="p-2 text-right text-[9px] font-black text-slate-400 tracking-widest uppercase border-r border-slate-100">MK/G</th>
                                    <th className="p-2 text-right text-[9px] font-black text-slate-400 tracking-widest uppercase border-r border-slate-100">MK Amt</th>
                                    <th className="p-2 text-right text-[9px] font-black text-slate-400 tracking-widest uppercase border-r border-slate-100">ST Val</th>
                                    <th className="p-2 text-right text-[9px] font-black text-slate-400 tracking-widest uppercase border-r border-slate-100">Tax %</th>
                                    <th className="p-2 text-right text-[9px] font-black text-slate-400 tracking-widest uppercase border-r border-slate-100">TDS %</th>
                                    <th className="p-2 text-right text-[9px] font-black text-slate-400 tracking-widest uppercase border-r border-slate-100">Tax Amt</th>
                                    <th className="p-2 text-right text-[9px] font-black text-white tracking-widest uppercase bg-primary">Total</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-50">
                                  {p.items?.map((item, idx) => {
                                    const metaValue = parseFloat(item.metalValue || 0);
                                    const making = parseFloat(item.makingCharges || 0);
                                    const stone = parseFloat(item.stoneValue || 0);
                                    const other = parseFloat(item.otherCharges || 0);
                                    const taxable = parseFloat(item.totalCost || 0);
                                    const tax = parseFloat(item.taxAmount || 0);
                                    const total = taxable + tax;

                                    return (
                                      <tr key={idx} className="hover:bg-slate-50/50 transition-colors border-b border-slate-100">
                                        <td className="p-2 border-r border-slate-100 text-center text-[10px] font-semibold text-slate-400">{idx + 1}</td>
                                        <td className="p-2 border-r border-slate-100">
                                          <span className="px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded text-[10px] font-black uppercase tracking-tighter">
                                            {categories.find(c => c.id === item.product?.categoryId)?.name?.substring(0, 8) || '-'}
                                          </span>
                                        </td>
                                        <td className="p-2 border-r border-slate-100">
                                          <p className="text-[11px] font-black text-slate-800 leading-none mb-0.5 truncate max-w-[120px]" title={item.product?.name}>{item.product?.name || 'Deleted'}</p>
                                          <p className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter">{item.product?.code}</p>
                                        </td>
                                        <td className="p-2 border-r border-slate-100 text-center text-[10px] text-slate-500 italic">{item.hsn || '-'}</td>
                                        <td className="p-2 border-r border-slate-100 text-center text-[11px] font-black text-slate-600">{item.quantity}</td>
                                        <td className="p-2 border-r border-slate-100 text-right text-[11px] font-semibold text-slate-600">{parseFloat(item.grossWeight || 0).toFixed(3)}</td>
                                        <td className="p-2 border-r border-slate-100 text-right text-[11px] font-semibold text-slate-600">{parseFloat(item.stoneWeight || 0).toFixed(3)}</td>
                                        <td className="p-2 border-r border-slate-100 text-right text-[11px] font-semibold text-slate-400">{parseFloat(item.platinumWeight || 0).toFixed(3)}</td>
                                        <td className="p-2 border-r border-slate-100 text-right text-[11px] font-black text-slate-800 bg-slate-50/50">{parseFloat(item.netWeight || 0).toFixed(3)}</td>
                                        <td className="p-2 border-r border-slate-100 text-right text-[10px] text-slate-400 font-medium">{item.baseTouch || '-'}</td>
                                        <td className="p-2 border-r border-slate-100 text-right text-[11px] font-bold text-slate-600">{parseFloat(item.purity || 0).toFixed(3)}%</td>
                                        <td className="p-2 border-r border-slate-100 text-right text-[11px] font-semibold text-slate-900 bg-slate-50/50">{parseFloat(item.pureWeight || 0).toFixed(3)}</td>
                                        <td className="p-2 border-r border-slate-100 text-right text-[11px] font-semibold text-slate-500">{parseFloat(item.itemPureWeight || 0).toFixed(3)}</td>
                                        <td className="p-2 border-r border-slate-100 text-right text-[11px] font-medium text-slate-400">{parseFloat(item.pureDifference || 0).toFixed(3)}</td>
                                        <td className="p-2 border-r border-slate-100 text-right text-[11px] font-medium text-slate-400">₹{parseFloat(item.boardRate || 0).toLocaleString()}</td>
                                        <td className="p-2 border-r border-slate-100 text-right text-[11px] font-semibold text-slate-900">{parseFloat(item.rate995 || 0).toLocaleString()}</td>
                                        <td className="p-2 border-r border-slate-100 text-right text-[11px] font-black text-primary bg-primary/5">₹{metaValue.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                        <td className="p-2 border-r border-slate-100 text-right text-[11px] text-slate-600">{item.makingPercentage ? `${item.makingPercentage}%` : '-'}</td>
                                        <td className="p-2 border-r border-slate-100 text-right text-[11px] text-slate-600">{item.makingGram || '-'}</td>
                                        <td className="p-2 border-r border-slate-100 text-right text-[11px] text-slate-600">{item.pieceRate || '-'}</td>
                                        <td className="p-2 border-r border-slate-100 text-right text-[10px] text-slate-400 italic">{parseFloat(item.conversionFactor || 0).toFixed(1)}%</td>
                                        <td className="p-2 border-r border-slate-100 text-right text-[11px] font-semibold text-slate-900">₹{parseFloat(item.unitCost || 0).toLocaleString()}</td>
                                        <td className="p-2 border-r border-slate-100 text-right text-[11px] text-slate-600">{parseFloat(item.makingChargePerGram || 0).toFixed(2)}</td>
                                        <td className="p-2 border-r border-slate-100 text-right text-[11px] font-bold text-slate-700">₹{making.toLocaleString(undefined, { minimumFractionDigits: 0 })}</td>
                                        <td className="p-2 border-r border-slate-100 text-right text-[11px] font-bold text-slate-700">₹{stone.toLocaleString(undefined, { minimumFractionDigits: 0 })}</td>
                                        <td className="p-2 border-r border-slate-100 text-right text-[11px] font-bold text-slate-800">{item.taxPercent}%</td>
                                        <td className="p-2 border-r border-slate-100 text-right text-[11px] text-slate-400">{item.tdsPercent || 0}%</td>
                                        <td className="p-2 border-r border-slate-100 text-right text-[11px] font-bold text-slate-500">₹{tax.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                        <td className="p-2 border-r border-slate-100 text-right text-[12px] font-black text-primary bg-primary/5">₹{total.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
              <tfoot className="bg-primary text-white font-black uppercase text-[13px]">
                <tr>
                  <td className="p-4 border-t border-slate-800" colSpan="6">TOTALS ({filteredPurchases.length} Records)</td>
                  <td className="p-3 text-right border-t border-slate-800">{historyTotals.gross.toFixed(3)}</td>
                  <td className="p-3 text-right border-t border-slate-800 text-red-200">{historyTotals.stoneWt.toFixed(3)}</td>
                  <td className="p-3 text-right border-t border-slate-800 text-slate-300">{historyTotals.platinumWt.toFixed(3)}</td>
                  <td className="p-3 text-right border-t border-slate-800">{historyTotals.net.toFixed(3)}</td>
                  <td className="p-3 text-right border-t border-slate-800 whitespace-nowrap">₹{historyTotals.metalVal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                  <td className="p-3 text-right border-t border-slate-800 whitespace-nowrap">₹{historyTotals.making.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                  <td className="p-3 text-right border-t border-slate-800 whitespace-nowrap">₹{historyTotals.stoneAmt.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                  <td className="p-3 text-right border-t border-slate-800 whitespace-nowrap text-primary-light">₹{historyTotals.otherChg.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                  <td className="p-3 text-right border-t border-slate-800 whitespace-nowrap text-orange-200">₹{historyTotals.tds.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                  <td className="p-3 text-right border-t border-slate-800 whitespace-nowrap text-blue-200">₹{historyTotals.tax.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                  <td className="p-3 text-right border-t border-slate-800 whitespace-nowrap text-primary-light text-[16px]">₹{historyTotals.total.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                  <td className="p-4 border-t border-slate-800" colSpan="2"></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>
    )}

      {/* Details Modal */}
      {
        selectedPurchase && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={() => setSelectedPurchase(null)}>
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-7xl overflow-hidden flex flex-col h-[85vh]" onClick={e => e.stopPropagation()}>
              {/* Header */}
              <div className="px-6 py-4 border-b bg-slate-50 shrink-0 relative">
                <button onClick={() => setSelectedPurchase(null)} className="absolute right-4 top-4 p-2 hover:bg-slate-200 rounded-full transition-colors text-slate-400 hover:text-slate-600 font-black text-lg">✕</button>
                <div className="flex justify-between items-center pr-12">
                  <h3 className="text-xl font-bold text-slate-800 uppercase tracking-tight flex items-center gap-2">
                    <FiList className="text-primary" /> Purchase Record #{selectedPurchase.id}
                  </h3>
                  <button
                    onClick={() => setShowPrintInvoice(true)}
                    className="flex items-center gap-2 px-4 py-2 bg-primary text-white text-[10px] font-black uppercase tracking-widest rounded-lg hover:opacity-90 transition-all shadow-md active:scale-95"
                  >
                    <FiPrinter size={14} /> Print Invoice
                  </button>
                </div>
                <div className="flex items-center gap-3 mt-3">
                  <span className="text-[10px] font-bold bg-slate-200 text-slate-600 px-2 py-0.5 rounded uppercase tracking-wider">{new Date(selectedPurchase.purchaseDate).toLocaleDateString()}</span>
                  <span className="text-[10px] font-bold bg-primary/10 text-primary px-2 py-0.5 rounded uppercase tracking-wider">{selectedPurchase.supplier?.name}</span>
                  <span className="text-[10px] font-bold bg-primary text-white px-2 py-0.5 rounded uppercase tracking-wider">INV: {selectedPurchase.invoiceNumber}</span>
                  <span className="text-[10px] font-bold bg-primary text-white px-2 py-0.5 rounded uppercase tracking-wider">24k Rate: ₹{(parseFloat(selectedPurchase.boardRate) || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                </div>
              </div>

              {/* Navigation Tabs */}
              <div className="flex px-6 pt-4 bg-slate-50 border-b shrink-0 gap-1">
                <button
                  onClick={() => setActiveDetailsTab('items')}
                  className={`flex items-center gap-2 px-6 py-3 text-[11px] font-black uppercase tracking-widest border-t-4 transition-all ${activeDetailsTab === 'items' ? 'bg-white border-t-primary text-primary shadow-[0_-4px_10px_rgba(0,0,0,0.05)] rounded-t-xl' : 'border-t-transparent text-slate-400 hover:text-slate-600 hover:bg-slate-100'}`}
                >
                  <FiHexagon /> Purchase Items
                </button>
                <button
                  onClick={() => setActiveDetailsTab('skus')}
                  className={`flex items-center gap-2 px-6 py-3 text-[11px] font-black uppercase tracking-widest border-t-4 transition-all ${activeDetailsTab === 'skus' ? 'bg-white border-t-primary text-primary shadow-[0_-4px_10px_rgba(0,0,0,0.05)] rounded-t-xl' : 'border-t-transparent text-slate-400 hover:text-slate-600 hover:bg-slate-100'}`}
                >
                  <FiTag /> SKU Tracking & Inventory
                </button>
              </div>

              {/* Search Bar for SKUs */}
              {activeDetailsTab === 'skus' && (
                <div className="px-6 py-3 bg-white border-b shrink-0 flex items-center gap-4">
                  <div className="relative flex-1 max-w-md">
                    <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search Barcodes (e.g. SN2024...)"
                      className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold focus:ring-2 focus:ring-primary focus:bg-white outline-none transition-all"
                      value={skuSearch}
                      onChange={(e) => setSkuSearch(e.target.value.toUpperCase())}
                    />
                  </div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                    Showing {selectedPurchase.barcodes?.filter(b => b.barcodeNo.includes(skuSearch)).length || 0} of {selectedPurchase.barcodes?.length || 0} Barcodes
                  </div>
                </div>
              )}

              {/* Scrollable Content */}
              <div className="flex-1 overflow-auto bg-white">
                {activeDetailsTab === 'items' ? (
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-slate-500 font-bold uppercase sticky top-0 z-10 border-b border-slate-100">
                      <tr>
                        <th className="p-4 text-left pl-6 text-[10px]">Product Info</th>
                        <th className="p-4 text-center text-[10px]">Qty</th>
                        <th className="p-4 text-right text-[10px]">Gross Wt</th>
                        <th className="p-4 text-right text-[10px]">Stone Wt</th>
                        <th className="p-4 text-right text-[10px]">Plt Wt</th>
                        <th className="p-4 text-right text-[10px]">Net Wt</th>
                        <th className="p-4 text-right text-[10px]">Purity</th>
                        <th className="p-4 text-right text-[10px]">Metal Val</th>
                        <th className="p-4 text-right text-[10px]">Making</th>
                        <th className="p-4 text-right text-[10px]">Stone Val</th>
                        <th className="p-4 text-right text-[10px]">Other Chg</th>
                        <th className="p-4 text-right text-[10px]">Taxable</th>
                        <th className="p-4 text-right text-[10px]">Tax</th>
                        <th className="p-4 text-right pr-6 text-[10px]">Grand Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {selectedPurchase.items?.map(item => {
                        const isExpanded = expandedItems.includes(item.id);
                        const lineTaxable = parseFloat(item.totalCost) || 0;
                        const lineTax = parseFloat(item.taxAmount) || 0;
                        const lineTotal = lineTaxable + lineTax;

                        // Support legacy records if stored values are missing, but prioritize stored fields
                        const metalValue = parseFloat(item.metalValue || (parseFloat(item.unitCost || 0) * (selectedPurchase.touchwise === false ? (parseFloat(item.pureWeight) || 0) : (parseFloat(item.netWeight) || 0))));
                        const makingCharges = parseFloat(item.makingCharges || (lineTaxable - metalValue - (parseFloat(item.stoneValue) || 0)));

                        return (
                          <React.Fragment key={item.id}>
                            <tr
                              className={`${item.stones?.length > 0 ? 'bg-slate-50/50 cursor-pointer hover:bg-slate-100/30' : ''} border-b border-slate-100 transition-all ${isExpanded ? 'bg-primary/5 ring-1 ring-primary/20 inset-shadow-sm' : ''}`}
                              onClick={() => {
                                if (item.stones?.length > 0) {
                                  setExpandedItems(prev => isExpanded ? prev.filter(id => id !== item.id) : [...prev, item.id]);
                                }
                              }}
                            >
                              <td className="p-4 pl-6 text-[11px] font-bold text-slate-800">
                                <div className="flex items-center gap-3">
                                  {item.stones?.length > 0 && (
                                    <div className={`p-1 rounded-md transition-colors ${isExpanded ? 'bg-primary text-white' : 'bg-slate-100 text-slate-400'}`}>
                                      {isExpanded ? <FiChevronUp /> : <FiChevronDown />}
                                    </div>
                                  )}
                                  <div className="flex flex-col">
                                    <span className="text-[12px] font-black text-slate-900 tracking-tight leading-none">{item.product?.name || "Deleted Product"}</span>
                                    {item.stones?.length > 0 && !isExpanded && (
                                      <span className="text-[9px] text-slate-400 mt-1 uppercase tracking-widest">{item.stones.length} stone layers</span>
                                    )}
                                  </div>
                                </div>
                              </td>
                              <td className="p-4 text-center text-[12px] font-black text-slate-600">{item.quantity}</td>
                              <td className="p-4 text-right text-[11px] font-bold text-slate-600">{(parseFloat(item.grossWeight) || 0).toFixed(3)}g</td>
                              <td className="p-4 text-right text-[11px] font-bold text-slate-600">{(parseFloat(item.stoneWeight) || 0).toFixed(3)}g</td>
                              <td className="p-4 text-right text-[11px] font-bold text-slate-600">{(parseFloat(item.platinumWeight) || 0).toFixed(3)}g</td>
                              <td className="p-4 text-right text-[11px] font-bold text-slate-800 bg-slate-50/50">{(parseFloat(item.netWeight) || 0).toFixed(3)}g</td>
                              <td className="p-4 text-right text-[11px] font-bold text-slate-600">{(parseFloat(item.purity) || 0).toFixed(3)}%</td>
                              <td className="p-4 text-right text-[11px] font-bold text-slate-600">₹{metalValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                              <td className="p-4 text-right text-[11px] font-bold text-slate-600">₹{makingCharges.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                              <td className="p-4 text-right text-[11px] font-bold text-slate-600">₹{(parseFloat(item.stoneValue) || 0).toLocaleString()}</td>
                              <td className="p-4 text-right text-[11px] font-bold text-slate-400">₹{(parseFloat(item.otherCharges) || 0).toLocaleString()}</td>
                              <td className="p-4 text-right text-[11px] font-black text-slate-900 leading-none">₹{lineTaxable.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                              <td className="p-4 text-right text-[11px] font-black text-slate-500">₹{lineTax.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                              <td className="p-4 text-right pr-6 font-black text-[13px] text-primary">₹{lineTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                            </tr>
                            {item.stones?.length > 0 && isExpanded && (
                              <tr className="bg-white">
                                <td colSpan="11" className="p-0 border-b-2 border-primary/20">
                                  <div className="mx-8 my-4 p-4 bg-slate-50 rounded-xl border border-primary/10 shadow-inner">
                                    <div className="flex items-center gap-2 mb-4 pb-2 border-b border-primary/10">
                                      <div className="p-1.5 bg-primary rounded-lg text-white"><FiHexagon size={12} /></div>
                                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-[2px]">Detailed Stone Specification</span>
                                    </div>
                                    <div className="grid grid-cols-5 gap-4 mb-3 px-4">
                                      {['Stone Master Name', 'Piece Qty', `Weight (${item.stones[0]?.unit || 'ct'})`, 'Rate / Unit', 'Total Amount'].map((h, hi) => (
                                        <span key={hi} className={`text-[10px] font-black text-slate-400 uppercase tracking-widest ${hi > 0 && hi < 3 ? 'text-center' : hi >= 3 ? 'text-right' : 'text-left'}`}>{h}</span>
                                      ))}
                                    </div>
                                    <div className="space-y-1">
                                      {item.stones.map((st, idx) => (
                                        <div key={idx} className="grid grid-cols-5 gap-4 py-2.5 px-4 items-center bg-white rounded-lg border border-slate-100 hover:border-primary/30 hover:shadow-sm transition-all">
                                          <span className="text-[12px] font-black text-slate-800">{st.stone?.name || 'Unknown Stone'}</span>
                                          <span className="text-[12px] font-black text-slate-600 text-center">{st.pieces}</span>
                                          <span className="text-[12px] font-black text-slate-600 text-center">{st.weight}</span>
                                          <span className="text-[12px] font-bold text-slate-400 text-right">₹{(parseFloat(st.rate || 0).toLocaleString())}</span>
                                          <span className="text-[13px] font-black text-slate-900 text-right">₹{(parseFloat(st.amount || 0).toLocaleString())}</span>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                ) : (
                  <div className="p-6">
                    <div className="grid grid-cols-1 gap-4">
                      {selectedPurchase.barcodes?.filter(b => b.barcodeNo.includes(skuSearch)).map(barcode => {
                        const isBarcodeExpanded = expandedBarcodes.includes(barcode.id);
                        return (
                          <div key={barcode.id} className={`border rounded-2xl transition-all ${isBarcodeExpanded ? 'border-transparent shadow-xl translate-y-[-4px]' : 'border-slate-100'}`} style={{ boxShadow: isBarcodeExpanded ? `0 0 0 2px ${theme.primaryColor}` : 'none' }}>
                            <div
                              className={`p-4 flex items-center justify-between cursor-pointer rounded-t-2xl ${isBarcodeExpanded ? '' : 'bg-white hover:bg-slate-50'}`}
                              style={{ backgroundColor: isBarcodeExpanded ? `${theme.primaryColor}10` : 'transparent' }}
                               onClick={() => setExpandedBarcodes(prev => isBarcodeExpanded ? prev.filter(id => id !== barcode.id) : [...prev, barcode.id])}
                             >
                               <div className="flex items-center gap-6">
                                 <div className="flex items-center gap-4">
                                   <div 
                                      className="relative group cursor-crosshair"
                                      onMouseEnter={() => setZoom(barcode.id)}
                                      onMouseLeave={() => setZoom(null)}
                                      onMouseMove={handleZoomMouseMove}
                                   >
                                     <div className="w-16 h-16 rounded-xl bg-slate-50 border border-slate-100 overflow-hidden flex items-center justify-center text-slate-300 shadow-inner shrink-0">
                                       {(barcode.design?.imageUrl || barcode.product?.imageUrl) ? (
                                         <img
                                           ref={zoom === barcode.id ? zoomImgRef : null}
                                           src={`${getServerUrl()}${barcode.design?.imageUrl || barcode.product?.imageUrl}`}
                                           alt={barcode.barcodeNo}
                                           className="w-full h-full object-cover"
                                         />
                                       ) : (
                                         <div className="p-3 rounded-xl text-white w-full h-full flex items-center justify-center" style={{ backgroundColor: theme.primaryColor }}>
                                           <FiTag size={24} />
                                         </div>
                                       )}
                                     </div>

                                     {/* Lens Zoom Overlay */}
                                     {zoom === barcode.id && (barcode.design?.imageUrl || barcode.product?.imageUrl) && (
                                       <div
                                         className="absolute left-full ml-4 top-0 w-64 h-64 z-[10000] bg-white rounded-2xl border border-slate-200 shadow-[0_20px_50px_rgba(0,0,0,0.2)] overflow-hidden pointer-events-none"
                                         style={{
                                           backgroundImage: `url(${getServerUrl()}${barcode.design?.imageUrl || barcode.product?.imageUrl})`,
                                           backgroundPosition: `${lensPos.x}% ${lensPos.y}%`,
                                           backgroundSize: '400%',
                                           backgroundRepeat: 'no-repeat'
                                         }}
                                       >
                                         <div className="absolute inset-0 border-[6px] border-white/20 pointer-events-none rounded-2xl" />
                                       </div>
                                     )}
                                   </div>

                                   <div className="flex flex-col">
                                     <span className="text-[14px] font-black text-slate-900 tracking-tight">{barcode.barcodeNo}</span>
                                     <span className="text-[11px] font-black text-slate-400 uppercase tracking-widest">{barcode.product?.name || 'Unknown Product'}</span>
                                     {barcode.designCode && (
                                       <span className="text-[9px] font-bold text-primary bg-primary/10 px-1.5 py-0.5 mt-0.5 rounded w-fit tracking-wider">CODE: {barcode.designCode}</span>
                                     )}
                                   </div>
                                 </div>
                                <div className="h-8 w-px bg-slate-100 hidden lg:block"></div>
                                <div className="hidden lg:flex flex-col">
                                  <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Gross / Stone</span>
                                  <span className="text-[12px] font-bold text-slate-800 tracking-tight">
                                    {(parseFloat(barcode.grossWeight) || 0).toFixed(3)}g / {(parseFloat(barcode.stoneWeight) || 0).toFixed(3)}g
                                  </span>
                                </div>
                                <div className="h-8 w-px bg-slate-100 hidden md:block"></div>
                                <div className="hidden md:flex flex-col">
                                  <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Net / Pure</span>
                                  <span className="text-[13px] font-black text-slate-800 tracking-tight">
                                    {(parseFloat(barcode.netWeight) || 0).toFixed(3)}g / {((parseFloat(barcode.netWeight) || 0) * (parseFloat(barcode.touch) || 0) / 100).toFixed(3)}g
                                  </span>
                                </div>
                                <div className="h-8 w-px bg-slate-100 hidden 2xl:block"></div>
                                <div className="hidden 2xl:flex flex-col">
                                  <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1">
                                    <FiUser size={8} className="text-primary" /> User
                                  </span>
                                  <span className="text-[12px] font-black text-slate-800 tracking-tight">
                                    {barcode.createdBy?.userName || "System"}
                                  </span>
                                </div>
                                <div className="h-8 w-px bg-slate-100 hidden xl:block"></div>
                                <div className="hidden xl:flex flex-col">
                                  <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1">
                                    <FiClock size={8} className="text-primary" /> Created At
                                  </span>
                                  <span className="text-[12px] font-black text-slate-800 tracking-tight">
                                    {barcode.createdAt ? new Date(barcode.createdAt).toLocaleString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }) : "N/A"}
                                  </span>
                                </div>
                                <div className="h-8 w-px bg-slate-100 hidden xl:block"></div>
                                <div className="hidden xl:flex flex-col">
                                  <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Purchase Cost</span>
                                  <span className="text-[13px] font-black text-primary tracking-tight">₹{(parseFloat(barcode.purchaseCost) || 0).toLocaleString()}</span>
                                </div>
                              </div>

                              <div className="flex justify-between items-center gap-6">
                                <div className="flex flex-col text-right">
                                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Status</span>
                                  <span className="text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-widest shadow-sm" style={{ backgroundColor: `${theme.primaryColor}20`, color: theme.primaryColor }}>
                                    {barcode.status}
                                  </span>
                                </div>
                                <div className={`p-2 rounded-full transition-all ${isBarcodeExpanded ? 'text-white rotate-180' : 'bg-slate-100 text-slate-400'}`} style={{ backgroundColor: isBarcodeExpanded ? theme.primaryColor : '' }}>
                                  <FiChevronDown />
                                </div>
                              </div>
                            </div>

                            {isBarcodeExpanded && (
                              <div className="p-6 bg-white border-t rounded-b-2xl animate-in fade-in zoom-in-95 duration-200" style={{ borderTopColor: `${theme.primaryColor}30` }}>
                                <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                                  <div className="space-y-4">
                                    <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                                      <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-2">Technical Specs</span>
                                      <div className="space-y-2">
                                        <div className="flex justify-between text-[11px] font-bold"><span className="text-slate-500 uppercase">Gross Wt</span><span className="text-slate-900">{(parseFloat(barcode.grossWeight) || 0).toFixed(3)}g</span></div>
                                        <div className="flex justify-between text-[11px] font-bold"><span className="text-slate-500 uppercase">Stone Wt</span><span className="text-slate-900">{(parseFloat(barcode.stoneWeight) || 0).toFixed(3)}g</span></div>
                                        <div className="flex justify-between text-[11px] font-bold"><span className="text-slate-500 uppercase">Plt Wt</span><span className="text-slate-900">{(parseFloat(barcode.platinumWeight || 0) || 0).toFixed(3)}g</span></div>
                                        <div className="flex justify-between text-[11px] font-black border-t pt-2 mt-2"><span className="text-slate-500 uppercase">Net Wt</span><span className="font-black" style={{ color: theme.primaryColor }}>{(parseFloat(barcode.netWeight) || 0).toFixed(3)}g</span></div>
                                      </div>
                                    </div>
                                  </div>

                                   <div className="space-y-4">
                                     <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                                       <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-2">Cost Breakdown</span>
                                       <div className="space-y-1.5">
                                         {(() => {
                                           const item = selectedPurchase.items?.find(i => i.id === barcode.retailPurchaseItemId);
                                           const metalCost = parseFloat(barcode.metalCost) || (parseFloat(item?.unitCost || 0) * (parseFloat(barcode.netWeight) || 0));
                                           const makingCost = parseFloat(barcode.makingCost) || (parseFloat(barcode.purchaseCost || 0) - metalCost - (parseFloat(barcode.stoneCost) || 0) - (parseFloat(barcode.platinumCost) || 0) - (parseFloat(barcode.otherCost) || 0));
                                           
                                           return (
                                             <>
                                               <div className="flex justify-between text-[11px] font-bold"><span className="text-slate-400 uppercase">Metal</span><span className="text-slate-700">₹{metalCost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span></div>
                                               <div className="flex justify-between text-[11px] font-bold"><span className="text-slate-400 uppercase">Making</span><span className="text-slate-700">₹{makingCost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span></div>
                                             </>
                                           );
                                         })()}
                                         {parseFloat(barcode.stoneCost || 0) > 0 && <div className="flex justify-between text-[11px] font-bold"><span className="text-slate-400 uppercase">Stone</span><span className="text-slate-700">₹{(parseFloat(barcode.stoneCost || 0)).toLocaleString()}</span></div>}
                                         {parseFloat(barcode.platinumCost || 0) > 0 && <div className="flex justify-between text-[11px] font-bold"><span className="text-slate-400 uppercase">Platinum</span><span className="text-slate-700">₹{(parseFloat(barcode.platinumCost || 0)).toLocaleString()}</span></div>}
                                         {parseFloat(barcode.otherCost || 0) > 0 && <div className="flex justify-between text-[11px] font-bold"><span className="text-slate-400 uppercase">Other</span><span className="text-slate-700">₹{(parseFloat(barcode.otherCost || 0)).toLocaleString()}</span></div>}
                                         <div className="flex justify-between text-[11px] font-black border-t pt-2 mt-1"><span className="text-slate-500 uppercase">Total Purchase</span><span className="text-primary">₹{(parseFloat(barcode.purchaseCost) || 0).toLocaleString()}</span></div>
                                       </div>
                                     </div>
                                   </div>

                                  <div className="md:col-span-2 space-y-4">
                                    <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                                      <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-3 flex items-center gap-2">
                                        <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: theme.primaryColor }}></div> Associated Stones Breakdown
                                      </span>
                                      {barcode.stones?.length > 0 ? (
                                        <div className="space-y-2">
                                          <div className="grid grid-cols-4 text-[9px] font-black text-slate-400 uppercase px-2">
                                            <span>Stone</span><span className="text-center">Qty</span><span className="text-center">Weight</span><span className="text-right">Rate</span>
                                          </div>
                                          {barcode.stones.map((st, si) => (
                                            <div key={si} className="grid grid-cols-4 py-2 px-3 bg-white border border-slate-100 rounded-lg items-center shadow-sm">
                                              <span className="text-[11px] font-black text-slate-800">{st.stone?.name || 'Stone'}</span>
                                              <span className="text-[11px] font-bold text-slate-600 text-center">{st.pieces}</span>
                                              <span className="text-[11px] font-bold text-slate-600 text-center">{st.weight} {st.unit}</span>
                                              <span className="text-[11px] font-black text-slate-900 text-right">₹{(parseFloat(st.rate || 0).toLocaleString())}</span>
                                            </div>
                                          ))}

                                          <div className="flex justify-between items-center p-2 rounded-lg border-l-4 mt-2" style={{ backgroundColor: `${theme.primaryColor}05`, borderLeftColor: theme.primaryColor }}>
                                            <span className="text-[10px] font-black uppercase" style={{ color: theme.primaryColor }}>Calculated Stone Charge</span>
                                            <span className="text-[13px] font-black tracking-tight" style={{ color: theme.primaryColor }}>₹{(parseFloat(barcode.stoneCharge) || 0).toLocaleString()}</span>
                                          </div>
                                        </div>
                                      ) : (
                                        <div className="py-4 flex flex-col items-center justify-center bg-white rounded-lg border border-dashed border-slate-200">
                                          <FiHexagon size={24} className="text-slate-200 mb-2" />
                                          <span className="text-[10px] font-bold text-slate-400 uppercase">No stone details found</span>
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                      {selectedPurchase.barcodes?.filter(b => b.barcodeNo.includes(skuSearch)).length === 0 && (
                        <div className="py-20 flex flex-col items-center justify-center">
                          <div className="p-6 bg-slate-50 rounded-full text-slate-300 mb-4 ring-8 ring-slate-50/50">
                            <FiSearch size={48} />
                          </div>
                          <span className="text-[13px] font-black text-slate-400 uppercase tracking-[2px]">No matching barcodes identified</span>
                          <span className="text-xs text-slate-400 mt-1">Try adjusting your search criteria</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Bottom Transaction Summary (Unified Standard Layout) */}
              <div className="shrink-0 flex flex-col shadow-[0_-20px_50px_rgba(0,0,0,0.1)]">
                {/* Global Brand Bar Summary (Matches POS Style) */}
                <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between px-6 py-4 overflow-hidden" style={{ backgroundColor: theme.primaryColor, color: 'white' }}>
                  <div className="flex flex-wrap gap-2 items-center mb-3 lg:mb-0">
                    {/* Units */}
                    <div className="flex border border-white/20 rounded overflow-hidden h-9">
                      <div className="bg-white/10 px-3 flex items-center border-r border-white/10 text-[9px] font-bold text-white/80 uppercase tracking-widest">Qty</div>
                      <div className="bg-white/5 px-4 flex items-center text-[13px] font-black text-white font-mono">{selectedPurchase.items?.reduce((s, i) => s + i.quantity, 0)}</div>
                    </div>
                    
                    {/* Weights */}
                    <div className="flex border border-white/20 rounded overflow-hidden h-9">
                      <div className="bg-white/10 px-3 flex items-center border-r border-white/10 text-[9px] font-bold text-white/80 uppercase tracking-widest">Gross</div>
                      <div className="bg-white/5 px-4 flex items-center text-[13px] font-bold text-white font-mono">{(selectedPurchase.items?.reduce((s, i) => s + (parseFloat(i.grossWeight) || 0), 0) || 0).toFixed(3)}g</div>
                    </div>
                    
                    <div className="flex border border-white/20 rounded overflow-hidden h-9">
                      <div className="bg-white/10 px-3 flex items-center border-r border-white/10 text-[9px] font-bold text-white/80 uppercase tracking-widest">Stone</div>
                      <div className="bg-white/5 px-4 flex items-center text-[13px] font-bold text-white font-mono">{(selectedPurchase.items?.reduce((s, i) => s + (parseFloat(i.stoneWeight) || 0), 0) || 0).toFixed(3)}g</div>
                    </div>
                    
                    <div className="flex border border-white/40 rounded overflow-hidden h-9 shadow-lg ring-1 ring-white/20">
                      <div className="bg-white/20 px-3 flex items-center border-r border-white/20 text-[9px] font-black text-white uppercase tracking-widest">Net Payable Wt</div>
                      <div className="bg-white px-4 flex items-center text-[14px] font-black font-mono" style={{ color: theme.primaryColor }}>
                        {(selectedPurchase.items?.reduce((s, i) => s + (parseFloat(i.netWeight) || 0), 0) || 0).toFixed(3)}g
                      </div>
                    </div>

                   </div>

                   <div className="text-right flex flex-col items-end sm:items-center gap-6 border-t border-white/10 pt-4 lg:pt-0 lg:border-t-0 ml-auto lg:flex-row flex-wrap justify-end">
                     {/* Monetary Totals */}
                     <div className="flex border border-white/20 rounded overflow-hidden h-9">
                       <div className="bg-white/10 px-3 flex items-center border-r border-white/10 text-[9px] font-bold text-white/80 uppercase tracking-widest">Taxable</div>
                       <div className="bg-white/5 px-4 flex items-center text-[13px] font-bold text-white font-mono">₹{(selectedPurchase.items?.reduce((s, i) => s + (parseFloat(i.totalCost) || 0), 0) || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
                     </div>
                     
                     <div className="flex border border-white/20 rounded overflow-hidden h-9">
                       <div className="bg-white/10 px-3 flex items-center border-r border-white/10 text-[9px] font-bold text-white/80 uppercase tracking-widest">GST Total</div>
                       <div className="bg-white/5 px-4 flex items-center text-[13px] font-bold text-white font-mono">₹{(selectedPurchase.items?.reduce((s, i) => s + (parseFloat(i.taxAmount) || 0), 0) || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
                     </div>

                      {parseFloat(selectedPurchase.roundOffAmount) !== 0 && (
                        <div className="flex border border-white/20 rounded overflow-hidden h-9">
                          <div className="bg-white/10 px-3 flex items-center border-r border-white/10 text-[9px] font-bold text-white/80 uppercase tracking-widest">R-Off</div>
                          <div className="bg-white/5 px-4 flex items-center text-[13px] font-bold text-white font-mono">{parseFloat(selectedPurchase.roundOffAmount).toFixed(2)}</div>
                        </div>
                      )}


                     {activeDetailsTab === 'skus' && (
                       <>
                         <div className="flex border border-white/20 rounded overflow-hidden h-9">
                           <div className="bg-white/10 px-3 flex items-center border-r border-white/10 text-[9px] font-bold text-white/80 uppercase tracking-widest whitespace-nowrap">Taxable (SKU)</div>
                           <div className="bg-emerald-500/20 px-4 flex items-center text-[13px] font-black text-white font-mono">
                             ₹{(selectedPurchase.barcodes?.reduce((s, b) => s + (parseFloat(b.purchaseCost) || 0), 0) || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                           </div>
                         </div>

                         <div className="flex border border-white/20 rounded overflow-hidden h-9">
                           <div className="bg-white/10 px-3 flex items-center border-r border-white/10 text-[9px] font-bold text-white/80 uppercase tracking-widest">Difference</div>
                           <div className="bg-white/5 px-4 flex items-center text-[13px] font-black text-amber-300 font-mono">
                             ₹{(
                               (selectedPurchase.items?.reduce((s, i) => s + (parseFloat(i.totalCost) || 0), 0) || 0) - 
                               (selectedPurchase.barcodes?.reduce((s, b) => s + (parseFloat(b.purchaseCost) || 0), 0) || 0)
                             ).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                           </div>
                         </div>
                         
                         <div className="w-px h-6 bg-white/20 hidden lg:block"></div>
                       </>
                     )}
                    <div className="flex flex-col text-right">
                      <span className="text-[9px] text-white/50 font-black uppercase tracking-[3px] leading-none mb-1.5">Maturity Value [INR]</span>
                      <div className="text-xl font-black font-mono tracking-tighter text-white drop-shadow-md">
                        ₹ {parseFloat(selectedPurchase.totalAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </div>
                    </div>
                  </div>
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
        isPurchaseEntry={true}
        onSave={(updatedStones, totalWt, totalVal) => {
          if (editingRowIndex !== null) {
            handleEditEntryChange('stones', updatedStones);
            handleEditEntryChange('stoneWeight', totalWt);
            handleEditEntryChange('stoneValue', totalVal);
          } else {
            setEntry(prev => ({
              ...prev,
              stones: updatedStones,
              stoneWeight: totalWt,
              stoneValue: totalVal
            }));
          }
        }}
      />

      <PlatinumSplitupModal
        isOpen={showPlatinumModal}
        onClose={() => setShowPlatinumModal(false)}
        initialPlatinum={entry.platinum}
        onSave={(updatedPlatinum, totalWt, totalVal) => {
          if (editingRowIndex !== null) {
            handleEditEntryChange('platinum', updatedPlatinum);
            handleEditEntryChange('platinumWeight', totalWt);
            handleEditEntryChange('platinumAmount', totalVal);
          } else {
            setEntry(prev => ({
              ...prev,
              platinum: updatedPlatinum,
              platinumWeight: totalWt,
              platinumAmount: totalVal
            }));
          }
        }}
      />



      {showPrintInvoice && (
        invoiceSettings?.purchase ? (
          <div className="fixed inset-0 z-[9999] bg-black/60 flex flex-col">
            <div className="bg-white p-4 flex justify-between items-center shrink-0 border-b">
              <h3 className="font-bold">Purchase Invoice Preview</h3>
              <div className="flex gap-2">
                <button onClick={() => handlePrint()} className="px-4 py-2 bg-primary text-white rounded font-bold">Print Now</button>
                <button onClick={() => setShowPrintInvoice(false)} className="px-4 py-2 bg-slate-200 rounded font-bold">Close</button>
              </div>
            </div>
            <div className="flex-1 overflow-auto p-8 bg-slate-500 flex justify-center">
              <div className="bg-white shadow-2xl">
                <DynamicInvoice
                  ref={printRef}
                  printData={{ ...selectedPurchase, invoiceType: 'purchase' }}
                  companyProfile={companyProfile}
                  invoiceSettings={invoiceSettings}
                />
              </div>
            </div>
          </div>
        ) : (
          <RetailPurchaseInvoice
            purchase={selectedPurchase}
            onClose={() => setShowPrintInvoice(false)}
          />
        )
      )}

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
                  className="flex-1 py-2.5 rounded-xl bg-primary text-white font-bold text-[11px] uppercase tracking-widest hover:opacity-90 transition-all shadow-lg shadow-primary/10 disabled:opacity-50"
                >
                  {isSubmittingSupplier ? 'Saving...' : 'Save Supplier'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Audit Trail Modal */}
      {showAuditModal && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => setShowAuditModal(false)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
            <div className="p-5 border-b flex justify-between items-center bg-slate-50">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-primary rounded-lg text-white">
                  <FiActivity size={18} />
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight">Finance Audit Trail</h3>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">Voucher: {selectedVoucher?.voucherNumber || 'Loading...'}</p>
                </div>
              </div>
              <button onClick={() => setShowAuditModal(false)} className="text-slate-400 hover:text-slate-600 text-xl font-bold">✕</button>
            </div>

            <div className="flex-1 overflow-auto p-6">
              {auditLoading ? (
                <div className="flex flex-col items-center justify-center py-20 gap-4">
                  <div className="w-12 h-12 border-4 border-primary/20 border-t-primary rounded-full animate-spin"></div>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-[3px]">Retrieving Accounting Entries...</p>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Voucher Info Cards */}
                  <div className="grid grid-cols-3 gap-4">
                    <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                      <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Transaction Ref</span>
                      <span className="text-sm font-black text-slate-800">{selectedVoucher?.reference || '-'}</span>
                    </div>
                    <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                      <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Voucher Type</span>
                      <span className="text-sm font-black text-primary uppercase">{selectedVoucher?.voucherType || '-'}</span>
                    </div>
                    <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                      <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Posting Status</span>
                      <span className={`text-[10px] font-black px-2 py-0.5 rounded-full uppercase ${selectedVoucher?.status === 'CANCELLED' ? 'bg-red-100 text-red-600' : 'bg-green-100 text-green-600'}`}>
                        {selectedVoucher?.status || 'POSTED'}
                      </span>
                    </div>
                  </div>

                  {/* Entries Table */}
                  <div className="border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-primary text-white text-[10px] font-black uppercase tracking-widest">
                        <tr>
                          <th className="p-4">Ledger Account</th>
                          <th className="p-4 text-right">Debit (DR)</th>
                          <th className="p-4 text-right">Credit (CR)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {auditEntries.map((entry, idx) => {
                          const ledgerName = entry.debitLedger?.name || entry.creditLedger?.name || 'Unknown Ledger';
                          const side = entry.debitLedgerId ? 'DEBIT' : 'CREDIT';
                          return (
                            <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                              <td className="p-4">
                                <div className="flex flex-col">
                                  <span className="font-bold text-slate-800">{ledgerName}</span>
                                  <span className="text-[9px] text-slate-400 uppercase tracking-tighter">{entry.description}</span>
                                </div>
                              </td>
                              <td className="p-4 text-right font-black text-red-600">
                                {side === 'DEBIT' ? `₹ ${parseFloat(entry.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '-'}
                              </td>
                              <td className="p-4 text-right font-black text-green-600">
                                {side === 'CREDIT' ? `₹ ${parseFloat(entry.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '-'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot className="bg-slate-50 border-t border-slate-200 font-black">
                        <tr>
                          <td className="p-4 text-[10px] uppercase tracking-widest text-slate-500">Totals</td>
                          <td className="p-4 text-right text-slate-900">
                            ₹ {auditEntries.filter(e => e.side === 'DEBIT').reduce((s, e) => s + parseFloat(e.amount), 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </td>
                          <td className="p-4 text-right text-slate-900">
                            ₹ {auditEntries.filter(e => e.side === 'CREDIT').reduce((s, e) => s + parseFloat(e.amount), 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              )}
            </div>

            <div className="p-4 bg-slate-50 border-t flex justify-end">
              <button
                onClick={() => setShowAuditModal(false)}
                className="px-6 py-2 bg-primary text-white rounded-xl font-bold text-[11px] uppercase tracking-widest hover:opacity-90 transition-all shadow-md active:scale-95"
              >
                Close Audit Trail
              </button>
            </div>
          </div>
        </div>
      )}
      {showOtherChargesModal && (
        <OtherChargesModal
          isOpen={showOtherChargesModal}
          onClose={() => setShowOtherChargesModal(false)}
          onSave={(charges) => {
            const chargeRows = charges.map(c => ({
              id: Date.now() + Math.random(),
              isCharge: true,
              chargeId: c.chargeId,
              productName: c.name,
              quantity: c.quantity,
              metalRate: c.rate, // charge rate
              metalValue: c.amount,
              taxableAmount: c.amount,
              taxPercent: c.gstPercent,
              taxAmount: c.gstAmount,
              totalAmount: c.total,
              ledgerId: c.ledgerId,
              hsn: c.hsn
            }));
            setRows([...rows, ...chargeRows]);
            setShowOtherChargesModal(false);
          }}
          initialCharges={otherCharges}
        />
      )}

      <ExcelImportModal
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        module="retailPurchase"
        onSuccess={() => {
          fetchHistory();
          setActiveTab('history');
        }}
      />
    </div>
  );
}


