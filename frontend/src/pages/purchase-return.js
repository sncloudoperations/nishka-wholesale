import { useState, useEffect, useRef } from 'react';
import { useTheme } from '../context/ThemeContext';
import { Resizable } from 'react-resizable';
import api from '@/lib/api';
import { FiPlus, FiTrash, FiSave, FiTruck, FiRefreshCw, FiPlusCircle, FiSearch } from 'react-icons/fi';
import { TbBarcode } from 'react-icons/tb';
import { toast } from 'react-toastify';
import SearchableSelect from '@/components/SearchableSelect';
import DatePicker from 'react-datepicker';
import "react-datepicker/dist/react-datepicker.css";
import JewelleryPurchaseCalculationEngine from '../utils/jewelleryPurchaseCalculationEngine';

export default function PurchaseReturn() {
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
                    className="react-resizable-handle group-hover:bg-blue-400/50 transition-colors"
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
    const [returnDate, setReturnDate] = useState(new Date());
    const [originalInvoiceNo, setOriginalInvoiceNo] = useState('');
    const [paymentMethod, setPaymentMethod] = useState('Note');
    const [costCenter, setCostCenter] = useState('');
    const [purchaseTypeId, setPurchaseTypeId] = useState('');
    const [transactionTypeId, setTransactionTypeId] = useState('');
    const [manualRoundOff, setManualRoundOff] = useState('');

    // Barcode Scanner State
    const [scanCode, setScanCode] = useState('');
    const barcodeInputRef = useRef(null);

    // Rows
    const [rows, setRows] = useState([]);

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

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            const u = JSON.parse(storedUser);
            // Only set if not already set by persistence below (though persistence usually wins or merges)
            // Actually, we want persistence to override defaults, but user branch might be needed.
        }

        // Load Persisted State
        const savedState = localStorage.getItem('purchaseReturnState');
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
            setSelectedBranch(u.branchId?.toString() || '');
            setCostCenter(u.branchName || 'Main');
            fetchData(u); // Fetch data based on user if no persisted branch? 
            // Actually fetchData uses user object directly in original code.
            // We should probably fetch data regardless.
        }

        if (storedUser) {
            const u = JSON.parse(storedUser);
            fetchData(u);
        }

    }, []);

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
        localStorage.setItem('purchaseReturnState', JSON.stringify(stateToSave));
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
        } catch (err) {
            console.error("Error fetching data", err);
            toast.error("Failed to load helper data");
        }
    };

    const fetchHistory = async () => {
        try {
            const res = await api.get('/purchase-returns', { params: { branchId: selectedBranch === 'all' ? undefined : selectedBranch } });
            setReturns(res.data);
        } catch (err) {
            toast.error("Failed to fetch returns history");
        }
    };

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

    const grandTotal = rows.reduce((acc, row) => acc + (parseFloat(row.totalAmount) || 0), 0);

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
            }))
        };

        try {
            let res;
            if (editMode && editId) {
                res = await api.put(`/purchase-returns/${editId}`, payload);
                toast.success(`Return Updated: ${res.data.returnNumber} [${status}]`);
            } else {
                res = await api.post('/purchase-returns', payload);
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
        <div>
            <div className="flex justify-between items-center mb-8">
                <div>
                    <h1 className="text-xl font-semibold tracking-tighter text-slate-900 uppercase">
                        {editMode ? 'Edit Return (Draft)' : 'Purchase Return'}
                    </h1>
                    <p className="text-slate-500 text-[11px] mt-1 font-semibold tracking-wide uppercase opacity-70">Inventory Management System</p>
                </div>
                {activeTab === 'entry' && (
                    <div className="flex items-center gap-3 bg-red-50 px-4 py-2 rounded-xl border border-red-100">
                        <div className="text-right">
                            <p className="text-xs text-red-600 font-medium uppercase tracking-wider">Refund Value</p>
                            <p className="text-2xl font-bold text-red-700">₹ {grandTotal.toFixed(2)}</p>
                        </div>
                        <FiTruck className="text-2xl text-red-500" />
                    </div>
                )}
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
                <div className="flex flex-col h-[calc(100vh-140px)] overflow-hidden">

                    {/* SCANNER HEADER */}
                    <div className="bg-slate-900 p-4 rounded-xl shadow-lg mb-4 flex items-center justify-between text-white">
                        <div className="flex items-center gap-4 w-full">
                            <TbBarcode className="text-3xl text-yellow-400" />
                            <div className="flex-1">
                                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1">Scan Item to Return</p>
                                <input
                                    ref={barcodeInputRef}
                                    className="bg-slate-800 border-none text-white font-mono text-lg w-full focus:ring-0 placeholder-slate-600"
                                    placeholder="Scan Barcode Here..."
                                    value={scanCode}
                                    onChange={(e) => setScanCode(e.target.value)}
                                    onKeyDown={handleBarcodeScan}
                                    autoFocus
                                />
                            </div>
                        </div>
                        <div className="pl-6 border-l border-slate-700 flex gap-2">
                            <button onClick={() => handleSubmit('DRAFT')} className="flex items-center gap-2 bg-slate-700 hover:bg-slate-600 text-white px-4 py-2 rounded-lg font-bold uppercase tracking-wider text-xs transition-all shadow-md">
                                <FiSave size={16} /> Save Draft
                            </button>
                            <button onClick={() => handleSubmit('COMPLETED')} className="flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white px-6 py-2 rounded-lg font-bold uppercase tracking-wider text-xs transition-all shadow-md">
                                <FiSave size={16} /> Finalize Return
                            </button>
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
                                options={branches.map(b => ({ value: b.name, label: b.name }))}
                                value={costCenter}
                                onChange={setCostCenter}
                                className="h-9 text-xs"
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
                                            <td className="px-2 py-1"><input className="w-full text-right text-xs bg-transparent border-none focus:ring-0" value={row.quantity} onChange={(e) => handleRowChange(idx, 'quantity', e.target.value)} /></td>
                                            <td className="px-2 py-1 text-right text-xs">{row.grossWeight}</td>
                                            <td className="px-2 py-1 text-right text-xs">{row.stoneWeight}</td>
                                            <td className="px-2 py-1 text-right text-xs font-bold">{row.netWeight}</td>
                                            <td className="px-2 py-1 text-right text-xs">{row.purity}</td>
                                            <td className="px-2 py-1 text-right text-xs">{row.pureWeight?.toFixed(3)}</td>
                                            <td className="px-2 py-1"><input className="w-full text-right text-xs bg-transparent border-none focus:ring-0" value={row.unitCost} onChange={(e) => handleRowChange(idx, 'unitCost', e.target.value)} /></td>
                                            <td className="px-2 py-1"><input className="w-full text-right text-xs bg-transparent border-none focus:ring-0" value={row.makingTotal} onChange={(e) => handleRowChange(idx, 'makingTotal', e.target.value)} /></td>
                                            <td className="px-2 py-1"><input className="w-full text-right text-xs bg-transparent border-none focus:ring-0" value={row.stoneValue} onChange={(e) => handleRowChange(idx, 'stoneValue', e.target.value)} /></td>
                                            <td className="px-2 py-1 text-right text-xs">{row.taxPercent}%</td>
                                            <td className="px-2 py-1 text-right text-xs font-bold text-red-600">{row.totalAmount?.toFixed(2)}</td>
                                            <td className="text-center">
                                                <button onClick={() => removeRow(idx)} className="text-slate-400 hover:text-red-500"><FiTrash /></button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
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
                <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                    <table className="w-full text-left">
                        <thead className="bg-slate-50 text-xs text-slate-500 uppercase font-bold tracking-wider">
                            <tr>
                                <th className="px-6 py-3">Return #</th>
                                <th className="px-6 py-3">Date</th>
                                <th className="px-6 py-3">Supplier</th>
                                <th className="px-6 py-3 text-right">Qty</th>
                                <th className="px-6 py-3 text-right">Amount</th>
                                <th className="px-6 py-3 text-center">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {returns.map(ret => (
                                <tr key={ret.id} className="hover:bg-slate-50">
                                    <td className="px-6 py-3 text-sm font-bold text-slate-700">{ret.returnNumber}</td>
                                    <td className="px-6 py-3 text-sm text-slate-600">{new Date(ret.returnDate).toLocaleDateString()}</td>
                                    <td className="px-6 py-3 text-sm text-slate-600">{ret.supplier?.name}</td>
                                    <td className="px-6 py-3 text-sm text-right">{ret.items?.length || 0}</td>
                                    <td className="px-6 py-3 text-sm text-right font-bold text-slate-800">{ret.totalAmount}</td>
                                    <td className="px-6 py-3 text-center">
                                        <button className="text-blue-500 hover:text-blue-700 text-xs font-bold uppercase">View</button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
