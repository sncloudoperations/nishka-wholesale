import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { toast } from 'react-toastify';
import api, { getServerUrl } from '../lib/api';
import SearchableSelect from '@/components/SearchableSelect';
import TableSearchableSelect from '@/components/TableSearchableSelect';
import CustomerModal from '@/components/CustomerModal';
import InvoiceItemsModal from '@/components/pos/InvoiceItemsModal';
import { calculateLineItem, calculateLineItemWithFormulas } from '../utils/posCalculator';
import { useTheme } from '@/context/ThemeContext'; // Import Theme Hook
import useFullScreen from '@/hooks/useFullScreen';
import { useReactToPrint } from 'react-to-print';
import EstimatePrint from '@/components/EstimatePrint';
import ConfirmationModal from '@/components/ConfirmationModal';
import OtherChargesModal from '@/components/OtherChargesModal';
import OldGoldModal from '@/components/pos/OldGoldModal';
import BulkItemModal from '@/components/pos/BulkItemModal';
import { FiMaximize, FiMinimize } from 'react-icons/fi';
import {
    FaSave, FaEdit, FaTrash, FaBarcode, FaCalendarAlt, FaSync, FaTimes,
    FaPlus, FaPrint, FaCalculator, FaCog, FaLayerGroup, FaSearch,
    FaChevronDown, FaChevronUp, FaMapMarkerAlt, FaChartLine, FaUserTie,
    FaUserCircle, FaWallet, FaPhone, FaUser, FaTag, FaEye, FaSearchPlus, FaCheckCircle, FaUndo, FaExclamationTriangle,
    FaGem, FaExpand, FaCompress
} from 'react-icons/fa';

