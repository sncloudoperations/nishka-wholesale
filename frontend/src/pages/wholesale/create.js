import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useRouter } from 'next/router';
import { toast } from 'react-toastify';
import api from '@/lib/api';
import { FaSave, FaArrowLeft, FaHistory, FaLayerGroup, FaPlus } from 'react-icons/fa';
import { useTheme } from '@/context/ThemeContext';
import OldGoldModal from '@/components/pos/OldGoldModal';
import BulkItemModal from '@/components/pos/BulkItemModal';
import WholesaleBillingGrid from '@/components/wholesale/WholesaleBillingGrid';
import SearchableSelect from '@/components/SearchableSelect';
import TableSearchableSelect from '@/components/TableSearchableSelect';
import { calculateLineItemWithFormulas } from '@/utils/posCalculator';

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
    const [rate995, setRate995] = useState(0);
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
        discountPercent: 0, taxPercent: 0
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
    const [company, setCompany] = useState(null);

    // Bulk Item Modal State
    const [showBulkItemModal, setShowBulkItemModal] = useState(false);
    const [currentItem, setCurrentItem] = useState({
        productId: '', productName: '', quantity: 1, grossWeight: '', stoneWeight: '',
        netWeight: '', productTouch: '', salesTouch: '', makingCharge: '', stoneCharge: '',
        gstRate: '', metalRate: '', barcodeNo: '', makingChargePercent: '', makingChargePerGram: '',
        makingChargeFixed: '', mrpRate: '', isMrpTaxInclusive: true, useTouchCalculation: true,
    });
    const [nonBarcodeStock, setNonBarcodeStock] = useState([]);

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
            setParties(partiesRes.data);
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
            const compRes = await api.get('/company');
            setCompany(compRes.data);

            if (storedUser?.branchId) fetchNonBarcodeStock(storedUser.branchId);
        } catch (error) {
            console.error("Failed to fetch masters", error);
        }
    };

    const fetchNonBarcodeStock = async (bId) => {
        try {
            const res = await api.get(`/new-pos/non-barcode-stock?branchId=${bId}`);
            setNonBarcodeStock(res.data);
        } catch (error) {
            console.error("Stock Fetch Error", error);
        }
    };

    // Live Calc for Modal (Mirroring Retail POS)
    const liveItem = useMemo(() => {
        if (!company) return currentItem;
        const branch = branches.find(b => b.id === parseInt(branchId));
        const moduleFormulas = branch?.calculationProfile?.formulas?.find(f => f.moduleName === 'WHOLESALE')?.formulas || null;
        
        return calculateLineItemWithFormulas({
            ...currentItem,
            boardRate: company.dailyRate || 0,
            useTouchCalculation: currentItem.useTouchCalculation
        }, 3, false, 99.5, moduleFormulas);
    }, [currentItem, company, branchId, branches]);

    const aggregatedStock = useMemo(() => {
        const groups = {};
        nonBarcodeStock.forEach(s => {
            const key = s.productName;
            if (!groups[key]) groups[key] = { ...s, quantity: 0, grossWeight: 0, stoneWeight: 0, netWeight: 0 };
            groups[key].quantity += (s.quantity || 1);
            groups[key].grossWeight += (s.grossWeight || 0);
        });
        items.forEach(item => {
            if (groups[item.productName]) {
                groups[item.productName].quantity -= (parseFloat(item.qty) || 0);
                groups[item.productName].grossWeight -= (parseFloat(item.grossWeight) || 0);
            }
        });
        return Object.values(groups).filter(g => g.quantity > 0 || g.grossWeight > 0.001);
    }, [nonBarcodeStock, items]);

    const stockShortage = useMemo(() => {
        if (!currentItem.productName) return null;
        const stock = aggregatedStock.find(s => s.productName === currentItem.productName);
        if (!stock) return { type: 'WT', available: 0, unit: 'g' };
        if ((parseFloat(currentItem.quantity) || 0) > stock.quantity) return { type: 'QTY', available: stock.quantity, unit: 'Pcs' };
        if ((parseFloat(currentItem.grossWeight) || 0) > stock.grossWeight + 0.001) return { type: 'WT', available: stock.grossWeight, unit: 'g' };
        return null;
    }, [currentItem, aggregatedStock]);

    const productOptions = useMemo(() => {
        return aggregatedStock.map(s => ({
            value: s.productName,
            productName: s.productName,
            label: `${s.productName} | Available: ${s.quantity} ${s.quantity > 1 ? 'Pcs' : 'Pc'} | ${s.grossWeight.toFixed(3)}g`,
            category: s.categoryName || 'N/A',
            model: s.modelName || 'N/A',
            stock: `${s.quantity} Pcs | ${s.grossWeight.toFixed(3)}g`,
            type: 'stock',
            data: s
        }));
    }, [aggregatedStock]);

    const handleCurrentItemChange = (e) => {
        const { name, value } = e.target;
        setCurrentItem(prev => ({ ...prev, [name]: value }));
    };

    const handleCalculate = (currentItems = items) => {
        const calculatedItems = currentItems.map(item => {
            const gWt = parseFloat(item.grossWeight) || 0;
            const sWt = parseFloat(item.stoneWeightPS || item.stoneWeight || 0);
            const nWt = gWt - sWt;
            
            const touch = parseFloat(item.purity) || 91.6;
            const pureWt = nWt * (touch / 100);
            
            // Wholesale Logic: metalRate = 99.5 Rate * (Touch / 99.5)
            const calculatedRate = rate995 > 0 ? (rate995 * (touch / 99.5)) : (parseFloat(item.metalRate) || 0);
            const metalValue = nWt * calculatedRate;

            const vaPct = parseFloat(item.wastagePercent) || 0;
            const vaWt = nWt * (vaPct / 100);
            const vaValue = vaWt * calculatedRate;

            const mcRate = parseFloat(item.makingChargeRate) || 0;
            const mcType = item.makingChargeType || 'PER_GRAM';
            let mcAmount = 0;
            if (mcType === 'PER_GRAM') mcAmount = nWt * mcRate;
            else if (mcType === 'PER_PIECE') mcAmount = (parseFloat(item.qty) || 1) * mcRate;
            else mcAmount = mcRate;

            const totalBeforeDiscount = metalValue + vaValue + mcAmount;
            const discPct = parseFloat(item.discountPercent) || 0;
            const discAmount = totalBeforeDiscount * (discPct / 100);
            const taxable = totalBeforeDiscount - discAmount;
            const taxPct = parseFloat(item.taxPercent || 0);
            const taxAmount = taxable * (taxPct / 100);
            const finalAmount = taxable + taxAmount;

            return {
                ...item,
                netWeight: nWt,
                pureWeight: pureWt,
                wastageWeight: vaWt,
                metalRate: calculatedRate, // Store the calculated rate
                metalValue: metalValue,
                wastageValue: vaValue,
                makingChargeAmount: mcAmount,
                itemTotalBeforeDiscount: totalBeforeDiscount,
                discountAmount: discAmount,
                taxableAmount: taxable,
                taxAmount: taxAmount,
                finalAmount: finalAmount
            };
        });

        // Invoice Totals
        const totalGross = calculatedItems.reduce((sum, i) => sum + (parseFloat(i.grossWeight) || 0), 0);
        const totalNet = calculatedItems.reduce((sum, i) => sum + (parseFloat(i.netWeight) || 0), 0);
        const subTotal = calculatedItems.reduce((sum, i) => sum + (parseFloat(i.itemTotalBeforeDiscount) || 0), 0);
        const itemDiscounts = calculatedItems.reduce((sum, i) => sum + (parseFloat(i.discountAmount) || 0), 0);
        const totalTax = calculatedItems.reduce((sum, i) => sum + (parseFloat(i.taxAmount) || 0), 0);
        
        const totalDiscount = itemDiscounts + (parseFloat(billDiscount) || 0);
        const grandTotal = subTotal - totalDiscount + totalTax + (parseFloat(roundOff) || 0);

        setItems(calculatedItems);
        setTotals({
            totalGrossWeight: totalGross,
            totalNetWeight: totalNet,
            subTotal: subTotal,
            totalDiscount: totalDiscount,
            totalTax: totalTax,
            grandTotal: grandTotal,
            totalItems: calculatedItems.length
        });
    };

    const handleAddItem = () => {
        if (!currentItem.productName) return toast.warning("Select Product");
        const newItem = {
            barcode: currentItem.barcodeNo || 'SKU',
            qty: parseFloat(currentItem.quantity) || 1,
            grossWeight: parseFloat(currentItem.grossWeight) || 0,
            stoneWeightPS: parseFloat(currentItem.stoneWeight) || 0,
            netWeight: (parseFloat(currentItem.grossWeight) || 0) - (parseFloat(currentItem.stoneWeight) || 0),
            purity: currentItem.purity || '916',
            metalRate: parseFloat(liveItem.metalRate) || 0,
            wastagePercent: 0,
            makingChargeRate: parseFloat(liveItem.mcPerGramValue) || 0,
            makingChargeType: 'PER_GRAM',
            taxPercent: parseFloat(currentItem.gstRate) || 0,
            productName: currentItem.productName,
            discountPercent: 0
        };
        const newItems = [...items, newItem];
        handleCalculate(newItems);
        setShowBulkItemModal(false);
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
                partyId: typeof partyId === 'object' ? partyId.id : partyId,
                salesmanId: salesmanId ? salesmanId.value : null,
                priceLevelId,
                creditDays,
                remarks,
                items,
                rate995,
                billDiscount,
                roundOff,
                branchId: parseInt(branchId), // Ensure integer
                oldGoldData: oldGoldItems.length > 0 ? oldGoldItems : null,
                oldGoldAmount: oldGoldItems.reduce((sum, i) => sum + (parseFloat(i.amount) || 0), 0)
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
                            <TableSearchableSelect
                                options={parties}
                                value={partyId}
                                onChange={setPartyId}
                                placeholder="Select Party"
                                labelField="name"
                                valueField="id"
                                columns={[
                                    { label: 'Name', key: 'name' },
                                    { label: 'Contact', key: 'phone' }
                                ]}
                                dropdownWidth="400px"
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
                        <div>
                            <label className="block text-sm font-medium text-gray-700">99.5 Rate</label>
                            <input
                                type="number"
                                className="w-full mt-1 p-2 border rounded font-bold text-blue-700"
                                value={rate995}
                                onChange={e => setRate995(parseFloat(e.target.value) || 0)}
                                onBlur={() => handleCalculate()}
                            />
                        </div>
                    </div>

                    {/* Action Bar */}
                    <div className="flex items-center gap-3">
                        <button
                            onClick={() => setShowBulkItemModal(true)}
                            className="bg-white border border-blue-200 text-blue-700 px-4 py-2 rounded-xl shadow-sm hover:bg-blue-50 transition-all flex items-center gap-2 text-xs font-black uppercase tracking-wider"
                        >
                            <FaLayerGroup /> Add From Stock
                        </button>
                        <button
                            onClick={() => setShowOldGoldModal(true)}
                            className={`px-4 py-2 rounded-xl border shadow-sm flex items-center gap-2 transition-all text-xs font-black uppercase tracking-wider ${
                                oldGoldItems.length > 0 
                                    ? 'bg-amber-100 border-amber-300 text-amber-700 hover:bg-amber-200' 
                                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                            }`}
                        >
                            <FaHistory /> {oldGoldItems.length > 0 ? `Old Gold: ₹${oldGoldItems.reduce((sum, i) => sum + (parseFloat(i.amount) || 0), 0).toFixed(0)}` : 'Add Old Gold'}
                        </button>
                    </div>

                    {/* Grid */}
                    <div className="flex-1">
                        <WholesaleBillingGrid
                            items={items}
                            setItems={setItems}
                            onCalculate={handleCalculate}
                            onOpenBulkModal={() => setShowBulkItemModal(true)}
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
                        <div className="flex justify-between text-xl font-bold text-blue-800 border-t pt-2">
                            <span>Total Payable</span>
                            <span>{totals.grandTotal.toLocaleString('en-IN', { style: 'currency', currency: 'INR' })}</span>
                        </div>
                        {oldGoldItems.length > 0 && (
                            <div className="flex justify-between text-amber-600 font-bold">
                                <span>Old Gold Deduction</span>
                                <span>- ₹{oldGoldItems.reduce((sum, i) => sum + (parseFloat(i.amount) || 0), 0).toFixed(2)}</span>
                            </div>
                        )}
                        <hr className="border-t-2 border-blue-100" />
                        <div className="flex justify-between text-2xl font-black text-primary">
                            <span>Net Payable</span>
                            <span>₹{(totals.grandTotal - oldGoldItems.reduce((sum, i) => sum + (parseFloat(i.amount) || 0), 0)).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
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

            {showOldGoldModal && (
                <OldGoldModal
                    isOpen={showOldGoldModal}
                    onClose={() => setShowOldGoldModal(false)}
                    initialItems={oldGoldItems}
                    initialMode={oldGoldMode}
                    boardRate={company?.dailyRate}
                    onSave={(items, mode) => {
                        setOldGoldItems(items);
                        setOldGoldMode(mode || 'EXCHANGE');
                        setShowOldGoldModal(false);
                    }}
                />
            )}

            {showBulkItemModal && (
                <BulkItemModal
                    isOpen={showBulkItemModal}
                    onClose={() => setShowBulkItemModal(false)}
                    onAdd={handleAddItem}
                    currentItem={currentItem}
                    setCurrentItem={setCurrentItem}
                    handleCurrentItemChange={handleCurrentItemChange}
                    liveItem={liveItem}
                    stockShortage={stockShortage}
                    productOptions={productOptions}
                    aggregatedStock={aggregatedStock}
                    headerData={{ boardRate: company?.dailyRate }}
                />
            )}
        </div>
    );
}
