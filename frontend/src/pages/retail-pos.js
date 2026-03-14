// Forced update to ensure Turbopack picks up changes
import React, { useState, useEffect, useCallback, useMemo, useRef, Fragment } from 'react';
import { Dialog, Transition } from '@headlessui/react';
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
import PlatinumSplitupModal from '@/components/PlatinumSplitupModal';
import {
    FaSave, FaEdit, FaTrash, FaBarcode, FaCalendarAlt, FaSync, FaTimes,
    FaPlus, FaPrint, FaCalculator, FaCog, FaLayerGroup, FaSearch,
    FaChevronDown, FaChevronUp, FaMapMarkerAlt, FaChartLine, FaUserTie,
    FaUserCircle, FaWallet, FaPhone, FaUser, FaTag, FaEye, FaSearchPlus, FaCheckCircle, FaUndo, FaExclamationTriangle, FaGem, FaGlobe, FaExclamationCircle
} from 'react-icons/fa';
import { FiMaximize, FiMinimize, FiSend } from 'react-icons/fi';
import { FaLock, FaUnlock, FaPaperPlane } from 'react-icons/fa';
import { MdRequestQuote } from 'react-icons/md';
import { getSocket } from '../utils/socket';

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
    const { isFullscreen, toggleFullScreen } = useFullScreen();
    const moduleRef = useRef(null);
    const isModuleFullscreen = isFullscreen && !!document.fullscreenElement && document.fullscreenElement === moduleRef.current;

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
    const [metalPrices, setMetalPrices] = useState([]);
    const [headerCollapsed, setHeaderCollapsed] = useState(false);
    const [taxFreeCollapsed, setTaxFreeCollapsed] = useState(false);
    const [branchIntegrations, setBranchIntegrations] = useState([]);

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
        isTaxFree: false,
        touristData: {
            fullName: '',
            nationality: '',
            passportNumber: '',
            passportExpiry: '',
            dateOfBirth: '',
            gender: 'Male',
            email: '',
            phone: ''
        }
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
        platinum: [],
        platinumWeight: 0,
    });
    const [showPlatinumModal, setShowPlatinumModal] = useState(false);

    // Grid Items
    const [items, setItems] = useState([]);

    // Row Expansion State
    const [expandedRows, setExpandedRows] = useState(new Set());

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

    // Refs
    // Live Entry Refs
    const barcodeInputRef = useRef(null);


    // Customer Modal State
    const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);

    // Edit Request ID (for approved edits)
    const [activeRequestId, setActiveRequestId] = useState(null);
    const lastLoadedId = useRef(null);

    const [otherCharges, setOtherCharges] = useState([]);
    const [showOtherChargesModal, setShowOtherChargesModal] = useState(false);
    const [showBulkItemModal, setShowBulkItemModal] = useState(false);
    const [oldGoldItems, setOldGoldItems] = useState([]);
    const [oldGoldMode, setOldGoldMode] = useState('EXCHANGE'); // 'EXCHANGE' | 'CASH'
    const [showOldGoldModal, setShowOldGoldModal] = useState(false);

    const [company, setCompany] = useState(null);
    const [printData, setPrintData] = useState(null);
    const printRef = useRef();
    const [approvedBarcodes, setApprovedBarcodes] = useState([]);
    const [isEditRequestModalOpen, setIsEditRequestModalOpen] = useState(false);
    const [editRequestData, setEditRequestData] = useState({ 
        barcodeNo: '', 
        field: '', 
        index: -1, 
        reason: '', 
        proposedValue: '',
        proposedRate: '',
        proposedMaking: null
    });

    useEffect(() => {
        const socket = getSocket();
        if (socket) {
            const handler = (data) => {
                if (data.status === 'APPROVED') {
                    setApprovedBarcodes(prev => [...prev, data.barcodeNo]);
                    toast.success(`Edit request for ${data.barcodeNo} approved!`);
                }
            };
            socket.on('pos_edit_response', handler);
            return () => socket.off('pos_edit_response', handler);
        }
    }, []);

    const handleRequestEdit = async () => {
        if (!editRequestData.reason.trim()) {
            return toast.warning("Please provide a reason for the edit request");
        }
        
        try {
            await api.post('/new-pos/edit-request/create', {
                barcodeNo: editRequestData.barcodeNo,
                reason: editRequestData.reason,
                proposedRate: editRequestData.proposedRate,
                proposedMaking: editRequestData.proposedMaking
            });
            toast.success("Edit request sent to admin");
            setIsEditRequestModalOpen(false);
        } catch (err) {
            toast.error(err.response?.data?.error || "Failed to send edit request");
        }
    };

    const isGridFieldDisabled = (item, type) => {
        if (user?.role === 'admin') return false;
        if (approvedBarcodes.includes(item.barcodeNo)) return false;
        if (type === 'MAKING' && item.useTouchCalculation) return true;
        return true;
    };

    useEffect(() => {
        if (printData) handlePrint();
    }, [printData]);

    const fetchBranchIntegrations = async (branchId) => {
        try {
            const res = await api.get(`/external-integrations?branchId=${branchId}`);
            setBranchIntegrations(res.data);
        } catch (error) {
            console.error('Error fetching branch integrations:', error);
        }
    };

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

                // Ensure touristData exists even in old drafts
                if (!initialHeader.touristData) {
                    initialHeader.touristData = {
                        fullName: '',
                        nationality: '',
                        passportNumber: '',
                        passportExpiry: '',
                        dateOfBirth: '',
                        gender: 'Male',
                        email: '',
                        phone: ''
                    };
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

                const [custRes, userRes, branchRes, typeRes, prodRes, companyRes, metalRes] = await Promise.all([
                    api.get('/customers?global=true').then(r => { console.log("POS: Customers loaded globally"); return r; }),
                    api.get('/users?role=salesman').then(r => { console.log("POS: Salesmen loaded"); return r; }),
                    api.get('/branches').then(r => { console.log("POS: Branches loaded"); return r; }),
                    api.get('/new-pos/transaction-types').then(r => { console.log("POS: Transaction Types loaded"); return r; }),
                    api.get('/products').then(r => { console.log("POS: Products loaded"); return r; }),
                    api.get('/company').then(r => { console.log("POS: Company loaded"); return r; }),
                    api.get('/metal-prices').then(r => { console.log("POS: Metal Prices loaded"); return r; })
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
                setMetalPrices(metalRes.data || []);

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

        // Get custom formulas if branch has a profile for RETAIL
        const branch = branches.find(b => b.id === parseInt(headerData.branchId));
        const moduleFormulas = branch?.calculationProfile?.formulas?.find(f => f.moduleName === 'RETAIL')?.formulas || null;

        const platinumRate = metalPrices.find(m => m.purity?.toUpperCase().includes('PLATINUM') || m.purity?.toUpperCase() === 'PT950')?.rate || null;
        const purityRate = metalPrices.find(r => r.purity === currentItem.purity)?.rate || null;

        // Use the existing calculator utility
        const calc = calculateLineItemWithFormulas({
            ...currentItem,
            boardRate: sanitizedBoardRate,
            useTouchCalculation: currentItem.useTouchCalculation,
            specificMetalRate: currentItem.productName?.toUpperCase().includes('PLATINUM') ? platinumRate : purityRate,
            platinumRate: platinumRate // Pass for nested platinum if any
        }, headerData.globalGstRate, isInterState, headerData.conv, moduleFormulas);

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
        const moduleFormulas = branch?.calculationProfile?.formulas?.find(f => f.moduleName === 'RETAIL')?.formulas || null;

        setItems(prevItems => prevItems.map(item => {
            if (item.isReturn) return item; // Skip recalculation for returns

            const sanitizedBoardRate = (headerData.boardRate || "0").toString().replace(/,/g, '');

            // Match Purity Rate if available
            const purityRate = metalPrices.find(r => r.purity === item.purity)?.rate;

            const calc = calculateLineItemWithFormulas({
                ...item,
                productTouch: item.productTouch,
                boardRate: sanitizedBoardRate,
                useTouchCalculation: item.useTouchCalculation,
                specificMetalRate: purityRate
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

        setTotals(newTotals);
    }, [items, otherCharges]);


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

    const handleCurrentItemChange = useCallback((e) => {
        const { name, value } = e.target;
        setCurrentItem(prev => ({ ...prev, [name]: value }));
    }, []);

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

    const handleAddItem = useCallback(() => {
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
    }, [liveItem, aggregatedStock, headerData.boardRate, products, headerData.conv, headerData.globalGstRate]);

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

            // Planet Tax Free Validation
            if (headerData.isTaxFree) {
                const { fullName, nationality, passportNumber } = headerData.touristData;
                if (!fullName || !nationality || !passportNumber) {
                    return toast.error("Tourist Full Name, Nationality, and Passport Number are required for Tax Free invoices.");
                }
            }

            const finalStatus = overrideStatus || (headerData.isEstimate ? 'ESTIMATE' : 'DRAFT');

            const oldGoldAmount = oldGoldMode === 'EXCHANGE'
                ? oldGoldItems.reduce((sum, o) => sum + (parseFloat(o.amount) || 0), 0)
                : 0;
            const payload = {
                ...headerData,
                items: items,
                status: finalStatus,
                id: headerData.id, // Include ID for updates
                requestId: activeRequestId, // Mark approval as consumed
                otherCharges: otherCharges.reduce((sum, c) => sum + (parseFloat(c.total) || 0), 0),
                otherChargeDetails: otherCharges,
                oldGoldAmount,
                oldGoldMode,
                oldGoldData: oldGoldItems.length > 0 ? oldGoldItems : null
            };

            const res = await api.post('/new-pos/sales', payload);
            const sale = res.data;

            // HANDLE PLANET TAX FREE
            let planetRef = null;
            if (headerData.isTaxFree && finalStatus !== 'ESTIMATE') {
                try {
                    // 1. Upsert Tourist
                    const touristRes = await api.post('/planet/tourists', headerData.touristData);
                    const touristId = touristRes.data.id;

                    // 2. Create Tax Free Transaction
                    const taxFreeRes = await api.post('/planet/create-taxfree', {
                        invoiceId: sale.id,
                        touristId: touristId,
                        totalAmount: totals.grandTotal
                    });

                    // 3. Submit to Planet (Auto-submit for now to get reference)
                    const submitRes = await api.post(`/planet/submit/${taxFreeRes.data.id}`);
                    planetRef = submitRes.data.reference;
                    
                    toast.success(`Tax Free Transaction Registered! Ref: ${planetRef}`);
                } catch (taxErr) {
                    console.error("Tax Free Error:", taxErr);
                    toast.warning("Sale saved, but Tax Free registration failed. You can retry from the dashboard.");
                }
            }

            const successMsg = finalStatus === 'APPROVED'
                ? `Sale Approved! Sent to Cash Counter. Ref: ${sale.invoiceNumber}`
                : (finalStatus === 'COMPLETED'
                    ? `Sale Completed! Ref: ${sale.invoiceNumber}`
                    : `Draft Saved! Ref: ${sale.invoiceNumber}`);

            toast.success(successMsg);

            // Trigger Print
            setPrintData({ sale: { ...sale, planetReference: planetRef }, company });

            // Clear Draft
            setOldGoldItems([]);
            setOldGoldMode('EXCHANGE');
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
                isTaxFree: false,
                touristData: {
                    fullName: '',
                    nationality: '',
                    passportNumber: '',
                    passportExpiry: '',
                    dateOfBirth: '',
                    gender: 'Male',
                    email: '',
                    phone: ''
                },
                id: null // Reset ID
            }));
            lastLoadedId.current = null;
        } catch (error) {
            console.error('POS Save Error:', error.response?.data || error.message);
            const errMsg = error.response?.data?.error || error.response?.data?.message || error.message || "Save Failed";
            toast.error(errMsg);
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
        <div 
            ref={moduleRef}
            className={`flex flex-col ${isModuleFullscreen ? 'h-screen p-0 m-0 rounded-none border-0' : 'h-[calc(100vh-245px)] px-4 sm:px-6'} bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden transition-all duration-300`}
        >
            <Head>
                <title>Retail POS | {theme.companyProfile?.companyName || 'Jewellery ERP'}</title>
            </Head>

            {/* --- HEADER SECTION --- */}
            <div className={`flex-none bg-white border-b border-gray-200 transition-all duration-300 ease-in-out ${headerCollapsed ? 'h-auto' : ''}`}>
                {/* Header Actions / Toggle */}
                <div className="flex items-center justify-between px-3 py-1 bg-gray-100/50 border-b border-gray-200">
                    <div className="flex items-center gap-4">
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Transaction Details</span>
                        {headerCollapsed && headerData.customerName && (
                                                    <div className="flex items-center gap-1">
                                                        <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: theme.primaryColor, ringColor: `${theme.primaryColor}33`, ringWidth: '2px' }}></span>
                                                        <span className="text-[11px] font-black truncate max-w-[200px]" style={{ color: theme.primaryColor }}>{headerData.customerName}</span>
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
                            className={`p-1.5 rounded-lg transition-all flex items-center gap-2 border shadow-sm hover:shadow-md ${isModuleFullscreen ? 'bg-amber-50 text-amber-600 border-amber-200' : 'text-gray-400 hover:bg-white hover:text-primary border-transparent hover:border-gray-200'}`}
                            title={isModuleFullscreen ? "Exit Module Full Screen" : "Module Full Screen"}
                        >
                            {isModuleFullscreen ? <FiMinimize size={14} className="animate-pulse" /> : <FiMaximize size={14} />}
                            <span className="text-[10px] font-bold uppercase tracking-tighter">{isModuleFullscreen ? 'Exit Focus' : 'Focus'}</span>
                        </button>
                        <div className="w-[1px] h-4 bg-gray-200 mx-1"></div>
                        <button
                            onClick={() => setHeaderCollapsed(!headerCollapsed)}
                            className="text-gray-400 p-1 rounded hover:bg-white transition-all transform duration-300"
                            onMouseEnter={e => e.target.style.color = theme.primaryColor}
                            onMouseLeave={e => e.target.style.color = '#9ca3af'}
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
                        <div className="col-span-12 grid grid-cols-1 sm:grid-cols-12 gap-3 bg-white p-3 rounded-lg border border-gray-200 shadow-sm">
                            <div className="col-span-12 sm:col-span-3">
                                <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider flex items-center gap-1.5 mb-1">
                                    <FaLayerGroup style={{ color: `${theme.primaryColor}b3` }} /> Voucher Type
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
                                    <FaBarcode style={{ color: `${theme.primaryColor}b3` }} /> No.
                                </label>
                                <div className="border rounded px-2 h-8 flex items-center text-[11px] font-bold font-mono justify-center sm:justify-start"
                                     style={{ backgroundColor: `${theme.primaryColor}1a`, borderColor: `${theme.primaryColor}33`, color: theme.primaryColor }}>
                                    {headerData.billSeries ? `${headerData.billSeries}/271` : '271'}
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
                                    <span className="flex items-center gap-1.5"><FaUserCircle style={{ color: `${theme.primaryColor}b3` }} /> Party Account</span>
                                    <button 
                                        onClick={() => setIsCustomerModalOpen(true)} 
                                        className="hover:opacity-80 text-[9px] font-bold tracking-tight bg-white px-1.5 py-0.5 rounded border shadow-xs transition-all"
                                        style={{ color: theme.primaryColor, borderColor: `${theme.primaryColor}33` }}
                                    >+ NEW</button>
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
                                            <div className="flex-none w-8 h-8 md:w-10 md:h-10 rounded-full text-white flex items-center justify-center font-bold text-sm md:text-lg shadow-md border-2 border-white ring-2"
                                                 style={{ backgroundColor: theme.primaryColor, ringColor: `${theme.primaryColor}1a` }}>
                                                {cust?.name?.[0]?.toUpperCase() || 'C'}
                                            </div>

                                            {/* Details Grid */}
                                            <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-x-4 gap-y-1">
                                                <div className="col-span-1 sm:col-span-2">
                                                    <div className="text-[11px] font-black truncate leading-tight flex items-center gap-1" style={{ color: theme.primaryColor }}>
                                                        {cust?.name} <span className="text-[8px] px-1.5 py-0.5 rounded-full font-bold uppercase tracking-tighter" style={{ backgroundColor: `${theme.primaryColor}1a`, color: theme.primaryColor }}>{cust?.partyType || 'B2C'}</span>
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
                                                    <div className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded border" style={{ color: theme.primaryColor, backgroundColor: `${theme.primaryColor}1a`, borderColor: `${theme.primaryColor}33` }}>{cust.gstin}</div>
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

                            {/* PLANET TAX FREE SECTION */}
                            {(() => {
                                const currentBranch = branches.find(b => b.id.toString() === headerData.branchId?.toString());
                                const planetIntegration = branchIntegrations.find(i => i.provider === 'planetpayment');
                                const isPlanetEnabled = planetIntegration ? planetIntegration.isActive : (currentBranch?.planetTaxEnabled === true || currentBranch?.planetTaxEnabled === 'true');
                                
                                if (!isPlanetEnabled) return null;
                                
                                return (
                                    <div className="col-span-12">
                                        <div 
                                            className={`flex flex-col border-2 transition-all duration-300 rounded-xl overflow-hidden ${headerData.isTaxFree ? 'shadow-md' : 'border-gray-100 bg-gray-50/50'}`}
                                            style={headerData.isTaxFree ? { borderColor: theme.primaryColor, backgroundColor: `${theme.primaryColor}0d` } : {}}
                                        >
                                            <div className="flex items-center justify-between px-4 py-2 border-b border-inherit">
                                                <div className="flex items-center gap-3">
                                                    <div 
                                                        className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${headerData.isTaxFree ? 'text-white scale-110 shadow-lg' : 'bg-gray-200 text-gray-400'}`}
                                                        style={headerData.isTaxFree ? { backgroundColor: theme.primaryColor } : {}}
                                                    >
                                                        <FaGlobe size={16} />
                                                    </div>
                                                    <div>
                                                        <h3 
                                                            className={`text-[11px] font-black uppercase tracking-wider ${headerData.isTaxFree ? '' : 'text-gray-500'}`}
                                                            style={headerData.isTaxFree ? { color: theme.primaryColor } : {}}
                                                        >
                                                            Planet Tax Free (Tourist Refund)</h3>
                                                        <p className="text-[9px] text-gray-400 font-medium">Capture tourist details for UAE VAT refund registration</p>
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    {headerData.isTaxFree && (
                                                        <button
                                                            onClick={() => setTaxFreeCollapsed(!taxFreeCollapsed)}
                                                            className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-gray-100 transition-all active:scale-90"
                                                            title={taxFreeCollapsed ? "Expand Details" : "Collapse Details"}
                                                        >
                                                            <FaChevronDown size={14} className={`transition-transform duration-300 ${taxFreeCollapsed ? '' : 'rotate-180'}`} style={{ color: theme.primaryColor }} />
                                                        </button>
                                                    )}
                                                    <label className="relative inline-flex items-center cursor-pointer group">
                                                    <input
                                                        type="checkbox"
                                                        className="sr-only peer"
                                                        checked={headerData.isTaxFree}
                                                        onChange={(e) => setHeaderData({ ...headerData, isTaxFree: e.target.checked })}
                                                    />
                                                    <div className={`w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all`} style={headerData.isTaxFree ? { backgroundColor: theme.primaryColor } : {}}></div>
                                                </label>
                                                </div>
                                            </div>

                                            {headerData.isTaxFree && (!headerData.touristData?.fullName || !headerData.touristData?.nationality || !headerData.touristData?.passportNumber) && (
                                                <div className="mx-4 mt-2 p-2 bg-red-50 border border-red-100 rounded-lg flex items-center gap-2 text-red-600 animate-in fade-in slide-in-from-top-1 duration-300">
                                                    <FaExclamationCircle size={14} className="flex-none text-red-500" />
                                                    <span className="text-[10px] font-bold">Tourist Full Name, Nationality, and Passport Number are required for Tax Free invoices.</span>
                                                </div>
                                            )}

                                            <div className={`transition-all duration-300 overflow-hidden ${headerData.isTaxFree && !taxFreeCollapsed ? 'max-h-[1000px] opacity-100' : 'max-h-0 opacity-0'}`} style={{ maxHeight: headerData.isTaxFree && !taxFreeCollapsed ? '1000px' : '0px' }}>
                                                <div className="p-4 grid grid-cols-1 md:grid-cols-4 gap-4">
                                                    <div className="space-y-1">
                                                        <label className="text-[9px] font-black uppercase" style={{ color: theme.primaryColor }}>Full Name as in Passport</label>
                                                        <input
                                                            type="text"
                                                            className="w-full bg-white border rounded-lg px-3 h-9 text-xs outline-none transition-all"
                                                            style={{ borderColor: `${theme.primaryColor}33` }}
                                                            onFocus={(e) => { e.target.style.borderColor = theme.primaryColor; e.target.style.ring = `2px ${theme.primaryColor}33`; }}
                                                            onBlur={(e) => { e.target.style.borderColor = `${theme.primaryColor}33`; e.target.style.ring = 'none'; }}
                                                            placeholder="Full Name"
                                                            value={headerData.touristData?.fullName || ''}
                                                            onChange={(e) => setHeaderData({ ...headerData, touristData: { ...headerData.touristData, fullName: e.target.value } })}
                                                        />
                                                    </div>
                                                    <div className="space-y-1">
                                                        <label className="text-[9px] font-black text-primary uppercase">Nationality</label>
                                                        <input
                                                            type="text"
                                                            className="w-full bg-white border border-primary/20 rounded-lg px-3 h-9 text-xs focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                                                            placeholder="Nationality"
                                                            value={headerData.touristData?.nationality || ''}
                                                            onChange={(e) => setHeaderData({ ...headerData, touristData: { ...headerData.touristData, nationality: e.target.value } })}
                                                        />
                                                    </div>
                                                    <div className="space-y-1">
                                                        <label className="text-[9px] font-black text-primary uppercase">Passport Number</label>
                                                        <input
                                                            type="text"
                                                            className="w-full bg-white border border-primary/20 rounded-lg px-3 h-9 text-xs focus:ring-2 focus:ring-primary/20 font-mono font-bold tracking-tight outline-none transition-all"
                                                            placeholder="Passport #"
                                                            value={headerData.touristData?.passportNumber || ''}
                                                            onChange={(e) => setHeaderData({ ...headerData, touristData: { ...headerData.touristData, passportNumber: e.target.value } })}
                                                        />
                                                    </div>
                                                    <div className="space-y-1">
                                                        <label className="text-[9px] font-black text-primary uppercase">Passport Expiry</label>
                                                        <input
                                                            type="date"
                                                            className="w-full bg-white border border-primary/20 rounded-lg px-3 h-9 text-xs focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                                                            value={headerData.touristData?.passportExpiry || ''}
                                                            onChange={(e) => setHeaderData({ ...headerData, touristData: { ...headerData.touristData, passportExpiry: e.target.value } })}
                                                        />
                                                    </div>
                                                    <div className="space-y-1">
                                                        <label className="text-[9px] font-black text-primary uppercase">Date of Birth</label>
                                                        <input
                                                            type="date"
                                                            className="w-full bg-white border border-primary/20 rounded-lg px-3 h-9 text-xs focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                                                            value={headerData.touristData?.dateOfBirth || ''}
                                                            onChange={(e) => setHeaderData({ ...headerData, touristData: { ...headerData.touristData, dateOfBirth: e.target.value } })}
                                                        />
                                                    </div>
                                                    <div className="space-y-1">
                                                        <label className="text-[9px] font-black text-primary uppercase">Gender</label>
                                                        <select
                                                            className="w-full bg-white border border-primary/20 rounded-lg px-3 h-9 text-xs focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                                                            value={headerData.touristData?.gender || 'Male'}
                                                            onChange={(e) => setHeaderData({ ...headerData, touristData: { ...headerData.touristData, gender: e.target.value } })}
                                                        >
                                                            <option>Male</option>
                                                            <option>Female</option>
                                                            <option>Other</option>
                                                        </select>
                                                    </div>
                                                    <div className="space-y-1">
                                                        <label className="text-[9px] font-black text-primary uppercase">Email (Optional)</label>
                                                        <input
                                                            type="email"
                                                            className="w-full bg-white border border-primary/20 rounded-lg px-3 h-9 text-xs focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                                                            placeholder="email@example.com"
                                                            value={headerData.touristData?.email || ''}
                                                            onChange={(e) => setHeaderData({ ...headerData, touristData: { ...headerData.touristData, email: e.target.value } })}
                                                        />
                                                    </div>
                                                    <div className="space-y-1">
                                                        <label className="text-[9px] font-black text-primary uppercase">Local/International Phone</label>
                                                        <input
                                                            type="tel"
                                                            className="w-full bg-white border border-primary/20 rounded-lg px-3 h-9 text-xs focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                                                            placeholder="Phone Number"
                                                            value={headerData.touristData?.phone || ''}
                                                            onChange={(e) => setHeaderData({ ...headerData, touristData: { ...headerData.touristData, phone: e.target.value } })}
                                                        />
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                );
                            })()}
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
                        className="w-full border border-gray-300 rounded pl-8 pr-2 h-8 sm:h-7 text-xs outline-none transition-all"
                        onFocus={(e) => { e.target.style.borderColor = theme.primaryColor; e.target.style.ring = `1px ${theme.primaryColor}`; }}
                        onBlur={(e) => { e.target.style.borderColor = '#d1d5db'; e.target.style.ring = 'none'; }}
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
                        <FaGem size={11} /> OLD GOLD{oldGoldItems.length > 0 ? ` (₹${oldGoldItems.reduce((s,o) => s + parseFloat(o.amount||0),0).toFixed(0)})` : ''}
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
                            className="px-4 h-7 rounded font-bold flex items-center gap-2 text-xs transition-colors shadow-sm"
                            style={{ backgroundColor: theme.primaryColor, color: 'white' }}
                            onMouseEnter={e => e.target.style.opacity = '0.9'}
                            onMouseLeave={e => e.target.style.opacity = '1'}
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
                        className="px-4 h-7 rounded font-bold flex items-center gap-2 text-xs transition-colors shadow-sm"
                        style={{ backgroundColor: theme.primaryColor, color: 'white' }}
                        onMouseEnter={e => e.target.style.opacity = '0.9'}
                        onMouseLeave={e => e.target.style.opacity = '1'}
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
                            <th className="px-2 border-r border-gray-200 w-28 text-center font-semibold text-[11px]">Price Spec</th>
                            <th className="px-2 border-r border-gray-200 w-16 text-right font-semibold text-[11px]">Stone Chg</th>
                            <th className="px-2 border-r border-gray-200 w-20 text-right font-semibold text-[11px]">N.Wt</th>
                            <th className="px-2 border-r border-gray-200 w-20 text-right font-semibold text-[11px]">Taxable</th>
                            <th className="px-2 border-r border-gray-200 w-16 text-right font-semibold text-[11px]">GST</th>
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
                            <td colSpan={12} className="py-2 px-4">
                                <div className="flex items-center gap-2" style={{ color: theme.primaryColor }}>
                                    <span className="text-lg font-black">+</span>
                                    <span className="text-[11px] font-black uppercase tracking-widest">Add Item</span>
                                    <span className="ml-auto text-[10px] font-bold opacity-60">Click to open item entry</span>
                                </div>
                            </td>
                        </tr>
                        {items.map((item, index) => (
                            <React.Fragment key={index}>
                                <tr className="group border-b border-gray-100 min-h-[32px] transition-colors"
                                    style={{ hover: { backgroundColor: `${theme.primaryColor}0d` } }}
                                >
                                    <td className="px-1 text-center group/btn relative">
                                        <div className="flex items-center justify-center gap-1">
                                            <button
                                                onClick={() => handleRemoveItem(index)}
                                                className="text-red-400 hover:text-red-600 transition-colors p-1"
                                                title="Remove Item"
                                            >
                                                <FaTrash size={10} />
                                            </button>
                                            <div className="cursor-pointer text-gray-400 transition-colors" style={{ hover: { color: theme.primaryColor } }} onClick={() => toggleRow(index)}>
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
                                                        className="text-white shadow-sm transition-all p-1 rounded-full flex-shrink-0"
                                                        style={{ backgroundColor: theme.primaryColor }}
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
                                                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide border pointer-events-none"
                                                              style={{ backgroundColor: `${theme.primaryColor}1a`, color: theme.primaryColor, borderColor: `${theme.primaryColor}33` }}>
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
                                    <td className="px-2 text-right font-mono text-[10px] bg-slate-50/50">
                                        <div className="flex flex-col items-center leading-tight">
                                            <span className="font-bold text-primary truncate max-w-[100px]">{item.modelMakingSpec || '-'}</span>
                                        </div>
                                    </td>
                                    <td className="px-2 text-right font-mono font-bold text-orange-600 text-[11px]">
                                        {Number(item.stoneCharge || 0).toFixed(0)}
                                    </td>
                                    <td className="px-2 text-right font-mono font-bold text-gray-700 text-xs">
                                        {Number(item.netWeight).toFixed(3)}
                                    </td>
                                    <td className="px-2 text-right font-mono text-gray-800 text-[11px] font-semibold">
                                        {parseSafe(item.finalAmount).toFixed(0)}
                                    </td>
                                    <td className="px-2 text-right font-mono text-gray-500 text-[10px]">
                                        {parseSafe(item.gstAmount).toFixed(0)}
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
                                                            className="w-12 h-4 border border-gray-300 rounded text-right px-1 outline-none"
                                                            onFocus={(e) => { e.target.style.borderColor = theme.primaryColor; e.target.style.ring = `1px ${theme.primaryColor}`; }}
                                                            onBlur={(e) => { e.target.style.borderColor = '#d1d5db'; e.target.style.ring = 'none'; }}
                                                            disabled={user?.role !== 'admin'}
                                                        />
                                                    </div>
                                                    <div className="flex gap-1.5 border-l border-gray-200 pl-3">
                                                        <span className="text-gray-400 uppercase font-bold">St.Amt:</span>
                                                        <input
                                                            name="stoneCharge"
                                                            value={item.stoneCharge}
                                                            onChange={(e) => handleGridItemChange(index, e)}
                                                            className="w-14 h-4 border border-gray-300 rounded text-right px-1 outline-none transition-all"
                                                            onFocus={(e) => { e.target.style.borderColor = theme.primaryColor; e.target.style.ring = `1px ${theme.primaryColor}`; }}
                                                            onBlur={(e) => { e.target.style.borderColor = '#d1d5db'; e.target.style.ring = 'none'; }}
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
                                                        <div className="grid grid-cols-2 gap-3">
                                                            <div className="bg-green-50 px-3 py-2 rounded-xl border border-green-200/50 shadow-sm transition-all hover:bg-green-100/50">
                                                                <div className="text-[9px] text-green-700 uppercase font-black mb-1 flex items-center gap-1.5">
                                                                    <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"></div>
                                                                    Metal Rate (Tch: {item.productTouch})
                                                                </div>
                                                                <div className="flex items-center justify-between">
                                                                    <div className="text-gray-900 font-bold text-xs">₹{Number(item.metalRate || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
                                                                    {user?.role !== 'admin' && !approvedBarcodes.includes(item.barcodeNo) && (
                                                                        <button
                                                                            onClick={() => {
                                                                                setEditRequestData({ 
                                                                                    barcodeNo: item.barcodeNo, 
                                                                                    field: 'Metal Rate', 
                                                                                    index, 
                                                                                    reason: '', 
                                                                                    proposedRate: item.metalRate,
                                                                                    proposedMaking: null
                                                                                });
                                                                                setIsEditRequestModalOpen(true);
                                                                            }}
                                                                            className="p-1 rounded-md border border-green-200 bg-white text-green-400 hover:text-primary transition-all shadow-sm"
                                                                            title="Request rate edit"
                                                                        >
                                                                            <FaLock size={10} />
                                                                        </button>
                                                                    )}
                                                                    {approvedBarcodes.includes(item.barcodeNo) && (
                                                                        <div className="p-1 text-green-600" title="Unlocked">
                                                                            <FaUnlock size={10} />
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            </div>
                                                            <div className="px-3 py-2 rounded-xl border transition-all shadow-sm hover:brightness-105"
                                                                 style={{ backgroundColor: `${theme.primaryColor}1a`, borderColor: `${theme.primaryColor}33` }}>
                                                                <div className="text-[9px] uppercase font-black mb-1 flex items-center gap-1.5" style={{ color: theme.primaryColor }}>
                                                                    <div className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce"></div>
                                                                    Metal Total Value
                                                                </div>
                                                                <div className="text-gray-950 font-black text-xs">₹{Number(item.metalValue || (item.metalRate * item.netWeight)).toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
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
                                                    <div className="space-y-3 p-3 rounded-2xl border shadow-sm flex flex-col transition-all"
                                                         style={{ backgroundColor: `${theme.primaryColor}08`, borderColor: `${theme.primaryColor}15` }}>
                                                        <div className="flex items-center justify-between border-b pb-2 mb-1"
                                                             style={{ borderBottomColor: `${theme.primaryColor}20` }}>
                                                            <div className="text-[10px] font-black uppercase tracking-widest flex items-center gap-2"
                                                                 style={{ color: theme.primaryColor }}>
                                                                <div className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: theme.primaryColor }}></div>
                                                                2. Making Details
                                                            </div>
                                                            <div className="text-[7px] px-2 py-0.5 rounded-full font-bold border uppercase"
                                                                 style={{ backgroundColor: `${theme.primaryColor}1a`, color: theme.primaryColor, borderColor: `${theme.primaryColor}30` }}>
                                                                {item.useTouchCalculation ? 'Touch based' : (parseFloat(item.mrpRate) > 0 ? 'MRP Mode' : 'Standard')}
                                                            </div>
                                                        </div>
                                                        <div className="grid grid-cols-2 gap-3 flex-1 px-1">
                                                            <div className="flex flex-col gap-1.5">
                                                                <span className="text-[8px] text-gray-500 uppercase font-black tracking-tight" style={{ color: `${theme.primaryColor}99` }}>Making %</span>
                                                                <div className="relative group flex items-center gap-2">
                                                                    <input
                                                                        name="makingChargePercent"
                                                                        value={item.makingChargePercent}
                                                                        onChange={(e) => handleGridItemChange(index, e)}
                                                                        className="flex-1 h-8 border border-gray-200 rounded-lg px-3 min-w-0 outline-none text-[12px] bg-white font-mono font-bold text-right shadow-inner transition-all disabled:bg-gray-50 disabled:text-gray-400"
                                                                        style={{ focusRingColor: `${theme.primaryColor}40` }}
                                                                        onFocus={(e) => { e.target.style.borderColor = theme.primaryColor; e.target.style.boxShadow = `0 0 0 2px ${theme.primaryColor}20`; }}
                                                                        onBlur={(e) => { e.target.style.borderColor = '#e5e7eb'; e.target.style.boxShadow = 'none'; }}
                                                                        disabled={isGridFieldDisabled(item, 'MAKING')}
                                                                        placeholder="0%"
                                                                    />
                                                                    {user?.role !== 'admin' && !approvedBarcodes.includes(item.barcodeNo) && !item.useTouchCalculation && (
                                                                        <button
                                                                            onClick={() => {
                                                                                setEditRequestData({ 
                                                                                    barcodeNo: item.barcodeNo, 
                                                                                    field: 'Making Details', 
                                                                                    index, 
                                                                                    reason: '', 
                                                                                    proposedRate: null,
                                                                                    proposedMaking: {
                                                                                        makingChargePercent: item.makingChargePercent,
                                                                                        makingCharge: item.makingCharge,
                                                                                        makingChargeFixed: item.makingChargeFixed
                                                                                    }
                                                                                });
                                                                                setIsEditRequestModalOpen(true);
                                                                            }}
                                                                            className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-400 hover:text-primary hover:border-primary transition-all shadow-sm"
                                                                            title="Request making edit"
                                                                        >
                                                                            <FaLock size={12} />
                                                                        </button>
                                                                    )}
                                                                    {approvedBarcodes.includes(item.barcodeNo) && (
                                                                        <div className="p-1.5 text-green-600" title="Unlocked">
                                                                            <FaUnlock size={12} />
                                                                        </div>
                                                                    )}
                                                                    <div className="absolute left-2 top-1/2 -translate-y-1/2 w-1 h-3 rounded-full transition-colors"
                                                                         style={{ backgroundColor: `${theme.primaryColor}30` }}></div>
                                                                </div>
                                                            </div>
                                                            <div className="flex flex-col gap-1.5">
                                                                <span className="text-[8px] text-gray-500 uppercase font-black tracking-tight" style={{ color: `${theme.primaryColor}99` }}>MC Per Gram</span>
                                                                <div className="relative group">
                                                                    <input
                                                                        name="makingCharge"
                                                                        value={item.makingCharge}
                                                                        onChange={(e) => handleGridItemChange(index, e)}
                                                                        className="w-full h-8 border border-gray-200 rounded-lg px-3 outline-none text-[12px] bg-white font-mono font-bold text-right shadow-inner transition-all disabled:bg-gray-50 disabled:text-gray-400"
                                                                        onFocus={(e) => { e.target.style.borderColor = theme.primaryColor; e.target.style.boxShadow = `0 0 0 2px ${theme.primaryColor}20`; }}
                                                                        onBlur={(e) => { e.target.style.borderColor = '#e5e7eb'; e.target.style.boxShadow = 'none'; }}
                                                                        disabled={isGridFieldDisabled(item, 'MAKING')}
                                                                        placeholder="0"
                                                                    />
                                                                    <div className="absolute left-2 top-1/2 -translate-y-1/2 w-1 h-3 rounded-full transition-colors"
                                                                         style={{ backgroundColor: `${theme.primaryColor}30` }}></div>
                                                                </div>
                                                            </div>
                                                            <div className="flex flex-col gap-1.5">
                                                                <span className="text-[8px] text-gray-500 uppercase font-black tracking-tight" style={{ color: `${theme.primaryColor}99` }}>Fixed Piece</span>
                                                                <div className="relative group">
                                                                    <input
                                                                        name="makingChargeFixed"
                                                                        value={item.makingChargeFixed}
                                                                        onChange={(e) => handleGridItemChange(index, e)}
                                                                        className="w-full h-8 border border-gray-200 rounded-lg px-3 outline-none text-[12px] bg-white font-mono font-bold text-right shadow-inner transition-all disabled:bg-gray-50 disabled:text-gray-400"
                                                                        onFocus={(e) => { e.target.style.borderColor = theme.primaryColor; e.target.style.boxShadow = `0 0 0 2px ${theme.primaryColor}20`; }}
                                                                        onBlur={(e) => { e.target.style.borderColor = '#e5e7eb'; e.target.style.boxShadow = 'none'; }}
                                                                        disabled={isGridFieldDisabled(item, 'MAKING')}
                                                                        placeholder="Fixed"
                                                                    />
                                                                    <div className="absolute left-2 top-1/2 -translate-y-1/2 w-1 h-3 rounded-full transition-colors"
                                                                         style={{ backgroundColor: `${theme.primaryColor}30` }}></div>
                                                                </div>
                                                            </div>
                                                            <div className="flex flex-col gap-1.5">
                                                                <span className="text-[8px] text-gray-500 uppercase font-black tracking-tight" style={{ color: `${theme.primaryColor}99` }}>MRP Rate</span>
                                                                <div className="flex items-center gap-1.5 group relative">
                                                                    <input
                                                                        name="mrpRate"
                                                                        value={item.mrpRate}
                                                                        onChange={(e) => handleGridItemChange(index, e)}
                                                                        className="flex-1 h-8 border border-gray-200 rounded-lg px-3 min-w-0 outline-none text-[12px] bg-white font-mono font-bold text-right shadow-inner transition-all disabled:bg-gray-50 disabled:text-gray-400"
                                                                        onFocus={(e) => { e.target.style.borderColor = theme.primaryColor; e.target.style.boxShadow = `0 0 0 2px ${theme.primaryColor}20`; }}
                                                                        onBlur={(e) => { e.target.style.borderColor = '#e5e7eb'; e.target.style.boxShadow = 'none'; }}
                                                                        disabled={isGridFieldDisabled(item, 'MAKING')}
                                                                        placeholder="0.00"
                                                                    />
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleGridItemChange(index, { target: { name: 'isMrpTaxInclusive', value: !item.isMrpTaxInclusive, type: 'checkbox', checked: !item.isMrpTaxInclusive } })}
                                                                        className={`h-8 px-2 rounded-lg border font-black text-[8px] uppercase transition-all shadow-sm ${item.isMrpTaxInclusive ? 'text-white' : 'bg-white text-slate-400 border-gray-200 hover:bg-slate-50'}`}
                                                                        style={item.isMrpTaxInclusive ? { backgroundColor: theme.primaryColor, borderColor: theme.primaryColor } : {}}
                                                                        disabled={isGridFieldDisabled(item, 'MAKING')}
                                                                    >
                                                                        {item.isMrpTaxInclusive ? 'Incl' : 'Excl'}
                                                                    </button>
                                                                    <div className="absolute left-2 top-1/2 -translate-y-1/2 w-0.5 h-3 rounded-full transition-colors"
                                                                         style={{ backgroundColor: `${theme.primaryColor}30` }}></div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {/* Column 3: Final Integration & Summary */}
                                                    <div className="space-y-3 flex flex-col">
                                                        <div className="bg-blue-50/50 px-3 py-3 rounded-2xl border border-blue-100 shadow-sm flex-1 flex flex-col">
                                                            <div className="text-[10px] text-blue-600 font-black uppercase mb-2 border-b border-blue-100/50 pb-2 flex items-center gap-2">
                                                                <div className="w-2 h-2 rounded-full bg-blue-400"></div>
                                                                3. Summary
                                                            </div>
                                                            <div className="space-y-2.5 flex-1">
                                                                <div className="flex justify-between items-center bg-teal-50/80 px-3 py-2 rounded-xl border border-teal-100/50 shadow-sm transition-all hover:bg-teal-100/50">
                                                                    <span className="text-[8px] text-teal-700 uppercase font-black">Final MC Value</span>
                                                                    <span className="text-gray-900 font-black text-xs">₹{Number(item.mcPerGramValue || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                                                                </div>
                                                                <div className="flex justify-between items-center bg-white px-3 py-2 rounded-xl border border-blue-100/30 shadow-sm">
                                                                    <span className="text-[8px] text-gray-400 uppercase font-black">Net Taxable</span>
                                                                    <span className="text-gray-900 font-bold text-xs">₹{Number(item.finalAmount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                                                                </div>
                                                            </div>
                                                        </div>
                                                        <div className="px-4 py-3 rounded-2xl shadow-xl text-white transform hover:scale-[1.02] transition-all" style={{ backgroundColor: theme.primaryColor, borderColor: theme.primaryColor, borderStyle: 'solid', borderWidth: '1px' }}>
                                                            <div className="flex flex-col gap-2">
                                                                <div className="flex justify-between items-center">
                                                                    <div className="text-[8px] text-white/70 uppercase font-bold flex items-center gap-1.5">
                                                                        <div className="w-1.5 h-1.5 rounded-full bg-white/40"></div>
                                                                        GST ({item.gstRate}%)
                                                                    </div>
                                                                    <div className="text-[10px] font-bold">₹{Number(item.gstAmount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
                                                                </div>
                                                                <div className="border-t border-white/20 pt-2 flex items-center justify-between">
                                                                    <span className="text-[9px] text-white font-black uppercase tracking-[0.1em]">Grand Total</span>
                                                                    <span className="text-[16px] font-black tracking-tight drop-shadow-sm">₹{(Number(item.finalAmount || 0) + Number(item.gstAmount || 0)).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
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
                                                                        <td className="px-2 py-1 text-right font-bold" style={{ color: theme.primaryColor }}>₹{Number(st.amount).toFixed(0)}</td>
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
                                                            <span className="font-bold tracking-tight" style={{ color: theme.primaryColor }}>₹{Number(item.gstAmount || 0).toFixed(2)}</span>
                                                        </div>
                                                        <div className="flex gap-3 text-gray-400 text-[9px] border-l border-gray-200 pl-3">
                                                            {item.isInterState ? (
                                                                <span style={{ color: theme.primaryColor }}>IGST: {Number(item.igstAmount || 0).toFixed(2)}</span>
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
                            <tr key={`charge-${cIndex}`} className="group border-b min-h-[32px] transition-colors italic"
                                style={{ backgroundColor: `${theme.primaryColor}0d`, borderColor: `${theme.primaryColor}1a` }}>
                                <td className="px-2 text-center relative" style={{ color: `${theme.primaryColor}99` }}>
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
                                        <span className="font-bold text-xs tracking-tight" style={{ color: theme.primaryColor }}>{charge.name}</span>
                                        <span className="text-[9px] font-bold uppercase tracking-tighter" style={{ color: `${theme.primaryColor}66` }}>Service / Other Charge</span>
                                    </div>
                                </td>
                                <td className="px-2 text-indigo-400 font-mono text-[10px]">{charge.hsn || '--'}</td>
                                <td className="px-2 text-center text-xs font-bold text-gray-700">{charge.quantity}</td>
                                <td className="px-2 text-right font-mono text-gray-400 text-[10px]">--</td>
                                <td className="px-2 text-right font-mono text-indigo-600 font-bold text-[11px]">{Number(charge.rate).toFixed(0)}</td>
                                <td className="px-2 text-right font-mono text-gray-400 text-[10px]">--</td>
                                <td className="px-2 text-right font-mono text-gray-400 text-[10px]">--</td>
                                <td className="px-2 text-right font-mono text-gray-700 font-bold text-[11px]">
                                    {Number(charge.amount).toFixed(0)}
                                </td>
                                <td className="px-2 text-right font-mono text-indigo-500 font-bold text-[10px]">
                                    {Number(charge.gstAmount).toFixed(0)}
                                </td>
                                <td className="px-2 text-right font-black relative group text-xs text-indigo-900 bg-indigo-50/40">
                                    <span>{Number(charge.total).toFixed(0)}</span>
                                </td>
                            </tr>
                        ))}

                        {/* Old Gold Rows - shown like return lines */}
                        {oldGoldItems.length > 0 && oldGoldItems.map((og, ogIndex) => (
                            <tr key={`og-${ogIndex}`}
                                className="group border-b min-h-[32px] transition-colors italic"
                                style={{ backgroundColor: `${theme.primaryColor}08`, borderColor: `${theme.primaryColor}20` }}
                            >
                                {/* Delete on LEFT side */}
                                <td className="px-2 text-center relative">
                                    <button
                                        onClick={() => setOldGoldItems(prev => prev.filter((_, i) => i !== ogIndex))}
                                        className="hidden group-hover:flex items-center justify-center text-red-500 bg-white shadow-md border border-red-100 w-5 h-5 rounded-full hover:scale-110 transition-transform mx-auto"
                                    >
                                        <FaTrash size={9} />
                                    </button>
                                    <span className="group-hover:hidden" style={{ color: theme.primaryColor }}>
                                        <FaGem size={10} />
                                    </span>
                                </td>
                                <td className="px-2 text-center text-[10px] uppercase font-bold" style={{ color: `${theme.primaryColor}90` }}>
                                    {oldGoldMode === 'EXCHANGE' ? 'Exch' : 'Cash'}
                                </td>
                                <td className="px-2 py-1" colSpan={2}>
                                    <div className="flex flex-col gap-0.5">
                                        <span className="font-bold text-xs tracking-tight" style={{ color: theme.primaryColor }}>
                                            {og.description || 'Old Gold Item'}
                                        </span>
                                        <span className="text-[9px] font-bold uppercase tracking-tighter" style={{ color: `${theme.primaryColor}80` }}>
                                            OLD GOLD — {oldGoldMode === 'EXCHANGE' ? 'Exchange (Bill Deduction)' : 'Cash Purchase'}
                                        </span>
                                    </div>
                                </td>
                                <td className="px-2 text-center text-xs font-bold text-gray-500">1</td>
                                <td className="px-2 text-right font-mono text-gray-600 font-bold text-[11px]">
                                    {Number(og.grossWeight || 0).toFixed(3)}
                                </td>
                                <td className="px-2 text-right font-mono text-gray-400 text-[10px]">--</td>
                                <td className="px-2 text-right font-mono text-gray-600 font-bold text-[11px]">
                                    {Number(og.netWeight || 0).toFixed(3)}
                                </td>
                                <td className="px-2 text-right font-mono text-gray-400 text-[10px]">--</td>
                                <td className="px-2 text-right font-mono text-gray-400 text-[10px]">--</td>
                                <td className="px-2 text-right font-mono font-bold text-[11px]" style={{ color: theme.primaryColor }}>
                                    -{Number(og.amount || 0).toFixed(0)}
                                </td>
                                <td className="px-2 text-right font-black text-xs" style={{ backgroundColor: `${theme.primaryColor}10`, color: theme.primaryColor }}>
                                    <span className="font-mono">-{Number(og.amount || 0).toFixed(0)}</span>
                                </td>
                            </tr>
                        ))}

                    </tbody >
                </table >
            </div >

            {/* --- FOOTER SECTION --- */}
                <div className={`flex flex-col lg:flex-row items-stretch lg:items-center justify-between px-4 py-3 overflow-hidden shadow-lg ${isFullscreen ? 'rounded-none mx-0 mb-0' : 'rounded-b-2xl mx-2 mb-2'}`} style={{ backgroundColor: theme.primaryColor, color: 'white', borderColor: `${theme.primaryColor}20` }}>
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

                        {/* Old Gold Deduction Display - only in EXCHANGE mode */}
                        {oldGoldItems.length > 0 && oldGoldMode === 'EXCHANGE' && (() => {
                            const ogAmt = oldGoldItems.reduce((s,o) => s + parseFloat(o.amount||0), 0);
                            return (
                                <div className="flex border border-yellow-300 rounded overflow-hidden h-8">
                                    <div className="bg-yellow-400/30 px-2 flex items-center border-r border-yellow-300/30 text-[9px] sm:text-[10px] font-bold text-yellow-100 uppercase">Old Gold</div>
                                    <div className="bg-yellow-300/10 px-2 flex items-center text-[11px] sm:text-[12px] font-bold text-white min-w-[70px] sm:min-w-[80px] justify-end font-mono">-₹{ogAmt.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                                </div>
                            );
                        })()}
                    </div>

                    <div className="text-right flex flex-col sm:flex-row items-end sm:items-center gap-2 sm:gap-5 border-t border-white/10 pt-2 lg:pt-0 lg:border-t-0">
                        {(() => {
                            const ogDeduction = oldGoldMode === 'EXCHANGE'
                                ? oldGoldItems.reduce((s, o) => s + parseFloat(o.amount || 0), 0)
                                : 0;
                            const netBalance = totals.grandTotal - ogDeduction;
                            const isRefund = netBalance < 0;
                            return (
                                <>
                                    <div className="text-[10px] sm:text-[11px] font-bold uppercase tracking-widest whitespace-nowrap text-white/60">
                                        {isRefund ? 'Refund Due to Customer' : 'Net Balance Due'}
                                    </div>
                                    <div className="text-xl sm:text-2xl font-bold font-mono leading-none tracking-tight text-white drop-shadow-sm">
                                        {isRefund ? '-' : ''}₹{Math.abs(netBalance).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </div>
                                </>
                            );
                        })()}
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
                                    <FaSearchPlus style={{ color: theme.primaryColor }} />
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
                                    <div className="flex items-center gap-1.5" style={{ color: theme.primaryColor }}>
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
            {
                showOldGoldModal && (
                    <OldGoldModal
                        isOpen={showOldGoldModal}
                        onClose={() => setShowOldGoldModal(false)}
                        onSave={(items, mode) => {
                            setOldGoldItems(items);
                            setOldGoldMode(mode || 'EXCHANGE');
                            setShowOldGoldModal(false);
                        }}
                        initialItems={oldGoldItems}
                        initialMode={oldGoldMode}
                        boardRate={headerData.boardRate}
                    />
                )
            }
            {
                showBulkItemModal && (
                    <BulkItemModal
                        isOpen={showBulkItemModal}
                        onClose={() => setShowBulkItemModal(false)}
                        onAdd={() => {
                            handleAddItem();
                        }}
                        currentItem={currentItem}
                        setCurrentItem={setCurrentItem}
                        handleCurrentItemChange={handleCurrentItemChange}
                        liveItem={liveItem}
                        stockShortage={stockShortage}
                        productOptions={productOptions}
                        aggregatedStock={aggregatedStock}
                        headerData={headerData}
                    />
                )
            }
            {/* POS Edit Request Modal */}
            <Transition appear show={isEditRequestModalOpen} as={Fragment}>
                <Dialog as="div" className="relative z-[9999]" onClose={() => setIsEditRequestModalOpen(false)}>
                    <Transition.Child
                        as={Fragment}
                        enter="ease-out duration-300"
                        enterFrom="opacity-0"
                        enterTo="opacity-100"
                        leave="ease-in duration-200"
                        leaveFrom="opacity-100"
                        leaveTo="opacity-0"
                    >
                        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm" />
                    </Transition.Child>

                    <div className="fixed inset-0 overflow-y-auto">
                        <div className="flex min-h-full items-center justify-center p-4 text-center">
                            <Transition.Child
                                as={Fragment}
                                enter="ease-out duration-300"
                                enterFrom="opacity-0 scale-95"
                                enterTo="opacity-100 scale-100"
                                leave="ease-in duration-200"
                                leaveFrom="opacity-100 scale-100"
                                leaveTo="opacity-0 scale-95"
                            >
                                <Dialog.Panel className="w-full max-w-md transform overflow-hidden rounded-3xl bg-white p-6 text-left align-middle shadow-2xl transition-all border border-slate-100">
                                    <div className="flex items-center justify-between mb-6">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 rounded-2xl flex items-center justify-center shadow-inner" style={{ backgroundColor: `${theme.primaryColor}15` }}>
                                                <MdRequestQuote style={{ color: theme.primaryColor }} size={20} />
                                            </div>
                                            <div>
                                                <Dialog.Title as="h3" className="text-lg font-black text-slate-800 leading-tight">
                                                    Approval Request
                                                </Dialog.Title>
                                                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">Edit Permission for {editRequestData.field}</p>
                                            </div>
                                        </div>
                                        <button onClick={() => setIsEditRequestModalOpen(false)} className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all">
                                            <FaTimes size={18} />
                                        </button>
                                    </div>

                                    <div className="space-y-4">
                                        <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100">
                                            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">Item Details</p>
                                            <div className="flex items-center justify-between font-mono">
                                                <span className="text-xs font-bold text-slate-400">Barcode:</span>
                                                <span className="text-sm font-black text-slate-700">{editRequestData.barcodeNo}</span>
                                            </div>
                                        </div>

                                        <div>
                                            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2 px-1">Reason for Edit</label>
                                            <textarea
                                                className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all font-medium placeholder:text-slate-300"
                                                rows="3"
                                                placeholder="Explain why you need to edit this field..."
                                                value={editRequestData.reason}
                                                onChange={(e) => setEditRequestData({ ...editRequestData, reason: e.target.value })}
                                            ></textarea>
                                        </div>
                                    </div>

                                    <div className="flex gap-3 mt-8">
                                        <button
                                            type="button"
                                            className="flex-1 px-6 py-3.5 rounded-2xl bg-slate-100 text-slate-600 text-sm font-black hover:bg-slate-200 transition-all active:scale-95"
                                            onClick={() => setIsEditRequestModalOpen(false)}
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            type="button"
                                            style={{ backgroundColor: theme.primaryColor }}
                                            className="flex-[2] px-6 py-3.5 rounded-2xl text-white text-sm font-black shadow-lg shadow-primary/20 hover:brightness-110 transition-all active:scale-95 flex items-center justify-center gap-2"
                                            onClick={handleRequestEdit}
                                        >
                                            <FiSend size={18} />
                                            Submit Request
                                        </button>
                                    </div>
                                </Dialog.Panel>
                            </Transition.Child>
                        </div>
                    </div>
                </Dialog>
            </Transition>
        </div>
    );
}