export default function NewPOS() {
    const parseSafe = (val) => {
        if (!val) return 0;
        if (typeof val === 'number') return val;
        // Strip commas and non-numeric except decimal
        const sanitized = val.toString().replace(/,/g, '');
        return parseFloat(sanitized) || 0;
    };

    const router = useRouter();
    const { theme } = useTheme(); // Get Theme

    // --- State ---
    const [user, setUser] = useState(null);
    const [currentTime, setCurrentTime] = useState('');
    const [isRestored, setIsRestored] = useState(false);

    const [viewingImage, setViewingImage] = useState(null);
    const [zoomPos, setZoomPos] = useState({ x: 0, y: 0 });
    const [showLens, setShowLens] = useState(false);

    // Master Data
    const [customers, setCustomers] = useState([]);
    const [salesmen, setSalesmen] = useState([]);
    const [branches, setBranches] = useState([]);
    const [transactionTypes, setTransactionTypes] = useState([]);
    const [products, setProducts] = useState([]);
    const [headerCollapsed, setHeaderCollapsed] = useState(false);

    // Bill Header Data
    const [headerData, setHeaderData] = useState({
        customerId: '',
        customerName: '', // For display/search
        contactNumber: '',
        salesmanId: '',
        branchId: '',
        transactionTypeId: '',
        billDate: new Date().toISOString().split('T')[0],
        billSeries: 'MAIN', // Placeholder
        isEstimate: false,
        gstLocked: false,
        globalGstRate: 3.00,
        boardRate: '', // 99.5 Rate
        conv: 99.5, // Default Conversion
    });

    // Current Entry Row (The "Active" Item)
    const [currentItem, setCurrentItem] = useState({
        productId: '',
        productName: '',
        quantity: 1,
        grossWeight: '',
        stoneWeight: '',
        netWeight: '',
        productTouch: '',
        salesTouch: '',
        makingCharge: '',
        stoneCharge: '',
        gstRate: '', // From Product
        metalRate: '', // Calculated/Fetched
        barcodeNo: '', // Added for non-barcode stock tracking

        // Advanced Pricing (Snapshots)
        makingChargePercent: '',
        makingChargePerGram: '',
        makingChargeFixed: '',
        mrpRate: '',
        isMrpTaxInclusive: true,
        useTouchCalculation: true,
        modelMakingSpec: '',
    });

    // Grid Items
    const [items, setItems] = useState([]);

    // Row Expansion State
    const [expandedRows, setExpandedRows] = useState(new Set());

    // Modal & Other States
    const [showBulkItemModal, setShowBulkItemModal] = useState(false);
    const [oldGoldItems, setOldGoldItems] = useState([]);
    const [oldGoldMode, setOldGoldMode] = useState('EXCHANGE'); // 'EXCHANGE' | 'CASH'
    const [showOldGoldModal, setShowOldGoldModal] = useState(false);
    const [isOldGoldSubmitting, setIsOldGoldSubmitting] = useState(false);

    const toggleRow = (index) => {
        const newSet = new Set(expandedRows);
        if (newSet.has(index)) newSet.delete(index);
        else newSet.add(index);
        setExpandedRows(newSet);
    };

    // Totals
    const [totals, setTotals] = useState({
        qty: 0,
        grossWeight: 0, netWeight: 0, pureWeight: 0, stoneWeight: 0,
        salesTaxable: 0, returnTaxable: 0,
        salesTax: 0, returnTax: 0,
        totalAmount: 0, totalTax: 0, grandTotal: 0,
        totalCgst: 0, totalSgst: 0, totalIgst: 0,
        totalMetalValue: 0, totalMakingCharge: 0, totalStoneCharge: 0
    });

    const { isFullscreen, toggleFullScreen } = useFullScreen();
    const barcodeInputRef = useRef(null);
    const moduleRef = useRef(null);
    const isModuleFullscreen = isFullscreen && typeof document !== 'undefined' && document.fullscreenElement === moduleRef.current;


    // Customer Modal State
    const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);

    // Edit Request ID (for approved edits)
    const [activeRequestId, setActiveRequestId] = useState(null);
    const lastLoadedId = useRef(null);

    const [otherCharges, setOtherCharges] = useState([]);
    const [showOtherChargesModal, setShowOtherChargesModal] = useState(false);

    const [company, setCompany] = useState(null);
    const [printData, setPrintData] = useState(null);
    const printRef = useRef();
    const handlePrint = useReactToPrint({
        contentRef: printRef,
        onAfterPrint: () => setPrintData(null)
    });

    const [isReturnMode, setIsReturnMode] = useState(false);
    const [returnModalOpen, setReturnModalOpen] = useState(false);
    const [fetchedReturnInvoice, setFetchedReturnInvoice] = useState(null);

    // Confirmation Modal State
    const [confirmModal, setConfirmModal] = useState({
        isOpen: false,
        title: '',
        message: '',
        onConfirm: () => { },
        variant: 'danger',
        confirmLabel: 'Confirm'
    });

    const handleCustomerAdded = (newCustomer) => {
        setCustomers(prev => [...prev, newCustomer]);
        setHeaderData(prev => ({
            ...prev,
            customerId: newCustomer.id,
            customerName: newCustomer.name
        }));
        setIsCustomerModalOpen(false);
    };


    // --- Effects ---

    // --- Effects ---

    // Load Draft from LocalStorage & Fetch Masters
    // Load Estimate by ID if present in URL
    useEffect(() => {
        if (!router.isReady || !router.query.edit) return;

        const loadEstimate = async () => {
            const editId = router.query.edit;
            if (lastLoadedId.current === editId) return;
            lastLoadedId.current = editId;

            try {
                const res = await api.get(`/new-pos/sales/${editId}`);
                const est = res.data;

                // Sync Header
                setHeaderData({
                    customerId: est.customerId,
                    customerName: est.customer?.name || '',
                    contactNumber: est.customer?.phone || '',
                    salesmanId: est.salesmanId,
                    branchId: est.branchId,
                    transactionTypeId: est.transactionTypeId,
                    billDate: est.saleDate?.split('T')[0] || new Date().toISOString().split('T')[0],
                    globalGstRate: parseFloat(est.globalGstRate) || 3.00,
                    boardRate: est.boardRate || est.items?.[0]?.boardRate || company?.dailyRate || '',
                    id: est.id,
                    isEstimate: est.status === 'ESTIMATE'
                });

                // Sync Items
                setItems(est.items.map(item => ({
                    ...item,
                    productName: item.product?.name || 'Unknown',
                    categoryName: item.product?.category?.name || item.product?.categoryName,
                    modelName: item.product?.productModels?.[0]?.name,
                    barcode: item.barcodeNo || 'SKU',
                    grandTotal: parseFloat(item.total) + parseFloat(item.taxAmount),
                    finalAmount: parseFloat(item.total),
                    gstAmount: parseFloat(item.taxAmount),
                    gstRate: parseFloat(item.taxRate)
                })));

                if (router.query.requestId) {
                    setActiveRequestId(router.query.requestId);
                }

                toast.info(`Editing ${est.status === 'ESTIMATE' ? 'Estimate' : 'Invoice'}: ${est.invoiceNumber}`);

                // Clean URL
                router.replace('/pos', undefined, { shallow: true });
            } catch (err) {
                console.error("Load Sale Error:", err);
                toast.error("Failed to load sale details");
            }
        };

        loadEstimate();
    }, [router.isReady, router.query.edit, router.query.requestId, company]);

    useEffect(() => {
        const timer = setInterval(() => {
            setCurrentTime(new Date().toLocaleString());
        }, 1000);

        const fetchMastersAndRestore = async () => {
            try {
                const token = localStorage.getItem('token');
                if (!token || token === 'null' || token === 'undefined') {
                    console.warn("POS: No authentication token found. Redirecting to login...");
                    return; // Let _app.js or api.js interceptor handle the actual redirect
                }

                const storedUser = JSON.parse(localStorage.getItem('user'));
                setUser(storedUser);

                const isGlobal = storedUser?.role === 'admin' && (!storedUser?.branchId || storedUser?.branchType === 'HEAD_OFFICE');

                // Initialize header with branch or load draft
                let initialHeader = { ...headerData, branchId: storedUser?.branchId || '' };

                // Restore Draft if exists
                const savedHeader = localStorage.getItem('pos_header_draft');
                const savedItems = localStorage.getItem('pos_items_draft');
                const savedOtherCharges = localStorage.getItem('pos_other_charges_draft');

                if (savedHeader) {
                    const parsedHeader = JSON.parse(savedHeader);
                    // Ensure date is current if needed, or keep draft date. 
                    // Let's keep draft date but maybe warn? For now, just restore.
                    initialHeader = { ...parsedHeader };
                    // FORCE correct branch for non-global users to prevent sticky branch from drafts
                    if (!isGlobal && storedUser?.branchId) {
                        initialHeader.branchId = storedUser.branchId.toString();
                    }
                }

                setHeaderData(initialHeader);

                if (savedItems) {
                    setItems(JSON.parse(savedItems));
                }

                if (savedOtherCharges) {
                    setOtherCharges(JSON.parse(savedOtherCharges));
                }

                const savedCollapsed = localStorage.getItem('pos_header_collapsed');
                if (savedCollapsed) {
                    setHeaderCollapsed(JSON.parse(savedCollapsed));
                }

                console.log("POS: Starting to fetch master data...");
                console.log("POS: API Base URL:", api.defaults.baseURL);

                const [custRes, userRes, branchRes, typeRes, prodRes, companyRes] = await Promise.all([
                    api.get('/customers?global=true').then(r => { console.log("POS: Customers loaded globally"); return r; }),
                    api.get('/users?role=salesman').then(r => { console.log("POS: Salesmen loaded"); return r; }),
                    api.get('/branches').then(r => { console.log("POS: Branches loaded"); return r; }),
                    api.get('/new-pos/transaction-types').then(r => { console.log("POS: Transaction Types loaded"); return r; }),
                    api.get('/products').then(r => { console.log("POS: Products loaded"); return r; }),
                    api.get('/company').then(r => { console.log("POS: Company loaded"); return r; })
                ]);
                console.log("POS: All master data loaded successfully");

                setCustomers(custRes.data);
                setSalesmen(userRes.data);
                setBranches(branchRes.data);
                const filteredTypes = typeRes.data.filter(t => !/pur|chase/i.test(t.name));
                setTransactionTypes(filteredTypes);
                setProducts(prodRes.data);
                const companyData = companyRes.data;
                setCompany(companyData);

                // Pre-fill boardRate and conv from company settings if empty
                setHeaderData(prev => ({
                    ...prev,
                    boardRate: prev.boardRate || companyData?.dailyRate || '',
                    conv: prev.conv || parseFloat(companyData?.defaultConv) || 99.5
                }));

                // Ensure Branch and Transaction Type are set if not restored from draft
                if (!savedHeader) {
                    const defaultBranchId = storedUser?.branchId || branchRes.data[0]?.id || '';
                    const defaultTypeId = filteredTypes[0]?.id || '';
                    const defaultBranch = branchRes.data.find(b => b.id.toString() === defaultBranchId.toString());

                    setHeaderData(prev => ({
                        ...prev,
                        branchId: defaultBranchId,
                        transactionTypeId: defaultTypeId,
                        conv: parseFloat(companyData?.defaultConv) || 99.5,
                        billDate: defaultBranch?.billDate ? new Date(defaultBranch.billDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]
                    }));
                } else {
                    // Even if restored, if branchId is missing or incorrect for non-global users, fix it
                    if (!initialHeader.branchId || (!isGlobal && initialHeader.branchId !== storedUser?.branchId?.toString())) {
                        setHeaderData(prev => ({
                            ...prev,
                            branchId: storedUser?.branchId?.toString() || branchRes.data[0]?.id?.toString() || ''
                        }));
                    }
                }

                // Fetch non-barcode stock lots
                fetchNonBarcodeStock(storedUser?.branchId || branchRes.data[0]?.id);

                setIsRestored(true);
            } catch (error) {
                console.error("POS: Error loading masters", error);
                if (error.response) {
                    console.error("POS: Error response data:", error.response.data);
                    console.error("POS: Error response status:", error.response.status);
                } else if (error.request) {
                    console.error("POS: No response received from request:", error.request);
                } else {
                    console.error("POS: Error setting up request:", error.message);
                }
                toast.error("Failed to load master data");
                setIsRestored(true); // Allow saving even if masters fail, so user doesn't lose new work
            }
        };
        fetchMastersAndRestore();

        return () => clearInterval(timer);
    }, []);

    // Trigger print when data is ready
    useEffect(() => {
        if (printData && company) {
            handlePrint();
        }
    }, [printData, company]);


    // Re-fetch stock when branch changes
    useEffect(() => {
        if (headerData.branchId) {
            fetchNonBarcodeStock(headerData.branchId);
        }
    }, [headerData.branchId]);

    useEffect(() => {
        if (!isRestored) return;
        localStorage.setItem('pos_header_draft', JSON.stringify(headerData));

        // Detect Return Mode & Update Estimate Status
        const selectedType = transactionTypes.find(t => t.id === headerData.transactionTypeId);
        setIsReturnMode(selectedType?.name?.trim().toLowerCase() === 'sales return');

        // Sync isEstimate if it doesn't match the transaction type
        const isActuallyEstimate = selectedType?.name?.toLowerCase().includes('estimate');
        if (headerData.isEstimate !== isActuallyEstimate) {
            setHeaderData(prev => ({ ...prev, isEstimate: isActuallyEstimate }));
        }
    }, [headerData.transactionTypeId, isRestored, transactionTypes, headerData.isEstimate]);

    useEffect(() => {
        if (!isRestored) return;
        localStorage.setItem('pos_items_draft', JSON.stringify(items));
    }, [items, isRestored]);

    useEffect(() => {
        if (!isRestored) return;
        localStorage.setItem('pos_other_charges_draft', JSON.stringify(otherCharges));
    }, [otherCharges, isRestored]);

    // Handle session abandonment (unloading tab)
    useEffect(() => {
        const handleUnload = () => {
            // Use browser-level synchronous-ish cleanup for locks
            // navigator.sendBeacon is the best way for this
            if (items.length > 0) {
                const barcodes = items.filter(i => i.barcode).map(i => i.barcode);
                if (barcodes.length > 0) {
                    const token = localStorage.getItem('token');
                    const url = `${getServerUrl()}/api/barcodes/unlock-batch`; // We'll create a batch unlock endpoint
                    const data = JSON.stringify({ barcodes });

                    // sendBeacon doesn't support headers easily, so we might need a workaround or just rely on session cookie if applicable
                    // But since we use Bearer token, we might need a specific endpoint or just ignore it for now as a "best effort"
                    // Alternatively, rely on the 20-min timeout in the backend.

                    // For now, let's try a standard fetch with 'keepalive' which is supported in modern browsers for this purpose
                    fetch(url, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'Authorization': `Bearer ${token}`
                        },
                        body: data,
                        keepalive: true
                    }).catch(() => { });
                }
            }
        };

        window.addEventListener('beforeunload', handleUnload);
        return () => {
            window.removeEventListener('beforeunload', handleUnload);
            // Also cleanup on component unmount
            handleUnload();
        };
    }, [items]);

    // --- Calculations ---

    // Calculate the "Current Entry" fields live
    const calculatedCurrentItem = useCallback(() => {
        // Basic calculations that don't depend on rates
        const grossWeight = parseFloat(currentItem.grossWeight) || 0;
        const stoneWeight = parseFloat(currentItem.stoneWeight) || 0;
        const netWeightVal = grossWeight - stoneWeight;

        if (!headerData.boardRate) {
            return {
                ...currentItem,
                netWeight: netWeightVal > 0 ? netWeightVal.toFixed(3) : 0
            };
        }

        // Sanitize board rate (remove commas if any)
        const sanitizedBoardRate = headerData.boardRate.toString().replace(/,/g, '');

        // Determine Tax Type (Inter/Intra)
        const branchState = branches.find(b => b.id === parseInt(headerData.branchId))?.state;
        const customerState = customers.find(c => c.id === parseInt(headerData.customerId))?.state;

        // Default to Intra (State Match) if states not found (Assume Local) or if they match.
        // Inter State (IGST) if states exist and are different.
        const isInterState = (branchState && customerState && branchState.trim().toLowerCase() !== customerState.trim().toLowerCase());

        // Use the existing calculator utility
        const calc = calculateLineItem({
            ...currentItem,
            boardRate: sanitizedBoardRate,
            useTouchCalculation: currentItem.useTouchCalculation
        }, headerData.globalGstRate, isInterState, headerData.conv);

        return {
            ...currentItem,
            netWeight: calc.netWeight,
            pureWeight: calc.pureWeight,
            metalRate: calc.metalRate,
            finalAmount: calc.finalAmount, // Tax Excl
            gstAmount: calc.gstAmount,
            grandTotal: calc.grandTotal,
            mcPerGramValue: calc.mcPerGramValue,

            // Tax Breakdown
            isInterState: calc.isInterState,
            cgstAmount: calc.cgstAmount,
            sgstAmount: calc.sgstAmount,
            igstAmount: calc.igstAmount,
            gstRate: currentItem.gstRate, // Ensure this flows through

            // New Detail Fields
            gstLs: calc.gstLs,
            rate995: calc.rate995,
            metalValue: calc.metalValue,
            mcPr: calc.mcPr,
            mcPure: calc.mcPure,
            conv: headerData.conv,
            stoneCharge: calc.stoneCharge
        };
    }, [currentItem, headerData.boardRate, headerData.globalGstRate, headerData.conv, branches, customers, headerData.branchId, headerData.customerId]);

    const liveItem = calculatedCurrentItem();

    // Recalculate Items when Context Changes (Customer/Branch -> Tax State)
    useEffect(() => {
        if (!items.length) return;

        const branchState = branches.find(b => b.id === parseInt(headerData.branchId))?.state;
        const customerState = customers.find(c => c.id === parseInt(headerData.customerId))?.state;

        // Check if Recalc is needed (Deep check ideally, but for now just recalc)
        // Check if Recalc is needed
        const isInterState = (branchState && customerState && branchState.trim().toLowerCase() !== customerState.trim().toLowerCase());
        const branch = branches.find(b => b.id === parseInt(headerData.branchId));
        const moduleFormulas = branch?.calculationProfile?.formulas?.find(f => f.moduleName === 'WHOLESALE')?.formulas || null;

        setItems(prevItems => prevItems.map(item => {
            if (item.isReturn) return item; // Skip recalculation for returns

            const sanitizedBoardRate = (headerData.boardRate || "0").toString().replace(/,/g, '');

            const calc = calculateLineItemWithFormulas({
                ...item,
                productTouch: item.productTouch,
                boardRate: sanitizedBoardRate,
                useTouchCalculation: item.useTouchCalculation
            }, headerData.globalGstRate, isInterState, headerData.conv, moduleFormulas);

            return {
                ...item,
                netWeight: calc.netWeight,
                pureWeight: calc.pureWeight,
                metalRate: calc.metalRate,
                finalAmount: calc.finalAmount,
                gstAmount: calc.gstAmount,
                grandTotal: calc.grandTotal,
                mcPerGramValue: calc.mcPerGramValue,

                // Tax Breakdown
                isInterState: calc.isInterState,
                cgstAmount: calc.cgstAmount,
                sgstAmount: calc.sgstAmount,
                igstAmount: calc.igstAmount,
                gstRate: item.gstRate, // Keep original item rate

                // New Detail Fields
                gstLs: calc.gstLs,
                rate995: calc.rate995,
                metalValue: calc.metalValue,
                mcPr: calc.mcPr,
                mcPure: calc.mcPure,
                conv: headerData.conv,
                stoneCharge: calc.stoneCharge
            };
        }));
    }, [headerData.customerId, headerData.branchId, headerData.boardRate, headerData.conv, headerData.globalGstRate, branches, customers]); // Recalc on these changes

    // Recalculate Grid Totals
    useEffect(() => {
        const otherTotals = otherCharges.reduce((acc, c) => ({
            base: acc.base + parseSafe(c.amount),
            tax: acc.tax + parseSafe(c.gstAmount || c.gst),
            total: acc.total + parseSafe(c.total)
        }), { base: 0, tax: 0, total: 0 });

        const newTotals = items.reduce((acc, item) => {
            const isRet = !!item.isReturn;
            const itemTaxable = parseSafe(item.finalAmount);
            const itemTax = parseSafe(item.gstAmount);

            // Fallback to sum of components if grandTotal is missing or zero
            let itemTotal = parseSafe(item.grandTotal);
            if (itemTotal === 0 && (itemTaxable !== 0 || itemTax !== 0)) {
                itemTotal = itemTaxable + itemTax;
            }

            return {
                qty: acc.qty + parseSafe(item.quantity),
                grossWeight: acc.grossWeight + parseSafe(item.grossWeight),
                netWeight: acc.netWeight + parseSafe(item.netWeight),
                pureWeight: acc.pureWeight + parseSafe(item.pureWeight),
                stoneWeight: acc.stoneWeight + parseSafe(item.stoneWeight),

                salesTaxable: acc.salesTaxable + (!isRet ? itemTaxable : 0),
                returnTaxable: acc.returnTaxable + (isRet ? Math.abs(itemTaxable) : 0),

                salesTax: acc.salesTax + (!isRet ? itemTax : 0),
                returnTax: acc.returnTax + (isRet ? Math.abs(itemTax) : 0),

                totalTax: acc.totalTax + itemTax,
                totalCgst: acc.totalCgst + parseSafe(item.cgstAmount),
                totalSgst: acc.totalSgst + parseSafe(item.sgstAmount),
                totalIgst: acc.totalIgst + parseSafe(item.igstAmount),

                salesTotal: acc.salesTotal + (!isRet ? itemTotal : 0),
                returnTotal: acc.returnTotal + (isRet ? Math.abs(itemTotal) : 0),

                totalAmount: acc.totalAmount + itemTaxable,
                grandTotal: acc.grandTotal + itemTotal,
                totalMetalValue: acc.totalMetalValue + parseSafe(item.metalValue),
                totalMakingCharge: acc.totalMakingCharge + (parseSafe(item.mcPerGramValue) * parseSafe(item.netWeight)),
                totalStoneCharge: acc.totalStoneCharge + parseSafe(item.stoneCharge),
                isInterState: item.isInterState // Capture state for footer display logic
            };
        }, {
            qty: 0, grossWeight: 0, netWeight: 0, pureWeight: 0, stoneWeight: 0,
            salesTaxable: 0, returnTaxable: 0,
            salesTax: 0, returnTax: 0,
            salesTotal: 0, returnTotal: 0, totalAmount: 0, totalTax: 0, grandTotal: 0,
            totalCgst: 0, totalSgst: 0, totalIgst: 0,
            totalMetalValue: 0, totalMakingCharge: 0, totalStoneCharge: 0
        });

        // Add other charges into grand totals
        newTotals.salesTaxable += otherTotals.base;
        newTotals.totalAmount += otherTotals.base;
        newTotals.salesTax += otherTotals.tax;
        newTotals.totalTax += otherTotals.tax;
        newTotals.grandTotal += otherTotals.total;

        // Old Gold deduction
        const oldGoldTotal = (oldGoldItems || []).reduce((sum, item) => sum + parseSafe(item.calculatedAmount), 0);
        newTotals.oldGoldAmount = oldGoldTotal;
        newTotals.netBalance = newTotals.grandTotal - oldGoldTotal;

        setTotals(newTotals);
    }, [items, otherCharges, oldGoldItems]);


    // --- Handlers ---

    // Save Collapsed State
    useEffect(() => {
        if (isRestored) {
            localStorage.setItem('pos_header_collapsed', JSON.stringify(headerCollapsed));
        }
    }, [headerCollapsed, isRestored]);

    const handleHeaderChange = (e) => {
        const { name, value, type, checked } = e.target;
        setHeaderData(prev => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : value
        }));

        // Auto-fill customer details
        if (name === 'customerId') {
            const cust = customers.find(c => c.id === parseInt(value));
            if (cust) {
                setHeaderData(prev => ({
                    ...prev,
                    customerId: value,
                    customerName: cust.name,
                    contactNumber: cust.phone,
                    customerAddress: cust.address,
                    customerCity: cust.city,
                    customerGstin: cust.gstin
                }));
            }
        }
    };

    const handleCurrentItemChange = (e) => {
        const { name, value } = e.target;
        setCurrentItem(prev => ({ ...prev, [name]: value }));
    };

    const [nonBarcodeStock, setNonBarcodeStock] = useState([]);

    const fetchNonBarcodeStock = async (branchId) => {
        if (!branchId || branchId === 'undefined' || branchId === 'null') return;
        try {
            const res = await api.get(`/new-pos/non-barcode-stock?branchId=${branchId}`);
            setNonBarcodeStock(res.data);
        } catch (error) {
            console.error("Failed to fetch non-barcode stock:", error);
        }
    };

    const aggregatedStock = useMemo(() => {
        const groups = {};
        // 1. Group base stock from server (now includes all Approved items)
        nonBarcodeStock.forEach(s => {
            const key = s.productName;
            if (!groups[key]) {
                groups[key] = {
                    ...s,
                    quantity: 0,
                    grossWeight: 0,
                    stoneWeight: 0,
                    netWeight: 0,
                    lotDetails: []
                };
            }
            groups[key].quantity += (s.quantity || 1);
            groups[key].grossWeight += (s.grossWeight || 0);
            groups[key].stoneWeight += (s.stoneWeight || 0);
            groups[key].netWeight += (s.netWeight || 0);
            groups[key].lotDetails.push(s);
        });

        // 2. Subtract items currently in the POS grid (draft/restored)
        items.forEach(item => {
            const key = item.productName;
            if (groups[key]) {
                const group = groups[key];
                group.quantity -= parseSafe(item.quantity);
                group.grossWeight -= parseSafe(item.grossWeight);
                group.stoneWeight -= parseSafe(item.stoneWeight);
                group.netWeight -= parseSafe(item.netWeight);
            }
        });

        return Object.values(groups).filter(g => g.quantity > 0 || g.grossWeight > 0.001);
    }, [nonBarcodeStock, items]);

    const stockShortage = useMemo(() => {
        if (!liveItem.productName) return null;
        const stockEntry = aggregatedStock.find(s => s.productName === liveItem.productName);

        const requestedQty = parseSafe(liveItem.quantity);
        const requestedWt = parseSafe(liveItem.grossWeight);

        // Case: No stock at all for this product
        if (!stockEntry) {
            if (requestedWt > 0) return { type: 'WT', available: 0, unit: 'g' };
            if (requestedQty > 0) return { type: 'QTY', available: 0, unit: 'Pcs' };
            return null;
        }

        if (requestedQty > stockEntry.quantity) {
            return { type: 'QTY', available: stockEntry.quantity, unit: 'Pcs' };
        }
        if (requestedWt > stockEntry.grossWeight + 0.001) { // Small buffer for floats
            return { type: 'WT', available: stockEntry.grossWeight, unit: 'g' };
        }
        return null;
    }, [liveItem, aggregatedStock]);

    const productOptions = useMemo(() => {
        const seenNames = new Set();
        const opts = [];

        // 1. Add items from Stock
        aggregatedStock.forEach(s => {
            if (!s.hasBarcode && !seenNames.has(s.productName)) {
                opts.push({
                    value: s.productName,
                    productName: s.productName,
                    label: `${s.productName} | Bal: ${s.quantity} ${s.quantity > 1 ? 'Pcs' : 'Pc'} | ${s.grossWeight.toFixed(3)}g`,
                    category: s.categoryName || 'N/A',
                    model: s.modelName || 'N/A',
                    stock: `${s.quantity} Pcs | ${s.grossWeight.toFixed(3)}g`,
                    type: 'stock',
                    data: s
                });
                seenNames.add(s.productName);
            }
        });

        // 2. Add remaining items from Products
        products.forEach(p => {
            if (!p.hasBarcode && !seenNames.has(p.name)) {
                opts.push({
                    value: p.name,
                    productName: p.name,
                    label: `${p.name} (No Stock)`,
                    category: p.category?.name || p.categoryName || 'N/A',
                    model: p.productModels?.[0]?.name || 'N/A',
                    stock: 'No Stock',
                    type: 'product',
                    data: p
                });
                seenNames.add(p.name);
            }
        });

        return opts;
    }, [aggregatedStock, products]);

    const handleAddItem = () => {
        // Validation
        if (!liveItem.productName) return toast.warning("Select Product");

        // Stock Validation
        const stockEntry = aggregatedStock.find(s => s.productName === liveItem.productName);
        const requestedWt = parseSafe(liveItem.grossWeight);
        const availableWt = stockEntry ? stockEntry.grossWeight : 0;

        if (requestedWt > availableWt + 0.001) {
            return toast.error(`Weight exceeds available stock! Max available: ${availableWt.toFixed(3)}g`);
        }

        if (!liveItem.grossWeight) return toast.warning("Enter Weight");
        if (!headerData.boardRate) return toast.warning("Enter Board Rate");

        // Add calculated item to grid
        setItems(prev => [...prev, {
            ...liveItem,
            product: products.find(p => p.id === liveItem.productId)
        }]);

        // Reset Entry Row (keep some fields like touch?)
        setCurrentItem({
            productId: '',
            productName: '',
            quantity: 1,
            grossWeight: '',
            stoneWeight: '',
            netWeight: '',
            productTouch: liveItem.productTouch, // Keep last touch
            salesTouch: liveItem.salesTouch,     // Keep last touch
            makingCharge: '',
            stoneCharge: '',
            metalRate: '',
            barcodeNo: '',
            modelMakingSpec: '',
        });

        // Focus back to start
        if (barcodeInputRef.current) barcodeInputRef.current.focus();
    };

    const handleGridItemChange = (index, e) => {
        const { name, value, type, checked } = e.target;
        const val = type === 'checkbox' ? checked : value;

        setItems(prevItems => {
            const newItems = [...prevItems];
            const updatedItem = { ...newItems[index], [name]: val };

            // Trigger Recalculation for this specific row
            const branchState = branches.find(b => b.id === parseInt(headerData.branchId))?.state;
            const customerState = customers.find(c => c.id === parseInt(headerData.customerId))?.state;
            const isInterState = (branchState && customerState && branchState.trim().toLowerCase() !== customerState.trim().toLowerCase());

            const sanitizedBoardRate = (headerData.boardRate || "0").toString().replace(/,/g, '');

            const calc = calculateLineItem({
                ...updatedItem,
                boardRate: sanitizedBoardRate
            }, headerData.globalGstRate, isInterState, headerData.conv);

            newItems[index] = {
                ...updatedItem,
                netWeight: calc.netWeight,
                pureWeight: calc.pureWeight,
                metalRate: calc.metalRate,
                finalAmount: calc.finalAmount,
                gstAmount: calc.gstAmount,
                grandTotal: calc.grandTotal,
                mcPerGramValue: calc.mcPerGramValue,

                // Tax Breakdown
                isInterState: calc.isInterState,
                cgstAmount: calc.cgstAmount,
                sgstAmount: calc.sgstAmount,
                igstAmount: calc.igstAmount,

                // Detail Fields
                gstLs: calc.gstLs,
                rate995: calc.rate995,
                metalValue: calc.metalValue,
                mcPr: calc.mcPr,
                mcPure: calc.mcPure,
                stoneCharge: calc.stoneCharge
            };

            return newItems;
        });
    };

    const handleRemoveItem = async (index) => {
        const item = items[index];
        if (item?.barcode) {
            try {
                // Try to unlock in backend
                await api.post('/barcodes/unlock', { barcode: item.barcode });
            } catch (err) {
                console.error("Failed to unlock barcode:", item.barcode, err);
            }
        }
        setItems(prev => prev.filter((_, i) => i !== index));
    };

    const handleRemoveOtherCharge = (index) => {
        setOtherCharges(prev => prev.filter((_, i) => i !== index));
    };


    const handleSave = async (overrideStatus = null) => {
        try {
            if (!headerData.customerId) return toast.error("Select Customer");
            if (!headerData.salesmanId) return toast.error("Select Salesman");
            if (items.length === 0) return toast.error("No Items");
            if (!headerData.boardRate || parseFloat(headerData.boardRate) <= 0) {
                return toast.error("Gold Rate (99.5) is required for calculation");
            }

            const finalStatus = overrideStatus || (headerData.isEstimate ? 'ESTIMATE' : 'DRAFT');

            const payload = {
                ...headerData,
                items: items,
                status: finalStatus,
                id: headerData.id, // Include ID for updates
                requestId: activeRequestId, // Mark approval as consumed
                otherCharges: otherCharges.reduce((sum, c) => sum + (parseFloat(c.total) || 0), 0),
                otherChargeDetails: otherCharges,
                oldGoldData: oldGoldItems,
                oldGoldAmount: totals.oldGoldAmount
            };

            const res = await api.post('/new-pos/sales', payload);

            const successMsg = finalStatus === 'APPROVED'
                ? `Sale Approved! Sent to Cash Counter. Ref: ${res.data.invoiceNumber}`
                : (finalStatus === 'COMPLETED'
                    ? `Sale Completed! Ref: ${res.data.invoiceNumber}`
                    : `Draft Saved! Ref: ${res.data.invoiceNumber}`);

            toast.success(successMsg);

            // Trigger Print
            setPrintData({ sale: res.data, company });

            // Clear Draft
            localStorage.removeItem('pos_header_draft');
            localStorage.removeItem('pos_items_draft');
            localStorage.removeItem('pos_other_charges_draft');

            // Reset
            setItems([]);
            setOtherCharges([]);
            setHeaderData(prev => ({
                ...prev,
                customerId: '',
                customerName: '',
                contactNumber: '',
                customerAddress: '',
                customerCity: '',
                customerGstin: '',
                id: null // Reset ID
            }));
            lastLoadedId.current = null;
        } catch (error) {
            console.error(error);
            toast.error(error.response?.data?.error || "Save Failed");
        }
    };

    const handleReset = () => {
        if (items.length > 0 || headerData.customerId) {
            setConfirmModal({
                isOpen: true,
                title: 'Reset POS Session?',
                message: 'All current items and customer details will be cleared. This action cannot be undone.',
                variant: 'danger',
                confirmLabel: 'Yes, Reset',
                onConfirm: () => {
                    performReset();
                    setConfirmModal(prev => ({ ...prev, isOpen: false }));
                }
            });
        } else {
            performReset();
        }
    };

    const performReset = async () => {
        // Unlock all items in cart before clearing
        for (const item of items) {
            if (item.barcode) {
                try {
                    await api.post('/barcodes/unlock', { barcode: item.barcode });
                } catch (err) {
                    console.error("Reset unlock failed for:", item.barcode);
                }
            }
        }

        setItems([]);
        setOtherCharges([]);
        setHeaderData({
            customerId: '',
            customerName: '',
            contactNumber: '',
            customerAddress: '',
            customerCity: '',
            customerGstin: '',
            salesmanId: salesmen[0]?.id || '',
            branchId: user?.branchId || branches[0]?.id || '',
            transactionTypeId: transactionTypes[0]?.id || '',
            billDate: new Date().toISOString().split('T')[0],
            billSeries: 'MAIN',
            isEstimate: false,
            gstLocked: false,
            globalGstRate: 3.00,
            boardRate: company?.dailyRate || '',
            conv: parseFloat(company?.defaultConv) || 99.5,
            id: null
        });

        setActiveRequestId(null);
        lastLoadedId.current = null;
        setIsReturnMode(false);
        setFetchedReturnInvoice(null);

        localStorage.removeItem('pos_header_draft');
        localStorage.removeItem('pos_items_draft');
        localStorage.removeItem('pos_other_charges_draft');

        toast.info("POS Session Cleared");
    };

    // Keydown for Entry Row
    const handleEntryKeyDown = (e) => {
        if (e.key === 'Enter') {
            // If on the last field (Add Button effectively), trigger add
            // For now, let's just use the button or a specific shortcut
        }
    };
    // Barcode Handler
    const handleBarcodeKeyDown = async (e) => {
        if (e.key === 'Enter') {
            const code = e.target.value.trim();
            if (!code) return;

            if (isReturnMode) {
                // Sales Return Workflow: Fetch Invoice
                try {
                    const res = await api.get(`/new-pos/sales/invoice/${code}`);
                    setFetchedReturnInvoice(res.data);
                    setReturnModalOpen(true);
                    e.target.value = '';
                } catch (error) {
                    console.error(error);
                    toast.error(error.response?.data?.error || "Invoice not found");
                }
                return;
            }

            // --- DUPLICATE CHECK ---
            const isDuplicate = items.some(item => item.barcode === code);
            if (isDuplicate) {
                toast.warning("SKU already added!");
                e.target.value = '';
                return;
            }

            // Board rate check removed to allow purity-specific rates or mid-transaction updates

            try {
                const res = await api.get(`/new-pos/sku/${code}`);
                const data = res.data;

                const sanitizedBoardRate = (headerData.boardRate || "0").toString().replace(/,/g, '');

                // Live Calculation with fetched data
                const calc = calculateLineItem({
                    ...data,
                    boardRate: sanitizedBoardRate
                }, headerData.globalGstRate, false, headerData.conv || 99.5);

                const newItem = {
                    ...data,
                    productId: data.productId,
                    productName: data.productName || 'Unknown',
                    categoryName: data.categoryName,
                    modelName: data.modelName,
                    productImageUrl: data.productImageUrl,
                    modelImageUrl: data.modelImageUrl,
                    quantity: 1,
                    barcodeId: data.barcodeId,

                    grossWeight: data.grossWeight,
                    stoneWeight: data.stoneWeight,
                    netWeight: data.netWeight,

                    productTouch: data.productTouch,
                    baseTouch: data.baseTouch,
                    salesTouch: data.salesTouch,

                    makingCharge: data.makingCharge,
                    stoneCharge: data.stoneCharge,
                    gstRate: data.gstRate,

                    // Advanced Pricing Details
                    makingChargePercent: data.makingChargePercent,
                    makingChargePerGram: data.makingChargePerGram,
                    makingChargeFixed: data.makingChargeFixed,
                    mrpRate: data.mrpRate,
                    isMrpTaxInclusive: data.isMrpTaxInclusive,
                    useTouchCalculation: data.useTouchCalculation,
                    modelMakingSpec: data.modelMakingSpec,

                    // Calculated
                    metalRate: calc.metalRate,
                    finalAmount: calc.finalAmount,
                    gstAmount: calc.gstAmount,
                    grandTotal: calc.grandTotal,
                    mcPerGramValue: calc.mcPerGramValue,
                    stones: data.stones || [],

                    // New Detail Fields
                    gstLs: calc.gstLs,
                    rate995: calc.rate995,
                    metalValue: calc.metalValue,
                    mcPure: calc.mcPure,
                    conv: headerData.conv,
                    stoneCharge: calc.stoneCharge,
                    product: data.product, // Preserve relation for images

                    // Tax Breakdown
                    isInterState: calc.isInterState,
                    cgstAmount: calc.cgstAmount,
                    sgstAmount: calc.sgstAmount,
                    igstAmount: calc.igstAmount,

                    // Store SKU info
                    barcode: data.barcodeNo
                };

                setItems(prev => [...prev, newItem]);
                e.target.value = '';
                toast.success("Item Added");

            } catch (error) {
                console.error(error);
                toast.error(error.response?.data?.error || "Scan Failed");
                e.target.select();
            }
        }
    };



    const handleReturnItemsAdd = (selectedInvoiceItems) => {
        const returnItems = selectedInvoiceItems.map(item => {
            // These fields come from the SaleItem model in the backend
            // SaleItem.total is Tax Exclusive
            const taxable = -Math.abs(parseSafe(item.total));
            const tax = -Math.abs(parseSafe(item.taxAmount));
            const rowTotal = taxable + tax;

            const grossWt = Math.abs(parseSafe(item.grossWeight));
            const stoneWt = Math.abs(parseSafe(item.stoneWeight));
            const netWt = Math.abs(parseSafe(item.netWeight));
            const pureWt = Math.abs(parseSafe(item.pureWeight));

            return {
                productId: item.productId,
                productName: item.product?.name || 'Unknown',
                quantity: -Math.abs(item.quantity || 1),
                barcodeId: item.barcodeId,

                grossWeight: -grossWt,
                stoneWeight: -stoneWt,
                netWeight: -netWt,
                pureWeight: -pureWt,

                productTouch: item.productTouch || item.purity || 0,
                baseTouch: item.baseTouch || 0,
                salesTouch: item.salesTouch || 0,

                makingCharge: parseSafe(item.makingCharge),
                stoneCharge: parseSafe(item.stoneCharges),
                gstRate: parseSafe(item.taxRate),

                // Values (Negated for Sales - Return calculation)
                metalRate: parseSafe(item.metalRate),
                finalAmount: taxable,
                gstAmount: tax,
                grandTotal: rowTotal,

                barcode: item.barcodeNo || item.product?.barcode || 'RETURN',
                isReturn: true,
                product: item.product
            };
        });

        setItems(prev => [...prev, ...returnItems]);
        toast.info(`${returnItems.length} return items added`);
    };

    return (
        <div ref={moduleRef} className={`flex flex-col bg-slate-50 overflow-hidden ${isModuleFullscreen ? 'h-screen p-6 overflow-auto' : 'h-[calc(100vh-245px)] p-4 sm:p-6 rounded-lg shadow-sm border border-gray-200'}`}>
            <Head>
                <title>Whole Sale Billing | {theme.companyProfile?.companyName || 'Jewellery ERP'}</title>
            </Head>

            {/* --- HEADER SECTION --- */}
            <div className={`flex-none bg-white border-b border-gray-200 transition-all duration-300 ease-in-out ${headerCollapsed ? 'h-auto' : ''}`}>
                {/* Header Actions / Toggle */}
                <div className="flex items-center justify-between px-3 py-1 bg-gray-100/50 border-b border-gray-200">
                    <div className="flex items-center gap-4">
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Transaction Details</span>
                        {headerCollapsed && headerData.customerName && (
                            <div className="flex items-center gap-2 animate-in fade-in slide-in-from-left-2 transition-all">
                                <span className="w-1.5 h-1.5 rounded-full bg-primary ring-2 ring-primary/20"></span>
                                <span className="text-[11px] font-black text-primary truncate max-w-[200px]">{headerData.customerName}</span>
                                <span className="text-[9px] font-bold text-gray-400">|</span>
                                <span className="text-[10px] font-mono font-bold text-gray-600 bg-white px-1.5 rounded border border-gray-200 uppercase tracking-tighter">
                                    {headerData.billSeries ? `${headerData.billSeries}/271` : '271'}
                                </span>
                            </div>
                        )}
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => toggleFullScreen(moduleRef.current)}
                            className="text-gray-400 hover:text-primary p-1 rounded hover:bg-white transition-all mr-1"
                            title={isModuleFullscreen ? "Exit Module View" : "Module Focus View"}
                        >
                            {isModuleFullscreen ? <FiMinimize className="text-xl" /> : <FiMaximize className="text-xl" />}
                        </button>
                        <button
                            onClick={() => setHeaderCollapsed(!headerCollapsed)}
                            className="text-gray-400 hover:text-primary p-1 rounded hover:bg-white transition-all transform duration-300"
                            title={headerCollapsed ? "Expand Header" : "Collapse Header"}
                        >
                            {headerCollapsed ? <FaChevronDown size={14} className="rotate-0" /> : <FaChevronDown size={14} className="rotate-180" />}
                        </button>
                    </div>
                </div>

                {/* Form Grid */}
                <div className={`px-3 py-3 bg-gray-50/50 border-b border-gray-200 transition-all duration-300 overflow-hidden ${headerCollapsed ? 'max-h-0 py-0 opacity-0' : 'max-h-[1000px] lg:max-h-[500px] opacity-100'}`}>
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-4">
                        {/* Transaction Metadata Group */}
                        <div className="col-span-12 lg:col-span-7 grid grid-cols-1 sm:grid-cols-12 gap-3 bg-white p-3 rounded-lg border border-gray-200 shadow-sm">
                            <div className="col-span-12 sm:col-span-3">
                                <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider flex items-center gap-1.5 mb-1">
                                    <FaLayerGroup className="text-primary/70" /> Voucher Type
                                </label>
                                <div className="h-8">
                                    <SearchableSelect
                                        options={transactionTypes.filter(t => !/pur|chase/i.test(t.name)).map(t => ({ value: t.id, label: t.name }))}
                                        value={headerData.transactionTypeId}
                                        onChange={(val) => {
                                            const type = transactionTypes.find(t => t.id === val);
                                            setHeaderData({
                                                ...headerData,
                                                transactionTypeId: val,
                                                isEstimate: type?.name?.toLowerCase().includes('estimate')
                                            });
                                        }}
                                        placeholder="Type"
                                        className="text-xs h-8 min-h-[32px] focus:ring-1 focus:ring-primary"
                                        fixed={true}
                                    />
                                </div>
                            </div>
                            <div className="col-span-12 sm:col-span-4">
                                <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider flex items-center gap-1.5 mb-1">
                                    <FaMapMarkerAlt className="text-primary/70" /> Branch
                                </label>
                                <div className="h-8">
                                    <SearchableSelect
                                        options={branches.map(b => ({ value: b.id.toString(), label: b.name }))}
                                        value={headerData.branchId?.toString()}
                                        onChange={(val) => setHeaderData({ ...headerData, branchId: val })}
                                        placeholder="Branch"
                                        className="text-xs h-8 min-h-[32px] focus:ring-1 focus:ring-primary"
                                        disabled={!(user?.role === 'admin' && (!user?.branchId || user?.branchType === 'HEAD_OFFICE'))}
                                        fixed={true}
                                    />
                                </div>
                            </div>
                            <div className="col-span-6 sm:col-span-3">
                                <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider flex items-center gap-1.5 mb-1">
                                    <FaCalendarAlt className="text-primary/70" /> Date
                                </label>
                                <input
                                    type="date"
                                    name="billDate"
                                    value={headerData.billDate}
                                    onChange={handleHeaderChange}
                                    className="w-full bg-white border border-gray-300 rounded px-2 h-8 text-[11px] focus:ring-1 focus:ring-primary outline-none transition-shadow"
                                />
                            </div>
                            <div className="col-span-6 sm:col-span-2">
                                <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider flex items-center gap-1.5 mb-1">
                                    <FaBarcode className="text-primary/70" /> No.
                                </label>
                                <div className="bg-primary-light border border-primary/20 rounded px-2 h-8 flex items-center text-[11px] font-bold text-primary font-mono justify-center sm:justify-start">
                                    {headerData.billSeries ? `${headerData.billSeries}/271` : '271'}
                                </div>
                            </div>
                        </div>

                        {/* Board Rate & GST Group (Themed Gold) */}
                        <div className="col-span-12 lg:col-span-5 flex flex-col justify-center bg-yellow-50/50 p-3 rounded-lg border border-yellow-100 shadow-sm relative overflow-hidden">
                            {/* Decorative Background Icon */}
                            <FaChartLine className="absolute -right-2 -bottom-2 text-yellow-200/20 rotate-12" size={100} />

                            <label className="text-[10px] font-bold text-yellow-700 uppercase tracking-widest flex items-center mb-1.5 relative z-10">
                                <span className="flex items-center gap-1.5"><FaChartLine className="text-yellow-600" /> Gold & GST Rate</span>
                            </label>

                            <div className="flex flex-wrap sm:flex-nowrap gap-2 items-center relative z-10">
                                {/* 1. GOLD RATE INPUT */}
                                <div className="flex-[2] min-w-[120px] flex border border-yellow-200 rounded overflow-hidden h-8 bg-white shadow-inner focus-within:ring-1 focus-within:ring-yellow-500 transition-all">
                                    <div className="px-2.5 flex items-center bg-yellow-100/40 border-r border-yellow-200 text-yellow-600 font-bold text-[10px] font-mono">
                                        GOLD
                                    </div>
                                    <input
                                        name="boardRate"
                                        value={headerData.boardRate}
                                        onChange={handleHeaderChange}
                                        placeholder="0.00"
                                        className="flex-1 min-w-0 bg-transparent px-2.5 h-full text-sm font-black text-yellow-800 outline-none text-right"
                                    />
                                </div>

                                {/* 2. CONVERSION % (99.5) */}
                                <div className="flex-1 min-w-[70px] flex border border-blue-200 rounded overflow-hidden h-8 bg-white shadow-inner focus-within:ring-1 focus-within:ring-blue-500 transition-all">
                                    <div className="px-1.5 flex items-center bg-primary-light border-r border-primary/20 text-primary font-bold text-[9px] uppercase tracking-tighter">
                                        99.5
                                    </div>
                                    <input
                                        name="conv"
                                        type="number"
                                        step="0.01"
                                        value={headerData.conv}
                                        onChange={handleHeaderChange}
                                        className="flex-1 min-w-0 bg-transparent px-1.5 h-full text-[11px] font-bold text-primary outline-none text-center"
                                    />
                                </div>

                                {/* 3. GLOBAL GST % */}
                                <div className="flex-1 min-w-[70px] flex border border-indigo-200 rounded overflow-hidden h-8 bg-white shadow-inner focus-within:ring-1 focus-within:ring-indigo-500 transition-all">
                                    <div className="px-1.5 flex items-center bg-primary-light border-r border-primary/20 text-primary font-bold text-[9px] uppercase tracking-tighter">
                                        GST%
                                    </div>
                                    <input
                                        name="globalGstRate"
                                        type="number"
                                        step="0.01"
                                        value={headerData.globalGstRate}
                                        onChange={handleHeaderChange}
                                        className="flex-1 min-w-0 bg-transparent px-1.5 h-full text-[11px] font-bold text-primary outline-none text-center"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* People & Account Group (Themed Tonal) */}
                        <div className="col-span-12 grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-4 bg-indigo-50/30 p-3 rounded-lg border border-indigo-100/50 shadow-sm items-center">
                            <div className="col-span-12 md:col-span-2">
                                <label className="text-[10px] font-bold text-indigo-700/70 uppercase tracking-wider flex items-center gap-1.5 mb-1.5">
                                    <FaUserTie className="text-primary/70" /> Salesman
                                </label>
                                <div className="h-8 flex items-center gap-1.5">
                                    <div className="flex-1 min-w-0">
                                        <SearchableSelect
                                            options={salesmen.map(s => ({ value: s.id, label: s.name }))}
                                            value={headerData.salesmanId}
                                            onChange={(val) => setHeaderData(prev => ({ ...prev, salesmanId: val }))}
                                            placeholder="Staff"
                                            className="text-xs h-8 min-h-[32px] focus:ring-1 focus:ring-primary"
                                            fixed={true}
                                        />
                                    </div>
                                    {headerData.salesmanId && (() => {
                                        const sm = salesmen.find(s => s.id === parseInt(headerData.salesmanId));
                                        return (
                                            <div key={headerData.salesmanId} className="flex-none w-7 h-7 rounded-full bg-white border border-indigo-200 flex items-center justify-center overflow-hidden shadow-xs animate-in zoom-in-75 duration-300 ring-2 ring-white ring-offset-1 ring-offset-indigo-50">
                                                {sm?.profileImage ? (
                                                    <img
                                                        src={`${getServerUrl()}${sm.profileImage}`}
                                                        alt={sm.name}
                                                        className="w-full h-full object-cover"
                                                        onError={(e) => {
                                                            e.target.onerror = null;
                                                            e.target.src = '';
                                                            e.target.style.display = 'none';
                                                            e.target.parentElement.innerHTML = `<span class="text-[10px] font-black text-indigo-600 bg-indigo-50 w-full h-full flex items-center justify-center uppercase">${sm?.name?.[0]}</span>`;
                                                        }}
                                                    />
                                                ) : (
                                                    <span className="text-[10px] font-black text-indigo-600 bg-indigo-50 w-full h-full flex items-center justify-center uppercase">{sm?.name?.[0]}</span>
                                                )}
                                            </div>
                                        );
                                    })()}
                                </div>
                            </div>
                            <div className="col-span-12 md:col-span-3">
                                <label className="text-[10px] font-bold text-indigo-700/70 uppercase tracking-wider flex items-center justify-between mb-1.5">
                                    <span className="flex items-center gap-1.5"><FaUserCircle className="text-primary/70" /> Party Account</span>
                                    <button onClick={() => setIsCustomerModalOpen(true)} className="text-primary hover:opacity-80 text-[9px] font-bold tracking-tight bg-white px-1.5 py-0.5 rounded border border-primary/20 shadow-xs transition-all">+ NEW</button>
                                </label>
                                <div className="h-8">
                                    <TableSearchableSelect
                                        options={customers}
                                        value={headerData.customerId}
                                        onChange={(val, cust) => {
                                            setHeaderData({ ...headerData, customerId: val, customerName: cust?.name || '' });
                                        }}
                                        placeholder="Party (F4)..."
                                        labelField="name"
                                        valueField="id"
                                        columns={[
                                            { label: 'Name', key: 'name' },
                                            { label: 'Contact', key: 'phone' }
                                        ]}
                                        className="text-xs h-8 min-h-[32px] focus:ring-1 focus:ring-primary"
                                        fixed={true}
                                        dropdownWidth="350px"
                                    />
                                </div>
                            </div>

                            {/* Customer Identity Card (The "Blank Space" Utilizer) */}
                            <div className="col-span-12 md:col-span-7">
                                {headerData.customerId ? (() => {
                                    const cust = customers.find(c => c.id === parseInt(headerData.customerId));
                                    return (
                                        <div className="bg-white border border-indigo-200/60 rounded-lg p-2 flex items-center gap-3 md:gap-4 h-auto md:h-[58px] shadow-sm animate-in fade-in slide-in-from-right-2 duration-300">
                                            {/* Avatar/Initial */}
                                            <div className="flex-none w-8 h-8 md:w-10 md:h-10 rounded-full bg-primary text-white flex items-center justify-center font-bold text-sm md:text-lg shadow-md border-2 border-white ring-2 ring-primary-light">
                                                {cust?.name?.[0]?.toUpperCase() || 'C'}
                                            </div>

                                            {/* Details Grid */}
                                            <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-x-4 gap-y-1">
                                                <div className="col-span-1 sm:col-span-2">
                                                    <div className="text-[11px] font-black text-primary-dark truncate leading-tight flex items-center gap-1">
                                                        {cust?.name} <span className="text-[8px] bg-primary-light text-primary px-1.5 py-0.5 rounded-full font-bold uppercase tracking-tighter">{cust?.partyType || 'B2C'}</span>
                                                    </div>
                                                    <div className="flex flex-wrap items-center gap-2 md:gap-3 mt-0.5">
                                                        <span className="flex items-center gap-1 text-[10px] text-gray-400 font-medium">
                                                            <FaPhone className="text-[9px] text-indigo-400" /> {cust?.phone || '--'}
                                                        </span>
                                                        <span className="flex items-center gap-1 text-[10px] text-gray-400 font-medium truncate max-w-[120px]">
                                                            <FaMapMarkerAlt className="text-[9px] text-primary/40" /> {cust?.city ? `${cust.city}, ${cust.state || ''}` : '--'}
                                                        </span>
                                                    </div>
                                                </div>
                                                <div className="col-span-1 border-t sm:border-t-0 sm:border-l border-gray-100 pt-1 sm:pt-0 sm:pl-4 flex sm:flex-col justify-between sm:justify-center">
                                                    <span className="text-[9px] text-gray-400 font-bold uppercase tracking-widest flex items-center gap-1">
                                                        <FaWallet size={9} /> Balance
                                                    </span>
                                                    <span className="text-xs sm:text-sm font-black text-red-600 flex items-center gap-0.5">
                                                        ₹0.00 <span className="text-[9px] font-bold opacity-80 mt-0.5">Dr</span>
                                                    </span>
                                                </div>
                                            </div>

                                            {/* Secondary Tags/GST */}
                                            {cust?.gstin && (
                                                <div className="hidden sm:block flex-none border-l border-gray-100 pl-3">
                                                    <div className="text-[8px] text-gray-400 font-bold uppercase mb-0.5">GSTIN</div>
                                                    <div className="text-[10px] font-mono font-bold text-primary bg-primary-light px-1.5 py-0.5 rounded border border-primary/20">{cust.gstin}</div>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })() : (
                                    <div className="bg-indigo-100/40 border border-dashed border-indigo-200 rounded-lg p-2 h-[58px] flex items-center justify-center">
                                        <div className="flex items-center gap-2 text-indigo-400">
                                            <FaUserCircle className="opacity-40" size={20} />
                                            <span className="text-[10px] font-bold uppercase tracking-widest opacity-60">Party Profile Summary</span>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* --- ACTION BAR --- */}
            {/* --- ACTION BAR --- */}
            <div className="flex flex-col sm:flex-row items-center gap-2 px-3 py-2 bg-white border-b border-gray-200 shadow-sm z-10">
                <div className="relative w-full sm:flex-1 sm:max-w-md">
                    <input
                        ref={barcodeInputRef}
                        onKeyDown={handleBarcodeKeyDown}
                        className="w-full border border-gray-300 rounded pl-8 pr-2 h-8 sm:h-7 text-xs outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                        placeholder={isReturnMode ? "Invoice No (F2)..." : "Scan SKU (F2)..."}
                    />
                    <FaBarcode className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" size={12} />
                </div>
                <div className="flex items-center gap-2 w-full sm:w-auto justify-end sm:ml-auto">
                    <button
                        onClick={() => setShowOtherChargesModal(true)}
                        className="bg-indigo-50 text-indigo-600 px-4 h-7 rounded hover:bg-indigo-100 font-bold flex items-center gap-2 text-xs transition-colors border border-indigo-200"
                        title="Add Service/Stone/Other Charges"
                    >
                        <FaLayerGroup size={11} /> CHARGES
                    </button>
                    <button
                        onClick={() => setShowOldGoldModal(true)}
                        className="px-4 h-7 rounded font-bold flex items-center gap-2 text-xs transition-all border"
                        style={
                            oldGoldItems.length > 0
                                ? { backgroundColor: theme.primaryColor, color: 'white', borderColor: theme.primaryColor }
                                : { backgroundColor: `${theme.primaryColor}15`, color: theme.primaryColor, borderColor: `${theme.primaryColor}40` }
                        }
                        title="Customer Old Gold Exchange"
                    >
                        <FaGem size={11} /> OLD GOLD{oldGoldItems.length > 0 ? ` (₹${oldGoldItems.reduce((s, o) => s + parseFloat(o.amount || 0), 0).toFixed(0)})` : ''}
                    </button>
                    <button
                        onClick={handleReset}
                        className="bg-red-50 text-red-600 px-4 h-7 rounded hover:bg-red-100 font-bold flex items-center gap-2 text-xs transition-colors border border-red-200"
                    >
                        <FaUndo size={11} /> RESET
                    </button>

                    {!headerData.isEstimate && (
                        <button
                            onClick={() => {
                                setConfirmModal({
                                    isOpen: true,
                                    title: 'Approve & Complete Sale?',
                                    message: 'This will deduct stock, post accounts, and complete the invoice immediately.',
                                    variant: 'success',
                                    confirmLabel: 'Yes, Approve',
                                    onConfirm: () => {
                                        handleSave('APPROVED');
                                        setConfirmModal(prev => ({ ...prev, isOpen: false }));
                                    }
                                });
                            }}
                            className="bg-primary text-white px-4 h-7 rounded hover:bg-primary-dark font-bold flex items-center gap-2 text-xs transition-colors shadow-sm"
                        >
                            <FaCheckCircle size={11} /> APPROVE
                        </button>
                    )}
                    <button
                        onClick={() => {
                            setConfirmModal({
                                isOpen: true,
                                title: 'Save Draft Sale?',
                                message: 'This will save the current transaction as a draft. You can finalize it later from the Cash Counter.',
                                variant: 'success',
                                confirmLabel: 'Yes, Save',
                                onConfirm: () => {
                                    handleSave();
                                    setConfirmModal(prev => ({ ...prev, isOpen: false }));
                                }
                            });
                        }}
                        className="bg-primary text-white px-4 h-7 rounded hover:bg-primary-dark font-bold flex items-center gap-2 text-xs transition-colors shadow-sm"
                    >
                        <FaSave size={11} /> SAVE
                    </button>
                    <button onClick={() => setPrintData({ items, headerData, totals, company })} className="bg-gray-800 text-white px-3 sm:px-4 h-8 sm:h-7 rounded hover:bg-gray-700 font-bold flex items-center gap-2 text-xs transition-colors shadow-sm"><FaPrint size={11} /> <span className="hidden sm:inline">PRINT</span></button>
                </div>
            </div>

            {/* --- DATA GRID --- */}
            <div className="flex-1 overflow-auto bg-white relative">
                <table className="w-full text-left border-collapse min-w-[800px] sm:min-w-full">
                    <thead className="bg-gray-50 text-gray-700 border-b border-gray-200 sticky top-0 z-10 shadow-sm leading-none">
                        <tr className="h-8">
                            <th className="px-1 sm:px-2 border-r border-gray-200 w-8 text-center bg-gray-100"></th>
                            <th className="px-1 sm:px-2 border-r border-gray-200 w-8 sm:w-10 text-center font-semibold text-[10px] sm:text-[11px]">#</th>
                            <th className="px-2 border-r border-gray-200 font-semibold text-[11px]">Item Name</th>
                            <th className="px-2 border-r border-gray-200 w-24 font-semibold text-[11px]">Barcode</th>
                            <th className="px-2 border-r border-gray-200 w-12 text-center font-semibold text-[11px]">Qty</th>
                            <th className="px-2 border-r border-gray-200 w-20 text-right font-semibold text-[11px]">G.Wt</th>
                            <th className="px-2 border-r border-gray-200 w-16 text-right font-semibold text-[11px]">Touch</th>
                            <th className="px-2 border-r border-gray-200 w-20 text-right font-semibold text-[11px]">N.Wt</th>
                            <th className="px-2 border-r border-gray-200 w-18 text-right font-semibold text-[11px]">Rate</th>
                            <th className="px-2 border-r border-gray-200 w-20 text-right font-semibold text-[11px]">Taxable</th>
                            <th className="px-2 border-r border-gray-200 w-16 text-right font-semibold text-[11px]">GST</th>
                            <th className="px-2 border-r border-gray-200 w-18 text-right font-semibold text-[11px]">MRP</th>
                            <th className="px-2 w-28 text-right font-bold text-gray-800 text-[11px]">Total Amount</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                        {/* Add Item Trigger Row */}
                        <tr
                            className="border-b cursor-pointer transition-all hover:opacity-90"
                            style={{ backgroundColor: `${theme.primaryColor}10`, borderColor: `${theme.primaryColor}20` }}
                            onClick={() => setShowBulkItemModal(true)}
                        >
                            <td colSpan={13} className="py-2 px-4 font-bold">
                                <div className="flex items-center gap-2" style={{ color: theme.primaryColor }}>
                                    <span className="text-lg">+</span>
                                    <span className="text-[11px] font-black uppercase tracking-widest">Add Item / From Stock</span>
                                    <span className="ml-auto text-[10px] font-bold opacity-60">Click to enter items in bulk modal</span>
                                </div>
                            </td>
                        </tr>
                        {/* Input Row */}
                        {/* Input Row - Main */}
                        <tr className="bg-yellow-50/40 min-h-[32px] border-b border-gray-100 font-bold">
                            <td className="p-0 text-center font-bold text-yellow-600 align-middle">+</td>
                            <td className="p-0 text-center text-gray-400 align-middle text-[10px]">New</td>
                            <td className="p-0 py-1">
                                <div className="flex flex-col gap-1 px-1">
                                    <div className="flex items-center gap-1 h-[28px]">
                                        <SearchableSelect
                                            variant="grid"
                                            options={productOptions}
                                            value={currentItem.productName}
                                            onChange={(val, opt) => {
                                                if (opt.type === 'stock') {
                                                    const s = opt.data;
                                                    setCurrentItem(prev => ({
                                                        ...prev,
                                                        productId: s.productId,
                                                        productName: s.productName,
                                                        barcodeNo: s.hasBarcode ? s.barcodeNo : '',
                                                        categoryName: s.categoryName,
                                                        modelName: s.modelName,
                                                        gstRate: s.gstRate,
                                                        productImageUrl: s.productImageUrl,
                                                        modelImageUrl: s.modelImageUrl,
                                                        grossWeight: s.hasBarcode ? s.grossWeight : '',
                                                        netWeight: s.hasBarcode ? s.netWeight : '',
                                                        stoneWeight: s.hasBarcode ? s.stoneWeight : '',
                                                        productTouch: s.baseTouch || s.touch,
                                                        salesTouch: s.touch,
                                                        stoneCharge: s.hasBarcode ? s.stoneCharge : '',
                                                        makingCharge: s.makingCharge || s.productModels?.[0]?.makingChargePerGram || s.makingChargePerGram || '',
                                                        quantity: 1,

                                                        // Advanced Pricing
                                                        makingChargePercent: s.productModels?.[0]?.makingChargePercent || s.product?.productModels?.[0]?.makingChargePercent || s.makingChargePercent || '',
                                                        makingChargePerGram: s.productModels?.[0]?.makingChargePerGram || s.product?.productModels?.[0]?.makingChargePerGram || s.makingChargePerGram || s.makingCharge || '',
                                                        makingChargeFixed: s.productModels?.[0]?.makingChargeFixed || s.product?.productModels?.[0]?.makingChargeFixed || s.makingChargeFixed || '',
                                                        mrpRate: s.productModels?.[0]?.mrpRate || s.product?.productModels?.[0]?.mrpRate || s.mrpRate || '',
                                                        isMrpTaxInclusive: s.productModels?.[0]?.isMrpTaxInclusive ?? s.product?.productModels?.[0]?.isMrpTaxInclusive ?? s.isMrpTaxInclusive ?? true,
                                                        useTouchCalculation: s.productModels?.[0]?.useTouchCalculation ?? s.product?.productModels?.[0]?.useTouchCalculation ?? s.useTouchCalculation ?? true,
                                                        modelMakingSpec: (s.productModels?.[0]?.mrpRate || s.product?.productModels?.[0]?.mrpRate) ? `₹${s.productModels?.[0]?.mrpRate || s.product?.productModels?.[0]?.mrpRate} MRP` :
                                                            ((s.productModels?.[0]?.makingChargeFixed || s.product?.productModels?.[0]?.makingChargeFixed) ? `₹${s.productModels?.[0]?.makingChargeFixed || s.product?.productModels?.[0]?.makingChargeFixed} Fixed` :
                                                                ((s.productModels?.[0]?.makingChargePercent || s.product?.productModels?.[0]?.makingChargePercent) ? `${s.productModels?.[0]?.makingChargePercent || s.product?.productModels?.[0]?.makingChargePercent}% Percent` :
                                                                    ((s.productModels?.[0]?.makingChargePerGram || s.product?.productModels?.[0]?.makingChargePerGram) ? `₹${s.productModels?.[0]?.makingChargePerGram || s.product?.productModels?.[0]?.makingChargePerGram}/g` :
                                                                        (s.productModels?.[0]?.useTouchCalculation || s.product?.productModels?.[0]?.useTouchCalculation ? 'Touch Based' : '')))),
                                                    }));
                                                } else {
                                                    const prod = opt.data;
                                                    setCurrentItem(prev => ({
                                                        ...prev,
                                                        productId: prod?.id || '',
                                                        productName: val,
                                                        barcodeNo: '',
                                                        categoryName: prod?.category?.name || prod?.categoryName,
                                                        modelName: prod?.productModels?.[0]?.name,
                                                        gstRate: prod?.taxRate || prod?.taxPercent || 0,
                                                        productImageUrl: prod?.imageUrl,
                                                        modelImageUrl: prod?.productModels?.[0]?.imageUrl,
                                                        grossWeight: '',
                                                        netWeight: '',
                                                        stoneWeight: '',
                                                        makingCharge: prod?.productModels?.[0]?.makingChargePerGram || '',
                                                        quantity: 1,

                                                        // Advanced Pricing
                                                        makingChargePercent: prod?.productModels?.[0]?.makingChargePercent || '',
                                                        makingChargePerGram: prod?.productModels?.[0]?.makingChargePerGram || '',
                                                        makingChargeFixed: prod?.productModels?.[0]?.makingChargeFixed || '',
                                                        mrpRate: prod?.productModels?.[0]?.mrpRate || '',
                                                        isMrpTaxInclusive: prod?.productModels?.[0]?.isMrpTaxInclusive ?? true,
                                                        useTouchCalculation: prod?.productModels?.[0]?.useTouchCalculation ?? true,
                                                        modelMakingSpec: prod?.productModels?.[0]?.mrpRate ? `₹${prod.productModels[0].mrpRate} MRP` :
                                                            (prod?.productModels?.[0]?.makingChargeFixed ? `₹${prod.productModels[0].makingChargeFixed} Fixed` :
                                                                (prod?.productModels?.[0]?.makingChargePercent ? `${prod.productModels[0].makingChargePercent}% Percent` :
                                                                    (prod?.productModels?.[0]?.makingChargePerGram ? `₹${prod.productModels[0].makingChargePerGram}/g` :
                                                                        (prod?.productModels?.[0]?.useTouchCalculation ? 'Touch Based' : '')))),
                                                    }));
                                                }
                                            }}
                                            placeholder="Search Product / Stock..."
                                            className="flex-1 text-xs"
                                        />
                                        {(currentItem.modelImageUrl || currentItem.productImageUrl) && (
                                            <button
                                                onClick={() => setViewingImage(currentItem.modelImageUrl || currentItem.productImageUrl)}
                                                className="p-1 text-primary hover:opacity-80 hover:bg-primary-light rounded-full transition-all"
                                                title="View Product Image"
                                            >
                                                <FaEye size={14} />
                                            </button>
                                        )}
                                    </div>
                                    {(currentItem.categoryName || currentItem.modelName) && (
                                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                            {currentItem.categoryName && (
                                                <span className="bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide border border-slate-300">
                                                    {currentItem.categoryName}
                                                </span>
                                            )}
                                            {currentItem.modelName && (
                                                <span className="bg-primary-light text-primary px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide border border-primary/20">
                                                    {currentItem.modelName}
                                                </span>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </td>
                            <td className="p-0"><input disabled placeholder="Scan" className="w-full h-full bg-transparent outline-none px-2 text-xs text-gray-400 placeholder-gray-300" /></td>
                            <td className="p-0"><input name="quantity" value={currentItem.quantity} onChange={handleCurrentItemChange} type="number" className="w-full h-full text-center bg-transparent outline-none focus:bg-white focus:ring-1 focus:ring-yellow-400 text-xs font-semibold" /></td>
                            <td className="p-0"><input name="grossWeight" value={currentItem.grossWeight} onChange={handleCurrentItemChange} className="w-full h-full text-right bg-transparent outline-none focus:bg-white focus:ring-1 focus:ring-yellow-400 px-2 text-xs font-bold" placeholder="0.000" /></td>
                            <td className="p-0">
                                <div className="flex flex-col items-center justify-center h-full">
                                    <span className="text-gray-400 text-[9px]">{currentItem.productTouch || '-'}</span>
                                    <div className="flex items-center gap-1">
                                        <input
                                            name="salesTouch"
                                            value={currentItem.salesTouch}
                                            onChange={handleCurrentItemChange}
                                            disabled={!currentItem.useTouchCalculation}
                                            className={`w-10 text-right bg-transparent outline-none focus:bg-white focus:ring-1 focus:ring-yellow-400 px-1 text-xs transition-all ${!currentItem.useTouchCalculation ? 'opacity-30' : 'font-bold text-primary'}`}
                                            placeholder={currentItem.useTouchCalculation ? "SKU" : "N/A"}
                                        />
                                        {!currentItem.id && (
                                            <button
                                                type="button"
                                                onClick={() => setCurrentItem(prev => ({ ...prev, useTouchCalculation: !prev.useTouchCalculation }))}
                                                className={`text-[7px] font-black uppercase px-0.5 rounded transition-all ${currentItem.useTouchCalculation ? 'text-primary bg-primary/10' : 'text-gray-400 bg-gray-100'}`}
                                            >
                                                {currentItem.useTouchCalculation ? 'TCH' : 'MAN'}
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </td>
                            <td className="p-0 px-2 text-right font-bold text-gray-700 align-middle text-xs">{liveItem.netWeight ? Number(liveItem.netWeight).toFixed(3) : ''}</td>
                            <td className="p-0 px-2 text-right font-mono text-orange-600 font-bold text-[11px] align-middle">{liveItem.metalRate ? Number(liveItem.metalRate).toFixed(0) : ''}</td>
                            <td className="p-0 px-2 text-right font-mono text-gray-800 text-[11px] font-semibold align-middle">{liveItem.finalAmount ? Number(liveItem.finalAmount).toFixed(0) : ''}</td>
                            <td className="p-0 px-2 text-right font-mono text-gray-500 text-[10px] align-middle">{liveItem.gstAmount ? Number(liveItem.gstAmount).toFixed(0) : ''}</td>
                            <td className="p-0"><input name="mrpRate" value={currentItem.mrpRate} onChange={handleCurrentItemChange} className="w-full h-full text-right bg-transparent outline-none focus:bg-white focus:ring-1 focus:ring-yellow-400 px-2 text-xs" placeholder="MRP" /></td>
                            <td
                                className={`p-0 px-2 text-right font-bold align-middle text-xs transition-all ${stockShortage && stockShortage.type === 'WT' ? 'bg-red-50 text-red-300 cursor-not-allowed' : 'text-yellow-700 cursor-pointer hover:bg-yellow-100'}`}
                                onClick={stockShortage && stockShortage.type === 'WT' ? null : handleAddItem}
                            >
                                {liveItem.grandTotal ? Number(liveItem.grandTotal).toFixed(0) : <span className="text-gray-400 text-[10px] uppercase font-bold">Add</span>}
                            </td>
                        </tr>
                        {/* Input Row - Details (Always Visible for Entry) */}
                        <tr className="bg-yellow-50/20 border-b border-gray-200">
                            <td colSpan="12" className="px-8 py-1.5">
                                <div className="flex items-center gap-6 text-[11px] text-gray-600">
                                    <div className="flex items-center gap-2">
                                        <span className="font-bold text-gray-400 uppercase text-[9px]">Rate:</span>
                                        <span className="font-mono font-bold text-gray-800 bg-white px-2 py-0.5 rounded border">{headerData.boardRate}</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span className="font-bold text-gray-400 uppercase text-[9px]">St.Wt:</span>
                                        <input name="stoneWeight" value={currentItem.stoneWeight} onChange={handleCurrentItemChange} className="w-16 h-6 border rounded px-1 text-right bg-white focus:ring-1 focus:ring-yellow-400 font-mono" placeholder="0.00" />
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span className="font-bold text-gray-400 uppercase text-[9px]">St.Amt:</span>
                                        <input name="stoneCharge" value={currentItem.stoneCharge} onChange={handleCurrentItemChange} className="w-16 h-6 border rounded px-1 text-right bg-white focus:ring-1 focus:ring-yellow-400 font-mono" placeholder="0" />
                                    </div>
                                    <div className={`flex items-center gap-2 px-2 py-0.5 rounded transition-all ${!currentItem.useTouchCalculation ? 'bg-primary-light ring-1 ring-primary/30' : ''}`}>
                                        <span className={`font-bold uppercase text-[9px] ${!currentItem.useTouchCalculation ? 'text-primary' : 'text-gray-400'}`}>MC /g:</span>
                                        <input
                                            name="makingCharge"
                                            value={currentItem.makingCharge}
                                            onChange={handleCurrentItemChange}
                                            disabled={currentItem.useTouchCalculation}
                                            className={`w-14 h-6 border rounded px-1 text-right bg-white focus:ring-1 focus:ring-yellow-400 font-mono transition-all ${!currentItem.useTouchCalculation ? 'border-primary ring-1 ring-primary/20 font-black text-primary' : ''}`}
                                            placeholder="0"
                                        />
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                        <span className="font-bold text-gray-400 uppercase text-[9px]">MC %:</span>
                                        <input name="makingChargePercent" value={currentItem.makingChargePercent} onChange={handleCurrentItemChange} disabled={currentItem.useTouchCalculation} className="w-12 h-6 border rounded px-1 text-right bg-white focus:ring-1 focus:ring-yellow-400 font-mono" placeholder="0%" />
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                        <span className="font-bold text-gray-400 uppercase text-[9px]">Piece:</span>
                                        <input name="makingChargeFixed" value={currentItem.makingChargeFixed} onChange={handleCurrentItemChange} disabled={currentItem.useTouchCalculation} className="w-16 h-6 border rounded px-1 text-right bg-white focus:ring-1 focus:ring-yellow-400 font-mono" placeholder="Fixed" />
                                    </div>
                                    <div className="flex items-center gap-1.5 border-l pl-2">
                                        <span className="font-bold text-gray-400 uppercase text-[9px]">MRP:</span>
                                        <input name="mrpRate" value={currentItem.mrpRate} onChange={handleCurrentItemChange} disabled={currentItem.useTouchCalculation} className="w-20 h-6 border rounded px-1 text-right bg-white focus:ring-1 focus:ring-yellow-400 font-mono" placeholder="0.00" />
                                        <button
                                            type="button"
                                            disabled={currentItem.useTouchCalculation}
                                            onClick={() => setCurrentItem(prev => ({ ...prev, isMrpTaxInclusive: !prev.isMrpTaxInclusive }))}
                                            className={`px-1.5 py-0.5 rounded text-[8px] font-bold uppercase transition-all ${currentItem.isMrpTaxInclusive ? 'bg-slate-700 text-white' : 'bg-slate-200 text-slate-600'} ${currentItem.useTouchCalculation ? 'opacity-30' : ''}`}
                                        >
                                            {currentItem.isMrpTaxInclusive ? 'Incl' : 'Excl'}
                                        </button>
                                    </div>
                                    <div className="flex items-center gap-2 border-l border-gray-200 pl-4">
                                        <span className="text-[9px] text-gray-400 uppercase font-bold">GSTLS:</span>
                                        <span className="font-mono font-bold text-gray-700">{liveItem.gstLs ? Number(liveItem.gstLs).toFixed(2) : '0.00'}</span>
                                    </div>
                                    <div className="flex items-center gap-2 border-l border-gray-200 pl-4">
                                        <span className="text-[9px] text-gray-400 uppercase font-bold">995:</span>
                                        <span className="font-mono font-bold text-gray-700">{liveItem.rate995 ? Number(liveItem.rate995).toFixed(2) : '0.00'}</span>
                                    </div>
                                    <div className="flex items-center gap-2 border-l border-gray-200 pl-4">
                                        <span className="text-[9px] text-gray-400 uppercase font-bold">Rate:</span>
                                        <span className="font-mono font-bold text-green-700">{liveItem.metalRate ? Number(liveItem.metalRate).toFixed(2) : '0.00'}</span>
                                    </div>

                                    <div className="flex items-center gap-4 flex-1">
                                        {currentItem.productName && (
                                            <div className="flex flex-wrap gap-2 items-center">
                                                {aggregatedStock.find(s => s.productName === currentItem.productName) ? (
                                                    <div className="flex items-center gap-2 bg-blue-50 px-2 py-0.5 rounded border border-blue-100 shadow-sm transition-all hover:bg-blue-100">
                                                        <span className="text-[10px] font-bold text-blue-600 uppercase tracking-tight">In Stock:</span>
                                                        <span className="text-[11px] font-medium text-blue-800">
                                                            {aggregatedStock.find(s => s.productName === currentItem.productName).quantity} Pcs
                                                        </span>
                                                        <span className="text-blue-300">|</span>
                                                        <span className="text-[11px] font-semibold text-blue-900">
                                                            {aggregatedStock.find(s => s.productName === currentItem.productName).grossWeight.toFixed(3)}g
                                                        </span>
                                                    </div>
                                                ) : (
                                                    <span className="text-[10px] text-red-500 font-medium italic">No available stock in this branch</span>
                                                )}

                                                {stockShortage && (
                                                    <div className={`flex items-center gap-2 px-3 py-1 rounded-lg shadow-sm border animate-pulse ${stockShortage.type === 'WT' ? 'bg-red-600 text-white border-red-700' : 'bg-orange-500 text-white border-orange-600'}`}>
                                                        <FaExclamationTriangle size={12} className="flex-shrink-0" />
                                                        <div className="flex flex-col leading-tight">
                                                            <span className="font-black text-[9px] uppercase tracking-tighter opacity-90">
                                                                {stockShortage.type === 'WT' ? 'Weight Limit Exceeded!' : 'Insufficient Quantity'}
                                                            </span>
                                                            <span className="font-bold text-[11px] whitespace-nowrap">
                                                                Available: {Number(stockShortage.available).toFixed(stockShortage.type === 'WT' ? 3 : 0)} {stockShortage.unit}
                                                            </span>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-2 ml-auto text-gray-400 font-mono">
                                        <span className="text-[9px] text-gray-400 uppercase font-bold">Metal Value:</span>
                                        <span className="text-primary font-bold text-sm">₹{liveItem.metalValue ? Number(liveItem.metalValue).toLocaleString(undefined, { minimumFractionDigits: 2 }) : '0.00'}</span>
                                    </div>
                                </div>
                            </td>
                        </tr>
                        {items.map((item, index) => (
                            <React.Fragment key={index}>
                                <tr className="hover:bg-blue-50 group border-b border-gray-100 min-h-[32px] transition-colors">
                                    <td className="px-1 text-center group/btn relative">
                                        <div className="flex items-center justify-center gap-1">
                                            <button
                                                onClick={() => handleRemoveItem(index)}
                                                className="text-red-400 hover:text-red-600 transition-colors p-1"
                                                title="Remove Item"
                                            >
                                                <FaTrash size={10} />
                                            </button>
                                            <div className="cursor-pointer text-gray-400 hover:text-primary" onClick={() => toggleRow(index)}>
                                                {expandedRows.has(index) ? <FaChevronUp size={10} /> : <FaChevronDown size={10} />}
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-1 text-center text-gray-400 text-[10px]">{index + 1}</td>
                                    <td className="px-2 font-medium text-gray-800 text-xs py-1">
                                        <div className="flex flex-col gap-0.5">
                                            <div className="flex items-center gap-2">
                                                <span className="font-bold">{item.productName}</span>
                                                {(item.modelImageUrl || item.productImageUrl || item.product?.productModels?.[0]?.imageUrl || item.product?.imageUrl) && (
                                                    <button
                                                        className="text-white bg-primary hover:opacity-90 shadow-sm transition-all p-1 rounded-full flex-shrink-0"
                                                        title="View Product Image"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            const img = item.modelImageUrl || item.productImageUrl || item.product?.productModels?.[0]?.imageUrl || item.product?.imageUrl;
                                                            setViewingImage(img);
                                                        }}
                                                    >
                                                        <FaEye size={10} />
                                                    </button>
                                                )}
                                            </div>
                                            {(item.categoryName || item.modelName || item.product?.category?.name || item.product?.productModels?.[0]?.name) && (
                                                <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                                    {(item.categoryName || item.product?.category?.name) && (
                                                        <span className="bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide border border-slate-300 pointer-events-none">
                                                            {item.categoryName || item.product?.category?.name}
                                                        </span>
                                                    )}
                                                    {(item.modelName || item.product?.productModels?.[0]?.name) && (
                                                        <span className="bg-primary-light text-primary px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide border border-primary/20 pointer-events-none">
                                                            {item.modelName || item.product?.productModels?.[0]?.name}
                                                        </span>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </td>
                                    <td className="px-2 text-gray-500 font-mono text-[11px]">{item.barcode}</td>
                                    <td className="px-2 text-center text-xs font-bold">{item.quantity}</td>
                                    <td className="px-2 text-right font-mono text-xs">{Number(item.grossWeight).toFixed(3)}</td>
                                    <td className="px-2 text-right font-mono text-[11px]">
                                        <div className="flex flex-col items-end leading-tight">
                                            <span className="text-gray-400 text-[9px]">{item.baseTouch || item.productTouch}</span>
                                            <div className="flex items-center gap-1">
                                                <span className="font-bold text-primary">{item.salesTouch || '-'}</span>
                                                <span className={`text-[7px] font-black uppercase px-0.5 rounded ${item.useTouchCalculation ? 'bg-primary/5 text-primary/60' : 'bg-gray-100 text-gray-400'}`}>
                                                    {item.useTouchCalculation ? 'TCH' : 'MAN'}
                                                </span>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-2 text-right font-mono font-bold text-gray-700 text-xs">{Number(item.netWeight).toFixed(3)}</td>
                                    <td className="px-2 text-right font-mono text-orange-600 font-bold text-[11px]">
                                        {Number(item.metalRate || 0).toFixed(0)}
                                    </td>
                                    <td className="px-2 text-right font-mono text-gray-800 text-[11px] font-semibold">
                                        {parseSafe(item.finalAmount).toFixed(0)}
                                    </td>
                                    <td className="px-2 text-right font-mono text-gray-500 text-[10px]">
                                        {parseSafe(item.gstAmount).toFixed(0)}
                                    </td>
                                    <td className="px-2 text-right font-mono text-gray-700 text-xs">
                                        {parseSafe(item.mrpRate).toFixed(0)}
                                    </td>
                                    <td className="px-2 text-right font-black text-xs text-gray-950 bg-slate-50 border-l border-white/50">
                                        <span>{Number(parseSafe(item.finalAmount) + parseSafe(item.gstAmount)).toFixed(0)}</span>
                                    </td>
                                </tr>
                                {/* Expanded Details */}
                                {expandedRows.has(index) && (
                                    <tr className="bg-slate-50 border-b border-gray-200">
                                        <td colSpan="12" className="px-12 py-1.5 bg-slate-50/80">
                                            <div className="flex flex-col gap-1.5">
                                                {/* Compact Detail Row */}
                                                <div className="flex items-center gap-6 text-[10px] font-mono text-gray-500 border-b border-gray-200 pb-1">
                                                    <div className="flex gap-1.5">
                                                        <span className="text-gray-400 uppercase font-bold">Rate:</span>
                                                        <span className="text-gray-900 font-bold">{Number(item.boardRate || headerData.boardRate).toFixed(0)}</span>
                                                    </div>
                                                    <div className="flex gap-1.5 border-l border-gray-200 pl-3">
                                                        <span className="text-gray-400 uppercase font-bold">St.Wt:</span>
                                                        <input
                                                            name="stoneWeight"
                                                            value={item.stoneWeight}
                                                            onChange={(e) => handleGridItemChange(index, e)}
                                                            className="w-12 h-4 border border-gray-300 rounded text-right px-1 focus:ring-1 focus:ring-primary outline-none"
                                                            disabled={user?.role !== 'admin'}
                                                        />
                                                    </div>
                                                    <div className="flex gap-1.5 border-l border-gray-200 pl-3">
                                                        <span className="text-gray-400 uppercase font-bold">St.Amt:</span>
                                                        <input
                                                            name="stoneCharge"
                                                            value={item.stoneCharge}
                                                            onChange={(e) => handleGridItemChange(index, e)}
                                                            className="w-14 h-4 border border-gray-300 rounded text-right px-1 focus:ring-1 focus:ring-primary outline-none"
                                                            disabled={user?.role !== 'admin'}
                                                        />
                                                    </div>
                                                    <div className="flex gap-1.5 border-l border-gray-200 pl-3 text-gray-400">
                                                        <span className="uppercase font-bold">MC:</span>
                                                        <span className="font-bold">₹{Number(item.makingCharge).toFixed(0)}</span>
                                                    </div>
                                                </div>

                                                {/* Calculation Breakdown Grid - Rearranged to 3-column Layout */}
                                                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                                    {/* Column 1: Metal Valuation Breakdown */}
                                                    <div className="space-y-2 bg-white/30 p-2 rounded border border-gray-100 shadow-sm">
                                                        <div className="text-[9px] text-gray-400 font-black uppercase tracking-widest mb-1 border-b border-gray-100 pb-1">1. Metal Valuation Flow</div>
                                                        <div className="grid grid-cols-2 gap-2">
                                                            <div className="bg-yellow-50 px-2 py-1.5 rounded border border-yellow-200/50">
                                                                <div className="text-[8px] text-yellow-700 uppercase font-black mb-0.5">GST Less Rate</div>
                                                                <div className="text-gray-900 font-bold text-[10px]">{Number(item.gstLs || 0).toFixed(2)}</div>
                                                            </div>
                                                            <div className="bg-primary-light/30 px-2 py-1.5 rounded border border-primary/20">
                                                                <div className="text-[8px] text-primary uppercase font-black mb-0.5">995 Rate (Conv: {item.conv}%)</div>
                                                                <div className="text-gray-900 font-bold text-[10px]">{Number(item.rate995 || 0).toFixed(2)}</div>
                                                            </div>
                                                            <div className="bg-green-50 px-2 py-1.5 rounded border border-green-200/50">
                                                                <div className="text-[8px] text-green-700 uppercase font-black mb-0.5">Metal Rate (Tch: {item.productTouch})</div>
                                                                <div className="text-gray-900 font-bold text-[10px]">{Number(item.metalRate || 0).toFixed(2)}</div>
                                                            </div>
                                                            <div className="bg-primary/10 px-2 py-1.5 rounded border border-primary/10">
                                                                <div className="text-[8px] text-primary uppercase font-black mb-0.5">Metal Total Value</div>
                                                                <div className="text-gray-950 font-black text-[10px]">₹{Number(item.metalValue || (item.metalRate * item.netWeight)).toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
                                                            </div>
                                                        </div>
                                                        {item.useTouchCalculation && (
                                                            <div className="bg-purple-50 px-2.5 py-1.5 rounded border border-purple-100 flex items-center justify-between text-[9px]">
                                                                <div className="flex flex-col">
                                                                    <span className="text-[7px] text-purple-600 font-black uppercase">MC Pure</span>
                                                                    <span className="font-bold text-gray-800">{Number(item.mcPure || 0).toFixed(4)}</span>
                                                                </div>
                                                                <div className="h-4 w-px bg-purple-200" />
                                                                <div className="flex flex-col text-right">
                                                                    <span className="text-[7px] text-purple-600 font-black uppercase">Touch Diff %</span>
                                                                    <span className="font-bold text-gray-800">{Number(item.mcPr || 0).toFixed(2)}%</span>
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>

                                                    {/* Column 2: Making Charge Configuration */}
                                                    <div className="space-y-2 bg-orange-50/20 p-2 rounded border border-orange-100 shadow-sm flex flex-col">
                                                        <div className="flex items-center justify-between border-b border-orange-100 pb-1 mb-1">
                                                            <div className="text-[9px] text-orange-600 font-black uppercase tracking-widest">2. Making Details</div>
                                                            <div className="text-[7px] px-1.5 rounded-full bg-orange-100 text-orange-700 font-bold border border-orange-200 uppercase">
                                                                {item.useTouchCalculation ? 'Touch based' : (parseFloat(item.mrpRate) > 0 ? 'MRP Mode' : 'Standard')}
                                                            </div>
                                                        </div>
                                                        <div className="grid grid-cols-2 gap-x-3 md:gap-x-4 gap-y-2 md:gap-y-3 flex-1 px-1">
                                                            <div className="flex flex-col gap-1">
                                                                <span className="text-[8px] text-gray-500 uppercase font-black tracking-tighter">Making %</span>
                                                                <input
                                                                    name="makingChargePercent"
                                                                    value={item.makingChargePercent}
                                                                    onChange={(e) => handleGridItemChange(index, e)}
                                                                    className="w-full h-7 border border-gray-200 rounded px-2 focus:ring-1 focus:ring-primary outline-none text-[11px] bg-white font-mono font-bold text-right shadow-sm disabled:bg-gray-50 disabled:text-gray-400"
                                                                    disabled={user?.role !== 'admin' || item.useTouchCalculation}
                                                                    placeholder="0%"
                                                                />
                                                            </div>
                                                            <div className="flex flex-col gap-1">
                                                                <span className="text-[8px] text-gray-500 uppercase font-black tracking-tighter">MC Per Gram</span>
                                                                <input
                                                                    name="makingCharge"
                                                                    value={item.makingCharge}
                                                                    onChange={(e) => handleGridItemChange(index, e)}
                                                                    className="w-full h-7 border border-gray-200 rounded px-2 focus:ring-1 focus:ring-primary outline-none text-[11px] bg-white font-mono font-bold text-right shadow-sm disabled:bg-gray-50 disabled:text-gray-400"
                                                                    disabled={user?.role !== 'admin' || item.useTouchCalculation}
                                                                    placeholder="0"
                                                                />
                                                            </div>
                                                            <div className="flex flex-col gap-1">
                                                                <span className="text-[8px] text-gray-500 uppercase font-black tracking-tighter">Fixed Piece</span>
                                                                <input
                                                                    name="makingChargeFixed"
                                                                    value={item.makingChargeFixed}
                                                                    onChange={(e) => handleGridItemChange(index, e)}
                                                                    className="w-full h-7 border border-gray-200 rounded px-2 focus:ring-1 focus:ring-primary outline-none text-[11px] bg-white font-mono font-bold text-right shadow-sm disabled:bg-gray-50 disabled:text-gray-400"
                                                                    disabled={user?.role !== 'admin' || item.useTouchCalculation}
                                                                    placeholder="Fixed"
                                                                />
                                                            </div>
                                                            <div className="flex flex-col gap-1">
                                                                <span className="text-[8px] text-gray-500 uppercase font-black tracking-tighter">MRP Rate</span>
                                                                <div className="flex items-center gap-1">
                                                                    <input
                                                                        name="mrpRate"
                                                                        value={item.mrpRate}
                                                                        onChange={(e) => handleGridItemChange(index, e)}
                                                                        className="flex-1 h-7 border border-gray-200 rounded px-2 min-w-0 md:min-w-[60px] focus:ring-1 focus:ring-primary outline-none text-[11px] bg-white font-mono font-bold text-right shadow-sm disabled:bg-gray-50 disabled:text-gray-400"
                                                                        disabled={user?.role !== 'admin' || item.useTouchCalculation}
                                                                        placeholder="0.00"
                                                                    />
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleGridItemChange(index, { target: { name: 'isMrpTaxInclusive', value: !item.isMrpTaxInclusive, type: 'checkbox', checked: !item.isMrpTaxInclusive } })}
                                                                        className={`h-7 px-1 rounded border font-black text-[7px] uppercase transition-all shadow-sm ${item.isMrpTaxInclusive ? 'bg-slate-800 text-white border-slate-900' : 'bg-white text-slate-400 border-gray-200'}`}
                                                                        disabled={user?.role !== 'admin' || item.useTouchCalculation}
                                                                    >
                                                                        {item.isMrpTaxInclusive ? 'Incl' : 'Excl'}
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {/* Column 3: Final Integration & Summary */}
                                                    <div className="space-y-2 flex flex-col">
                                                        <div className="bg-blue-50/50 px-3 py-2 rounded border border-blue-100 shadow-sm flex-1">
                                                            <div className="text-[8px] text-blue-600 font-black uppercase mb-1 border-b border-blue-100 pb-1">3. Valuation Summary</div>
                                                            <div className="space-y-2">
                                                                <div className="flex justify-between items-center bg-teal-50/80 px-2 py-1.5 rounded border border-teal-100">
                                                                    <span className="text-[8px] text-teal-700 uppercase font-black">Final Making Charge</span>
                                                                    <span className="text-gray-900 font-black text-[11px]">₹{Number(item.mcPerGramValue || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                                                                </div>
                                                                <div className="flex justify-between items-center bg-white px-2 py-1.5 rounded border border-blue-100/30">
                                                                    <span className="text-[8px] text-gray-400 uppercase font-black">Line Item Taxable</span>
                                                                    <span className="text-gray-900 font-bold text-[11px]">₹{Number(item.finalAmount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                                                                </div>
                                                            </div>
                                                        </div>
                                                        <div className="bg-primary px-3 py-2 rounded-lg border border-primary shadow-lg text-white">
                                                            <div className="flex flex-col gap-1.5">
                                                                <div className="flex justify-between items-center">
                                                                    <div className="text-[7px] text-white/60 uppercase font-bold">GST ({item.gstRate}%)</div>
                                                                    <div className="text-[9px] font-bold">₹{Number(item.gstAmount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
                                                                </div>
                                                                <div className="border-t border-white/20 pt-1 flex items-center justify-between">
                                                                    <span className="text-[8px] text-white/70 uppercase font-black tracking-widest">Net Total (Incl. GST)</span>
                                                                    <span className="text-[14px] font-black tracking-tight">₹{(Number(item.finalAmount || 0) + Number(item.gstAmount || 0)).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Stones Table Section */}
                                                {item.stones && item.stones.length > 0 && (
                                                    <div className="mt-2 border border-gray-200 rounded overflow-hidden">
                                                        <table className="w-full text-left border-collapse">
                                                            <thead className="bg-slate-200/50 text-slate-500 font-bold uppercase tracking-tighter text-[8px]">
                                                                <tr>
                                                                    <th className="px-2 py-1">Stone</th>
                                                                    <th className="px-2 py-1 text-right">Pcs</th>
                                                                    <th className="px-2 py-1 text-right">Weight</th>
                                                                    <th className="px-2 py-1 text-center">Unit</th>
                                                                    <th className="px-2 py-1 text-right">Rate</th>
                                                                    <th className="px-2 py-1 text-right">Amount</th>
                                                                    <th className="px-2 py-1 text-left">Description</th>
                                                                </tr>
                                                            </thead>
                                                            <tbody className="divide-y divide-slate-100 bg-white text-[9px]">
                                                                {item.stones.map((st, sIndex) => (
                                                                    <tr key={sIndex}>
                                                                        <td className="px-2 py-1 font-bold text-slate-700">{st.stone?.name || 'Stone'}</td>
                                                                        <td className="px-2 py-1 text-right">{st.pieces}</td>
                                                                        <td className="px-2 py-1 text-right">{Number(st.weight).toFixed(3)}</td>
                                                                        <td className="px-2 py-1 text-center text-slate-400 capitalize">{st.unit}</td>
                                                                        <td className="px-2 py-1 text-right">₹{Number(st.rate).toFixed(0)}</td>
                                                                        <td className="px-2 py-1 text-right font-bold text-primary">₹{Number(st.amount).toFixed(0)}</td>
                                                                        <td className="px-2 py-1 text-slate-400 truncate max-w-[100px]">{st.description}</td>
                                                                    </tr>
                                                                ))}
                                                            </tbody>
                                                        </table>
                                                    </div>
                                                )}

                                                {/* Tax Footer */}
                                                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 text-[10px] font-mono border-t border-gray-200 pt-1">
                                                    <div className="flex flex-wrap gap-x-4 gap-y-1 items-center">
                                                        <div className="text-gray-500">
                                                            <span className="uppercase font-bold mr-1">GST ({item.gstRate}%):</span>
                                                            <span className="text-primary font-bold tracking-tight">₹{Number(item.gstAmount || 0).toFixed(2)}</span>
                                                        </div>
                                                        <div className="flex gap-3 text-gray-400 text-[9px] border-l border-gray-200 pl-3">
                                                            {item.isInterState ? (
                                                                <span className="text-primary">IGST: {Number(item.igstAmount || 0).toFixed(2)}</span>
                                                            ) : (
                                                                <>
                                                                    <span>CGST: {Number(item.cgstAmount || 0).toFixed(2)}</span>
                                                                    <span>SGST: {Number(item.sgstAmount || 0).toFixed(2)}</span>
                                                                </>
                                                            )}
                                                        </div>
                                                    </div>
                                                    <div className="text-[8px] sm:text-[9px] text-gray-400 uppercase italic">
                                                        Formula: Metal + Making + Stone ({Number(item.stoneCharge || 0).toFixed(2)})
                                                    </div>
                                                </div>
                                            </div>
                                        </td>
                                    </tr>
                                )}
                            </React.Fragment>
                        ))}

                        {/* Other Charges Rows */}
                        {otherCharges.map((charge, cIndex) => (
                            <tr key={`charge-${cIndex}`} className="bg-indigo-50/20 hover:bg-indigo-50 group border-b border-indigo-100 min-h-[32px] transition-colors italic text-[11px]">
                                <td className="px-2 text-center text-indigo-400 relative">
                                    <button
                                        onClick={() => handleRemoveOtherCharge(cIndex)}
                                        className="hidden group-hover:flex items-center justify-center text-red-500 bg-white shadow-md border border-red-100 w-5 h-5 rounded-full hover:scale-110 transition-transform mx-auto"
                                    >
                                        <FaTrash size={9} />
                                    </button>
                                    <span className="group-hover:hidden">
                                        <FaCog size={10} className="animate-spin-slow" />
                                    </span>
                                </td>
                                <td className="px-2 text-center text-indigo-300 text-[10px] uppercase font-bold">Chg</td>
                                <td className="px-2 py-1">
                                    <div className="flex flex-col gap-0.5">
                                        <span className="font-bold text-indigo-800 text-xs tracking-tight">{charge.name}</span>
                                        <span className="text-[9px] text-indigo-400 font-bold uppercase tracking-tighter">Service / Other Charge</span>
                                    </div>
                                </td>
                                <td className="px-2 text-indigo-400 font-mono text-[10px]">{charge.hsn || '--'}</td>
                                <td className="px-2 text-center text-xs font-bold text-gray-700">{charge.quantity}</td>
                                <td className="px-2 text-right font-mono text-gray-400 text-[10px]">--</td>
                                <td className="px-2 text-right font-mono text-gray-400 text-[10px]">--</td>
                                <td className="px-2 text-right font-mono text-gray-400 text-[10px]">--</td>
                                <td className="px-2 text-right font-mono text-indigo-600 font-bold text-[11px]">{Number(charge.rate).toFixed(0)}</td>
                                <td className="px-2 text-right font-mono text-gray-700 font-bold text-[11px]">
                                    {Number(charge.amount).toFixed(0)}
                                </td>
                                <td className="px-2 text-right font-mono text-indigo-500 font-bold text-[10px]">
                                    {Number(charge.gstAmount).toFixed(0)}
                                </td>
                                <td className="px-2 text-right font-mono text-gray-400 text-[10px]">--</td>
                                <td className="px-2 text-right font-black relative group text-xs text-indigo-900 bg-indigo-50/40">
                                    <span>{Number(charge.total).toFixed(0)}</span>
                                </td>
                            </tr>
                        ))}

                    </tbody >
                </table >
            </div >

            {/* --- FOOTER SECTION --- */}
            <div className="flex-none border-t border-gray-300">
                <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between px-4 py-3 border-b overflow-hidden" style={{ backgroundColor: theme.primaryColor, color: 'white', borderColor: `${theme.primaryColor}20` }}>
                    <div className="flex flex-wrap gap-2 items-center mb-3 lg:mb-0">
                        {/* Weights */}
                        <div className="flex border border-white/20 rounded overflow-hidden h-8">
                            <div className="bg-white/10 px-2 flex items-center border-r border-white/10 text-[9px] sm:text-[10px] font-bold text-white/80 uppercase">Gross</div>
                            <div className="bg-white/5 px-2 flex items-center text-[11px] sm:text-[12px] font-bold text-white min-w-[45px] sm:min-w-[50px] font-mono">{totals.grossWeight.toFixed(3)}</div>
                        </div>
                        <div className="flex border border-white/20 rounded overflow-hidden h-8">
                            <div className="bg-white/10 px-2 flex items-center border-r border-white/10 text-[9px] sm:text-[10px] font-bold text-white/80 uppercase">Net</div>
                            <div className="bg-white/5 px-2 flex items-center text-[11px] sm:text-[12px] font-bold text-white min-w-[45px] sm:min-w-[50px] font-mono">{totals.netWeight.toFixed(3)}</div>
                        </div>
                        <div className="flex border border-white/20 rounded overflow-hidden h-8">
                            <div className="bg-white/10 px-2 flex items-center border-r border-white/10 text-[9px] sm:text-[10px] font-bold text-white/80 uppercase">Stone</div>
                            <div className="bg-white/5 px-2 flex items-center text-[11px] sm:text-[12px] font-bold text-white min-w-[45px] sm:min-w-[50px] font-mono">{totals.stoneWeight.toFixed(3)}</div>
                        </div>
                        <div className="flex border border-white/20 rounded overflow-hidden h-8 border-yellow-400/30">
                            <div className="bg-yellow-400/20 px-2 flex items-center border-r border-yellow-400/20 text-[9px] sm:text-[10px] font-bold text-yellow-100 uppercase">Pure</div>
                            <div className="bg-yellow-400/10 px-2 flex items-center text-[11px] sm:text-[12px] font-black text-white min-w-[45px] sm:min-w-[50px] font-mono">{totals.pureWeight.toFixed(3)}</div>
                        </div>

                        {/* Taxable & GST */}
                        <div className="flex border border-white/20 rounded overflow-hidden h-8">
                            <div className="bg-white/10 px-2 flex items-center border-r border-white/10 text-[9px] sm:text-[10px] font-bold text-white/80 uppercase">Taxable</div>
                            <div className="bg-white/5 px-2 flex items-center text-[11px] sm:text-[12px] font-bold text-white min-w-[80px] sm:min-w-[90px] justify-end font-mono">₹{totals.salesTaxable.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                        </div>

                        {totals.returnTaxable > 0 && (
                            <div className="flex border border-red-300 rounded overflow-hidden h-8">
                                <div className="bg-red-500/30 px-2 flex items-center border-r border-red-300/30 text-[9px] sm:text-[10px] font-bold text-white uppercase">Return</div>
                                <div className="bg-white/10 px-2 flex items-center text-[11px] sm:text-[12px] font-bold text-white min-w-[70px] sm:min-w-[80px] justify-end font-mono">-₹{totals.returnTaxable.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                            </div>
                        )}

                        <div className="flex border border-white/20 rounded overflow-hidden h-8">
                            <div className="bg-white/10 px-2 flex items-center border-r border-white/10 text-[9px] sm:text-[10px] font-bold text-white/80 uppercase">
                                {totals.totalIgst > 0 ? 'IGST' : 'GST'}
                            </div>
                            <div className="bg-white/5 px-2 flex items-center text-[11px] sm:text-[12px] font-bold text-white min-w-[60px] sm:min-w-[70px] justify-end font-mono">
                                ₹{totals.totalTax.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </div>
                        </div>

                        {/* Net Payable - High Contrast */}
                        <div className="flex border border-white/40 rounded overflow-hidden h-8 shadow-lg ring-1 ring-white/20">
                            <div className="bg-white/20 px-2 flex items-center border-r border-white/20 text-[9px] sm:text-[10px] font-bold uppercase text-white">
                                Net
                            </div>
                            <div className="bg-white px-3 flex items-center text-[11px] font-bold font-mono" style={{ color: theme.primaryColor }}>
                                ₹{totals.grandTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </div>
                        </div>
                    </div>

                    <div className="text-right flex flex-col sm:flex-row items-end sm:items-center gap-2 sm:gap-5 border-t border-white/10 pt-2 lg:pt-0 lg:border-t-0">
                        <div className="text-[10px] sm:text-[11px] text-white/60 font-bold uppercase tracking-widest whitespace-nowrap">Net Balance Due</div>
                        <div className="text-xl sm:text-2xl font-bold font-mono leading-none tracking-tight text-white drop-shadow-sm">
                            ₹{totals.netBalance?.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </div>
                    </div>
                </div>
            </div>


            <CustomerModal
                isOpen={isCustomerModalOpen}
                onClose={() => setIsCustomerModalOpen(false)}
                onSuccess={handleCustomerAdded}
            />
            <InvoiceItemsModal
                isOpen={returnModalOpen}
                onClose={() => setReturnModalOpen(false)}
                invoice={fetchedReturnInvoice}
                onAddItems={handleReturnItemsAdd}
            />

            {/* Hidden Print Component */}
            <div className="hidden">
                {printData && company && (
                    <EstimatePrint
                        ref={printRef}
                        data={printData.sale ? printData : {
                            sale: {
                                ...printData.headerData,
                                items: (printData.items || []).map(i => ({
                                    ...i,
                                    name: i.productName,
                                    total: i.finalAmount, // Taxable amount
                                    taxAmount: i.gstAmount,
                                    purity: i.salesTouch
                                })),
                                totalAmount: printData.totals?.grandTotal || 0, // Net Payable
                                subTotal: printData.totals?.totalAmount || 0, // Total Taxable
                                taxAmount: printData.totals?.totalTax || 0,
                                discountAmount: printData.headerData?.discountAmount || 0,
                                roundOffAmount: printData.headerData?.roundOffAmount || 0,
                                paidAmount: printData.headerData?.paidAmount || 0,
                                balanceAmount: (printData.totals?.grandTotal || 0) - (printData.headerData?.paidAmount || 0),
                                invoiceNumber: (printData.headerData?.billSeries || 'MAIN') + '-' + (printData.headerData?.id || 'DRAFT'),
                                saleDate: printData.headerData?.billDate || new Date().toISOString(),
                                salesman: { name: salesmen.find(s => s.id === parseInt(printData.headerData?.salesmanId))?.name || 'ADMIN' }
                            },
                            company
                        }}
                    />
                )}
            </div>
            {/* Image Preview Modal with Lens Zoom */}
            {
                viewingImage && (
                    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => setViewingImage(null)}>
                        <div className="bg-white rounded-xl shadow-2xl p-4 relative max-w-xl w-full overflow-hidden" onClick={e => e.stopPropagation()}>
                            <button
                                onClick={() => setViewingImage(null)}
                                className="absolute top-3 right-3 p-2 bg-gray-100 hover:bg-gray-200 rounded-full transition-colors z-[210] shadow-sm"
                            >
                                <FaTimes size={14} className="text-gray-600" />
                            </button>

                            <div className="flex flex-col gap-4">
                                <div className="flex items-center gap-2 border-b pb-2">
                                    <FaSearchPlus className="text-primary" />
                                    <h3 className="font-bold text-gray-800 text-sm italic uppercase tracking-wider">Lens Zoom Inspector</h3>
                                </div>

                                {/* ZOOM CONTAINER */}
                                <div
                                    className="relative w-full aspect-square bg-gray-50 rounded-lg border overflow-hidden cursor-crosshair group"
                                    onMouseEnter={() => setShowLens(true)}
                                    onMouseLeave={() => setShowLens(false)}
                                    onMouseMove={(e) => {
                                        const { left, top, width, height } = e.currentTarget.getBoundingClientRect();
                                        const x = ((e.clientX - left) / width) * 100;
                                        const y = ((e.clientY - top) / height) * 100;
                                        setZoomPos({ x, y });
                                    }}
                                >
                                    <img
                                        src={getServerUrl(viewingImage)}
                                        alt="Product"
                                        className="w-full h-full object-contain"
                                    />

                                    {/* LENS EFFECT */}
                                    {showLens && (
                                        <div
                                            className="absolute pointer-events-none border-2 border-white/80 rounded-full shadow-2xl"
                                            style={{
                                                width: '180px',
                                                height: '180px',
                                                top: `${zoomPos.y}%`,
                                                left: `${zoomPos.x}%`,
                                                transform: 'translate(-50%, -50%)',
                                                backgroundImage: `url(${getServerUrl(viewingImage)})`,
                                                backgroundSize: '400%',
                                                backgroundPosition: `${zoomPos.x}% ${zoomPos.y}%`,
                                                boxShadow: '0 0 40px rgba(0,0,0,0.5)',
                                                zIndex: 20
                                            }}
                                        />
                                    )}
                                </div>

                                <div className="flex justify-between items-center px-2">
                                    <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">Hover to magnify details</p>
                                    <div className="flex items-center gap-1.5 text-primary">
                                        <FaSearchPlus size={10} />
                                        <span className="text-[10px] font-black">4X ZOOM</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )
            }
            {/* Confirmation Modal */}
            <ConfirmationModal
                isOpen={confirmModal.isOpen}
                onClose={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
                onConfirm={confirmModal.onConfirm}
                title={confirmModal.title}
                message={confirmModal.message}
                variant={confirmModal.variant}
                confirmLabel={confirmModal.confirmLabel}
                cancelLabel="Cancel"
            />
            {
                showOtherChargesModal && (
                    <OtherChargesModal
                        isOpen={showOtherChargesModal}
                        onClose={() => setShowOtherChargesModal(false)}
                        onSave={(charges) => {
                            setOtherCharges(charges);
                            setShowOtherChargesModal(false);
                        }}
                        initialCharges={otherCharges}
                    />
                )
            }

            {showOldGoldModal && (
                <OldGoldModal
                    isOpen={showOldGoldModal}
                    onClose={() => setShowOldGoldModal(false)}
                    initialItems={oldGoldItems}
                    initialMode={oldGoldMode}
                    boardRate={headerData.boardRate}
                    onSave={(items, mode) => {
                        setOldGoldItems(items);
                        setOldGoldMode(mode || 'EXCHANGE');
                        setShowOldGoldModal(false);
                    }}
                />
            )}

            {showBulkItemModal && (
                <BulkItemModal
                    isOpen={showBulkItemModal}
                    onClose={() => setShowBulkItemModal(false)}
                    onAdd={handleAddItem}
                    currentItem={currentItem}
                    setCurrentItem={setCurrentItem}
                    handleCurrentItemChange={handleCurrentItemChange}
                    liveItem={liveItem}
                    stockShortage={stockShortage}
                    productOptions={productOptions}
                    aggregatedStock={aggregatedStock}
                    headerData={headerData}
                />
            )}
        </div >
    );
}
