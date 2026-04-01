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
import RetailEstimationPrint from '@/components/RetailEstimationPrint';
import ConfirmationModal from '@/components/ConfirmationModal';
import OtherChargesModal from '@/components/OtherChargesModal';
import OldGoldModal from '@/components/pos/OldGoldModal';
import BulkItemModal from '@/components/pos/BulkItemModal';
import VoucherRedemptionModal from '@/components/pos/VoucherRedemptionModal';
import PlatinumSplitupModal from '@/components/PlatinumSplitupModal';
import {
    FaSave, FaEdit, FaTrash, FaBarcode, FaCalendarAlt, FaSync, FaTimes,
    FaPlus, FaPrint, FaCalculator, FaCog, FaLayerGroup, FaSearch,
    FaChevronDown, FaChevronUp, FaMapMarkerAlt, FaChartLine, FaUserTie,
    FaUserCircle, FaWallet, FaPhone, FaUser, FaTag, FaEye, FaSearchPlus, FaCheckCircle, FaUndo, FaExclamationTriangle, FaGem, FaGlobe, FaExclamationCircle, FaSignOutAlt,
    FaFileInvoice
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

    /**
     * Robust purity matching helper
     */
    const isPurityMatch = (p1, p2, touch1 = null, touch2 = null) => {
        const s1 = (p1 || '').toString().trim().toUpperCase();
        const s2 = (p2 || '').toString().trim().toUpperCase();
        if (s1 && s2 && s1 === s2) return true;

        const norm = (s) => (s || '').toString().trim().replace(/[^0-9.]/g, '');
        const m1 = norm(s1 || touch1);
        const m2 = norm(s2 || touch2);
        if (m1 && m2 && parseFloat(m1) === parseFloat(m2) && m1 !== '') return true;

        const has22 = (str) => str.includes('22') || str.includes('916') || str.includes('91.6');
        const has18 = (str) => str.includes('18') || str.includes('750') || str.includes('75');
        const has24 = (str) => str.includes('24') || str.includes('999') || str.includes('99.9');

        if (has22(s1) && has22(s2)) return true;
        if (has18(s1) && has18(s2)) return true;
        if (has24(s1) && has24(s2)) return true;

        return false;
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
        purity: '',  // For metal rate matching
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
        salesNetWeight: 0, returnNetWeight: 0,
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
    const [showVoucherModal, setShowVoucherModal] = useState(false);
    const [redeemedVouchers, setRedeemedVouchers] = useState({ advances: [], schemes: [] });
    const [vouchersPreFetch, setVouchersPreFetch] = useState({ 
        customerId: null, 
        advances: [], 
        schemes: [], 
        loading: false 
    });

    const [company, setCompany] = useState(null);
    const [printData, setPrintData] = useState(null);
    const printRef = useRef();
    const handlePrint = useReactToPrint({
        contentRef: printRef,
    });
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
    const [processing, setProcessing] = useState(false);

    useEffect(() => {
        let isMounted = true;
        const socket = getSocket();
        if (socket) {
            const handler = (data) => {
                if (!isMounted) return;
                if (data.status === 'APPROVED') {
                    setApprovedBarcodes(prev => [...prev, data.barcodeNo]);
                    toast.success(`Edit request for ${data.barcodeNo} approved!`);
                }
            };
            socket.on('pos_edit_response', handler);
            return () => {
                isMounted = false;
                socket.off('pos_edit_response', handler);
            };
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

    // Sync return mode whenever transaction type changes
    useEffect(() => {
        if (!headerData.transactionTypeId || transactionTypes.length === 0) return;
        const type = transactionTypes.find(t => t.id.toString() === headerData.transactionTypeId.toString());
        if (type) {
            setIsReturnMode(type.name.toLowerCase().includes('return'));
        }
    }, [headerData.transactionTypeId, transactionTypes]);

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

        const controller = new AbortController();
        let isMounted = true;

        const loadEstimate = async () => {
            const editId = router.query.edit;
            if (lastLoadedId.current === editId) return;
            lastLoadedId.current = editId;

            try {
                const res = await api.get(`/new-pos/sales/${editId}`, { signal: controller.signal });
                if (!isMounted) return;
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
                    isEstimate: est.status === 'ESTIMATE',
                    isReturnMode: est.transactionType?.name?.toLowerCase().includes('return')
                });
                setIsReturnMode(est.transactionType?.name?.toLowerCase().includes('return'));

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
                router.replace('/retail-pos', undefined, { shallow: true });
            } catch (err) {
                if (err.name === 'CanceledError') return;
                console.error("Load Sale Error:", err);
                if (isMounted) {
                    toast.error("Failed to load sale details");
                    setItems([]);
                    setHeaderData(prev => ({ ...prev, id: null }));
                    lastLoadedId.current = null;
                }
            }
        };

        loadEstimate();
        return () => {
            isMounted = false;
            controller.abort();
        };
    }, [router.isReady, router.query.edit, router.query.requestId, company]);

    useEffect(() => {
        const timer = setInterval(() => {
            setCurrentTime(new Date().toLocaleString());
        }, 1000);

        const controller = new AbortController();
        let isMounted = true;

        const fetchMastersAndRestore = async () => {
            try {
                const token = localStorage.getItem('token');
                if (!token || token === 'null' || token === 'undefined') {
                    console.warn("POS: No authentication token found. Redirecting to login...");
                    return; 
                }

                const storedUser = JSON.parse(localStorage.getItem('user'));
                if (isMounted) setUser(storedUser);

                const isGlobal = storedUser?.role === 'admin' && (!storedUser?.branchId || storedUser?.branchType === 'HEAD_OFFICE');

                let initialHeader = { ...headerData, branchId: storedUser?.branchId || '' };

                const savedHeader = localStorage.getItem('pos_header_draft');
                const savedItems = localStorage.getItem('pos_items_draft');
                const savedOtherCharges = localStorage.getItem('pos_other_charges_draft');
                const savedOldGold = localStorage.getItem('pos_old_gold_draft');

                if (savedHeader) {
                    const parsedHeader = JSON.parse(savedHeader);
                    initialHeader = { ...parsedHeader };
                    if (!isGlobal && storedUser?.branchId) {
                        initialHeader.branchId = storedUser.branchId.toString();
                    }
                }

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

                if (isMounted) {
                    setHeaderData(initialHeader);
                    if (savedItems) setItems(JSON.parse(savedItems));
                    if (savedOtherCharges) setOtherCharges(JSON.parse(savedOtherCharges));
                    if (savedOldGold) setOldGoldItems(JSON.parse(savedOldGold));

                    const savedVouchers = localStorage.getItem('pos_redeemed_vouchers_draft');
                    if (savedVouchers) setRedeemedVouchers(JSON.parse(savedVouchers));

                    const savedCollapsed = localStorage.getItem('pos_header_collapsed');
                    if (savedCollapsed) setHeaderCollapsed(JSON.parse(savedCollapsed));
                }

                const [custRes, userRes, branchRes, typeRes, prodRes, companyRes, metalRes] = await Promise.all([
                    api.get('/customers?global=true', { signal: controller.signal }),
                    api.get('/users?role=salesman', { signal: controller.signal }),
                    api.get('/branches', { signal: controller.signal }),
                    api.get('/new-pos/transaction-types', { signal: controller.signal }),
                    api.get('/products', { signal: controller.signal }),
                    api.get('/company', { signal: controller.signal }),
                    api.get('/metal-prices', { signal: controller.signal })
                ]);

                if (!isMounted) return;

                setCustomers(custRes.data);
                setSalesmen(userRes.data);
                setBranches(branchRes.data);
                const retailVoucherWhitelist = ['Sales', 'Sales Return', 'Old Gold'];
                const filteredTypes = typeRes.data.filter(t => 
                    retailVoucherWhitelist.some(white => t.name.toLowerCase().includes(white.toLowerCase()))
                );
                setTransactionTypes(filteredTypes);
                setProducts(prodRes.data);
                const companyData = companyRes.data;
                setCompany(companyData);
                setMetalPrices(metalRes.data || []);

                setHeaderData(prev => ({
                    ...prev,
                    boardRate: prev.boardRate || companyData?.dailyRate || '',
                    conv: prev.conv || parseFloat(companyData?.defaultConv) || 99.5
                }));

                if (!savedHeader) {
                    const defaultBranchId = storedUser?.branchId || branchRes.data[0]?.id || '';
                    const defaultTypeId = filteredTypes[0]?.id || '';
                    const defaultBranch = branchRes.data.find(b => b.id.toString() === defaultBranchId.toString());
                    const isReturn = filteredTypes[0]?.name?.toLowerCase().includes('return');
                    setIsReturnMode(isReturn);
                    setHeaderData(prev => ({
                        ...prev,
                        branchId: defaultBranchId,
                        transactionTypeId: defaultTypeId,
                        isReturnMode: isReturn,
                        conv: parseFloat(companyData?.defaultConv) || 99.5,
                        billDate: defaultBranch?.billDate ? new Date(defaultBranch.billDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]
                    }));
                } else {
                    if (!initialHeader.branchId || (!isGlobal && initialHeader.branchId !== storedUser?.branchId?.toString())) {
                        setHeaderData(prev => ({
                            ...prev,
                            branchId: storedUser?.branchId?.toString() || branchRes.data[0]?.id?.toString() || ''
                        }));
                    }
                }

                fetchNonBarcodeStock(storedUser?.branchId || branchRes.data[0]?.id);

                setIsRestored(true);
            } catch (error) {
                if (error.name === 'CanceledError') return;
                console.error("POS: Error loading masters", error);
                if (isMounted) {
                    toast.error("Failed to load master data");
                    setIsRestored(true); 
                }
            }
        };
        fetchMastersAndRestore();

        return () => {
            isMounted = false;
            controller.abort();
            clearInterval(timer);
        };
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
    }, [headerData, isRestored]);

    useEffect(() => {
        if (!isRestored) return;
        // Detect Return Mode & Update Estimate Status
        const selectedType = transactionTypes.find(t => t.id === headerData.transactionTypeId);
        setIsReturnMode(selectedType?.name?.trim().toLowerCase() === 'sales return');

        // Sync isEstimate if it doesn't match the transaction type
        const isActuallyEstimate = selectedType?.name?.toLowerCase().includes('estimate');
        if (headerData.isEstimate !== isActuallyEstimate) {
            setHeaderData(prev => ({ ...prev, isEstimate: isActuallyEstimate }));
        }
    }, [headerData.transactionTypeId, isRestored, transactionTypes]);

    useEffect(() => {
        if (!isRestored) return;
        localStorage.setItem('pos_items_draft', JSON.stringify(items));
    }, [items, isRestored]);

    useEffect(() => {
        if (!isRestored) return;
        localStorage.setItem('pos_other_charges_draft', JSON.stringify(otherCharges));
    }, [otherCharges, isRestored]);

    useEffect(() => {
        if (!isRestored) return;
        localStorage.setItem('pos_old_gold_draft', JSON.stringify(oldGoldItems));
    }, [oldGoldItems, isRestored]);

    useEffect(() => {
        if (!isRestored) return;
        localStorage.setItem('pos_redeemed_vouchers_draft', JSON.stringify(redeemedVouchers));
    }, [redeemedVouchers, isRestored]);

    const itemsRef = useRef(items);
    useEffect(() => {
        itemsRef.current = items;
    }, [items]);

    // Handle session abandonment (unloading tab)
    useEffect(() => {
        const handleUnload = () => {
            // Use browser-level synchronous-ish cleanup for locks
            // navigator.sendBeacon is the best way for this
            const currentItems = itemsRef.current || [];
            if (currentItems.length > 0) {
                const barcodes = currentItems.filter(i => i.barcode).map(i => i.barcode);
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
    }, []);
    // Pre-fetch Voucher Data when customer changes
    useEffect(() => {
        if (!headerData.customerId || !headerData.branchId) {
            setVouchersPreFetch({ customerId: null, advances: [], schemes: [], loading: false });
            return;
        }

        const controller = new AbortController();
        let isMounted = true;

        const fetchVouchers = async () => {
            setVouchersPreFetch(prev => ({ ...prev, loading: true, customerId: headerData.customerId }));
            try {
                const [advRes, schRes] = await Promise.all([
                    api.get(`/customer-advances?customerId=${headerData.customerId}&status=OPEN&branchId=${headerData.branchId}`, { signal: controller.signal }),
                    api.get(`/schemes/registrations?customerId=${headerData.customerId}&status=ACTIVE&branchId=${headerData.branchId}`, { signal: controller.signal })
                ]);
                if (!isMounted) return;
                setVouchersPreFetch({
                    customerId: headerData.customerId,
                    advances: advRes.data.filter(a => parseFloat(a.balanceAmount) > 0),
                    schemes: schRes.data,
                    loading: false
                });
            } catch (error) {
                if (error.name === 'CanceledError') return;
                console.error("Voucher pre-fetch failed:", error);
                if (isMounted) {
                    setVouchersPreFetch(prev => ({ ...prev, loading: false }));
                }
            }
        };

        const timeout = setTimeout(fetchVouchers, 300); // Small debounce
        return () => {
            isMounted = false;
            clearTimeout(timeout);
            controller.abort();
        };
    }, [headerData.customerId, headerData.branchId]);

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
        const branchIds = (headerData.branchId || '').toString();
        const branch = branches.find(b => b.id.toString() === branchIds);
        const moduleFormulas = branch?.calculationProfile?.formulas?.find(f => f.moduleName === 'RETAIL')?.formulas || null;

        const platinumRate = metalPrices.find(m => m.purity?.toUpperCase().includes('PLATINUM') || m.purity?.toUpperCase() === 'PT950')?.rate || null;
        
        // Match Current Market Rate for purity
        const marketRateObj = metalPrices.find(r => isPurityMatch(r.purity, currentItem.purity, null, currentItem.productTouch));
        const marketRate = parseSafe(marketRateObj?.rate || sanitizedBoardRate);

        // Calculate Effective Rate based on Advances
        let effectiveRate = marketRate;
        if (redeemedVouchers.advances.length > 0) {
            // Create a temporary weight pool from redemptions, accounting for weights already "consumed" by other items in the bill
            const tempPool = (redeemedVouchers.advances || []).map(adv => ({
                ...adv,
                remainingWeight: parseSafe(adv.weight)
            }));

            // Subract weight consumed by existing items in the bill (to get remaining weight for the preview)
            items.forEach(it => {
                let itWeightRem = parseSafe(it.netWeight);
                tempPool.filter(adv => isPurityMatch(adv.purity, it.purity)).forEach(adv => {
                    const take = Math.min(itWeightRem, adv.remainingWeight);
                    adv.remainingWeight -= take;
                    itWeightRem -= take;
                });
            });

            // Now calculate for the current item
            let itemWeightRemaining = parseSafe(netWeightVal);
            let totalMetalValue = 0;
            const matchingAdvances = tempPool.filter(adv => isPurityMatch(adv.purity, currentItem.purity));

            matchingAdvances.forEach(adv => {
                if (itemWeightRemaining <= 0 || adv.remainingWeight <= 0) return;
                const takeWeight = Math.min(itemWeightRemaining, adv.remainingWeight);
                const bookedRate = parseSafe(adv.goldRate);
                const effectiveRateForSlice = Math.min(bookedRate, marketRate);
                totalMetalValue += takeWeight * effectiveRateForSlice;
                itemWeightRemaining -= takeWeight;
                adv.remainingWeight -= takeWeight;
            });

            if (itemWeightRemaining > 0) {
                totalMetalValue += itemWeightRemaining * marketRate;
            }
            effectiveRate = netWeightVal > 0 ? (totalMetalValue / netWeightVal) : marketRate;
        }

        // Use the existing calculator utility
        const calc = calculateLineItemWithFormulas({
            ...currentItem,
            boardRate: sanitizedBoardRate,
            useTouchCalculation: currentItem.useTouchCalculation,
            specificMetalRate: effectiveRate,
            purity: currentItem.purity,
            platinumRate: platinumRate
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
            makingChargeAmount: calc.makingChargeAmount,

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
    }, [items, currentItem, headerData.boardRate, headerData.globalGstRate, headerData.conv, branches, customers, headerData.branchId, headerData.customerId, metalPrices, redeemedVouchers]);

    const liveItem = calculatedCurrentItem();

    // Recalculate Items when Context Changes (Customer/Branch -> Tax State)
    useEffect(() => {
        if (!items.length) return;

        const branchState = branches.find(b => b.id === parseInt(headerData.branchId))?.state;
        const customerState = customers.find(c => c.id === parseInt(headerData.customerId))?.state;

        // Check if Recalc is needed
        const isInterState = (branchState && customerState && branchState.trim().toLowerCase() !== customerState.trim().toLowerCase());
        const branchToken = headerData.branchId ? headerData.branchId.toString() : '';
        const branch = branches.find(b => b.id.toString() === branchToken);
        const moduleFormulas = branch?.calculationProfile?.formulas?.find(f => f.moduleName === 'RETAIL')?.formulas || null;

        // Weight Pool for Advances
        const advancePool = (redeemedVouchers.advances || []).map(adv => ({
            ...adv,
            remainingWeight: parseSafe(adv.weight)
        }));

        setItems(prevItems => {
            const newItems = prevItems.map(item => {
                if (item.isReturn) return item; 

                const sanitizedBoardRate = (headerData.boardRate || "0").toString().replace(/,/g, '');
                
                // 1. Get Market Rate for this item's purity
                const rateObj = metalPrices.find(r => isPurityMatch(r.purity, item.purity, null, item.productTouch));
                const marketRate = parseSafe(rateObj?.rate || sanitizedBoardRate);

                // 2. Calculate Effective Rate consuming weight pool
                let itemWeightRemaining = parseSafe(item.netWeight);
                let totalMetalValue = 0;

                advancePool.filter(adv => isPurityMatch(adv.purity, item.purity)).forEach(adv => {
                    if (itemWeightRemaining <= 0 || adv.remainingWeight <= 0) return;

                    const takeWeight = Math.min(itemWeightRemaining, adv.remainingWeight);
                    const bookedRate = parseSafe(adv.goldRate);
                    
                    // Rule: Whichever is lower (Booked vs Market)
                    const effectiveRateForSlice = Math.min(bookedRate, marketRate);

                    totalMetalValue += takeWeight * effectiveRateForSlice;
                    itemWeightRemaining -= takeWeight;
                    adv.remainingWeight -= takeWeight;
                });

                if (itemWeightRemaining > 0) {
                    totalMetalValue += itemWeightRemaining * marketRate;
                }

                const effectiveRate = item.netWeight > 0 ? (totalMetalValue / item.netWeight) : marketRate;

                const calc = calculateLineItemWithFormulas({
                    ...item,
                    productTouch: item.productTouch,
                    boardRate: sanitizedBoardRate,
                    useTouchCalculation: item.useTouchCalculation,
                    specificMetalRate: effectiveRate,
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
                    makingChargeAmount: calc.makingChargeAmount,

                    isInterState: calc.isInterState,
                    cgstAmount: calc.cgstAmount,
                    sgstAmount: calc.sgstAmount,
                    igstAmount: calc.igstAmount,
                    gstRate: item.gstRate,

                    gstLs: calc.gstLs,
                    rate995: calc.rate995,
                    metalValue: calc.metalValue,
                    mcPr: calc.mcPr,
                    mcPure: calc.mcPure,
                    conv: headerData.conv,
                    stoneCharge: calc.stoneCharge
                };
            });

            // GURAD: Only update if anything actually changed to prevent loops
            if (JSON.stringify(newItems) === JSON.stringify(prevItems)) return prevItems;
            return newItems;
        });
    }, [headerData.customerId, headerData.branchId, headerData.boardRate, headerData.conv, headerData.globalGstRate, branches, customers, metalPrices, redeemedVouchers]); // REMOVED 'items' from dependency to fix infinite loop // Recalc on these changes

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

                salesNetWeight: acc.salesNetWeight + (!isRet ? parseSafe(item.netWeight) : 0),
                returnNetWeight: acc.returnNetWeight + (isRet ? parseSafe(item.netWeight) : 0),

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
                totalMakingCharge: acc.totalMakingCharge + parseSafe(item.mcPerGramValue),
                totalStoneCharge: acc.totalStoneCharge + parseSafe(item.stoneCharge),
                isInterState: item.isInterState // Capture state for footer display logic
            };
        }, {
            qty: 0, grossWeight: 0, netWeight: 0, pureWeight: 0, stoneWeight: 0,
            salesNetWeight: 0, returnNetWeight: 0,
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

        // Subtract voucher redemptions from balance due ONLY IF not already in other charges
        // Since we now sync vouchers to other charges, they are handled in otherTotals above.
        // We still keep the sum for display purposes if needed, but not for grandTotal deduction.
        const voucherTotal = 
            redeemedVouchers.advances.reduce((acc, v) => acc + parseSafe(v.amount), 0) +
            redeemedVouchers.schemes.reduce((acc, v) => acc + parseSafe(v.total), 0);
        
        // newTotals.grandTotal -= voucherTotal; // REMOVED: Now handled via otherCharges
        newTotals.voucherRedeemed = voucherTotal;

        setTotals(newTotals);
    }, [items, otherCharges, redeemedVouchers]);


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
        
        // Mutual Exclusivity Logic for Making Charges
        const makingFields = ['makingChargePercent', 'makingChargePerGram', 'makingChargeFixed', 'mrpRate', 'makingCharge'];
        
        if (makingFields.includes(name)) {
            setCurrentItem(prev => ({
                ...prev,
                makingChargePercent: name === 'makingChargePercent' ? value : '',
                makingChargePerGram: (name === 'makingChargePerGram' || name === 'makingCharge') ? value : '',
                makingChargeFixed: name === 'makingChargeFixed' ? value : '',
                mrpRate: name === 'mrpRate' ? value : '',
                makingCharge: (name === 'makingCharge' || name === 'makingChargePerGram') ? value : '',
                // If MRP is set, it usually implies a different calculation path, but we keep it exclusive here.
            }));
        } else {
            setCurrentItem(prev => ({ ...prev, [name]: value }));
        }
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
        const requestedSt = parseSafe(liveItem.stoneWeight);
        const requestedNetWt = parseSafe(liveItem.netWeight);

        // Case: No stock at all for this product
        if (!stockEntry) {
            if (requestedWt > 0) return { type: 'WT', available: 0, unit: 'g' };
            if (requestedNetWt > 0) return { type: 'NET_WT', available: 0, unit: 'g' };
            if (requestedSt > 0) return { type: 'ST', available: 0, unit: 'g' };
            return null;
        }

        // Weight validations (Quantity/PCS validation removed as per request)
        if (requestedWt > stockEntry.grossWeight + 0.001) { // Small buffer for floats
            return { type: 'WT', available: stockEntry.grossWeight, unit: 'g' };
        }
        if (requestedNetWt > stockEntry.netWeight + 0.001) {
            return { type: 'NET_WT', available: stockEntry.netWeight, unit: 'g' };
        }
        if (requestedSt > stockEntry.stoneWeight + 0.001) {
            return { type: 'ST', available: stockEntry.stoneWeight, unit: 'g' };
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
            return toast.error(`Gross weight exceeds available stock! Max available: ${availableWt.toFixed(3)}g`);
        }

        const requestedNetWt = parseSafe(liveItem.netWeight);
        const availableNetWt = stockEntry ? stockEntry.netWeight : 0;
        if (requestedNetWt > availableNetWt + 0.001) {
            return toast.error(`Net weight exceeds available stock! Max available: ${availableNetWt.toFixed(3)}g`);
        }

        const requestedSt = parseSafe(liveItem.stoneWeight);
        const availableSt = stockEntry ? stockEntry.stoneWeight : 0;
        if (requestedSt > availableSt + 0.001) {
            return toast.error(`Stone weight exceeds available stock! Max available: ${availableSt.toFixed(3)}g`);
        }

        if (!liveItem.grossWeight) return toast.warning("Enter Weight");
        if (!headerData.boardRate || parseSafe(headerData.boardRate) <= 0) {
             return toast.warning("Enter a valid Board Rate (> 0) to calculate item value.");
        }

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
            purity: '',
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
            let updatedItemData = { ...newItems[index], [name]: val };

            // MUTUAL EXCLUSIVITY FOR MAKING CHARGES
            // Fields: makingChargePercent, makingCharge, pieceRate, mrpValue
            const makingFields = ['makingChargePercent', 'makingCharge', 'pieceRate', 'mrpValue'];
            if (makingFields.includes(name) && (parseFloat(val) || 0) !== 0) {
                makingFields.forEach(field => {
                    if (field !== name) {
                        updatedItemData[field] = 0;
                    }
                });
            }

            const updatedItem = updatedItemData;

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
                makingChargeAmount: calc.makingChargeAmount,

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

    const syncRedemptionsToOtherCharges = useCallback((redemptions) => {
        setOtherCharges(prevCharges => {
            // 1. Filter out existing redemption charges
            const nonRedemptionCharges = (prevCharges || []).filter(c => !c.isRedemption);

            // 2. Map new redemptions to "Other Charges" format
            const newRedemptionCharges = [];

            (redemptions.advances || []).forEach(adv => {
                const bookingRate = parseSafe(adv.goldRate || 0);
                const currentRate = parseSafe(headerData.boardRate || 0);
                const rateDiff = currentRate - bookingRate;
                const benefit = parseSafe(adv.weight || 0) * rateDiff;

                newRedemptionCharges.push({
                    name: `Redemption: ${adv.advanceNumber || adv.advanceNo || 'ADV'}`,
                    quantity: 1,
                    amount: -Math.abs(parseSafe(adv.amount || 0)),
                    gstAmount: 0,
                    total: -Math.abs(parseSafe(adv.amount || 0)),
                    isRedemption: true,
                    voucherType: 'ADVANCE',
                    voucherId: adv.id,
                    bookingRate,
                    currentRate,
                    rateDiff,
                    benefit,
                    weight: adv.weight
                });
            });

            (redemptions.schemes || []).forEach(sch => {
                newRedemptionCharges.push({
                    name: `Redemption: ${sch.schemeNo || 'SCH'}`,
                    quantity: 1,
                    amount: -Math.abs(parseSafe(sch.total || 0)),
                    gstAmount: 0,
                    total: -Math.abs(parseSafe(sch.total || 0)),
                    isRedemption: true,
                    voucherType: 'SCHEME',
                    voucherId: sch.id
                });
            });

            return [...nonRedemptionCharges, ...newRedemptionCharges];
        });
    }, [headerData.boardRate]);

    const handleRemoveOtherCharge = (index) => {
        const charge = otherCharges[index];
        if (charge?.isRedemption) {
            // Sync back to redeemedVouchers
            setRedeemedVouchers(prev => ({
                advances: charge.voucherType === 'ADVANCE' ? prev.advances.filter(a => a.id !== charge.voucherId) : prev.advances,
                schemes: charge.voucherType === 'SCHEME' ? prev.schemes.filter(s => s.id !== charge.voucherId) : prev.schemes
            }));
        }
        setOtherCharges(prev => prev.filter((_, i) => i !== index));
    };


    const handleSave = async (overrideStatus = null) => {
        try {
            setProcessing(true);
            if (!headerData.customerId) return toast.error("Select Customer");
            if (!headerData.salesmanId) return toast.error("Select Salesman");
            if (items.length === 0) return toast.error("No Items");

            if (isReturnMode) {
                // SALES RETURN FLOW (PENDING Status)
                const returnItems = items.filter(it => it.isReturn || it.quantity < 0).map(it => ({
                    productId: it.productId,
                    qty: Math.abs(parseInt(it.quantity))
                }));

                if (returnItems.length === 0) {
                    return toast.error("No return items found in the grid.");
                }

                // We need the original invoice ID. 
                // If it was fetched via barcode, it's in fetchedReturnInvoice.
                // If not, we might need a way to select it, but for now we assume it's there.
                if (!fetchedReturnInvoice?.id && items.some(it => !it.isReturn)) {
                    // This is an exchange or mixed. For now, we prioritize the return request.
                }

                const payload = {
                    invoiceId: fetchedReturnInvoice?.id,
                    items: returnItems,
                    remarks: `Created via Retail POS (User: ${user?.name})`,
                    customerId: headerData.customerId,
                    branchId: headerData.branchId,
                    salesmanId: headerData.salesmanId
                };

                const res = await api.post('/sales-returns', payload);
                toast.success(`Sales Return Request Created! Ref: ${res.data.returnNo}. Awaiting Approval.`);
                
                // Clear session
                performReset();
                return;
            }

            if (totals.grandTotal < 0 && !isReturnMode) {
                return toast.error("Grand total cannot be negative for a sale. Redemptions cannot exceed the bill value.");
            }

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
                oldGoldData: oldGoldItems.length > 0 ? oldGoldItems : null,
                redeemedVouchers: (redeemedVouchers.advances.length > 0 || redeemedVouchers.schemes.length > 0) ? redeemedVouchers : null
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
            setConfirmModal(prev => ({ ...prev, isOpen: false }));

            // Trigger Print
            setPrintData({ sale: { ...sale, planetReference: planetRef }, company });

            // Clear Draft
            setOldGoldItems([]);
            setOldGoldMode('EXCHANGE');
            localStorage.removeItem('pos_header_draft');
            localStorage.removeItem('pos_items_draft');
            localStorage.removeItem('pos_other_charges_draft');
            localStorage.removeItem('pos_old_gold_draft');
            localStorage.removeItem('pos_redeemed_vouchers_draft');
            setRedeemedVouchers({ advances: [], schemes: [] });

            // Reset
            setItems([]);
            setOtherCharges([]);
            
            // Refresh stock to show reduced quantities for non-barcoded items
            if (headerData.branchId) {
                fetchNonBarcodeStock(headerData.branchId);
            }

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
        } finally {
            setProcessing(false);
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
        localStorage.removeItem('pos_old_gold_draft');
        localStorage.removeItem('pos_redeemed_vouchers_draft');
        setRedeemedVouchers({ advances: [], schemes: [] });
        setOtherCharges([]);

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
                    const normalizedCode = code.trim().toUpperCase();
                    // Pass branchId and customerId for tighter lookup and specific error messages
                    const res = await api.get(`/new-pos/sales/invoice/${encodeURIComponent(normalizedCode)}?branchId=${headerData.branchId}&customerId=${headerData.customerId}`);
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
                    makingChargeAmount: calc.makingChargeAmount,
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
                        <div className="col-span-12 grid grid-cols-1 sm:grid-cols-4 lg:grid-cols-12 gap-3 bg-white p-2 rounded-lg border border-gray-200 shadow-sm items-end">
                            <div className="lg:col-span-3">
                                <label className="text-[9px] font-bold text-gray-500 uppercase tracking-wider flex items-center gap-1.5 mb-1 ml-1">
                                    <FaLayerGroup size={10} style={{ color: `${theme.primaryColor}cc` }} /> Voucher Type
                                </label>
                                <div className="h-8">
                                    <SearchableSelect
                                        options={transactionTypes.map(t => ({ value: t.id, label: t.name }))}
                                        value={headerData.transactionTypeId}
                                        onChange={(val) => {
                                            const type = transactionTypes.find(t => t.id === val);
                                            setHeaderData({
                                                ...headerData,
                                                transactionTypeId: val,
                                                isEstimate: type?.name?.toLowerCase().includes('estimate')
                                            });
                                            setIsReturnMode(type?.name?.toLowerCase().includes('return'));
                                        }}
                                        placeholder="Type"
                                        className="text-xs h-8 min-h-[32px] focus:ring-1 focus:ring-primary rounded-md"
                                        fixed={true}
                                    />
                                </div>
                            </div>
                            <div className="lg:col-span-4">
                                <label className="text-[9px] font-bold text-gray-500 uppercase tracking-wider flex items-center gap-1.5 mb-1 ml-1">
                                    <FaMapMarkerAlt size={10} className="text-primary/70" /> Branch
                                </label>
                                <div className="h-8">
                                    <SearchableSelect
                                        options={branches.map(b => ({ value: b.id.toString(), label: b.name }))}
                                        value={headerData.branchId?.toString()}
                                        onChange={(val) => setHeaderData({ ...headerData, branchId: val })}
                                        placeholder="Branch"
                                        className="text-xs h-8 min-h-[32px] focus:ring-1 focus:ring-primary rounded-md"
                                        disabled={!(user?.role === 'admin' && (!user?.branchId || user?.branchType === 'HEAD_OFFICE'))}
                                        fixed={true}
                                    />
                                </div>
                            </div>
                            <div className="lg:col-span-3">
                                <label className="text-[9px] font-bold text-gray-500 uppercase tracking-wider flex items-center gap-1.5 mb-1 ml-1">
                                    <FaCalendarAlt size={10} className="text-primary/70" /> Date
                                </label>
                                <div className="relative h-8">
                                    <input
                                        type="date"
                                        name="billDate"
                                        value={headerData.billDate}
                                        onChange={handleHeaderChange}
                                        className="w-full bg-white border border-gray-200 rounded-md px-2 h-8 text-xs focus:ring-1 focus:ring-primary outline-none transition-shadow"
                                    />
                                </div>
                            </div>
                            <div className="lg:col-span-2">
                                <label className="text-[9px] font-bold text-gray-500 uppercase tracking-wider flex items-center gap-1.5 mb-1 ml-1">
                                    <FaBarcode size={10} style={{ color: `${theme.primaryColor}cc` }} /> No.
                                </label>
                                <div className="border rounded-md px-3 h-8 flex items-center text-xs font-bold font-mono tracking-tight"
                                     style={{ backgroundColor: `${theme.primaryColor}0d`, borderColor: `${theme.primaryColor}20`, color: theme.primaryColor }}>
                                    {headerData.billSeries ? `${headerData.billSeries}/271` : 'MAIN/271'}
                                </div>
                            </div>
                        </div>


                        {/* People & Account Group */}
                        <div className="col-span-12 grid grid-cols-1 lg:grid-cols-12 gap-3 p-2 bg-indigo-50/20 rounded-lg border border-indigo-100/50 items-center">
                            <div className="lg:col-span-3">
                                <label className="text-[9px] font-bold text-indigo-700/70 uppercase tracking-wider flex items-center gap-1.5 mb-1 ml-1">
                                    <FaUserTie size={10} className="text-primary/70" /> Salesman
                                </label>
                                <div className="h-8 flex items-center gap-2">
                                    <div className="flex-1">
                                        <SearchableSelect
                                            options={salesmen.map(s => ({ value: s.id, label: s.name }))}
                                            value={headerData.salesmanId}
                                            onChange={(val) => setHeaderData(prev => ({ ...prev, salesmanId: val }))}
                                            placeholder="Staff"
                                            className="text-xs h-8 min-h-[32px] focus:ring-1 focus:ring-primary rounded-md"
                                            fixed={true}
                                        />
                                    </div>
                                    {headerData.salesmanId && (() => {
                                        const sm = salesmen.find(s => s.id === parseInt(headerData.salesmanId));
                                        return (
                                            <div className="flex-none w-7 h-7 rounded-full bg-white border border-indigo-200 flex items-center justify-center overflow-hidden shadow-sm">
                                                {sm?.profileImage ? (
                                                    <img src={`${getServerUrl()}${sm.profileImage}`} alt="" className="w-full h-full object-cover" />
                                                ) : (
                                                    <span className="text-[10px] font-black text-indigo-600 uppercase">{sm?.name?.[0]}</span>
                                                )}
                                            </div>
                                        );
                                    })()}
                                </div>
                            </div>
                            <div className="lg:col-span-3">
                                <label className="text-[9px] font-bold text-indigo-700/70 uppercase tracking-wider flex items-center justify-between mb-1 ml-1">
                                    <span className="flex items-center gap-1.5"><FaUserCircle size={10} /> Party Account</span>
                                    <button onClick={() => setIsCustomerModalOpen(true)} className="text-[8px] font-bold bg-white px-1.5 py-0.5 rounded border shadow-xs">+ NEW</button>
                                </label>
                                <div className="h-8">
                                    <TableSearchableSelect
                                        options={customers}
                                        value={headerData.customerId}
                                        onChange={(val, cust) => setHeaderData({ ...headerData, customerId: val, customerName: cust?.name || '' })}
                                        placeholder="Party (F4)..."
                                        labelField="name"
                                        valueField="id"
                                        columns={[{ label: 'Name', key: 'name' }, { label: 'Contact', key: 'phone' }]}
                                        className="text-xs h-8 min-h-[32px] rounded-md"
                                        fixed={true}
                                        dropdownWidth="350px"
                                    />
                                </div>
                            </div>
                            <div className="lg:col-span-6">
                                {headerData.customerId ? (() => {
                                    const cust = customers.find(c => c.id === parseInt(headerData.customerId));
                                    return (
                                        <div className="bg-white border border-indigo-100 rounded-lg p-1.5 flex items-center gap-3 h-10 shadow-sm">
                                            <div className="w-7 h-7 rounded-full text-white flex items-center justify-center font-bold text-xs shadow-sm" style={{ backgroundColor: theme.primaryColor }}>
                                                {cust?.name?.[0]?.toUpperCase() || 'C'}
                                            </div>
                                            <div className="flex-1 min-w-0 flex items-center justify-between pr-2">
                                                <div className="min-w-0 pr-4">
                                                    <div className="text-[10px] font-bold truncate flex items-center gap-1.5" style={{ color: theme.primaryColor }}>
                                                        {cust?.name} 
                                                        <span className="text-[7px] px-1 rounded-full font-bold uppercase tracking-tight" style={{ backgroundColor: `${theme.primaryColor}1a` }}>{cust?.partyType || 'B2C'}</span>
                                                    </div>
                                                    <div className="flex items-center gap-2 text-[9px] text-gray-400 font-medium">
                                                        <span>{cust?.phone || '--'}</span>
                                                        <span className="opacity-30">|</span>
                                                        <span className="truncate max-w-[120px]">{cust?.city || '--'}</span>
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-3 pl-4 border-l border-gray-100">
                                                    <div className="text-right">
                                                        <div className="text-[7px] text-gray-400 font-bold uppercase tracking-widest leading-none mb-1">Balance</div>
                                                        <div className="text-[11px] font-black text-red-600 flex items-baseline gap-0.5 leading-none">
                                                            ₹0.00 <span className="text-[8px] font-bold opacity-80 uppercase">Dr</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })() : (
                                    <div className="bg-indigo-50/50 border border-dashed border-indigo-100 rounded-lg h-10 flex items-center justify-center">
                                        <span className="text-[9px] font-bold uppercase tracking-widest text-indigo-300">Party Profile Summary</span>
                                    </div>
                                )}
                            </div>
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
            {/* --- DATA GRID & SIDEBAR SIDE-BY-SIDE --- */}
            <div className="flex-1 flex flex-col md:flex-row bg-white relative overflow-hidden">
                {/* Left Side: Data Grid */}
                <div className="flex-1 overflow-auto bg-white border-r border-gray-100">
                    <div className="px-3 py-2 bg-gray-50/50 border-b border-gray-200 flex items-center gap-2">
                        <div className="relative flex-1 max-w-md">
                            <input
                                ref={barcodeInputRef}
                                onKeyDown={handleBarcodeKeyDown}
                                className="w-full border border-gray-200 rounded-md pl-8 pr-2 h-8 text-[11px] outline-none focus:ring-1 focus:ring-primary transition-all shadow-sm"
                                placeholder={isReturnMode ? "Invoice No (F2)..." : "Scan SKU (F2)..."}
                            />
                            <FaBarcode className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-300" size={11} />
                        </div>
                    </div>
                    <table className="w-full text-left border-collapse min-w-[800px]">
                        <thead className="bg-gray-50 text-gray-700 border-b border-gray-200 sticky top-0 z-10 shadow-sm leading-none">
                            <tr className="h-8">
                                <th className="px-1 w-8 text-center bg-gray-100">#</th>
                                <th className="px-2 font-semibold text-[11px]">Item Name</th>
                                <th className="px-2 w-24 font-semibold text-[11px]">Barcode</th>
                                <th className="px-2 w-10 text-center font-semibold text-[11px]">Qty</th>
                                <th className="px-2 w-20 text-right font-semibold text-[11px]">G.Wt</th>
                                <th className="px-2 w-24 text-center font-semibold text-[11px]">Price Spec</th>
                                <th className="px-2 w-16 text-right font-semibold text-[11px]">Stone Chg</th>
                                <th className="px-2 w-20 text-right font-semibold text-[11px]">N.Wt</th>
                                <th className="px-2 w-20 text-right font-semibold text-[11px]">Metal Rate</th>
                                <th className="px-2 w-20 text-right font-semibold text-[11px]">Taxable</th>
                                <th className="px-2 w-16 text-right font-semibold text-[11px]">GST</th>
                                <th className="px-2 w-28 text-right font-bold text-gray-800 text-[11px]">Total Amount</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {/* Add Item Trigger Row */}
                            <tr
                                className="border-b cursor-pointer transition-all hover:opacity-90 relative group/entry"
                                style={{ backgroundColor: `${theme.primaryColor}08`, borderColor: `${theme.primaryColor}15` }}
                                onClick={() => setShowBulkItemModal(true)}
                            >
                                <td colSpan={12} className="py-2.5 px-4 relative">
                                    <div className="flex items-center gap-2" style={{ color: theme.primaryColor }}>
                                        <FaPlus size={10} className="font-black" />
                                        <span className="text-[10px] font-black uppercase tracking-widest">Add Item / From Stock</span>
                                    </div>
                                    <div className="absolute right-4 top-1/2 -translate-y-1/2 opacity-0 group-hover/entry:opacity-100 transition-all duration-300">
                                        <span className="text-[9px] font-medium text-gray-400 italic">Click to open item entry</span>
                                    </div>
                                </td>
                            </tr>
                            {items.map((item, index) => {
                                const isZeroVal = parseSafe(item.grandTotal) === 0 && !item.isReturn && item.productName !== 'ADVANCE';
                                return (
                                <React.Fragment key={index}>
                                    <tr className={`hover:bg-gray-50/50 group transition-colors duration-200 ${isZeroVal ? 'bg-red-50 hover:bg-red-100/50' : ''}`}>
                                        <td className="px-1 py-2">
                                            <div className="flex items-center gap-2 px-1">
                                                <button onClick={() => handleRemoveItem(index)} className="text-red-500 hover:text-red-700 transition-colors p-1" title="Remove"><FaTrash size={12} /></button>
                                                <button 
                                                    className="w-5 h-5 rounded-full flex items-center justify-center text-gray-400 hover:text-primary transition-colors" 
                                                    onClick={() => toggleRow(index)}
                                                    title="Expand Details"
                                                >
                                                    {expandedRows.has(index) ? <FaChevronUp size={11} /> : <FaChevronDown size={11} />}
                                                </button>
                                                <span className="text-[10px] font-bold text-gray-300 ml-1">{index + 1}</span>
                                            </div>
                                        </td>
                                        <td className="px-2 py-2">
                                            <div className="flex flex-col gap-1.5">
                                                <div className="flex items-center gap-2">
                                                    <div className="flex flex-col">
                                                        <div className="text-[12px] font-bold text-gray-800 flex items-center gap-2 leading-tight">
                                                            {item.productName}
                                                            <button 
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    const img = item.product?.imageUrl || item.imageUrl || item.product?.productModels?.[0]?.imageUrl || item.modelImageUrl;
                                                                    if (img) setViewingImage(img);
                                                                }}
                                                                className="w-5 h-5 rounded-full flex items-center justify-center text-white transition-all hover:scale-110 active:scale-95 shadow-md flex-shrink-0"
                                                                style={{ backgroundColor: theme.primaryColor }}
                                                                title="View Details"
                                                            >
                                                                <FaEye size={10} />
                                                            </button>
                                                            {item.isReturn && <span className="text-[8px] bg-red-100 text-red-600 px-1 rounded font-black uppercase tracking-tighter">Return</span>}
                                                        </div>
                                                        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                                                            {(item.categoryName || item.product?.category?.name) && (
                                                                <span className="text-[9px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-bold uppercase tracking-tighter border border-slate-200">
                                                                    {item.categoryName || item.product?.category?.name}
                                                                </span>
                                                            )}
                                                            {(item.modelName || item.product?.productModels?.[0]?.name) && (
                                                                <span className="text-[9px] px-2 py-0.5 rounded-md bg-purple-50 text-purple-600 font-bold uppercase tracking-tighter border border-purple-100">
                                                                    {(item.modelName || item.product?.productModels?.[0]?.name)} 
                                                                    {(item.modelCode || item.product?.productModels?.[0]?.code) && ` / ${item.modelCode || item.product?.productModels?.[0]?.code}`}
                                                                </span>
                                                            )}
                                                            <span className="text-[9px] px-2 py-0.5 rounded-md bg-amber-50 text-amber-600 font-bold uppercase tracking-tighter border border-amber-100">
                                                                {item.purity || 'GOLD'}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-2 text-[10px] font-mono text-gray-400">{item.barcode}</td>
                                        <td className="px-2 text-center font-bold text-[11px] text-gray-600">{item.quantity}</td>
                                        <td className="px-2 text-right font-mono font-bold text-[11px] text-gray-600">{Number(item.grossWeight || 0).toFixed(3)}</td>
                                        <td className="px-2 text-center">
                                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-gray-50 text-gray-500 uppercase tracking-tighter border border-gray-200">
                                                {item.modelMakingSpec || item.purity || '-'}
                                            </span>
                                        </td>
                                        <td className="px-2 text-right font-mono text-orange-600 font-bold text-[10px]">{Number(item.stoneCharge || 0).toFixed(0)}</td>
                                        <td className="px-2 text-right font-mono font-bold text-[11px] text-gray-600">{Number(item.netWeight || 0).toFixed(3)}</td>
                                        <td className="px-2 text-right font-mono">
                                            <div className="flex flex-col items-end leading-none">
                                                <span className={`text-[11px] font-bold ${Math.abs(parseSafe(item.metalRate) - parseSafe(headerData.boardRate)) > 1 ? 'text-green-600' : 'text-gray-600'}`}>
                                                    {Number(item.metalRate || 0).toFixed(0)}
                                                </span>
                                                {Math.abs(parseSafe(item.metalRate) - parseSafe(headerData.boardRate)) > 1 && (
                                                    <span className="text-[7px] font-black text-green-500 uppercase tracking-tighter mt-0.5">AVR</span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-2 text-right font-mono text-gray-800 text-[11px] font-semibold">{Number(item.finalAmount || 0).toFixed(0)}</td>
                                        <td className="px-2 text-right font-mono text-gray-500 text-[10px]">{Number(item.gstAmount || 0).toFixed(0)}</td>
                                        <td className="px-2 text-right font-mono font-bold text-[12px]" style={{ color: theme.primaryColor }}>
                                            {Number((item.finalAmount || 0) + (item.gstAmount || 0)).toFixed(0)}
                                        </td>
                                    </tr>                                    {expandedRows.has(index) && (
                                        <tr className="bg-slate-50 border-b border-gray-200">
                                            <td colSpan="12" className="px-12 py-1.5 bg-slate-50/80 border-b border-gray-200">
                                                <div className="flex flex-col gap-1.5">
                                                    {/* 3-Column Layout */}
                                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                                        {/* Box 1: Metal Valuation Flow */}
                                                        <div className="space-y-2 bg-white/30 p-2 rounded border border-gray-100 shadow-sm text-left">
                                                            <div className="text-[9px] text-gray-400 font-black uppercase tracking-widest mb-1 border-b border-gray-100 pb-1 flex items-center gap-1.5">
                                                                <div className="w-1 h-1 rounded-full bg-teal-400"></div>
                                                                1. Metal Valuation Flow
                                                            </div>
                                                            <div className="grid grid-cols-2 gap-2">
                                                                <div className="bg-orange-50 px-2 py-1.5 rounded border border-orange-100 flex flex-col gap-0.5">
                                                                    <div className="text-[8px] text-orange-600 uppercase font-black leading-none">Stone Charge</div>
                                                                    <div className="text-gray-900 font-bold text-[10px]">₹{Number(item.stoneCharge || 0).toFixed(2)}</div>
                                                                </div>
                                                                <div className="bg-blue-50 px-2 py-1.5 rounded border border-blue-100 flex flex-col gap-0.5">
                                                                    <div className="text-[8px] text-blue-600 uppercase font-black leading-none">Purity / Touch</div>
                                                                    <div className="text-gray-900 font-bold text-[10px]">{item.purity || 'GOLD'} ({item.productTouch}%)</div>
                                                                </div>
                                                                <div className="bg-green-50 px-2 py-1.5 rounded border border-green-100 flex flex-col gap-0.5">
                                                                    <div className="text-[8px] text-green-700 uppercase font-black leading-none">Metal Rate</div>
                                                                    <div className="text-gray-900 font-bold text-[10px]">₹{Number(item.metalRate || 0).toFixed(2)}</div>
                                                                </div>
                                                                <div className="bg-primary/5 px-2 py-1.5 rounded border border-primary/10 flex flex-col gap-0.5">
                                                                    <div className="text-[8px] text-primary uppercase font-black leading-none">Metal Total Value</div>
                                                                    <div className="text-gray-950 font-black text-[10px]">₹{Number(item.metalValue || (item.metalRate * item.netWeight)).toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
                                                                </div>
                                                            </div>
                                                        </div>

                                                        {/* Platinum Splitup Section */}
                                                        {item.platinum && item.platinum.length > 0 && (
                                                            <div className="bg-slate-50 p-2 rounded-lg border border-slate-200 mt-2 shadow-sm flex-1">
                                                                <div className="text-[9px] text-slate-500 font-black uppercase mb-1.5 border-b border-slate-200 pb-1 flex items-center justify-between">
                                                                    <div className="flex items-center gap-1.5">
                                                                        <FaLayerGroup size={10} className="text-slate-400" /> Platinum Breakdown
                                                                    </div>
                                                                    <button 
                                                                        className="bg-white border border-slate-200 px-1.5 py-0.5 rounded text-[8px] font-bold text-slate-600 hover:bg-slate-100 shadow-sm"
                                                                        onClick={() => {
                                                                            setCurrentItemIndex(index);
                                                                            setShowPlatinumSplitupModal(true);
                                                                        }}
                                                                    >
                                                                        EDIT
                                                                    </button>
                                                                </div>
                                                                <div className="flex flex-col gap-1 max-h-24 overflow-y-auto pr-1 custom-scrollbar">
                                                                    {item.platinum.map((plt, pIdx) => (
                                                                        <div key={pIdx} className="grid grid-cols-12 gap-1 items-center bg-white border border-slate-100 p-1 rounded">
                                                                            <div className="col-span-3 text-[9px] font-bold text-slate-700 truncate">{plt.purity || 'PT950'}</div>
                                                                            <div className="col-span-3 text-[9px] font-mono text-slate-500 text-right">{Number(plt.weight || 0).toFixed(3)}g</div>
                                                                            <div className="col-span-3 text-[9px] font-mono text-slate-500 text-right">@{Number(plt.rate || 0)}</div>
                                                                            <div className="col-span-3 text-[9px] font-bold font-mono text-primary text-right">₹{Number(plt.amount || 0).toLocaleString(undefined, { minimumFractionDigits: 0 })}</div>
                                                                        </div>
                                                                    ))}
                                                                </div>
                                                                <div className="flex justify-between items-center mt-1.5 pt-1 border-t border-slate-200">
                                                                    <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Total Plt Value</span>
                                                                    <span className="text-[10px] font-black text-slate-700">₹{item.platinum?.reduce((sum, p) => sum + (Number(p.amount) || 0), 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                                                                </div>
                                                            </div>
                                                        )}


                                                        {/* Box 2: Making Configuration */}
                                                        <div className="space-y-2 bg-orange-50/20 p-2 rounded border border-orange-100 shadow-sm flex flex-col items-stretch text-left">
                                                            <div className="flex items-center justify-between border-b border-orange-100 pb-1 mb-1">
                                                                <div className="text-[9px] text-orange-600 font-black uppercase tracking-widest flex items-center gap-1.5">
                                                                    <div className="w-1 h-1 rounded-full bg-orange-400"></div>
                                                                    2. Making Details
                                                                </div>
                                                                <div className="text-[7px] px-1.5 rounded-full bg-orange-100 text-orange-700 font-bold border border-orange-200 uppercase tracking-tighter">Standard</div>
                                                            </div>
                                                            <div className="grid grid-cols-2 gap-x-3 gap-y-2 flex-1">
                                                                <div className="flex flex-col gap-1">
                                                                    <span className="text-[8px] text-gray-500 uppercase font-black tracking-tighter">Making %</span>
                                                                    <input
                                                                        className="w-full h-7 border border-gray-200 rounded px-2 focus:ring-1 focus:ring-primary outline-none text-[11px] bg-white font-mono font-bold text-right shadow-sm"
                                                                        value={item.makingChargePercent}
                                                                        onChange={(e) => handleGridItemChange(index, { target: { name: 'makingChargePercent', value: e.target.value } })}
                                                                        disabled={isGridFieldDisabled(item, 'MAKING')}
                                                                    />
                                                                </div>
                                                                <div className="flex flex-col gap-1">
                                                                    <span className="text-[8px] text-gray-500 uppercase font-black tracking-tighter">MC Per Gram</span>
                                                                    <input
                                                                        className="w-full h-7 border border-gray-200 rounded px-2 focus:ring-1 focus:ring-primary outline-none text-[11px] bg-white font-mono font-bold text-right shadow-sm"
                                                                        value={item.makingCharge}
                                                                        onChange={(e) => handleGridItemChange(index, { target: { name: 'makingCharge', value: e.target.value } })}
                                                                        disabled={isGridFieldDisabled(item, 'MAKING')}
                                                                    />
                                                                </div>
                                                                <div className="flex flex-col gap-1">
                                                                    <span className="text-[8px] text-gray-500 uppercase font-black tracking-tighter">Fixed Piece</span>
                                                                    <input
                                                                        className="w-full h-7 border border-gray-200 rounded px-2 focus:ring-1 focus:ring-primary outline-none text-[11px] bg-white font-mono font-bold text-right shadow-sm"
                                                                        value={item.pieceRate || 0}
                                                                        onChange={(e) => handleGridItemChange(index, { target: { name: 'pieceRate', value: e.target.value } })}
                                                                    />
                                                                </div>
                                                                <div className="flex flex-col gap-1 relative">
                                                                    <div className="flex items-center justify-between">
                                                                        <span className="text-[8px] text-gray-500 uppercase font-black tracking-tighter">MRP Rate</span>
                                                                        <div className="flex items-center bg-gray-100 rounded px-0.5 gap-0.5 scale-75 origin-right">
                                                                            <button 
                                                                                className={`px-1 rounded text-[7px] font-bold ${(!item.mrpTaxType || item.mrpTaxType === 'INC') ? 'bg-white shadow-sm text-primary' : 'text-gray-400'}`}
                                                                                onClick={() => handleGridItemChange(index, { target: { name: 'mrpTaxType', value: 'INC' } })}
                                                                            >INC</button>
                                                                            <button 
                                                                                className={`px-1 rounded text-[7px] font-bold ${(item.mrpTaxType === 'EXC') ? 'bg-white shadow-sm text-primary' : 'text-gray-400'}`}
                                                                                onClick={() => handleGridItemChange(index, { target: { name: 'mrpTaxType', value: 'EXC' } })}
                                                                            >EXC</button>
                                                                        </div>
                                                                    </div>
                                                                    <input
                                                                        className="w-full h-7 border border-gray-200 rounded px-2 focus:ring-1 focus:ring-primary outline-none text-[11px] bg-white font-mono font-bold text-right shadow-sm"
                                                                        value={item.mrpValue || 0}
                                                                        onChange={(e) => handleGridItemChange(index, { target: { name: 'mrpValue', value: e.target.value } })}
                                                                    />
                                                                </div>
                                                            </div>
                                                        </div>

                                                        {/* Box 3: Final Integration & Summary */}
                                                        <div className="space-y-2 flex flex-col">
                                                            <div className="bg-blue-50/50 p-2 rounded border border-blue-100 shadow-sm flex-1 text-left">
                                                                <div className="text-[9px] text-blue-600 font-black uppercase mb-1 border-b border-blue-100 pb-1 flex items-center gap-1.5">
                                                                    <div className="w-1 h-1 rounded-full bg-blue-400"></div>
                                                                    3. Valuation Summary
                                                                </div>
                                                                <div className="space-y-1.5">
                                                                    <div className="flex justify-between items-center bg-teal-50/80 px-2 py-1.5 rounded border border-teal-100 shadow-sm">
                                                                        <span className="text-[8px] text-teal-700 uppercase font-black">Final Making Charge</span>
                                                                        <span className="text-gray-900 font-black text-[11px]">₹{Number((item.makingChargeAmount || 0)).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                                                                    </div>
                                                                    <div className="flex justify-between items-center bg-white px-2 py-1.5 rounded border border-blue-100/30">
                                                                        <span className="text-[8px] text-gray-400 uppercase font-black">Line Item Taxable</span>
                                                                        <span className="text-gray-900 font-bold text-[11px]">₹{Number(item.finalAmount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                            <div className="bg-primary px-3 py-2 rounded-xl border border-primary shadow-lg text-white text-left">
                                                                <div className="flex flex-col gap-1.5">
                                                                    <div className="flex justify-between items-center">
                                                                        <div className="text-[7px] text-white/70 uppercase font-bold tracking-widest leading-none">GST ({item.gstRate || 3}%)</div>
                                                                        <div className="text-[10px] font-bold">₹{Number(item.gstAmount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
                                                                    </div>
                                                                    <div className="border-t border-white/20 pt-1 flex items-center justify-between">
                                                                        <span className="text-[9px] text-white/80 uppercase font-black tracking-widest leading-none">Net Total (Incl. GST)</span>
                                                                        <span className="text-[14px] font-black tracking-tight drop-shadow-sm">₹{Number(item.finalAmount + item.gstAmount).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>
                                        </tr>
                                    )}
                                </React.Fragment>
                                );
                            })}
                            {otherCharges.map((charge, cIndex) => (
                                <tr key={`charge-${cIndex}`} className="italic hover:bg-gray-50/50">
                                    <td className="px-1 text-center"><button onClick={() => handleRemoveOtherCharge(cIndex)} className="text-red-400 hover:text-red-600"><FaTrash size={9} /></button></td>
                                    <td className="px-2 font-bold text-[11px] text-primary">
                                        {charge.name}
                                        {charge.isRedemption && charge.bookingRate > 0 && (
                                            <div className="text-[8px] text-gray-400 font-medium">B.Rate: ₹{charge.bookingRate.toLocaleString()}</div>
                                        )}
                                    </td>
                                    <td className="px-2 text-[10px] text-gray-400 uppercase">{charge.isRedemption ? charge.voucherType : 'Other'}</td>
                                    <td className="px-2 text-center font-bold text-[11px]">{charge.quantity}</td>
                                    <td className="px-2 text-right font-mono text-[11px] text-gray-400">---</td>
                                    <td className="px-2 text-center">
                                        {/* Rate Diff and Benefit display removed as per user request (moved to OTP card) */}
                                        {!charge.isRedemption && <span className="text-gray-400">---</span>}
                                    </td>
                                    <td className="px-2 text-right font-mono text-gray-400">
                                        {/* Benefit display removed as per user request (moved to OTP card) */}
                                        ---
                                    </td>
                                    <td className="px-2 text-right font-mono text-[11px] text-gray-800">{charge.weight ? Number(charge.weight).toFixed(3) : '---'}</td>
                                    <td className="px-2 text-right font-mono font-bold text-[11px]">{Number(charge.amount).toFixed(0)}</td>
                                    <td className="px-2 text-right font-mono text-[10px] text-gray-400">{Number(charge.gstAmount).toFixed(0)}</td>
                                    <td className="px-2 text-right font-mono font-black text-[12px] text-primary/80">{Number(charge.total).toFixed(0)}</td>
                                </tr>
                            ))}
                            {oldGoldItems.map((og, ogIndex) => (
                                <tr key={`og-${ogIndex}`} className="bg-amber-50/30 italic">
                                    <td className="px-1 text-center"><button onClick={() => setOldGoldItems(prev => prev.filter((_, i) => i !== ogIndex))} className="text-red-400 hover:text-red-600"><FaTrash size={9} /></button></td>
                                    <td className="px-2 font-bold text-[11px] text-amber-900">{og.description || 'Old Gold'}</td>
                                    <td className="px-2 text-[10px] text-amber-600 uppercase">OLD GOLD</td>
                                    <td className="px-2 text-center font-bold text-[11px]">1</td>
                                    <td className="px-2 text-right font-mono text-[11px] text-amber-800">{Number(og.grossWeight).toFixed(3)}</td>
                                    <td className="px-2 text-center text-amber-500">Exch</td>
                                    <td className="px-2 text-right font-mono text-gray-400">---</td>
                                    <td className="px-2 text-right font-mono text-amber-800">{Number(og.netWeight).toFixed(3)}</td>
                                    <td className="px-2 text-right font-mono font-bold text-[11px] text-amber-900">-{Number(og.amount).toFixed(0)}</td>
                                    <td className="px-2 text-right font-mono text-gray-400">---</td>
                                    <td className="px-2 text-right font-mono font-black text-[12px] text-amber-900">-{Number(og.amount).toFixed(0)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {/* Right Side: Sidebar Action Buttons */}
                <div className="w-full md:w-64 border-l border-gray-200 p-3 flex flex-col gap-3" style={{ backgroundColor: `${theme.primaryColor}05` }}>
                    <div className="text-[10px] font-black uppercase tracking-[0.2em] mb-1" style={{ color: theme.primaryColor }}>Actions</div>
                    <div className="grid grid-cols-2 gap-2 flex-1 items-start content-start">
                        {/* Row 1 */}
                        <button
                            onClick={() => setShowOtherChargesModal(true)}
                            disabled={processing}
                            className="w-full aspect-square md:aspect-auto md:h-14 flex flex-col items-center justify-center gap-1.5 rounded-xl bg-white border-l-4 shadow-sm transition-all hover:bg-gray-50 hover:shadow-md active:scale-95 uppercase tracking-wider group"
                            style={{ borderLeftColor: theme.primaryColor }}
                        >
                            <FaLayerGroup size={18} style={{ color: theme.primaryColor }} />
                            <span className="text-[10px] font-bold text-gray-700">Charges</span>
                        </button>
                        <button
                            onClick={() => setShowOldGoldModal(true)}
                            disabled={processing}
                            className="w-full aspect-square md:aspect-auto md:h-14 flex flex-col items-center justify-center gap-1.5 rounded-xl bg-white border-l-4 shadow-sm transition-all hover:bg-gray-50 hover:shadow-md active:scale-95 relative uppercase tracking-wider group"
                            style={{ borderLeftColor: '#600000' }}
                        >
                            <FaGem size={18} style={{ color: '#600000' }} />
                            <span className="text-[10px] font-bold text-gray-700">Old Gold</span>
                            {oldGoldItems.length > 0 && <div className="absolute top-1 right-1 bg-yellow-400 text-black text-[8px] font-bold px-1.5 rounded-full shadow-sm">{oldGoldItems.length}</div>}
                        </button>

                        {/* Row 2 */}
                        <button
                            onClick={() => {
                                if (!headerData.customerId) return toast.warning("Please select a customer first.");
                                setShowVoucherModal(true);
                            }}
                            disabled={processing}
                            className="w-full aspect-square md:aspect-auto md:h-14 flex flex-col items-center justify-center gap-1.5 rounded-xl bg-white border-l-4 shadow-sm transition-all hover:bg-gray-50 hover:shadow-md active:scale-95 uppercase tracking-wider group relative"
                            style={{ borderLeftColor: theme.primaryColor }}
                        >
                            <FaLayerGroup size={18} style={{ color: theme.primaryColor }} />
                            <span className="text-[10px] font-bold text-gray-700">Vouchers</span>
                            {(redeemedVouchers.advances.length > 0 || redeemedVouchers.schemes.length > 0) && (
                                <div className="absolute top-1 right-1 bg-green-500 text-white text-[8px] font-bold px-1.5 rounded-full shadow-sm animate-pulse">
                                    {(redeemedVouchers.advances.length + redeemedVouchers.schemes.length)}
                                </div>
                            )}
                        </button>
                        <button
                            onClick={handleReset}
                            disabled={processing}
                            className="w-full aspect-square md:aspect-auto md:h-14 flex flex-col items-center justify-center gap-1.5 rounded-xl bg-white border-l-4 shadow-sm transition-all hover:bg-gray-50 hover:shadow-md active:scale-95 uppercase tracking-wider group"
                            style={{ borderLeftColor: theme.primaryColor }}
                        >
                            <FaUndo size={18} style={{ color: theme.primaryColor }} />
                            <span className="text-[10px] font-bold text-gray-700">Reset</span>
                        </button>

                        {/* Row 3 */}
                        <button
                            onClick={() => setConfirmModal({
                                isOpen: true,
                                title: 'Save as Estimate',
                                message: 'Do you want to save this transaction as a Sales Estimate? This will be available in the Sales Estimate section for future tracking.',
                                onConfirm: () => handleSave('ESTIMATE'),
                                variant: 'info',
                                confirmLabel: 'Yes, Save'
                            })}
                            disabled={processing}
                            className="w-full aspect-square md:aspect-auto md:h-14 flex flex-col items-center justify-center gap-1.5 rounded-xl bg-white border-l-4 shadow-sm transition-all hover:bg-gray-50 hover:shadow-md active:scale-95 uppercase tracking-wider group"
                            style={{ borderLeftColor: theme.primaryColor }}
                        >
                            <FaFileInvoice size={18} style={{ color: theme.primaryColor }} />
                            <span className="text-[10px] font-bold text-gray-700">Save Estimate</span>
                        </button>
                        <button
                            onClick={() => setPrintData({ items, headerData, totals, company })}
                            disabled={processing}
                            className="w-full aspect-square md:aspect-auto md:h-14 flex flex-col items-center justify-center gap-1.5 rounded-xl bg-white border-l-4 shadow-sm transition-all hover:bg-gray-50 hover:shadow-md active:scale-95 uppercase tracking-wider group"
                            style={{ borderLeftColor: theme.primaryColor }}
                        >
                            <FaPrint size={18} style={{ color: theme.primaryColor }} />
                            <span className="text-[10px] font-bold text-gray-700">Print</span>
                        </button>

                        {/* Row 4 */}
                        <button
                            onClick={() => {
                                setConfirmModal({
                                    isOpen: true,
                                    title: 'Approve & Complete Sale?',
                                    message: 'This will deduct stock, post accounts, and complete calculations.',
                                    variant: 'success',
                                    confirmLabel: 'Approve',
                                    onConfirm: () => handleSave('APPROVED')
                                });
                            }}
                            disabled={processing}
                            className="w-full aspect-square md:aspect-auto md:h-14 flex flex-col items-center justify-center gap-1.5 rounded-xl bg-white border-l-4 shadow-sm transition-all hover:bg-gray-50 hover:shadow-md active:scale-95 uppercase tracking-wider group"
                            style={{ borderLeftColor: theme.primaryColor }}
                        >
                            <FaCheckCircle size={18} style={{ color: theme.primaryColor }} />
                            <span className="text-[10px] font-bold text-gray-700">Approve</span>
                        </button>
                        <button
                            onClick={() => router.push('/dashboard')}
                            disabled={processing}
                            className="w-full aspect-square md:aspect-auto md:h-14 flex flex-col items-center justify-center gap-1.5 rounded-xl bg-white border-l-4 shadow-sm transition-all hover:bg-gray-50 hover:shadow-md active:scale-95 uppercase tracking-wider group"
                            style={{ borderLeftColor: theme.primaryColor }}
                        >
                            <FaSignOutAlt size={18} style={{ color: theme.primaryColor }} />
                            <span className="text-[10px] font-bold text-gray-700">Exit</span>
                        </button>
                    </div>
                </div>
            </div>

            {/* --- FOOTER SECTION --- */}
            <div className="border-t px-6 py-4 flex flex-col md:flex-row items-center justify-between gap-6 shadow-[0_-4px_20px_rgba(0,0,0,0.1)] z-20" style={{ backgroundColor: theme.primaryColor, borderColor: `${theme.primaryColor}Dark` }}>
                {/* Left Section: Totals Grid */}
                {(() => {
                    const advanceTotal = redeemedVouchers.advances.reduce((sum, a) => sum + parseFloat(a.amount || 0), 0);
                    const schemeTotal = redeemedVouchers.schemes.reduce((sum, s) => sum + parseFloat(s.total || 0), 0);
                    const returnTotal = Math.abs(items.filter(i => i.isReturn).reduce((sum, i) => sum + parseFloat(i.grandTotal || 0), 0));
                    const ogTotal = oldGoldMode === 'EXCHANGE' ? oldGoldItems.reduce((sum, o) => sum + parseFloat(o.amount || 0), 0) : 0;
                    
                    return (
                        <div className="flex-1 grid grid-cols-2 lg:flex lg:flex-wrap gap-x-8 gap-y-4 w-full">
                            <div className="flex flex-col items-start gap-0.5 min-w-16">
                                <span className="text-[10px] font-bold uppercase tracking-widest text-white/60">Gross</span>
                                <span className="text-sm font-bold font-mono tracking-tight text-white">{totals.grossWeight?.toFixed(3) || "0.000"}</span>
                            </div>
                            <div className="flex flex-col items-start gap-0.5 min-w-16">
                                <span className="text-[10px] font-bold uppercase tracking-widest text-white/60 text-green-300">Sales WT</span>
                                <span className="text-sm font-bold font-mono tracking-tight text-green-200">{totals.salesNetWeight?.toFixed(3) || "0.000"}</span>
                            </div>
                            <div className="flex flex-col items-start gap-0.5 min-w-16">
                                <span className="text-[10px] font-bold uppercase tracking-widest text-white/60 text-red-300">Ret WT</span>
                                <span className="text-sm font-bold font-mono tracking-tight text-red-200">{totals.returnNetWeight?.toFixed(3) || "0.000"}</span>
                            </div>
                            <div className="flex flex-col items-start gap-0.5 min-w-16">
                                <span className="text-[10px] font-bold uppercase tracking-widest text-white/60">Net WT</span>
                                <span className="text-sm font-bold font-mono tracking-tight text-white">{totals.netWeight?.toFixed(3) || "0.000"}</span>
                            </div>
                            <div className="flex flex-col items-start gap-0.5 min-w-16">
                                <span className="text-[10px] font-bold uppercase tracking-widest text-white/60">Stone</span>
                                <span className="text-sm font-bold font-mono tracking-tight text-white">{totals.stoneWeight?.toFixed(3) || "0.000"}</span>
                            </div>
                            <div className="flex flex-col items-start gap-0.5 min-w-16 border-r border-white/20 pr-8">
                                <span className="text-[10px] font-bold uppercase tracking-widest text-white/60">Pure</span>
                                <span className="text-sm font-bold font-mono tracking-tight text-white">{totals.pureWeight?.toFixed(3) || "0.000"}</span>
                            </div>
                            
                            <div className="flex flex-col items-start gap-0.5 min-w-20">
                                <span className="text-[10px] font-bold uppercase tracking-widest text-white/60">Taxable</span>
                                <span className="text-sm font-bold font-mono tracking-tight text-white">₹{totals.salesTaxable.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
                            </div>
                            <div className="flex flex-col items-start gap-0.5 min-w-16 border-r border-white/20 pr-8 shadow-sm">
                                <span className="text-[10px] font-bold uppercase tracking-widest text-white/60">GST</span>
                                <span className="text-sm font-bold font-mono tracking-tight text-white">₹{totals.totalTax.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
                            </div>
                            
                            <div className="flex flex-col items-start gap-0.5 min-w-20">
                                <span className="text-[10px] font-bold uppercase tracking-widest text-white/60">Net Total</span>
                                <span className="text-sm font-bold font-mono tracking-tight text-white">₹{totals.grandTotal.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
                            </div>

                            {/* Conditional Deductions */}
                            {returnTotal > 0 && (
                                <div className="flex flex-col items-start gap-0.5">
                                    <span className="text-[10px] font-bold uppercase tracking-widest text-red-300">Return</span>
                                    <span className="text-sm font-bold font-mono tracking-tight text-red-200">-₹{returnTotal.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
                                </div>
                            )}
                            {ogTotal > 0 && (
                                <div className="flex flex-col items-start gap-0.5">
                                    <span className="text-[10px] font-bold uppercase tracking-widest text-amber-300">Old Gold</span>
                                    <span className="text-sm font-bold font-mono tracking-tight text-amber-200">-₹{ogTotal.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
                                </div>
                            )}
                            {advanceTotal > 0 && (
                                <div className="flex flex-col items-start gap-0.5">
                                    <span className="text-[10px] font-bold uppercase tracking-widest text-green-300">Advance</span>
                                    <span className="text-sm font-bold font-mono tracking-tight text-green-200">-₹{advanceTotal.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
                                </div>
                            )}
                            {schemeTotal > 0 && (
                                <div className="flex flex-col items-start gap-0.5">
                                    <span className="text-[10px] font-bold uppercase tracking-widest text-purple-300">Scheme</span>
                                    <span className="text-sm font-bold font-mono tracking-tight text-purple-200">-₹{schemeTotal.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
                                </div>
                            )}
                        </div>
                    );
                })()}

                {/* Right Section: Large Total Box */}
                <div className="w-full md:w-[320px] h-24 relative rounded-xl shadow-inner overflow-hidden flex items-center px-6 border-l-4 border-white/20" style={{ backgroundColor: 'rgba(0,0,0,0.15)' }}>
                    <div className="absolute top-0 right-0 p-4 opacity-10 translate-x-4 -translate-y-4">
                        <FaWallet size={80} className="text-white" />
                    </div>
                    
                    <div className="flex flex-col justify-center relative z-10 w-full">
                        <div className="flex items-center justify-between mb-0.5">
                            <span className="text-[10px] font-black text-white/60 uppercase tracking-[0.2em]">Net Balance Due</span>
                        </div>
                        <div className="flex items-baseline gap-1 break-all">
                            <span className="text-xl font-bold text-white/70">₹</span>
                            <span className="text-4xl lg:text-5xl font-bold text-white font-mono tracking-tighter leading-none truncate">
                                {(() => {
                                    const ogDeduction = oldGoldMode === 'EXCHANGE' ? oldGoldItems.reduce((s, o) => s + parseFloat(o.amount || 0), 0) : 0;
                                    
                                    // Note: voucher redemptions are now baked into 'totals.grandTotal' via negative otherCharges.
                                    // We only subtract Old Gold Exchange here if it's not already in grandTotal.
                                    const netBalance = totals.grandTotal - ogDeduction;
                                    return Math.abs(netBalance).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
                                })()}
                            </span>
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
                    headerData.isEstimate ? (
                        <RetailEstimationPrint
                            ref={printRef}
                            estimate={{
                                ...printData.headerData,
                                items: (printData.items || []).map(i => ({
                                    ...i,
                                    name: i.productName,
                                    total: i.finalAmount,
                                    taxAmount: i.gstAmount,
                                    purity: i.salesTouch
                                })),
                                totalAmount: printData.totals?.grandTotal || 0,
                                subTotal: printData.totals?.totalAmount || 0,
                                taxAmount: printData.totals?.totalTax || 0,
                                discountAmount: printData.headerData?.discountAmount || 0,
                                roundOffAmount: printData.headerData?.roundOffAmount || 0,
                                paidAmount: printData.headerData?.paidAmount || 0,
                                balanceAmount: (printData.totals?.grandTotal || 0) - (printData.headerData?.paidAmount || 0),
                                invoiceNumber: (printData.headerData?.billSeries || 'MAIN') + '-' + (printData.headerData?.id || 'DRAFT'),
                                saleDate: printData.headerData?.billDate || new Date().toISOString(),
                                salesman: { name: salesmen.find(s => s.id === parseInt(printData.headerData?.salesmanId))?.name || 'ADMIN' }
                            }}
                            company={company}
                        />
                    ) : (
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
                    )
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
                isLoading={processing}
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
                        products={products}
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
            {
                showVoucherModal && (
                    <VoucherRedemptionModal
                        isOpen={showVoucherModal}
                        onClose={() => setShowVoucherModal(false)}
                        customerId={headerData.customerId}
                        branchId={headerData.branchId}
                        requireApproval={branches.find(b => b.id.toString() === headerData.branchId?.toString())?.settlementApproval !== false}
                        boardRate={headerData.boardRate}
                        appliedRedemptions={redeemedVouchers}
                        preFetchedData={vouchersPreFetch}
                        onSave={(redemptions) => {
                            setRedeemedVouchers(redemptions);
                            syncRedemptionsToOtherCharges(redemptions);
                            toast.success("Voucher redemptions applied to bill");
                        }}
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
