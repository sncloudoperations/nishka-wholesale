import { useState, useEffect, useRef } from 'react';
import api, { getServerUrl } from '@/lib/api';
import { FiSearch, FiUser, FiX, FiPlus, FiTrash2, FiCreditCard, FiMonitor, FiShoppingCart, FiClock, FiCalendar, FiEdit2, FiStar, FiZap } from 'react-icons/fi';
import { useReactToPrint } from 'react-to-print';
import { toast } from 'react-toastify';
import { motion, AnimatePresence } from 'framer-motion';
import { getTerminalId, checkTerminalAccess } from '@/lib/terminal';
import SearchableSelect from '@/components/SearchableSelect';
import DynamicInvoice from '@/components/DynamicInvoice';
import MetalRatePulse from '@/components/MetalRatePulse';

export default function POS() {
    const [products, setProducts] = useState([]);
    const [customers, setCustomers] = useState([]);

    // Parse user from localStorage safely at top level for UI use
    const [user, setUser] = useState(null);
    const [terminal, setTerminal] = useState(null);
    const [metalRates, setMetalRates] = useState([]);
    const [branches, setBranches] = useState([]);
    const [selectedBranch, setSelectedBranch] = useState('');

    useEffect(() => {
        const stored = localStorage.getItem('user');
        if (stored) {
            const parsed = JSON.parse(stored);
            setUser(parsed);
            setCashier(parsed);
        }

        // Fetch terminal details
        checkTerminalAccess().then(res => {
            if (res.authorized && res.terminal) {
                setTerminal(res.terminal);
                if (res.terminal.branchId) {
                    setSelectedBranch(res.terminal.branchId);
                }
            }
        });
    }, []);


    // Fetch branches for Admin to populate selector
    useEffect(() => {
        const isGlobal = user?.role === 'admin' || user?.branchType === 'HEAD_OFFICE';
        if (isGlobal) {
            api.get('/branches').then(res => setBranches(res.data)).catch(console.error);
        }
    }, [user]);

    const [cart, setCart] = useState([]);
    const [search, setSearch] = useState('');
    const [customerId, setCustomerId] = useState('');
    const [customerName, setCustomerName] = useState('');
    const [saleDate, setSaleDate] = useState(new Date().toISOString().split('T')[0]); // Backdating

    // Salesman Selection
    const [salesmanId, setSalesmanId] = useState('');
    const [availableSalesmen, setAvailableSalesmen] = useState([]);

    // Customer Search
    const [customerSearch, setCustomerSearch] = useState('');
    const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
    const [branchFilter, setBranchFilter] = useState(''); // Added missing state
    const dropdownRef = useRef(null);

    // New Customer Modal
    const [showCustomerModal, setShowCustomerModal] = useState(false);
    const [newCustomerData, setNewCustomerData] = useState({
        name: '',
        phone: '',
        email: '',
        address: '',
        city: '',
        state: '',
        pincode: '',
        gstin: '',
        partyType: 'B2C'
    });
    const [verifyingGST, setVerifyingGST] = useState(false);
    const [gstVerified, setGstVerified] = useState(false);

    // Payment Modal
    const [showPaymentModal, setShowPaymentModal] = useState(false);
    const [paymentData, setPaymentData] = useState({ method: 'Cash', paidAmount: '', notes: '' });
    const [addedPayments, setAddedPayments] = useState([]); // For Split Payments
    const [lastSale, setLastSale] = useState(null); // Store last sale for printing

    // History Modal
    const [showHistoryModal, setShowHistoryModal] = useState(false);
    const [salesHistory, setSalesHistory] = useState([]);
    const [selectedHistorySale, setSelectedHistorySale] = useState(null); // For detail view

    // Numpad Support
    const [activeInput, setActiveInput] = useState('search'); // 'search' or cartItemId
    const [invoiceSettings, setInvoiceSettings] = useState(null);
    const [companyProfile, setCompanyProfile] = useState(null);
    const [customerBalance, setCustomerBalance] = useState(0);
    const [cashier, setCashier] = useState(null);
    const [sessionTime, setSessionTime] = useState('');

    // Round Off State
    const [roundOff, setRoundOff] = useState(0);

    // Restore POS state on mount or when user changes
    useEffect(() => {
        if (user?.id) {
            const storedPosState = localStorage.getItem(`pos_state_${user.id}`);
            if (storedPosState) {
                try {
                    const parsed = JSON.parse(storedPosState);
                    setCart(parsed.cart || []);
                    setCustomerId(parsed.customerId || '');
                    setCustomerName(parsed.customerName || '');
                    setSalesmanId(parsed.salesmanId || '');
                    setSaleDate(parsed.saleDate || new Date().toISOString().split('T')[0]);
                    setRoundOff(parsed.roundOff || 0);
                } catch (e) {
                    console.error('Failed to restore POS state:', e);
                }
            }
        }
    }, [user?.id]);

    // Save POS state whenever it changes
    useEffect(() => {
        if (user?.id) {
            const stateToStore = {
                cart,
                customerId,
                customerName,
                salesmanId,
                saleDate,
                roundOff
            };
            localStorage.setItem(`pos_state_${user.id}`, JSON.stringify(stateToStore));
        }
    }, [cart, customerId, customerName, salesmanId, saleDate, roundOff, user?.id]);

    // Fetch Data
    useEffect(() => {
        // Session time update
        setSessionTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));

        const fetchData = async () => {
            try {
                const [prodRes, custRes, compRes, userRes, rateRes] = await Promise.all([
                    api.get('/products', { params: { branchId: user?.branchId } }),
                    api.get('/customers'),
                    api.get('/company'),
                    api.get('/users'),
                    api.get('/metal-prices')
                ]);
                setProducts(prodRes.data);
                setCustomers(custRes.data);
                setMetalRates(rateRes.data || []);

                // Filter salesmen: match branchId or global (no branch)
                // Also possibly filter by role if needed, but for now allow all users
                const branchUsers = prodRes.data ? userRes.data.filter(u => !u.branchId || u.branchId === user?.branchId) : [];
                setAvailableSalesmen(branchUsers);
                if (compRes.data) {
                    setCompanyProfile(compRes.data);
                }

                // Fetch Branch Specific Settings
                if (user?.branchId) {
                    try {
                        const branchRes = await api.get(`/branches/${user.branchId}`);
                        if (branchRes.data?.invoiceSettings) {
                            setInvoiceSettings(branchRes.data.invoiceSettings);
                        } else if (compRes.data?.invoiceSettings) {
                            // Fallback to company settings if branch settings are empty
                            setInvoiceSettings(compRes.data.invoiceSettings);
                        }
                    } catch (err) {
                        console.error('Failed to load branch settings', err);
                    }
                }
            } catch (err) {
                console.error(err);
                toast.error('Failed to fetch initial data');
            }
        };
        fetchData();
        fetchData();
    }, []);

    // Update Invoice Settings when Branch Changes (for Admin)
    useEffect(() => {
        const updateSettings = async () => {
            if (selectedBranch) {
                try {
                    const { data } = await api.get(`/branches/${selectedBranch}`);
                    if (data?.invoiceSettings && Object.keys(data.invoiceSettings).length > 0) {
                        setInvoiceSettings(data.invoiceSettings);
                    } else {
                        // Fallback to company settings
                        setInvoiceSettings(companyProfile?.invoiceSettings || null);
                    }
                } catch (err) {
                    console.error("Failed to fetch branch settings", err);
                }
            } else if (companyProfile) {
                // Revert to company settings or User Branch settings if deselecting?
                // If user has a branch, we should go back to that.
                if (user?.branchId) {
                    // We need to re-fetch user branch settings or store them. 
                    // For simplicity, let's re-fetch or rely on company if user branch logic handled elsewhere.
                    // Actually, if selectedBranch is "" (All/None), we usually default to company or user branch.
                    // Let's just set to company for now to be safe, or re-run the initial logic?
                    // Initial logic is in mount. 
                    // Better: Fallback to companyProfile.invoiceSettings
                    setInvoiceSettings(companyProfile.invoiceSettings);
                } else {
                    setInvoiceSettings(companyProfile.invoiceSettings);
                }
            }
        };

        if (companyProfile) {
            updateSettings();
        }
    }, [selectedBranch, companyProfile, user]);

    // Fetch Customer Balance when customerId changes
    useEffect(() => {
        const fetchBalance = async () => {
            if (customerId) {
                try {
                    const { data } = await api.get(`/customers/${customerId}/balance`);
                    setCustomerBalance(parseFloat(data.balance || 0));
                } catch (err) {
                    console.error(err);
                }
            } else {
                setCustomerBalance(0);
            }
        };
        fetchBalance();
    }, [customerId]);

    // ... (useEffect for dropdown click outside - lines 50-61, unchanged)

    const handleScan = (e) => {
        if (e.key === 'Enter') {
            const product = products.find(p => p.barcode === search || p.name.toLowerCase().includes(search.toLowerCase()));
            if (product) {
                addToCart(product);
                setSearch('');
            }
        }
    };

    const addToCart = (product) => {
        const existing = cart.find(item => item.id === product.id);
        if (existing) {
            setCart(cart.map(item => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item));
        } else {
            // Find metal rate for this product's purity if available
            const rateObj = metalRates.find(r => r.metalType.toLowerCase().includes(product.purity?.toLowerCase()) || r.metalType.toLowerCase() === 'gold');
            const metalRate = rateObj ? parseFloat(rateObj.ratePerGram) : 0;

            setCart([...cart, {
                ...product,
                quantity: 1,
                discountPercent: 0,
                discountAmount: 0,
                taxRate: parseFloat(product.taxRate || 0),
                isTaxInclusive: product.isTaxInclusive || false,
                // Jewellery Fields
                grossWeight: product.grossWeight || 0,
                netWeight: product.netWeight || 0,
                stoneWeight: product.stoneWeight || 0,
                metalRate: metalRate,
                makingCharge: product.makingCharge || 0,
                makingChargeType: product.makingChargeType || 'per_gram',
                stoneCharges: product.stoneCharges || 0
            }]);
        }
    };

    const updateQuantity = (id, newQty) => {
        if (newQty < 1) return;
        setCart(cart.map(item => item.id === id ? { ...item, quantity: newQty } : item));
    };

    const updateDiscount = (id, type, value) => {
        setCart(cart.map(item => {
            if (item.id === id) {
                let newPercent = item.discountPercent;
                let newAmount = item.discountAmount;

                if (type === 'percent') {
                    newPercent = parseFloat(value) || 0;
                    newAmount = (item.price * newPercent) / 100;
                    newAmount = parseFloat(newAmount.toFixed(2));
                } else if (type === 'amount') {
                    newAmount = parseFloat(value) || 0;
                    newPercent = (newAmount / item.price) * 100;
                    newPercent = parseFloat(newPercent.toFixed(2));
                }

                return { ...item, discountPercent: newPercent, discountAmount: newAmount };
            }
            return item;
        }));
    };

    const removeFromCart = (id) => setCart(cart.filter(item => item.id !== id));

    const updateJewelleryField = (id, field, value) => {
        setCart(cart.map(item => item.id === id ? { ...item, [field]: value } : item));
    };

    // Numpad Input Handler
    const handleNumpadInput = (value) => {
        if (activeInput === 'search') {
            if (value === 'BACK') setSearch(prev => prev.slice(0, -1));
            else if (value === 'CLEAR') setSearch('');
            else setSearch(prev => prev + value);
        }
    };

    // Calculations
    const calcResults = cart.reduce((acc, item) => {
        const qty = parseFloat(item.quantity || 0);
        const rate = parseFloat(item.taxRate || 0);
        const isInc = item.isTaxInclusive || false;

        let basePrice = 0;
        const isJewellery = item.netWeight > 0 || item.purity;

        if (isJewellery) {
            const netWt = parseFloat(item.netWeight || 0);
            const mRate = parseFloat(item.metalRate || 0);
            const mCharge = parseFloat(item.makingCharge || 0);
            const sCharge = parseFloat(item.stoneCharges || 0);

            // Calculation: (Net Weight * (Metal Rate + Making Charge)) + Stone Charges
            // Handle different making charge types
            let labor = 0;
            if (item.makingChargeType === 'per_gram') {
                labor = netWt * mCharge;
            } else if (item.makingChargeType === 'fixed') {
                labor = mCharge;
            } else if (item.makingChargeType === 'percentage') {
                labor = (netWt * mRate * mCharge) / 100;
            }

            basePrice = (netWt * mRate) + labor + sCharge;
        } else {
            basePrice = parseFloat(item.price || 0);
        }

        const disc = parseFloat(item.discountAmount || 0);
        const netPricePerUnit = basePrice - disc;
        const lineGross = qty * netPricePerUnit;

        let lineTax = 0;
        let lineSubTotal = 0;

        if (isInc && rate > 0) {
            lineTax = lineGross - (lineGross / (1 + (rate / 100)));
            lineSubTotal = lineGross - lineTax;
        } else if (rate > 0) {
            lineTax = (lineGross * rate) / 100;
            lineSubTotal = lineGross;
        } else {
            lineSubTotal = lineGross;
        }

        return {
            subTotal: acc.subTotal + lineSubTotal,
            tax: acc.tax + lineTax
        };
    }, { subTotal: 0, tax: 0 });

    const { subTotal, tax } = calcResults;
    const totalBeforeRound = subTotal + tax;
    const total = totalBeforeRound + parseFloat(roundOff || 0);
    const currencySymbol = companyProfile?.currencySymbol || '₹';

    // Auto Round Function
    const handleAutoRound = () => {
        const rounded = Math.round(totalBeforeRound);
        const diff = rounded - totalBeforeRound;
        setRoundOff(diff.toFixed(2));
    };

    // Manual Total Change -> Recalculate Items (Reverse Tax Calc)
    const handleTotalChange = (newTotalStr) => {
        // Allow decimal point while typing
        if (newTotalStr.endsWith('.')) return;

        const matchTotal = parseFloat(newTotalStr);
        if (isNaN(matchTotal)) return;

        // If cart is empty, do nothing
        if (cart.length === 0) return;

        // Calculate Ratio
        // Current Total (Pre-RoundOff) derived from items
        // We need to adjust items so that their sum + tax equals matchTotal
        // This effectively means applying a discount.

        // Reset current discounts first to get "Base Total"
        // Note: This is complex because we need the ORIGINAL prices. 
        // For simplicity in this iteration, we assume current cart state is the base, 
        // OR we rely on the fact that existing discounts are intentional.

        // Simple Approach: Adjust 'Global Discount' distributed via item discounts?
        // Better: Calculate the required reduction ratio.

        if (matchTotal <= 0) return;

        // 1. Calculate current potential total without round off
        const currentTotal = subTotal + tax; // This uses current cart items' net prices

        if (currentTotal === 0) return;

        const ratio = matchTotal / currentTotal;

        // Apply this ratio to the PRICE of items (effectively increasing discount)
        // NewNetPrice = OldNetPrice * ratio
        // DiscountAmount = Price - NewNetPrice

        const newCart = cart.map(item => {
            const currentNet = item.price - (item.discountAmount || 0); // Current net per unit
            const newNet = currentNet * ratio;
            const newDiscountAmt = item.price - newNet;

            return {
                ...item,
                discountAmount: parseFloat(newDiscountAmt.toFixed(2)),
                discountPercent: 0 // Clear percent to avoid conflict, relying on amount
            };
        });

        setCart(newCart);

        // Also reset RoundOff because we absorbed the diff into items
        setRoundOff(0);
    };

    // Checkout
    const componentRef = useRef();
    const handlePrint = useReactToPrint({ contentRef: componentRef });

    const initiateCheckout = () => {
        if (cart.length === 0) { toast.error("Cart is empty"); return; }
        // Validation removed to allow Walk-in customers
        setPaymentData({ ...paymentData, paidAmount: total.toFixed(2), method: 'Cash' });
        setAddedPayments([]); // Reset split payments
        // Auto-select logged in user as salesman if not already selected?
        if (!salesmanId && cashier) setSalesmanId(cashier.id);
        setShowPaymentModal(true);
    };

    const handleAddPayment = () => {
        const amount = parseFloat(paymentData.paidAmount) || 0;
        if (amount <= 0) return;

        const newPayment = { method: paymentData.method, amount: amount };
        const updatedList = [...addedPayments, newPayment];
        setAddedPayments(updatedList);

        // Calc remaining
        const totalPaidSoFar = updatedList.reduce((sum, p) => sum + p.amount, 0);
        const remaining = total - totalPaidSoFar;
        setPaymentData({
            ...paymentData,
            paidAmount: remaining > 0 ? remaining.toFixed(2) : '0',
            method: 'Cash' // Reset method to default? Or keep?
        });
    };

    const removePayment = (index) => {
        const updatedList = addedPayments.filter((_, i) => i !== index);
        setAddedPayments(updatedList);

        // Update balance display input
        const totalPaidSoFar = updatedList.reduce((sum, p) => sum + p.amount, 0);
        setPaymentData({
            ...paymentData,
            paidAmount: (total - totalPaidSoFar).toFixed(2)
        });
    };

    const handleCheckout = async () => {
        try {
            const currentInputAmount = parseFloat(paymentData.paidAmount) || 0;

            let finalPayments = [];
            let finalPaidAmount = 0;

            // Combine added payments with current input if valid
            if (addedPayments.length > 0) {
                finalPayments = [...addedPayments];

                // If there's a value in the input, add it as a payment too (for "Add & Complete")
                if (currentInputAmount > 0) {
                    finalPayments.push({
                        method: paymentData.method,
                        amount: currentInputAmount
                    });
                }

                finalPaidAmount = finalPayments.reduce((sum, p) => sum + p.amount, 0);
            } else {
                // Simple Mode (No split list started)
                if (currentInputAmount < 0) { toast.error("Invalid Amount"); return; }

                // If Credit, allow 0 paidAmount. If Cash/Card, warn if 0? 
                // Actually, 0 paidAmount is valid for Credit. For Cash, it means nothing paid (also kind of valid but unusual without Credit method).

                finalPayments = [{ method: paymentData.method, amount: currentInputAmount }];
                finalPaidAmount = currentInputAmount;
            }

            // Basic Total Validation (Optional: warn if underpaid? Logic handled in backend status)
            // Check Overpayment
            if (finalPaidAmount > total + 1) {
                toast.error(`Paid amount (₹${finalPaidAmount}) cannot exceed Total (₹${total.toFixed(2)})`);
                return;
            }

            // Validate Discounts before sending
            for (const item of cart) {
                if (!item.discountPercent || item.discountPercent === 0) continue; // Skip if no discount

                const effectiveMax = (item.maxDiscount !== null && item.maxDiscount !== undefined) ? item.maxDiscount : 100;
                const effectiveMin = (item.minDiscount !== null && item.minDiscount !== undefined) ? item.minDiscount : 0;

                if (item.discountPercent < effectiveMin || item.discountPercent > effectiveMax) {
                    toast.error(`Discount for ${item.name} must be between ${effectiveMin}% and ${effectiveMax}%`);
                    return;
                }
            }



            const payload = {
                customerId: customerId ? parseInt(customerId) : null,
                customerName: customerName || 'Walk-in Customer',
                branchId: user?.branchId || (selectedBranch ? parseInt(selectedBranch) : null),
                saleDate,
                items: cart.map(item => ({
                    productId: item.id,
                    quantity: item.quantity,
                    unitPrice: item.price,
                    taxPercent: item.taxPercent,
                    discountPercent: item.discountPercent,
                    discountAmount: item.discountAmount,
                    // Jewellery Fields
                    grossWeight: item.grossWeight,
                    netWeight: item.netWeight,
                    stoneWeight: item.stoneWeight,
                    purity: item.purity,
                    metalRate: item.metalRate,
                    makingCharge: item.makingCharge,
                    makingChargeType: item.makingChargeType,
                    stoneCharges: item.stoneCharges
                })),
                paymentMethod: finalPayments.length === 1 ? finalPayments[0].method : 'Split',
                paidAmount: finalPaidAmount,
                terminalId: terminal?.id,
                roundOffAmount: roundOff,
                payments: finalPayments,
                salesmanId: salesmanId ? parseInt(salesmanId) : null
            };

            const res = await api.post('/sales', payload);

            setLastSale(res.data); // Save for printing
            setShowPaymentModal(false);
            // Delay print slightly to allow state update
            setTimeout(() => handlePrint(), 100);

            setCart([]);
            setSearch('');
            setRoundOff(0);
            setSalesmanId(cashier?.id || ''); // Reset to cashier
            localStorage.removeItem(`pos_state_${user?.id}`);
            toast.success('Sale Completed Successfully!');

            // WhatsApp Integration
            const wsSettings = await api.get('/whatsapp/settings').then(r => r.data).catch(() => null);
            if (wsSettings && wsSettings.isActive && wsSettings.apiKey && (customerId || customerName)) {
                const customer = customers.find(c => c.id === customerId);
                const phone = customer?.phone || '';
                if (phone) {
                    let msg = wsSettings.salesTemplate || 'Hello [[customer_name]], your invoice [[bill_no]] for [[total_amount]] is ready.';
                    msg = msg.replace(/\[\[customer_name\]\]/g, customerName || customer?.name || 'Customer')
                        .replace(/\[\[bill_no\]\]/g, res.data.invoiceNumber)
                        .replace(/\[\[total_amount\]\]/g, `₹${total.toFixed(2)}`)
                        .replace(/\[\[company_name\]\]/g, companyProfile?.companyName || 'Our Store');

                    try {
                        await api.post('/whatsapp/send', { mobile: phone, message: msg });
                        toast.info('WhatsApp Invoice Sent!');
                    } catch (wsErr) {
                        console.error('WhatsApp failed:', wsErr);
                    }
                }
            }
        } catch (err) {
            console.error(err);
            toast.error(err.response?.data?.error || 'Checkout Failed');
        }
    };

    const fetchHistory = async () => {
        try {

            const { data } = await api.get('/sales', {
                params: {
                    branchId: user?.branchId,
                    terminalId: terminal?.id
                }
            });
            setSalesHistory(data);
        } catch (err) {
            toast.error('Failed to fetch sales history');
        }
    };

    useEffect(() => {
        if (showHistoryModal) {
            fetchHistory();
        }
    }, [showHistoryModal]);

    const verifyGSTIN = async () => {
        const gstin = newCustomerData.gstin.trim().toUpperCase();
        if (gstin.length !== 15) {
            toast.error("Enter valid 15-digit GSTIN");
            return;
        }
        setVerifyingGST(true);
        try {
            const { data } = await api.get(`/gst/verify/${gstin}`);
            if (data.valid) {
                setNewCustomerData(prev => ({
                    ...prev,
                    gstin: data.gstin,
                    name: data.legalName || data.tradeName || prev.name,
                    address: data.address || prev.address,
                    city: data.city || prev.city,
                    state: data.state || prev.state,
                    pincode: data.pincode || prev.pincode,
                    partyType: 'B2B'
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
            setVerifyingGST(true); // Should be false, wait I made a typo in my thought
            setVerifyingGST(false);
        }
    };

    const handleCreateCustomer = async (e) => {
        e.preventDefault();
        try {
            const { data } = await api.post('/customers', newCustomerData);
            setCustomers([...customers, data]);
            setCustomerId(data.id);
            setCustomerName(data.name);
            setCustomerSearch(data.name);
            setShowCustomerModal(false);
            setNewCustomerData({ name: '', phone: '', email: '', address: '' });
            toast.success('Customer added');
        } catch (err) {
            toast.error('Failed to create customer');
        }
    };

    return (
        <div className="flex h-[calc(100vh-80px)] gap-4 overflow-hidden">

            {/* LEFT PANEL: PRODUCTS (60%) */}
            <div className="flex-[3] flex flex-col bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
                {/* Optimized Header & Search */}
                <div className="bg-white border-b border-slate-100 px-6 py-4 space-y-4 shadow-sm relative z-20">
                    <div className="flex justify-between items-center">
                        <div className="flex items-center gap-4">
                            <div className="h-10 w-10 bg-amber-500 rounded-xl flex items-center justify-center text-white shadow-lg shadow-amber-500/20">
                                <FiZap size={20} />
                            </div>
                            <div>
                                <h1 className="text-xl font-black text-slate-800 tracking-tight leading-none mb-1">POS Checkout</h1>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{terminal?.name || 'Terminal 01'}</p>
                            </div>
                        </div>

                        <MetalRatePulse rates={metalRates} />

                        <div className="flex items-center gap-3">
                            <button onClick={() => setShowHistoryModal(true)} className="flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition-all border border-slate-200 shadow-sm group">
                                <FiClock className="group-hover:rotate-12 transition-transform" />
                                Sales History
                            </button>
                            <div className="h-8 w-px bg-slate-200" />
                            <div className="text-right">
                                <p className="text-[9px] font-black text-slate-400 uppercase tracking-tighter mb-0.5">Session Started</p>
                                <p className="text-sm font-black text-slate-800 tabular-nums leading-none">{sessionTime}</p>
                            </div>
                        </div>
                    </div>

                    <div className="relative">
                        <motion.div
                            initial={false}
                            animate={{ scale: activeInput === 'search' ? 1.01 : 1 }}
                            className="relative shadow-md rounded-2xl overflow-hidden"
                        >
                            <div className={`absolute inset-0 bg-primary/5 transition-opacity duration-300 ${activeInput === 'search' ? 'opacity-100' : 'opacity-0'}`} />
                            <FiSearch className={`absolute left-5 top-1/2 -translate-y-1/2 text-lg transition-colors duration-300 ${activeInput === 'search' ? 'text-primary' : 'text-slate-400'}`} />
                            <input
                                autoFocus
                                className="w-full pl-14 pr-4 h-14 bg-slate-50/50 border-2 border-transparent rounded-2xl outline-none focus:border-primary/30 transition-all text-lg font-medium placeholder:text-slate-300"
                                placeholder="Scan Barcode or Type Product Name..."
                                value={search}
                                onChange={e => { setSearch(e.target.value); setActiveInput('search'); }}
                                onKeyDown={handleScan}
                                onClick={() => setActiveInput('search')}
                            />
                        </motion.div>
                    </div>
                </div>

                {/* Premium Product Grid */}
                <div className="flex-1 overflow-y-auto p-6 bg-slate-50/50 custom-scrollbar">
                    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-6">
                        {products.filter(p => !search || p.name.toLowerCase().includes(search.toLowerCase()) || (p.barcode && p.barcode.includes(search))).map(product => (
                            <motion.div
                                key={product.id}
                                layout
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                whileHover={{ y: -4, shadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)' }}
                                whileTap={{ scale: 0.98 }}
                                className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm transition-all cursor-pointer group relative flex flex-col h-full"
                                onClick={() => {
                                    if (product.stock <= 0) {
                                        toast.error('Out of stock in your branch');
                                        return;
                                    }
                                    addToCart(product);
                                }}>

                                {/* Jewellery Status Badge */}
                                {product.purity && (
                                    <div className="absolute top-6 left-6 z-10 bg-amber-500 text-white text-[9px] font-black px-2 py-0.5 rounded-full shadow-lg shadow-amber-500/20 uppercase tracking-widest">
                                        {product.purity}
                                    </div>
                                )}

                                <div className="aspect-[4/3] bg-slate-50 rounded-xl mb-4 flex items-center justify-center overflow-hidden relative border border-slate-50 group-hover:border-amber-100/50 transition-colors">
                                    {product.imageUrl ? (
                                        <img src={`${getServerUrl()}${product.imageUrl}`} alt={product.name} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
                                    ) : (
                                        <div className="flex flex-col items-center gap-2">
                                            <span className="text-4xl font-black text-slate-100">{product.name.substring(0, 2).toUpperCase()}</span>
                                            {product.netWeight > 0 && <span className="text-[9px] font-black text-slate-300 uppercase tracking-tighter border border-slate-100 px-1.5 py-0.5 rounded">{product.netWeight}G</span>}
                                        </div>
                                    )}
                                    <div className="absolute top-2 right-2 bg-slate-900/80 text-white text-[9px] font-black px-2 py-1 rounded-lg backdrop-blur-md border border-white/10 uppercase">
                                        Stock: {product.stock}
                                    </div>
                                </div>

                                <div className="flex-1">
                                    <h3 className="font-black text-slate-800 text-sm leading-tight mb-2 group-hover:text-primary transition-colors line-clamp-2">{product.name}</h3>

                                    {/* Specs Row */}
                                    <div className="flex flex-wrap gap-2 mb-3">
                                        {product.netWeight > 0 && (
                                            <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md flex items-center gap-1">
                                                <div className="w-1 h-1 rounded-full bg-slate-400" />
                                                {product.netWeight}g
                                            </span>
                                        )}
                                        {product.purity && (
                                            <span className="text-[10px] font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-md flex items-center gap-1">
                                                <div className="w-1 h-1 rounded-full bg-amber-400" />
                                                {product.purity}
                                            </span>
                                        )}
                                    </div>
                                </div>

                                <div className="flex justify-between items-end mt-2">
                                    <div>
                                        <p className="text-[10px] font-black text-slate-300 uppercase mb-0.5">Price</p>
                                        <p className="text-primary font-black text-lg leading-none">₹{Number(product.price).toLocaleString()}</p>
                                    </div>
                                    <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center text-slate-300 group-hover:bg-primary group-hover:text-white group-hover:shadow-lg group-hover:shadow-primary/30 transition-all duration-300 active:scale-90">
                                        <FiPlus size={20} />
                                    </div>
                                </div>
                            </motion.div>
                        ))}
                    </div>
                </div>
            </div>

            {/* RIGHT PANEL: CART & NUMPAD (40%) */}
            <div className="md:w-[400px] lg:w-[450px] xl:w-[500px] flex flex-col bg-white h-full border-l border-slate-200">

                {/* Header: Cashier, Salesman & Customer - Compact View */}
                <div className="bg-white border-b border-slate-200 p-4 space-y-3">
                    {/* Cashier Info */}
                    <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                        <div className="flex items-center gap-2">
                            <span className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500"><FiUser size={16} /></span>
                            <div>
                                <p className="text-xs text-slate-400 font-bold uppercase tracking-wider">Cashier</p>
                                <p className="text-sm font-bold text-slate-700">{cashier?.name || 'Admin'}</p>
                            </div>
                        </div>
                        <div className="text-right">
                            {(user?.role === 'admin' || user?.branchType === 'HEAD_OFFICE') ? (
                                <div className="w-40 ml-auto">
                                    <label className="block text-[10px] text-slate-400 font-bold uppercase mb-1 text-right">Branch / Terminal</label>
                                    <SearchableSelect
                                        options={branches.map(b => ({ value: b.id, label: b.name }))}
                                        value={selectedBranch}
                                        onChange={val => setSelectedBranch(val)}
                                        placeholder="Select Branch"
                                        className="h-8 text-xs font-bold"
                                    />
                                </div>
                            ) : (
                                <>
                                    <p className="text-[10px] text-slate-400 font-bold uppercase">Branch</p>
                                    <p className="text-xs font-mono font-bold text-primary">{user?.branchName || 'Main Store'}</p>
                                </>
                            )}
                        </div>
                    </div>

                    {/* Combined Salesman & Customer Row */}
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Salesman</label>
                            <SearchableSelect
                                options={availableSalesmen.map(s => ({ value: s.id, label: s.name }))}
                                value={salesmanId}
                                onChange={val => setSalesmanId(val)}
                                placeholder="Select Salesman"
                            />
                        </div>
                        <div ref={dropdownRef} className="relative">
                            <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Customer</label>
                            <div
                                className="flex items-center justify-between text-sm font-bold text-slate-700 bg-slate-50 border border-slate-200 rounded p-1.5 cursor-pointer hover:bg-slate-100"
                                onClick={() => setShowCustomerDropdown(!showCustomerDropdown)}
                            >
                                <span className="truncate">{customerId ? (customers.find(c => c.id === customerId)?.name || customerName) : 'Walk-in Customer'}</span>
                                <FiEdit2 size={12} className="text-slate-400 ml-1" />
                            </div>

                            {/* Customer Dropdown */}
                            {showCustomerDropdown && (
                                <div className="absolute top-full left-0 right-0 z-30 bg-white border border-slate-200 mt-1 rounded-lg shadow-xl p-2">
                                    <input
                                        autoFocus
                                        className="w-full p-2 text-sm border border-slate-200 rounded mb-2 outline-none focus:border-primary"
                                        placeholder="Search Customer..."
                                        value={customerSearch}
                                        onChange={e => setCustomerSearch(e.target.value)}
                                    />
                                    {/* Branch filter for customers - added as per instruction */}
                                    {user?.role === 'admin' && ( // Only show for admins
                                        <select
                                            value={branchFilter}
                                            onChange={(e) => setBranchFilter(e.target.value)}
                                            className="w-full p-2 text-sm border border-slate-200 rounded mb-2 outline-none focus:border-primary"
                                        >
                                            <option value="">All Branches</option>
                                            {branches.map(b => (
                                                <option key={b.id} value={b.id}>{b.name}</option>
                                            ))}
                                        </select>
                                    )}
                                    <div className="max-h-40 overflow-y-auto space-y-1">
                                        <div className="p-2 hover:bg-slate-50 rounded cursor-pointer text-sm font-medium text-slate-600" onClick={() => { setCustomerId(''); setCustomerName(''); setCustomerSearch(''); setShowCustomerDropdown(false); }}>
                                            Walk-in Customer
                                        </div>
                                        {customers.filter(c => {
                                            const matchesName = c.name.toLowerCase().includes(customerSearch.toLowerCase());
                                            const matchesBranch = branchFilter ? c.branchId === parseInt(branchFilter) : true;
                                            return matchesName && matchesBranch;
                                        }).map(c => (
                                            <div key={c.id} className="p-2 hover:bg-primary-light/10 rounded cursor-pointer text-sm font-semibold text-slate-700"
                                                onClick={() => { setCustomerId(c.id); setCustomerName(c.name); setCustomerSearch(c.name); setShowCustomerDropdown(false); }}>
                                                {c.name}
                                                {c.phone && <span className="block text-xs text-slate-400 font-normal">{c.phone}</span>}
                                            </div>
                                        ))}
                                    </div>
                                    <button onClick={() => { setShowCustomerModal(true); setShowCustomerDropdown(false); }} className="w-full mt-2 py-2 bg-primary-light/10 text-primary text-xs font-bold rounded hover:bg-primary-light/20 flex items-center justify-center gap-1">
                                        <FiPlus /> New Customer
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Cart Headers */}
                <div className="bg-slate-50 px-4 py-2 border-b border-slate-200 flex text-[10px] font-bold text-slate-500 uppercase tracking-wide">
                    <div className="flex-[3]">Item</div>
                    <div className="flex-[2] text-center">Qty</div>
                    <div className="flex-[2] text-right">Price</div>
                    <div className="flex-[2] text-right">Total</div>
                    <div className="w-6"></div>
                </div>

                {/* Optimized Cart List */}
                <div className="flex-1 overflow-y-auto bg-white custom-scrollbar">
                    <AnimatePresence>
                        {cart.length === 0 ? (
                            <motion.div
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                className="h-full flex flex-col items-center justify-center text-slate-300 gap-4"
                            >
                                <div className="w-20 h-20 rounded-3xl bg-slate-50 flex items-center justify-center relative">
                                    <FiShoppingCart size={32} className="text-slate-200" />
                                    <motion.div
                                        animate={{ scale: [1, 1.2, 1], opacity: [0.3, 0.6, 0.3] }}
                                        transition={{ duration: 3, repeat: Infinity }}
                                        className="absolute inset-0 bg-primary/5 rounded-3xl"
                                    />
                                </div>
                                <p className="text-xs font-black uppercase tracking-[0.2em] text-slate-300">Cart is empty</p>
                            </motion.div>
                        ) : (
                            <div className="divide-y divide-slate-50">
                                {cart.map(item => (
                                    <motion.div
                                        key={item.id}
                                        initial={{ opacity: 0, x: 20 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        exit={{ opacity: 0, x: -20, height: 0 }}
                                        className="px-6 py-5 hover:bg-slate-50/80 group transition-all relative overflow-hidden"
                                    >
                                        <div className="flex items-start gap-4">
                                            {/* Item Info */}
                                            <div className="flex-1">
                                                <div className="flex justify-between items-start mb-2">
                                                    <h4 className="font-black text-slate-800 text-sm leading-tight group-hover:text-primary transition-colors">{item.name}</h4>
                                                    <button
                                                        onClick={() => removeFromCart(item.id)}
                                                        className="text-slate-300 hover:text-red-500 p-1 opacity-0 group-hover:opacity-100 transition-all"
                                                    >
                                                        <FiTrash2 size={14} />
                                                    </button>
                                                </div>

                                                {/* Jewellery Tags */}
                                                <div className="flex flex-wrap gap-2 mb-4">
                                                    {item.purity && (
                                                        <span className="text-[9px] font-black text-amber-600 bg-amber-50 px-2 py-0.5 rounded uppercase tracking-widest border border-amber-100/50">
                                                            {item.purity}
                                                        </span>
                                                    )}
                                                    {item.netWeight > 0 && (
                                                        <span className="text-[9px] font-black text-slate-500 bg-slate-100 px-2 py-0.5 rounded uppercase tracking-widest">
                                                            {item.netWeight}G
                                                        </span>
                                                    )}
                                                </div>

                                                {/* Pricing Breakdown if Jewellery */}
                                                {(item.netWeight > 0 || item.purity) && (
                                                    <div className="grid grid-cols-2 gap-4 mb-4">
                                                        <div className="space-y-3">
                                                            <div>
                                                                <label className="block text-[8px] font-black text-slate-400 uppercase tracking-tighter mb-1">Metal Value</label>
                                                                <div className="flex items-center gap-2">
                                                                    <input
                                                                        type="number"
                                                                        className="w-16 h-8 bg-slate-50 border border-slate-200 rounded-lg text-[11px] font-black text-slate-700 px-2 outline-none focus:border-amber-500"
                                                                        value={item.metalRate}
                                                                        onChange={e => updateJewelleryField(item.id, 'metalRate', e.target.value)}
                                                                        placeholder="Rate"
                                                                    />
                                                                    <span className="text-[10px] text-slate-400 font-bold">/g</span>
                                                                </div>
                                                            </div>
                                                            <div>
                                                                <label className="block text-[8px] font-black text-slate-400 uppercase tracking-tighter mb-1">Weight</label>
                                                                <input
                                                                    type="number"
                                                                    className="w-full h-8 bg-slate-50 border border-slate-200 rounded-lg text-[11px] font-black text-slate-700 px-2 outline-none focus:border-amber-500"
                                                                    value={item.netWeight}
                                                                    onChange={e => updateJewelleryField(item.id, 'netWeight', e.target.value)}
                                                                />
                                                            </div>
                                                        </div>
                                                        <div className="space-y-3">
                                                            <div>
                                                                <label className="block text-[8px] font-black text-slate-400 uppercase tracking-tighter mb-1">Labor ({item.makingChargeType})</label>
                                                                <div className="flex gap-1">
                                                                    <input
                                                                        type="number"
                                                                        className="flex-1 h-8 bg-slate-50 border border-slate-200 rounded-lg text-[11px] font-black text-slate-700 px-2 outline-none focus:border-amber-500"
                                                                        value={item.makingCharge}
                                                                        onChange={e => updateJewelleryField(item.id, 'makingCharge', e.target.value)}
                                                                    />
                                                                    <button
                                                                        onClick={() => updateJewelleryField(item.id, 'makingChargeType', item.makingChargeType === 'per_gram' ? 'fixed' : 'per_gram')}
                                                                        className="h-8 w-8 bg-slate-100 text-[9px] font-black text-slate-500 rounded-lg hover:bg-slate-200"
                                                                    >
                                                                        {item.makingChargeType === 'per_gram' ? 'WT' : 'FX'}
                                                                    </button>
                                                                </div>
                                                            </div>
                                                            <div>
                                                                <label className="block text-[8px] font-black text-slate-400 uppercase tracking-tighter mb-1">Stone Charges</label>
                                                                <input
                                                                    type="number"
                                                                    className="w-full h-8 bg-slate-50 border border-slate-200 rounded-lg text-[11px] font-black text-slate-700 px-2 outline-none focus:border-amber-500"
                                                                    value={item.stoneCharges}
                                                                    onChange={e => updateJewelleryField(item.id, 'stoneCharges', e.target.value)}
                                                                />
                                                            </div>
                                                        </div>
                                                    </div>
                                                )}

                                                <div className="flex items-center justify-between mt-2 pt-4 border-t border-slate-50">
                                                    <div className="flex items-center gap-1 border border-slate-100 rounded-xl bg-slate-50/50 p-1">
                                                        <button
                                                            onClick={() => updateQuantity(item.id, item.quantity - 1)}
                                                            className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-white hover:shadow-sm text-slate-400 hover:text-primary transition-all"
                                                        >
                                                            -
                                                        </button>
                                                        <input
                                                            className="w-10 text-center bg-transparent text-xs font-black text-slate-800 outline-none"
                                                            value={item.quantity}
                                                            onChange={e => updateQuantity(item.id, parseInt(e.target.value) || 1)}
                                                        />
                                                        <button
                                                            onClick={() => updateQuantity(item.id, item.quantity + 1)}
                                                            className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-white hover:shadow-sm text-slate-400 hover:text-primary transition-all"
                                                        >
                                                            +
                                                        </button>
                                                    </div>
                                                    <div className="text-right">
                                                        <p className="text-[10px] font-black text-slate-300 uppercase leading-none mb-1">Line Total</p>
                                                        <p className="text-lg font-black text-slate-800 tabular-nums">
                                                            ₹{(() => {
                                                                const qty = parseFloat(item.quantity || 0);
                                                                let basePrice = 0;
                                                                const isJewellery = item.netWeight > 0 || item.purity;
                                                                if (isJewellery) {
                                                                    const netWt = parseFloat(item.netWeight || 0);
                                                                    const mRate = parseFloat(item.metalRate || 0);
                                                                    const mCharge = parseFloat(item.makingCharge || 0);
                                                                    const sCharge = parseFloat(item.stoneCharges || 0);
                                                                    let labor = 0;
                                                                    if (item.makingChargeType === 'per_gram') labor = netWt * mCharge;
                                                                    else if (item.makingChargeType === 'fixed') labor = mCharge;
                                                                    else if (item.makingChargeType === 'percentage') labor = (netWt * mRate * mCharge) / 100;
                                                                    basePrice = (netWt * mRate) + labor + sCharge;
                                                                } else {
                                                                    basePrice = parseFloat(item.price || 0);
                                                                }
                                                                return ((basePrice - (item.discountAmount || 0)) * qty).toLocaleString('en-IN', { minimumFractionDigits: 2 });
                                                            })()}
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </motion.div>
                                ))}
                            </div>
                        )}
                    </AnimatePresence>
                </div>

                {/* Premium Totals & Actions */}
                <div className="bg-white border-t border-slate-100 p-8 space-y-6 shadow-[0_-10px_30px_rgba(0,0,0,0.03)] rounded-t-[2.5rem] relative mt-auto">
                    <div className="space-y-3 px-2">
                        <div className="flex justify-between items-center">
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Subtotal</span>
                            <span className="text-sm font-black text-slate-700 tabular-nums">₹{subTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Tax (GST)</span>
                            <span className="text-sm font-black text-slate-700 tabular-nums">₹{tax.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                        </div>

                        <div className="flex justify-between items-center pt-2">
                            <span className="flex items-center gap-2 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                Round Off
                                <button onClick={handleAutoRound} className="p-1 px-2 bg-slate-100 hover:bg-slate-200 rounded text-[8px] font-black text-slate-500 transition-colors">AUTO</button>
                            </span>
                            <input
                                className="w-20 text-right bg-transparent border-b-2 border-slate-100 outline-none focus:border-amber-400 font-black text-sm text-slate-600 transition-colors"
                                value={roundOff}
                                onChange={e => setRoundOff(e.target.value)}
                                placeholder="0.00"
                            />
                        </div>
                    </div>

                    <div className="flex justify-between items-end pt-4 border-t border-slate-50 px-2">
                        <div>
                            <p className="text-[10px] font-black text-amber-500 uppercase tracking-[0.3em] mb-1">Grant Total</p>
                            <div className="flex items-baseline gap-1">
                                <span className="text-xl font-black text-slate-400">₹</span>
                                <input
                                    className="w-48 text-left text-5xl font-black text-slate-900 bg-transparent border-none outline-none tabular-nums"
                                    value={total.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                    readOnly
                                />
                            </div>
                        </div>
                    </div>

                    <motion.button
                        whileHover={{ scale: 1.01, y: -2 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={initiateCheckout}
                        disabled={cart.length === 0}
                        className="group relative w-full h-18 bg-slate-900 disabled:bg-slate-200 rounded-3xl overflow-hidden shadow-2xl shadow-slate-900/20 disabled:shadow-none transition-all"
                    >
                        <div className="absolute inset-0 bg-gradient-to-r from-amber-500/20 to-primary/20 opacity-0 group-hover:opacity-100 transition-opacity" />
                        <div className="relative flex items-center justify-center gap-4 py-4">
                            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-white backdrop-blur-sm group-hover:scale-110 transition-transform">
                                <FiMonitor size={20} />
                            </div>
                            <div className="text-left">
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Finalize Bill</p>
                                <p className="text-lg font-black text-white leading-none tracking-tight">Process Payment</p>
                            </div>
                            <FiPlus className="ml-auto mr-8 text-amber-500 group-hover:translate-x-2 transition-transform" />
                        </div>
                    </motion.button>
                </div>
            </div>

            {/* Premium Payment Modal */}
            <AnimatePresence>
                {showPaymentModal && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-md p-4 transition-all"
                    >
                        <motion.div
                            initial={{ scale: 0.9, y: 20 }}
                            animate={{ scale: 1, y: 0 }}
                            exit={{ scale: 0.9, y: 20 }}
                            className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh] border border-white/20"
                        >
                            <div className="px-8 py-6 border-b border-slate-50 flex justify-between items-center bg-white">
                                <div>
                                    <h2 className="text-xl font-black text-slate-800 tracking-tight">Checkout</h2>
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Finalize Transaction</p>
                                </div>
                                <button onClick={() => setShowPaymentModal(false)} className="w-10 h-10 rounded-2xl bg-slate-50 flex items-center justify-center text-slate-400 hover:bg-red-50 hover:text-red-500 transition-all">
                                    <FiX size={20} />
                                </button>
                            </div>

                            <div className="p-8 flex-1 overflow-y-auto custom-scrollbar">
                                <div className="text-center mb-10 p-8 bg-slate-50 rounded-[2rem] border border-slate-100 relative overflow-hidden group">
                                    <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full -mr-16 -mt-16 group-hover:scale-110 transition-transform" />
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.4em] mb-2">Total Payable</p>
                                    <span className="text-4xl font-black text-slate-900 tracking-tighter">₹{total.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                </div>

                                <div className="mb-8">
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">Select Payment Method</label>
                                    <div className="grid grid-cols-3 gap-3">
                                        {['Cash', 'Card', 'UPI', 'Credit', 'Sales Return'].map(method => (
                                            <button
                                                key={method}
                                                onClick={() => {
                                                    const isCredit = method === 'Credit';
                                                    const alreadyPaid = addedPayments.reduce((s, x) => s + x.amount, 0);
                                                    const remaining = total - alreadyPaid;
                                                    setPaymentData({
                                                        ...paymentData,
                                                        method,
                                                        paidAmount: isCredit ? '0' : remaining.toFixed(2)
                                                    });
                                                }}
                                                className={`h-14 rounded-2xl text-[11px] font-black transition-all border-2 flex items-center justify-center ${paymentData.method === method
                                                    ? 'bg-slate-900 text-white border-slate-900 shadow-xl shadow-slate-900/20'
                                                    : 'bg-white text-slate-500 border-slate-100 hover:border-amber-400/50 hover:bg-amber-50/30'
                                                    }`}
                                            >
                                                {method}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="mb-8 p-6 bg-slate-900 rounded-[2rem] text-white shadow-xl shadow-slate-900/20">
                                    <div className="flex justify-between items-center mb-4">
                                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Amount Received</label>
                                        <span className={`text-[10px] font-black px-2 py-0.5 rounded-full uppercase tracking-tighter ${(parseFloat(paymentData.paidAmount || 0) - (total - addedPayments.reduce((s, x) => s + x.amount, 0))) >= 0
                                            ? 'bg-amber-500 text-white'
                                            : 'bg-red-500/20 text-red-400'
                                            }`}>
                                            {(() => {
                                                const paid = parseFloat(paymentData.paidAmount || 0);
                                                const alreadyPaid = addedPayments.reduce((s, x) => s + x.amount, 0);
                                                const balance = total - alreadyPaid - paid;
                                                if (balance < -0.01) return `Change: ₹${Math.abs(balance).toFixed(2)}`;
                                                if (balance > 0.01) return `Due: ₹${balance.toFixed(2)}`;
                                                return 'Full Settlement';
                                            })()}
                                        </span>
                                    </div>

                                    <div className="relative">
                                        <span className="absolute left-0 top-1/2 -translate-y-1/2 text-slate-600 font-black text-2xl">₹</span>
                                        <input
                                            autoFocus
                                            type="number"
                                            className="w-full pl-8 bg-transparent border-none outline-none font-black text-3xl text-white placeholder:text-slate-700"
                                            placeholder="0.00"
                                            value={paymentData.paidAmount}
                                            onChange={e => setPaymentData({ ...paymentData, paidAmount: e.target.value })}
                                            onKeyDown={e => {
                                                if (e.key === 'Enter') handleCheckout();
                                            }}
                                        />
                                    </div>
                                </div>

                                {addedPayments.length > 0 && (
                                    <div className="mb-6 p-4 bg-slate-50 rounded-2xl border border-slate-100">
                                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">Split Payments Log</p>
                                        <div className="space-y-3">
                                            {addedPayments.map((p, i) => (
                                                <div key={i} className="flex justify-between items-center">
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-1.5 h-1.5 rounded-full bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.5)]" />
                                                        <span className="text-xs font-black text-slate-700 uppercase tracking-tighter">{p.method}</span>
                                                    </div>
                                                    <div className="flex items-center gap-4">
                                                        <span className="text-sm font-black text-slate-900 tabular-nums">₹{p.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                                        <button onClick={() => removePayment(i)} className="text-slate-300 hover:text-red-500 transition-colors"><FiTrash2 size={12} /></button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="p-8 border-t border-slate-50 bg-white flex gap-4">
                                <button onClick={() => setShowPaymentModal(false)} className="h-16 px-8 rounded-2xl font-black text-slate-400 hover:bg-slate-50 transition-all text-xs uppercase tracking-widest">
                                    Cancel
                                </button>
                                <button
                                    onClick={handleAddPayment}
                                    className="h-16 px-6 bg-white border-2 border-slate-900 text-slate-900 rounded-2xl font-black hover:bg-slate-50 transition-all text-xs uppercase tracking-widest"
                                >
                                    Partial Payment
                                </button>
                                <button
                                    onClick={handleCheckout}
                                    className="flex-1 h-16 bg-amber-500 hover:bg-amber-600 text-white rounded-2xl font-black shadow-xl shadow-amber-500/20 transition-all flex items-center justify-center gap-3 text-sm uppercase tracking-widest"
                                >
                                    <FiMonitor size={18} />
                                    Confirm Sale
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Hidden Print Invoice */}
            <div style={{ display: 'none' }}>
                <DynamicInvoice
                    ref={componentRef}
                    printData={lastSale}
                    companyProfile={companyProfile}
                    invoiceSettings={invoiceSettings}
                />
            </div>

            {/* Premium Sales History Modal */}
            <AnimatePresence>
                {showHistoryModal && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md"
                        onClick={() => setShowHistoryModal(false)}
                    >
                        <motion.div
                            initial={{ scale: 0.95, y: 30 }}
                            animate={{ scale: 1, y: 0 }}
                            exit={{ scale: 0.95, y: 30 }}
                            className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-6xl h-[85vh] flex flex-col overflow-hidden border border-white/20"
                            onClick={e => e.stopPropagation()}
                        >
                            <div className="px-8 py-6 border-b border-slate-50 flex justify-between items-center bg-white">
                                <div>
                                    <h2 className="text-xl font-black text-slate-800 flex items-center gap-3 tracking-tight">
                                        <FiClock className="text-amber-500" />
                                        Sales Archive
                                    </h2>
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">Review Recent Transactions</p>
                                </div>
                                <button onClick={() => setShowHistoryModal(false)} className="w-10 h-10 rounded-2xl bg-slate-50 flex items-center justify-center text-slate-400 hover:bg-red-50 hover:text-red-500 transition-all">
                                    <FiX size={20} />
                                </button>
                            </div>

                            <div className="flex-1 overflow-auto flex bg-slate-50/30">
                                {/* Enhanced History List */}
                                <div className={`${selectedHistorySale ? 'w-1/3 border-r border-slate-100 hidden md:block' : 'w-full'} overflow-y-auto custom-scrollbar bg-white`}>
                                    <table className="w-full text-left">
                                        <thead className="bg-slate-50/50 text-slate-400 sticky top-0 backdrop-blur-sm z-10 border-b border-slate-50">
                                            <tr>
                                                <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest">Date & Bill</th>
                                                <th className="px-4 py-4 text-[10px] font-black uppercase tracking-widest text-right">Amount</th>
                                                <th className="px-4 py-4"></th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-50">
                                            {salesHistory.map(sale => (
                                                <tr
                                                    key={sale.id}
                                                    className={`hover:bg-amber-50/30 cursor-pointer transition-colors group ${selectedHistorySale?.id === sale.id ? 'bg-amber-50/50' : ''}`}
                                                    onClick={() => setSelectedHistorySale(sale)}
                                                >
                                                    <td className="px-6 py-5">
                                                        <p className="font-black text-slate-800 text-sm">{new Date(sale.saleDate).toLocaleDateString()}</p>
                                                        <p className="text-[10px] font-black text-slate-400 font-mono tracking-tighter uppercase">#{sale.invoiceNumber}</p>
                                                    </td>
                                                    <td className="px-4 py-5 text-right font-black text-slate-900 tabular-nums">
                                                        ₹{parseFloat(sale.totalAmount).toLocaleString('en-IN')}
                                                    </td>
                                                    <td className="px-4 py-5 text-center">
                                                        <FiMonitor className={`transition-colors ${selectedHistorySale?.id === sale.id ? 'text-amber-500' : 'text-slate-200 group-hover:text-amber-300'}`} />
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>

                                {/* Preview Detail - Premium Design */}
                                {selectedHistorySale && (
                                    <div className="flex-1 p-8 overflow-y-auto custom-scrollbar">
                                        <motion.div
                                            initial={{ opacity: 0, x: 20 }}
                                            animate={{ opacity: 1, x: 0 }}
                                            className="bg-white p-8 rounded-[2rem] shadow-sm border border-slate-100"
                                        >
                                            <div className="flex justify-between items-start mb-10 border-b border-slate-50 pb-8">
                                                <div>
                                                    <p className="text-[10px] font-black text-amber-500 uppercase tracking-[0.3em] mb-2">Invoice Details</p>
                                                    <h3 className="text-3xl font-black text-slate-900 tracking-tighter">#{selectedHistorySale.invoiceNumber}</h3>
                                                    <p className="text-xs font-black text-slate-400 mt-1">{new Date(selectedHistorySale.saleDate).toLocaleString()}</p>
                                                </div>
                                                <div className="text-right">
                                                    <span className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest ${selectedHistorySale.isReturn ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}`}>
                                                        {selectedHistorySale.isReturn ? 'Return' : selectedHistorySale.status}
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-2 gap-8 mb-10">
                                                <div>
                                                    <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest mb-2">Customer Info</p>
                                                    <p className="font-black text-slate-800 text-lg uppercase tracking-tight">{selectedHistorySale.customer?.name || 'Walk-in Customer'}</p>
                                                    <p className="text-xs font-black text-slate-400 mt-1">{selectedHistorySale.customer?.phone || 'No phone provided'}</p>
                                                </div>
                                                <div className="text-right">
                                                    <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest mb-2">Branch</p>
                                                    <p className="font-black text-slate-800 uppercase tracking-tight">{selectedHistorySale.branch?.name || 'Main Branch'}</p>
                                                </div>
                                            </div>

                                            <table className="w-full mb-10">
                                                <thead className="text-slate-400 border-b border-slate-50">
                                                    <tr>
                                                        <th className="py-4 text-left text-[10px] font-black uppercase tracking-widest">Item Description</th>
                                                        <th className="py-4 text-center text-[10px] font-black uppercase tracking-widest">Qty</th>
                                                        <th className="py-4 text-right text-[10px] font-black uppercase tracking-widest">Price</th>
                                                        <th className="py-4 text-right text-[10px] font-black uppercase tracking-widest">Total</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-50">
                                                    {selectedHistorySale.items.map(item => (
                                                        <tr key={item.id}>
                                                            <td className="py-5">
                                                                <p className="font-black text-slate-800 text-sm truncate max-w-[200px]">{item.product?.name}</p>
                                                                <p className="text-[9px] font-black text-slate-400 uppercase tracking-tighter">{item.product?.purity} / {item.grossWeight || 0}g</p>
                                                            </td>
                                                            <td className="py-5 text-center font-black text-slate-700 text-sm">{item.quantity}</td>
                                                            <td className="py-5 text-right font-black text-slate-700 text-sm tabular-nums">₹{parseFloat(item.unitPrice).toLocaleString()}</td>
                                                            <td className="py-5 text-right font-black text-slate-900 text-sm tabular-nums">₹{parseFloat(item.total).toLocaleString()}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>

                                            <div className="flex justify-between items-center p-8 bg-slate-900 rounded-[2rem] text-white overflow-hidden relative">
                                                <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full -mr-16 -mt-16" />
                                                <div>
                                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.4em] mb-1">Settled Amount</p>
                                                    <span className="text-4xl font-black tabular-nums tracking-tighter">₹{parseFloat(selectedHistorySale.totalAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                                </div>
                                                <div className="flex gap-4 relative z-10">
                                                    <button
                                                        onClick={async () => {
                                                            const wsSettings = await api.get('/whatsapp/settings').then(r => r.data).catch(() => null);
                                                            if (!wsSettings?.apiKey) return toast.error('WhatsApp not configured');
                                                            const phone = selectedHistorySale.customer?.phone;
                                                            if (!phone) return toast.error('Customer phone missing');

                                                            let msg = wsSettings.salesTemplate || '';
                                                            msg = msg.replace(/\[\[customer_name\]\]/g, selectedHistorySale.customer?.name || 'Customer')
                                                                .replace(/\[\[bill_no\]\]/g, selectedHistorySale.invoiceNumber)
                                                                .replace(/\[\[total_amount\]\]/g, `₹${parseFloat(selectedHistorySale.totalAmount).toFixed(2)}`)
                                                                .replace(/\[\[company_name\]\]/g, companyProfile?.companyName || 'Our Store');

                                                            try {
                                                                await api.post('/whatsapp/send', { mobile: phone, message: msg });
                                                                toast.success('WhatsApp Sent!');
                                                            } catch (err) {
                                                                toast.error('WhatsApp failed');
                                                            }
                                                        }}
                                                        className="w-12 h-12 bg-white/10 hover:bg-green-500 hover:text-white rounded-2xl flex items-center justify-center text-white transition-all backdrop-blur-sm"
                                                        title="Send Receipt via WhatsApp"
                                                    >
                                                        <FiMessageSquare />
                                                    </button>
                                                    <button
                                                        onClick={() => { setLastSale(selectedHistorySale); setTimeout(() => handlePrint(), 100); }}
                                                        className="px-6 h-12 bg-amber-500 hover:bg-amber-600 text-white rounded-2xl font-black text-xs uppercase tracking-widest flex items-center gap-3 transition-colors shadow-lg shadow-amber-500/20"
                                                    >
                                                        <FiMonitor /> Reprint Receipt
                                                    </button>
                                                </div>
                                            </div>
                                        </motion.div>
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Premium Add Customer Modal */}
            <AnimatePresence>
                {showCustomerModal && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-md p-4"
                    >
                        <motion.div
                            initial={{ scale: 0.9, y: 20 }}
                            animate={{ scale: 1, y: 0 }}
                            exit={{ scale: 0.9, y: 20 }}
                            className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-md overflow-hidden border border-white/20"
                        >
                            <div className="px-8 py-6 border-b border-slate-50 flex justify-between items-center bg-white">
                                <div>
                                    <h2 className="text-xl font-black text-slate-800 tracking-tight">New Client</h2>
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">Onboard Customer</p>
                                </div>
                                <button onClick={() => { setShowCustomerModal(false); setGstVerified(false); }} className="w-10 h-10 rounded-2xl bg-slate-50 flex items-center justify-center text-slate-400 hover:bg-red-50 hover:text-red-500 transition-all">
                                    <FiX size={20} />
                                </button>
                            </div>

                            <form onSubmit={handleCreateCustomer} className="p-8 space-y-4 max-h-[70vh] overflow-y-auto custom-scrollbar">
                                {/* GST Lookup */}
                                <div className="bg-slate-900 text-white p-4 rounded-2xl space-y-3 shadow-lg">
                                    <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400">GST Number Lookup</label>
                                    <div className="flex gap-2">
                                        <input
                                            className="flex-1 h-10 px-3 bg-white/10 border border-white/20 rounded-xl text-sm font-mono uppercase focus:bg-white/20 outline-none transition-all"
                                            placeholder="15-DIGIT GSTIN"
                                            value={newCustomerData.gstin}
                                            onChange={e => {
                                                setNewCustomerData({ ...newCustomerData, gstin: e.target.value.toUpperCase() });
                                                setGstVerified(false);
                                            }}
                                            maxLength={15}
                                        />
                                        <button
                                            type="button"
                                            onClick={verifyGSTIN}
                                            disabled={verifyingGST || newCustomerData.gstin.length !== 15}
                                            className={`px-4 h-10 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${gstVerified ? 'bg-green-500' : 'bg-amber-500'} hover:scale-105 disabled:opacity-50`}
                                        >
                                            {verifyingGST ? '...' : gstVerified ? '✓' : 'Verify'}
                                        </button>
                                    </div>
                                </div>

                                <div className="space-y-4">
                                    <div className="space-y-1">
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest">Full Name / Business Name *</label>
                                        <input
                                            required
                                            className="w-full px-4 h-12 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-amber-400 font-bold text-slate-800 transition-all text-sm"
                                            placeholder={gstVerified ? "Auto-filled" : "Enter name"}
                                            value={newCustomerData.name}
                                            onChange={e => setNewCustomerData({ ...newCustomerData, name: e.target.value })}
                                        />
                                    </div>

                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-1">
                                            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest">Phone</label>
                                            <input
                                                className="w-full px-4 h-11 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-amber-400 font-bold text-slate-800 transition-all text-sm"
                                                placeholder="Phone"
                                                value={newCustomerData.phone}
                                                onChange={e => setNewCustomerData({ ...newCustomerData, phone: e.target.value })}
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest">Party Type</label>
                                            <select
                                                className="w-full px-4 h-11 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-amber-400 font-bold text-slate-800 transition-all text-sm"
                                                value={newCustomerData.partyType}
                                                onChange={e => setNewCustomerData({ ...newCustomerData, partyType: e.target.value })}
                                            >
                                                <option value="B2C">B2C (Retail)</option>
                                                <option value="B2B">B2B (Business)</option>
                                            </select>
                                        </div>
                                    </div>

                                    <div className="space-y-1">
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest">Address</label>
                                        <textarea
                                            className="w-full px-4 py-2 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-amber-400 font-bold text-slate-800 transition-all text-sm"
                                            rows="2"
                                            placeholder="Address"
                                            value={newCustomerData.address}
                                            onChange={e => setNewCustomerData({ ...newCustomerData, address: e.target.value })}
                                        />
                                    </div>

                                    <div className="grid grid-cols-3 gap-3">
                                        <div className="space-y-1">
                                            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest">City</label>
                                            <input
                                                className="w-full px-3 h-10 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-amber-400 font-bold text-slate-800 transition-all text-xs"
                                                placeholder="City"
                                                value={newCustomerData.city}
                                                onChange={e => setNewCustomerData({ ...newCustomerData, city: e.target.value })}
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest">State</label>
                                            <input
                                                className="w-full px-3 h-10 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-amber-400 font-bold text-slate-800 transition-all text-xs"
                                                placeholder="State"
                                                value={newCustomerData.state}
                                                onChange={e => setNewCustomerData({ ...newCustomerData, state: e.target.value })}
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest">Pincode</label>
                                            <input
                                                className="w-full px-3 h-10 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:border-amber-400 font-bold text-slate-800 transition-all text-xs"
                                                placeholder="Pin"
                                                value={newCustomerData.pincode}
                                                onChange={e => setNewCustomerData({ ...newCustomerData, pincode: e.target.value })}
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div className="flex gap-4 pt-4 sticky bottom-0 bg-white border-t mt-4">
                                    <button
                                        type="button"
                                        className="h-14 px-6 font-black text-slate-400 hover:bg-slate-50 rounded-2xl transition-all text-xs uppercase tracking-widest"
                                        onClick={() => { setShowCustomerModal(false); setGstVerified(false); }}
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        className="flex-1 h-14 bg-slate-900 hover:bg-black text-white rounded-2xl font-black shadow-xl shadow-slate-900/20 transition-all text-xs uppercase tracking-widest flex items-center justify-center gap-2"
                                    >
                                        <FiPlus size={16} />
                                        Save Client
                                    </button>
                                </div>
                            </form>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div >
    );
}
