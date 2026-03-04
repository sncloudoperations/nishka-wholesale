import React, { useState, useEffect, useCallback } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { toast } from 'react-toastify';
import api from '../../lib/api'; // Adjust path based on location
import HeaderSection from '../../components/pos/HeaderSection';
import BillingGrid from '../../components/pos/BillingGrid';
import LiveTotalPanel from '../../components/pos/LiveTotalPanel';
import { calculateLineItem } from '../../utils/posCalculator'; // Frontend utility

export default function NewPOS() {
    const router = useRouter();

    // Remove duplicates of user data if any
    const [user, setUser] = useState(null);

    // Master Data
    const [customers, setCustomers] = useState([]);
    const [salesmen, setSalesmen] = useState([]);
    const [branches, setBranches] = useState([]);
    const [transactionTypes, setTransactionTypes] = useState([]);
    const [products, setProducts] = useState([]); // For search

    // Form Data
    const [formData, setFormData] = useState({
        customerId: '',
        salesmanId: '',
        branchId: '',
        transactionTypeId: '',
        billDate: new Date().toISOString().split('T')[0],
        globalGstRate: 3, // Default 3%
        boardRate: '',    // 99.5 Rate
        gstLocked: false
    });

    // Items
    const [items, setItems] = useState([
        // Initial empty row
        { productName: '', quantity: 1, grossWeight: '', stoneWeight: '', productTouch: '', salesTouch: '' }
    ]);

    // Totals
    const [totals, setTotals] = useState({});

    // Fetch Master Data
    useEffect(() => {
        const fetchMasters = async () => {
            try {
                const storedUser = JSON.parse(localStorage.getItem('user'));
                setUser(storedUser);
                if (storedUser?.branchId) {
                    setFormData(prev => ({ ...prev, branchId: storedUser.branchId }));
                }

                // Parallel fetch
                const [custRes, userRes, branchRes, typeRes, prodRes] = await Promise.all([
                    api.get('/customers'),
                    api.get('/users?role=salesman'), // Verify query param support
                    api.get('/branches'),
                    api.get('/new-pos/transaction-types'),
                    api.get('/products') // Optimizable if too large
                ]);

                setCustomers(custRes.data);
                setSalesmen(userRes.data);
                setBranches(branchRes.data);
                setTransactionTypes(typeRes.data);
                setProducts(prodRes.data);

                const currentBranchId = storedUser?.branchId || branchRes.data[0]?.id;
                if (currentBranchId) {
                    const b = branchRes.data.find(b => b.id.toString() === currentBranchId.toString());
                    if (b && b.billDate) {
                        setFormData(prev => ({
                            ...prev,
                            branchId: currentBranchId,
                            billDate: b.billDate.split('T')[0]
                        }));
                    }
                }

            } catch (error) {
                console.error("Error fetching master data", error);
                toast.error("Failed to load master data");
            }
        };
        fetchMasters();
    }, []);

    // Recalculate Logic
    const recalculateTotals = useCallback(() => {
        if (!formData.gstLocked) return; // Only calc when locked? Or always?
        // Requirement: "Lock GST Rate after entry".
        // But preventing calc until lock might be annoying.
        // Let's calc always if fields are present.

        let newTotal = {
            qty: 0,
            grossWeight: 0,
            netWeight: 0,
            pureWeight: 0,
            taxableAmount: 0,
            taxAmount: 0,
            grandTotal: 0,
            paidAmount: 0,
            balance: 0
        };

        const calculatedItems = items.map(item => {
            // Need Board Rate and GST Rate
            if (!formData.boardRate) return item;

            const calc = calculateLineItem({
                ...item,
                boardRate: formData.boardRate
            }, formData.globalGstRate);

            newTotal.qty += parseFloat(item.quantity || 0);
            newTotal.grossWeight += calc.grossWeight;
            newTotal.netWeight += calc.netWeight;
            newTotal.pureWeight += calc.pureWeight;
            newTotal.taxableAmount += calc.finalAmount;
            newTotal.taxAmount += calc.gstAmount;
            newTotal.grandTotal += calc.grandTotal;

            return { ...item, ...calc }; // Update item with calculated fields
        });

        // Only update items if values initiated change to avoid loop?
        // Actually, we should separate "Input State" from "Display State" if we want purely controlled.
        // But passing `calculatedItems` back to `items` might cause cursor issues if we rewrite inputs.
        // `BillingGrid` inputs are bound to `items`.
        // The calculated fields are ReadOnly. The Inputs are not rewritten by calc (except maybe if we auto-fix).
        // `calculateLineItem` returns numbers. Inputs might be strings.
        // We SHOULD NOT overwrite the Inputs (grossWeight, etc) with calculated numbers unless necessary.
        // We SHOULD overwrite the ReadOnly fields.

        // Let's create `displayItems` merging `items` inputs with `calc` results.
        // Actually, just updating `items` with additional props is fine IF we don't clobber the input strings.
        // `calculateLineItem` keys: netWeight, pureWeight... (ReadOnly).
        // It also returns `grossWeight` (Input). We should NOT overwrite `items.grossWeight` with `calc.grossWeight` 
        // because `calc` might parse "10." as 10 and remove the decimal point while typing.

        // So: Merge only calculated output fields.
        const mergedItems = items.map((item, index) => {
            if (!formData.boardRate) return item;

            const calc = calculateLineItem({
                ...item,
                boardRate: formData.boardRate
            }, formData.globalGstRate);

            return {
                ...item,
                netWeight: calc.netWeight,
                pureWeight: calc.pureWeight,
                metalRate: calc.metalRate,
                mcPerGramValue: calc.mcPerGramValue,
                finalAmount: calc.finalAmount,
                gstAmount: calc.gstAmount,
                grandTotal: calc.grandTotal // item specific total
            };
        });

        // Check if `mergedItems` differs from `items` significantly to avoid render loop?
        // Since `recalculateTotals` is called inside `useEffect` on `items` change...
        // Use `JSON.stringify` comparison? Or just run calc on render?
        // Better: Run calc on render (derived state) OR specific handler.
        // Since we have specific `onItemChange`, let's update local state there?
        // BUT `formData` change also triggers calc.

        // APPROACH: `items` state holds INPUTS.
        // `calculatedItems` is a derived variable used for rendering Grid and Totals.
        // We do NOT `setItems` with calculations.

        return { calculatedItems: mergedItems, totals: newTotal };

    }, [items, formData.boardRate, formData.globalGstRate, formData.gstLocked]);

    // Memoize derived data
    const { calculatedItems, totals: calculatedTotals } = recalculateTotals() || { calculatedItems: items, totals: {} };

    // Handlers
    const handleItemChange = (index, field, value) => {
        const newItems = [...items];
        newItems[index] = { ...newItems[index], [field]: value };
        setItems(newItems);
    };

    const handleAddRow = () => {
        setItems([...items, { productName: '' }]); // Basic empty
    };

    const handleRemoveRow = (index) => {
        const newItems = items.filter((_, i) => i !== index);
        setItems(newItems);
    };

    const handleSave = async () => {
        try {
            if (!formData.customerId) return toast.error("Select Customer");
            if (!formData.branchId) return toast.error("Select Branch");
            if (!formData.transactionTypeId) return toast.error("Select Transaction Type");

            const payload = {
                ...formData,
                items: calculatedItems
            };

            const res = await api.post('/new-pos/sales', payload);
            toast.success(`Sale Saved! Invoice: ${res.data.sale?.invoiceNumber || 'Success'}`);
            // Reset or Redirect
            // router.push('/dashboard');
            // Or reset for next bill
            setItems([{ productName: '' }]);
            setFormData(prev => ({ ...prev, gstLocked: false }));
        } catch (error) {
            console.error(error);
            toast.error(error.response?.data?.error || "Save Failed");
        }
    };

    return (
        <div className="flex flex-col h-screen bg-gray-100 overflow-hidden">
            <Head>
                <title>New POS | Jewellery ERP</title>
            </Head>

            {/* Header */}
            <header className="bg-white shadow z-10">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2">
                    <h1 className="text-xl font-bold text-gray-800">New Point of Sale</h1>
                </div>
            </header>

            {/* Main Content */}
            <main className="flex-1 flex overflow-hidden p-4 gap-4">

                {/* Left Side: Inputs & Grid */}
                <div className="flex-1 flex flex-col overflow-hidden">

                    {/* Input Header */}
                    <div className="flex-none">
                        <HeaderSection
                            customers={customers}
                            salesmen={salesmen}
                            branches={branches}
                            transactionTypes={transactionTypes}
                            formData={formData}
                            setFormData={setFormData}
                        />
                    </div>

                    {/* Grid */}
                    <div className="flex-1 overflow-auto">
                        <BillingGrid
                            items={calculatedItems}
                            onItemChange={handleItemChange}
                            onAddRow={handleAddRow}
                            onRemoveRow={handleRemoveRow}
                            products={products}
                        />
                    </div>
                </div>

                {/* Right Side: Totals & Actions */}
                <div className="w-1/4 flex-none flex flex-col gap-4">
                    <div className="flex-1">
                        <LiveTotalPanel totals={calculatedTotals} />
                    </div>

                    {/* Action Buttons */}
                    <div className="grid grid-cols-1 gap-4">
                        <button
                            onClick={handleSave}
                            className="bg-green-600 text-white py-4 rounded-lg shadow-lg text-xl font-bold hover:bg-green-700 flex justify-center items-center"
                        >
                            <span className="mr-2">💾</span> Save & Print (F9)
                        </button>
                        <button
                            className="bg-red-500 text-white py-3 rounded-lg shadow text-lg font-semibold hover:bg-red-600"
                            onClick={() => router.push('/dashboard')}
                        >
                            Cancel (ESC)
                        </button>
                    </div>
                </div>

            </main>
        </div>
    );
}
