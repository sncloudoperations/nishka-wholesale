import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useTheme } from '../context/ThemeContext';
import { Resizable } from 'react-resizable';
import api from '@/lib/api';
import JewelleryPurchaseCalculationEngine from '../utils/jewelleryPurchaseCalculationEngine';
import StoneSplitupModal from '@/components/StoneSplitupModal';
import WholesalePurchaseReturnInvoice from '@/components/WholesalePurchaseReturnInvoice';
import { useReactToPrint } from 'react-to-print';
import { 
    FiPlus, FiTrash, FiSave, FiTruck, FiRefreshCw, FiPlusCircle, FiSearch, FiEye, 
    FiPrinter, FiCalendar, FiList, FiHexagon, FiChevronUp, FiChevronDown, FiTag,
    FiMaximize, FiMinimize, FiMoreVertical, FiLayout, FiMaximize2, FiMinimize2
} from 'react-icons/fi';
import { TbBarcode } from 'react-icons/tb';
import { FaLayerGroup, FaPlusSquare, FaCalculator, FaBarcode, FaBox, FaExpand, FaCompress } from 'react-icons/fa';
import { toast } from 'react-toastify';
import SearchableSelect from '@/components/SearchableSelect';
import TableSearchableSelect from '@/components/TableSearchableSelect';
import BulkItemModal from '@/components/pos/BulkItemModal';
import OtherChargesModal from '@/components/OtherChargesModal';
import useFullScreen from '@/hooks/useFullScreen';
import DatePicker from 'react-datepicker';
import "react-datepicker/dist/react-datepicker.css";

