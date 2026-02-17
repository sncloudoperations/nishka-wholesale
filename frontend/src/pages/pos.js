import { useState, useEffect, useRef } from 'react';
import api, { getServerUrl } from '@/lib/api';
import { FiSearch, FiUser, FiX, FiPlus, FiTrash2, FiCreditCard, FiMonitor, FiShoppingCart, FiClock, FiCalendar, FiEdit2, FiStar, FiZap, FiSave, FiPrinter, FiRefreshCw } from 'react-icons/fi';
import { useReactToPrint } from 'react-to-print';
import { toast } from 'react-toastify';
import { motion, AnimatePresence } from 'framer-motion';
import { getTerminalId, checkTerminalAccess } from '@/lib/terminal';
import SearchableSelect from '@/components/SearchableSelect';
import DynamicInvoice from '@/components/DynamicInvoice';
import MetalRatePulse from '@/components/MetalRatePulse';
import JewelleryPurchaseCalculationEngine from '@/utils/jewelleryPurchaseCalculationEngine';

export default function POS() {
    // --- State: Master Data ---
    const [products, setProducts] = useState([]);
    const [categories, setCategories] = useState([]); // Added Categories
    const [customers, setCustomers] = useState([]);
    const [metalRates, setMetalRates] = useState([]);
    const [users, setUsers] = useState([]);
    const [branches, setBranches] = useState([]);
    const [companyProfile, setCompanyProfile] = useState(null);
    const [invoiceSettings, setInvoiceSettings] = useState(null);

    // --- State: Session & User ---
    const [currentUser, setCurrentUser] = useState(null);
    const [terminal, setTerminal] = useState(null);
    const [selectedBranch, setSelectedBranch] = useState('');

    // --- State: Transaction Header ---
    const [txType, setTxType] = useState('Sale'); // Sale, Estimate, Return
    const [txDate, setTxDate] = useState(new Date().toISOString().split('T')[0]);
    const [customer, setCustomer] = useState(null);
    const [salesmanId, setSalesmanId] = useState('');
    const [isFixed, setIsFixed] = useState(true); // State for Fix/Unfix

    // --- State: Cart & Staging ---
    const [cart, setCart] = useState([]);
    const [stagingItem, setStagingItem] = useState(getInitialStagingItem());

    // --- State: Footer & Calculation ---
    const [totals, setTotals] = useState({
        qty: 0, grossWt: 0, netWt: 0, stoneCharge: 0, subTotal: 0, tax: 0, roundOff: 0, grandTotal: 0
    });

    // --- State: Checkouts & Modals ---
    const [showCustomerModal, setShowCustomerModal] = useState(false);
    const [showPaymentModal, setShowPaymentModal] = useState(false);
    const [paymentData, setPaymentData] = useState({ method: 'Cash', paidAmount: '', notes: '' });
    const [addedPayments, setAddedPayments] = useState([]); // Split payments

    // --- State: New Customer ---
    const [newCustomerData, setNewCustomerData] = useState({ name: '', phone: '', address: '', gstin: '', partyType: 'B2C', city: '', state: '', pincode: '' });
    const [verifyingGST, setVerifyingGST] = useState(false);
    const [gstVerified, setGstVerified] = useState(false);

    const [lastSale, setLastSale] = useState(null); // For Printing

    // --- Refs ---
    const barcodeInputRef = useRef(null);
    const componentRef = useRef();
    const handlePrint = useReactToPrint({ contentRef: componentRef });

    // --- Helpers ---
    function getInitialStagingItem() {
        return {
            barcode: '', product: null, productId: '', productName: '', categoryId: '',
            quantity: 1, grossWeight: 0, stoneWeight: 0, netWeight: 0,
            purity: '91.6', metalRate: 0, makingCharge: 0, makingChargeType: 'per_gram',
            stoneCharges: 0, taxPercent: 3, unitPrice: 0, discountAmount: 0, hsnCode: '',
            boardRate: 0, gstLessRate: 0, rate995: 0 // New Fields
        };
    }

    // --- Initialization ---
    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            const parsed = JSON.parse(storedUser);
            setCurrentUser(parsed);
            setCurrentUser(parsed);
            // Default branch selection logic
            if (parsed.role === 'admin' || parsed.branchType === 'HEAD_OFFICE') {
                // Global user will select branch, default to none or first later
            } else {
                if (parsed.branchId) setSelectedBranch(parsed.branchId);
            }
        }

        checkTerminalAccess().then(res => {
            if (res.authorized && res.terminal) setTerminal(res.terminal);
        });

        fetchInitialData();
    }, []);

    const fetchInitialData = async () => {
        try {
            const [prodRes, custRes, compRes, userRes, rateRes, branchRes, catRes] = await Promise.all([
                api.get('/products'),
                api.get('/customers'),
                api.get('/company'),
                api.get('/users'),
                api.get('/metal-prices'),
                api.get('/branches'),
                api.get('/categories') // Fetch Categories
            ]);
            setProducts(prodRes.data);
            setCustomers(custRes.data);
            setCompanyProfile(compRes.data);
            setUsers(userRes.data);
            setMetalRates(rateRes.data || []);
            setBranches(branchRes.data);
            setCategories(catRes.data); // Set Categories

            // Set default branch for global users if not set
            const storedUser = JSON.parse(localStorage.getItem('user') || '{}');
            if ((storedUser.role === 'admin' || storedUser.branchType === 'HEAD_OFFICE') && !selectedBranch && branchRes.data.length > 0) {
                setSelectedBranch(branchRes.data[0].id);
            }

            setInvoiceSettings(compRes.data?.invoiceSettings);

            if (storedUser?.id) setSalesmanId(storedUser.id);

            // Restore Session
            const savedSession = localStorage.getItem('pos_session');
            if (savedSession) {
                try {
                    const session = JSON.parse(savedSession);
                    if (session.cart?.length) setCart(session.cart);
                    if (session.customer) setCustomer(session.customer);
                    if (session.txType) setTxType(session.txType);
                    if (session.salesmanId) setSalesmanId(session.salesmanId);
                    if (session.selectedBranch) setSelectedBranch(session.selectedBranch);
                    // if (session.totals) setTotals(session.totals); // Recalculated by effect
                    toast.info("Session Restored");
                } catch (e) { console.error(e); }
            }

        } catch (err) {
            console.error(err);
            toast.error("Failed to load POS data");
        }
    };

    // --- Session Persistence ---
    useEffect(() => {
        const session = { cart, customer, txType, salesmanId, selectedBranch };
        if (cart.length > 0 || customer) {
            localStorage.setItem('pos_session', JSON.stringify(session));
        }
    }, [cart, customer, txType, salesmanId, selectedBranch]);

    const clearSession = () => {
        localStorage.removeItem('pos_session');
        setCart([]);
        setCustomer(null);
        setStagingItem(getInitialStagingItem());
        setAddedPayments([]);
    };

    // --- Calculation Effects ---
    useEffect(() => {
        if (!stagingItem.product) return;

        // 1. Net Weight Calc
        const nw = Math.max(0, parseFloat(stagingItem.grossWeight || 0) - parseFloat(stagingItem.stoneWeight || 0));

        // 2. Reverse Calculation Engine
        // If boardRate is entered > 0, we use the engine to calculate the final metal rate
        let calculatedRate = stagingItem.metalRate;
        let pRate995 = stagingItem.rate995;
        let pGstLess = stagingItem.gstLessRate;

        if (parseFloat(stagingItem.boardRate) > 0) {
            const results = JewelleryPurchaseCalculationEngine.calculateRow({
                netWeight: nw,
                baseTouch: parseFloat(stagingItem.purity) || 91.6, // Assuming baseTouch is purity for now or from product
                touch: parseFloat(stagingItem.purity) || 91.6,
                boardRate: parseFloat(stagingItem.boardRate),
                gstPercent: parseFloat(stagingItem.taxPercent) || 3,
                stoneAmount: parseFloat(stagingItem.stoneCharges) || 0
            });
            calculatedRate = results.finalRate;
            pRate995 = results.rate995;
            pGstLess = results.gstLessRate;
        }

        if (nw !== stagingItem.netWeight || (parseFloat(stagingItem.boardRate) > 0 && calculatedRate !== stagingItem.metalRate)) {
            setStagingItem(prev => ({
                ...prev,
                netWeight: parseFloat(nw.toFixed(3)),
                metalRate: calculatedRate,
                rate995: pRate995,
                gstLessRate: pGstLess
            }));
        }
    }, [stagingItem.grossWeight, stagingItem.stoneWeight, stagingItem.boardRate, stagingItem.purity, stagingItem.taxPercent]);

    useEffect(() => {
        let q = 0, gw = 0, nw = 0, sc = 0, sub = 0, tx = 0;
        cart.forEach(item => {
            const calcs = calculateLineTotal(item);
            q += parseFloat(item.quantity || 0);
            gw += parseFloat(item.grossWeight || 0);
            nw += parseFloat(item.netWeight || 0);
            sc += parseFloat(item.stoneCharges || 0);
            sub += calcs.base;
            tx += calcs.tax;
        });

        const grand = sub + tx;
        const rounded = Math.round(grand);
        const ro = rounded - grand;

        setTotals({
            qty: q,
            grossWt: gw.toFixed(3),
            netWt: nw.toFixed(3),
            stoneCharge: sc.toFixed(2),
            subTotal: sub.toFixed(2),
            tax: tx.toFixed(2),
            roundOff: ro.toFixed(2),
            grandTotal: rounded.toFixed(2)
        });
    }, [cart]);

    const calculateLineTotal = (item) => {
        const qty = parseFloat(item.quantity || 1);
        const nw = parseFloat(item.netWeight || 0);
        const mRate = parseFloat(item.metalRate || 0);
        const mc = parseFloat(item.makingCharge || 0);
        const sc = parseFloat(item.stoneCharges || 0);

        let labor = 0;
        if (item.makingChargeType === 'per_gram') labor = nw * mc;
        else if (item.makingChargeType === 'fixed') labor = mc;
        else if (item.makingChargeType === 'percentage') labor = (nw * mRate * mc) / 100;

        let basePrice = 0;
        if (nw === 0 && !item.purity) {
            basePrice = parseFloat(item.unitPrice || 0) * qty;
        } else {
            basePrice = ((nw * mRate) + labor + sc) * qty;
        }

        const taxRate = parseFloat(item.taxPercent || 3);
        const taxAmt = (basePrice * taxRate) / 100;
        return { base: basePrice, tax: taxAmt, total: basePrice + taxAmt };
    };

    // --- Customer Actions ---
    const verifyGSTIN = async () => {
        if (newCustomerData.gstin.length !== 15) return toast.error("Invalid GSTIN length");
        setVerifyingGST(true);
        try {
            const { data } = await api.get(`/gst/verify/${newCustomerData.gstin}`);
            if (data.valid) {
                setNewCustomerData(p => ({
                    ...p,
                    name: data.legalName || data.tradeName,
                    address: data.address,
                    city: data.city,
                    state: data.state,
                    pincode: data.pincode,
                    partyType: 'B2B'
                }));
                setGstVerified(true);
                toast.success("GST Verified!");
            } else {
                toast.error("Invalid GSTIN");
            }
        } catch (err) {
            toast.error("Verification failed");
        } finally {
            setVerifyingGST(false);
        }
    };

    const handleCreateCustomer = async (e) => {
        e.preventDefault();
        try {
            const { data } = await api.post('/customers', newCustomerData);
            setCustomers(prev => [...prev, data]);
            setCustomer(data);
            setShowCustomerModal(false);
            setNewCustomerData({ name: '', phone: '', address: '', gstin: '', partyType: 'B2C', city: '', state: '', pincode: '' });
            toast.success("Customer Created");
        } catch (err) {
            toast.error("Failed to create customer");
        }
    };

    // --- Actions ---
    const handleBarcodeScan = async (e) => {
        if (e.key === 'Enter') {
            const code = e.target.value.trim();
            if (!code) return;

            // 1. Try Local Product Master Lookup
            const product = products.find(p => p.barcode === code || p.id.toString() === code);

            if (product) {
                const rateObj = metalRates.find(r =>
                    r.metalType.toLowerCase().includes(product.purity?.toLowerCase()) ||
                    (product.category?.name && r.metalType.toLowerCase().includes(product.category.name.toLowerCase()))
                );
                const rate = rateObj ? parseFloat(rateObj.ratePerGram) : 0;
                setStagingItem({
                    ...stagingItem,
                    barcode: product.barcode || '',
                    product: product,
                    productId: product.id,
                    productName: product.name,
                    quantity: 1,
                    grossWeight: product.grossWeight || 0,
                    stoneWeight: product.stoneWeight || 0,
                    netWeight: product.netWeight || 0,
                    purity: product.purity || '91.6',
                    metalRate: rate,
                    makingCharge: product.makingCharge || 0,
                    makingChargeType: product.makingChargeType || 'per_gram',
                    stoneCharges: product.stoneCharges || 0,
                    taxPercent: product.taxRate || 3,
                    unitPrice: product.price || 0,
                    taxPercent: product.taxRate || 3,
                    unitPrice: product.price || 0,
                    categoryId: product.categoryId || '',
                    hsnCode: product.hsnCode || ''
                });
            } else {
                // 2. Try Backend Individual Item Lookup
                try {
                    const { data } = await api.get(`/barcodes/scan/${code}?branchId=${selectedBranch}`);

                    // Determine Metal Rate if possible
                    let rate = 0;
                    if (data.product) {
                        const rateObj = metalRates.find(r =>
                            r.metalType.toLowerCase().includes(data.product.purity?.toLowerCase()) ||
                            (data.product.category?.name && r.metalType.toLowerCase().includes(data.product.category.name.toLowerCase()))
                        );
                        rate = rateObj ? parseFloat(rateObj.ratePerGram) : 0;
                    }

                    // Use values from Barcode Line if available, else fallback to product defaults
                    const itemTouch = data.touch ? parseFloat(data.touch) : (data.product?.purity || '91.6');
                    const itemStoneCharge = data.stoneCharge ? parseFloat(data.stoneCharge) : (data.product?.stoneCharges || 0);

                    setStagingItem({
                        ...stagingItem,
                        barcode: data.barcodeNo,
                        product: data.product,
                        productId: data.productId,
                        productName: data.product?.name || 'Unknown Item',
                        quantity: 1,
                        grossWeight: parseFloat(data.grossWeight) || 0,
                        stoneWeight: parseFloat(data.stoneWeight) || 0,
                        netWeight: parseFloat(data.netWeight) || 0,
                        purity: itemTouch,
                        metalRate: rate,
                        makingCharge: data.product?.makingCharge || 0,
                        makingChargeType: data.product?.makingChargeType || 'per_gram',
                        stoneCharges: itemStoneCharge,
                        taxPercent: data.product?.taxRate || 3,
                        unitPrice: data.product?.price || 0,
                        categoryId: data.product?.categoryId || '',
                        hsnCode: data.product?.hsnCode || ''
                    });
                    toast.success("Item Found");
                } catch (err) {
                    toast.error("Product not found!");
                    setStagingItem({ ...getInitialStagingItem(), barcode: '' });
                }
            }
        }
    };

    const addToGrid = async () => {
        if (!stagingItem.product) { toast.warning("Scan a product"); return; }
        if (parseFloat(stagingItem.quantity) <= 0) return;

        // Check if already in cart
        if (stagingItem.barcode && cart.some(item => item.barcode === stagingItem.barcode)) {
            toast.warning("Item already in cart!");
            return;
        }

        // Try to lock the item if it has a barcode
        if (stagingItem.barcode) {
            try {
                await api.post('/barcodes/lock', { barcode: stagingItem.barcode });
            } catch (err) {
                if (err.response?.status === 409) {
                    const locker = err.response.data.lockedBy;
                    toast.error(`Item is locked by ${locker?.name || 'another user'}`);
                    return; // Stop addition
                }
                // Determine if we should block on other errors? 
                // For now, let's block to be safe.
                toast.error("Could not lock item. Please try again.");
                return;
            }
        }

        setCart(prev => [...prev, { ...stagingItem, id: Date.now() }]);
        setStagingItem(getInitialStagingItem());
        barcodeInputRef.current?.focus();
    };

    const removeFromCart = async (itemId) => {
        const item = cart.find(i => i.id === itemId);
        if (item && item.barcode) {
            try {
                await api.post('/barcodes/unlock', { barcode: item.barcode });
            } catch (err) {
                console.error("Failed to unlock item", err);
                // Proceed to remove anyway so user isn't stuck
            }
        }
        setCart(prev => prev.filter(i => i.id !== itemId));
    };

    const initiatePayment = () => {
        if (cart.length === 0) return toast.error("Cart is empty");
        setPaymentData({ method: 'Cash', paidAmount: totals.grandTotal, notes: '' });
        setAddedPayments([]);
        setShowPaymentModal(true);
    };

    const handleCheckout = async () => {
        // Construct final payments array
        let finalPayments = [...addedPayments];
        const currentPaid = parseFloat(paymentData.paidAmount || 0);
        if (currentPaid > 0) {
            finalPayments.push({ method: paymentData.method, amount: currentPaid });
        }

        const totalPaid = finalPayments.reduce((s, p) => s + p.amount, 0);

        const payload = {
            customerId: customer?.id || null,
            customerName: customer?.name || 'Walk-in',
            branchId: parseInt(selectedBranch),
            saleDate: txDate,
            items: cart.map(item => ({
                productId: item.productId,
                quantity: item.quantity,
                grossWeight: item.grossWeight,
                netWeight: item.netWeight,
                stoneWeight: item.stoneWeight,
                purity: item.purity,
                metalRate: item.metalRate,
                makingCharge: item.makingCharge,
                makingChargeType: item.makingChargeType,
                stoneCharges: item.stoneCharges,
                taxPercent: item.taxPercent,
                unitPrice: item.product?.netWeight > 0 ? 0 : item.unitPrice
            })),
            paymentMethod: finalPayments.length === 1 ? finalPayments[0].method : 'Split',
            paidAmount: totalPaid,
            roundOffAmount: totals.roundOff,
            salesmanId: salesmanId ? parseInt(salesmanId) : null,
            payments: finalPayments
        };

        try {
            const res = await api.post('/sales', payload);
            toast.success(`invoice #${res.data.invoiceNumber} Saved!`);

            // Prepare for Print
            setLastSale(res.data);
            setShowPaymentModal(false);
            clearSession();

            // Trigger Print

            // Trigger Print
            setTimeout(() => handlePrint(), 200);

        } catch (err) {
            console.error(err);
            toast.error("Checkout Failed");
        }
    };

    return (
        <div className="flex h-screen flex-col bg-slate-50">
            {/* 1. TOP HEADER & TOOLBAR */}
            <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between shrink-0 shadow-sm z-20">
                <div>
                    <h1 className="text-xl font-semibold tracking-tighter text-slate-900 uppercase flex items-center gap-2">
                        <FiShoppingCart className="text-teal-600" /> POS Terminal <span className="text-slate-300">|</span> <span className="text-slate-500 text-sm font-medium tracking-normal capitalize">{isFixed ? 'Retail S' : 'Estimate'}ale</span>
                    </h1>
                    <p className="text-slate-500 text-[11px] mt-1 font-semibold tracking-wide uppercase opacity-70">
                        {terminal?.name || 'Unknown Terminal'} • {currentUser?.name || 'Unknown User'}
                    </p>
                </div>

                <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-lg border border-slate-200">
                        <button
                            onClick={() => setIsFixed(true)}
                            className={`px-3 py-1.5 rounded-md text-[11px] font-bold uppercase tracking-wider transition-all ${isFixed ? 'bg-teal-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-900'}`}
                        >
                            Retail Invoice
                        </button>
                        <button
                            onClick={() => setIsFixed(false)}
                            className={`px-3 py-1.5 rounded-md text-[11px] font-bold uppercase tracking-wider transition-all ${!isFixed ? 'bg-amber-500 text-white shadow-sm' : 'text-slate-500 hover:text-slate-900'}`}
                        >
                            Estimate
                        </button>
                    </div>

                    <div className="h-8 w-px bg-slate-200 mx-2"></div>

                    <div className="flex items-center gap-3">
                        <button onClick={() => window.location.reload()} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-all" title="Reset">
                            <FiRefreshCw size={18} />
                        </button>
                        <button onClick={() => window.close()} className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all" title="Close">
                            <FiX size={18} />
                        </button>
                    </div>
                </div>
            </header>
            {/* 2. TRANSACTION DETAILS */}
            <div className="bg-white p-5 rounded-xl border border-slate-200 mb-4 shadow-sm mx-6 mt-6">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">

                    {/* Customer Selection */}
                    <div>
                        <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-[0.2em] mb-1">Customer</label>
                        <div className="flex gap-2">
                            <div className="flex-1">
                                <SearchableSelect
                                    options={customers.map(c => ({ value: c.id, label: c.name, ...c }))}
                                    value={customer?.id || ''}
                                    onChange={(val) => setCustomer(customers.find(c => c.id === parseInt(val)))}
                                    placeholder="Select Customer (F4)"
                                    className="h-8 text-[11px] border-slate-200 rounded-lg bg-slate-50 focus:bg-white transition-all font-semibold"
                                />
                            </div>
                            <button onClick={() => setShowCustomerModal(true)} className="h-8 w-8 bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors flex items-center justify-center shadow-sm">
                                <FiPlus size={16} />
                            </button>
                        </div>
                    </div>

                    {/* Date */}
                    <div>
                        <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-[0.2em] mb-1">Date</label>
                        <input
                            type="date"
                            value={txDate}
                            onChange={e => setTxDate(e.target.value)}
                            className="w-full h-8 px-3 text-[11px] border border-slate-200 rounded-lg focus:ring-2 focus:ring-slate-900/5 focus:border-slate-400 outline-none transition-all font-semibold text-slate-700 bg-slate-50 focus:bg-white"
                        />
                    </div>

                    {/* Salesman */}
                    <div>
                        <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-[0.2em] mb-1">Salesman</label>
                        <select
                            value={salesmanId}
                            onChange={e => setSalesmanId(e.target.value)}
                            className="w-full h-8 px-3 border border-slate-200 rounded-lg focus:ring-2 focus:ring-slate-900/5 focus:border-slate-400 outline-none transition-all text-slate-700 font-semibold text-[11px] bg-slate-50 focus:bg-white appearance-none cursor-pointer"
                        >
                            <option value="">Select</option>
                            {users.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
                        </select>
                    </div>

                    {/* Branch / Machine */}
                    <div>
                        <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-[0.2em] mb-1">Branch / Machine</label>
                        <div className="flex gap-2">
                            {(currentUser?.role === 'admin' || currentUser?.branchType === 'HEAD_OFFICE') ? (
                                <select
                                    value={selectedBranch}
                                    onChange={e => setSelectedBranch(e.target.value)}
                                    className="flex-1 h-8 px-2 border border-slate-200 rounded-lg text-[11px] font-semibold bg-slate-50 focus:bg-white outline-none"
                                >
                                    {branches.map(b => (
                                        <option key={b.id} value={b.id}>{b.name}</option>
                                    ))}
                                </select>
                            ) : (
                                <div className="flex-1 h-8 px-3 border border-slate-200 rounded-lg flex items-center bg-slate-50 text-[11px] font-bold text-slate-500 cursor-not-allowed">
                                    {branches.find(b => b.id == selectedBranch)?.name || 'My Branch'}
                                </div>
                            )}
                            <div className="h-8 px-3 bg-pink-50 text-pink-700 border border-pink-100 rounded-lg flex items-center text-[10px] font-black tracking-wider shadow-sm">
                                {terminal?.name || 'TERM-01'}
                            </div>
                        </div>
                    </div>
                </div>
            </div>


            {/* 3. MAIN CONTENT: STAGING & DATA GRID */}
            <div className="flex-1 flex flex-col min-h-0 mx-6 mb-4 bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">

                {/* SCANNING TOOLBAR (Barcodes) */}
                <div className="px-4 py-3 border-b border-slate-100 flex gap-4 bg-slate-50/50">
                    <div className="flex flex-col w-48">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Scan Barcode</label>
                        <div className="flex bg-white border border-slate-200 rounded-md overflow-hidden h-8 focus-within:ring-2 focus-within:ring-slate-900/10 transition-all shadow-sm">
                            <input
                                ref={barcodeInputRef}
                                value={stagingItem.barcode}
                                onChange={e => setStagingItem({ ...stagingItem, barcode: e.target.value })}
                                onKeyDown={handleBarcodeScan}
                                className="w-full px-3 text-xs font-bold outline-none uppercase bg-transparent text-slate-700"
                                placeholder="SCAN"
                                autoFocus
                            />
                            <div className="px-2 flex items-center bg-slate-50 border-l border-slate-100">
                                <FiZap className="text-slate-400" size={12} />
                            </div>
                        </div>
                    </div>
                    <div className="flex flex-col w-48 opacity-50 pointer-events-none">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Bulk Barcode</label>
                        <div className="flex bg-slate-50 border border-slate-200 rounded-md overflow-hidden h-8">
                            <input disabled className="w-full px-3 text-xs font-bold bg-transparent" />
                        </div>
                    </div>
                    <div className="flex-1 flex items-center justify-end gap-3">
                        {/* Balance Display */}
                        <div className="flex items-center gap-4 bg-amber-50 px-3 py-1 rounded-lg border border-amber-100">
                            <div>
                                <span className="text-[9px] font-bold text-slate-400 uppercase block">Bal Qty</span>
                                <span className="text-sm font-black text-amber-600 leading-none">0</span>
                            </div>
                            <div className="w-px h-6 bg-amber-100"></div>
                            <div>
                                <span className="text-[9px] font-bold text-slate-400 uppercase block">Bal Gr.Wt</span>
                                <span className="text-sm font-black text-amber-600 leading-none">0.000</span>
                            </div>
                        </div>
                        <button className="h-8 px-3 bg-white border border-slate-200 text-slate-600 text-[11px] font-bold rounded-lg shadow-sm hover:bg-slate-50 transition-colors uppercase tracking-wider flex items-center gap-2">
                            <FiPrinter /> Other Charges
                        </button>
                    </div>
                </div>

                {/* TABLE CONTAINER */}
                <div className="flex-1 overflow-auto relative rounded-b-xl">
                    <table className="w-full text-left border-collapse">
                        <thead className="bg-slate-50 sticky top-0 z-20 shadow-sm border-b border-slate-200">
                            <tr>
                                {[
                                    { t: 'Item', w: 'w-12 text-center' }, { t: 'Barcode', w: 'w-32' }, { t: 'Product', w: 'w-48' }, { t: 'HSN', w: 'w-24' },
                                    { t: 'Qty', w: 'w-16 text-right' }, { t: 'Gross Wt', w: 'w-24 text-right' }, { t: 'St Wt', w: 'w-20 text-right' }, { t: 'Net Wt', w: 'w-24 text-right' },
                                    { t: 'Touch%', w: 'w-16 text-center' }, { t: 'St.Chg', w: 'w-20 text-right' }, { t: 'Pure Wt', w: 'w-24 text-right' },
                                    { t: 'GST%', w: 'w-16 text-center' }, { t: 'Board Rate', w: 'w-24 text-right' }, { t: 'Rate', w: 'w-24 text-right' }, { t: 'Amount', w: 'w-32 text-right' },
                                    { t: 'Action', w: 'w-12 text-center' }
                                ].map((h, i) => (
                                    <th key={i} className={`p-2 text-[11px] font-semibold text-slate-500 uppercase tracking-widest whitespace-nowrap ${h.w}`}>
                                        {h.t}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="bg-white">
                            {/* STAGING ROW (Sticky) */}
                            <tr className="sticky top-[37px] z-20 bg-white shadow-sm border-b-2 border-slate-100">
                                <td className="p-1 text-center"><span className="text-[9px] font-black text-teal-500 bg-teal-50 px-1 rounded">NEW</span></td>
                                <td className="p-1">
                                    <input className="w-full h-7 bg-slate-50 border-0 rounded text-[11px] font-bold text-slate-500 px-2" value={stagingItem.barcode} readOnly />
                                </td>
                                <td className="p-1">
                                    <div className="flex flex-col gap-1">
                                        <select
                                            value={stagingItem.categoryId || ''}
                                            onChange={(e) => setStagingItem(p => ({ ...p, categoryId: e.target.value }))}
                                            className="w-full h-6 border border-slate-200 rounded text-[10px] font-bold px-1 outline-none text-slate-600 bg-white focus:border-slate-400"
                                        >
                                            <option value="">Cat...</option>
                                            {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                                        </select>
                                        <input
                                            value={stagingItem.productName}
                                            readOnly
                                            className="w-full h-6 bg-slate-50 border-0 rounded px-1 text-[11px] font-bold text-slate-800"
                                            placeholder="Product Name"
                                        />
                                    </div>
                                </td>
                                <td className="p-1"><input value={stagingItem.hsnCode || ''} readOnly className="w-full h-7 bg-slate-50 border-0 text-[11px] font-bold text-slate-400 px-2 text-center" /></td>

                                <td className="p-1"><input type="number" className="w-full h-7 border border-slate-200 rounded px-2 text-right text-[11px] font-bold focus:border-slate-900 focus:ring-1 focus:ring-slate-900 outline-none transition-all" value={stagingItem.quantity} onChange={e => setStagingItem(p => ({ ...p, quantity: e.target.value }))} /></td>
                                <td className="p-1"><input type="number" className="w-full h-7 border border-slate-200 rounded px-2 text-right text-[11px] font-bold focus:border-slate-900 focus:ring-1 focus:ring-slate-900 outline-none transition-all" value={stagingItem.grossWeight} onChange={e => setStagingItem(p => ({ ...p, grossWeight: e.target.value }))} /></td>
                                <td className="p-1"><input type="number" className="w-full h-7 border border-slate-200 rounded px-2 text-right text-[11px] font-bold focus:border-slate-900 focus:ring-1 focus:ring-slate-900 outline-none transition-all" value={stagingItem.stoneWeight} onChange={e => setStagingItem(p => ({ ...p, stoneWeight: e.target.value }))} /></td>
                                <td className="p-1"><input type="number" className="w-full h-7 bg-slate-100 border-0 rounded px-2 text-right text-[11px] font-bold text-slate-500 cursor-not-allowed" value={stagingItem.netWeight} readOnly /></td>

                                <td className="p-1"><input type="number" className="w-full h-7 border border-slate-200 rounded px-2 text-center text-[11px] font-bold focus:border-slate-900 focus:ring-1 focus:ring-slate-900 outline-none transition-all text-pink-600" value={stagingItem.purity} onChange={e => setStagingItem(p => ({ ...p, purity: e.target.value }))} /></td>
                                <td className="p-1"><input type="number" className="w-full h-7 border border-slate-200 rounded px-2 text-right text-[11px] font-bold focus:border-slate-900 focus:ring-1 focus:ring-slate-900 outline-none transition-all" value={stagingItem.stoneCharges} onChange={e => setStagingItem(p => ({ ...p, stoneCharges: e.target.value }))} /></td>
                                <td className="p-1"><input type="number" className="w-full h-7 bg-purple-50/50 border-0 rounded px-2 text-right text-[11px] font-bold text-purple-700 cursor-not-allowed" value={(parseFloat(stagingItem.netWeight || 0) * parseFloat(stagingItem.purity || 0) / 100).toFixed(3)} readOnly /></td>

                                <td className="p-1"><input type="number" className="w-full h-7 border border-slate-200 rounded px-2 text-center text-[11px] font-bold text-slate-400" value={stagingItem.taxPercent} onChange={e => setStagingItem(p => ({ ...p, taxPercent: e.target.value }))} /></td>
                                <td className="p-1"><input type="number" className="w-full h-7 border border-slate-200 rounded px-2 text-right text-[11px] font-bold focus:border-slate-900 focus:ring-1 focus:ring-slate-900 outline-none transition-all text-blue-600" placeholder="BR" value={stagingItem.boardRate || ''} onChange={e => setStagingItem(p => ({ ...p, boardRate: e.target.value }))} /></td>
                                <td className="p-1"><input type="number" className="w-full h-7 border border-slate-200 rounded px-2 text-right text-[11px] font-bold focus:border-slate-900 focus:ring-1 focus:ring-slate-900 outline-none transition-all" value={stagingItem.metalRate} onChange={e => setStagingItem(p => ({ ...p, metalRate: e.target.value }))} /></td>
                                <td className="p-1"><input type="number" className="w-full h-7 bg-slate-50 border-0 rounded px-2 text-right text-[11px] font-bold text-slate-800" value={calculateLineTotal(stagingItem).total.toFixed(2)} readOnly /></td>

                                <td className="p-1 text-center">
                                    <button onClick={addToGrid} className="w-7 h-7 bg-slate-900 text-white rounded hover:bg-slate-800 transition-colors flex items-center justify-center shadow-sm">
                                        <FiPlus size={14} />
                                    </button>
                                </td>
                            </tr>

                            {/* CART ITEMS */}
                            {cart.map((item, index) => {
                                const calcs = calculateLineTotal(item);
                                const pureWt = (item.netWeight * item.purity) / 100;
                                return (
                                    <tr key={item.id} className="group hover:bg-slate-50 transition-colors border-b border-slate-100 last:border-0">
                                        <td className="p-2 text-center text-[10px] font-bold text-slate-400">{index + 1}</td>
                                        <td className="p-2 text-[10px] font-mono font-bold text-slate-600">{item.barcode}</td>
                                        <td className="p-2 text-[10px] font-bold text-slate-700 truncate max-w-[12rem]">{item.productName}</td>
                                        <td className="p-2 text-[10px] font-bold text-slate-500">{item.hsnCode}</td>
                                        <td className="p-2 text-right text-[11px] font-bold text-slate-700">{item.quantity}</td>
                                        <td className="p-2 text-right text-[11px] font-bold text-slate-600">{parseFloat(item.grossWeight).toFixed(3)}</td>
                                        <td className="p-2 text-right text-[11px] font-bold text-slate-400">{parseFloat(item.stoneWeight).toFixed(3)}</td>
                                        <td className="p-2 text-right text-[11px] font-bold text-slate-800 bg-slate-50/50">{parseFloat(item.netWeight).toFixed(3)}</td>
                                        <td className="p-2 text-center text-[10px] font-bold text-pink-600">{item.purity}%</td>
                                        <td className="p-2 text-right text-[10px] font-bold text-slate-500">{parseFloat(item.stoneCharges).toFixed(2)}</td>
                                        <td className="p-2 text-right text-[10px] font-bold text-purple-600">{pureWt.toFixed(3)}</td>
                                        <td className="p-2 text-center text-[10px] font-bold text-slate-400">{item.taxPercent}%</td>
                                        <td className="p-2 text-right text-[10px] font-bold text-blue-600">{parseFloat(item.boardRate || 0).toLocaleString()}</td>
                                        <td className="p-2 text-right text-[11px] font-bold text-slate-600">{parseFloat(item.metalRate).toFixed(2)}</td>
                                        <td className="p-2 text-right text-[11px] font-bold text-slate-900">{calcs.total.toFixed(2)}</td>
                                        <td className="p-2 text-center">
                                            <button
                                                onClick={() => removeFromCart(item.id)}
                                                className="text-slate-400 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100">
                                                <FiTrash2 size={14} />
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>

                {/* FOOTER SUMMARY */}
                <div className="bg-slate-50 border-t border-slate-200 p-4">
                    <div className="flex gap-8">
                        {/* Left: Inventory Stats */}
                        <div className="flex-1 grid grid-cols-4 gap-4">
                            <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-sm flex flex-col justify-center">
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Total Qty</span>
                                <span className="text-xl font-black text-slate-700 leading-none">{totals.qty}</span>
                            </div>
                            <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-sm flex flex-col justify-center">
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Total Gross</span>
                                <span className="text-xl font-black text-slate-700 leading-none">{totals.grossWt}<span className="text-xs text-slate-400 font-bold ml-1">g</span></span>
                            </div>
                            <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-sm flex flex-col justify-center">
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Total Net</span>
                                <span className="text-xl font-black text-slate-700 leading-none">{totals.netWt}<span className="text-xs text-slate-400 font-bold ml-1">g</span></span>
                            </div>
                            <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-sm flex flex-col justify-center">
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Total Tax</span>
                                <span className="text-xl font-black text-slate-700 leading-none">₹{totals.tax}</span>
                            </div>
                        </div>

                        {/* Right: Grand Total & Action */}
                        <div className="flex-[0.8] flex items-center justify-end gap-6 pl-8 border-l border-slate-200">
                            <div className="text-right">
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">Grand Total</span>
                                <div className="text-4xl font-black text-slate-900 tracking-tighter leading-none mt-1">
                                    <span className="text-2xl text-slate-400 align-top mr-1">₹</span>
                                    {Math.round(totals.grandTotal).toLocaleString()}
                                </div>
                            </div>
                            <button
                                onClick={initiatePayment}
                                disabled={cart.length === 0}
                                className="h-14 px-8 bg-slate-900 text-white rounded-xl font-bold uppercase text-sm tracking-[0.2em] shadow-lg shadow-slate-200 hover:bg-slate-800 disabled:opacity-50 disabled:shadow-none transition-all active:scale-95 flex flex-col items-center justify-center"
                            >
                                <span>Complete</span>
                                <span className="text-[9px] opacity-60 font-medium tracking-normal capitalize">Save & Print</span>
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* PAYMENT MODAL */}
            <AnimatePresence>
                {showPaymentModal && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-md p-4">
                        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col pt-6 pb-6 relative">
                            <button onClick={() => setShowPaymentModal(false)} className="absolute top-4 right-4 text-slate-400 hover:text-red-500"><FiX size={20} /></button>
                            <h2 className="text-xl font-black text-center text-slate-800 mb-6">Payment Details</h2>

                            <div className="px-8 space-y-6">
                                <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 text-center">
                                    <p className="text-xs font-bold text-slate-400 uppercase">Payable Amount</p>
                                    <p className="text-3xl font-black text-slate-900">₹{totals.grandTotal}</p>
                                </div>

                                <div className="grid grid-cols-3 gap-2">
                                    {['Cash', 'Card', 'UPI'].map(m => (
                                        <button key={m} onClick={() => setPaymentData(p => ({ ...p, method: m }))} className={`h-10 text-xs font-bold rounded-lg border-2 transition-all ${paymentData.method === m ? 'border-slate-800 bg-slate-800 text-white' : 'border-slate-100 text-slate-500'}`}>{m}</button>
                                    ))}
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-bold text-slate-500">Amount Received</label>
                                    <input type="number" autoFocus value={paymentData.paidAmount} onChange={e => setPaymentData(p => ({ ...p, paidAmount: e.target.value }))} className="w-full h-12 border-2 border-slate-200 rounded-xl px-4 text-xl font-black outline-none focus:border-amber-500" placeholder="0.00" />
                                </div>
                            </div>

                            <div className="px-8 mt-8">
                                <button onClick={handleCheckout} className="w-full h-14 bg-green-600 hover:bg-green-700 text-white rounded-xl font-black uppercase text-sm tracking-widest shadow-lg shadow-green-200">Confirm Payment</button>
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* CUSTOMER MODAL */}
            <AnimatePresence>
                {showCustomerModal && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-md p-4">
                        <motion.div initial={{ scale: 0.95 }} animate={{ scale: 1 }} className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]">
                            <div className="flex justify-between items-center p-6 border-b border-slate-100">
                                <h2 className="text-lg font-black text-slate-800">New Customer</h2>
                                <button onClick={() => setShowCustomerModal(false)} className="text-slate-400 hover:text-red-500"><FiX size={20} /></button>
                            </div>

                            <form onSubmit={handleCreateCustomer} className="p-6 space-y-4 overflow-y-auto">
                                <div className="bg-slate-900 p-4 rounded-xl text-white space-y-2">
                                    <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">GST Lookup</label>
                                    <div className="flex gap-2">
                                        <input
                                            value={newCustomerData.gstin}
                                            onChange={e => setNewCustomerData({ ...newCustomerData, gstin: e.target.value.toUpperCase() })}
                                            placeholder="15-DIGIT GSTIN"
                                            className="flex-1 bg-white/10 border border-white/20 rounded-lg px-3 h-10 text-sm font-mono uppercase outline-none focus:bg-white/20"
                                            maxLength={15}
                                        />
                                        <button type="button" onClick={verifyGSTIN} disabled={verifyingGST} className="bg-amber-500 text-white px-4 rounded-lg font-bold text-xs uppercase tracking-wider hover:bg-amber-600 disabled:opacity-50">
                                            {verifyingGST ? '...' : 'Verify'}
                                        </button>
                                    </div>
                                </div>

                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold uppercase text-slate-500">Full Name *</label>
                                    <input required value={newCustomerData.name} onChange={e => setNewCustomerData({ ...newCustomerData, name: e.target.value })} className="w-full h-10 border border-slate-200 rounded-lg px-3 text-sm font-bold outline-none focus:border-blue-500 bg-slate-50" placeholder="Customer Name" />
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-bold uppercase text-slate-500">Phone</label>
                                        <input value={newCustomerData.phone} onChange={e => setNewCustomerData({ ...newCustomerData, phone: e.target.value })} className="w-full h-10 border border-slate-200 rounded-lg px-3 text-sm font-bold outline-none focus:border-blue-500 bg-slate-50" placeholder="Mobile" />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-[10px] font-bold uppercase text-slate-500">Type</label>
                                        <select value={newCustomerData.partyType} onChange={e => setNewCustomerData({ ...newCustomerData, partyType: e.target.value })} className="w-full h-10 border border-slate-200 rounded-lg px-3 text-sm font-bold outline-none focus:border-blue-500 bg-slate-50">
                                            <option value="B2C">Retail (B2C)</option>
                                            <option value="B2B">Business (B2B)</option>
                                        </select>
                                    </div>
                                </div>

                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold uppercase text-slate-500">Address</label>
                                    <textarea value={newCustomerData.address} onChange={e => setNewCustomerData({ ...newCustomerData, address: e.target.value })} className="w-full h-20 border border-slate-200 rounded-lg px-3 py-2 text-sm font-bold outline-none focus:border-blue-500 bg-slate-50 resize-none" placeholder="Billing Address"></textarea>
                                </div>

                                <div className="grid grid-cols-3 gap-3">
                                    <input value={newCustomerData.city} onChange={e => setNewCustomerData({ ...newCustomerData, city: e.target.value })} className="h-10 border border-slate-200 rounded-lg px-3 text-xs font-bold bg-slate-50 outline-none" placeholder="City" />
                                    <input value={newCustomerData.state} onChange={e => setNewCustomerData({ ...newCustomerData, state: e.target.value })} className="h-10 border border-slate-200 rounded-lg px-3 text-xs font-bold bg-slate-50 outline-none" placeholder="State" />
                                    <input value={newCustomerData.pincode} onChange={e => setNewCustomerData({ ...newCustomerData, pincode: e.target.value })} className="h-10 border border-slate-200 rounded-lg px-3 text-xs font-bold bg-slate-50 outline-none" placeholder="Pin" />
                                </div>

                                <button type="submit" className="w-full h-12 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold uppercase tracking-widest shadow-lg shadow-blue-200 mt-4">Create Customer</button>
                            </form>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            <div style={{ display: 'none' }}>
                <DynamicInvoice ref={componentRef} printData={lastSale} companyProfile={companyProfile} invoiceSettings={invoiceSettings} />
            </div>
        </div >
    );
}

function InputGroup({ label, width, value, onChange, readOnly, bg = 'bg-white', italicLabel, type = 'text', align = 'right' }) {
    return (
        <div className={`space-y-0.5 ${width}`}>
            <label className={`text-[10px] font-bold text-slate-500 uppercase truncate mb-0.5 ${italicLabel ? 'italic text-teal-700' : ''}`}>{label}</label>
            <input
                type={type}
                value={value}
                onChange={e => onChange && onChange(e.target.value)}
                readOnly={readOnly}
                className={`w-full h-8 border border-slate-300 rounded px-2 text-[11px] font-bold text-slate-700 outline-none focus:border-blue-500 ${bg} ${readOnly ? 'cursor-not-allowed text-slate-500' : ''} text-${align}`}
                onFocus={e => e.target.select()}
            />
        </div>
    );
}

function SummaryBlock({ label, value, unit, highlight }) {
    return (
        <div className="bg-teal-900 rounded p-2 border border-teal-800 relative overflow-hidden">
            {highlight && <div className="absolute top-0 right-0 w-6 h-6 bg-teal-500 blur-xl opacity-20" />}
            <p className="text-[9px] font-bold text-teal-300 uppercase tracking-wide mb-0.5 opacity-80">{label}</p>
            <p className={`text-lg font-black leading-none ${highlight ? 'text-amber-400' : 'text-slate-100'}`}>{value} <span className="text-[10px] font-bold text-teal-500 ml-0.5">{unit}</span></p>
        </div>
    );
}

