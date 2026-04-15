import { useState, useEffect, useRef, Fragment } from 'react';
import { useTheme } from '../context/ThemeContext';
import api from '@/lib/api';
import { FiPlus, FiTrash, FiEdit3, FiSave, FiRefreshCw, FiPrinter, FiCheckCircle, FiSearch, FiHash, FiLock, FiActivity, FiHexagon, FiInfo, FiMaximize, FiMinimize, FiEye, FiEyeOff, FiDollarSign, FiChevronDown, FiChevronUp } from 'react-icons/fi';
import { TbBarcode, TbReceiptTax, TbMoneybag } from 'react-icons/tb';
import { toast } from 'react-toastify';
import SearchableSelect from '@/components/SearchableSelect';
import BatchPrintModal from '@/components/label-designer/BatchPrintModal';
import useWeighingScale from '@/hooks/useWeighingScale';
import StoneSplitupModal from '@/components/StoneSplitupModal';
import ModelCard from '@/components/ModelCard';
import ScaleConnectionModal from '@/components/ScaleConnectionModal';
import PlatinumSplitupModal from '@/components/PlatinumSplitupModal';
import useFullScreen from '@/hooks/useFullScreen';

export default function BarcodeGeneration() {
    const { theme } = useTheme();
    const { isFullscreen, toggleFullScreen } = useFullScreen();
    const moduleRef = useRef(null);
    const isModuleFullscreen = isFullscreen && !!document.fullscreenElement && document.fullscreenElement === moduleRef.current;

    // Selection States
    const [purchases, setPurchases] = useState([]);
    const [selectedPurchaseId, setSelectedPurchaseId] = useState('');
    const [purchaseDetails, setPurchaseDetails] = useState(null);
    const [purchaseType, setPurchaseType] = useState('wholesale');
    const [purchaseLines, setPurchaseLines] = useState([]);
    const [selectedLine, setSelectedLine] = useState(null);
    const [selectedBarcodeIds, setSelectedBarcodeIds] = useState([]);
    const [isBatchPrintOpen, setIsBatchPrintOpen] = useState(false);
    const [showScaleModal, setShowScaleModal] = useState(false);
    const [scaleSettings, setScaleSettings] = useState(null);

    // Barcode Generation State
    const [masterProducts, setMasterProducts] = useState([]);
    const [designs, setDesigns] = useState([]);
    const [generatedBarcodes, setGeneratedBarcodes] = useState([]);
    const [metalPrices, setMetalPrices] = useState([]);
    const [entry, setEntry] = useState({
        barcodeNo: '',
        productId: '',
        productName: '',
        designId: '',
        designCode: '',
        productCode: '',
        category: '',
        categoryId: '',
        purity: '',
        baseTouch: '',
        touch: '',
        grossWeight: 0,
        stoneWeight: 0,
        otherWeight: 0,
        netWeight: 0,
        quantity: 1,
        unitQuantity: 1,
        hasBarcode: true,
        isManual: false,
        stones: [],
        platinumWeight: 0,
        platinum: [],
        priceSpec: '',
        mcPercent: 0,
        mcPerGram: 0,
        pieceRate: 0,
        mrp: 0,
        isMrpTaxInclusive: true,
        hmCharge: 0,
        certificationCharge: 0,
        grandTotal: 0
    });
    const [showPricingSection, setShowPricingSection] = useState(false);
    const [showModelCard, setShowModelCard] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [viewingStones, setViewingStones] = useState(null);
    const [showStoneModal, setShowStoneModal] = useState(false);
    const [viewingPlatinum, setViewingPlatinum] = useState(null);
    const [showPlatinumModal, setShowPlatinumModal] = useState(false);
    const [expandedRows, setExpandedRows] = useState(new Set());
    const grossWeightRef = useRef(null);

    const isInitialMount = useRef(true);

    // Weighing Scale Integration
    const scale = useWeighingScale(scaleSettings || {});

    // Load persisted session on mount
    useEffect(() => {
        const loadSession = async () => {
            const savedSession = localStorage.getItem('sku_gen_session');
            if (savedSession) {
                try {
                    const { purchaseId, lineId, barcodes, purchaseType: savedType } = JSON.parse(savedSession);
                    if (purchaseId) {
                        setSelectedPurchaseId(purchaseId);
                        if (savedType) setPurchaseType(savedType);
                        await handlePurchaseSelect(purchaseId, lineId, savedType);
                    }
                    if (barcodes) setGeneratedBarcodes(barcodes);
                } catch (e) {
                    console.error("Failed to restore SKU session", e);
                }
            }
        };
        loadSession();
    }, []);

    useEffect(() => {
        fetchPurchases();
        fetchDesigns();
        fetchMasterProducts();
        fetchMetalPrices();
    }, []);

    const fetchMetalPrices = async () => {
        try {
            const { data } = await api.get('/metal-prices');
            setMetalPrices(data || []);
        } catch (err) {
            console.error("Failed to load metal prices");
        }
    };

    const [user, setUser] = useState(null);
    const [branches, setBranches] = useState([]);
    const [selectedBranchId, setSelectedBranchId] = useState('');

    // Fetch weighing scale settings on mount
    useEffect(() => {
        const fetchScaleSettings = async () => {
            try {
                const storedUser = localStorage.getItem('user');
                if (storedUser) {
                    const u = JSON.parse(storedUser);
                    setUser(u);
                    // Default branch for non-admins
                    if (u.role !== 'admin') {
                        setSelectedBranchId(u.branchId);
                    }

                    if (u.branchId) {
                        const { data } = await api.get(`/weighing-scale-settings/${u.branchId}`);
                        if (data && data.isActive) {
                            setScaleSettings(data);
                        }
                    }
                }
                const branchRes = await api.get('/branches');
                setBranches(branchRes.data);
            } catch (err) {
                console.error('Failed to load settings:', err);
            }
        };
        fetchScaleSettings();
    }, []);

    // Fetch purchases when branch changes
    useEffect(() => {
        if (selectedBranchId || (user && user.role === 'admin')) {
            fetchPurchases(selectedBranchId);
        }
    }, [selectedBranchId, user]);

    // Auto-fill weight from scale when in auto mode and stable
    useEffect(() => {
        if (!scale.isConnected || !scaleSettings) return;
        if (scaleSettings.captureMode === 'auto' && scale.isStable && scale.currentWeight > 0) {
            const field = scaleSettings.autoFillField || 'grossWeight';
            setEntry(prev => ({ ...prev, [field]: scale.currentWeight }));
        }
    }, [scale.isConnected, scale.isStable, scale.currentWeight, scaleSettings]);

    const captureWeight = () => {
        if (scale.isConnected && scale.currentWeight > 0) {
            const field = scaleSettings?.autoFillField || 'grossWeight';
            setEntry(prev => ({ ...prev, [field]: scale.currentWeight }));
            toast.success(`Weight captured: ${scale.currentWeight} ${scaleSettings?.weightUnit || 'g'}`);
        }
    };

    // Persist Session to localStorage
    useEffect(() => {
        if (isInitialMount.current) {
            isInitialMount.current = false;
            return;
        }

        const session = {
            purchaseId: selectedPurchaseId,
            lineId: selectedLine?.id,
            purchaseType,
            barcodes: generatedBarcodes
        };
        localStorage.setItem('sku_gen_session', JSON.stringify(session));
    }, [selectedPurchaseId, selectedLine, generatedBarcodes]);

    // Reactive Balance Calculations
    const getEffectiveLine = (line) => {
        if (!line) return null;
        const sessionDrafts = generatedBarcodes.filter(b => b.tempLineId === line.id);
        const usedGross = sessionDrafts.reduce((sum, b) => sum + (parseFloat(b.grossWeight) || 0), 0);
        const usedStone = sessionDrafts.reduce((sum, b) => sum + (parseFloat(b.stoneWeight) || 0), 0);
        const usedPlatinum = sessionDrafts.reduce((sum, b) => sum + (parseFloat(b.platinumWeight) || 0), 0);
        const usedNet = sessionDrafts.reduce((sum, b) => sum + (parseFloat(b.netWeight) || 0), 0);
        const usedQty = sessionDrafts.length;

        return {
            ...line,
            effectiveGrossBal: parseFloat(line.balanceGrossWeight) - usedGross,
            effectiveStoneBal: parseFloat(line.balanceStoneWeight) - usedStone,
            effectivePlatinumBal: (parseFloat(line.platinumWeight) || 0) - usedPlatinum,
            effectiveNetBal: parseFloat(line.balanceNetWeight) - usedNet,
            effectiveQtyBal: line.balanceQty - usedQty,
            hasBarcode: line.hasBarcode,
            unitQuantity: line.unitQuantity
        };
    };

    const effectiveLine = getEffectiveLine(selectedLine);

    const fetchMasterProducts = async () => {
        try {
            const res = await api.get('/products');
            setMasterProducts(res.data);
        } catch (err) {
            console.error("Failed to load products");
        }
    };

    const fetchDesigns = async () => {
        try {
            const res = await api.get('/model-masters');
            setDesigns(res.data);
        } catch (err) {
            console.error("Failed to load designs");
        }
    };

    const fetchPurchases = async (branchId = '') => {
        try {
            const url = branchId ? `/purchases?branchId=${branchId}&pendingBarcodes=true` : '/purchases?pendingBarcodes=true';
            const res = await api.get(url);
            setPurchases(res.data);
        } catch (err) {
            toast.error("Failed to load purchases");
        }
    };

    const handlePurchaseSelect = async (id, autoSelectLineId = null, typeOverride = null) => {
        if (!id) return;

        // Find type from the list of purchases
        const p = purchases.find(x => x.id === parseInt(id));
        const activeType = typeOverride || p?.purchaseType || 'wholesale';
        setPurchaseType(activeType);

        // Unlock previous if changing purchase
        if (selectedLine) {
            await unlockLine(selectedLine.id, activeType);
        }

        setSelectedPurchaseId(id);
        if (!autoSelectLineId) {
            setSelectedLine(null);
            setGeneratedBarcodes([]);
            localStorage.removeItem('sku_gen_session');
        }
        try {
            const res = await api.get(`/barcodes/purchase-lines/${id}?type=${activeType}`);
            setPurchaseDetails(res.data);
            setPurchaseLines(res.data.lines);
            if (res.data.purchaseType) setPurchaseType(res.data.purchaseType);

            // Auto-restore selected line if valid
            if (autoSelectLineId) {
                const line = res.data.lines.find(l => l.id === autoSelectLineId);
                if (line) {
                    // Attempt to re-lock or verify lock
                    selectLine(line, true);
                }
            }
        } catch (err) {
            toast.error("Failed to load purchase lines");
        }
    };

    const unlockLine = async (lineId, type = purchaseType) => {
        if (!lineId) return;
        try {
            await api.post(`/barcodes/unlock-line/${lineId}?type=${type}`);
        } catch (e) { console.error("Unlock failed", e); }
    };

    const selectLine = async (line, isRestoring = false) => {
        // If clicking same line, do nothing
        if (selectedLine?.id === line.id && !isRestoring) return;

        // Unlock previous line if exists
        if (selectedLine) {
            await unlockLine(selectedLine.id);
        }

        // Attempt Lock
        try {
            await api.post(`/barcodes/lock-line/${line.id}?type=${purchaseType}`);
        } catch (err) {
            if (err.response?.status === 409) {
                // Locked by another
                const locker = err.response.data.lockedBy?.name || 'another user';
                toast.error(`Item is currently locked by ${locker}`);
                // Refresh lines to update lock status UI
                if (selectedPurchaseId) {
                    const res = await api.get(`/barcodes/purchase-lines/${selectedPurchaseId}?type=${purchaseType}`);
                    setPurchaseLines(res.data.lines);
                }
                return;
            }
            toast.error("Failed to lock item. Please try again.");
            return;
        }

        const eff = getEffectiveLine(line);
        setSelectedLine(line);
        setEntry({
            ...entry,
            productId: line.productId,
            productName: line.productName,
            productCode: line.product?.barcode || '',
            category: line.category,
            categoryId: line.categoryId,
            labelTemplateId: line.labelTemplateId, // Capture template ID
            purity: line.purity,
            baseTouch: line.baseTouch || '',
            touch: line.enteredTouch ?? line.touch ?? line.purity ?? '',
            grossWeight: eff.effectiveGrossBal > 0 ? eff.effectiveGrossBal.toFixed(3) : 0,
            stoneWeight: 0, // Default to 0 stone weight initially
            otherWeight: 0,
            netWeight: eff.effectiveNetBal > 0 ? eff.effectiveNetBal.toFixed(3) : 0,
            quantity: 1, // Default quantity to 1 for the current piece
            unitQuantity: line.unitQuantity || 1,
            hasBarcode: line.hasBarcode !== false, // Default to true if not explicitly false
            stones: (line.stones || []).map(s => ({
                ...s,
                pieces: 0, // Reset piece weight for current piece
                weight: 0,
                amount: 0,
            })),
            platinumWeight: 0,
            platinum: [],
            priceSpec: line.priceSpec || ''
        });
        // Auto-generate barcode if not manual
        if (!entry.isManual && !isRestoring) { // Don't regen on restore to avoid overwriting typed draft? calling it is safe though
            generateBarcodeNumber(line.category, line.purity);
        } else if (!entry.isManual && isRestoring) {
            generateBarcodeNumber(line.category, line.purity);
        }
    };

    // Cleanup lock on unmount
    useEffect(() => {
        return () => {
            if (selectedLineRef.current) {
                // We need a ref to access state in cleanup
                const id = selectedLineRef.current.id;
                // Use sendBeacon for reliable exit or just fire and forget api
                // React cleanup is sync, but api is async. 
                api.post(`/barcodes/unlock-line/${id}?type=${purchaseType}`).catch(err => console.error(err));
            }
        };
    }, []);
    // Keep ref updated
    const selectedLineRef = useRef(null);
    useEffect(() => { selectedLineRef.current = selectedLine; }, [selectedLine]);

    const generateBarcodeNumber = async (category, purity, currentList = null) => {
        try {
            const now = new Date();
            const MM = String(now.getMonth() + 1).padStart(2, '0');
            const YY = String(now.getFullYear()).slice(-2);

            let prefix = '';

            let currentBranchId = selectedBranchId;
            if (!currentBranchId && user?.branchId) currentBranchId = user.branchId;

            const currentBranch = branches.find(b => b.id === parseInt(currentBranchId));

            if (currentBranch && currentBranch.storeNumber) {
                // If store number is present, put it at the start
                prefix = `${currentBranch.storeNumber}${MM}${YY}`;
            } else {
                // FALLBACK: Use category initial if no store number found
                prefix = `${category?.substring(0, 1) || 'B'}${MM}${YY}`;
            }

            const res = await api.get(`/barcodes/next-number?prefix=${prefix}`);
            let nextBarcode = res.data.barcode;

            // Check if this barcode is already in our local session
            // Use passed list if available (for immediate updates), otherwise state
            const listToCheck = currentList || generatedBarcodes;

            let counter = 0;
            // Loop until we find a unique one
            while (listToCheck.some(b => b.barcodeNo === nextBarcode) && counter < 100) {
                // It exists in session, so we need to increment it manually
                // Assuming format ends with 5 digits
                const matches = nextBarcode.match(/^(.+)(\d{5})$/);
                if (matches) {
                    const prefixPart = matches[1];
                    const numPart = parseInt(matches[2]);
                    nextBarcode = `${prefixPart}${String(numPart + 1).padStart(5, '0')}`;
                } else {
                    // Fallback if format is different
                    nextBarcode = `${nextBarcode}_${counter}`;
                }
                counter++;
            }
            setEntry(prev => ({ ...prev, barcodeNo: nextBarcode }));
        } catch (err) {
            console.error(err);
        }
    };

    const calculateNetWeight = () => {
        const gross = parseFloat(entry.grossWeight) || 0;
        const stone = parseFloat(entry.stoneWeight) || 0;
        const other = parseFloat(entry.otherWeight) || 0;
        const platinum = parseFloat(entry.platinumWeight) || 0;
        const net = gross - stone - other - platinum;
        setEntry(prev => ({ ...prev, netWeight: net }));
    };

    useEffect(() => {
        calculateNetWeight();
    }, [entry.grossWeight, entry.stoneWeight, entry.otherWeight, entry.platinumWeight]);

    const addBarcodeDraft = async () => {
        if (!selectedLine) return toast.error("Select a purchase line first");
        if (!entry.barcodeNo) return toast.error("Barcode number is required");
        

        // Validation: Net Weight must be greater than 0
        const weightInput = parseFloat(entry.netWeight) || 0;
        if (weightInput <= 0) {
            return toast.error("Net Weight must be greater than 0");
        }

        // 1. Check Local Session Duplicates
        if (generatedBarcodes.some(b => b.barcodeNo === entry.barcodeNo && b.id !== editingId)) {
            return toast.error("This barcode is already in your current session list!");
        }

        // 2. Check Database Duplicates (Async)
        try {
            const res = await api.get(`/barcodes/search?barcode=${entry.barcodeNo}`);
            const results = Array.isArray(res.data) ? res.data : [];
            const existsInDb = results.some(b => (b.barcode || '').toLowerCase() === (entry.barcodeNo || '').toLowerCase());
            if (existsInDb) {
                return toast.error("This barcode already exists in the system!");
            }
        } catch (err) {
            console.error("Error checking check barcode existence", err);
            return toast.error("Failed to verify barcode uniqueness. Try again.");
        }

        const currentNet = parseFloat(entry.netWeight) || 0;
        const currentStone = parseFloat(entry.stoneWeight) || 0;

        // Validation checks
        // For audit: if editing, we need to subtract the previous weight from used calculations
        const otherDrafts = generatedBarcodes.filter(b => b.tempLineId === selectedLine.id && b.id !== editingId);

        // 1. Net Weight Validation
        const usedNetOthers = otherDrafts.reduce((sum, b) => sum + (parseFloat(b.netWeight) || 0), 0);
        const availableNet = parseFloat(selectedLine.balanceNetWeight) - usedNetOthers;
        if (currentNet > availableNet + 0.001) return toast.error("Insufficient Balance Net Weight");

        // 2. Stone Weight Validation
        const usedStoneOthers = otherDrafts.reduce((sum, b) => sum + (parseFloat(b.stoneWeight) || 0), 0);
        const availableStone = parseFloat(selectedLine.balanceStoneWeight) - usedStoneOthers;
        if (currentStone > availableStone + 0.001) return toast.error("Insufficient Balance Stone Weight");

        // Cost Breakdown Calculation
        const lineNetWeight = parseFloat(selectedLine.netWeight) || 1;
        const lineMetalAmount = parseFloat(selectedLine.metalAmount) || (parseFloat(selectedLine.unitCost || 0) * lineNetWeight);
        
        const skuNetWeight = parseFloat(entry.netWeight) || 0;
        const weightRatio = skuNetWeight / lineNetWeight;

        const metalCost = lineMetalAmount * weightRatio;
        const makingCost = (parseFloat(selectedLine.makingCharges) || 0) * weightRatio;
        const otherCost = (parseFloat(selectedLine.otherCharges) || 0) * weightRatio;
        const stoneCost = parseFloat(entry.stoneCharge) || 0;
        const platinumCost = (entry.platinum || []).reduce((sum, p) => sum + (parseFloat(p.amount) || 0), 0);

        const skuPurchaseCost = metalCost + makingCost + otherCost + stoneCost + platinumCost;
        const hmCharge = parseFloat(entry.hmCharge) || 0;
        const certCharge = parseFloat(entry.certificationCharge) || 0;
        const grandTotal = skuPurchaseCost + hmCharge + certCharge;

        const newBarcode = {
            ...entry,
            id: editingId || Date.now(), // Use existing ID if editing
            tempLineId: selectedLine.id,
            purchaseCost: skuPurchaseCost.toFixed(2),
            hmCharge: hmCharge.toFixed(2),
            certificationCharge: certCharge.toFixed(2),
            grandTotal: grandTotal.toFixed(2),
            metalCost: metalCost.toFixed(2),
            makingCost: makingCost.toFixed(2),
            otherCost: otherCost.toFixed(2),
            stoneCost: stoneCost.toFixed(2),
            barcodeStoneValue: (parseFloat(entry.barcodeStoneValue) || 0).toFixed(2),
            platinumCost: platinumCost.toFixed(2),
            baseTouch: entry.baseTouch,
            touch: entry.touch,
            touchCode: entry.touchCode,
            templateId: entry.labelTemplateId, // Store template ID
            quantity: entry.quantity,
            stones: entry.stones,
            platinumWeight: parseFloat(entry.platinumWeight) || 0,
            platinum: entry.platinum,
            priceSpec: entry.priceSpec,
            mcPercent: parseFloat(entry.mcPercent) || 0,
            mcPerGram: parseFloat(entry.mcPerGram) || 0,
            pieceRate: parseFloat(entry.pieceRate) || 0,
            mrp: parseFloat(entry.mrp) || 0,
            isMrpTaxInclusive: entry.isMrpTaxInclusive
        };

        let updatedList;
        if (editingId) {
            updatedList = generatedBarcodes.map(b => b.id === editingId ? newBarcode : b);
            toast.success(`Barcode ${entry.barcodeNo} updated`);
            setEditingId(null);
        } else {
            updatedList = [...generatedBarcodes, newBarcode];
            toast.success(`Barcode ${entry.barcodeNo} added (Total: ₹${skuPurchaseCost.toFixed(2)})`);
        }

        setGeneratedBarcodes(updatedList);

        // Reset weight fields for next SKU, keep product/design selection
        // Use NEW balance for defaults
        const nextEff = getEffectiveLine(selectedLine);
        const updatedNextList = [...(updatedList || generatedBarcodes)]; // Use latest list
        
        // Re-calculate effective based on the list that was JUST updated
        const getLatestEff = (line, list) => {
            const drafts = list.filter(b => b.tempLineId === line.id);
            const usedGross = drafts.reduce((sum, b) => sum + (parseFloat(b.grossWeight) || 0), 0);
            const usedNet = drafts.reduce((sum, b) => sum + (parseFloat(b.netWeight) || 0), 0);
            return {
                gross: Math.max(0, parseFloat(line.balanceGrossWeight) - usedGross),
                net: Math.max(0, parseFloat(line.balanceNetWeight) - usedNet)
            };
        };
        const latestEff = getLatestEff(selectedLine, updatedList || generatedBarcodes);

        setEntry(prev => ({
            ...prev,
            grossWeight: latestEff.gross > 0 ? latestEff.gross.toFixed(3) : 0,
            stoneWeight: 0,
            otherWeight: 0,
            netWeight: latestEff.net > 0 ? latestEff.net.toFixed(3) : 0,
            stoneCharge: 0,
            barcodeStoneValue: 0,
            quantity: 1,
            isManual: false,
            stones: (selectedLine?.stones || []).map(s => ({
                ...s,
                pieces: 0,
                weight: 0,
                amount: 0,
            })),
            platinumWeight: 0,
            platinum: [],
            priceSpec: selectedLine?.priceSpec || '',
            hmCharge: 0,
            certificationCharge: 0,
            grandTotal: 0
            // Keep mcPercent, mcPerGram, pieceRate, mrp from previous entry
        }));

        if (entry.isManual) {
            setEntry(prev => ({ ...prev, barcodeNo: '' }));
        } else {
            // Auto-generate next barcode for the next entry
            generateBarcodeNumber(selectedLine.category, selectedLine.purity, updatedList);
        }

        // Focus Gross Weight input for next entry
        setTimeout(() => grossWeightRef.current?.focus(), 100);
    };

    const clearSession = async () => {
        if (selectedLine) {
            await unlockLine(selectedLine.id);
        }
        setSelectedPurchaseId('');
        setSelectedLine(null);
        setGeneratedBarcodes([]);
        setEditingId(null);
        localStorage.removeItem('sku_gen_session');
        toast.info("Session cleared");
    };

    const handleEditDraft = (b) => {
        setEditingId(b.id);
        setEntry({
            barcodeNo: b.barcodeNo,
            productId: b.productId,
            productName: b.productName,
            designId: b.designId,
            designCode: b.designCode,
            productCode: b.productCode,
            category: b.category,
            purity: b.purity,
            grossWeight: b.grossWeight,
            stoneWeight: b.stoneWeight,
            otherWeight: b.otherWeight,
            netWeight: b.netWeight,
            quantity: b.quantity || 1,
            baseTouch: b.baseTouch,
            touch: b.touch,
            touchCode: b.touchCode,
            isManual: true, // Force manual during edit so user can't accidentally regen? Or keep sequence? Let's keep it manual.
            stones: [...(b.stones || [])],
            platinumWeight: b.platinumWeight || 0,
            platinum: [...(b.platinum || [])],
            labelTemplateId: b.templateId,
            priceSpec: b.priceSpec || '',
            mcPercent: b.mcPercent || 0,
            mcPerGram: b.mcPerGram || 0,
            pieceRate: b.pieceRate || 0,
            mrp: b.mrp || 0,
            stoneCharge: b.stoneCharge || 0,
            barcodeStoneValue: b.barcodeStoneValue || 0,
            isMrpTaxInclusive: b.isMrpTaxInclusive !== undefined ? b.isMrpTaxInclusive : true,
            hmCharge: b.hmCharge || 0,
            certificationCharge: b.certificationCharge || 0,
            grandTotal: b.grandTotal || 0
        });
        toast.info(`Editing barcode ${b.barcodeNo}`);
    };

    const toggleRowExpansion = (id) => {
        setExpandedRows(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };
    
    const updateDraftField = (id, field, value) => {
        setGeneratedBarcodes(prev => prev.map(b => {
            if (b.id === id) {
                const updated = { ...b, [field]: value === '' ? 0 : parseFloat(value) };
                // Recalculate Grand Total
                const base = parseFloat(updated.purchaseCost) || 0;
                const hm = parseFloat(updated.hmCharge) || 0;
                const cert = parseFloat(updated.certificationCharge) || 0;
                updated.grandTotal = (base + hm + cert).toFixed(2);
                return updated;
            }
            return b;
        }));
    };

    const cancelEdit = () => {
        setEditingId(null);
        // Reset to default for selected line if exists
        if (selectedLine) {
            const eff = getEffectiveLine(selectedLine);
            setEntry(prev => ({
                ...prev,
                barcodeNo: '', // Will be regened
                grossWeight: 0,
                stoneWeight: 0,
                otherWeight: 0,
                netWeight: 0,
                stoneCharge: 0,
                barcodeStoneValue: 0,
                isManual: false,
                stones: (selectedLine.stones || []).map(s => ({
                    ...s,
                    pieces: Math.round((s.pieces || 0) / selectedLine.quantity),
                    weight: (parseFloat(s.weight) || 0) / selectedLine.quantity,
                    amount: (parseFloat(s.amount) || 0) / selectedLine.quantity,
                })),
                priceSpec: selectedLine.priceSpec || ''
            }));
            generateBarcodeNumber(selectedLine.product?.barcode || '', selectedLine.category, selectedLine.purity);
        }
    };

    const addToStock = async () => {
        if (generatedBarcodes.length === 0) return toast.error("No barcodes to add");
        

        try {
            // 1. Create Drafts on Server first
            const draftRes = await api.post('/barcodes/drafts', {
                purchaseId: selectedPurchaseId,
                purchaseType: purchaseType,
                lineId: selectedLine?.id,
                barcodes: generatedBarcodes.map(b => ({
                    barcodeNo: b.barcodeNo,
                    productId: b.productId,
                    grossWeight: b.grossWeight,
                    stoneWeight: b.stoneWeight,
                    netWeight: b.netWeight,
                    platinumWeight: b.platinumWeight,
                    purchaseCost: b.purchaseCost,
                    metalCost: b.metalCost,
                    makingCost: b.makingCost,
                    stoneCost: b.stoneCost,
                    platinumCost: b.platinumCost,
                    otherCost: b.otherCost,
                    baseTouch: b.baseTouch,
                    touch: b.touch,
                    touchCode: b.touchCode,
                    designId: b.designId,
                    designCode: b.designCode,
                    stoneCharge: b.stoneCharge,
                    templateId: b.templateId,
                    quantity: b.quantity,
                    stones: b.stones,
                    barcodeStoneValue: b.barcodeStoneValue,
                    platinum: b.platinum,
                    priceSpec: b.priceSpec,
                    mcPercent: parseFloat(b.mcPercent) || 0,
                    mcPerGram: parseFloat(b.mcPerGram) || 0,
                    pieceRate: parseFloat(b.pieceRate) || 0,
                    mrp: parseFloat(b.mrp) || 0,
                    isMrpTaxInclusive: b.isMrpTaxInclusive,
                    hmCharge: b.hmCharge,
                    certificationCharge: b.certificationCharge,
                    grandTotal: b.grandTotal
                }))
            });

            // 2. Add to Stock
            await api.post('/barcodes/add-to-stock', {
                barcodeIds: draftRes.data.map(b => b.id)
            });

            toast.success("Barcodes generated and added to stock successfully!");
            setGeneratedBarcodes([]);
            localStorage.removeItem('sku_gen_session'); // Clear session after success
            handlePurchaseSelect(selectedPurchaseId); // Refresh lines
            // Lock is cleared by server on stock add? 
            // Actually my backend implementation doesn't auto-unlock on addToStock, 
            // but the item is updated (barcodedQty increases).
            // Proper flow: if balance is 0, we might want to keep it selected but it's done. 
            // Or maybe we should unlock it? 
            // Usually user continues working until done.
            // If they are done, they might clear session or select another.
            // Let's leave it locked until they explicitly move away.

        } catch (err) {
            toast.error(err.response?.data?.error || "Failed to add to stock");
        }
    };

    return (
        <div
            ref={moduleRef}
            className={`${isModuleFullscreen ? 'p-4 bg-slate-50' : 'p-4 bg-slate-50'} min-h-screen`}
        >
            <div className="flex justify-between items-center mb-4">
                <div className="flex items-center gap-3">
                    <div>
                        <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2 tracking-tight">
                            <TbBarcode style={{ color: theme.primaryColor }} /> SKU Generation & Barcoding
                        </h1>
                        <p className="text-xs text-slate-500 font-medium uppercase tracking-wider mt-1 opacity-70">Piece Tracking & Inventory Management</p>
                    </div>
                    <button
                        onClick={() => toggleFullScreen(moduleRef.current)}
                        className="flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-black uppercase tracking-widest rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-slate-800 transition-all shadow-sm"
                        title={isModuleFullscreen ? 'Exit Full Screen' : 'Full Screen'}
                    >
                        {isModuleFullscreen ? <FiMinimize size={12} className="animate-pulse text-amber-500" /> : <FiMaximize size={12} />}
                        {isModuleFullscreen ? 'Exit' : 'Focus Mode'}
                    </button>
                    {generatedBarcodes.length > 0 && (
                        <div className="flex items-center gap-2 px-3 py-1 rounded-full border" style={{ backgroundColor: `${theme.primaryColor}10`, borderColor: `${theme.primaryColor}20` }}>
                            <div className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ backgroundColor: theme.primaryColor }} />
                            <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: theme.primaryColor }}>Session: {generatedBarcodes.length} Tags</span>
                        </div>
                    )}
                </div>
                {generatedBarcodes.length > 0 && (
                    <button
                        onClick={clearSession}
                        className="flex items-center gap-2 px-4 py-2 text-xs font-bold text-slate-500 hover:text-rose-600 transition-colors bg-white rounded-lg border border-slate-200"
                    >
                        <FiTrash size={14} /> Clear Active Session
                    </button>
                )}
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 mb-2 shrink-0">
                <div className="p-3 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                    <div className="md:col-span-4 flex gap-3 items-center">
                        <div className="flex-[2] min-w-[150px]">
                            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1 ml-1">Purchase Invoice</label>
                            <SearchableSelect
                                options={purchases.map(p => ({
                                    value: p.id,
                                    label: `${p.voucherNumber ? '[' + p.voucherNumber + '] ' : ''}${p.invoiceNumber && p.invoiceNumber !== p.voucherNumber ? p.invoiceNumber + ' - ' : ''}${p.supplier?.name || 'Walk-in'}${p.remainingWeight > 0 ? ` (Bal: ${p.remainingWeight.toFixed(3)}g)` : ''}`
                                }))}
                                value={selectedPurchaseId}
                                onChange={handlePurchaseSelect}
                                placeholder="Search Purchase Number"
                                className="h-9 border-slate-200 font-bold shadow-sm rounded-lg text-xs"
                            />
                        </div>
                        {user?.role === 'admin' && (
                            <div className="flex-1 min-w-[120px]">
                                <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1 ml-1">Branch</label>
                                <SearchableSelect
                                    options={[
                                        { value: '', label: 'All Branches' },
                                        ...branches.map(b => ({ value: b.id, label: b.name }))
                                    ]}
                                    value={selectedBranchId}
                                    onChange={(val) => setSelectedBranchId(val)}
                                    placeholder="Branch"
                                    className="h-9 border-slate-200 font-bold shadow-sm rounded-lg text-xs"
                                />
                            </div>
                        )}
                    </div>

                    <div className="md:col-span-8 flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
                        {effectiveLine ? (
                            <>
                                <div className="flex-1 min-w-[100px] p-2 rounded-lg border bg-slate-50/50 flex flex-col justify-center">
                                    <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Gross Bal</span>
                                    <div className="text-xs font-black text-slate-700">{effectiveLine.effectiveGrossBal.toFixed(3)}g</div>
                                </div>
                                <div className="flex-1 min-w-[100px] p-2 rounded-lg border bg-slate-50/50 flex flex-col justify-center">
                                    <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Stone Bal</span>
                                    <div className="text-xs font-black text-slate-700">{effectiveLine.effectiveStoneBal.toFixed(3)}g</div>
                                </div>
                                <div className="flex-1 min-w-[100px] p-2 rounded-lg border bg-slate-50/50 flex flex-col justify-center">
                                    <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Plt Bal</span>
                                    <div className="text-xs font-black text-slate-700">{(effectiveLine.effectivePlatinumBal || 0).toFixed(3)}g</div>
                                </div>
                                <div className="flex-1 min-w-[100px] p-2 rounded-lg flex flex-col justify-center" style={{ backgroundColor: `${theme.primaryColor}08`, borderColor: `${theme.primaryColor}25`, border: '1px solid' }}>
                                    <span className="text-[8px] font-black uppercase tracking-widest" style={{ color: theme.primaryColor, opacity: 0.7 }}>Net Bal</span>
                                    <div className="text-xs font-black" style={{ color: theme.primaryColor }}>{effectiveLine.effectiveNetBal.toFixed(3)}g</div>
                                </div>
                                <div className="flex-1 min-w-[80px] p-2 rounded-lg flex flex-col justify-center items-center" style={{ backgroundColor: `${theme.secondaryColor || theme.primaryColor}12`, borderColor: `${theme.secondaryColor || theme.primaryColor}30`, border: '1px solid' }}>
                                    <span className="text-[8px] font-black uppercase tracking-widest" style={{ color: theme.secondaryColor || theme.primaryColor, opacity: 0.6 }}>LEFT</span>
                                    <div className="text-xs font-black" style={{ color: theme.secondaryColor || theme.primaryColor }}>{effectiveLine.effectiveQtyBal} PCS</div>
                                </div>
                            </>
                        ) : (
                            <div className="flex-1 text-center py-2 border border-dashed border-slate-200 rounded-lg">
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest italic">Select a line item below to see stock balances</span>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-12 gap-6">

                {/* Entry Section (Left Panel) */}
                <div className={`col-span-12 lg:col-span-4 space-y-4 ${isModuleFullscreen ? 'max-h-[calc(100vh-160px)] overflow-y-auto pr-2 thin-scrollbar pb-20' : ''}`}>
                    <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                        <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-6 border-b pb-3 flex items-center gap-2">
                            <FiPlus className="text-primary" /> Product Information
                        </h2>

                        <div className="space-y-4 font-medium">
                            <div>
                                <label className="text-[10px] text-slate-400 font-bold uppercase tracking-widest block mb-1.5 flex justify-between items-center pl-1">
                                    Product Name
                                </label>
                                <SearchableSelect
                                    options={masterProducts
                                        .filter(p => {
                                            // Handle case where category might be linked by name or ID
                                            const categoryIdMatch = entry.categoryId && (p.categoryId == entry.categoryId);
                                            const categoryNameMatch = entry.category && (p.category?.name === entry.category);
                                            
                                            // If we have any category filter from the purchase line, apply it strictly
                                            if (entry.categoryId || entry.category) {
                                                return categoryIdMatch || categoryNameMatch;
                                            }
                                            return true;
                                        })
                                        .map(p => ({
                                            value: p.id, label: p.name, code: p.barcode, purity: p.purity, category: p.category?.name
                                        }))}
                                    value={entry.productId}
                                    onChange={(val) => {
                                        const p = masterProducts.find(x => x.id === val);
                                        if (p) {
                                            const category = p.category?.name || 'Uncategorized';
                                            const purity = p.purity || '-';
                                            setEntry({
                                                ...entry,
                                                productName: p.name,
                                                productId: p.id,
                                                productCode: p.barcode || '',
                                                category,
                                                categoryId: p.categoryId,
                                                labelTemplateId: p.category?.labelTemplateId || entry.labelTemplateId,
                                                purity
                                            });
                                            generateBarcodeNumber(category, purity);
                                        }
                                    }}
                                    placeholder="Select Product"
                                    className="h-10 border-slate-200 text-sm font-bold shadow-sm rounded-xl"
                                />
                            </div>

                            <div className="grid grid-cols-1 gap-3">
                                <div>
                                    <div className="flex justify-between items-center mb-1 pl-1">
                                        <label className="text-[10px] text-slate-400 font-bold uppercase tracking-widest block">Design Code</label>
                                        {entry.designId && (
                                            <button
                                                onClick={() => setShowModelCard(!showModelCard)}
                                                className={`flex items-center gap-1 text-[9px] font-bold uppercase tracking-tighter transition-colors ${showModelCard ? 'text-primary' : 'text-slate-400'}`}
                                            >
                                                {showModelCard ? <FiEyeOff size={10} /> : <FiEye size={10} />}
                                                {showModelCard ? 'Hide Details' : 'Show Details'}
                                            </button>
                                        )}
                                    </div>
                                    <SearchableSelect
                                    options={designs
                                        .filter(d => {
                                            // Handle case where category might be linked by name or ID
                                            const categoryIdMatch = entry.categoryId && (d.categoryId == entry.categoryId);
                                            const categoryNameMatch = entry.category && (d.category?.name === entry.category);
                                            
                                            // If we have any category filter from the purchase line, apply it strictly
                                            if (entry.categoryId || entry.category) {
                                                return categoryIdMatch || categoryNameMatch;
                                            }
                                            return true;
                                        })
                                        .map(d => ({ value: d.id, label: d.name }))}
                                        value={entry.designId}
                                        onChange={(val) => {
                                            const d = designs.find(x => x.id === val);
                                            setEntry({
                                                ...entry,
                                                designId: val,
                                                designCode: d?.name || '',
                                                touch: selectedLine ? entry.touch : (d?.touchPercent || ''),
                                                touchCode: d?.touchCode || entry.touchCode || '',
                                                mcPercent: d?.makingChargePercent || 0,
                                                mcPerGram: d?.makingChargePerGram || 0,
                                                pieceRate: d?.makingChargeFixed || 0,
                                                mrp: d?.mrpRate || 0,
                                                isMrpTaxInclusive: d?.isMrpTaxInclusive !== undefined ? d?.isMrpTaxInclusive : true,
                                                categoryId: d?.categoryId || entry.categoryId,
                                                category: d?.category?.name || entry.category,
                                                labelTemplateId: d?.category?.labelTemplateId || entry.labelTemplateId
                                            });
                                        }}
                                        className="h-10 text-sm font-bold shadow-sm rounded-xl"
                                    />
                                    {entry.designId && showModelCard && (
                                        <ModelCard
                                            model={designs.find(d => d.id === entry.designId)}
                                            onClear={() => setEntry({ ...entry, designId: '', designCode: '', touch: selectedLine ? entry.touch : '', touchCode: selectedLine ? entry.touchCode : '' })}
                                        />
                                    )}
                                </div>
                            </div>

                            <div className="grid grid-cols-3 gap-3">
                                <div>
                                    <label className="text-[10px] text-slate-400 font-bold uppercase tracking-widest block mb-1 pl-1">Base Touch</label>
                                    <input
                                        type="number"
                                        step="0.001"
                                        className="w-full h-10 px-3 border border-slate-200 bg-slate-50 text-slate-500 rounded-xl text-sm font-bold outline-none shadow-sm transition-all cursor-not-allowed"
                                        value={entry.baseTouch || ''}
                                        readOnly
                                        placeholder="0.000"
                                    />
                                </div>
                                <div>
                                    <label className="text-[10px] text-slate-400 font-bold uppercase tracking-widest block mb-1 pl-1">Touch (Entered)</label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        placeholder="91.60"
                                        className="w-full h-10 px-3 border border-slate-200 rounded-xl text-sm font-bold focus:ring-2 focus:ring-primary/10 focus:border-primary outline-none shadow-sm transition-all"
                                        value={entry.touch}
                                        onChange={e => {
                                            const val = e.target.value;
                                            let code = '';
                                            if (val && !isNaN(val)) {
                                                const num = parseFloat(val);
                                                code = `#0${(num * 10).toFixed(0)}00`;
                                            }
                                            setEntry({
                                                ...entry,
                                                touch: val,
                                                touchCode: code
                                            });
                                        }}
                                    />
                                </div>
                                <div>
                                    <label className="text-[10px] text-slate-400 font-bold uppercase tracking-widest block mb-1 pl-1">Touch Code</label>
                                    <input
                                        type="text"
                                        readOnly
                                        placeholder="Auto-generated"
                                        className="w-full h-10 px-3 border border-slate-200 bg-slate-50 text-slate-500 rounded-xl text-sm font-bold outline-none shadow-sm transition-all cursor-not-allowed"
                                        value={entry.touchCode}
                                    />
                                </div>
                            </div>

                            <div className="p-3.5 bg-slate-50/50 rounded-xl border border-slate-100 space-y-3 mt-2 shadow-[inset_0_1px_2px_rgba(0,0,0,0.02)]">
                                <div className="flex justify-between items-center mb-1">
                                    <h3 className="text-[9px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                                        <TbMoneybag style={{ color: theme.primaryColor }} size={12} /> Pricing Details
                                    </h3>
                                    <button
                                        onClick={() => setShowPricingSection(!showPricingSection)}
                                        className="p-1 hover:bg-slate-200/50 rounded transition-colors text-slate-400"
                                    >
                                        {showPricingSection ? <FiChevronUp size={14} /> : <FiChevronDown size={14} />}
                                    </button>
                                </div>
                                {showPricingSection && (
                                    <div className="grid grid-cols-2 gap-3">
                                        <div>
                                            <label className="text-[9px] text-slate-400 font-bold uppercase tracking-widest block mb-1 pl-1">MC %</label>
                                            <div className="relative">
                                                <input
                                                    type="number"
                                                    step="0.01"
                                                    placeholder="0.00"
                                                    className="w-full h-9 pl-3 pr-6 border border-slate-200 rounded-lg text-xs font-bold focus:ring-2 focus:ring-primary/10 focus:border-primary outline-none shadow-sm transition-all"
                                                    value={entry.mcPercent}
                                                    onChange={e => setEntry({ ...entry, mcPercent: e.target.value, mcPerGram: 0, pieceRate: 0 })}
                                                />
                                                <div className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-300">%</div>
                                            </div>
                                        </div>
                                        <div>
                                            <label className="text-[9px] text-slate-400 font-bold uppercase tracking-widest block mb-1 pl-1">MC / Gram</label>
                                            <div className="relative">
                                                <input
                                                    type="number"
                                                    step="0.01"
                                                    placeholder="0.00"
                                                    className="w-full h-9 pl-3 pr-6 border border-slate-200 rounded-lg text-xs font-bold focus:ring-2 focus:ring-primary/10 focus:border-primary outline-none shadow-sm transition-all"
                                                    value={entry.mcPerGram}
                                                    onChange={e => setEntry({ ...entry, mcPerGram: e.target.value, mcPercent: 0, pieceRate: 0 })}
                                                />
                                                <div className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-300">/g</div>
                                            </div>
                                        </div>
                                        <div>
                                            <label className="text-[9px] text-slate-400 font-bold uppercase tracking-widest block mb-1 pl-1">Piece Rate</label>
                                            <div className="relative">
                                                <input
                                                    type="number"
                                                    placeholder="0.00"
                                                    className="w-full h-9 pl-6 pr-3 border border-slate-200 rounded-lg text-xs font-bold focus:ring-2 focus:ring-primary/10 focus:border-primary outline-none shadow-sm transition-all"
                                                    value={entry.pieceRate}
                                                    onChange={e => setEntry({ ...entry, pieceRate: e.target.value, mcPercent: 0, mcPerGram: 0 })}
                                                />
                                                <div className="absolute left-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-300">₹</div>
                                            </div>
                                        </div>
                                        <div>
                                            <div className="flex justify-between items-center mb-1 pl-1">
                                                <label className="text-[9px] text-slate-400 font-bold uppercase tracking-widest block">MRP Details</label>
                                                <div className="flex items-center gap-1 bg-slate-200/50 p-0.5 rounded-lg border border-slate-200 shadow-[inset_0_1px_2px_rgba(0,0,0,0.05)]">
                                                    <button
                                                        onClick={() => setEntry({ ...entry, isMrpTaxInclusive: true })}
                                                        className={`px-1.5 py-0.5 rounded-md text-[7px] font-black uppercase transition-all ${entry.isMrpTaxInclusive ? 'bg-emerald-500 text-white shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
                                                    >
                                                        INC
                                                    </button>
                                                    <button
                                                        onClick={() => setEntry({ ...entry, isMrpTaxInclusive: false })}
                                                        className={`px-1.5 py-0.5 rounded-md text-[7px] font-black uppercase transition-all ${!entry.isMrpTaxInclusive ? 'bg-rose-500 text-white shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
                                                    >
                                                        EXC
                                                    </button>
                                                </div>
                                            </div>
                                            <div className="relative">
                                                <input
                                                    type="number"
                                                    placeholder="0.00"
                                                    className="w-full h-9 pl-6 pr-3 border border-slate-200 rounded-lg text-xs font-bold focus:ring-2 focus:ring-primary/10 focus:border-primary outline-none shadow-sm transition-all"
                                                    value={entry.mrp}
                                                    onChange={e => setEntry({ ...entry, mrp: e.target.value })}
                                                />
                                                <div className="absolute left-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-300">₹</div>
                                            </div>
                                        </div>
                                        <div className="col-span-2">
                                            <label className="text-[9px] text-slate-400 font-bold uppercase tracking-widest block mb-1 pl-1">Price Spec</label>
                                            <input
                                                type="text"
                                                placeholder="Price Specification (e.g. Special Offer)"
                                                className="w-full h-9 px-3 border border-slate-200 rounded-lg text-xs font-bold focus:ring-2 focus:ring-primary/10 focus:border-primary outline-none shadow-sm transition-all"
                                                value={entry.priceSpec}
                                                onChange={e => setEntry({ ...entry, priceSpec: e.target.value })}
                                            />
                                        </div>

                                    </div>
                                )}
                            </div>

                            <div className="p-3.5 bg-slate-50/50 rounded-xl border border-slate-100 space-y-3 mt-2 shadow-[inset_0_1px_2px_rgba(0,0,0,0.02)]">
                                <div className="flex justify-between items-center mb-2">
                                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Weight Data Entry</span>
                                    <div className="flex gap-2 items-center">
                                        {effectiveLine && (
                                            <div className="flex gap-1.5">
                                                <span className="text-[8px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-100 shadow-sm flex items-center gap-1 whitespace-nowrap">
                                                    <div className="w-1 h-1 rounded-full bg-blue-400" />
                                                    BAL G: {effectiveLine.effectiveGrossBal.toFixed(3)}
                                                </span>
                                                <span className="text-[8px] font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-100 shadow-sm flex items-center gap-1 whitespace-nowrap">
                                                    <div className="w-1 h-1 rounded-full bg-amber-400" />
                                                    BAL S: {effectiveLine.effectiveStoneBal.toFixed(3)}
                                                </span>
                                            </div>
                                        )}
                                        {scaleSettings && scale.isSupported && (
                                            <button
                                                onClick={() => setShowScaleModal(true)}
                                                className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-[9px] font-bold uppercase tracking-widest transition-all active:scale-95 shadow-sm ${scale.isConnected ? 'bg-emerald-50 border-emerald-200 text-emerald-600' : 'hover:shadow-md'}`}
                                                style={scale.isConnected ? {} : { backgroundColor: `${theme.primaryColor}1a`, color: theme.primaryColor, borderColor: `${theme.primaryColor}33` }}
                                                title={scale.isConnected ? 'Manage Scale Connection' : 'Connect Weighing Scale'}
                                            >
                                                <FiActivity size={10} className={scale.isConnected && !scale.isStable ? 'animate-pulse' : ''} />
                                                <div className={`w-1 h-1 rounded-full ${scale.isConnected ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'}`} />
                                                {scale.isConnected ? 'Scale On' : 'Connect Scale'}
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {/* Live scale reading bar */}
                                {scale.isConnected && (
                                    <div className="flex items-center gap-2 px-3 py-2 bg-emerald-50 rounded-lg border border-emerald-100">
                                        <FiActivity className={`text-emerald-500 ${!scale.isStable ? 'animate-pulse' : ''}`} size={14} />
                                        <span className="text-sm font-black text-slate-900 tabular-nums">
                                            {scale.currentWeight.toFixed(scaleSettings?.decimalPlaces || 3)}
                                        </span>
                                        <span className="text-[10px] font-bold text-slate-400">{scaleSettings?.weightUnit || 'g'}</span>
                                        <div className="flex-1" />
                                        {scale.isStable ? (
                                            <span className="text-[9px] font-bold text-emerald-600 uppercase tracking-wider">● Stable</span>
                                        ) : (
                                            <span className="text-[9px] font-bold text-amber-600 uppercase tracking-wider animate-pulse">◌ Measuring</span>
                                        )}
                                        {scaleSettings?.captureMode === 'button' && (
                                            <button
                                                onClick={captureWeight}
                                                className="px-2 py-1 bg-primary text-white rounded text-[9px] font-bold uppercase tracking-wider hover:shadow-md transition-all active:scale-95"
                                            >
                                                Capture
                                            </button>
                                        )}
                                    </div>
                                )}

                                {scale.error && (
                                    <div className="px-3 py-1.5 bg-rose-50 rounded-lg border border-rose-100 text-[10px] font-bold text-rose-600">
                                        {scale.error}
                                    </div>
                                )}

                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-5 items-end">
                                    <div>
                                        <label className="text-[10px] text-slate-500 font-bold uppercase tracking-widest block mb-1.5 pl-1">Gross WT</label>
                                        <div className="relative">
                                            <input
                                                ref={grossWeightRef}
                                                type="number"
                                                step="0.001"
                                                placeholder="0.000"
                                                className={`w-full h-10 px-3 border rounded-xl text-sm font-black focus:ring-2 focus:ring-primary/10 focus:border-primary outline-none shadow-sm transition-all ${scale.isConnected && scaleSettings?.autoFillField === 'grossWeight' ? 'border-emerald-300 bg-emerald-50/30' : 'border-slate-200'}`}
                                                value={entry.grossWeight}
                                                onChange={e => setEntry({ ...entry, grossWeight: e.target.value })}
                                                onKeyDown={e => e.key === 'Enter' && addBarcodeDraft()}
                                            />
                                            {scale.isConnected && (
                                                <button onClick={captureWeight} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-300 hover:text-primary transition-colors"><FiActivity size={10} /></button>
                                            )}
                                        </div>
                                    </div>
                                    <div>
                                        <label className="text-[10px] text-slate-500 font-bold uppercase tracking-widest block mb-1.5 pl-1">Stone WT</label>
                                        <div className="relative">
                                            <input
                                                type="number"
                                                step="0.001"
                                                placeholder="0.000"
                                                className="w-full h-10 px-3 border border-slate-200 rounded-xl text-sm font-black focus:ring-2 focus:ring-primary/10 focus:border-primary outline-none shadow-sm transition-all"
                                                value={entry.stoneWeight}
                                                onChange={e => setEntry({ ...entry, stoneWeight: e.target.value })}
                                                onKeyDown={e => e.key === 'Enter' && addBarcodeDraft()}
                                            />
                                            {entry.productId && (
                                                <button className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-300 hover:text-primary transition-colors" onClick={() => setShowStoneModal(true)}><FiPlus size={10} /></button>
                                            )}
                                        </div>
                                    </div>
                                    <div>
                                        <label className="text-[10px] text-slate-500 font-bold uppercase tracking-widest block mb-1.5 pl-1">Stone CHG</label>
                                        <div className="relative">
                                            <input 
                                                type="number" 
                                                step="0.01" 
                                                placeholder="0.00" 
                                                className="w-full h-10 px-3 border border-slate-200 rounded-xl text-sm font-black focus:ring-2 focus:ring-primary/10 focus:border-primary outline-none shadow-sm transition-all" 
                                                value={entry.stoneCharge} 
                                                onChange={e => setEntry({ ...entry, stoneCharge: e.target.value })} 
                                                onKeyDown={e => e.key === 'Enter' && addBarcodeDraft()}
                                            />
                                            <div className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-300">₹</div>
                                        </div>
                                    </div>
                                    <div>
                                        <label className="text-[10px] text-slate-500 font-bold uppercase tracking-widest block mb-1.5 pl-1">PLT WT</label>
                                        <div className="relative">
                                            <input
                                                type="number"
                                                step="0.001"
                                                placeholder="0.000"
                                                className="w-full h-10 px-3 border border-slate-200 rounded-xl text-sm font-black focus:ring-2 focus:ring-primary/10 focus:border-primary outline-none shadow-sm transition-all"
                                                value={entry.platinumWeight}
                                                onChange={e => setEntry({ ...entry, platinumWeight: e.target.value })}
                                                onKeyDown={e => e.key === 'Enter' && addBarcodeDraft()}
                                            />
                                            <button className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-300 hover:text-primary transition-colors" onClick={() => setShowPlatinumModal(true)}><FiPlus size={10} /></button>
                                        </div>
                                    </div>
                                    <div>
                                        <label className="text-[10px] text-slate-500 font-bold uppercase tracking-widest block mb-1.5 pl-1">HM CHG</label>
                                        <div className="relative">
                                            <input
                                                type="number"
                                                step="1"
                                                placeholder="0"
                                                className="w-full h-10 px-3 border border-slate-200 rounded-xl text-sm font-black focus:ring-2 focus:ring-primary/10 focus:border-primary outline-none shadow-sm transition-all"
                                                value={entry.hmCharge}
                                                onChange={e => setEntry({ ...entry, hmCharge: e.target.value })}
                                                onKeyDown={e => e.key === 'Enter' && addBarcodeDraft()}
                                            />
                                            <div className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-300">₹</div>
                                        </div>
                                    </div>
                                    <div>
                                        <label className="text-[10px] text-slate-500 font-bold uppercase tracking-widest block mb-1.5 pl-1">CERT CHG</label>
                                        <div className="relative">
                                            <input
                                                type="number"
                                                step="1"
                                                placeholder="0"
                                                className="w-full h-10 px-3 border border-slate-200 rounded-xl text-sm font-black focus:ring-2 focus:ring-primary/10 focus:border-primary outline-none shadow-sm transition-all"
                                                value={entry.certificationCharge}
                                                onChange={e => setEntry({ ...entry, certificationCharge: e.target.value })}
                                                onKeyDown={e => e.key === 'Enter' && addBarcodeDraft()}
                                            />
                                            <div className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-300">₹</div>
                                        </div>
                                    </div>
                                </div>
                                <div className="flex items-center gap-1.5 pt-1">
                                    <div className="w-20 shrink-0">
                                        <label className="text-[8px] text-slate-400 font-black uppercase tracking-widest block mb-0.5 ml-1">Quantity</label>
                                        <div className="relative">
                                            <input
                                                type="number"
                                                className={`w-full h-10 px-2.5 border rounded-xl text-xs font-black focus:ring-2 focus:ring-primary/10 focus:border-primary outline-none shadow-sm transition-all ${!entry.hasBarcode ? 'border-primary/30 bg-white' : 'border-slate-100 bg-slate-50 text-slate-400'}`}
                                                value={entry.quantity}
                                                onChange={e => setEntry({ ...entry, quantity: parseInt(e.target.value) || 0 })}
                                                disabled={entry.hasBarcode}
                                            />
                                            {entry.hasBarcode && (
                                                <div className="absolute right-2 top-1/2 -translate-y-1/2">
                                                    <FiLock size={8} className="text-slate-300" />
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    <div className="flex items-end h-10 gap-1.5 flex-1">
                                        <button
                                            onClick={() => setShowStoneModal(true)}
                                            className="h-10 px-3 bg-slate-50 text-slate-600 rounded-xl hover:bg-slate-100 transition-all font-bold text-xs flex items-center justify-center gap-2 border border-slate-200 shadow-sm shrink-0"
                                            title="Manage Stones"
                                        >
                                            <FiHexagon size={14} className="text-slate-400" /> <span className="text-[11px]">{entry.stones?.length || 0}</span>
                                        </button>
                                        <button
                                            onClick={() => setShowPlatinumModal(true)}
                                            className="h-10 px-3 bg-slate-50 text-slate-600 rounded-xl hover:bg-slate-100 transition-all font-bold text-xs flex items-center justify-center gap-2 border border-slate-200 shadow-sm shrink-0"
                                            title="Manage Platinum"
                                        >
                                            <div className="w-4 h-4 rounded-full border-2 border-slate-300 flex items-center justify-center text-[8px] font-black text-slate-400">P</div> <span className="text-[11px]">{entry.platinum?.length || 0}</span>
                                        </button>
                                        <div className="flex-1 px-4 h-10 flex items-center justify-between text-white font-black rounded-xl text-sm shadow-md transition-all hover:brightness-110" style={{ backgroundColor: theme.primaryColor, boxShadow: `0 4px 12px ${theme.primaryColor}30` }}>
                                            <span className="text-[9px] opacity-70 uppercase tracking-widest font-black">Net</span>
                                            <div className="flex items-baseline gap-1">
                                                <span className="text-base tracking-tight">{parseFloat(entry.netWeight || 0).toFixed(3)}</span>
                                                <span className="text-[8px] opacity-60 font-black">G</span>
                                            </div>
                                        </div>
                                        <button 
                                            onClick={addBarcodeDraft} 
                                            className="h-10 w-12 bg-slate-900 text-white rounded-xl hover:bg-black transition-all shadow-lg active:scale-95 flex items-center justify-center shrink-0"
                                            title="Add Barcode"
                                        >
                                            <FiPlus size={22} />
                                        </button>
                                    </div>
                                </div>
                            </div>


                            <div className="pt-3 border-t border-dashed border-slate-200 space-y-3 mt-1">
                                <div className="flex items-center justify-between">
                                    <label className="flex items-center h-4 cursor-pointer">
                                        <input type="checkbox" className="hidden" checked={entry.isManual} onChange={e => setEntry({ ...entry, isManual: e.target.checked })} />
                                        <div className="w-8 h-4 rounded-full relative transition-all" style={{ backgroundColor: entry.isManual ? theme.primaryColor : '#e2e8f0' }}>
                                            <div className={`absolute top-1 w-2 h-2 bg-white rounded-full transition-all ${entry.isManual ? 'left-5' : 'left-1'}`} />
                                        </div>
                                        <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest ml-2">Manual SKU Number</span>
                                    </label>
                                    {!entry.isManual && (
                                        <span onClick={() => generateBarcodeNumber(entry.productCode, entry.category, entry.purity)}
                                            className="text-[9px] font-bold cursor-pointer hover:underline uppercase tracking-wider" style={{ color: theme.primaryColor }}>Regenerate Sequence</span>
                                    )}
                                </div>
                                <div className="relative group">
                                    <input
                                        disabled={!entry.isManual}
                                        className="w-full h-11 pl-4 pr-12 border-2 border-slate-100 bg-white rounded-xl text-lg font-black text-slate-900 focus:border-primary outline-none tracking-[0.1em] shadow-sm transition-all group-hover:border-slate-200"
                                        value={entry.barcodeNo}
                                        onChange={e => setEntry({ ...entry, barcodeNo: e.target.value })}
                                        placeholder="G0126XXXXX"
                                    />
                                    {!entry.isManual && (
                                        <button className="absolute right-1 top-1 h-9 w-9 flex items-center justify-center bg-slate-50 text-slate-400 hover:text-primary transition-colors rounded-lg" onClick={() => generateBarcodeNumber(entry.productCode, entry.category, entry.purity)}>
                                            <FiRefreshCw size={14} className="hover:rotate-180 transition-transform duration-500" />
                                        </button>
                                    )}
                                </div>
                            </div>

                            <div className="flex gap-2 mt-6">
                                <button
                                    className={`flex-1 py-3.5 text-white font-bold text-xs uppercase tracking-widest rounded-xl shadow-lg transition-all active:scale-[0.98] flex items-center justify-center gap-2 ${editingId ? 'bg-emerald-600 shadow-emerald-200' : 'shadow-primary/25 hover:opacity-90'}`}
                                    onClick={addBarcodeDraft}
                                    style={!editingId ? { backgroundColor: theme.primaryColor } : {}}
                                >
                                    {editingId ? <FiSave size={16} /> : <FiPlus size={16} />}
                                    {editingId ? 'Update Piece Data' : 'Generate Piece Barcode'}
                                </button>
                                {editingId && (
                                    <button
                                        onClick={cancelEdit}
                                        className="px-4 py-3.5 border-2 border-slate-100 text-slate-400 font-bold text-xs uppercase tracking-widest rounded-xl hover:bg-slate-50 transition-all"
                                    >
                                        Cancel
                                    </button>
                                )}
                            </div>
                        </div>
                        {/* Stone Modal */}
                        {(() => {
                            const sessionUsedStones = (generatedBarcodes || [])
                                .filter(b => b.tempLineId === selectedLine?.id && b.id !== editingId)
                                .reduce((acc, b) => {
                                    (b.stones || []).forEach(s => {
                                        const existing = acc.find(x => x.stoneId == s.stoneId);
                                        if (existing) {
                                            existing.pieces += (parseInt(s.pieces) || 0);
                                            existing.weight += (parseFloat(s.weight) || 0);
                                        } else {
                                            acc.push({ stoneId: s.stoneId, pieces: parseInt(s.pieces) || 0, weight: parseFloat(s.weight) || 0 });
                                        }
                                    });
                                    return acc;
                                }, []);

                            return (
                                <StoneSplitupModal
                                    isOpen={showStoneModal || !!viewingStones}
                                    isReadOnly={!!viewingStones}
                                    onClose={() => {
                                        setShowStoneModal(false);
                                        setViewingStones(null);
                                    }}
                                    initialStones={viewingStones || entry.stones}
                                    purchaseStones={selectedLine?.stones || []}
                                    sessionUsedStones={sessionUsedStones}
                                    onSave={(stones, totalWt, totalVal, totalBVal) => {
                                        setEntry(prev => ({
                                            ...prev,
                                            stones: stones,
                                            stoneWeight: totalWt,
                                            stoneCharge: totalVal, // Purchase Cost
                                            barcodeStoneValue: totalBVal, // Barcoding Value
                                            netWeight: (parseFloat(prev.grossWeight) || 0) - totalWt - (parseFloat(prev.otherWeight) || 0)
                                        }));
                                    }}
                                />
                            );
                        })()}
                        {/* Platinum Modal */}
                        <PlatinumSplitupModal
                            isOpen={showPlatinumModal || !!viewingPlatinum}
                            isReadOnly={!!viewingPlatinum}
                            onClose={() => {
                                setShowPlatinumModal(false);
                                setViewingPlatinum(null);
                            }}
                            initialPlatinum={viewingPlatinum || entry.platinum}
                            defaultRate={metalPrices.find(m => m.purity?.toUpperCase().includes('PLATINUM') || m.purity?.toUpperCase() === 'PT950')?.rate || 0}
                            onSave={(plt, totalWt, totalVal) => {
                                setEntry(prev => {
                                    const gross = parseFloat(prev.grossWeight) || 0;
                                    const stone = parseFloat(prev.stoneWeight) || 0;
                                    const other = parseFloat(prev.otherWeight) || 0;
                                    const net = gross - stone - other - totalWt;
                                    return {
                                        ...prev,
                                        platinum: plt,
                                        platinumWeight: totalWt,
                                        netWeight: net
                                    };
                                });
                            }}
                        />
                    </div>
                </div>

                {/* Purchase Lines & Generated Barcodes (Right Panels) */}
                <div className="col-span-12 lg:col-span-8 space-y-6">

                    {/* Top Grid: Purchase Lines */}
                    <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                        <div className="px-4 py-2 border-b border-slate-100 flex justify-between items-center">
                            <h2 className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-2">
                                <FiSearch className="text-primary" size={13} /> Select Purchase Line
                            </h2>
                            <span className="text-[9px] font-semibold text-slate-400 uppercase tracking-widest">ELIGIBLE ITEMS ONLY</span>
                        </div>
                        <div className="overflow-x-auto max-h-[180px]">
                            <table className="w-full text-left">
                                <thead className="bg-slate-50 sticky top-0 z-10 border-b border-slate-200">
                                    <tr>
                                        <th className="px-3 py-2 text-[9px] font-bold text-slate-500 uppercase tracking-wider">Item</th>
                                        <th className="px-3 py-2 text-[9px] font-bold text-slate-500 uppercase tracking-wider text-right">Gross</th>
                                        <th className="px-3 py-2 text-[9px] font-bold text-slate-500 uppercase tracking-wider text-right">Stone</th>
                                        <th className="px-3 py-2 text-[9px] font-bold text-slate-500 uppercase tracking-wider text-right">Plt</th>
                                        <th className="px-3 py-2 text-[9px] font-bold text-slate-500 uppercase tracking-wider text-right">Net</th>
                                        <th className="px-3 py-2 text-[9px] font-bold text-slate-500 uppercase tracking-wider text-right">Bal Net</th>
                                        <th className="px-3 py-2 text-[9px] font-bold text-slate-500 uppercase tracking-wider text-right">Qty</th>
                                        <th className="px-3 py-2 text-[9px] font-bold text-slate-500 uppercase tracking-wider text-center w-20">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-50">
                                    {purchaseLines.filter(line => {
                                        const eff = getEffectiveLine(line);
                                        return eff.effectiveNetBal > 0.0001 || selectedLine?.id === line.id;
                                    }).length > 0 ? (
                                        purchaseLines.filter(line => {
                                            const eff = getEffectiveLine(line);
                                            return eff.effectiveNetBal > 0.0001 || selectedLine?.id === line.id;
                                        }).map((line) => {
                                            const eff = getEffectiveLine(line);
                                            const isLocked = !!line.lockedBy;
                                            const isSelected = selectedLine?.id === line.id;

                                            return (
                                                <tr key={line.id}
                                                    onClick={() => !isSelected && selectLine(line)}
                                                    className={`transition-colors cursor-pointer ${isSelected ? 'border-l-2' : 'hover:bg-slate-50/80'} ${isLocked && !isSelected ? 'opacity-50' : ''}`}
                                                    style={{ backgroundColor: isSelected ? `${theme.primaryColor}08` : 'transparent', borderLeftColor: isSelected ? theme.primaryColor : 'transparent' }}>
                                                    <td className="px-3 py-1.5">
                                                        <div className="flex items-center gap-1.5">
                                                            <span className="font-semibold text-slate-800 text-[12px] truncate max-w-[180px]">{line.productName}</span>
                                                            <span className="text-[10px] text-slate-400 font-medium">{line.purity}</span>
                                                            {isLocked && !isSelected && <FiLock className="text-rose-400 shrink-0" size={10} />}
                                                        </div>
                                                    </td>
                                                    <td className="px-3 py-1.5 text-right text-[11px] font-medium text-slate-500 tabular-nums">{parseFloat(line.grossWeight || 0).toFixed(3)}</td>
                                                    <td className="px-3 py-1.5 text-right text-[11px] font-medium text-slate-400 tabular-nums">{parseFloat(line.stoneWeight || 0).toFixed(3)}</td>
                                                    <td className="px-3 py-1.5 text-right text-[11px] font-medium text-slate-400 tabular-nums">{parseFloat(line.platinumWeight || 0).toFixed(3)}</td>
                                                    <td className="px-3 py-1.5 text-right text-[11px] font-semibold text-slate-700 tabular-nums">{parseFloat(line.netWeight || 0).toFixed(3)}</td>
                                                    <td className="px-3 py-1.5 text-right text-[11px] font-bold tabular-nums" style={{ color: theme.primaryColor }}>{eff.effectiveNetBal.toFixed(3)}</td>
                                                    <td className={`px-3 py-1.5 text-right text-[11px] font-semibold tabular-nums ${eff.effectiveQtyBal === 0 ? 'text-slate-300' : 'text-slate-700'}`}>{eff.effectiveQtyBal}</td>
                                                    <td className="px-3 py-1.5 text-center">
                                                        <button
                                                            disabled={isLocked && !isSelected}
                                                            className={`h-6 w-14 rounded-full text-[9px] font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-1 ${isSelected ? 'text-white' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'} ${(isLocked && !isSelected) ? 'opacity-40 cursor-not-allowed' : ''}`}
                                                            style={isSelected ? { backgroundColor: theme.primaryColor } : {}}
                                                        >
                                                            {isSelected ? <FiCheckCircle size={10} /> : null}
                                                            {isSelected ? 'Active' : (isLocked ? 'Locked' : 'Select')}
                                                        </button>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    ) : (
                                        <tr><td colSpan={7} className="p-6 text-center text-xs text-slate-400 font-medium">No barcodable items found for this purchase.</td></tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Bottom Grid: Main Barcode Grid */}
                    <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                        <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/30">
                            <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                                <FiCheckCircle style={{ color: theme.primaryColor }} /> Generated Pieces
                            </h2>
                            <div className="flex gap-2.5">
                                <button 
                                    className="flex items-center gap-2 px-5 py-2.5 text-white rounded-xl hover:opacity-90 shadow-lg transition-all font-bold text-xs uppercase tracking-widest" 
                                    onClick={addToStock}
                                    style={{ backgroundColor: theme.primaryColor, boxShadow: `0 8px 20px ${theme.primaryColor}25` }}
                                >
                                    <FiSave size={16} /> Add to Stock
                                </button>
                                <button
                                    className={`flex items-center gap-2 px-5 py-2.5 rounded-xl transition-all font-bold text-xs uppercase tracking-widest ${selectedBarcodeIds.length > 0 ? 'text-white shadow-lg' : 'bg-white text-slate-400 border border-slate-200 cursor-not-allowed'}`}
                                    onClick={() => selectedBarcodeIds.length > 0 && setIsBatchPrintOpen(true)}
                                    disabled={selectedBarcodeIds.length === 0}
                                    style={selectedBarcodeIds.length > 0 ? { backgroundColor: theme.primaryColor, boxShadow: `0 8px 20px ${theme.primaryColor}25` } : {}}
                                >
                                    <FiPrinter size={16} /> Batch Print ({selectedBarcodeIds.length})
                                </button>
                            </div>
                        </div>
                        <div className={`overflow-x-auto ${isModuleFullscreen ? 'max-h-[calc(100vh-520px)] overflow-y-auto thin-scrollbar' : 'min-h-[350px]'}`}>
                            <table className="w-full text-left text-xs">
                                <thead className="bg-slate-50 sticky top-0 text-[10px] font-bold text-slate-500 border-b border-slate-100 whitespace-nowrap">
                                    <tr>
                                        <th className="px-3 py-2 w-10">
                                            <input
                                                type="checkbox"
                                                className="rounded-full border-slate-300 h-3.5 w-3.5 cursor-pointer"
                                                style={{ accentColor: theme.primaryColor, borderRadius: '50%' }}
                                                checked={generatedBarcodes.length > 0 && selectedBarcodeIds.length === generatedBarcodes.length}
                                                onChange={() => {
                                                    if (selectedBarcodeIds.length === generatedBarcodes.length) {
                                                        setSelectedBarcodeIds([]);
                                                    } else {
                                                        setSelectedBarcodeIds(generatedBarcodes.map(b => b.id));
                                                    }
                                                }}
                                            />
                                        </th>
                                        <th className="px-3 py-2">BARCODE No</th>
                                        <th className="px-3 py-2">PRODUCT</th>
                                        <th className="px-3 py-2 text-center">QTY</th>
                                        <th className="px-3 py-2 text-right">GROSS</th>
                                        <th className="px-3 py-2 text-right">STONE</th>
                                        <th className="px-3 py-2 text-right">NET WT</th>
                                        <th className="px-3 py-2 text-right">TOUCH</th>
                                        <th className="px-3 py-2 text-center">STATUS</th>
                                        <th className="px-3 py-2 text-center">ACTION</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {generatedBarcodes.length > 0 ? [...generatedBarcodes].reverse().map((b) => (
                                        <Fragment key={b.id}>
                                            <tr className="transition-all hover:bg-slate-50/50" style={{ backgroundColor: editingId === b.id ? `${theme.primaryColor}08` : (selectedBarcodeIds.includes(b.id) ? '#fffbeb' : 'transparent'), borderLeft: editingId === b.id ? `2px solid ${theme.primaryColor}` : 'none' }}>
                                                <td className="px-3 py-2">
                                                    <input
                                                        type="checkbox"
                                                        className="rounded-full border-slate-300 h-3.5 w-3.5 cursor-pointer appearance-none checked:bg-primary border-2"
                                                        style={{ accentColor: theme.primaryColor, borderRadius: '50%' }}
                                                        checked={selectedBarcodeIds.includes(b.id)}
                                                        onChange={() => {
                                                            if (selectedBarcodeIds.includes(b.id)) {
                                                                setSelectedBarcodeIds(selectedBarcodeIds.filter(id => id !== b.id));
                                                            } else {
                                                                setSelectedBarcodeIds([...selectedBarcodeIds, b.id]);
                                                            }
                                                        }}
                                                    />
                                                </td>
                                                <td className="px-3 py-2 font-bold text-slate-900 tracking-wider font-mono text-[10px]">{b.barcodeNo}</td>
                                                <td className="px-3 py-2 font-semibold text-slate-700 max-w-[200px] truncate leading-tight" title={b.productName}>{b.productName}</td>
                                                <td className="px-3 py-2 text-center font-bold text-slate-800">{b.quantity}</td>
                                                <td className="px-3 py-2 text-right font-medium text-slate-600">{parseFloat(b.grossWeight).toFixed(3)}</td>
                                                <td className="px-3 py-2 text-right font-medium text-slate-600">
                                                    <div className="flex items-center justify-end gap-1.5 group/wt">
                                                        {parseFloat(b.stoneWeight).toFixed(3)}
                                                        {b.stones && b.stones.length > 0 && (
                                                            <button
                                                                onClick={() => setViewingStones(b.stones)}
                                                                className="text-slate-300 hover:text-primary transition-colors"
                                                                title="View Stone Breakdown"
                                                            >
                                                                <FiInfo size={11} />
                                                            </button>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="px-3 py-2 text-right font-bold text-rose-600">{parseFloat(b.netWeight).toFixed(3)}</td>
                                                <td className="px-3 py-2 text-right">
                                                    <div className="text-[10px] font-bold text-slate-700">
                                                        {(() => {
                                                            const t = parseFloat(b.touch || 0);
                                                            return t > 100 ? (t / 10).toFixed(2) : t.toFixed(2);
                                                        })()}%
                                                    </div>
                                                </td>
                                                <td className="px-3 py-2 text-center">
                                                    <span className="px-1.5 py-0.5 bg-amber-50 text-amber-600 border border-amber-100 rounded text-[9px] font-bold uppercase tracking-wider">Draft</span>
                                                </td>
                                                <td className="px-3 py-2 text-center">
                                                    <div className="flex justify-center gap-1">
                                                        <button 
                                                            className={`p-1.5 rounded-lg transition-all ${expandedRows.has(b.id) ? 'bg-primary/20 text-primary' : 'text-slate-400 hover:text-primary hover:bg-primary/5'}`}
                                                            onClick={() => toggleRowExpansion(b.id)}
                                                            title="Toggle Details"
                                                        >
                                                            {expandedRows.has(b.id) ? <FiChevronUp size={14} /> : <FiChevronDown size={14} />}
                                                        </button>
                                                        <button className={`p-1.5 rounded-lg transition-all ${editingId === b.id ? 'text-white bg-primary shadow-md' : 'text-slate-400 hover:text-primary hover:bg-primary/5'}`} title="Edit Piece" onClick={() => handleEditDraft(b)}>
                                                            <FiEdit3 size={14} />
                                                        </button>
                                                        <button className="p-1.5 text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-all" title="Delete Piece" onClick={() => setGeneratedBarcodes(generatedBarcodes.filter(x => x.id !== b.id))}>
                                                            <FiTrash size={14} />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                            {expandedRows.has(b.id) && (
                                                <tr className="bg-slate-50/50">
                                                    <td colSpan={10} className="px-6 py-4">
                                                        <div className="grid grid-cols-4 gap-6 bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
                                                            <div>
                                                                <div className="text-[9px] text-slate-400 font-bold uppercase tracking-widest mb-2">Cost Breakdown</div>
                                                                <div className="space-y-1 text-xs">
                                                                    <div className="flex justify-between"><span>Metal Cost:</span> <span className="font-bold text-slate-700">₹{parseFloat(b.metalCost || 0).toLocaleString()}</span></div>
                                                                    <div className="flex justify-between"><span>Making Cost:</span> <span className="font-bold text-slate-700">₹{parseFloat(b.makingCost || 0).toLocaleString()}</span></div>
                                                                    {parseFloat(b.stoneCost || 0) > 0 && <div className="flex justify-between"><span>Stone Cost:</span> <span className="font-bold text-slate-700">₹{parseFloat(b.stoneCost).toLocaleString()}</span></div>}
                                                                    {parseFloat(b.platinumCost || 0) > 0 && <div className="flex justify-between"><span>Platinum Cost:</span> <span className="font-bold text-slate-700">₹{parseFloat(b.platinumCost).toLocaleString()}</span></div>}
                                                                    {parseFloat(b.otherCost || 0) > 0 && <div className="flex justify-between"><span>Other Cost:</span> <span className="font-bold text-slate-700">₹{parseFloat(b.otherCost).toLocaleString()}</span></div>}
                                                                </div>
                                                            </div>
                                                            <div className="border-l border-slate-100 pl-6">
                                                                <div className="text-[9px] text-slate-400 font-bold uppercase tracking-widest mb-2">Weights & Charges</div>
                                                                <div className="space-y-1 text-xs">
                                                                    <div className="flex justify-between"><span>PLT Wt:</span> <span className="font-bold text-slate-700">{parseFloat(b.platinumWeight || 0).toFixed(3)}g</span></div>
                                                                    <div className="flex justify-between"><span>Stone Charge:</span> <span className="font-bold text-slate-700">₹{parseFloat(b.barcodeStoneValue || 0).toLocaleString()}</span></div>
                                                                    <div className="flex justify-between"><span>Purity (Pure):</span> <span className="font-bold text-emerald-600">
                                                                        {(() => {
                                                                            const nw = parseFloat(b.netWeight || 0);
                                                                            const t = parseFloat(b.touch || 0);
                                                                            const pure = t > 100 ? (nw * (t / 1000)) : (nw * (t / 100));
                                                                            return pure.toFixed(3);
                                                                        })()}g
                                                                    </span></div>
                                                                </div>
                                                            </div>
                                                            <div className="border-l border-slate-100 pl-6">
                                                                <div className="text-[9px] text-slate-400 font-bold uppercase tracking-widest mb-2">Additional Charges</div>
                                                                <div className="space-y-3">
                                                                    <div className="flex items-center justify-between">
                                                                        <span className="text-xs text-slate-500">HM Charge:</span>
                                                                        <input
                                                                            type="number"
                                                                            className="w-20 h-8 px-2 border border-slate-200 rounded text-right font-bold text-xs focus:ring-2 focus:ring-primary/10 focus:border-primary outline-none"
                                                                            value={b.hmCharge}
                                                                            onChange={e => updateDraftField(b.id, 'hmCharge', e.target.value)}
                                                                        />
                                                                    </div>
                                                                    <div className="flex items-center justify-between">
                                                                        <span className="text-xs text-slate-500">Cert Charge:</span>
                                                                        <input
                                                                            type="number"
                                                                            className="w-20 h-8 px-2 border border-slate-200 rounded text-right font-bold text-xs focus:ring-2 focus:ring-primary/10 focus:border-primary outline-none"
                                                                            value={b.certificationCharge}
                                                                            onChange={e => updateDraftField(b.id, 'certificationCharge', e.target.value)}
                                                                        />
                                                                    </div>
                                                                </div>
                                                            </div>
                                                            <div className="border-l border-slate-100 pl-6 bg-slate-50/50 rounded-r-xl flex flex-col justify-center">
                                                                <div className="mb-2">
                                                                    <div className="text-[9px] text-slate-400 font-black uppercase tracking-widest mb-0.5">Total Cost</div>
                                                                    <div className="text-sm font-bold text-slate-700">₹{parseFloat(b.purchaseCost || 0).toLocaleString()}</div>
                                                                </div>
                                                                <div className="text-[9px] text-primary font-black uppercase tracking-widest mb-0.5">Grand Total</div>
                                                                <div className="text-xl font-black text-slate-800">₹{parseFloat(b.grandTotal || 0).toLocaleString()}</div>
                                                            </div>
                                                        </div>
                                                    </td>
                                                </tr>
                                            )}
                                        </Fragment>
                                    )) : (
                                        <tr><td colSpan={10} className="p-16 text-center text-slate-400 font-medium tracking-wide">No pieces generated yet. Select a purchase line to begin.</td></tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                        {generatedBarcodes.length > 0 && (
                            <div className="flex-none bg-white border-t border-slate-300 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.1)]">
                                <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between px-6 py-3 gap-6" style={{ backgroundColor: theme.primaryColor, color: 'white' }}>
                                    
                                    <div className="flex flex-wrap gap-3 items-center">
                                        {/* Physical Totals Group */}
                                        <div className="flex border border-white/20 rounded overflow-hidden h-10 shadow-inner bg-black/5">
                                            <div className="bg-white/10 px-3 flex items-center border-r border-white/10 text-[10px] font-black uppercase tracking-tighter text-white/70">Qty</div>
                                            <div className="px-4 flex items-center text-sm font-black font-mono">{generatedBarcodes.length}</div>
                                        </div>

                                        <div className="flex border border-white/20 rounded overflow-hidden h-10 shadow-inner bg-black/5">
                                            <div className="bg-white/10 px-3 flex items-center border-r border-white/10 text-[10px] font-black uppercase tracking-tighter text-white/70">Gross</div>
                                            <div className="px-4 flex items-center text-sm font-black font-mono">{generatedBarcodes.reduce((sum, b) => sum + (parseFloat(b.grossWeight) || 0), 0).toFixed(3)}g</div>
                                        </div>

                                        <div className="flex border border-white/20 rounded overflow-hidden h-10 shadow-inner bg-black/5">
                                            <div className="bg-white/10 px-3 flex items-center border-r border-white/10 text-[10px] font-black uppercase tracking-tighter text-white/70">Stone</div>
                                            <div className="px-4 flex items-center text-sm font-black font-mono">{generatedBarcodes.reduce((sum, b) => sum + (parseFloat(b.stoneWeight) || 0), 0).toFixed(3)}g</div>
                                        </div>

                                        <div className="flex border border-white/20 rounded overflow-hidden h-10 shadow-inner bg-black/5">
                                            <div className="bg-white/20 px-3 flex items-center border-r border-white/10 text-[10px] font-black uppercase tracking-tighter text-white">Net</div>
                                            <div className="px-4 flex items-center text-sm font-black font-mono">{generatedBarcodes.reduce((sum, b) => sum + (parseFloat(b.netWeight) || 0), 0).toFixed(3)}g</div>
                                        </div>

                                        {(() => {
                                            const totalCarat = generatedBarcodes.reduce((sum, b) => {
                                                const hasCarats = b.stones?.some(s => s.unit?.toLowerCase() === 'ct');
                                                return hasCarats ? sum + (parseFloat(b.stoneWeight) || 0) : sum;
                                            }, 0);
                                            return totalCarat > 0 ? (
                                                <div className="flex border border-white/20 rounded overflow-hidden h-10 shadow-inner bg-black/5">
                                                    <div className="bg-white/10 px-3 flex items-center border-r border-white/10 text-[10px] font-black uppercase tracking-tighter text-white/70">Stone</div>
                                                    <div className="px-4 flex items-center text-sm font-black font-mono">{totalCarat.toFixed(3)} ct</div>
                                                </div>
                                            ) : null;
                                        })()}


                                    </div>

                                    {/* Maturity Value Display (Standard ERP Element) */}
                                    <div className="flex flex-col items-end">
                                        <span className="text-[10px] font-black uppercase tracking-widest text-white/50 mb-1">Maturity Value [INR]</span>
                                        <div className="flex items-baseline gap-2">
                                            <span className="text-[14px] font-bold text-white/60">₹</span>
                                            <span className="text-3xl font-black text-white tabular-nums">
                                                {generatedBarcodes.reduce((sum, b) => sum + (parseFloat(b.grandTotal || b.purchaseCost) || 0), 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>

            </div>
            {/* Batch Print Modal */}
            <BatchPrintModal
                isOpen={isBatchPrintOpen}
                onClose={() => setIsBatchPrintOpen(false)}
                batchData={generatedBarcodes.filter(b => selectedBarcodeIds.includes(b.id))}
            />

            <ScaleConnectionModal
                isOpen={showScaleModal}
                onClose={() => setShowScaleModal(false)}
                scale={scale}
                settings={scaleSettings}
            />
        </div>
    );
}