export default function WholesalePurchaseReturn() {
    const { theme } = useTheme();

    // Resizable Grid State
    const [rowHeight, setRowHeight] = useState('compact');
    const [colWidths, setColWidths] = useState({
        index: 40,
        category: 150,
        product: 250,
        barcode: 120,
        qty: 70,
        gross: 100,
        stone: 100,
        net: 100,
        touch: 90,
        pure: 100,
        rate: 110,
        makeAmt: 110,
        stValue: 110,
        tax: 80,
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

    const [products, setProducts] = useState([]);
    const [suppliers, setSuppliers] = useState([]);
    const [branches, setBranches] = useState([]);
    const [categories, setCategories] = useState([]);
    const [purchaseTypes, setPurchaseTypes] = useState([]);
    const [transactionTypes, setTransactionTypes] = useState([]);

    const [activeTab, setActiveTab] = useState('entry');
    const [returns, setReturns] = useState([]);
    const [selectedBranch, setSelectedBranch] = useState('');

    // Return Header State
    const [supplier, setSupplier] = useState('');
    const [returnDate, setReturnDate] = useState(theme.companyProfile?.billDate ? new Date(theme.companyProfile.billDate) : new Date());
    const [originalInvoiceNo, setOriginalInvoiceNo] = useState('');
    const [paymentMethod, setPaymentMethod] = useState('Note');
    const [costCenter, setCostCenter] = useState('');
    const [purchaseTypeId, setPurchaseTypeId] = useState('');
    const [transactionTypeId, setTransactionTypeId] = useState('');
    const [manualRoundOff, setManualRoundOff] = useState('');

    // Details Modal & Print
    const [selectedReturn, setSelectedReturn] = useState(null);
    const [showPrintInvoice, setShowPrintInvoice] = useState(false);
    const [activeDetailsTab, setActiveDetailsTab] = useState('items'); // 'items' | 'skus'
    const [expandedItems, setExpandedItems] = useState([]);
    const [skuSearch, setSkuSearch] = useState('');
    const [companyProfile, setCompanyProfile] = useState(null);
    const [invoiceSettings, setInvoiceSettings] = useState(null);
    const printRef = useRef();

    const handlePrint = useReactToPrint({
        content: () => printRef.current,
    });

    const [histSearch, setHistSearch] = useState('');
    const [histStartDate, setHistStartDate] = useState('');
    const [histEndDate, setHistEndDate] = useState('');

    // Barcode Scanner State
    const [scanCode, setScanCode] = useState('');
    const barcodeInputRef = useRef(null);
    const { isFullscreen, toggleFullScreen } = useFullScreen();
    const moduleRef = useRef(null);
    const isModuleFullscreen = isFullscreen && typeof document !== 'undefined' && document.fullscreenElement === moduleRef.current;
    const [showBulkItemModal, setShowBulkItemModal] = useState(false);
    const [otherCharges, setOtherCharges] = useState([]);
    const [showOtherChargesModal, setShowOtherChargesModal] = useState(false);
    const [aggregatedStock, setAggregatedStock] = useState([]);
    const [productOptions, setProductOptions] = useState([]);

    // Current Entry Row (Live Entry like POS)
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
        gstRate: 3,
        unitCost: '',
        barcodeNo: '',
        useTouchCalculation: true,
        makingChargePercent: '',
        makingChargePerGram: '',
        makingChargeFixed: '',
        mrpRate: '',
        isMrpTaxInclusive: true
    });

    // Rows
    const [rows, setRows] = useState([]);
    const [isStoneModalOpen, setIsStoneModalOpen] = useState(false);
    const [stoneIdx, setStoneIdx] = useState(null);
    // Manual Entry State (Fallback if no barcode)
    const [entry, setEntry] = useState(initialEntryState());

    function initialEntryState() {
        return {
            category: '', categoryId: '', productId: '', productName: '',
            quantity: 1, grossWeight: 0, stoneWeight: 0, netWeight: 0,
            purity: '92.000', pureWeight: 0,
            unitCost: 0,
            makingTotal: 0, stoneValue: 0,
            taxPercent: 3, taxAmount: 0, totalAmount: 0,
            barcodeId: null, barcodeNo: ''
        };
    }

    const [user, setUser] = useState(null);

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            const u = JSON.parse(storedUser);
            setUser(u);
            const isGlobal = u.role === 'admin' && !u.branchId;
            if (!isGlobal) {
                setSelectedBranch(u.branchId?.toString() || '');
                setCostCenter(u.branchName || 'Main');
            }
        }

        // Load Persisted State
        const savedState = localStorage.getItem('wholesalePurchaseReturnState');
        if (savedState) {
            try {
                const parsed = JSON.parse(savedState);
                if (parsed.supplier) setSupplier(parsed.supplier);
                if (parsed.returnDate) setReturnDate(new Date(parsed.returnDate));
                if (parsed.rows) setRows(parsed.rows);
                if (parsed.paymentMethod) setPaymentMethod(parsed.paymentMethod);
                if (parsed.costCenter) setCostCenter(parsed.costCenter);
                if (parsed.selectedBranch) setSelectedBranch(parsed.selectedBranch);
            } catch (e) {
                console.error("Failed to load persistence", e);
            }
        } else if (storedUser) {
            const u = JSON.parse(storedUser);
            if (u.role === 'admin' || u.branchType === 'HEAD_OFFICE') {
                setSelectedBranch(u.branchId?.toString() || '');
                setCostCenter(u.branchName || 'Main');
            }
        }

        if (storedUser) {
            const u = JSON.parse(storedUser);
            fetchData(u);
            // Fetch Company and Invoice Settings
            api.get('/company').then(res => setCompanyProfile(res.data)).catch(console.error);
            fetchInvoiceSettings(u);
        }

    }, []);

    const fetchInvoiceSettings = async (u) => {
        const branchId = u?.branchId;
        if (branchId) {
            try {
                const res = await api.get(`/branches/${branchId}`);
                setInvoiceSettings(res.data?.invoiceSettings);
            } catch (err) {
                console.error('Failed to fetch invoice settings', err);
            }
        }
    };

    // Save State on Change
    useEffect(() => {
        const stateToSave = {
            supplier,
            returnDate,
            rows,
            paymentMethod,
            costCenter,
            selectedBranch
        };
        localStorage.setItem('wholesalePurchaseReturnState', JSON.stringify(stateToSave));
    }, [supplier, returnDate, rows, paymentMethod, costCenter, selectedBranch]);

    const fetchData = async (user) => {
        try {
            const branchId = user.branchId;
            const [prodRes, supRes, branchRes, catRes, ptRes, ttRes] = await Promise.all([
                api.get('/products', { params: { branchId } }),
                api.get('/suppliers'),
                api.get('/branches'),
                api.get('/categories'),
                api.get('/purchase-types'),
                api.get('/transaction-types')
            ]);

            setProducts(prodRes.data);
            setSuppliers(supRes.data);
            setBranches(branchRes.data);
            setCategories(catRes.data);
            setPurchaseTypes(ptRes.data.filter(pt => pt.isActive));
            setTransactionTypes(ttRes.data.filter(tt => tt.isActive));

            const currentBranchId = user.branchId || branchRes.data[0]?.id;
            if (currentBranchId) {
                const b = branchRes.data.find(b => b.id.toString() === currentBranchId.toString());
                if (b && b.billDate) {
                    setReturnDate(new Date(b.billDate));
                }
                fetchStock(currentBranchId);
            }
        } catch (err) {
            console.error("Error fetching data", err);
            toast.error("Failed to load helper data");
        }
    };

    const fetchStock = async (branchId) => {
        try {
            const { data } = await api.get('/inventory/stock', { params: { branchId } });
            setAggregatedStock(data);
            
            // Map product options for BulkItemModal
            const options = products.map(p => ({
                id: p.id,
                productName: p.name,
                category: categories.find(c => c.id === p.categoryId)?.name || 'Unknown',
                model: p.productModels?.[0]?.name || '',
                stock: data.find(s => s.productId === p.id)?.quantity || 0,
                type: 'product',
                data: p
            }));
            setProductOptions(options);
        } catch (err) {
            console.error("Failed to fetch stock", err);
        }
    };

    const handleCurrentItemChange = (e) => {
        const { name, value } = e.target;
        setCurrentItem(prev => ({ ...prev, [name]: value }));
    };

    const liveItem = useMemo(() => {
        const gross = parseFloat(currentItem.grossWeight) || 0;
        const stone = parseFloat(currentItem.stoneWeight) || 0;
        const net = Math.max(0, gross - stone);
        const touch = parseFloat(currentItem.salesTouch || currentItem.productTouch) || 0;
        const pure = net * (touch / 100);
        
        // Simple calculation for return cost (usually metal + making + stone)
        const unitCost = parseFloat(currentItem.unitCost) || 0;
        const making = parseFloat(currentItem.makingCharge) || 0;
        const stoneVal = parseFloat(currentItem.stoneCharge) || 0;
        const taxable = unitCost + (making * net) + stoneVal;
        const tax = taxable * (currentItem.gstRate / 100);
        
        return {
            ...currentItem,
            netWeight: net.toFixed(3),
            pureWeight: pure.toFixed(3),
            taxAmount: tax,
            totalAmount: taxable + tax,
            grandTotal: taxable + tax
        };
    }, [currentItem]);

    const fetchHistory = async () => {
        try {
            const res = await api.get('/wholesale/purchase-return', { params: { branchId: selectedBranch === 'all' ? undefined : selectedBranch } });
            setReturns(res.data);
        } catch (err) {
            toast.error("Failed to fetch returns history");
        }
    };

    const filteredReturns = returns.filter(ret => {
        const matchSearch = (ret.supplier?.name || "").toLowerCase().includes(histSearch.toLowerCase()) ||
            (ret.returnNumber || "").toLowerCase().includes(histSearch.toLowerCase()) ||
            ret.id.toString().includes(histSearch);

        const rDate = new Date(ret.returnDate);
        const matchStart = histStartDate ? rDate >= new Date(histStartDate) : true;
        const matchEnd = histEndDate ? rDate <= new Date(new Date(histEndDate).setHours(23, 59, 59)) : true;

        return matchSearch && matchStart && matchEnd;
    });

    const historyTotals = filteredReturns.reduce((acc, ret) => {
        const items = ret.items || [];
        const pGross = items.reduce((s, i) => s + (parseFloat(i.grossWeight) || 0), 0);
        const pStoneWt = items.reduce((s, i) => s + (parseFloat(i.stoneWeight) || 0), 0);
        const pNet = items.reduce((s, i) => s + (parseFloat(i.netWeight) || 0), 0);
        const pMetalVal = items.reduce((s, i) => s + (parseFloat(i.metalAmount || i.unitCost) || 0), 0);
        const pMaking = items.reduce((s, i) => s + (parseFloat(i.makingAmount || i.makingCharges) || 0), 0);
        const pStoneAmt = items.reduce((s, i) => s + (parseFloat(i.stoneAmount || i.stoneValue) || 0), 0);
        const pTax = items.reduce((s, i) => s + (parseFloat(i.taxAmount) || 0), 0);
        const pTotal = parseFloat(ret.totalAmount) || 0;

        return {
            gross: acc.gross + pGross,
            stoneWt: acc.stoneWt + pStoneWt,
            net: acc.net + pNet,
            metalVal: acc.metalVal + pMetalVal,
            making: acc.making + pMaking,
            stoneAmt: acc.stoneAmt + pStoneAmt,
            tax: acc.tax + pTax,
            total: acc.total + pTotal
        };
    }, { gross: 0, stoneWt: 0, net: 0, metalVal: 0, making: 0, stoneAmt: 0, tax: 0, total: 0 });

    useEffect(() => {
        if (activeTab === 'history') fetchHistory();
    }, [activeTab, selectedBranch]);

    // Barcode Scan Handler
    const handleBarcodeScan = async (e) => {
        if (e.key === 'Enter' && scanCode) {
            e.preventDefault();
            try {
                const res = await api.get(`/barcodes/scan/${scanCode}`);
                const barcode = res.data;

                if (!barcode) { throw new Error('Barcode not found'); }
                if (barcode.status !== 'Approved') { // Must be in stock ('Approved') to return
                    toast.warning(`Barcode status is '${barcode.status}'. Only 'Approved' items can be returned.`);
                    return;
                }

                // Find product
                const product = products.find(p => p.id === barcode.productId);

                // Add to Grid directly
                const newRow = {
                    categoryId: product?.categoryId,
                    productId: barcode.productId,
                    productName: product?.name || 'Unknown',
                    quantity: 1,
                    grossWeight: parseFloat(barcode.grossWeight),
                    stoneWeight: parseFloat(barcode.stoneWeight),
                    netWeight: parseFloat(barcode.netWeight),
                    purity: barcode.touch || 92, // Use touch from barcode if avail
                    pureWeight: parseFloat(barcode.netWeight) * ((barcode.touch || 92) / 100),
                    unitCost: parseFloat(barcode.purchaseCost) || 0, // Original Cost
                    makingTotal: 0, // Default to 0 unless we store it in barcode or manual
                    stoneValue: parseFloat(barcode.stoneCharge) || 0,
                    taxPercent: product?.taxRate || 3,
                    taxAmount: 0, // Recalc below
                    totalAmount: 0, // Recalc below
                    barcodeId: barcode.id,
                    barcodeNo: barcode.barcodeNo
                };

                // Calculate Tax & Total
                // Assuming Cost includes Making/Stone? Or Barcode PurchaseCost is purely Metal?
                // Usually PurchaseCost in BarcodeMaster is the final cost assigned.
                // Let's assume UnitCost = PurchaseCost.

                // Re-calculate row
                const baseTotal = newRow.unitCost + newRow.makingTotal + newRow.stoneValue;
                newRow.taxAmount = baseTotal * (newRow.taxPercent / 100);
                newRow.totalAmount = baseTotal + newRow.taxAmount;

                setRows(prev => [...prev, newRow]);
                setScanCode('');
                toast.success(`Added ${barcode.barcodeNo}`);

            } catch (err) {
                toast.error(err.response?.data?.error || "Barcode scan failed");
            }
        }
    };

    const calculateRow = (row) => {
        // Allow manual edits to update totals
        const metal = parseFloat(row.unitCost) || 0;
        const making = parseFloat(row.makingTotal) || 0;
        const stone = parseFloat(row.stoneValue) || 0;
        const taxPer = parseFloat(row.taxPercent) || 0;

        const taxable = metal + making + stone;
        const taxAmt = taxable * (taxPer / 100);
        const total = taxable + taxAmt;

        return { ...row, taxAmount: taxAmt, totalAmount: total };
    };

    const handleRowChange = (index, field, val) => {
        const updatedRows = [...rows];
        updatedRows[index][field] = val;
        updatedRows[index] = calculateRow(updatedRows[index]);
        setRows(updatedRows);
    };

    const removeRow = (index) => {
        setRows(rows.filter((_, i) => i !== index));
    };

    const grandTotal = rows.reduce((acc, row) => acc + (parseFloat(row.totalAmount) || 0), 0) + 
                       otherCharges.reduce((acc, c) => acc + (parseFloat(c.total) || 0), 0);

    // Edit Mode State
    const [editMode, setEditMode] = useState(false);
    const [editId, setEditId] = useState(null);

    const handleEdit = (ret) => {
        if (ret.status === 'COMPLETED') {
            toast.info("Completed returns cannot be edited.");
            return;
        }
        setEditMode(true);
        setEditId(ret.id);
        setSupplier(ret.supplierId);
        setReturnDate(new Date(ret.returnDate));
        setPaymentMethod(ret.paymentMethod || 'Note');
        setManualRoundOff(ret.roundOffAmount);

        // Map items
        const mappedRows = ret.items.map(item => ({
            categoryId: item.product?.categoryId,
            productId: item.productId,
            productName: item.product?.name || 'Unknown',
            quantity: item.quantity,
            grossWeight: parseFloat(item.grossWeight),
            stoneWeight: parseFloat(item.stoneWeight),
            netWeight: parseFloat(item.netWeight),
            purity: parseFloat(item.purity) || 92,
            pureWeight: parseFloat(item.pureWeight),
            unitCost: parseFloat(item.unitCost),
            makingTotal: parseFloat(item.makingCharges),
            stoneValue: parseFloat(item.stoneValue),
            taxPercent: parseFloat(item.taxPercent),
            taxAmount: parseFloat(item.taxAmount),
            totalAmount: parseFloat(item.totalCost) + parseFloat(item.taxAmount), // Approximate reconstruction or use fields
            barcodeId: item.barcodeId, // Only if we tracked it
            barcodeNo: item.barcode?.barcodeNo || 'Existing Item' // We need to fetch barcode details ideally
        }));
        setRows(mappedRows);
        setActiveTab('entry');
    };

    const addBulkItem = (items) => {
        if (Array.isArray(items)) {
            setRows(prev => [...prev, ...items]);
        } else {
            // Fallback for single item from live entry
            if (!currentItem.productId) { toast.error("Select a product first"); return; }
            const newRow = {
                categoryId: categories.find(c => c.name === currentItem.categoryName)?.id,
                productId: currentItem.productId,
                productName: currentItem.productName,
                quantity: parseFloat(currentItem.quantity) || 1,
                grossWeight: parseFloat(currentItem.grossWeight) || 0,
                stoneWeight: parseFloat(currentItem.stoneWeight) || 0,
                netWeight: parseFloat(liveItem.netWeight),
                purity: currentItem.salesTouch || currentItem.productTouch || 92,
                pureWeight: parseFloat(liveItem.pureWeight),
                unitCost: parseFloat(currentItem.unitCost) || 0,
                makingTotal: (parseFloat(currentItem.makingCharge) || 0) * parseFloat(liveItem.netWeight),
                stoneValue: parseFloat(currentItem.stoneCharge) || 0,
                taxPercent: currentItem.gstRate || 3,
                taxAmount: liveItem.taxAmount,
                totalAmount: liveItem.totalAmount,
                barcodeId: null,
                barcodeNo: currentItem.barcodeNo || ''
            };
            setRows(prev => [...prev, newRow]);
            // Reset currentItem
            setCurrentItem({
                ...currentItem,
                productId: '', productName: '', quantity: 1, grossWeight: '', stoneWeight: '', 
                netWeight: '', productTouch: '', salesTouch: '', makingCharge: '', 
                stoneCharge: '', barcodeNo: ''
            });
        }
        setShowBulkItemModal(false);
        toast.success("Item added successfully");
    };

    const handleOtherChargesSave = (charges) => {
        setOtherCharges(charges);
        setShowOtherChargesModal(false);
    };

    const handleStoneSave = (stones) => {
        if (stoneIdx !== null) {
            setRows(prev => prev.map((r, i) => i === stoneIdx ? { ...r, stones } : r));
        }
        setIsStoneModalOpen(false);
    };

    const handleSubmit = async (status = 'COMPLETED') => {
        if (!supplier) { toast.error("Select Supplier"); return; }
        if (rows.length === 0) { toast.error("No items to return"); return; }

        const payload = {
            supplierId: parseInt(supplier),
            returnDate: returnDate,
            purchaseId: null,
            branchId: parseInt(costCenter ? branches.find(b => b.name === costCenter)?.id : selectedBranch),
            purchaseTypeId: purchaseTypeId ? parseInt(purchaseTypeId) : null,
            transactionTypeId: transactionTypeId ? parseInt(transactionTypeId) : null,
            paymentMethod,
            roundOffAmount: manualRoundOff ? parseFloat(manualRoundOff) : 0,
            status, // DRAFT or COMPLETED
            items: rows.map(r => ({
                productId: r.productId,
                barcodeId: r.barcodeId,
                quantity: r.quantity,
                grossWeight: r.grossWeight,
                stoneWeight: r.stoneWeight,
                netWeight: r.netWeight,
                purity: r.purity,
                pureWeight: r.pureWeight,
                makingAmount: r.makingTotal,
                stoneAmount: r.stoneValue,
                metalAmount: r.unitCost,
                taxPercent: r.taxPercent,
                taxAmount: r.taxAmount,
                totalAmount: r.totalAmount,
                unitCost: r.unitCost
            })),
            otherCharges: otherCharges.map(c => ({
                chargeId: c.chargeId,
                name: c.name,
                amount: c.amount,
                gstPercent: c.gstPercent,
                gstAmount: c.gstAmount,
                total: c.total
            }))
        };

        try {
            let res;
            if (editMode && editId) {
                res = await api.put(`/wholesale/purchase-return/${editId}`, payload);
                toast.success(`Return Updated: ${res.data.returnNumber} [${status}]`);
            } else {
                res = await api.post('/wholesale/purchase-return', payload);
                toast.success(`Return Created: ${res.data.returnNumber} [${status}]`);
            }

            // Reset
            setRows([]);
            setSupplier('');
            setScanCode('');
            setEditMode(false);
            setEditId(null);
            localStorage.removeItem('purchaseReturnState');
            if (status === 'COMPLETED') setActiveTab('history');
            else fetchHistory(); // Refresh history to show draft
        } catch (err) {
            console.error(err);
            toast.error(err.response?.data?.error || "Failed to process return");
        }
    };

    return (
        <div ref={moduleRef} className={`flex flex-col bg-slate-50 overflow-hidden ${isModuleFullscreen ? 'h-screen p-6 overflow-auto' : 'h-[calc(100vh-245px)] p-4 sm:p-6 rounded-lg shadow-sm border border-gray-200'}`}>
            <div className={`flex justify-between items-center mb-6 transition-all duration-300`}>
                <div>
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center text-white shadow-lg shadow-primary/20">
                            <FiRefreshCw size={20} />
                        </div>
                        <div>
                            <h1 className="text-xl font-black tracking-tight text-slate-800 uppercase">
                                {editMode ? 'Edit Return' : 'Wholesale Purchase Return'}
                            </h1>
                            <div className="flex items-center gap-2 mt-0.5">
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest bg-slate-100 px-1.5 py-0.5 rounded">Inventory</span>
                                <span className="w-1 h-1 rounded-full bg-slate-300"></span>
                                <span className="text-[10px] font-bold text-primary uppercase tracking-widest">Wholesale Return</span>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-4">
                    {activeTab === 'entry' && (
                        <div className="flex items-center gap-4 bg-white px-4 py-2 rounded-2xl border border-slate-200 shadow-sm">
                            <div className="text-right">
                                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Grand Refund</p>
                                <p className="text-xl font-black text-red-600 font-mono">₹{grandTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
                            </div>
                            <div className="w-px h-8 bg-slate-100"></div>
                            <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center text-red-500">
                                <FiTruck size={20} />
                            </div>
                        </div>
                    )}
                    
                    <button
                        onClick={() => toggleFullScreen(moduleRef.current)}
                        className="p-2.5 bg-white border border-slate-200 text-slate-500 hover:text-primary hover:border-primary/30 rounded-xl transition-all shadow-sm group"
                        title={isModuleFullscreen ? "Exit Module View" : "Module Focus View"}
                    >
                        {isModuleFullscreen ? <FiMinimize2 size={20} /> : <FiMaximize2 size={20} />}
                    </button>
                </div>
            </div>

            {/* Tabs */}
            <div className="flex gap-6 mb-6 border-b border-slate-200">
                <button onClick={() => { setActiveTab('entry'); setEditMode(false); setRows([]); setSupplier(''); }} className={`pb-2 px-1 font-semibold uppercase tracking-widest flex items-center gap-2 transition-all border-b-2 ${activeTab === 'entry' ? 'border-primary text-primary' : 'border-transparent text-slate-400'}`}>
                    <FiPlusCircle /> New Return
                </button>
                <button onClick={() => setActiveTab('history')} className={`pb-2 px-1 font-semibold uppercase tracking-widest flex items-center gap-2 transition-all border-b-2 ${activeTab === 'history' ? 'border-primary text-primary' : 'border-transparent text-slate-400'}`}>
                    <FiRefreshCw /> History
                </button>
            </div>

            {activeTab === 'entry' && (
                <div className={`flex flex-col ${isModuleFullscreen ? 'h-[calc(100vh-120px)]' : 'h-[calc(100vh-250px)]'} overflow-hidden transition-all duration-300`}>

                    {/* SCANNER HEADER */}
                    <div className="bg-slate-900 p-3 rounded-2xl shadow-xl mb-4 flex items-center justify-between text-white border border-slate-800 relative overflow-hidden group">
                        <div className="absolute top-0 right-0 w-64 h-64 bg-primary/10 rounded-full -mr-32 -mt-32 blur-3xl group-hover:bg-primary/20 transition-all duration-700"></div>
                        
                        <div className="flex items-center gap-5 w-full relative z-10">
                            <div className="w-12 h-12 rounded-xl bg-white/10 flex items-center justify-center text-yellow-400 border border-white/10 shadow-inner">
                                <FaBarcode size={24} />
                            </div>
                            <div className="flex-1 max-w-md">
                                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-white/40 mb-1.5 flex items-center gap-2">
                                    <span className="w-1.5 h-1.5 rounded-full bg-yellow-500 animate-pulse"></span>
                                    Ready to Scan Item
                                </p>
                                <input
                                    ref={barcodeInputRef}
                                    className="bg-transparent border-none text-white font-mono text-xl w-full focus:ring-0 placeholder-white/20 p-0"
                                    placeholder="Enter Barcode or Scan..."
                                    value={scanCode}
                                    onChange={(e) => setScanCode(e.target.value)}
                                    onKeyDown={handleBarcodeScan}
                                    autoFocus
                                />
                            </div>

                            <div className="flex items-center gap-3 ml-auto pr-2">
                                <button 
                                    onClick={() => setShowBulkItemModal(true)}
                                    className="flex items-center gap-2 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 px-4 py-2.5 rounded-xl font-bold uppercase tracking-wider text-[10px] transition-all"
                                >
                                    <FaBox className="text-sm" /> Bulk Add
                                </button>
                                <button 
                                    onClick={() => setShowOtherChargesModal(true)}
                                    className="flex items-center gap-2 bg-yellow-500/10 hover:bg-yellow-500/20 text-yellow-300 border border-yellow-500/30 px-4 py-2.5 rounded-xl font-bold uppercase tracking-wider text-[10px] transition-all"
                                >
                                    <FaPlusSquare className="text-sm" /> Other Charges ({otherCharges.length})
                                </button>
                                <div className="w-px h-8 bg-white/10 mx-1"></div>
                                <button onClick={() => handleSubmit('DRAFT')} className="flex items-center gap-2 bg-white/5 hover:bg-white/10 text-white/80 px-4 py-2.5 rounded-xl font-bold uppercase tracking-wider text-[10px] transition-all border border-white/5">
                                    <FiSave size={16} /> Draft
                                </button>
                                <button onClick={() => handleSubmit('COMPLETED')} className="flex items-center gap-2 bg-primary hover:brightness-110 text-white px-6 py-2.5 rounded-xl font-bold uppercase tracking-wider text-[10px] transition-all shadow-lg shadow-primary/20">
                                    <FaCalculator size={14} /> Finalize
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* INFO HEADER */}
                    <div className="bg-white p-4 rounded-xl border border-slate-200 mb-4 shadow-sm grid grid-cols-4 gap-4">
                        <div>
                            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Supplier</label>
                            <SearchableSelect
                                options={suppliers.map(s => ({ value: s.id, label: s.name }))}
                                value={supplier}
                                onChange={setSupplier}
                                placeholder="Select Supplier"
                                className="h-9 text-xs"
                            />
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Return Date</label>
                            <DatePicker selected={returnDate} onChange={setReturnDate} className="w-full h-9 border rounded-md px-3 text-xs font-semibold" dateFormat="dd/MM/yyyy" />
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Note / Method</label>
                            <select value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)} className="w-full h-9 border rounded-md px-3 text-xs font-semibold">
                                <option value="Note">Debit Note</option>
                                <option value="Cash">Cash Refund</option>
                                <option value="Bank">Bank Transfer</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Branch</label>
                            <SearchableSelect
                                options={branches
                                    .filter(b => user?.role === 'admin' || user?.branchType === 'HEAD_OFFICE' || b.id === user?.branchId)
                                    .map(b => ({ value: b.name, label: b.name }))}
                                value={costCenter}
                                onChange={(val) => {
                                    setCostCenter(val);
                                    const b = branches.find(br => br.name === val);
                                    if (b) fetchStock(b.id);
                                }}
                                className="h-9 text-xs"
                                disabled={!(user?.role === 'admin' && !user?.branchId)}
                            />
                        </div>
                    </div>

                    {/* GRID */}
                    <div className="flex-1 bg-white border border-slate-200 rounded-lg shadow-sm flex flex-col overflow-hidden">
                        <div className="flex-1 overflow-auto">
                            <table className="table-fixed w-max min-w-full" style={{ width: Object.values(colWidths).reduce((a, b) => a + b, 0) }}>
                                <thead>
                                    <tr>
                                        <ResizableHeader colKey="index" title="#" align="center" />
                                        <ResizableHeader colKey="barcode" title="BARCODE" />
                                        <ResizableHeader colKey="category" title="CATEGORY" />
                                        <ResizableHeader colKey="product" title="PRODUCT" />
                                        <ResizableHeader colKey="qty" title="QTY" align="right" />
                                        <ResizableHeader colKey="gross" title="GROSS" align="right" />
                                        <ResizableHeader colKey="stone" title="STONE" align="right" />
                                        <ResizableHeader colKey="net" title="NET" align="right" />
                                        <ResizableHeader colKey="touch" title="TOUCH" align="right" />
                                        <ResizableHeader colKey="pure" title="PURE" align="right" />
                                        <ResizableHeader colKey="rate" title="COST" align="right" />
                                        <ResizableHeader colKey="makeAmt" title="MK AMT" align="right" />
                                        <ResizableHeader colKey="stValue" title="ST VAL" align="right" />
                                        <ResizableHeader colKey="tax" title="TAX%" align="right" />
                                        <ResizableHeader colKey="total" title="TOTAL" align="right" />
                                        <ResizableHeader colKey="action" title="ACT" align="center" />
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {rows.map((row, idx) => (
                                        <tr key={idx} className="hover:bg-slate-50">
                                            <td className="text-center text-xs text-slate-400 py-1">{idx + 1}</td>
                                            <td className="px-2 py-1"><span className="text-[10px] font-mono bg-slate-100 px-1 rounded">{row.barcodeNo || '-'}</span></td>
                                            <td className="px-2 py-1 text-xs text-slate-600 truncate">{categories.find(c => c.id === row.categoryId)?.name}</td>
                                            <td className="px-2 py-1 text-xs font-semibold text-slate-700 truncate">{row.productName}</td>
                                            <td className="px-2 py-1 text-right text-xs font-semibold">{row.quantity}</td>
                                            <td className="px-2 py-1 text-right text-xs font-semibold">{parseFloat(row.grossWeight || 0).toFixed(3)}</td>
                                            <td className="px-2 py-1 text-right text-xs font-semibold">{parseFloat(row.stoneWeight || 0).toFixed(3)}</td>
                                            <td className="px-2 py-1 text-right text-xs font-black bg-slate-50">{parseFloat(row.netWeight || 0).toFixed(3)}</td>
                                            <td className="px-2 py-1 text-right text-xs">{row.purity}</td>
                                            <td className="px-2 py-1 text-right text-xs">{row.pureWeight?.toFixed(3)}</td>
                                            <td className="px-2 py-1 text-right text-xs font-semibold">₹{parseFloat(row.unitCost || 0).toLocaleString()}</td>
                                            <td className="px-2 py-1 text-right text-xs font-semibold">₹{parseFloat(row.makingTotal || 0).toLocaleString()}</td>
                                            <td className="px-2 py-1 text-right text-xs font-semibold">₹{parseFloat(row.stoneValue || 0).toLocaleString()}</td>
                                            <td className="px-2 py-1 text-right text-xs font-semibold">{row.taxPercent}%</td>
                                            <td className="px-2 py-1 text-right text-xs font-black text-red-600 bg-red-50/30">₹{row.totalAmount?.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                            <td className="text-center">
                                                <button onClick={() => removeRow(idx)} className="text-slate-300 hover:text-red-500 transition-all p-1 rounded-md hover:bg-red-50 active:scale-95">
                                                    <FiTrash size={12} />
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                                <tfoot className="sticky bottom-0 z-20 bg-primary-dark text-white font-black uppercase text-[13px] border-t-2 border-primary-dark/20">
                                    <tr>
                                        <td className="p-3 border-r border-slate-800" colSpan="4">TOTALS ({rows.length} Items)</td>
                                        <td className="p-3 text-right border-r border-slate-800">{rows.reduce((s, r) => s + (parseFloat(r.quantity) || 0), 0)}</td>
                                        <td className="p-3 text-right border-r border-slate-800">{rows.reduce((s, r) => s + (parseFloat(r.grossWeight) || 0), 0).toFixed(3)}</td>
                                        <td className="p-3 text-right border-r border-slate-800 text-red-200">{rows.reduce((s, r) => s + (parseFloat(r.stoneWeight) || 0), 0).toFixed(3)}</td>
                                        <td className="p-3 text-right border-r border-slate-800">{rows.reduce((s, r) => s + (parseFloat(r.netWeight) || 0), 0).toFixed(3)}</td>
                                        <td className="p-3 text-right border-r border-slate-800" colSpan="1"></td>
                                        <td className="p-3 text-right border-r border-slate-800">{rows.reduce((s, r) => s + (parseFloat(r.pureWeight) || 0), 0).toFixed(3)}</td>
                                        <td className="p-3 text-right border-r border-slate-800">₹{rows.reduce((s, r) => s + (parseFloat(r.unitCost) || 0), 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</td>
                                        <td className="p-3 text-right border-r border-slate-800">₹{rows.reduce((s, r) => s + (parseFloat(r.makingTotal) || 0), 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</td>
                                        <td className="p-3 text-right border-r border-slate-800">₹{rows.reduce((s, r) => s + (parseFloat(r.stoneValue) || 0), 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</td>
                                        <td className="p-3 text-right border-r border-slate-800"></td>
                                        <td className="p-3 text-right border-r border-slate-800 text-red-400 text-[16px]">₹{grandTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                        <td className="p-3" colSpan="1"></td>
                                    </tr>
                                </tfoot>
                            </table>
                            {rows.length === 0 && (
                                <div className="flex flex-col items-center justify-center py-12 text-slate-300">
                                    <TbBarcode size={48} className="mb-2 opacity-20" />
                                    <p className="text-sm font-medium uppercase tracking-widest">Scan Barcode to Add Items</p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {activeTab === 'history' && (
                <div className="flex flex-col gap-4">
                    {/* Filters */}
                    <div className="card border-0 shadow-sm bg-white p-4 rounded-xl flex flex-wrap gap-4 items-end">
                        <div className="min-w-[150px]">
                            <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-widest mb-1.5 opacity-80 uppercase">Branch</label>
                            <select
                                value={selectedBranch}
                                onChange={e => setSelectedBranch(e.target.value)}
                                className="w-full h-8 px-3 text-[11px] border border-slate-200 rounded-lg focus:ring-2 focus:ring-slate-900/5 focus:border-slate-400 outline-none transition-all font-semibold text-slate-700 bg-slate-50 focus:bg-white appearance-none cursor-pointer"
                                disabled={!(user?.role === 'admin' && !user?.branchId)}
                            >
                                {(user?.role === 'admin' || user?.branchType === 'HEAD_OFFICE') && <option value="all">All Branches</option>}
                                {branches.map(b => (
                                    <option key={b.id} value={b.id}>{b.name}</option>
                                ))}
                            </select>
                        </div>
                        <div className="flex-1 min-w-[200px]">
                            <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-widest mb-1.5 opacity-80 uppercase">Search Supplier / Return #</label>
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

                    <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-x-auto">
                        <table className="w-full text-sm text-left table-auto min-w-[1200px]">
                            <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
                                <tr>
                                    <th className="p-3 text-[10px] font-bold uppercase whitespace-nowrap">Date</th>
                                    <th className="p-3 text-[10px] font-bold uppercase whitespace-nowrap">Return #</th>
                                    <th className="p-3 text-[10px] font-bold uppercase whitespace-nowrap">Branch</th>
                                    <th className="p-3 text-[10px] font-bold uppercase whitespace-nowrap">Supplier</th>
                                    <th className="p-3 text-right text-[10px] font-bold uppercase whitespace-nowrap">Gross Wt</th>
                                    <th className="p-3 text-right text-[10px] font-bold uppercase whitespace-nowrap">Stone Wt</th>
                                    <th className="p-3 text-right text-[10px] font-bold uppercase whitespace-nowrap">Net Wt</th>
                                    <th className="p-3 text-right text-[10px] font-bold uppercase whitespace-nowrap">Metal Val</th>
                                    <th className="p-3 text-right text-[10px] font-bold uppercase whitespace-nowrap">Making</th>
                                    <th className="p-3 text-right text-[10px] font-bold uppercase whitespace-nowrap">Stone Amt</th>
                                    <th className="p-3 text-right text-[10px] font-bold uppercase whitespace-nowrap">Tax</th>
                                    <th className="p-3 text-right text-[10px] font-bold uppercase whitespace-nowrap text-primary">Total</th>
                                    <th className="p-3 text-center text-[10px] font-bold uppercase whitespace-nowrap">Method</th>
                                    <th className="p-3 text-center text-[10px] font-bold uppercase whitespace-nowrap">Status</th>
                                    <th className="p-3 text-center text-[10px] font-bold uppercase whitespace-nowrap">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filteredReturns.length === 0 ? (
                                    <tr><td colSpan="14" className="p-8 text-center text-slate-400 font-semibold text-[11px]">No return records match your search</td></tr>
                                ) : (
                                    filteredReturns.map(ret => {
                                        const items = ret.items || [];
                                        const grossWt = items.reduce((s, i) => s + (parseFloat(i.grossWeight) || 0), 0);
                                        const stoneWt = items.reduce((s, i) => s + (parseFloat(i.stoneWeight) || 0), 0);
                                        const netWt = items.reduce((s, i) => s + (parseFloat(i.netWeight) || 0), 0);
                                        const metalVal = items.reduce((s, i) => s + (parseFloat(i.metalAmount || i.unitCost) || 0), 0);
                                        const making = items.reduce((s, i) => s + (parseFloat(i.makingAmount || i.makingCharges) || 0), 0);
                                        const stoneAmt = items.reduce((s, i) => s + (parseFloat(i.stoneAmount || i.stoneValue) || 0), 0);
                                        const tax = items.reduce((s, i) => s + (parseFloat(i.taxAmount) || 0), 0);

                                        return (
                                            <tr key={ret.id} className="hover:bg-slate-50/50">
                                                <td className="p-3 font-semibold text-[11px] whitespace-nowrap">{new Date(ret.returnDate).toLocaleDateString()}</td>
                                                <td className="p-3 font-black text-primary text-[11px] whitespace-nowrap">{ret.returnNumber}</td>
                                                <td className="p-3 text-[11px] font-semibold text-slate-700 whitespace-nowrap">{ret.branch?.name || "-"}</td>
                                                <td className="p-3 text-[11px] font-semibold text-slate-700 whitespace-nowrap">{ret.supplier?.name || "Unknown"}</td>
                                                <td className="p-3 text-right font-semibold text-slate-600 text-[11px]">{grossWt.toFixed(3)}</td>
                                                <td className="p-3 text-right font-semibold text-slate-600 text-[11px] text-red-400">{stoneWt.toFixed(3)}</td>
                                                <td className="p-3 text-right font-black text-slate-800 text-[11px]">{netWt.toFixed(3)}</td>
                                                <td className="p-3 text-right font-semibold text-slate-700 text-[11px]">₹{metalVal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                                <td className="p-3 text-right font-semibold text-slate-700 text-[11px]">₹{making.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                                <td className="p-3 text-right font-semibold text-slate-700 text-[11px]">₹{stoneAmt.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                                <td className="p-3 text-right font-semibold text-primary text-[11px]">₹{tax.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                                <td className="p-3 text-right font-black text-red-600 text-[11px]">₹{parseFloat(ret.totalAmount).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                                <td className="p-3 text-center">
                                                    <span className="text-[10px] font-bold text-slate-400 border border-slate-200 px-2 py-0.5 rounded uppercase">{ret.paymentMethod || 'Note'}</span>
                                                </td>
                                                <td className="p-3 text-center">
                                                    <span className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase ${ret.status === 'DRAFT' ? 'bg-orange-100 text-orange-700' : 'bg-primary-light text-primary-dark'}`}>{ret.status}</span>
                                                </td>
                                                <td className="p-3 text-center flex justify-center gap-1">
                                                    <button
                                                        onClick={() => setSelectedReturn(ret)}
                                                        className="p-1.5 text-slate-400 hover:text-primary hover:bg-primary-light rounded-lg transition-all"
                                                        title="View Details"
                                                    >
                                                        <FiEye size={16} />
                                                    </button>
                                                    <button
                                                        onClick={() => {
                                                            setSelectedReturn(ret);
                                                            setShowPrintInvoice(true);
                                                        }}
                                                        className="p-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-all"
                                                        title="Print Invoice"
                                                    >
                                                        <FiPrinter size={16} />
                                                    </button>
                                                    {ret.status === 'DRAFT' && (
                                                        <button
                                                            onClick={() => handleEdit(ret)}
                                                            className="p-1.5 text-slate-400 hover:text-orange-500 hover:bg-orange-50 rounded-lg transition-all"
                                                            title="Edit Draft"
                                                        >
                                                            <FiRefreshCw size={16} />
                                                        </button>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                            <tfoot className="bg-slate-900 text-white font-black uppercase text-[13px] sticky bottom-0 z-10 border-t-2 border-slate-800 shadow-[0_-4px_10px_rgba(0,0,0,0.1)]">
                                <tr>
                                    <td className="p-4 border-t border-slate-800" colSpan="4">TOTALS ({filteredReturns.length} Records)</td>
                                    <td className="p-3 text-right border-t border-slate-800">{historyTotals.gross.toFixed(3)}</td>
                                    <td className="p-3 text-right border-t border-slate-800 text-red-200">{historyTotals.stoneWt.toFixed(3)}</td>
                                    <td className="p-3 text-right border-t border-slate-800">{historyTotals.net.toFixed(3)}</td>
                                    <td className="p-3 text-right border-t border-slate-800 whitespace-nowrap">₹{historyTotals.metalVal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                    <td className="p-3 text-right border-t border-slate-800 whitespace-nowrap">₹{historyTotals.making.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                    <td className="p-3 text-right border-t border-slate-800 whitespace-nowrap">₹{historyTotals.stoneAmt.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                    <td className="p-3 text-right border-t border-white/10 whitespace-nowrap text-primary-light">₹{historyTotals.tax.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                    <td className="p-3 text-right border-t border-slate-800 whitespace-nowrap text-red-400 text-[16px]">₹{historyTotals.total.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                    <td className="p-4 border-t border-slate-800" colSpan="3"></td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                </div>
            )}

            {/* Details Modal */}
            {selectedReturn && !showPrintInvoice && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={() => setSelectedReturn(null)}>
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-7xl overflow-hidden flex flex-col h-[85vh]" onClick={e => e.stopPropagation()}>
                        {/* Header */}
                        <div className="p-5 border-b flex justify-between items-center bg-slate-50 shrink-0">
                            <div>
                                <h3 className="text-xl font-bold text-slate-800 uppercase tracking-tight flex items-center gap-2">
                                    <FiList className="text-primary" /> Wholesale Purchase Return #{selectedReturn.returnNumber}
                                </h3>
                                <div className="flex items-center gap-3 mt-1">
                                    <span className="text-[10px] font-bold bg-slate-200 text-slate-600 px-2 py-0.5 rounded uppercase tracking-wider">{new Date(selectedReturn.returnDate).toLocaleDateString()}</span>
                                    <span className="text-[10px] font-bold bg-primary/10 text-primary px-2 py-0.5 rounded uppercase tracking-wider">{selectedReturn.supplier?.name}</span>
                                    <span className="text-[10px] font-bold bg-slate-800 text-white px-2 py-0.5 rounded uppercase tracking-wider">REF: {selectedReturn.returnNumber}</span>
                                </div>
                            </div>
                            <div className="flex items-center gap-3">
                                <button
                                    onClick={() => setShowPrintInvoice(true)}
                                    className="flex items-center gap-2 px-4 py-2 bg-slate-800 text-white text-[10px] font-black uppercase tracking-widest rounded-lg hover:bg-slate-700 transition-all shadow-md active:scale-95"
                                >
                                    <FiPrinter size={14} /> Print Invoice
                                </button>
                                <button onClick={() => setSelectedReturn(null)} className="p-2 hover:bg-slate-200 rounded-full transition-colors text-slate-400 hover:text-slate-600 font-black text-lg">✕</button>
                            </div>
                        </div>

                        {/* Navigation Tabs */}
                        <div className="flex px-6 pt-4 bg-slate-50 border-b shrink-0 gap-1">
                            <button
                                onClick={() => setActiveDetailsTab('items')}
                                className={`flex items-center gap-2 px-6 py-3 text-[11px] font-black uppercase tracking-widest border-t-4 transition-all ${activeDetailsTab === 'items' ? 'bg-white border-t-primary text-primary shadow-[0_-4px_10px_rgba(0,0,0,0.05)] rounded-t-xl' : 'border-t-transparent text-slate-400 hover:text-slate-600 hover:bg-slate-100'}`}
                            >
                                <FiHexagon /> Return Items
                            </button>
                            <button
                                onClick={() => setActiveDetailsTab('skus')}
                                className={`flex items-center gap-2 px-6 py-3 text-[11px] font-black uppercase tracking-widest border-t-4 transition-all ${activeDetailsTab === 'skus' ? 'bg-white border-t-primary text-primary shadow-[0_-4px_10px_rgba(0,0,0,0.05)] rounded-t-xl' : 'border-t-transparent text-slate-400 hover:text-slate-600 hover:bg-slate-100'}`}
                            >
                                <FiTag /> Barcode Details
                            </button>
                        </div>

                        {/* Search Bar for SKUs */}
                        {activeDetailsTab === 'skus' && (
                            <div className="px-6 py-3 bg-white border-b shrink-0 flex items-center gap-4">
                                <div className="relative flex-1 max-w-md">
                                    <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                    <input
                                        type="text"
                                        placeholder="Search Barcodes..."
                                        className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold focus:ring-2 focus:ring-primary focus:bg-white outline-none transition-all"
                                        value={skuSearch}
                                        onChange={(e) => setSkuSearch(e.target.value.toUpperCase())}
                                    />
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
                                            <th className="p-4 text-right text-[10px]">Net Wt</th>
                                            <th className="p-4 text-right text-[10px]">Metal Val</th>
                                            <th className="p-4 text-right text-[10px]">Making</th>
                                            <th className="p-4 text-right text-[10px]">Stone Amt</th>
                                            <th className="p-4 text-right text-[10px]">Tax</th>
                                            <th className="p-4 text-right pr-6 text-[10px]">Grand Total</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {selectedReturn.items?.map(item => (
                                            <tr key={item.id} className="border-b border-slate-100 transition-all hover:bg-slate-50/50">
                                                <td className="p-4 pl-6 text-[11px] font-bold text-slate-800">
                                                    <span className="text-[12px] font-black text-slate-900 tracking-tight leading-none">{item.product?.name || "Deleted Product"}</span>
                                                </td>
                                                <td className="p-4 text-center text-[12px] font-black text-slate-600">{item.quantity}</td>
                                                <td className="p-4 text-right text-[11px] font-bold text-slate-600">{(parseFloat(item.grossWeight) || 0).toFixed(3)}g</td>
                                                <td className="p-4 text-right text-[11px] font-bold text-slate-600">{(parseFloat(item.stoneWeight) || 0).toFixed(3)}g</td>
                                                <td className="p-4 text-right text-[11px] font-bold text-slate-800 bg-slate-50/50">{(parseFloat(item.netWeight) || 0).toFixed(3)}g</td>
                                                <td className="p-4 text-right text-[11px] font-bold text-slate-600">₹{(parseFloat(item.metalAmount) || 0).toLocaleString()}</td>
                                                <td className="p-4 text-right text-[11px] font-bold text-slate-600">₹{(parseFloat(item.makingCharges) || 0).toLocaleString()}</td>
                                                <td className="p-4 text-right text-[11px] font-bold text-slate-600">₹{(parseFloat(item.stoneValue) || 0).toLocaleString()}</td>
                                                <td className="p-4 text-right text-[11px] font-black text-slate-500">₹{parseFloat(item.taxAmount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                                <td className="p-4 text-right pr-6 font-black text-[13px] text-red-600">₹{(parseFloat(item.totalCost) + parseFloat(item.taxAmount || 0)).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            ) : (
                                <div className="p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                    {selectedReturn.items?.filter(item => item.barcode?.barcodeNo?.includes(skuSearch)).map(item => (
                                        <div key={item.id} className="border border-slate-100 rounded-xl p-4 bg-white shadow-sm hover:shadow-md transition-all">
                                            <div className="flex items-center gap-4 mb-3 pb-3 border-b border-slate-50">
                                                <div className="p-2 bg-primary/10 text-primary rounded-lg">
                                                    <FiTag size={18} />
                                                </div>
                                                <div className="flex flex-col">
                                                    <span className="text-xs font-black text-slate-900 tracking-tight">{item.barcode?.barcodeNo || 'NO BARCODE'}</span>
                                                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{item.product?.name}</span>
                                                </div>
                                            </div>
                                            <div className="grid grid-cols-2 gap-y-2">
                                                <div className="text-[10px] font-bold text-slate-400 uppercase">Gross Weight</div>
                                                <div className="text-right text-[11px] font-black text-slate-800">{(parseFloat(item.grossWeight) || 0).toFixed(3)}g</div>
                                                <div className="text-[10px] font-bold text-slate-400 uppercase">Net Weight</div>
                                                <div className="text-right text-[11px] font-black text-slate-800">{(parseFloat(item.netWeight) || 0).toFixed(3)}g</div>
                                                <div className="text-[10px] font-bold text-slate-400 uppercase">Refund Value</div>
                                                <div className="text-right text-[12px] font-black text-red-600">₹{(parseFloat(item.totalCost) + parseFloat(item.taxAmount || 0)).toLocaleString()}</div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* NEW MODALS */}
            <BulkItemModal
                isOpen={showBulkItemModal}
                onClose={() => setShowBulkItemModal(false)}
                onAdd={addBulkItem}
                currentItem={currentItem}
                setCurrentItem={setCurrentItem}
                handleCurrentItemChange={handleCurrentItemChange}
                liveItem={liveItem}
                stockShortage={null} // Returns don't usually have shortage
                productOptions={productOptions}
                aggregatedStock={aggregatedStock}
                headerData={{ boardRate: 0 }} // Simple for now
            />

            <OtherChargesModal
                isOpen={showOtherChargesModal}
                onClose={() => setShowOtherChargesModal(false)}
                onSave={handleOtherChargesSave}
                initialCharges={otherCharges}
            />

            <StoneSplitupModal
                isOpen={isStoneModalOpen}
                onClose={() => setIsStoneModalOpen(false)}
                onSave={handleStoneSave}
                initialStones={rows[stoneIdx]?.stones || []}
            />

            {/* Print Preview Modal */}
            {showPrintInvoice && selectedReturn && (
                <div className="fixed inset-0 z-[150] bg-slate-900/90 backdrop-blur-md flex flex-col items-center justify-center p-4">
                    <div className="bg-white rounded-2xl shadow-2xl p-2 mb-4 flex gap-4 animate-in fade-in zoom-in duration-300">
                        <button
                            onClick={handlePrint}
                            className="flex items-center gap-2 px-6 py-3 bg-slate-900 text-white text-[11px] font-black uppercase tracking-[0.2em] rounded-xl hover:bg-slate-800 transition-all shadow-lg active:scale-95"
                        >
                            <FiPrinter size={16} /> Print Confirmation
                        </button>
                        <button
                            onClick={() => { setShowPrintInvoice(false); setSelectedReturn(null); }}
                            className="flex items-center gap-2 px-6 py-3 bg-slate-100 text-slate-500 text-[11px] font-black uppercase tracking-[0.2em] rounded-xl hover:bg-slate-200 transition-all active:scale-95"
                        >
                            Close Preview
                        </button>
                    </div>

                    <div className="w-full max-w-[900px] max-h-[85vh] overflow-auto bg-slate-800/50 p-8 rounded-3xl shadow-inner scrollbar-hide">
                        <WholesalePurchaseReturnInvoice
                            ref={printRef}
                            purchase={{
                                ...selectedReturn,
                                items: selectedReturn.items.map(item => ({
                                    ...item,
                                    product: item.product,
                                    totalCost: item.totalCost || item.totalAmount
                                }))
                            }}
                            onClose={() => { setShowPrintInvoice(false); setSelectedReturn(null); }}
                        />
                    </div>
                </div>
            )}
        </div>
    );
}
