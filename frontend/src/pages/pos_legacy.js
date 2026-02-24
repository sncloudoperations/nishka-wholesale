import { useState, useEffect, useRef } from 'react';
import { useTheme } from '@/context/ThemeContext';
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
import OtherChargesModal from '@/components/OtherChargesModal';
import CashTransactionModal from '@/components/CashTransactionModal';

export default function POS() {
    const { theme } = useTheme();

    // Dynamic Styles
    const primaryStyle = { background: theme?.primaryColor || '#0d9488' }; // Default teal-600
    const textPrimaryStyle = { color: theme?.primaryColor || '#0d9488' };
    const borderPrimaryStyle = { borderColor: theme?.primaryColor || '#0d9488' };
    const secondaryStyle = { background: theme?.secondaryColor || '#f59e0b' }; // Default amber-500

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
    const [productSearchTerm, setProductSearchTerm] = useState('');
    const [showProductDropdown, setShowProductDropdown] = useState(false);
    const [filteredProducts, setFilteredProducts] = useState([]);
    const [globalRate24, setGlobalRate24] = useState(0);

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

    // --- Other Charges State ---
    const [showOtherChargesModal, setShowOtherChargesModal] = useState(false);
    const [otherCharges, setOtherCharges] = useState([]);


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

    // Save Persisted Branch Preference
    useEffect(() => {
        if (selectedBranch) {
            localStorage.setItem('pos_last_branch', selectedBranch);
        }
    }, [selectedBranch]);

    const fetchInitialData = async () => {
        try {
            const results = await Promise.allSettled([
                api.get('/products'),
                api.get('/customers'),
                api.get('/company'),
                api.get('/users'),
                api.get('/metal-prices'),
                api.get('/branches'),
                api.get('/categories')
            ]);

            const [prodRes, custRes, compRes, userRes, rateRes, branchRes, catRes] = results;

            if (prodRes.status === 'fulfilled') setProducts(prodRes.value.data);
            else console.error("Products load failed", prodRes.reason);

            if (custRes.status === 'fulfilled') setCustomers(custRes.value.data);
            else console.error("Customers load failed", custRes.reason);

            if (compRes.status === 'fulfilled') {
                setCompanyProfile(compRes.value.data);
                setInvoiceSettings(compRes.value.data?.invoiceSettings);
            } else console.error("Company load failed", compRes.reason);

            if (userRes.status === 'fulfilled') {
                setUsers(userRes.value.data);
                // Restore Salesman
                const storedUser = JSON.parse(localStorage.getItem('user') || '{}');
                if (storedUser?.id) setSalesmanId(storedUser.id);
            } else console.error("Users load failed", userRes.reason);

            if (rateRes.status === 'fulfilled') {
                setMetalRates(rateRes.value.data || []);
                if (rateRes.value.data && rateRes.value.data.length > 0) {
                    const standardRate = rateRes.value.data.find(r => r.purity === '99.50' || r.name?.includes('Standard'))?.rate;
                    setGlobalRate24(standardRate || rateRes.value.data[0].rate);
                }
            } else console.error("Metal Rates load failed", rateRes.reason);

            if (branchRes.status === 'fulfilled') {
                setBranches(branchRes.value.data);
                // Set default branch
                const storedUser = JSON.parse(localStorage.getItem('user') || '{}');
                const lastBranch = localStorage.getItem('pos_last_branch');

                if ((storedUser.role === 'admin' || storedUser.branchType === 'HEAD_OFFICE') && !selectedBranch && branchRes.value.data.length > 0) {
                    if (lastBranch && branchRes.value.data.some(b => b.id == lastBranch)) {
                        setSelectedBranch(lastBranch);
                    } else {
                        setSelectedBranch(branchRes.value.data[0].id);
                    }
                }
            } else {
                console.error("Branches load failed", branchRes.reason);
                toast.error("Failed to load branches");
            }

            if (catRes.status === 'fulfilled') setCategories(catRes.value.data);
            else console.error("Categories load failed", catRes.reason);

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
                    toast.info("Session Restored");
                } catch (e) { console.error(e); }
            }

        } catch (err) {
            console.error(err);
            toast.error(`Critical error: ${err.message || 'Unknown error'}`);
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

    // --- Keyboard Shortcuts ---
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'F1') {
                e.preventDefault();
                toast.info("Shortcuts: F2 (Search), F4 (Customer), F10 (Make Payment), ESC (Close)");
            }
            if (e.key === 'F2') {
                e.preventDefault();
                barcodeInputRef.current?.focus();
            }
            if (e.key === 'F4') {
                e.preventDefault();
                setShowCustomerModal(true);
            }
            if (e.key === 'F7') {
                e.preventDefault();
                handleHold();
            }
            if (e.key === 'F10') {
                e.preventDefault();
                if (cart.length > 0) initiatePayment();
                else toast.warning("Cart is empty");
            }
            if (e.key === 'Escape') {
                if (showPaymentModal) setShowPaymentModal(false);
                else if (showCustomerModal) setShowCustomerModal(false);
                else if (showOtherChargesModal) setShowOtherChargesModal(false);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [showPaymentModal, showCustomerModal, showOtherChargesModal, cart, customer, txType, salesmanId, selectedBranch]); // Updated dependencies

    const handleHold = () => {
        if (cart.length > 0) {
            // HOLD CURRENT BILL
            const billData = {
                cart, customer, txType, salesmanId, selectedBranch,
                timestamp: new Date().toISOString(),
                total: totals.grandTotal
            };
            const heldBills = JSON.parse(localStorage.getItem('pos_held_bills') || '[]');
            heldBills.push(billData);
            localStorage.setItem('pos_held_bills', JSON.stringify(heldBills));

            clearSession();
            toast.info("Bill Put on Hold");
        } else {
            // RESTORE LAST HELD BILL
            const heldBills = JSON.parse(localStorage.getItem('pos_held_bills') || '[]');
            if (heldBills.length === 0) {
                toast.info("No held bills to restore");
                return;
            }
            const lastBill = heldBills.pop();
            localStorage.setItem('pos_held_bills', JSON.stringify(heldBills));

            setCart(lastBill.cart || []);
            setCustomer(lastBill.customer || null);
            setTxType(lastBill.txType || 'Sale');
            setSalesmanId(lastBill.salesmanId || '');
            if (lastBill.selectedBranch) setSelectedBranch(lastBill.selectedBranch);

            toast.success(`Restored Bill (₹${lastBill.total})`);
        }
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

    // --- Calculation and Effects ---
    useEffect(() => {
        calculateTotals();
    }, [cart, otherCharges]); // Added otherCharges dependency

    const calculateTotals = () => {
        let qty = 0, grossWt = 0, netWt = 0, stoneCharge = 0, subTotal = 0, tax = 0, grandTotal = 0;

        cart.forEach(item => {
            const line = calculateLineTotal(item);
            qty += parseInt(item.quantity) || 0;
            grossWt += parseFloat(item.grossWeight) || 0;
            netWt += parseFloat(item.netWeight) || 0;
            stoneCharge += parseFloat(item.stoneCharges) || 0;
            subTotal += line.base; // Fixed
            tax += line.tax;
            grandTotal += line.total;
        });

        // Add Other Charges
        const otherChargesTotal = otherCharges.reduce((sum, c) => sum + (parseFloat(c.total) || 0), 0);
        const otherChargesTax = otherCharges.reduce((sum, c) => sum + (parseFloat(c.gstAmount) || 0), 0);

        grandTotal += otherChargesTotal;
        tax += otherChargesTax;

        // Round off logic
        const rounded = Math.round(grandTotal);
        const roundDiff = rounded - grandTotal;

        setTotals({
            qty, grossWt: grossWt.toFixed(3), netWt: netWt.toFixed(3),
            stoneCharge: stoneCharge.toFixed(2),
            subTotal: subTotal.toFixed(2),
            tax: tax.toFixed(2),
            otherCharges: otherChargesTotal.toFixed(2),
            roundOff: roundDiff.toFixed(2),
            grandTotal: rounded.toFixed(2)
        });
    };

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


    // Calculate totals including other charges
    const calculateGrandTotal = () => {
        const itemsTotal = cart.reduce((sum, item) => sum + (parseFloat(item.total) || 0), 0);
        const chargesTotal = otherCharges.reduce((sum, c) => sum + (parseFloat(c.total) || 0), 0);
        const discountStart = parseFloat(discount) || 0; // Assuming 'discount' state exists

        let final = itemsTotal + chargesTotal - discountStart;

        // Round off logic
        const rounded = Math.round(final);
        const roundDiff = rounded - final;

        return {
            subTotal: itemsTotal,
            otherChargesTotal: chargesTotal,
            totalBeforeRound: final,
            roundOff: roundDiff,
            grandTotal: rounded
        };
    };

    // const totals = calculateGrandTotal(); // REMOVED DUPLICATE

    const handleOtherChargesSave = (charges, total) => {
        setOtherCharges(charges);
        // Recalculate will happen via render
    };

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

            // Clear input immediately to prevent double scans
            setStagingItem(prev => ({ ...prev, barcode: '' }));

            let foundItem = null;
            const product = products.find(p => p.barcode === code || p.id.toString() === code);

            if (product) {
                const rateObj = metalRates.find(r =>
                    (r.metalType || '').toLowerCase().includes((product.purity || '').toLowerCase()) ||
                    (product.category?.name && (r.metalType || '').toLowerCase().includes((product.category.name || '').toLowerCase()))
                );
                const rate = rateObj ? parseFloat(rateObj.ratePerGram) : 0;
                foundItem = {
                    barcode: product.barcode || '',
                    product: product,
                    productId: product.id,
                    productName: product.name,
                    quantity: 1,
                    grossWeight: product.grossWeight || 0,
                    stoneWeight: product.stoneWeight || 0,
                    netWeight: product.netWeight || 0,
                    purity: product.purity || '91.6',
                    boardRate: rate,
                    metalRate: 0,
                    makingCharge: product.makingCharge || 0,
                    makingChargeType: product.makingChargeType || 'per_gram',
                    stoneCharges: product.stoneCharges || 0,
                    taxPercent: product.taxRate || 3,
                    unitPrice: product.price || 0,
                    categoryId: product.categoryId || '',
                    hsnCode: product.hsnCode || ''
                };
            } else {
                // 2. Try Backend Individual Item Lookup
                try {
                    const { data } = await api.get(`/barcodes/scan/${code}?branchId=${selectedBranch}`);

                    // Determine Metal Rate if possible
                    let rate = 0;
                    if (data.product) {
                        const rateObj = metalRates.find(r =>
                            (r.metalType || '').toLowerCase().includes((data.product.purity || '').toLowerCase()) ||
                            (data.product.category?.name && (r.metalType || '').toLowerCase().includes((data.product.category.name || '').toLowerCase()))
                        );
                        rate = rateObj ? parseFloat(rateObj.ratePerGram) : 0;
                    }

                    // Use values from Barcode Line if available, else fallback to product defaults
                    const itemTouch = data.touch ? parseFloat(data.touch) : (data.product?.purity || '91.6');
                    const itemStoneCharge = data.stoneCharge ? parseFloat(data.stoneCharge) : (data.product?.stoneCharges || 0);

                    foundItem = {
                        barcode: data.barcodeNo,
                        product: data.product,
                        productId: data.productId,
                        productName: data.product?.name || 'Unknown Item',
                        quantity: 1,
                        grossWeight: parseFloat(data.grossWeight) || 0,
                        stoneWeight: parseFloat(data.stoneWeight) || 0,
                        netWeight: parseFloat(data.netWeight) || 0,
                        purity: itemTouch,
                        boardRate: rate,
                        metalRate: 0,
                        makingCharge: data.product?.makingCharge || 0,
                        makingChargeType: data.product?.makingChargeType || 'per_gram',
                        stoneCharges: itemStoneCharge,
                        taxPercent: data.product?.taxRate || 3,
                        unitPrice: data.product?.price || 0,
                        categoryId: data.product?.categoryId || '',
                        hsnCode: data.product?.hsnCode || ''
                    };
                    toast.success("Item Found");
                } catch (err) {
                    toast.error("Product not found!");
                    if (barcodeInputRef.current) barcodeInputRef.current.focus();
                    return;
                }
            }

            if (foundItem) {
                // --- AUTO INSERT LOGIC ---

                // 1. Calculate Derived Values (Engine)
                if (parseFloat(foundItem.boardRate) > 0) {
                    const nw = Math.max(0, parseFloat(foundItem.grossWeight || 0) - parseFloat(foundItem.stoneWeight || 0));
                    const results = JewelleryPurchaseCalculationEngine.calculateRow({
                        netWeight: nw,
                        baseTouch: parseFloat(foundItem.purity) || 91.6,
                        touch: parseFloat(foundItem.purity) || 91.6,
                        boardRate: globalRate24 > 0 ? globalRate24 : parseFloat(foundItem.boardRate), // Use Global Rate
                        gstPercent: parseFloat(foundItem.taxPercent) || 3,
                        stoneAmount: parseFloat(foundItem.stoneCharges) || 0
                    });

                    foundItem.metalRate = results.finalRate;
                    foundItem.rate995 = results.rate995;
                    foundItem.gstLessRate = results.gstLessRate;
                    foundItem.netWeight = parseFloat(nw.toFixed(3));
                    if (globalRate24 > 0) foundItem.boardRate = globalRate24; // Ensure item gets global rate
                }

                // 2. Increment if already exists
                const existingIndex = cart.findIndex(item => item.barcode === foundItem.barcode);
                if (existingIndex >= 0) {
                    const newCart = [...cart];
                    newCart[existingIndex].quantity = (parseFloat(newCart[existingIndex].quantity) || 0) + 1;
                    setCart(newCart);
                    setStagingItem({ ...getInitialStagingItem(), barcode: '' });
                    setProductSearchTerm('');
                    toast.success("Quantity Increased");
                    setTimeout(() => { if (barcodeInputRef.current) barcodeInputRef.current.focus(); }, 100);
                    return;
                }

                // 3. Lock Item
                try {
                    await api.post('/barcodes/lock', { barcode: foundItem.barcode });
                } catch (err) {
                    if (err.response?.status === 409) {
                        const locker = err.response.data.lockedBy;
                        toast.error(`Item is locked by ${locker?.name || 'another user'}`);
                        return;
                    }
                    toast.error("Could not lock item.");
                    return;
                }

                // Add to Cart
                setCart(prev => [...prev, { ...foundItem, id: Date.now() }]);
                setStagingItem({ ...getInitialStagingItem(), barcode: '' }); // Clear input & ready for next scan
                setProductSearchTerm(''); // Clear search term

                // Keep focus on barcode input
                setTimeout(() => {
                    if (barcodeInputRef.current) barcodeInputRef.current.focus();
                }, 100);
            }
        }
    };

    const handleProductSearch = (term) => {
        setProductSearchTerm(term);
        if (term.trim() === '') {
            setFilteredProducts([]);
            setShowProductDropdown(false);
            return;
        }

        const lowerTerm = term.toLowerCase();
        const filtered = products.filter(p =>
            p.name.toLowerCase().includes(lowerTerm) ||
            (p.categoryName && p.categoryName.toLowerCase().includes(lowerTerm))
        );
        setFilteredProducts(filtered);
        setShowProductDropdown(true);
    };

    const handleManualProductSelect = (product) => {
        setStagingItem(prev => ({
            ...prev,
            product: product,
            productId: product.id,
            productName: product.name,
            categoryId: product.categoryId,
            barcode: '', // Ensure barcode is empty for manual entry
            // Set defaults if available
            purity: product.purity || prev.purity || '91.60',
            makingCharge: product.makingCharge || 0,
            makingChargeType: product.makingChargeType || 'per_gram',
            stoneCharges: product.stoneCharges || 0,
            taxPercent: product.taxPercent || 3,
            unitPrice: product.price || 0,
            // Use Global Rate
            boardRate: globalRate24,
            // Clear weights for manual entry
            grossWeight: '',
            stoneWeight: '',
            netWeight: '',
        }));
        setProductSearchTerm(product.name);
        setShowProductDropdown(false);
    };

    const handleGlobalRateChange = (newRate) => {
        const rate = parseFloat(newRate) || 0;
        setGlobalRate24(rate);

        // Update Staging Item
        setStagingItem(prev => ({ ...prev, boardRate: rate }));

        // Update Cart Items
        setCart(prevCart => prevCart.map(item => {
            const nw = Math.max(0, parseFloat(item.grossWeight || 0) - parseFloat(item.stoneWeight || 0));

            // Recalculate using Engine
            if (rate > 0) {
                const results = JewelleryPurchaseCalculationEngine.calculateRow({
                    netWeight: nw,
                    touch: parseFloat(item.purity) || 91.6,
                    baseTouch: parseFloat(item.purity) || 91.6,
                    boardRate: rate,
                    gstPercent: parseFloat(item.taxPercent) || 3,
                    stoneAmount: parseFloat(item.stoneCharges) || 0
                });
                return {
                    ...item,
                    boardRate: rate,
                    metalRate: results.finalRate,
                    gstLessRate: results.gstLessRate,
                    rate995: results.rate995
                };
            }
            return { ...item, boardRate: rate };
        }));
    };

    const addToGrid = async () => {
        if (!stagingItem.product) { toast.warning("Scan a product"); return; }
        if (parseFloat(stagingItem.quantity) <= 0) return;

        // Check if already in cart
        const existingIndex = cart.findIndex(item => item.barcode === stagingItem.barcode && item.barcode !== '');
        if (existingIndex >= 0) {
            const newCart = [...cart];
            newCart[existingIndex].quantity = (parseFloat(newCart[existingIndex].quantity) || 0) + (parseFloat(stagingItem.quantity) || 1);
            setCart(newCart);
            toast.success("Quantity Updated");
            setStagingItem(getInitialStagingItem());
            barcodeInputRef.current?.focus();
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

    const handlePaymentConfirm = async (paymentResult) => {
        // paymentResult: { amounts, details, totals }

        const payments = [];
        const { amounts, details } = paymentResult;

        if (parseFloat(amounts.cash) > 0) payments.push({ method: 'Cash', amount: parseFloat(amounts.cash) });
        if (parseFloat(amounts.card) > 0) payments.push({ method: 'Card', amount: parseFloat(amounts.card), ...details }); // details has bankName, cardNumber etc
        if (parseFloat(amounts.online) > 0) payments.push({ method: 'Online', amount: parseFloat(amounts.online), ...details });
        if (parseFloat(amounts.credit) > 0) payments.push({ method: 'Credit', amount: parseFloat(amounts.credit), ...details });
        if (parseFloat(amounts.voucher) > 0) payments.push({ method: 'Voucher', amount: parseFloat(amounts.voucher) });
        if (parseFloat(amounts.oldGold) > 0) payments.push({ method: 'Exchange', amount: parseFloat(amounts.oldGold) });

        const totalPaid = payments.reduce((s, p) => s + p.amount, 0);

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
            paymentMethod: payments.length === 1 ? payments[0].method : 'Split',
            paidAmount: totalPaid,
            roundOffAmount: totals.roundOff,
            salesmanId: salesmanId ? parseInt(salesmanId) : null,
            payments: payments,
            otherChargeDetails: otherCharges,
            discountAmount: parseFloat(amounts.discount) || 0
        };

        try {
            const res = await api.post('/sales', payload);
            toast.success(`invoice #${res.data.invoiceNumber} Saved!`);

            setLastSale(res.data);
            setShowPaymentModal(false);
            clearSession();

            setTimeout(() => handlePrint(), 200);

        } catch (err) {
            console.error(err);
            toast.error("Checkout Failed");
        }
    };

    return (

        <div className="flex flex-col h-full bg-[#f0f0f0]">

            <div className="flex flex-1 overflow-hidden p-2 gap-2">
                {/* Main POS Area */}
                <div className="flex-1 flex flex-col bg-white border border-gray-300 shadow-sm rounded-sm h-full">

                    {/* Voucher Details Header */}
                    <div className="p-3 bg-[#f1f5f9] border-b border-gray-200 grid grid-cols-4 gap-4 text-xs">
                        <div>
                            <label className="block text-gray-500 mb-1">Voucher Type</label>
                            <input className="w-full border border-gray-300 px-2 py-1 rounded-sm bg-white focus:border-blue-500 outline-none" value="Sales Invoice" disabled />
                        </div>
                        <div>
                            <label className="block text-gray-500 mb-1">Date</label>
                            <input className="w-full border border-gray-300 px-2 py-1 rounded-sm bg-white focus:border-blue-500 outline-none" value={new Date().toLocaleDateString()} disabled />
                        </div>
                        <div>
                            <label className="block text-gray-500 mb-1">Invoice No</label>
                            <input className="w-full border border-gray-300 px-2 py-1 rounded-sm bg-white focus:border-blue-500 outline-none font-bold text-[#2c3e50]" value={'AUTO'} disabled />
                        </div>
                        <div>
                            <label className="block text-gray-500 mb-1">Customer</label>
                            <div className="flex">
                                <input className="flex-1 border border-gray-300 px-2 py-1 rounded-l-sm bg-white focus:border-blue-500 outline-none" value={customer?.name || 'Walk-in'} readOnly />
                                <button onClick={() => setShowCustomerModal(true)} className="bg-[#2c3e50] text-white px-2 rounded-r-sm hover:bg-[#1e293b]">+</button>
                            </div>
                        </div>
                    </div>

                    {/* Dense Grid */}
                    <div className="flex-1 overflow-auto bg-white relative">
                        <div className="min-w-full inline-block align-middle">
                            <table className="w-full border-collapse text-[12px]">
                                <thead className="bg-[#f8fafc] text-[#475569] sticky top-0 z-10 shadow-sm">
                                    <tr>
                                        <th className="border-b border-r border-gray-200 px-2 py-1.5 font-semibold text-left w-10">#</th>
                                        <th className="border-b border-r border-gray-200 px-2 py-1.5 font-semibold text-left">Item Name</th>
                                        <th className="border-b border-r border-gray-200 px-2 py-1.5 font-semibold text-left w-32">Barcode</th>
                                        <th className="border-b border-r border-gray-200 px-2 py-1.5 font-semibold text-right w-16">Qty</th>
                                        <th className="border-b border-r border-gray-200 px-2 py-1.5 font-semibold text-right w-20">Gross Wt</th>
                                        <th className="border-b border-r border-gray-200 px-2 py-1.5 font-semibold text-right w-20">Stone Wt</th>
                                        <th className="border-b border-r border-gray-200 px-2 py-1.5 font-semibold text-right w-20">Net Wt</th>
                                        <th className="border-b border-r border-gray-200 px-2 py-1.5 font-semibold text-right w-16">Purity</th>
                                        <th className="border-b border-r border-gray-200 px-2 py-1.5 font-semibold text-right w-24">Rate</th>
                                        <th className="border-b border-r border-gray-200 px-2 py-1.5 font-semibold text-right w-20">Making</th>
                                        <th className="border-b border-r border-gray-200 px-2 py-1.5 font-semibold text-right w-20">Tax %</th>
                                        <th className="border-b border-gray-200 px-2 py-1.5 font-semibold text-right w-28">Amount</th>
                                        <th className="border-b border-l border-gray-200 px-2 py-1.5 font-semibold text-center w-8"></th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {cart.map((item, index) => (
                                        <tr key={index} className="border-b border-gray-100 hover:bg-blue-50 transition-colors cursor-pointer" onClick={() => {
                                            const newQty = prompt("Enter Quantity:", item.quantity);
                                            if (newQty && !isNaN(newQty)) {
                                                const q = parseFloat(newQty);
                                                if (q <= 0) removeFromCart(item.id);
                                                else {
                                                    setCart(prev => prev.map((it, i) => i === index ? { ...it, quantity: q } : it));
                                                }
                                            }
                                        }}>
                                            <td className="border-r border-gray-100 px-2 py-1 text-center text-gray-500">{index + 1}</td>
                                            <td className="border-r border-gray-100 px-2 py-1 font-medium text-[#2c3e50]">{item.productName}</td>
                                            <td className="border-r border-gray-100 px-2 py-1 text-gray-500 font-mono text-[11px]">{item.barcode}</td>
                                            <td className="border-r border-gray-100 px-2 py-1 text-right font-bold text-blue-600 bg-blue-50/50">{item.quantity}</td>
                                            <td className="border-r border-gray-100 px-2 py-1 text-right">{parseFloat(item.grossWeight).toFixed(3)}</td>
                                            <td className="border-r border-gray-100 px-2 py-1 text-right text-gray-500">{parseFloat(item.stoneWeight).toFixed(3)}</td>
                                            <td className="border-r border-gray-100 px-2 py-1 text-right font-medium">{parseFloat(item.netWeight).toFixed(3)}</td>
                                            <td className="border-r border-gray-100 px-2 py-1 text-right text-gray-500">{item.purity}</td>
                                            <td className="border-r border-gray-100 px-2 py-1 text-right">{parseFloat(item.boardRate).toFixed(2)}</td>
                                            <td className="border-r border-gray-100 px-2 py-1 text-right text-gray-500">{parseFloat(item.makingCharge).toFixed(2)}</td>
                                            <td className="border-r border-gray-100 px-2 py-1 text-right text-gray-500">{item.taxPercent}%</td>
                                            <td className="border-r border-gray-100 px-2 py-1 text-right font-bold text-[#2c3e50]">
                                                {(
                                                    (parseFloat(item.unitPrice || 0) > 0 ? parseFloat(item.unitPrice) * parseFloat(item.quantity) :
                                                        ((parseFloat(item.netWeight) * parseFloat(item.metalRate)) +
                                                            parseFloat(item.makingCharge) +
                                                            parseFloat(item.stoneCharges))) * parseFloat(item.quantity)
                                                ).toFixed(2)}
                                            </td>
                                            <td className="border-l border-gray-100 px-1 py-1 text-center" onClick={(e) => { e.stopPropagation(); removeFromCart(item.id); }}>
                                                <button className="text-red-400 hover:text-red-600">×</button>
                                            </td>
                                        </tr>
                                    ))}
                                    {/* Empty Rows Filler */}
                                    {Array.from({ length: Math.max(0, 12 - cart.length) }).map((_, i) => (
                                        <tr key={`empty-${i}`} className="border-b border-gray-50 h-8">
                                            <td className="border-r border-gray-50 px-2"></td>
                                            <td className="border-r border-gray-50 px-2"></td>
                                            <td className="border-r border-gray-50 px-2"></td>
                                            <td className="border-r border-gray-50 px-2"></td>
                                            <td className="border-r border-gray-50 px-2"></td>
                                            <td className="border-r border-gray-50 px-2"></td>
                                            <td className="border-r border-gray-50 px-2"></td>
                                            <td className="border-r border-gray-50 px-2"></td>
                                            <td className="border-r border-gray-50 px-2"></td>
                                            <td className="border-r border-gray-50 px-2"></td>
                                            <td className="border-r border-gray-50 px-2"></td>
                                            <td className="border-r border-gray-50 px-2"></td>
                                            <td className="border-l border-gray-50 px-2"></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Manual Input Row (Bottom of Grid) */}
                    <div className="bg-[#f8fafc] border-t border-gray-200 p-2 flex gap-2 items-center">
                        <input
                            ref={barcodeInputRef}
                            value={stagingItem.barcode}
                            onChange={(e) => setStagingItem(prev => ({ ...prev, barcode: e.target.value }))}
                            onKeyDown={handleBarcodeScan}
                            placeholder="Scan Barcode (F10)"
                            className="border border-gray-300 px-3 py-1.5 rounded-sm w-48 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-200 outline-none"
                        />
                        <span className="text-xs text-gray-400">or Press F2 to Search Item</span>
                    </div>

                </div>

                {/* Right Side Panel (Totals) */}
                <div className="w-64 bg-[#f8fafc] border border-gray-300 rounded-sm flex flex-col">
                    <div className="bg-[#e2e8f0] px-3 py-2 font-bold text-[#2c3e50] text-xs uppercase border-b border-gray-300">
                        Summary
                    </div>
                    <div className="flex-1 p-4 flex flex-col gap-3 text-sm">
                        <div className="flex justify-between">
                            <span className="text-gray-500">Gross Wt</span>
                            <span className="font-medium">{totals.grossWt}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-gray-500">Net Wt</span>
                            <span className="font-medium">{totals.netWt}</span>
                        </div>
                        <div className="h-px bg-gray-200 my-1"></div>
                        <div className="flex justify-between">
                            <span className="text-gray-500">Sub Total</span>
                            <span className="font-medium">{totals.subTotal}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-gray-500">Tax</span>
                            <span className="font-medium text-red-500">+{totals.tax}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-gray-500">Other</span>
                            <span className="font-medium text-blue-500">+{totals.otherCharges}</span>
                        </div>
                    </div>
                    <div className="bg-[#2c3e50] text-white p-4">
                        <div className="text-xs opacity-70 uppercase tracking-wider mb-1">Grand Total</div>
                        <div className="text-3xl font-bold">₹ {Math.round(totals.grandTotal).toFixed(2)}</div>
                    </div>
                </div>

            </div>

            {/* Footer Action Bar */}
            <div className="bg-[#2c3e50] text-white p-1 flex items-center justify-between text-xs select-none shadow-lg z-20">
                <div className="flex gap-0.5">
                    {[
                        { key: 'F1', label: 'Help', action: () => toast.info("Shortcuts: F2 (Search), F4 (Customer), F10 (Make Payment), ESC (Close)") },
                        { key: 'F2', label: 'Search', action: () => barcodeInputRef.current?.focus() },
                        { key: 'F4', label: 'Customer', action: () => setShowCustomerModal(true) },
                        { key: 'F7', label: 'Hold', action: () => handleHold() },
                        { key: 'F10', label: 'Save', action: () => cart.length > 0 ? initiatePayment() : toast.warning("Cart is empty") },
                        { key: 'Esc', label: 'Close', action: () => { setShowPaymentModal(false); setShowCustomerModal(false); } },
                    ].map(btn => (
                        <button
                            key={btn.key}
                            onClick={btn.action}
                            className="flex flex-col items-center bg-[#334155] hover:bg-[#475569] active:bg-[#1e293b] px-4 py-1.5 min-w-[70px] border-r border-[#1e293b] transition-colors rounded-none outline-none group"
                        >
                            <span className="font-bold text-yellow-400 mb-0.5 group-hover:text-yellow-300">{btn.key}</span>
                            <span className="text-[10px] uppercase font-medium">{btn.label}</span>
                        </button>
                    ))}
                </div>

                <div className="flex items-center gap-4 px-4">
                    <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
                        <span className="font-medium">Ready</span>
                    </div>
                </div>
            </div>

            {/* PAYMENT MODAL */}
            <CashTransactionModal
                isOpen={showPaymentModal}
                onClose={() => setShowPaymentModal(false)}
                onConfirm={handlePaymentConfirm}
                totals={totals}
                customer={customer}
            />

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
                                <div className="p-4 rounded-xl text-white space-y-2" style={secondaryStyle}>
                                    <label className="text-[10px] font-bold uppercase tracking-widest text-white/80">GST Lookup</label>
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

                                <button type="submit" style={primaryStyle} className="w-full h-12 text-white rounded-xl font-bold uppercase tracking-widest shadow-lg shadow-blue-200 mt-4 hover:opacity-90">Create Customer</button>
                            </form>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* OTHER CHARGES MODAL */}
            <OtherChargesModal
                isOpen={showOtherChargesModal}
                onClose={() => setShowOtherChargesModal(false)}
                onSave={(charges) => setOtherCharges(charges)}
                initialCharges={otherCharges}
            />

            <div style={{ display: 'none' }}>
                <DynamicInvoice ref={componentRef} printData={lastSale} companyProfile={companyProfile} invoiceSettings={invoiceSettings} />
            </div>
        </div >
    );
}

const InputGroup = ({ label, width, value, onChange, readOnly, bg = 'bg-white', italicLabel, type = 'text', align = 'right' }) => {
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
};

const SummaryBlock = ({ label, value, unit, highlight }) => {
    return (
        <div className="bg-teal-900 rounded p-2 border border-teal-800 relative overflow-hidden">
            {highlight && <div className="absolute top-0 right-0 w-6 h-6 bg-teal-500 blur-xl opacity-20" />}
            <p className="text-[9px] font-bold text-teal-300 uppercase tracking-wide mb-0.5 opacity-80">{label}</p>
            <p className={`text-lg font-black leading-none ${highlight ? 'text-amber-400' : 'text-slate-100'}`}>{value} <span className="text-[10px] font-bold text-teal-500 ml-0.5">{unit}</span></p>
        </div>
    );
};

