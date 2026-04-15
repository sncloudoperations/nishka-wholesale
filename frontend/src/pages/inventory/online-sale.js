import { useState, useEffect, useRef, useCallback, Fragment } from 'react';
import api, { getServerUrl } from '@/lib/api';
import {
    FiPlus, FiTrash2, FiSend, FiPrinter, FiSearch, FiLayers, FiChevronDown,
    FiChevronRight, FiCheck, FiX, FiAlertTriangle, FiClock, FiTruck, FiPackage,
    FiFilter, FiRefreshCw, FiDownload, FiEye, FiCheckCircle, FiSlash, FiActivity,
    FiMapPin, FiUser, FiXCircle, FiMaximize2, FiMinimize2
} from 'react-icons/fi';
import { FaBarcode } from 'react-icons/fa';
import { BsGridFill } from 'react-icons/bs';
import { useReactToPrint } from 'react-to-print';
import { toast } from 'react-toastify';
import SearchableSelect from '@/components/SearchableSelect';
import { useTheme } from '@/context/ThemeContext';
import OnlineSaleBulkModal from '@/components/OnlineSaleBulkModal';
import ExpandableBarcodeRow from '@/components/ExpandableBarcodeRow';
import useFullScreen from '@/hooks/useFullScreen';
import Head from 'next/head';

// ─── Status Config ────────────────────────────────────────────────
const STATUS_CONFIG = {
    DRAFT: { label: 'Draft', color: 'bg-slate-100 text-slate-600', dot: 'bg-slate-400' },
    PENDING: { label: 'Pending Approval', color: 'bg-amber-100 text-amber-700', dot: 'bg-amber-400' },
    APPROVED: { label: 'Approved', color: 'bg-blue-100 text-blue-700', dot: 'bg-blue-400' },
    DISPATCHED: { label: 'Dispatched', color: 'bg-indigo-100 text-indigo-700', dot: 'bg-indigo-400' },
    RECEIVED: { label: 'Received', color: 'bg-emerald-100 text-emerald-700', dot: 'bg-emerald-400' },
    CANCELLED: { label: 'Cancelled', color: 'bg-red-100 text-red-600', dot: 'bg-red-400' },
    CANCELLATION_REQUESTED: { label: 'Cancel Requested', color: 'bg-pink-100 text-pink-700', dot: 'bg-pink-400' },
};

const TRANSFER_TYPES = ['NORMAL', 'CONSIGNMENT', 'REPAIR'];

