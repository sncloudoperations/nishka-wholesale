import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import WholesaleBillingGrid from '@/components/wholesale/WholesaleBillingGrid';
import SearchableSelect from '@/components/SearchableSelect';
import { FaSave, FaArrowLeft } from 'react-icons/fa';

export default function CreateWholesaleInvoice() {
    const router = useRouter();
    const { theme } = useTheme();
    const [loading, setLoading] = useState(false);

    // Header State
    const [invoiceDate, setInvoiceDate] = useState(theme.companyProfile?.billDate ? new Date(theme.companyProfile.billDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]);
    const [partyId, setPartyId] = useState(null);
    const [salesmanId, setSalesmanId] = useState(null);
    const [priceLevelId, setPriceLevelId] = useState(null);
    const [creditDays, setCreditDays] = useState(0);
    const [remarks, setRemarks] = useState('');
    const [branchId, setBranchId] = useState(null);

    // Master Data
    const [parties, setParties] = useState([]);
    const [salesmen, setSalesmen] = useState([]);
    const [priceLevels, setPriceLevels] = useState([]);
    const [user, setUser] = useState(null);
    const [branches, setBranches] = useState([]);

    // Grid State
    const [items, setItems] = useState([{
        barcode: '', qty: 1, grossWeight: 0, netWeight: 0, purity: '916', metalRate: 0,
        wastagePercent: 0, makingChargeRate: 0, makingChargeType: 'PER_GRAM',
        discountPercent: 0, taxPercent: 3
    }]);

    // Totals State
    const [totals, setTotals] = useState({
        totalGrossWeight: 0,
        totalNetWeight: 0,
        subTotal: 0,
        totalDiscount: 0,
        totalTax: 0,
        grandTotal: 0,
        totalItems: 0
    });
    const [billDiscount, setBillDiscount] = useState(0);
    const [roundOff, setRoundOff] = useState(0);

    // Fetch Masters
    useEffect(() => {
        fetchMasters();
    }, []);

    const fetchMasters = async () => {
        try {
            const [partiesRes, salesmenRes, branchRes] = await Promise.all([
                api.get('/customers'),
                api.get('/users?role=salesman'),
                api.get('/branches')
            ]);
            setParties(partiesRes.data.map(p => ({ value: p.id, label: p.name })));
            setSalesmen(salesmenRes.data.map(u => ({ value: u.id, label: u.name })));
            setBranches(branchRes.data);

            const storedUser = JSON.parse(localStorage.getItem('user'));
            setUser(storedUser);
            if (storedUser?.branchId) {
                setBranchId(storedUser.branchId);
                const branch = branchRes.data.find(b => b.id === storedUser.branchId);
                if (branch?.billDate) {
                    setInvoiceDate(new Date(branch.billDate).toISOString().split('T')[0]);
                }
            }
        } catch (error) {
            console.error("Failed to fetch masters", error);
        }
    };

    // Calculation Logic
    const handleCalculate = async (currentItems) => {
        // Debounce? Or just call on every blur?
        // Ideally backend calculation
        try {
            const payload = {
                items: currentItems || items,
                billDiscount,
                roundOff
            };
            const res = await api.post('/wholesale/preview', payload);
            setTotals(res.data.totals);
            // Optionally update items with calculated values if backend normalizes them
            if (res.data.items) {
                // Merge carefully to not lose focus or cursor?
                // For preview, we mostly care about totals. 
                // Grid inputs are source of truth for user interaction.
                // But backend gives 'taxAmount', 'finalAmount' etc.
                const newItems = (currentItems || items).map((item, idx) => ({
                    ...item,
                    ...res.data.items[idx]
                }));
                // Only set if triggered by user action, calling setItems here might cause re-render loop if not careful.
                // Passed 'currentItems' implies we came from Grid change.
                if (currentItems) setItems(newItems);
            }
        } catch (error) {
            console.error("Calculation Error", error);
        }
    };

    // Effect to recalculate when bill totals change
    useEffect(() => {
        handleCalculate();
    }, [billDiscount, roundOff]);

    const handleSave = async () => {
        if (!partyId) return toast.error("Please select a party");
        if (items.length === 0) return toast.error("No items to bill");

        setLoading(true);
        try {
            const payload = {
                invoiceDate,
                partyId: partyId.value,
                salesmanId: salesmanId ? salesmanId.value : null,
                priceLevelId,
                creditDays,
                remarks,
                items,
                billDiscount,
                roundOff,
                branchId: parseInt(branchId) // Ensure integer
            };

            await api.post('/wholesale/invoices', payload);
            toast.success("Invoice Saved Successfully");
            router.push('/wholesale');
        } catch (error) {
            toast.error(error.response?.data?.error || "Failed to save invoice");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="flex flex-col h-screen bg-gray-50">
            {/* Header */}
            <div className="bg-white p-4 shadow flex justify-between items-center">
                <div className="flex items-center gap-4">
                    <button onClick={() => router.back()} className="text-gray-600 hover:text-gray-900">
                        <FaArrowLeft />
                    </button>
                    <h1 className="text-xl font-bold text-gray-800">Wholesale Billing</h1>
                </div>
                <div className="flex gap-2">
                    <button
                        onClick={handleSave}
                        disabled={loading}
                        className="bg-blue-600 text-white px-4 py-2 rounded shadow hover:bg-blue-700 flex items-center gap-2"
                    >
                        <FaSave /> {loading ? 'Saving...' : 'Save Invoice'}
                    </button>
                </div>
            </div>

            {/* Main Form */}
            <div className="p-4 flex-1 overflow-auto flex gap-4">
                <div className="flex-1 flex flex-col gap-4">
                    {/* Invoice Header Details */}
                    <div className="bg-white p-4 rounded shadow grid grid-cols-4 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700">Date</label>
                            <input
                                type="date"
                                className="w-full mt-1 p-2 border rounded"
                                value={invoiceDate}
                                onChange={e => setInvoiceDate(e.target.value)}
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700">Party</label>
                            <SearchableSelect
                                options={parties}
                                value={partyId}
                                onChange={setPartyId}
                                placeholder="Select Party"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700">Salesman</label>
                            <SearchableSelect
                                options={salesmen}
                                value={salesmanId}
                                onChange={setSalesmanId}
                                placeholder="Select Salesman"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700">Credit Days</label>
                            <input
                                type="number"
                                className="w-full mt-1 p-2 border rounded"
                                value={creditDays}
                                onChange={e => setCreditDays(e.target.value)}
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700">Branch</label>
                            <SearchableSelect
                                options={branches.map(b => ({ value: b.id, label: b.name }))}
                                value={branchId}
                                onChange={val => setBranchId(val)}
                                placeholder="Select Branch"
                                disabled={!(user?.role === 'admin' && (!user?.branchId || user?.branchType === 'HEAD_OFFICE'))}
                            />
                        </div>
                    </div>

                    {/* Grid */}
                    <div className="flex-1">
                        <WholesaleBillingGrid
                            items={items}
                            setItems={setItems}
                            onCalculate={handleCalculate}
                        />
                    </div>
                </div>

                {/* Summary Panel (Right Side) */}
                <div className="w-80 bg-white p-4 rounded shadow h-fit">
                    <h2 className="text-lg font-bold mb-4 border-b pb-2">Summary</h2>
                    <div className="space-y-3 text-sm">
                        <div className="flex justify-between">
                            <span>Total Items</span>
                            <span className="font-medium">{totals.totalItems}</span>
                        </div>
                        <div className="flex justify-between">
                            <span>Gross Wt</span>
                            <span className="font-medium">{totals.totalGrossWeight.toFixed(3)}</span>
                        </div>
                        <div className="flex justify-between">
                            <span>Net Wt</span>
                            <span className="font-medium">{totals.totalNetWeight.toFixed(3)}</span>
                        </div>
                        <hr />
                        <div className="flex justify-between text-base">
                            <span>Sub Total</span>
                            <span className="font-medium">{totals.subTotal.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between items-center text-red-600">
                            <span>Bill Discount</span>
                            <input
                                type="number"
                                className="w-20 text-right p-1 border rounded text-sm"
                                value={billDiscount}
                                onChange={e => setBillDiscount(parseFloat(e.target.value) || 0)}
                            />
                        </div>
                        <div className="flex justify-between text-green-600">
                            <span>Total Tax</span>
                            <span className="font-medium">{totals.totalTax.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span>Round Off</span>
                            <input
                                type="number"
                                className="w-20 text-right p-1 border rounded text-sm"
                                value={roundOff}
                                onChange={e => setRoundOff(parseFloat(e.target.value) || 0)}
                            />
                        </div>
                        <hr className="border-t-2" />
                        <div className="flex justify-between text-xl font-bold text-blue-800">
                            <span>Grand Total</span>
                            <span>{totals.grandTotal.toLocaleString('en-IN', { style: 'currency', currency: 'INR' })}</span>
                        </div>
                    </div>

                    <div className="mt-6">
                        <label className="block text-sm font-medium text-gray-700">Remarks</label>
                        <textarea
                            className="w-full mt-1 p-2 border rounded"
                            rows="3"
                            value={remarks}
                            onChange={e => setRemarks(e.target.value)}
                        />
                    </div>
                </div>
            </div>
        </div>
    );
}