function StatusBadge({ status }) {
    const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.DRAFT;
    return (
        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${cfg.color}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`}></span>
            {cfg.label}
        </span>
    );
}

// ─── Main Component ───────────────────────────────────────────────
export default function OnlineSale() {
    const { theme } = useTheme();
    const [activeTab, setActiveTab] = useState('new');
    const [currentUser, setCurrentUser] = useState(null);
    const [branches, setBranches] = useState([]);
    const [company, setCompany] = useState(null);

    // New Sale State
    const [fromBranchId, setFromBranchId] = useState('');
    const [toBranchId, setToBranchId] = useState('');
    const [transferType, setTransferType] = useState('NORMAL');
    const [remarks, setRemarks] = useState('');
    const [items, setItems] = useState([]);
    const [barcodeInput, setBarcodeInput] = useState('');
    const [scanning, setScanning] = useState(false);
    const [showBulkModal, setShowBulkModal] = useState(false);
    const [expandedRows, setExpandedRows] = useState(new Set());
    const [headerCollapsed, setHeaderCollapsed] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [isLoaded, setIsLoaded] = useState(false);
    const [globalMetalRate, setGlobalMetalRate] = useState('');
    const [taxPercent, setTaxPercent] = useState(3);
    const [roundOff, setRoundOff] = useState(0);

    // History State
    const [onlineSales, setOnlineSales] = useState([]);
    const [totalSales, setTotalSales] = useState(0);
    const [historyTab, setHistoryTab] = useState('outgoing');
    const [filterStatus, setFilterStatus] = useState('');
    const [filterBranchId, setFilterBranchId] = useState('');
    const [filterSearch, setFilterSearch] = useState('');
    const [historyPage, setHistoryPage] = useState(1);
    const [loadingHistory, setLoadingHistory] = useState(false);
    const [selectedForPrint, setSelectedForPrint] = useState(null);
    const [confirmConfig, setConfirmConfig] = useState({ show: false, title: '', message: '', action: null, type: 'primary' });

    const barcodeRef = useRef(null);
    const saleItemsRef = useRef(null);
    const printRef = useRef(null);
    const { isFullscreen, fullscreenElement, toggleFullScreen } = useFullScreen();
    const handlePrint = useReactToPrint({ contentRef: printRef });
    const isSaleItemsFullscreen = isFullscreen && fullscreenElement === saleItemsRef.current;

    // History extra state
    const [showPrintModal, setShowPrintModal] = useState(false);
    const [showLifecycleModal, setShowLifecycleModal] = useState(false);
    const [lifecycleOrder, setLifecycleOrder] = useState(null);
    // Cancel request state
    const [showCancelRequestModal, setShowCancelRequestModal] = useState(false);
    const [requestingCancelOrder, setRequestingCancelOrder] = useState(null);
    const [showDetailsModal, setShowDetailsModal] = useState(false);
    const [selectedSaleForDetails, setSelectedSaleForDetails] = useState(null);
    const [cancelReason, setCancelReason] = useState('');
    const [cancelApprovers, setCancelApprovers] = useState([]);
    const [selectedCancelAdminId, setSelectedCancelAdminId] = useState('');
    const [cancelRequestStatuses, setCancelRequestStatuses] = useState({}); // { onlineSaleId: { status, requestId, adminName } }
    const cancelPollingRef = useRef({});

    // Requests Tab State
    const [pendingRequests, setPendingRequests] = useState([]);
    const [loadingRequests, setLoadingRequests] = useState(false);
    const [requestActionLoading, setRequestActionLoading] = useState(null); // ID of request being processed

    // Margin Master State
    const [marginConfigs, setMarginConfigs] = useState([]);
    const [stoneMarginConfigs, setStoneMarginConfigs] = useState([]);

    const fetchMarginConfigs = async () => {
        try {
            const [metalRes, stoneRes] = await Promise.all([
                api.get('/margin-master', { params: { isActive: true } }),
                api.get('/stone-margin-master', { params: { isActive: true } })
            ]);
            setMarginConfigs(metalRes.data);
            setStoneMarginConfigs(stoneRes.data);
        } catch (err) {
            console.error('Failed to fetch margins', err);
        }
    };

    const getMetalMarginPercentage = (item) => {
        if (!fromBranchId || !toBranchId) return 0;
        const cfg = marginConfigs.find(c =>
            c.fromBranchId?.toString() === fromBranchId.toString() &&
            c.toBranchId?.toString() === toBranchId.toString() &&
            (c.categoryId?.toString() === item.categoryId?.toString() || c.category?.name === item.categoryName)
        );
        return cfg ? parseFloat(cfg.marginPercentage) : 0;
    };

    const getStoneMarginDetails = (item) => {
        if (!fromBranchId || !toBranchId || !Array.isArray(item.stones)) {
            return { percentage: 0, amount: 0 };
        }

        const amount = item.stones.reduce((sum, stone) => {
            const cfg = stoneMarginConfigs.find(c =>
                c.fromBranchId?.toString() === fromBranchId.toString() &&
                c.toBranchId?.toString() === toBranchId.toString() &&
                c.stoneId?.toString() === stone.stoneId?.toString()
            );
            const pct = cfg ? parseFloat(cfg.marginPercentage) : 0;
            return sum + ((parseFloat(stone.amount || 0) || 0) * (pct / 100));
        }, 0);
        const stoneCost = parseFloat(item.stoneCost || item.stoneCharge || 0);
        return {
            percentage: stoneCost > 0 ? (amount / stoneCost) * 100 : 0,
            amount
        };
    };

    const applyMargins = (item) => {
        const metalMarginPercentage = getMetalMarginPercentage(item);
        const stoneMargin = getStoneMarginDetails(item);
        const effectiveMetal = (globalMetalRate && !isNaN(parseFloat(globalMetalRate)))
            ? parseFloat(globalMetalRate) * (parseFloat(item.netWeight || 0) || 0)
            : parseFloat(item.metalCost || 0);
        const metalMarginAmount = effectiveMetal * (metalMarginPercentage / 100);
        const marginAmount = metalMarginAmount + stoneMargin.amount;

        return {
            ...item,
            metalMarginPercentage,
            metalMarginAmount,
            stoneMarginPercentage: stoneMargin.percentage,
            stoneMarginAmount: stoneMargin.amount,
            marginPercentage: metalMarginPercentage,
            marginAmount
        };
    };

    // ─── Init ─────────────────────────────────────────────────────
    useEffect(() => {
        const user = JSON.parse(localStorage.getItem('user') || '{}');
        setCurrentUser(user);
        
        // Initial defaults if no persistence
        setFromBranchId(user.branchId?.toString() || '');
        
        // Load Persisted State
        const savedState = localStorage.getItem('onlineSaleDraftState');
        if (savedState) {
            try {
                const parsed = JSON.parse(savedState);
                if (parsed.items) setItems(parsed.items);
                if (parsed.toBranchId) setToBranchId(parsed.toBranchId);
                if (parsed.transferType) setTransferType(parsed.transferType);
                if (parsed.remarks) setRemarks(parsed.remarks);
                // Only restore fromBranchId if user is admin, else keep branch-locked default
                if (user.role === 'admin' && parsed.fromBranchId) setFromBranchId(parsed.fromBranchId);
            } catch (e) {
                console.error("Failed to load persistence", e);
            }
        }
        
        setIsLoaded(true);

        api.get('/branches').then(r => setBranches(r.data)).catch(console.error);
        api.get('/company').then(r => setCompany(r.data)).catch(console.error);
        fetchMarginConfigs();
    }, []);

    // Save State on Change
    useEffect(() => {
        if (!isLoaded) return;
        const stateToSave = {
            fromBranchId,
            toBranchId,
            transferType,
            remarks,
            items
        };
        localStorage.setItem('onlineSaleDraftState', JSON.stringify(stateToSave));
    }, [fromBranchId, toBranchId, transferType, remarks, items, isLoaded]);

    // Update margins when branch pair or margin masters change
    useEffect(() => {
        if (!isLoaded) return;
        setItems(prev => prev.map(item => applyMargins(item)));
    }, [fromBranchId, toBranchId, marginConfigs, stoneMarginConfigs, globalMetalRate, isLoaded]);

    // Prevent Data Loss on Close
    useEffect(() => {
        const handleBeforeUnload = (e) => {
            if (items.length > 0) {
                const msg = "You have unsaved items in your sale. Are you sure you want to leave?";
                e.returnValue = msg;
                return msg;
            }
        };
        window.addEventListener('beforeunload', handleBeforeUnload);
        return () => window.removeEventListener('beforeunload', handleBeforeUnload);
    }, [items]);

    useEffect(() => {
        if (activeTab === 'history') fetchHistory();
        if (activeTab === 'requests') fetchPendingRequests();
        return () => {
            // Cleanup polling on tab change or unmount
            Object.values(cancelPollingRef.current).forEach(clearInterval);
            cancelPollingRef.current = {};
        };
    }, [activeTab, historyTab, filterStatus, filterSearch, historyPage]);

    useEffect(() => {
        if (scanning && barcodeRef.current) barcodeRef.current.focus();
    }, [scanning]);

    // ─── Fetch History ────────────────────────────────────────────
    const fetchHistory = async () => {
        setLoadingHistory(true);
        try {
            const { data } = await api.get('/online-sales', {
                params: {
                    type: historyTab,
                    status: filterStatus || undefined,
                    search: filterSearch || undefined,
                    branchId: filterBranchId || undefined,
                    page: historyPage
                }
            });
            const sales = data.onlineSales || data;
            setOnlineSales(sales);
            setTotalSales(data.total || sales.length);

            // Fetch cancellation request statuses
            const statusMap = {};
            await Promise.allSettled(
                sales.map(async (sale) => {
                    try {
                        const { data: statusData } = await api.get(`/online-sales/${sale.id}/cancel-status`);
                        if (statusData && statusData.status) {
                            statusMap[sale.id] = {
                                status: statusData.status,
                                requestId: statusData.id,
                                adminName: statusData.admin?.name || statusData.admin?.username
                            };
                            if (statusData.status === 'PENDING') startCancelPolling(sale.id);
                        }
                    } catch (e) { /* silent */ }
                })
            );
            setCancelRequestStatuses(prev => ({ ...prev, ...statusMap }));
        } catch (e) {
            console.error(e);
        } finally {
            setLoadingHistory(false);
        }
    };

    const startCancelPolling = (saleId) => {
        if (cancelPollingRef.current[saleId]) return;
        cancelPollingRef.current[saleId] = setInterval(async () => {
            try {
                const { data } = await api.get(`/online-sales/${saleId}/cancel-status`);
                if (data && data.status !== 'PENDING') {
                    clearInterval(cancelPollingRef.current[saleId]);
                    delete cancelPollingRef.current[saleId];
                    setCancelRequestStatuses(prev => ({ 
                        ...prev, 
                        [saleId]: { 
                            status: data.status, 
                            requestId: data.id, 
                            adminName: data.admin?.name || data.admin?.username 
                        } 
                    }));
                    if (data.status === 'APPROVED') {
                        toast.success(`Online Sale cancellation was approved!`);
                        fetchHistory();
                    } else if (data.status === 'REJECTED') {
                        toast.error(`Online Sale cancellation was rejected${data.adminNote ? `: ${data.adminNote}` : ''}`);
                    }
                }
            } catch (e) { /* silent */ }
        }, 5000);
    };

    const initiateCancelRequest = async (order) => {
        setRequestingCancelOrder(order);
        setCancelReason('');
        setSelectedCancelAdminId('');
        try {
            // Reuse branch-admins endpoint if applicable, or fallback to general admin search
            const { data } = await api.get('/sales/branch-admins');
            setCancelApprovers(data || []);
            if (data?.length === 1) setSelectedCancelAdminId(data[0].id.toString());
        } catch (e) {
            setCancelApprovers([]);
        }
        setShowCancelRequestModal(true);
    };

    const submitCancelRequest = async () => {
        if (!cancelReason.trim()) {
            toast.warning('Please provide a reason for cancellation');
            return;
        }
        if (!selectedCancelAdminId) {
            toast.warning('Please select an approver');
            return;
        }

        try {
            const { data } = await api.post(`/online-sales/${requestingCancelOrder.id}/cancel-request`, {
                reason: cancelReason,
                adminId: selectedCancelAdminId
            });
            toast.info(`Cancellation request sent to ${data.request?.admin?.name || 'admin'}. Waiting for approval...`);
            setShowCancelRequestModal(false);
            setCancelRequestStatuses(prev => ({ 
                ...prev, 
                [requestingCancelOrder.id]: { 
                    status: 'PENDING', 
                    requestId: data.request.id 
                } 
            }));
            startCancelPolling(requestingCancelOrder.id);
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to send cancellation request');
        }
    };

    // ─── Barcode Scan ──────────────────────────────────────────────
    const handleBarcodeScan = async (e) => {
        if (e.key !== 'Enter') return;
        const code = barcodeInput.trim();
        if (!code) return;

        if (items.some(i => i.barcodeNo === code)) {
            toast.warning(`⚠️ SKU "${code}" already added!`);
            setBarcodeInput('');
            return;
        }

        try {
            const { data } = await api.get(`/online-sales/sku/${code}`, { params: { branchId: fromBranchId } });
            addItem(data);
            setBarcodeInput('');
            toast.success(`✅ ${data.barcodeNo} — ${data.modelName} added`);
            try { new Audio('/beep.mp3').play(); } catch (_) { }
        } catch (err) {
            toast.error(err.response?.data?.error || 'SKU not found');
            setBarcodeInput('');
        }
    };

    const addItem = (sku) => {
        const newItem = {
            ...sku,
            quantity: 1,
            // Use API-returned metalCost directly (already mapped from barcode.metalCost || purchaseCost)
            metalCost: parseFloat(sku.metalCost || sku.purchaseCost || 0),
            stoneCost: parseFloat(sku.stoneCost || sku.stoneCharge || 0),
            makingCost: parseFloat(sku.makingCost || 0),
            baseTouch: sku.baseTouch || '',
            touch: parseFloat(sku.touch || 0),
            touchCode: sku.touchCode || '',
            hsnCode: sku.hsnCode || '',
            taxPercent: parseFloat(sku.taxPercent || 0),
            marginPercentage: 0,
            marginAmount: 0,
            metalMarginPercentage: 0,
            metalMarginAmount: 0,
            stoneMarginPercentage: 0,
            stoneMarginAmount: 0,
            _newlyAdded: true
        };

        setItems(prev => [...prev, applyMargins(newItem)]);
        setTimeout(() => {
            setItems(prev => prev.map(i => i.barcodeNo === sku.barcodeNo ? { ...i, _newlyAdded: false } : i));
        }, 2000);
    };

    const handleBulkAdd = (selected) => {
        const newItems = selected.filter(s => !items.some(i => i.barcodeNo === s.barcodeNo));
        if (newItems.length < selected.length) {
            toast.warning(`${selected.length - newItems.length} duplicate(s) skipped`);
        }
        const itemsToAdd = newItems.map(s => applyMargins({
            ...s,
            quantity: 1,
            metalCost: parseFloat(s.metalCost || s.purchaseCost || 0),
            stoneCost: parseFloat(s.stoneCost || s.stoneCharge || 0),
            makingCost: parseFloat(s.makingCost || 0),
            overrideMetalValue: '',
            baseTouch: s.baseTouch || '',
            touch: parseFloat(s.touch || 0),
            touchCode: s.touchCode || '',
            hsnCode: s.hsnCode || '',
            taxPercent: parseFloat(s.taxPercent || 0),
            marginPercentage: 0,
            marginAmount: 0,
            metalMarginPercentage: 0,
            metalMarginAmount: 0,
            stoneMarginPercentage: 0,
            stoneMarginAmount: 0
        }));
        setItems(prev => [...prev, ...itemsToAdd]);
        setShowBulkModal(false);
        toast.success(`${newItems.length} items added`);
    };

    const removeItem = (barcodeNo) => setItems(prev => prev.filter(i => i.barcodeNo !== barcodeNo));

    const updateItem = (barcodeNo, field, value) => {
        setItems(prev => prev.map(i => i.barcodeNo === barcodeNo ? { ...i, [field]: value } : i));
    };

    // GST Breakdown based on state
    const sourceBranch = branches.find(b => b.id.toString() === fromBranchId);
    const destBranch = branches.find(b => b.id.toString() === toBranchId);
    const isInterState = sourceBranch && destBranch && sourceBranch.state?.trim().toLowerCase() !== destBranch.state?.trim().toLowerCase();

    const totals = items.reduce((acc, i) => {
        const q = parseFloat(i.quantity || 1);
        const netWt = parseFloat(i.netWeight || 0);

        // Rate-based Metal Value: globalMetalRate (per gram) × Net Weight
        // Falls back to original metalCost if no global rate is entered.
        let effectiveMetal = 0;
        if (globalMetalRate && !isNaN(parseFloat(globalMetalRate))) {
            effectiveMetal = parseFloat(globalMetalRate) * netWt;
        } else {
            effectiveMetal = parseFloat(i.metalCost || 0);
        }

        acc.grossWt += parseFloat(i.grossWeight || 0) * q;
        acc.netWt += netWt * q;
        acc.stoneWt += parseFloat(i.stoneWeight || 0) * q;
        acc.metalCost += effectiveMetal * q;
        acc.stoneCost += parseFloat(i.stoneCost || 0) * q;
        acc.makingCost += parseFloat(i.makingCost || 0) * q;

        const itemTaxPercent = parseFloat(i.taxPercent || 0);
        const taxableValue = (effectiveMetal + parseFloat(i.stoneCost || 0) + parseFloat(i.makingCost || 0));
        
        // Calculate margins separately for profitability tracking.
        const metalMarginPct = parseFloat(i.metalMarginPercentage ?? i.marginPercentage ?? 0);
        const metalMarginAmount = effectiveMetal * (metalMarginPct / 100);
        const stoneMarginAmount = parseFloat(i.stoneMarginAmount || 0);
        const marginAmount = metalMarginAmount + stoneMarginAmount;
        i.metalMarginAmount = metalMarginAmount;
        i.marginAmount = marginAmount; // Update item object for display

        const itemTaxAmount = taxableValue * (itemTaxPercent / 100);
        
        const itemCgst = isInterState ? 0 : (itemTaxAmount / 2);
        const itemSgst = isInterState ? 0 : (itemTaxAmount / 2);
        const itemIgst = isInterState ? itemTaxAmount : 0;

        acc.cgst += itemCgst * q;
        acc.sgst += itemSgst * q;
        acc.igst += itemIgst * q;
        acc.totalTax += itemTaxAmount * q;
        acc.metalMargin += metalMarginAmount * q;
        acc.stoneMargin += stoneMarginAmount * q;
        acc.totalMargin += marginAmount * q;
        acc.totalValue += (taxableValue + itemTaxAmount) * q;
        return acc;
    }, { grossWt: 0, netWt: 0, stoneWt: 0, metalCost: 0, stoneCost: 0, makingCost: 0, totalTax: 0, totalValue: 0, cgst: 0, sgst: 0, igst: 0, metalMargin: 0, stoneMargin: 0, totalMargin: 0 });

    const cgst = totals.cgst;
    const sgst = totals.sgst;
    const igst = totals.igst;

    const netAmount = Math.round(totals.totalValue + parseFloat(roundOff || 0));
    const finalRoundOff = netAmount - (totals.totalValue + parseFloat(roundOff || 0));

    const handleSubmit = async (statusOverride = 'SUBMITTED') => {
        if (!fromBranchId) { toast.error('Select source branch'); return; }
        if (!toBranchId) { toast.error('Select destination branch'); return; }
        if (items.length === 0) { toast.error('Add items to sale'); return; }
        if (toBranchId.toString() === fromBranchId.toString()) { toast.error('Source and destination cannot be same'); return; }

        setSubmitting(true);
        try {
            const payload = {
                fromBranchId, toBranchId, transferType, remarks,
                status: statusOverride,
                totalValue: netAmount,
                totalTaxAmount: totals.totalTax,
                cgstAmount: cgst,
                sgstAmount: sgst,
                igstAmount: igst,
                roundOff: finalRoundOff,
                globalMetalRate: globalMetalRate !== '' ? parseFloat(globalMetalRate) : null,
                items: items.map(i => {
                    const netWt = parseFloat(i.netWeight || 0);
                    // Rate-based metal calculation only
                    const effectiveMetal = (globalMetalRate && !isNaN(parseFloat(globalMetalRate)))
                        ? parseFloat(globalMetalRate) * netWt
                        : parseFloat(i.metalCost || 0);
                    const itemTaxPercent = parseFloat(i.taxPercent || 0);
                    const itemTaxAmount = (effectiveMetal + parseFloat(i.stoneCost || 0) + parseFloat(i.makingCost || 0)) * (itemTaxPercent / 100);

                    const itemCgst = isInterState ? 0 : (itemTaxAmount / 2);
                    const itemSgst = isInterState ? 0 : (itemTaxAmount / 2);
                    const itemIgst = isInterState ? itemTaxAmount : 0;

                    return {
                        barcodeId: i.barcodeId,
                        barcodeNo: i.barcodeNo,
                        productId: i.productId,
                        categoryId: i.categoryId || null,
                        quantity: i.quantity,
                        metalCost: effectiveMetal,
                        stoneCost: i.stoneCost,
                        makingCost: i.makingCost,
                        grossWeight: i.grossWeight,
                        netWeight: i.netWeight,
                        stoneWeight: i.stoneWeight,
                        purity: i.purity,
                        designCode: i.designCode,
                        modelName: i.modelName,
                        categoryName: i.categoryName,
                        salePrice: i.salePrice,
                        hsnCode: i.hsnCode || '',
                        taxPercent: itemTaxPercent,
                        taxAmount: itemTaxAmount,
                        cgstAmount: itemCgst,
                        sgstAmount: itemSgst,
                        igstAmount: itemIgst,
                        totalCost: effectiveMetal + parseFloat(i.stoneCost || 0) + parseFloat(i.makingCost || 0) + itemTaxAmount,
                        baseTouch: i.baseTouch || null,
                        marginPercentage: parseFloat(i.marginPercentage || 0),
                        marginAmount: parseFloat(i.marginAmount || 0),
                        metalMarginPercentage: parseFloat(i.metalMarginPercentage || 0),
                        metalMarginAmount: parseFloat(i.metalMarginAmount || 0),
                        stoneMarginPercentage: parseFloat(i.stoneMarginPercentage || 0),
                        stoneMarginAmount: parseFloat(i.stoneMarginAmount || 0),
                        stones: i.stones || [],
                    };
                })
            };
            const { data } = await api.post('/online-sales', payload);
            const isSubmitted = statusOverride === 'SUBMITTED';
            toast.success(`Online Sale ${data.transferNo} ${isSubmitted ? 'submitted!' : 'saved as draft!'}`);
            
            // Clear draft on success
            setItems([]);
            setToBranchId('');
            setRemarks('');
            localStorage.removeItem('onlineSaleDraftState');

            setActiveTab('history');
            setHistoryTab('outgoing');
        } catch (err) {
            toast.error(err.response?.data?.error || 'Sale failed');
        } finally {
            setSubmitting(false);
        }
    };

    const workflowAction = async (id, action) => {
        const configs = {
            approve: { title: 'Approve Online Sale', message: 'Are you sure you want to approve this online sale?', type: 'primary' },
            dispatch: { title: 'Dispatch Online Sale', message: 'Confirm dispatch of this stock.', type: 'indigo' },
            receive: { title: 'Receive Stock', message: 'Mark this online sale as received?', type: 'emerald' },
            cancel: { title: 'Cancel Online Sale', message: 'Are you sure you want to cancel this online sale?', type: 'red' }
        };

        const config = configs[action];
        setConfirmConfig({
            show: true,
            title: config.title,
            message: config.message,
            type: config.type,
            action: async () => {
                const labels = { approve: 'approved', dispatch: 'dispatched', receive: 'received', cancel: 'cancelled' };
                try {
                    await api.put(`/online-sales/${id}/${action}`);
                    toast.success(`Online Sale ${labels[action]}!`);
                    fetchHistory();
                } catch (err) {
                    toast.error(err.response?.data?.error || `Failed to ${action}`);
                }
                setConfirmConfig(prev => ({ ...prev, show: false }));
            }
        });
    };

    const handleReset = () => {
        setConfirmConfig({
            show: true,
            title: 'Reset Form?',
            message: 'Are you sure you want to clear all entries and reset the form? This cannot be undone.',
            type: 'red',
            action: () => {
                setItems([]);
                setToBranchId('');
                setRemarks('');
                setTransferType('NORMAL');
                // Reset branch to user default
                if (currentUser?.branchId) setFromBranchId(currentUser.branchId.toString());
                
                localStorage.removeItem('onlineSaleDraftState');
                toast.success('Form reset successfully');
                setConfirmConfig(prev => ({ ...prev, show: false }));
            }
        });
    };

    const triggerPrint = (t) => {
        setSelectedForPrint(t);
        setShowPrintModal(true);
    };

    const openLifecycle = (t) => {
        setLifecycleOrder(t);
        setShowLifecycleModal(true);
    };

    const fetchPendingRequests = async () => {
        setLoadingRequests(true);
        try {
            const { data } = await api.get('/online-sales/cancel-requests/pending');
            setPendingRequests(data);
        } catch (err) {
            console.error('Failed to fetch pending requests', err);
            toast.error('Could not load cancellation requests');
        } finally {
            setLoadingRequests(false);
        }
    };

    const handleCancelAction = async (requestId, action) => {
        const title = action === 'APPROVE' ? 'Approve Cancellation' : 'Reject Cancellation';
        const message = action === 'APPROVE' 
            ? 'Are you sure you want to APPROVE this cancellation? Stock will be restored and order will be marked as CANCELLED.'
            : 'Are you sure you want to REJECT this cancellation? The order will remain active.';
        
        setConfirmConfig({
            show: true,
            title,
            message,
            type: action === 'APPROVE' ? 'primary' : 'red',
            action: async () => {
                setRequestActionLoading(requestId);
                try {
                    await api.post(`/online-sales/cancel-requests/${requestId}/action`, { action });
                    toast.success(`Cancellation ${action.toLowerCase()}!`);
                    fetchPendingRequests();
                    if (activeTab === 'history') fetchHistory();
                } catch (err) {
                    toast.error(err.response?.data?.error || `Failed to ${action.toLowerCase()} request`);
                } finally {
                    setRequestActionLoading(null);
                    setConfirmConfig(prev => ({ ...prev, show: false }));
                }
            }
        });
    };

    const toggleRow = (barcodeNo) => {
        setExpandedRows(prev => {
            const next = new Set(prev);
            next.has(barcodeNo) ? next.delete(barcodeNo) : next.add(barcodeNo);
            return next;
        });
    };

    return (
        <div className="min-h-screen bg-slate-50/50">
            <Head>
                <title>Online Sale | {theme.companyProfile?.companyName || 'Jewellery ERP'}</title>
            </Head>

            <div className="bg-white border-b border-slate-200 px-6 py-4 sticky top-0 z-30">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ backgroundColor: `${theme.primaryColor}15` }}>
                            <FiSend size={18} style={{ color: theme.primaryColor }} />
                        </div>
                        <div>
                            <h1 className="text-lg font-black text-slate-800 tracking-tight">Online Sale</h1>
                            <p className="text-[10px] text-slate-400 font-medium uppercase tracking-widest">Digital Order fulfillment</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => setActiveTab('new')}
                            className="px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors"
                        >
                            + New Sale
                        </button>
                    </div>
                </div>

                <div className="flex gap-1 mt-4">
                    {[
                        { key: 'new', label: 'New Sale', icon: FiPlus },
                        { key: 'history', label: 'Sale History', icon: FiClock },
                        { key: 'requests', label: 'Requests', icon: FiCheckCircle, count: pendingRequests.length }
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
                            {tab.count > 0 && (
                                <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-red-500 text-white text-[9px] font-black">
                                    {tab.count}
                                </span>
                            )}
                        </button>
                    ))}
                </div>
            </div>

            {activeTab === 'new' && (
                <div className="px-4 sm:px-6 py-4 w-full">
                    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                    <div className="xl:col-span-12">
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                        <div
                            className="px-4 py-2 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between cursor-pointer select-none hover:bg-slate-100/80 transition-colors"
                            onClick={() => setHeaderCollapsed(c => !c)}
                        >
                            <div className="flex items-center gap-2">
                                <FiLayers size={14} className="text-slate-400" />
                                <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Sale Details</span>
                            </div>
                            <div className="flex items-center gap-1.5 text-slate-400">
                                <span className="text-[9px] uppercase tracking-widest font-bold">{headerCollapsed ? 'Expand' : 'Collapse'}</span>
                                {headerCollapsed ? <FiChevronRight size={14} /> : <FiChevronDown size={14} />}
                            </div>
                        </div>
                        {!headerCollapsed && (
                            <div className="p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end text-xs">
                                <div className="flex flex-col gap-1">
                                    <label className="text-[9px] font-black text-slate-400 uppercase tracking-wider">From Branch *</label>
                                    <div className={`h-9 ${currentUser?.role !== 'admin' ? 'pointer-events-none opacity-60' : ''}`}>
                                        <SearchableSelect
                                            options={branches.map(b => ({ value: b.id.toString(), label: b.name }))}
                                            value={fromBranchId}
                                            onChange={setFromBranchId}
                                            placeholder="Source branch…"
                                            disabled={currentUser?.role !== 'admin'}
                                        />
                                    </div>
                                </div>
                                <div className="flex flex-col gap-1">
                                    <label className="text-[9px] font-black text-slate-400 uppercase tracking-wider">To Branch *</label>
                                    <SearchableSelect
                                        fixed
                                        options={branches.filter(b => b.id.toString() !== fromBranchId).map(b => ({ value: b.id.toString(), label: b.name }))}
                                        value={toBranchId}
                                        onChange={setToBranchId}
                                        placeholder="Select destination…"
                                    />
                                </div>
                                <div className="flex flex-col gap-1">
                                    <label className="text-[9px] font-black text-slate-400 uppercase tracking-wider">Sale Type</label>
                                    <select
                                        className="input h-9 w-full font-bold text-xs"
                                        value={transferType}
                                        onChange={e => setTransferType(e.target.value)}
                                    >
                                        {TRANSFER_TYPES.map(t => <option key={t}>{t}</option>)}
                                    </select>
                                </div>
                                <div className="flex flex-col gap-1">
                                    <label className="text-[9px] font-black text-slate-400 uppercase tracking-wider">Remarks</label>
                                    <input
                                        className="input h-9 w-full text-xs"
                                        placeholder="Internal notes…"
                                        value={remarks}
                                        onChange={e => setRemarks(e.target.value)}
                                    />
                                </div>
                            </div>
                        )}
                    </div>
                    </div>

                    <div className="xl:col-span-12">
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                        <div className="px-4 py-2 border-b border-slate-100 bg-slate-50/70 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex items-center gap-2">
                                <FaBarcode size={14} className="text-slate-400" />
                                <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Digital Input Zone</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    onClick={() => setScanning(s => !s)}
                                    className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${scanning ? 'bg-emerald-500 text-white' : 'border border-slate-200 text-slate-500 hover:bg-slate-50'
                                        }`}
                                >
                                    <FaBarcode size={11} />
                                    {scanning ? '● SCAN MODE ON' : 'Enable Scan Mode'}
                                </button>
                                <button
                                    onClick={() => setShowBulkModal(true)}
                                    className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider border border-indigo-200 text-indigo-600 hover:bg-indigo-50 transition-all"
                                >
                                    <BsGridFill size={11} />
                                    Bulk Select
                                </button>
                            </div>
                        </div>
                        <div className="p-3 grid grid-cols-1 lg:grid-cols-12 gap-3">
                            <div className="lg:col-span-9 relative">
                                <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest absolute -top-2 left-3 bg-white px-1 z-10">Barcode / SKU Scanner</label>
                                <FaBarcode className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300" size={18} />
                                <input
                                    ref={barcodeRef}
                                    className={`w-full h-10 pl-12 pr-4 font-mono text-sm border rounded-xl transition-all ${scanning
                                        ? 'border-emerald-400 ring-2 ring-emerald-200 bg-emerald-50/30 focus:outline-none'
                                        : 'border-slate-200 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50'
                                        }`}
                                    placeholder={scanning ? '▶ Scan barcode…' : 'Type SKU and press Enter…'}
                                    value={barcodeInput}
                                    onChange={e => setBarcodeInput(e.target.value)}
                                    onKeyDown={handleBarcodeScan}
                                    autoComplete="off"
                                />
                            </div>
                            <div className="lg:col-span-3 relative group">
                                <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest absolute -top-2 left-3 bg-white px-1 z-10 group-focus-within:text-primary transition-colors" style={globalMetalRate ? { color: theme.primaryColor } : {}}>Metal Rate (Per Gram)</label>
                                <div className="absolute left-4 top-1/2 -translate-y-1/2 font-black text-slate-300 pointer-events-none" style={globalMetalRate ? { color: theme.primaryColor } : {}}>₹</div>
                                <input
                                    type="number"
                                    className="w-full h-10 pl-10 pr-4 font-black text-sm border border-slate-200 bg-slate-50 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-all text-slate-800 placeholder:text-slate-300 placeholder:font-medium"
                                    placeholder="Rate per gram…"
                                    value={globalMetalRate}
                                    onChange={e => setGlobalMetalRate(e.target.value)}
                                />
                                {globalMetalRate && (
                                    <div className="absolute top-1/2 -translate-y-1/2 right-4 flex items-center gap-1 animate-pulse">
                                        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: theme.success }}></div>
                                        <span className="text-[8px] font-black uppercase tracking-tighter" style={{ color: theme.success }}>Applied Globally</span>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                    </div>

                    <div className="xl:col-span-12">
                    <div ref={saleItemsRef} className={`bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden ${isSaleItemsFullscreen ? 'h-screen rounded-none border-0 flex flex-col' : ''}`}>
                        <div className="px-4 py-2 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <FiPackage size={14} className="text-slate-400" />
                                <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                                    Sale Items {items.length > 0 && <span className="ml-2 px-2 py-0.5 rounded-full text-white text-[9px]" style={{ backgroundColor: theme.primaryColor }}>{items.length}</span>}
                                </span>
                            </div>
                            <button
                                onClick={() => toggleFullScreen(saleItemsRef.current)}
                                className="p-2 text-slate-500 hover:text-primary hover:bg-white border border-slate-200 rounded-lg transition-all shadow-sm"
                                title={isSaleItemsFullscreen ? 'Exit Full Screen' : 'Full Screen Sale Items'}
                            >
                                {isSaleItemsFullscreen ? <FiMinimize2 size={16} /> : <FiMaximize2 size={16} />}
                            </button>
                        </div>
                        <div className={`overflow-x-auto ${isSaleItemsFullscreen ? 'flex-1 overflow-y-auto' : ''}`}>
                            <table className="w-full text-xs [&_th]:px-3 [&_th]:py-2 [&_th]:text-[9px] [&_td]:px-3 [&_td]:py-2">
                                <thead>
                                    <tr className="text-left border-b border-slate-100">
                                        <th className="py-3 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest w-6"></th>
                                        <th className="py-3 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">SKU / Model</th>
                                        <th className="py-3 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">HSN</th>
                                        <th className="py-3 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Category</th>
                                        <th className="py-3 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Purity</th>
                                        <th className="py-3 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Gr.Wt</th>
                                        <th className="py-3 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Net.Wt</th>
                                        <th className="py-3 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">St.Wt</th>
                                        <th className="py-3 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Metal Value</th>
                                        <th className="py-3 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Margin</th>
                                        <th className="py-3 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Total Cost</th>
                                        <th className="py-3 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Action</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {items.map((item) => {
                                        const netWt = parseFloat(item.netWeight || 0);
                                        const effectiveMetal = (globalMetalRate && !isNaN(parseFloat(globalMetalRate)))
                                            ? parseFloat(globalMetalRate) * netWt
                                            : parseFloat(item.metalCost || 0);
                                        const isRateApplied = globalMetalRate && !isNaN(parseFloat(globalMetalRate));
                                        const itemTotal = effectiveMetal + parseFloat(item.stoneCost || 0) + parseFloat(item.makingCost || 0);
                                        return (
                                        <Fragment key={item.barcodeNo}>
                                            <tr className={`border-b border-slate-50 transition-all ${item._newlyAdded ? 'bg-emerald-50' : 'hover:bg-slate-50/50'} ${expandedRows.has(item.barcodeNo) ? 'bg-slate-50' : ''}`}>
                                                <td className="py-3 px-4">
                                                    <button 
                                                        onClick={() => toggleRow(item.barcodeNo)}
                                                        className="w-5 h-5 flex items-center justify-center rounded-md hover:bg-slate-200 text-slate-400 transition-colors"
                                                    >
                                                        {expandedRows.has(item.barcodeNo) ? <FiChevronDown size={14} /> : <FiChevronRight size={14} />}
                                                    </button>
                                                </td>
                                                <td className="py-3 px-4 text-xs font-bold">{item.barcodeNo} <br /><span className="text-[10px] text-slate-400">{item.modelName}</span></td>
                                                <td className="py-3 px-4 text-xs font-medium text-slate-500">{item.hsnCode || '—'}</td>
                                                <td className="py-3 px-4 text-xs">{item.categoryName}</td>
                                                <td className="py-3 px-4 text-xs">
                                                    <div className="font-bold text-slate-700">
                                                        {item.purity ? (
                                                            <span className="flex items-center gap-1">
                                                                {item.purity}
                                                                {item.karat && <span className="text-[9px] px-1.5 py-0.5 bg-slate-100 text-slate-500 rounded font-black uppercase tracking-tighter">{item.karat}</span>}
                                                            </span>
                                                        ) : '—'}
                                                    </div>
                                                    {item.baseTouch && item.baseTouch !== item.purity && (
                                                        <div className="text-[10px] text-slate-400 font-medium mt-0.5">Touch: {item.baseTouch}</div>
                                                    )}
                                                </td>
                                                <td className="py-3 px-4 text-right text-xs">{parseFloat(item.grossWeight).toFixed(3)}g</td>
                                                <td className="py-3 px-4 text-right text-xs">{parseFloat(item.netWeight).toFixed(3)}g</td>
                                                <td className="py-3 px-4 text-right text-xs">{parseFloat(item.stoneWeight).toFixed(3)}g</td>
                                                <td className="py-3 px-4 text-right text-xs font-black">
                                                    <div className={isRateApplied ? 'text-emerald-600' : 'text-slate-800'}>
                                                        ₹{effectiveMetal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                    </div>
                                                    {isRateApplied && (
                                                        <div className="text-[9px] text-emerald-500 font-medium">
                                                            {parseFloat(globalMetalRate).toLocaleString()} × {netWt.toFixed(3)}g
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="py-3 px-4 text-right text-xs font-black">
                                                    <div className="text-primary" style={{ color: theme.primaryColor }}>
                                                        ₹{parseFloat(item.marginAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                    </div>
                                                    <div className="text-[9px] text-slate-400 font-medium leading-tight">
                                                        M: {parseFloat(item.metalMarginPercentage ?? item.marginPercentage ?? 0).toFixed(2)}%
                                                    </div>
                                                    <div className="text-[9px] text-slate-400 font-medium leading-tight">
                                                        S: {parseFloat(item.stoneMarginPercentage || 0).toFixed(2)}%
                                                    </div>
                                                </td>
                                                <td className="py-3 px-4 text-right text-xs font-black text-slate-800">
                                                    ₹{itemTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                </td>
                                                <td className="py-3 px-4 text-center">
                                                    <button onClick={() => removeItem(item.barcodeNo)} className="text-red-400 hover:text-red-600"><FiTrash2 size={14} /></button>
                                                </td>
                                            </tr>
                                            {expandedRows.has(item.barcodeNo) && (() => {
                                                const expNetWt = parseFloat(item.netWeight || 0);
                                                const isRateActive = globalMetalRate && !isNaN(parseFloat(globalMetalRate));
                                                const effMetal = isRateActive
                                                    ? parseFloat(globalMetalRate) * expNetWt
                                                    : parseFloat(item.metalCost || 0);
                                                const grandTotal = effMetal + parseFloat(item.stoneCost || 0) + parseFloat(item.makingCost || 0);
                                                return (
                                                <tr className="bg-slate-50/50 border-b border-slate-100">
                                                    <td colSpan="12" className="py-4 px-6">
                                                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                                                            {/* Metal Details */}
                                                            <div className="space-y-3 lg:col-span-4">
                                                                <h4 className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
                                                                    <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: theme.warning }}></div> Metal Breakdown
                                                                </h4>
                                                                <div className="bg-white rounded-xl border border-slate-200/60 p-4 space-y-2.5 shadow-sm">
                                                                    <div className="flex justify-between text-xs">
                                                                        <span className="text-slate-500 font-medium">Purity</span>
                                                                        <span className="font-bold text-slate-700">{item.purity || '—'}</span>
                                                                    </div>
                                                                    {item.touchCode && (
                                                                        <div className="flex justify-between text-xs">
                                                                            <span className="text-slate-500 font-medium">Touch Code</span>
                                                                            <span className="font-bold text-slate-700">{item.touchCode}</span>
                                                                        </div>
                                                                    )}
                                                                    {item.baseTouch && (
                                                                        <div className="flex justify-between text-xs">
                                                                            <span className="text-slate-500 font-medium">Base Touch</span>
                                                                            <span className="font-bold text-slate-700">{item.baseTouch}</span>
                                                                        </div>
                                                                    )}
                                                                    <div className="flex justify-between text-xs">
                                                                        <span className="text-slate-500 font-medium">Gross Weight</span>
                                                                        <span className="font-bold text-slate-700">{parseFloat(item.grossWeight).toFixed(3)}g</span>
                                                                    </div>
                                                                    <div className="flex justify-between text-xs">
                                                                        <span className="text-slate-500 font-medium">Net Weight</span>
                                                                        <span className="font-bold text-slate-700">{expNetWt.toFixed(3)}g</span>
                                                                    </div>
                                                                    {/* Metal Rate Source */}
                                                                    {isRateActive ? (
                                                                        <div className="flex justify-between items-center text-xs pt-2 border-t border-dashed border-slate-100">
                                                                            <span className="text-emerald-600 font-black uppercase tracking-tighter">Rate Applied (Global)</span>
                                                                            <span className="font-black text-emerald-700">₹{parseFloat(globalMetalRate).toLocaleString()}/g</span>
                                                                        </div>
                                                                    ) : (
                                                                        <div className="flex justify-between items-center text-xs pt-2 border-t border-dashed border-slate-100">
                                                                            <span className="text-slate-500 font-medium">Original Metal Value</span>
                                                                            <span className="font-bold text-slate-800">₹{parseFloat(item.metalCost || 0).toLocaleString()}</span>
                                                                        </div>
                                                                    )}
                                                                    {/* Effective Metal Value */}
                                                                    <div className="flex justify-between items-center text-xs pt-1">
                                                                        <span className="font-black uppercase tracking-tighter" style={{ color: isRateActive ? theme.success : theme.textSecondary }}>Metal Value</span>
                                                                        <div className="flex items-center gap-1">
                                                                            <span className="font-black" style={{ color: isRateActive ? theme.success : theme.textPrimary }}>
                                                                                ₹{effMetal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                                            </span>
                                                                            {isRateActive && (
                                                                                <span className="text-[8px] bg-emerald-100 text-emerald-700 font-black px-1.5 py-0.5 rounded-full uppercase">LIVE</span>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div>

                                                            {/* Stone Details */}
                                                            <div className="space-y-3 lg:col-span-4">
                                                                <h4 className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
                                                                    <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: theme.info }}></div> Stone Mapping
                                                                </h4>
                                                                <div className="bg-white rounded-xl border border-slate-200/60 p-4 space-y-2.5 shadow-sm min-h-[120px]">
                                                                    {(item.stones && item.stones.length > 0) ? (
                                                                        <div className="space-y-3">
                                                                            {item.stones.map((s, idx) => (
                                                                                <div key={idx} className="flex flex-col gap-1 pb-2 last:pb-0 border-b last:border-0 border-slate-50">
                                                                                    <div className="flex justify-between text-xs font-bold text-slate-700">
                                                                                        <span>{s.stoneName}</span>
                                                                                        <span>₹{parseFloat(s.amount).toLocaleString()}</span>
                                                                                    </div>
                                                                                    <div className="flex justify-between text-[10px] text-slate-400 font-medium uppercase tracking-wider">
                                                                                        <span>{s.pieces} PCS | {parseFloat(s.weight).toFixed(3)} CNT</span>
                                                                                        <span>@ ₹{parseFloat(s.rate).toLocaleString()}/CNT</span>
                                                                                    </div>
                                                                                </div>
                                                                            ))}
                                                                            <div className="pt-2 border-t border-dashed border-slate-100 flex justify-between text-xs font-black">
                                                                                <span className="text-slate-400 uppercase tracking-tighter">Total Stones</span>
                                                                                <span className="text-blue-600">₹{parseFloat(item.stoneCost || 0).toLocaleString()}</span>
                                                                            </div>
                                                                        </div>
                                                                    ) : (
                                                                        <div className="h-full flex flex-col items-center justify-center text-center opacity-40 py-4">
                                                                            <div className="text-[10px] font-black uppercase mb-1">No Stones</div>
                                                                            <div className="text-[9px]">Pure Metal Article</div>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            </div>

                                                            {/* Charges & Final */}
                                                            <div className="space-y-3 lg:col-span-4">
                                                                <h4 className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
                                                                    <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: theme.success }}></div> Final Calculation
                                                                </h4>
                                                                <div className="rounded-xl p-4 space-y-4 shadow-sm border" style={{ backgroundColor: theme.surface, borderColor: theme.border }}>
                                                                    <div className="space-y-2">
                                                                        <div className="flex justify-between text-[10px] text-slate-400 uppercase font-black">
                                                                            <span>Metal {isRateActive ? <span className="text-emerald-400 lowercase normal-case">(rate × wt)</span> : ''}</span>
                                                                            <span className={isRateActive ? 'text-emerald-400' : ''}>₹{effMetal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                                                        </div>
                                                                        <div className="flex justify-between text-[10px] text-slate-400 uppercase font-black">
                                                                            <span>Stones</span>
                                                                            <span>₹{parseFloat(item.stoneCost || 0).toLocaleString()}</span>
                                                                        </div>
                                                                        <div className="flex justify-between text-[10px] text-slate-400 uppercase font-black">
                                                                            <span>Charges</span>
                                                                            <span className="text-emerald-400">+ ₹{parseFloat(item.makingCost || 0).toLocaleString()}</span>
                                                                        </div>
                                                                    </div>
                                                                    <div className="pt-3 border-t border-slate-200 flex flex-col gap-1">
                                                                        <div className="flex justify-between items-center text-[10px] text-slate-500 uppercase font-black mb-1">
                                                                            <span>Taxable Value</span>
                                                                            <span>₹{grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                                                        </div>
                                                                    <div className="flex justify-between items-center text-[10px] text-primary uppercase font-black mb-1" style={{ color: theme.primaryColor }}>
                                                                        <span>Metal Margin ({parseFloat(item.metalMarginPercentage ?? item.marginPercentage ?? 0).toFixed(2)}%)</span>
                                                                        <span>+ ₹{parseFloat(item.metalMarginAmount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                                                                    </div>
                                                                    <div className="flex justify-between items-center text-[10px] text-primary uppercase font-black mb-1" style={{ color: theme.primaryColor }}>
                                                                        <span>Stone Margin ({parseFloat(item.stoneMarginPercentage || 0).toFixed(2)}%)</span>
                                                                        <span>+ ₹{parseFloat(item.stoneMarginAmount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                                                                    </div>
                                                                        <div className="flex justify-between items-center text-[10px] text-slate-400 uppercase font-black mb-2">
                                                                            <span>GST ({parseFloat(item.taxPercent || 0)}%)</span>
                                                                            <span style={{ color: theme.success }}>
                                                                                {isInterState ? (
                                                                                    `IGST: ₹${(grandTotal * (parseFloat(item.taxPercent || 0) / 100)).toLocaleString(undefined, { minimumFractionDigits: 2 })}`
                                                                                ) : (
                                                                                    `CGST+SGST: ₹${(grandTotal * (parseFloat(item.taxPercent || 0) / 100)).toLocaleString(undefined, { minimumFractionDigits: 2 })}`
                                                                                )}
                                                                            </span>
                                                                        </div>
                                                                        <span className="text-[9px] text-slate-500 uppercase font-bold tracking-widest">Item Total (Incl. Tax)</span>
                                                                        <span className="text-lg font-black" style={{ color: isRateActive ? theme.success : theme.primaryColor }}>
                                                                            ₹{(grandTotal * (1 + parseFloat(item.taxPercent || 0) / 100)).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                                        </span>
                                                                        {isRateActive && (
                                                                            <span className="text-[9px] text-slate-500">
                                                                                Rate: ₹{parseFloat(globalMetalRate).toLocaleString()}/g × {expNetWt.toFixed(3)}g
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </td>
                                                </tr>
                                                );
                                            })()}
                                        </Fragment>
                                        );
                                    })}
                                </tbody>
                                {items.length > 0 && (
                                    <tfoot className="bg-slate-100/80 font-black border-t-2 border-slate-200">
                                        <tr>
                                            <td className="py-4 px-4 text-center">
                                                <FiLayers size={14} className="text-slate-400" />
                                            </td>
                                            <td className="py-4 px-4 text-[10px] uppercase tracking-widest text-slate-500" colSpan="4">
                                                Consolidated Weight Totals
                                            </td>
                                            <td className="py-4 px-4 text-right text-xs text-slate-800">
                                                {totals.grossWt.toFixed(3)}g
                                            </td>
                                            <td className="py-4 px-4 text-right text-xs text-slate-800">
                                                {totals.netWt.toFixed(3)}g
                                            </td>
                                            <td className="py-4 px-4 text-right text-xs text-slate-800">
                                                {totals.stoneWt.toFixed(3)}g
                                            </td>
                                            <td className="py-4 px-4 text-right text-sm font-black" style={{ color: theme.primaryColor }}>
                                                ₹{totals.metalCost.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                            </td>
                                            <td className="py-4 px-4 text-right text-sm font-black text-primary" style={{ color: theme.primaryColor }}>
                                                <div>₹{totals.totalMargin.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                                                <div className="text-[9px] text-slate-400 font-bold">
                                                    M ₹{totals.metalMargin.toLocaleString('en-IN', { maximumFractionDigits: 2 })} / S ₹{totals.stoneMargin.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                                                </div>
                                            </td>
                                            <td className="py-4 px-4 text-right text-sm font-black text-slate-800">
                                                ₹{(totals.metalCost + totals.stoneCost + totals.makingCost).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                            </td>
                                            <td></td>
                                        </tr>
                                    </tfoot>
                                )}
                            </table>
                        </div>

                        {/* NEW: Summary & Billing Section */}
                        {items.length > 0 && !isSaleItemsFullscreen && (
                            <div className="bg-slate-50 border-t border-slate-200 p-6">
                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
                                    <div className="space-y-4">
                                        <div className="flex items-center gap-2 mb-2">
                                            <div className="w-1.5 h-6 rounded-full" style={{ backgroundColor: theme.primaryColor }}></div>
                                            <h3 className="text-sm font-black text-slate-800 uppercase tracking-tight">Billing Parameters</h3>
                                        </div>
                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="space-y-1.5">
                                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">System GST % (Auto-derived)</label>
                                                <input 
                                                    type="number" 
                                                    className="w-full h-10 px-3 bg-slate-100 border border-slate-200 rounded-xl text-sm font-bold text-slate-400 cursor-not-allowed outline-none"
                                                    value={taxPercent}
                                                    readOnly
                                                    disabled
                                                    title="GST is now calculated per-item based on product configuration"
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Round Off adjustment</label>
                                                <input 
                                                    type="number" 
                                                    className="w-full h-10 px-3 bg-white border border-slate-200 rounded-xl text-sm font-bold focus:ring-2 focus:ring-primary/20 outline-none"
                                                    value={roundOff}
                                                    step="0.01"
                                                    onChange={e => setRoundOff(e.target.value)}
                                                />
                                            </div>
                                        </div>
                                        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
                                            <div className="flex items-center gap-2 text-primary mb-3">
                                                <FiMapPin size={12} style={{ color: theme.primaryColor }} />
                                                <span className="text-[10px] font-black uppercase tracking-widest">Interstate Logic Check</span>
                                            </div>
                                            <div className="flex justify-between items-center bg-slate-50 p-3 rounded-lg">
                                                <div className="text-[10px] font-bold text-slate-600">
                                                    {sourceBranch?.state} → {destBranch?.state}
                                                </div>
                                                <div className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${isInterState ? 'bg-indigo-100 text-indigo-700' : 'bg-emerald-100 text-emerald-700'}`}>
                                                    {isInterState ? 'IGST Applicable' : 'CGST + SGST Applicable'}
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-lg shadow-slate-200/50">
                                        <div
                                            className="px-6 py-4 flex justify-between items-center text-white"
                                            style={{ background: `linear-gradient(135deg, ${theme.primaryColor}, ${theme.secondaryColor})` }}
                                        >
                                            <span className="text-[10px] font-black uppercase tracking-widest opacity-60">Grand Summary</span>
                                            <span className="text-[10px] font-black uppercase tracking-widest">{items.length} Items</span>
                                        </div>
                                        <div className="p-6 space-y-4">
                                            <div className="space-y-2 pb-4 border-b border-slate-100">
                                                <div className="flex justify-between text-xs">
                                                    <span className="text-slate-500 font-medium">Sub-Total (Taxable Value)</span>
                                                    <span className="font-bold text-slate-800">₹{(totals.totalValue - totals.totalTax).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                                </div>
                                                {!isInterState ? (
                                                    <>
                                                        <div className="flex justify-between text-xs">
                                                            <span className="text-slate-500 font-medium">CGST ({taxPercent/2}%)</span>
                                                            <span className="font-bold text-slate-800">₹{cgst.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                                        </div>
                                                        <div className="flex justify-between text-xs">
                                                            <span className="text-slate-500 font-medium">SGST ({taxPercent/2}%)</span>
                                                            <span className="font-bold text-slate-800">₹{sgst.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                                        </div>
                                                    </>
                                                ) : (
                                                    <div className="flex justify-between text-xs text-indigo-600">
                                                        <span className="font-medium">IGST ({taxPercent}%)</span>
                                                        <span className="font-bold">₹{igst.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                                    </div>
                                                )}
                                                <div className="flex justify-between text-xs">
                                                    <span className="text-slate-500 font-medium">Total Tax</span>
                                                    <span className="font-bold text-slate-800">₹{totals.totalTax.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                                </div>
                                                {finalRoundOff !== 0 && (
                                                    <div className="flex justify-between text-xs italic text-slate-400">
                                                        <span>Round Off</span>
                                                        <span>{finalRoundOff > 0 ? '+' : ''}{finalRoundOff.toFixed(2)}</span>
                                                    </div>
                                                )}

                                                <div className="pt-3 mt-2 border-t border-dashed border-slate-100">
                                                    <div className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Margin Breakdown</div>
                                                    <div className="space-y-1.5">
                                                        <div className="flex justify-between text-xs">
                                                            <span className="text-slate-500 font-medium">Metal Margin</span>
                                                            <span className="font-bold" style={{ color: theme.primaryColor }}>â‚¹{totals.metalMargin.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                                        </div>
                                                        <div className="flex justify-between text-xs">
                                                            <span className="text-slate-500 font-medium">Stone Margin</span>
                                                            <span className="font-bold" style={{ color: theme.primaryColor }}>â‚¹{totals.stoneMargin.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                                        </div>
                                                        <div className="flex justify-between text-xs">
                                                            <span className="text-slate-600 font-black">Total Margin</span>
                                                            <span className="font-black" style={{ color: theme.primaryColor }}>â‚¹{totals.totalMargin.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="flex justify-between items-end">
                                                <div className="flex flex-col">
                                                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Total Payable</span>
                                                    <div className="text-3xl font-black tracking-tight" style={{ color: theme.primaryColor }}>
                                                        ₹{netAmount.toLocaleString('en-IN')}
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <button 
                                                        onClick={handleReset}
                                                        className="px-6 py-3 rounded-xl text-[11px] font-black uppercase tracking-wider text-slate-400 hover:bg-slate-50 border border-slate-200 transition-all active:scale-95"
                                                    >
                                                        Discard
                                                    </button>
                                                    <button 
                                                        onClick={() => handleSubmit('SUBMITTED')} 
                                                        disabled={submitting || items.length === 0} 
                                                        className="px-8 py-3 rounded-xl text-[11px] font-black uppercase tracking-wider text-white shadow-xl shadow-primary/20 hover:opacity-90 transition-all active:scale-95 disabled:opacity-50"
                                                        style={{ backgroundColor: theme.primaryColor }}
                                                    >
                                                        {submitting ? 'Processing...' : 'Complete & Post'}
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                    </div>
                    </div>
                </div>
            )}

            {activeTab === 'history' && (
                <div className="p-6 max-w-7xl mx-auto space-y-4">
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 flex gap-3">
                        {[{ k: 'outgoing', l: 'Outgoing' }, { k: 'incoming', l: 'Incoming' }].map(t => (
                            <button key={t.k} onClick={() => setHistoryTab(t.k)} className={`px-4 py-2 rounded-xl text-xs font-black uppercase ${historyTab === t.k ? 'bg-primary text-white' : 'text-slate-500'}`} style={historyTab === t.k ? { backgroundColor: theme.primaryColor } : {}}>{t.l}</button>
                        ))}
                    </div>
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                        <table className="w-full text-sm">
                            <thead className="bg-slate-50 border-b border-slate-100">
                                <tr>
                                    {['Sale No', 'Date', 'From', 'To', 'Items', 'Value', 'Status', 'Actions'].map(h => (
                                        <th key={h} className="py-3 px-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest whitespace-nowrap">{h}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50">
                                {loadingHistory ? (
                                    <tr><td colSpan="8" className="py-16 text-center text-slate-400 text-sm">Loading...</td></tr>
                                ) : onlineSales.length === 0 ? (
                                    <tr><td colSpan="8" className="py-16 text-center text-slate-400 text-sm">No records found</td></tr>
                                ) : onlineSales.map(t => (
                                    <tr key={t.id} className="hover:bg-slate-50/70 transition-colors">
                                        <td className="py-3.5 px-4 font-mono font-black text-[11px] text-slate-800">{t.transferNo}</td>
                                        <td className="py-3.5 px-4 text-xs text-slate-500">
                                            {new Date(t.transferDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                                        </td>
                                        <td className="py-3.5 px-4 text-xs font-bold text-slate-700">{t.fromBranch?.name}</td>
                                        <td className="py-3.5 px-4 text-xs font-bold text-slate-700">{t.toBranch?.name}</td>
                                        <td className="py-3.5 px-4 text-xs text-center">
                                            <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded-full font-black">{t.items?.length}</span>
                                        </td>
                                        <td className="py-3.5 px-4 text-xs font-black text-slate-800">
                                            {t.totalValue ? `₹${parseFloat(t.totalValue).toLocaleString()}` : '—'}
                                        </td>
                                        <td className="py-3.5 px-4"><StatusBadge status={cancelRequestStatuses[t.id]?.status === 'PENDING' ? 'CANCELLATION_REQUESTED' : t.status} /></td>
                                        <td className="py-3.5 px-4">
                                            <div className="flex items-center justify-center gap-1.5 flex-wrap">
                                                {/* Approve */}
                                                {t.status === 'PENDING' && (
                                                    <button
                                                        onClick={() => workflowAction(t.id, 'approve')}
                                                        title="Approve Order"
                                                        className="w-8 h-8 flex items-center justify-center rounded-lg bg-blue-500 text-white hover:bg-blue-600 active:scale-95 transition-all shadow-sm shadow-blue-200"
                                                    >
                                                        <FiCheckCircle size={14} />
                                                    </button>
                                                )}
                                                {/* Dispatch */}
                                                {t.status === 'APPROVED' && (
                                                    <button
                                                        onClick={() => workflowAction(t.id, 'dispatch')}
                                                        title="Dispatch Order"
                                                        className="w-8 h-8 flex items-center justify-center rounded-lg bg-indigo-500 text-white hover:bg-indigo-600 active:scale-95 transition-all shadow-sm shadow-indigo-200"
                                                    >
                                                        <FiSend size={14} />
                                                    </button>
                                                )}
                                                {/* Cancel — Secure Workflow */}
                                                {!['RECEIVED', 'CANCELLED'].includes(t.status) && (
                                                    <button
                                                        onClick={() => initiateCancelRequest(t)}
                                                        disabled={cancelRequestStatuses[t.id]?.status === 'PENDING'}
                                                        title={cancelRequestStatuses[t.id]?.status === 'PENDING' ? "Cancellation Pending" : "Request Cancellation"}
                                                        className={`w-8 h-8 flex items-center justify-center rounded-lg transition-all ${
                                                           cancelRequestStatuses[t.id]?.status === 'PENDING'
                                                               ? 'bg-slate-100 text-slate-300 cursor-not-allowed'
                                                               : 'bg-red-50 text-red-500 hover:bg-red-100 border border-red-100 active:scale-95'
                                                        }`}
                                                    >
                                                        <FiXCircle size={14} />
                                                    </button>
                                                )}
                                                 {/* View Details */}
                                                 <button
                                                     onClick={() => {
                                                         setSelectedSaleForDetails(t);
                                                         setShowDetailsModal(true);
                                                     }}
                                                     title="View Sale Details"
                                                     className="w-8 h-8 flex items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 hover:bg-emerald-500 hover:text-white transition-all border border-emerald-100 active:scale-95"
                                                 >
                                                     <FiEye size={14} />
                                                 </button>
                                                 {/* Lifecycle */}
                                                <button
                                                    onClick={() => openLifecycle(t)}
                                                    title="View Lifecycle"
                                                    className="w-8 h-8 flex items-center justify-center rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 active:scale-95 transition-all"
                                                >
                                                    <FiActivity size={13} />
                                                </button>
                                                {/* Print */}
                                                <button
                                                    onClick={() => triggerPrint(t)}
                                                    title="Print Voucher"
                                                    className="w-8 h-8 flex items-center justify-center rounded-lg bg-slate-50 text-slate-400 hover:text-slate-700 hover:bg-slate-100 border border-slate-100 transition-all"
                                                >
                                                    <FiPrinter size={13} />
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

            {activeTab === 'requests' && (
                <div className="p-6 max-w-7xl mx-auto space-y-4">
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex items-center justify-between">
                        <div>
                            <h2 className="text-sm font-black text-slate-800 uppercase tracking-tight">Pending Cancellation Requests</h2>
                            <p className="text-[10px] text-slate-400 font-medium uppercase tracking-widest mt-1">Review and process orders assigned for cancellation approval</p>
                        </div>
                        <button 
                            onClick={fetchPendingRequests} 
                            disabled={loadingRequests}
                            className="p-2 rounded-xl bg-slate-50 text-slate-400 hover:text-primary transition-colors"
                        >
                            <FiRefreshCw size={14} className={loadingRequests ? 'animate-spin' : ''} />
                        </button>
                    </div>
                    
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                        <table className="w-full text-sm">
                            <thead className="bg-slate-50 border-b border-slate-100">
                                <tr>
                                    {['Order No', 'Date', 'Branches', 'Items', 'Value', 'Requested By', 'Reason', 'Actions'].map(h => (
                                        <th key={h} className="py-3 px-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest whitespace-nowrap">{h}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50">
                                {loadingRequests ? (
                                    <tr><td colSpan="8" className="py-16 text-center text-slate-400 text-sm">Loading requests...</td></tr>
                                ) : pendingRequests.length === 0 ? (
                                    <tr>
                                        <td colSpan="8" className="py-24 text-center">
                                            <div className="flex flex-col items-center justify-center opacity-30">
                                                <FiCheckCircle size={48} className="mb-4" />
                                                <div className="text-sm font-black uppercase tracking-widest">Inbox Zero</div>
                                                <div className="text-[10px] font-medium uppercase mt-1">No pending cancellation requests for you</div>
                                            </div>
                                        </td>
                                    </tr>
                                ) : pendingRequests.map(req => (
                                    <tr key={req.id} className="hover:bg-slate-50/70 transition-colors">
                                        <td className="py-3.5 px-4 font-mono font-black text-[11px] text-slate-800">
                                            {req.onlineSale?.transferNo || `#${req.onlineSaleId}`}
                                        </td>
                                        <td className="py-3.5 px-4 text-xs text-slate-500">
                                            {new Date(req.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                                        </td>
                                        <td className="py-3.5 px-4">
                                            <div className="flex flex-col gap-0.5">
                                                <div className="text-[10px] font-bold text-slate-700">{req.onlineSale?.fromBranch?.name}</div>
                                                <div className="text-[10px] text-slate-400">to {req.onlineSale?.toBranch?.name}</div>
                                            </div>
                                        </td>
                                        <td className="py-3.5 px-4 text-xs text-center w-20">
                                            <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded-full font-black">{req.onlineSale?.items?.length || 0}</span>
                                        </td>
                                        <td className="py-3.5 px-4 text-xs font-black text-slate-800">
                                            ₹{parseFloat(req.onlineSale?.totalValue || 0).toLocaleString()}
                                        </td>
                                        <td className="py-3.5 px-4">
                                            <div className="flex items-center gap-1.5 text-xs text-slate-600">
                                                <FiUser size={12} className="text-slate-400" />
                                                <span className="font-bold">{req.requestedBy?.name}</span>
                                            </div>
                                        </td>
                                        <td className="py-3.5 px-4">
                                            <div className="max-w-[150px] truncate text-[11px] text-slate-500 italic" title={req.reason}>
                                                {req.reason}
                                            </div>
                                        </td>
                                        <td className="py-3.5 px-4 w-28 text-center">
                                            <div className="flex items-center justify-center gap-2">
                                                <button
                                                    onClick={() => handleCancelAction(req.id, 'APPROVE')}
                                                    disabled={requestActionLoading === req.id}
                                                    title="Approve Request"
                                                    className="w-8 h-8 flex items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 hover:bg-emerald-500 hover:text-white transition-all border border-emerald-100 disabled:opacity-50 active:scale-95 shadow-sm"
                                                >
                                                    <FiCheck size={14} />
                                                </button>
                                                <button
                                                    onClick={() => handleCancelAction(req.id, 'REJECT')}
                                                    disabled={requestActionLoading === req.id}
                                                    title="Reject Request"
                                                    className="w-8 h-8 flex items-center justify-center rounded-lg bg-red-50 text-red-600 hover:bg-red-500 hover:text-white transition-all border border-red-100 disabled:opacity-50 active:scale-95 shadow-sm"
                                                >
                                                    <FiX size={14} />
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

            {/* ── Print Modal (Retail Purchase style) ─────────────── */}
            {showPrintModal && selectedForPrint && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 text-slate-900 print-area-modal">
                    <div className="bg-white rounded-3xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
                        {/* Modal Header */}
                        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-white">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center">
                                    <FiPrinter className="text-slate-600" size={18} />
                                </div>
                                <div>
                                    <div className="font-black text-slate-800 tracking-tight">Voucher Print Preview</div>
                                    <div className="text-[10px] text-slate-400 font-mono tracking-widest uppercase">{selectedForPrint.transferNo}</div>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    onClick={() => window.print()}
                                    className="px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider text-white flex items-center gap-2 shadow-sm"
                                    style={{ backgroundColor: theme.primaryColor }}
                                >
                                    <FiPrinter size={13} /> Print Now
                                </button>

                                <button onClick={() => setShowPrintModal(false)} className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 transition-colors">
                                    <FiX size={16} className="text-slate-500" />
                                </button>
                            </div>
                        </div>

                        {/* Modal Body (Scrollable) */}
                        <div className="flex-1 overflow-y-auto p-12 bg-slate-100/50">
                            <div id="online-sale-print-area" className="bg-white mx-auto max-w-[800px] p-0 space-y-6 font-sans">
                                {/* Top Header: Logo + Branch Info */}
                                <div className="flex justify-between items-start">
                                    <div className="flex flex-col">
                                        {company?.logoUrl ? (
                                            <img src={`${getServerUrl()}${company.logoUrl}`} alt="Logo" className="h-12 object-contain mb-1" />
                                        ) : (
                                            <div className="text-2xl font-black text-slate-800 tracking-tighter uppercase">{company?.companyName || 'JEWELLERY ERP'}</div>
                                        )}
                                    </div>

                                    <div className="text-right flex flex-col items-end">
                                        <h1 className="text-xl font-black text-slate-800 tracking-tight uppercase leading-none mb-1">{selectedForPrint.fromBranch?.name || company?.companyName}</h1>
                                        <div className="text-[9px] font-bold text-slate-700 max-w-[250px] leading-tight uppercase">
                                            {selectedForPrint.fromBranch?.address || company?.address}
                                        </div>
                                        <div className="text-[10px] font-bold text-slate-800 mt-0.5">
                                            {selectedForPrint.fromBranch?.phone || company?.phone}
                                        </div>
                                        <div className="text-[11px] font-black text-slate-900 mt-0.5">
                                            GSTIN: {selectedForPrint.fromBranch?.gstin || company?.gstin || "N/A"}
                                        </div>
                                    </div>
                                </div>

                                {/* Document Title */}
                                <div className="text-center border-y-2 border-slate-800 py-1.5">
                                    <span className="text-xl font-black uppercase tracking-[0.4em] text-slate-800">Tax Invoice</span>
                                </div>

                                {/* Movement & Meta Grid (Retail Purchase Style) */}
                                <div className="grid grid-cols-[1fr_1.2fr] gap-8 items-start">
                                    {/* Left Side: Branch Information */}
                                    <div className="grid grid-cols-1 gap-0 border border-slate-200 rounded-xl overflow-hidden bg-white">
                                        <div className="p-5">
                                            <div className="text-[9px] font-black uppercase text-slate-400 tracking-widest mb-2">Billed To / Consignee</div>
                                            <div className="text-sm font-black text-slate-900 uppercase tracking-tight">{selectedForPrint.toBranch?.name}</div>
                                            <div className="text-[10px] text-slate-600 mt-1 uppercase leading-snug font-bold max-w-[350px]">
                                                {selectedForPrint.toBranch?.address}
                                            </div>
                                            <div className="mt-3 grid grid-cols-1 gap-1">
                                                <div className="text-[10px] font-black text-slate-900 uppercase">
                                                    GSTIN: <span className="text-slate-900 font-black">{selectedForPrint.toBranch?.gstin || 'URD'}</span>
                                                </div>
                                                <div className="flex gap-4">
                                                    <div className="text-[10px] font-black text-slate-800 uppercase">
                                                        State: <span className="text-slate-600">{selectedForPrint.toBranch?.state || 'N/A'}</span>
                                                    </div>
                                                    <div className="text-[10px] font-black text-slate-800 uppercase">
                                                        Contact: <span className="text-slate-600">{selectedForPrint.toBranch?.phone || 'N/A'}</span>
                                                    </div>
                                                </div>
                                                {selectedForPrint.toBranch?.email && (
                                                    <div className="text-[10px] font-black text-slate-800 uppercase border-t border-slate-100 pt-1 mt-1">
                                                        Email: <span className="text-slate-600 lowercase">{selectedForPrint.toBranch.email}</span>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Right Side: Voucher Metadata */}
                                    <div className="space-y-1.5 pt-2">
                                        <div className="flex gap-2 justify-end">
                                            <span className="text-[10px] font-bold text-slate-400 uppercase w-32 shrink-0 text-right">Voucher Number</span>
                                            <span className="text-[11px] font-black text-slate-800 uppercase">: {selectedForPrint.transferNo}</span>
                                        </div>
                                        <div className="flex gap-2 justify-end">
                                            <span className="text-[10px] font-bold text-slate-400 uppercase w-32 shrink-0 text-right">Voucher Date</span>
                                            <span className="text-[11px] font-black text-slate-800">: {new Date(selectedForPrint.transferDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                                        </div>
                                        <div className="flex gap-2 justify-end">
                                            <span className="text-[10px] font-bold text-slate-400 uppercase w-32 shrink-0 text-right">Reference</span>
                                            <span className="text-[11px] font-black text-slate-800 uppercase">: {selectedForPrint.transferType}</span>
                                        </div>
                                        <div className="flex gap-2 justify-end">
                                            <span className="text-[10px] font-bold text-slate-400 uppercase w-32 shrink-0 text-right">Dispatched By</span>
                                            <span className="text-[11px] font-black text-slate-800 uppercase">: {selectedForPrint.dispatchedBy?.name || 'N/A'}</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Items Table */}
                                <table className="w-full border-collapse">
                                    <thead>
                                        <tr>
                                            <th className="w-8 text-center bg-slate-100">Sl.</th>
                                            <th className="bg-slate-100">Barcode</th>
                                            <th className="bg-slate-100">Description / Specifications</th>
                                            <th className="text-right bg-slate-100">Gross Wt</th>
                                            <th className="text-right bg-slate-100">Net Wt</th>
                                            <th className="text-right bg-slate-100">Metal Val</th>
                                            <th className="text-right bg-slate-100">Stone Val</th>
                                            <th className="text-right bg-slate-100">Grand Total</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {(selectedForPrint.items || []).map((item, idx) => {
                                            const hasOv = item.overrideMetalValue != null;
                                            const effMetal = hasOv ? parseFloat(item.overrideMetalValue) : parseFloat(item.metalCost || item.unitCost || 0);
                                            const rowTotal = effMetal + parseFloat(item.stoneCost || 0) + parseFloat(item.makingCost || 0);
                                            return (
                                                <tr key={idx} className="font-bold">
                                                    <td className="text-center text-slate-400">{idx + 1}</td>
                                                    <td className="font-mono font-black text-slate-900">{item.barcodeNo}</td>
                                                    <td>
                                                        <div className="font-black text-slate-800 uppercase">{item.modelName}</div>
                                                        <div className="text-[8px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">{item.categoryName} · {item.purity}</div>
                                                    </td>
                                                    <td className="text-right font-bold text-slate-700">{parseFloat(item.grossWeight).toFixed(3)}g</td>
                                                    <td className="text-right font-black text-slate-900 bg-slate-50/50">{parseFloat(item.netWeight).toFixed(3)}g</td>
                                                    <td className="text-right text-slate-700">
                                                        {hasOv ? (
                                                            <div className="flex flex-col items-end">
                                                                <span className="text-slate-900">₹{effMetal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                                                                <span className="text-[7px] text-slate-400 line-through">₹{parseFloat(item.metalCost || item.unitCost || 0).toLocaleString()}</span>
                                                            </div>
                                                        ) : (
                                                            <span>₹{effMetal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                                                        )}
                                                    </td>
                                                    <td className="text-right text-slate-700 font-bold">₹{parseFloat(item.stoneCost || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                                    <td className="text-right font-black text-slate-900">₹{rowTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                    <tfoot className="border-y-2 border-slate-800 bg-slate-50/50">
                                        <tr className="font-black text-[12px]">
                                            <td colSpan="3" className="py-2.5 px-3 uppercase tracking-widest text-slate-500">Inventory Transfer Totals</td>
                                            <td className="py-2.5 px-2 text-right text-slate-700">{(selectedForPrint.items || []).reduce((acc, i) => acc + parseFloat(i.grossWeight), 0).toFixed(3)}g</td>
                                            <td className="py-2.5 px-2 text-right text-slate-900">{(selectedForPrint.items || []).reduce((acc, i) => acc + parseFloat(i.netWeight), 0).toFixed(3)}g</td>
                                            <td colSpan="2"></td>
                                            <td className="py-2.5 px-2 text-right text-sm" style={{ color: theme.primaryColor }}>₹{parseFloat(selectedForPrint.totalValue || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                        </tr>
                                    </tfoot>
                                </table>

                                {/* Footer: Words & Calculation Summary */}
                                <div className="flex justify-between items-start gap-12 pt-2">
                                    <div className="flex-1 space-y-4">
                                        <div>
                                            <h4 className="text-[9px] font-black uppercase text-slate-400 tracking-widest mb-1.5">Total Value in Words</h4>
                                            <div className="text-[11px] font-black text-slate-900 uppercase italic leading-tight">
                                                {(() => {
                                                    const numberToWords = (num) => {
                                                        const a = ['', 'One ', 'Two ', 'Three ', 'Four ', 'Five ', 'Six ', 'Seven ', 'Eight ', 'Nine ', 'Ten ', 'Eleven ', 'Twelve ', 'Thirteen ', 'Fourteen ', 'Fifteen ', 'Sixteen ', 'Seventeen ', 'Eighteen ', 'Nineteen '];
                                                        const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
                                                        const conv = (n) => {
                                                            if (n < 20) return a[n];
                                                            if (n < 100) return b[Math.floor(n / 10)] + (n % 10 !== 0 ? ' ' + a[n % 10] : '');
                                                            if (n < 1000) return a[Math.floor(n / 100)] + ' Hundred' + (n % 100 !== 0 ? ' and ' + conv(n % 100) : '');
                                                            if (n < 100000) return conv(Math.floor(n / 1000)) + ' Thousand' + (n % 1000 !== 0 ? ' ' + conv(n % 1000) : '');
                                                            if (n < 10000000) return conv(Math.floor(n / 100000)) + ' Lakh' + (n % 100000 !== 0 ? ' ' + conv(n % 100000) : '');
                                                            return conv(Math.floor(n / 10000000)) + ' Crore' + (n % 10000000 !== 0 ? ' ' + conv(n % 10000000) : '');
                                                        };
                                                        if (num === 0) return 'Zero Only';
                                                        let str = conv(Math.floor(num));
                                                        let paise = Math.round((num - Math.floor(num)) * 100);
                                                        if (paise > 0) str += ' and ' + conv(paise) + ' Paise';
                                                        return str + ' Only';
                                                    };
                                                    return numberToWords(parseFloat(selectedForPrint.totalValue || 0));
                                                })()}
                                            </div>
                                        </div>

                                        <div className="pt-2">
                                            <h4 className="text-[9px] font-black uppercase text-slate-400 tracking-widest mb-2 text-left">Remarks / Internal Notes</h4>
                                            <div className="text-[10px] text-slate-600 border-l-2 border-slate-200 pl-4 py-2 italic bg-slate-50/50 uppercase leading-relaxed font-bold">
                                                {selectedForPrint.remarks || 'Inter-branch inventory transfer. Subject to physical verification upon receipt at destination branch.'}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Summary Stats Cabinet */}
                                    <div className="w-72 space-y-1.5 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                                        <div className="flex justify-between text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                            <span>Taxable Value</span>
                                            <span className="text-slate-800">₹{(parseFloat(selectedForPrint.totalValue || 0) - parseFloat(selectedForPrint.totalTaxAmount || 0)).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                                        </div>
                                        {parseFloat(selectedForPrint.cgstAmount || 0) > 0 && (
                                            <div className="flex justify-between text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                                <span>CGST</span>
                                                <span className="text-slate-800">₹{parseFloat(selectedForPrint.cgstAmount).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                                            </div>
                                        )}
                                        {parseFloat(selectedForPrint.sgstAmount || 0) > 0 && (
                                            <div className="flex justify-between text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                                <span>SGST</span>
                                                <span className="text-slate-800">₹{parseFloat(selectedForPrint.sgstAmount).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                                            </div>
                                        )}
                                        {parseFloat(selectedForPrint.igstAmount || 0) > 0 && (
                                            <div className="flex justify-between text-[10px] font-bold text-slate-400 uppercase tracking-widest text-indigo-600">
                                                <span>IGST</span>
                                                <span className="font-black">₹{parseFloat(selectedForPrint.igstAmount).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                                            </div>
                                        )}
                                        {parseFloat(selectedForPrint.roundOff || 0) !== 0 && (
                                            <div className="flex justify-between text-[10px] font-bold text-slate-400 uppercase tracking-widest italic">
                                                <span>Round Off</span>
                                                <span className="text-slate-600">{parseFloat(selectedForPrint.roundOff || 0) > 0 ? '+' : ''}{parseFloat(selectedForPrint.roundOff || 0).toFixed(2)}</span>
                                            </div>
                                        )}
                                        <div className="flex justify-between text-[16px] font-black text-slate-900 border-t border-slate-300 pt-3 mt-1 tracking-tighter uppercase">
                                            <span>Net Payable</span>
                                            <span style={{ color: theme.primaryColor }}>₹{parseFloat(selectedForPrint.totalValue || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Signature Section Area */}
                                <div className="mt-12 flex justify-between items-end pb-8">
                                    <div className="text-center w-56 pt-3 border-t border-slate-200">
                                        <p className="text-[9px] font-black uppercase text-slate-400 tracking-widest mb-1.5">Authorized By</p>
                                        <p className="text-[11px] font-black text-slate-800 uppercase leading-none">{selectedForPrint.createdBy?.name || 'Manager'}</p>
                                    </div>
                                    <div className="text-center w-64 pt-3 border-t-2 border-slate-900">
                                        <p className="text-[10px] font-black uppercase text-slate-900 tracking-widest mb-1.5 hover:text-primary transition-colors">Received By signature</p>
                                        <p className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter">at {selectedForPrint.toBranch?.name}</p>
                                    </div>
                                </div>

                                {/* Declaration Sticky */}
                                <div className="text-center border-t border-dashed border-slate-200 pt-6">
                                    <div className="text-[8px] text-slate-400 uppercase tracking-[0.2em] font-black max-w-sm mx-auto leading-relaxed">
                                        This is a computer generated inventory movement voucher and does not require a physical signature for internal branch transfers.
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Print Only Global Styles */}
                        <style jsx global>{`
                            @page {
                                size: A4 portrait;
                                margin: 10mm;
                            }
                            @media print {
                                body * {
                                    visibility: hidden;
                                }
                                .print-area-modal, .print-area-modal * {
                                    visibility: visible;
                                }
                                .print-area-modal {
                                    position: fixed;
                                    left: 0;
                                    top: 0;
                                    width: 100%;
                                    height: 100%;
                                    padding: 0;
                                    margin: 0;
                                    background: white !important;
                                    z-index: 9999;
                                    display: block !important;
                                    overflow: visible !important;
                                }
                                .print-area-modal > div {
                                    box-shadow: none !important;
                                    border: none !important;
                                    width: 100% !important;
                                    max-width: none !important;
                                    height: auto !important;
                                    max-height: none !important;
                                    display: block !important;
                                    padding: 0 !important;
                                    margin: 0 !important;
                                    overflow: visible !important;
                                    background: white !important;
                                }
                                .print-area-modal .flex-1 {
                                    padding: 0 !important;
                                    background: white !important;
                                    overflow: visible !important;
                                }
                                #online-sale-print-area {
                                    padding: 0 !important;
                                    margin: 0 auto !important;
                                    box-shadow: none !important;
                                    width: 100% !important;
                                    max-width: 900px !important;
                                    background: white !important;
                                }
                                .print-area-modal button,
                                .print-area-modal .border-b.border-slate-100 {
                                    display: none !important;
                                }
                                /* Fix background colors in print */
                                * {
                                    -webkit-print-color-adjust: exact !important;
                                    print-color-adjust: exact !important;
                                }
                                .bg-slate-50, .bg-slate-100 {
                                    background-color: #f8fafc !important;
                                }
                            }
                        `}</style>
                    </div>
                </div>
            )}

            {/* ── Lifecycle Modal ──────────────────────────────────── */}
            {showLifecycleModal && lifecycleOrder && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
                    <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden">
                        {/* Header */}
                        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-xl bg-slate-100 flex items-center justify-center">
                                    <FiActivity className="text-slate-600" size={18} />
                                </div>
                                <div>
                                    <div className="font-black text-slate-800 tracking-tight">Order Lifecycle</div>
                                    <div className="text-[10px] text-slate-400 font-mono">{lifecycleOrder.transferNo}</div>
                                </div>
                            </div>
                            <button onClick={() => setShowLifecycleModal(false)} className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 transition-colors">
                                <FiX size={16} className="text-slate-500" />
                            </button>
                        </div>

                        {/* Timeline Body */}
                        <div className="p-6 space-y-0">
                            {(() => {
                                const getSteps = () => {
                                    const s = [];
                                    
                                    // 1. Created
                                    s.push({
                                        key: 'created',
                                        label: 'Order Created',
                                        icon: FiPlus,
                                        color: 'bg-slate-100 text-slate-600',
                                        done: true,
                                        user: lifecycleOrder.createdBy?.name || lifecycleOrder.createdBy?.username,
                                        time: lifecycleOrder.createdAt,
                                    });

                                    // 2. Approved
                                    if (lifecycleOrder.approvedAt) {
                                        s.push({
                                            key: 'approved',
                                            label: 'Order Approved',
                                            icon: FiCheckCircle,
                                            color: 'bg-blue-100 text-blue-700',
                                            done: true,
                                            user: lifecycleOrder.approvedBy?.name || lifecycleOrder.approvedBy?.username,
                                            time: lifecycleOrder.approvedAt,
                                        });
                                    }

                                    // 3. Cancellation Audit
                                    if (lifecycleOrder.cancelRequest) {
                                        const cr = lifecycleOrder.cancelRequest;
                                        s.push({
                                            key: 'cancel_requested',
                                            label: 'Cancellation Requested',
                                            icon: FiRefreshCw,
                                            color: 'bg-pink-100 text-pink-700',
                                            done: true,
                                            user: cr.requestedBy?.name || cr.requestedBy?.username,
                                            time: cr.createdAt,
                                            note: cr.reason ? `Reason: ${cr.reason}` : null
                                        });

                                        if (cr.status === 'APPROVED') {
                                            s.push({
                                                key: 'cancelled',
                                                label: 'Cancellation Approved & Order Cancelled',
                                                icon: FiXCircle,
                                                color: 'bg-red-100 text-red-700',
                                                done: true,
                                                user: cr.admin?.name || cr.admin?.username,
                                                time: cr.updatedAt,
                                                note: cr.adminNote ? `Admin Note: ${cr.adminNote}` : null
                                            });
                                        } else if (cr.status === 'REJECTED') {
                                            s.push({
                                                key: 'cancel_rejected',
                                                label: 'Cancellation Rejected',
                                                icon: FiX,
                                                color: 'bg-amber-100 text-amber-700',
                                                done: true,
                                                user: cr.admin?.name || cr.admin?.username,
                                                time: cr.updatedAt,
                                                note: cr.adminNote ? `Admin Note: ${cr.adminNote}` : null
                                            });
                                        }
                                    }

                                    // 4. Dispatched
                                    if (lifecycleOrder.dispatchedAt) {
                                        s.push({
                                            key: 'dispatched',
                                            label: 'Order Dispatched',
                                            icon: FiTruck,
                                            color: 'bg-indigo-100 text-indigo-700',
                                            done: true,
                                            user: lifecycleOrder.dispatchedBy?.name || lifecycleOrder.dispatchedBy?.username,
                                            time: lifecycleOrder.dispatchedAt,
                                        });
                                    }

                                    // 5. Received
                                    if (lifecycleOrder.receivedAt) {
                                        s.push({
                                            key: 'received',
                                            label: 'Order Received at Destination',
                                            icon: FiPackage,
                                            color: 'bg-emerald-100 text-emerald-700',
                                            done: true,
                                            user: lifecycleOrder.receivedBy?.name || lifecycleOrder.receivedBy?.username,
                                            time: lifecycleOrder.receivedAt,
                                        });
                                    }

                                    // Sort by time to ensure chronological lifecycle
                                    return s.sort((a, b) => new Date(a.time) - new Date(b.time));
                                };

                                const steps = getSteps();
                                const isFinalized = lifecycleOrder.status === 'CANCELLED' || lifecycleOrder.status === 'RECEIVED';

                                return (
                                    <div className="relative">
                                        {steps.map((step, idx) => (
                                            <div key={step.key} className="flex gap-4">
                                                {/* Connector */}
                                                <div className="flex flex-col items-center">
                                                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${step.color}`}>
                                                        <step.icon size={16} />
                                                    </div>
                                                    {idx < steps.length - 1 && (
                                                        <div className={`w-0.5 flex-1 my-1 bg-slate-100`} style={{ minHeight: '32px' }} />
                                                    )}
                                                </div>
                                                {/* Content */}
                                                <div className="pb-8 flex-1">
                                                    <div className="flex items-center gap-2 mb-0.5">
                                                        <span className="text-sm font-black text-slate-800">{step.label}</span>
                                                        <span className={`text-[8px] px-2 py-0.5 rounded-full font-black uppercase ${step.color}`}>Done</span>
                                                    </div>
                                                    
                                                    <div className="flex flex-col gap-1 mt-1">
                                                        {step.user && (
                                                            <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                                                                <FiUser size={10} className="text-slate-400" />
                                                                <span className="font-bold">{step.user}</span>
                                                            </div>
                                                        )}
                                                        {step.time && (
                                                            <div className="text-[11px] text-slate-400 font-mono flex items-center gap-1.5">
                                                                <FiClock size={10} className="text-slate-300" />
                                                                {new Date(step.time).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                                            </div>
                                                        )}
                                                        {step.note && (
                                                            <div className="mt-1 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-100 text-[10px] text-slate-500 italic">
                                                                {step.note}
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        ))}

                                        {/* Future Steps Indicator (if not finalized) */}
                                        {!isFinalized && !lifecycleOrder.cancelRequest && (
                                            <div className="flex gap-4 opacity-40">
                                                <div className="flex flex-col items-center">
                                                    <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 bg-slate-50 text-slate-300">
                                                        <FiPackage size={16} />
                                                    </div>
                                                </div>
                                                <div className="pb-2 flex-1">
                                                    <div className="flex items-center gap-2 mb-0.5">
                                                        <span className="text-sm font-black text-slate-300">Awaiting further steps...</span>
                                                    </div>
                                                    <div className="text-[10px] text-slate-300 italic">Order is still in progress</div>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                );
                            })()}
                        </div>

                        {/* Footer */}
                        <div className="px-6 py-4 bg-slate-50/50 border-t border-slate-100 flex items-center justify-between">
                            <div className="text-[10px] text-slate-400 font-medium">
                                {lifecycleOrder.items?.length} item(s) · {lifecycleOrder.transferType}
                            </div>
                            <StatusBadge status={lifecycleOrder.status} />
                        </div>
                    </div>
                </div>
            )}

            {/* ── Sale Details Modal (Rich View) ────────────────────────── */}
            {showDetailsModal && selectedSaleForDetails && (
                <div className="fixed inset-0 z-[250] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
                    <div className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in duration-200">
                        {/* Header */}
                        <div className="px-8 py-6 border-b border-slate-100 flex items-center justify-between bg-white sticky top-0 z-10">
                            <div className="flex items-center gap-4">
                                <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary" style={{ color: theme.primaryColor, backgroundColor: `${theme.primaryColor}15` }}>
                                    <FiPackage size={24} />
                                </div>
                                <div>
                                    <h3 className="font-black text-slate-800 text-lg leading-tight tracking-tight">Sale Details</h3>
                                    <p className="text-xs text-slate-400 font-mono mt-0.5 uppercase tracking-widest">{selectedSaleForDetails.transferNo}</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-3">
                                <div className="hidden sm:flex flex-col items-end mr-4">
                                    <span className="text-[10px] font-black text-slate-300 uppercase tracking-widest">Status</span>
                                    <StatusBadge status={selectedSaleForDetails.status} />
                                </div>
                                <button 
                                    onClick={() => setShowDetailsModal(false)}
                                    className="p-3 rounded-2xl bg-slate-50 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-all active:scale-90"
                                >
                                    <FiX size={20} />
                                </button>
                            </div>
                        </div>

                        {/* Summary Bar */}
                        <div className="px-8 py-4 bg-slate-50/50 border-b border-slate-100 flex flex-wrap gap-y-4 items-center justify-between">
                            <div className="flex items-center gap-2">
                                <div className="flex flex-col">
                                    <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Movement</span>
                                    <div className="flex items-center gap-2">
                                        <span className="text-xs font-black text-slate-700">{selectedSaleForDetails.fromBranch?.name}</span>
                                        <FiTruck size={12} className="text-slate-300" />
                                        <span className="text-xs font-black text-slate-700">{selectedSaleForDetails.toBranch?.name}</span>
                                    </div>
                                </div>
                            </div>
                            <div className="flex items-center gap-6">
                                <div className="flex flex-col items-end">
                                    <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Total Value</span>
                                    <span className="text-sm font-black text-primary" style={{ color: theme.primaryColor }}>
                                        ₹{parseFloat(selectedSaleForDetails.totalValue || 0).toLocaleString()}
                                    </span>
                                </div>
                                <div className="flex flex-col items-end">
                                    <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Items</span>
                                    <span className="text-sm font-black text-slate-800">{selectedSaleForDetails.items?.length || 0} PCS</span>
                                </div>
                            </div>
                        </div>

                        {/* Body - Scrollable List */}
                        <div className="flex-1 overflow-y-auto p-6 space-y-3 bg-slate-50/30">
                            <div className="flex items-center justify-between px-2 mb-1">
                                <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Product Catalogue</h4>
                                <span className="text-[9px] font-bold text-slate-400 bg-white px-2 py-1 rounded-lg border border-slate-100">Click to expand details</span>
                            </div>
                            
                            {(selectedSaleForDetails.items || []).map((item, idx) => (
                                <ExpandableBarcodeRow 
                                    key={item.id} 
                                    item={item} 
                                    isVerified={selectedSaleForDetails.status === 'RECEIVED'}
                                    isInitiallyExpanded={false}
                                />
                            ))}

                            {(!selectedSaleForDetails.items || selectedSaleForDetails.items.length === 0) && (
                                <div className="py-12 text-center text-slate-400">
                                    <FiPackage size={48} className="mx-auto mb-3 opacity-20" />
                                    <p className="text-sm font-bold uppercase tracking-widest opacity-40">No items in this sale</p>
                                </div>
                            )}
                        </div>

                        {/* Footer */}
                        <div className="px-8 py-5 border-t border-slate-100 bg-white flex items-center justify-between">
                            <div className="flex items-center gap-2 text-[10px] text-slate-400 font-medium italic">
                                <FiClock size={12} />
                                Last updated: {new Date(selectedSaleForDetails.updatedAt || selectedSaleForDetails.createdAt).toLocaleString('en-IN')}
                            </div>
                            <button
                                onClick={() => setShowDetailsModal(false)}
                                className="px-8 py-3 rounded-2xl text-white text-xs font-black uppercase tracking-widest hover:opacity-90 transition-all shadow-lg shadow-slate-200 active:scale-95"
                                style={{ backgroundColor: theme.primaryColor }}
                            >
                                Close View
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <OnlineSaleBulkModal
                isOpen={showBulkModal}
                onClose={() => setShowBulkModal(false)}
                onConfirm={handleBulkAdd}
                branchId={fromBranchId}
                excludeBarcodes={items.map(i => i.barcodeNo)}
            />
            {/* ── Cancel Request Modal (Workflow Style) ─────────────── */}
            {showCancelRequestModal && requestingCancelOrder && (
                <div className="fixed inset-0 z-[250] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 text-slate-900">
                    <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
                        {/* Header */}
                        <div className="px-6 py-5 flex items-start gap-4 border-b border-slate-100">
                            <div className="w-11 h-11 rounded-2xl bg-red-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                                <FiXCircle size={20} className="text-red-500" />
                            </div>
                            <div>
                                <div className="font-black text-slate-800 text-base tracking-tight">Request Cancellation</div>
                                <div className="text-xs text-slate-500 mt-0.5 font-mono">{requestingCancelOrder.transferNo || `#${requestingCancelOrder.id}`}</div>
                            </div>
                            <button
                                onClick={() => setShowCancelRequestModal(false)}
                                className="ml-auto p-2 rounded-xl hover:bg-slate-100 transition-colors"
                            >
                                <FiX size={15} className="text-slate-400" />
                            </button>
                        </div>

                        {/* Body */}
                        <div className="px-6 py-5 space-y-4">
                            {/* Order summary */}
                            <div className="bg-slate-50 rounded-2xl p-4 space-y-2 border border-slate-100">
                                <div className="flex justify-between text-xs">
                                    <span className="text-slate-400 font-medium">Banches</span>
                                    <span className="font-black text-slate-800">{requestingCancelOrder.fromBranch?.name} → {requestingCancelOrder.toBranch?.name}</span>
                                </div>
                                <div className="flex justify-between text-xs">
                                    <span className="text-slate-400 font-medium">Items / Value</span>
                                    <span className="font-black text-slate-800">{requestingCancelOrder.items?.length} items | ₹{parseFloat(requestingCancelOrder.totalValue || 0).toLocaleString()}</span>
                                </div>
                                <div className="flex justify-between text-xs">
                                    <span className="text-slate-400 font-medium">Status</span>
                                    <StatusBadge status={requestingCancelOrder.status} />
                                </div>
                            </div>

                            {/* Warning */}
                            <div className="flex items-start gap-2.5 bg-amber-50 border border-amber-100 rounded-xl p-3.5">
                                <FiAlertTriangle size={14} className="text-amber-500 flex-shrink-0 mt-0.5" />
                                <div className="text-[11px] text-amber-700 font-medium leading-relaxed">
                                    Cancellation requires <strong>manager approval</strong>. Once approved, stock will be automatically restored to source branch.
                                </div>
                            </div>

                            {/* Select Approver */}
                            <div className="space-y-2">
                                <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Select Approver (Manager/Admin) *</label>
                                <select
                                    value={selectedCancelAdminId}
                                    onChange={e => setSelectedCancelAdminId(e.target.value)}
                                    className="w-full px-4 py-3 rounded-xl border-2 border-slate-200 text-xs font-bold focus:outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10 transition-all bg-slate-50"
                                >
                                    <option value="">-- Select Approver --</option>
                                    {cancelApprovers.map(admin => (
                                        <option key={admin.id} value={admin.id}>{admin.name} ({admin.username})</option>
                                    ))}
                                </select>
                            </div>

                            {/* Reason input */}
                            <div className="space-y-2">
                                <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Reason for Cancellation *</label>
                                <textarea
                                    value={cancelReason}
                                    onChange={e => setCancelReason(e.target.value)}
                                    placeholder="Enter detailed reason for cancellation..."
                                    rows={3}
                                    className="w-full px-4 py-3 rounded-xl border-2 border-slate-200 text-xs focus:outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10 transition-all resize-none"
                                />
                            </div>
                        </div>

                        {/* Footer */}
                        <div className="px-6 pb-6 flex gap-3">
                            <button
                                onClick={() => setShowCancelRequestModal(false)}
                                className="flex-1 py-3 rounded-xl text-xs font-black uppercase tracking-wider text-slate-500 bg-slate-100 hover:bg-slate-200 transition-colors"
                            >
                                Keep Order
                            </button>
                            <button
                                onClick={submitCancelRequest}
                                disabled={!cancelReason.trim() || !selectedCancelAdminId}
                                className={`flex-1 py-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                                    cancelReason.trim() && selectedCancelAdminId
                                        ? 'bg-red-500 text-white hover:bg-red-600 shadow-sm shadow-red-200'
                                        : 'bg-slate-100 text-slate-300 cursor-not-allowed'
                                }`}
                            >
                                Send Request
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {confirmConfig.show && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm">
                    <div className="bg-white p-6 rounded-3xl shadow-2xl max-w-sm w-full text-center">
                        <h3 className="text-lg font-black mb-2">{confirmConfig.title}</h3>
                        <p className="text-sm text-slate-500 mb-6">{confirmConfig.message}</p>
                        <div className="flex gap-3">
                            <button onClick={() => setConfirmConfig({ show: false })} className="flex-1 py-3 text-xs font-black uppercase text-slate-400">Cancel</button>
                            <button onClick={confirmConfig.action} className="flex-1 py-3 text-xs font-black uppercase text-white rounded-xl bg-primary" style={{ backgroundColor: theme.primaryColor }}>Confirm</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
