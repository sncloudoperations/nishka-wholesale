import React, { useState, useEffect, useCallback, useRef } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { toast } from 'react-toastify';
import api from '../../lib/api';
import SearchableSelect from '@/components/SearchableSelect';
import { calculateLineItem } from '../../utils/posCalculator';
import { useTheme } from '@/context/ThemeContext';
import { useReactToPrint } from 'react-to-print';
import EstimatePrint from '@/components/EstimatePrint';
import {
    FaSync, FaSearch, FaPlus, FaTrash, FaPrint, FaEye, FaCheck, FaTimes, FaClock, FaArrowRight, FaBarcode, FaChevronLeft, FaSave, FaList, FaThLarge, FaCloudUploadAlt
} from 'react-icons/fa';
import { showConfirm, showSuccess, showError } from '@/utils/sweetAlert';

export default function SalesEstimate() {
    const router = useRouter();
    const { theme } = useTheme();

    // --- Masters & Session ---
    const [user, setUser] = useState(null);
    const [branches, setBranches] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [salesmen, setSalesmen] = useState([]);
    const [transactionTypes, setTransactionTypes] = useState([]);
    const [products, setProducts] = useState([]);
    const [company, setCompany] = useState(null);

    // --- Dashboard State (Cloned from Cash Counter) ---
    const [estimates, setEstimates] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedBranch, setSelectedBranch] = useState('');
    const [isDashboard, setIsDashboard] = useState(true);
    const [viewingEstimate, setViewingEstimate] = useState(null);
    const [processing, setProcessing] = useState(false);
    const [viewMode, setViewMode] = useState('card'); // 'card' or 'table'

    // --- Entry Form State ---
    const [headerData, setHeaderData] = useState({
        customerId: '',
        customerName: '',
        salesmanId: '',
        branchId: '',
        transactionTypeId: '',
        billDate: new Date().toISOString().split('T')[0],
        globalGstRate: 3.00,
        boardRate: '',
    });
    const [items, setItems] = useState([]);
    const [totals, setTotals] = useState({ grandTotal: 0, grossWeight: 0, netWeight: 0 });
    const [isRestored, setIsRestored] = useState(false);

    const barcodeInputRef = useRef(null);
    const printRef = useRef();
    const [printEstimate, setPrintEstimate] = useState(null);

    const handlePrint = useReactToPrint({
        contentRef: printRef,
        onAfterPrint: () => setPrintEstimate(null),
    });

    // Trigger print once printEstimate state & component are ready
    useEffect(() => {
        if (printEstimate && company) {
            handlePrint();
        }
    }, [printEstimate, company]);

    // --- Initialization ---
    useEffect(() => {
        const fetchMasters = async () => {
            try {
                const storedUser = JSON.parse(localStorage.getItem('user'));
                setUser(storedUser);
                if (storedUser?.branchId) setSelectedBranch(storedUser.branchId.toString());

                const [custRes, userRes, branchRes, typeRes, prodRes, companyRes] = await Promise.all([
                    api.get('/customers'),
                    api.get('/users?role=salesman'),
                    api.get('/branches'),
                    api.get('/new-pos/transaction-types'),
                    api.get('/products'),
                    api.get('/company')
                ]);

                setCustomers(custRes.data);
                setSalesmen(userRes.data);
                setBranches(branchRes.data);
                const filteredTypes = typeRes.data.filter(t => !/pur|chase/i.test(t.name));
                setTransactionTypes(filteredTypes);
                setProducts(prodRes.data);
                setCompany(companyRes.data);

                // Restore draft data but STAY on Dashboard
                const savedHeader = localStorage.getItem('sale_module_header');
                const savedItems = localStorage.getItem('sale_module_items');
                if (savedHeader) setHeaderData(JSON.parse(savedHeader));
                if (savedItems) setItems(JSON.parse(savedItems));

                const defaultType = filteredTypes.find(t => /sale/i.test(t.name)) || filteredTypes[0];
                const defaultBranchId = prevHeader?.branchId || storedUser?.branchId || '';
                const defaultBranch = branchRes.data.find(b => b.id.toString() === defaultBranchId.toString());

                setHeaderData(prev => ({
                    ...prev,
                    branchId: defaultBranchId,
                    transactionTypeId: prev.transactionTypeId || defaultType?.id || '',
                    boardRate: prev.boardRate || companyRes.data?.dailyRate || '',
                    billDate: defaultBranch?.billDate ? new Date(defaultBranch.billDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]
                }));

                setIsDashboard(true); // PRIMARY LANDING IS DASHBOARD
                setIsRestored(true);
            } catch (err) {
                console.error(err);
                toast.error("Initialization Failed");
            }
        };
        fetchMasters();
    }, []);

    const fetchEstimates = async (branchIdOverride) => {
        setLoading(true);
        try {
            const bId = branchIdOverride || selectedBranch;
            const res = await api.get(`/new-pos/sales/estimates?branchId=${bId || ''}`);
            setEstimates(res.data);
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (selectedBranch) {
            fetchEstimates();
        }
    }, [selectedBranch]);

    // --- Form Logic ---
    useEffect(() => {
        if (!isRestored || isDashboard) return;
        localStorage.setItem('sale_module_header', JSON.stringify(headerData));
        localStorage.setItem('sale_module_items', JSON.stringify(items));
    }, [headerData, items, isRestored, isDashboard]);

    useEffect(() => {
        const t = items.reduce((acc, item) => ({
            grandTotal: acc.grandTotal + (parseFloat(item.grandTotal) || 0),
            grossWeight: acc.grossWeight + (parseFloat(item.grossWeight) || 0),
            netWeight: acc.netWeight + (parseFloat(item.netWeight) || 0)
        }), { grandTotal: 0, grossWeight: 0, netWeight: 0 });
        setTotals(t);
    }, [items]);

    const handleBarcodeKeyDown = async (e) => {
        if (e.key === 'Enter') {
            const code = e.target.value.trim();
            if (!code) return;
            if (!headerData.boardRate) return toast.warning("Enter Board Rate first");
            try {
                const res = await api.get(`/new-pos/sku/${code}`);
                const data = res.data;
                const calc = calculateLineItem({ ...data, boardRate: headerData.boardRate || 0 }, headerData.globalGstRate);
                setItems(prev => [...prev, { ...data, ...calc, barcode: data.barcodeNo }]);
                e.target.value = '';
                toast.success("Item Added");
            } catch (error) {
                toast.error(error.response?.data?.error || "Scan Failed");
            }
        }
    };

    const handleSave = async (push = false) => {
        if (!headerData.customerId || !headerData.salesmanId || items.length === 0) {
            return toast.error("Complete all required fields");
        }

        if (push) {
            const result = await showConfirm(
                'Push to Cash Counter?',
                'This will make the estimate available for billing at the cash counter.',
                'Yes, Push it!',
                'question'
            );
            if (!result.isConfirmed) return;
        }

        setProcessing(true);
        try {
            const payload = { ...headerData, items, status: push ? 'DRAFT' : 'ESTIMATE' };
            const res = await api.post('/new-pos/sales', payload);
            if (push) {
                showSuccess("Pushed!", "Estimate successfully sent to Cash Counter.");
            } else {
                toast.success("Estimate Saved!");
            }
            clearForm();
            fetchEstimates();
            setIsDashboard(true);
        } catch (error) {
            toast.error(error.response?.data?.error || "Save Failed");
        } finally {
            setProcessing(false);
        }
    };

    const clearForm = () => {
        localStorage.removeItem('sale_module_header');
        localStorage.removeItem('sale_module_items');
        setItems([]);
        setHeaderData({
            customerId: '',
            customerName: '',
            salesmanId: user?.id || '',
            branchId: user?.branchId || '',
            transactionTypeId: headerData.transactionTypeId,
            billDate: theme.companyProfile?.billDate ? new Date(theme.companyProfile.billDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
            globalGstRate: 3.00,
            boardRate: company?.dailyRate || '',
        });
    };

    // --- Action Handlers ---
    const handleEditEstimate = (est) => {
        // Load estimate into form
        setHeaderData({
            id: est.id,
            customerId: est.customerId?.toString() || '',
            customerName: est.customer?.name || '',
            salesmanId: est.salesmanId?.toString() || '',
            branchId: est.branchId?.toString() || '',
            transactionTypeId: est.transactionTypeId?.toString() || '',
            billDate: new Date(est.saleDate || est.createdAt).toISOString().split('T')[0],
            globalGstRate: parseFloat(est.globalGstRate || 3.00),
            boardRate: est.boardRate || company?.dailyRate || '',
        });

        // Map items
        const mappedItems = est.items.map(item => ({
            ...item,
            productId: item.productId,
            productName: item.product?.name || item.name,
            barcode: item.barcodeNo,
            grossWeight: item.grossWeight,
            netWeight: item.netWeight,
            salesTouch: item.touch,
            grandTotal: item.total
        }));
        setItems(mappedItems);

        setIsDashboard(false); // Switch to entry form
        setViewingEstimate(null); // Close modal if open
        toast.info(`Editing Estimate: ${est.invoiceNumber}`);
    };

    const handleDeleteEstimate = async (id) => {
        const result = await showConfirm(
            'Delete Estimate?',
            'This will permanently remove this estimate and unlock any associated SKUs.',
            'Yes, Delete it!',
            'warning'
        );
        if (!result.isConfirmed) return;

        setProcessing(true);
        try {
            await api.delete(`/new-pos/sales/${id}`);
            showSuccess("Deleted!", "Estimate successfully deleted.");
            setViewingEstimate(null);
            fetchEstimates();
        } catch (err) {
            toast.error(err.response?.data?.error || "Delete failed");
        } finally {
            setProcessing(false);
        }
    };

    const handlePushEstimate = async (estimateId) => {
        const id = estimateId || viewingEstimate?.id;
        if (!id) return;

        const result = await showConfirm(
            'Push to Cash Counter?',
            'This will make the estimate available for billing at the cash counter.',
            'Yes, Push it!',
            'question'
        );
        if (!result.isConfirmed) return;

        setProcessing(true);
        try {
            await api.post(`/new-pos/sales/push/${id}`);
            showSuccess("Pushed!", "Estimate successfully sent to Cash Counter.");
            setViewingEstimate(null);
            fetchEstimates();
        } catch (err) {
            toast.error("Push failed");
        } finally {
            setProcessing(false);
        }
    };


    const filteredEstimates = estimates.filter(est =>
        (est.invoiceNumber?.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (est.customer?.name?.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (est.salesman?.name?.toLowerCase().includes(searchTerm.toLowerCase()))
    );

    return (
        <div className="flex flex-col h-screen bg-gray-50 font-sans text-sm">
            <Head><title>Sales Estimates | Jewellery ERP</title></Head>

            {/* Polished Header (Matching Cash Counter) */}
            <div className="bg-white shadow-sm border-b p-4 flex justify-between items-center" style={{ borderTop: `4px solid ${theme.primaryColor}` }}>
                {isDashboard ? (
                    <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg" style={{ backgroundColor: theme.primaryColor + '15', color: theme.primaryColor }}>
                            <FaClock size={20} />
                        </div>
                        <h1 className="text-xl font-bold text-gray-800">Sales Estimates</h1>
                    </div>
                ) : (
                    <button onClick={() => setIsDashboard(true)} className="flex items-center gap-2 font-black text-gray-600 hover:text-gray-900 transition uppercase tracking-tighter">
                        <FaChevronLeft /> Back to Dashboard
                    </button>
                )}

                <div className="flex gap-4 items-center">
                    {isDashboard && (user?.role === 'admin' || user?.branchType === 'HEAD_OFFICE') && (
                        <div className="w-56">
                            <SearchableSelect
                                options={branches.map(b => ({ value: b.id.toString(), label: b.name }))}
                                value={selectedBranch}
                                onChange={(val) => setSelectedBranch(val)}
                                className="font-bold text-gray-700"
                                disabled={!(user?.role === 'admin' && (!user?.branchId || user?.branchType === 'HEAD_OFFICE'))}
                            />
                        </div>
                    )}
                    {isDashboard && (
                        <div className="relative">
                            <input
                                type="text"
                                placeholder="Search Estimates..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="pl-9 pr-4 py-2 border rounded-full text-xs outline-none w-64 shadow-inner bg-gray-50/50"
                                style={{ borderColor: theme.primaryColor + '40' }}
                            />
                            <FaSearch className="absolute left-3.5 top-2.5 text-gray-400" size={12} />
                        </div>
                    )}
                    {isDashboard && (
                        <div className="flex bg-gray-100 p-1 rounded-xl border border-gray-200 shadow-inner">
                            <button
                                onClick={() => setViewMode('card')}
                                className={`p-1.5 rounded-lg transition-all ${viewMode === 'card' ? 'bg-white shadow text-primary font-bold' : 'text-gray-400 hover:text-gray-600'}`}
                                style={viewMode === 'card' ? { color: theme.primaryColor } : {}}
                            >
                                <FaThLarge size={14} />
                            </button>
                            <button
                                onClick={() => setViewMode('table')}
                                className={`p-1.5 rounded-lg transition-all ${viewMode === 'table' ? 'bg-white shadow text-primary font-bold' : 'text-gray-400 hover:text-gray-600'}`}
                                style={viewMode === 'table' ? { color: theme.primaryColor } : {}}
                            >
                                <FaList size={14} />
                            </button>
                        </div>
                    )}
                    {isDashboard && (
                        <button
                            onClick={() => fetchEstimates()}
                            className="p-2.5 text-gray-400 hover:text-primary transition-all bg-gray-50 rounded-full border border-gray-100 hover:shadow-sm"
                            style={{ color: theme.primaryColor }}
                        >
                            <FaSync size={14} className={loading ? "animate-spin" : ""} />
                        </button>
                    )}
                    {!isDashboard && (
                        <button
                            onClick={() => handleSave(true)}
                            className="px-6 py-2.5 text-white rounded-lg font-black shadow-lg shadow-primary/20 transition flex items-center gap-2 hover:scale-[1.02] active:scale-95 uppercase tracking-widest text-[11px]"
                            style={{ backgroundColor: theme.primaryColor }}
                            disabled={processing}
                        >
                            <FaArrowRight /> {processing ? "Pushing..." : "Push to Cashier"}
                        </button>
                    )}
                </div>
            </div>

            {/* List View (Dashboard) */}
            <div className="flex-1 overflow-auto p-6 scrollbar-hide">
                {isDashboard ? (
                    <div className="flex-1 flex flex-col">
                        {loading ? (
                            <div className="flex-1 flex flex-col items-center justify-center text-gray-400 gap-4">
                                <FaSync size={48} className="animate-spin opacity-20" />
                                <p className="font-black uppercase tracking-[0.3em] text-[10px] animate-pulse">Loading Estimates...</p>
                            </div>
                        ) : filteredEstimates.length === 0 ? (
                            <div className="flex-1 flex flex-col items-center justify-center text-gray-300 gap-6 opacity-40">
                                <div className="p-8 bg-white rounded-full shadow-xl shadow-gray-100 border-4 border-gray-50">
                                    <FaClock size={64} />
                                </div>
                                <div className="text-center">
                                    <h2 className="text-xl font-black uppercase tracking-widest text-gray-400">No Pending Estimates</h2>
                                    <p className="text-xs font-bold mt-2">Create a new estimate from the POS or entry form.</p>
                                </div>
                            </div>
                        ) : viewMode === 'card' ? (
                            /* Dashboard view with cards */
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 animate-in fade-in slide-in-from-bottom-5 duration-500">
                                {filteredEstimates.map(est => (
                                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 hover:shadow-xl hover:shadow-primary/5 transition-all group relative overflow-hidden flex flex-col h-full"
                                    >
                                        <div className="absolute top-0 left-0 w-1.5 h-full" style={{ backgroundColor: theme.primaryColor }}></div>
                                        <div className="flex justify-between items-start mb-4">
                                            <div className="flex-1">
                                                <span className="text-[10px] font-black px-2 py-1 rounded-md uppercase tracking-wider border" style={{ backgroundColor: theme.primaryColor + '10', color: theme.primaryColor, borderColor: theme.primaryColor + '20' }}>
                                                    {est.invoiceNumber}
                                                </span>
                                                <div className="text-base font-black text-gray-800 mt-3 truncate pr-2">{est.customer?.name || "Walk-in"}</div>
                                                <div className="text-[10px] text-gray-400 font-bold mt-1 uppercase tracking-tight truncate">{est.salesman?.name ? `By ${est.salesman.name}` : ''}</div>
                                            </div>
                                            <div className="text-right">
                                                <div className="text-xl font-black tracking-tighter" style={{ color: theme.primaryColor }}>₹{parseFloat(est.totalAmount).toLocaleString()}</div>
                                                <div className="text-[10px] text-gray-400 font-mono mt-1 font-bold">{new Date(est.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                                            </div>
                                        </div>

                                        {/* Financial & Weight Summary */}
                                        <div className="pt-3 border-t border-dashed border-gray-100 space-y-2 mb-4">
                                            <div className="flex justify-between text-[11px] font-black uppercase tracking-widest">
                                                <span className="text-gray-400">{est.items?.length || 0} Items</span>
                                                <div className="flex gap-2">
                                                    <span className="text-gray-400">GW: <span className="text-gray-600">{(parseFloat(est.grossWeight) || 0).toFixed(3)}g</span></span>
                                                    <span className="text-gray-400">NW: <span className="text-gray-600">{(parseFloat(est.netWeight) || 0).toFixed(3)}g</span></span>
                                                </div>
                                            </div>
                                            <div className="flex justify-between text-[10px] font-bold uppercase tracking-tighter">
                                                <span className="text-gray-400">SW: {(parseFloat(est.stoneWeight) || 0).toFixed(3)}g</span>
                                                <div className="flex gap-2 text-right">
                                                    <span className="text-gray-400">Taxable: <span className="text-gray-800">{theme.companyProfile?.currencySymbol || '₹'}{parseFloat(est.subTotal || 0).toLocaleString()}</span></span>
                                                    <span className="text-gray-400">Tax: <span className="text-gray-800">{theme.companyProfile?.currencySymbol || '₹'}{parseFloat(est.taxAmount || 0).toLocaleString()}</span></span>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="mt-auto grid grid-cols-5 gap-1.5">
                                            <button
                                                onClick={() => setViewingEstimate(est)}
                                                className="p-1.5 bg-gray-50 text-gray-400 hover:text-primary hover:bg-primary/5 rounded-lg transition-colors flex flex-col items-center gap-1 group/btn"
                                                title="View Details"
                                            >
                                                <FaEye size={12} />
                                                <span className="text-[8px] font-black uppercase tracking-tighter">View</span>
                                            </button>
                                            <button
                                                onClick={() => handleEditEstimate(est)}
                                                className="p-1.5 bg-gray-50 text-gray-400 hover:text-primary hover:bg-primary-light rounded-lg transition-colors flex flex-col items-center gap-1 group/btn"
                                                title="Edit Estimate"
                                            >
                                                <FaPlus className="rotate-45" size={10} />
                                                <span className="text-[8px] font-black uppercase tracking-tighter">Edit</span>
                                            </button>
                                            <button
                                                onClick={() => handlePushEstimate(est.id)}
                                                className="p-1.5 bg-gray-50 text-gray-400 hover:text-green-600 hover:bg-green-50 rounded-lg transition-colors flex flex-col items-center gap-1 group/btn"
                                                title="Push to Cashier"
                                                disabled={processing}
                                            >
                                                <FaArrowRight size={12} />
                                                <span className="text-[8px] font-black uppercase tracking-tighter">Push</span>
                                            </button>
                                            <button
                                                onClick={(e) => { e.stopPropagation(); setPrintEstimate(est); }}
                                                className="p-1.5 bg-gray-50 text-gray-400 hover:text-primary hover:bg-primary/5 rounded-lg transition-colors flex flex-col items-center gap-1 group/btn"
                                                title="Print Estimate"
                                            >
                                                <FaPrint size={12} />
                                                <span className="text-[8px] font-black uppercase tracking-tighter">Print</span>
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            /* Grid/Table View */
                            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden animate-in fade-in slide-in-from-bottom-5 duration-500">
                                <table className="w-full text-xs">
                                    <thead className="bg-gray-50 border-b text-gray-400 font-black uppercase text-[10px] tracking-[0.2em]">
                                        <tr>
                                            <th className="p-5 text-left">Bill Info</th>
                                            <th className="p-5 text-left">Customer</th>
                                            <th className="p-5 text-left">Salesman</th>
                                            <th className="p-5 text-right">Qty</th>
                                            <th className="p-5 text-right tracking-tighter">G.Wt / N.Wt</th>
                                            <th className="p-5 text-right font-black">S.Wt</th>
                                            <th className="p-5 text-right">Taxable</th>
                                            <th className="p-5 text-right">GST</th>
                                            <th className="p-5 text-right">Grand Total</th>
                                            <th className="p-5 text-center">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-50">
                                        {filteredEstimates.map(est => (
                                            <tr key={est.id} className="hover:bg-primary/5 transition-colors group cursor-pointer" onClick={() => setViewingEstimate(est)}>
                                                <td className="p-5">
                                                    <span className="font-black text-gray-800 block">{est.invoiceNumber}</span>
                                                    <span className="text-[10px] text-gray-400 font-mono mt-0.5 block">{new Date(est.createdAt).toLocaleDateString()} {new Date(est.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                                </td>
                                                <td className="p-5">
                                                    <span className="font-black text-gray-800 block text-sm">{est.customer?.name || "Walk-in"}</span>
                                                    <span className="text-[10px] text-gray-400 font-bold block mt-0.5">{est.customer?.phone}</span>
                                                </td>
                                                <td className="p-5">
                                                    <span className="font-bold text-gray-600 block">{est.salesman?.name}</span>
                                                </td>
                                                <td className="p-5 text-right font-black text-gray-400">
                                                    {est.items?.length || 0}
                                                </td>
                                                <td className="p-5 text-right">
                                                    <div className="font-mono font-black text-gray-600">{parseFloat(est.grossWeight).toFixed(3)}g</div>
                                                    <div className="text-[10px] font-bold text-gray-400">{parseFloat(est.netWeight).toFixed(3)}g</div>
                                                </td>
                                                <td className="p-5 text-right font-mono font-bold text-gray-400">
                                                    {parseFloat(est.stoneWeight || 0).toFixed(3)}g
                                                </td>
                                                <td className="p-5 text-right font-bold text-gray-500">
                                                    {theme.companyProfile?.currencySymbol || '₹'}{parseFloat(est.subTotal || 0).toLocaleString()}
                                                </td>
                                                <td className="p-5 text-right font-bold text-gray-500">
                                                    {theme.companyProfile?.currencySymbol || '₹'}{parseFloat(est.taxAmount || 0).toLocaleString()}
                                                </td>
                                                <td className="p-5 text-right">
                                                    <span className="text-base font-black" style={{ color: theme.primaryColor }}>{theme.companyProfile?.currencySymbol || '₹'}{parseFloat(est.totalAmount).toLocaleString()}</span>
                                                </td>
                                                <td className="p-5" onClick={(e) => e.stopPropagation()}>
                                                    <div className="flex justify-center gap-2">
                                                        <button onClick={() => setViewingEstimate(est)} className="p-2 hover:bg-primary/5 text-gray-300 hover:text-primary rounded-lg transition-all" title="View"><FaEye size={16} /></button>
                                                        <button onClick={() => handleEditEstimate(est)} className="p-2 hover:bg-primary-light text-gray-300 hover:text-primary rounded-lg transition-all" title="Edit"><FaPlus className="rotate-45" size={14} /></button>
                                                        <button onClick={() => handlePushEstimate(est.id)} className="p-2 hover:bg-green-50 text-gray-300 hover:text-green-600 rounded-lg transition-all" title="Push"><FaArrowRight size={16} /></button>
                                                        <button onClick={() => setPrintEstimate(est)} className="p-2 hover:bg-primary/5 text-gray-300 hover:text-primary rounded-lg transition-all" title="Print"><FaPrint size={16} /></button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                ) : (
                    /* Entry Form (Same as Screenshot) */
                    <div className="p-4 space-y-6 max-w-6xl mx-auto animate-in slide-in-from-bottom-5 duration-500">
                        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 grid grid-cols-2 gap-8 relative overflow-hidden">
                            <div className="absolute top-0 right-0 w-32 h-32 bg-gray-50 rounded-full -mr-16 -mt-16 opacity-50"></div>
                            <div className="relative">
                                <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 ml-1">Customer Selection</label>
                                <SearchableSelect
                                    options={customers.map(c => ({ value: c.id.toString(), label: `${c.name} - ${c.phone}` }))}
                                    value={headerData.customerId.toString()}
                                    onChange={(val) => setHeaderData({ ...headerData, customerId: val })}
                                    placeholder="Select Customer..."
                                />
                            </div>
                            <div className="relative">
                                <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 ml-1">Salesman</label>
                                <SearchableSelect
                                    options={salesmen.map(s => ({ value: s.id.toString(), label: s.name }))}
                                    value={headerData.salesmanId.toString()}
                                    onChange={(val) => setHeaderData({ ...headerData, salesmanId: val })}
                                    placeholder="Select Salesman..."
                                />
                            </div>
                        </div>

                        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                            <div className="p-4 bg-gray-50/50 border-b flex items-center gap-4">
                                <div className="relative flex-1 group">
                                    <input
                                        ref={barcodeInputRef}
                                        onKeyDown={handleBarcodeKeyDown}
                                        className="w-full border-2 rounded-xl pl-12 pr-4 py-3 bg-white font-mono text-sm outline-none focus:ring-4 focus:ring-primary/5 transition-all"
                                        style={{ borderColor: theme.primaryColor + '20' }}
                                        placeholder="Ready to Scan Barcode / SKU..."
                                        autoFocus
                                    />
                                    <FaBarcode className="absolute left-4.5 top-4 text-gray-300 group-focus-within:text-primary transition-colors" size={20} />
                                </div>
                                <div className="text-right px-6 py-2 bg-white rounded-xl border border-gray-100 shadow-sm">
                                    <span className="text-[9px] text-gray-400 uppercase font-black block mb-1">Global Rate</span>
                                    <span className="text-xl font-black text-gray-800 leading-none">{theme.companyProfile?.currencySymbol || '₹'}{headerData.boardRate}</span>
                                </div>
                            </div>
                            <div className="overflow-auto max-h-[45vh]">
                                <table className="w-full text-sm">
                                    <thead className="bg-gray-50/50 border-b text-gray-500 font-black uppercase text-[10px] sticky top-0 z-10 tracking-widest">
                                        <tr>
                                            <th className="p-4 text-left">Item Name</th>
                                            <th className="p-4 text-right">G.Wt</th>
                                            <th className="p-4 text-right">N.Wt</th>
                                            <th className="p-4 text-right">Touch</th>
                                            <th className="p-4 text-right">Amount</th>
                                            <th className="p-4 w-12"></th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-50">
                                        {items.map((item, i) => (
                                            <tr key={i} className="hover:bg-gray-50/50 bg-white transition-colors group">
                                                <td className="p-4">
                                                    <div className="font-black text-gray-800">{item.productName}</div>
                                                    <div className="text-[10px] font-black font-mono tracking-tighter" style={{ color: theme.primaryColor }}>{item.barcode}</div>
                                                </td>
                                                <td className="p-4 text-right font-mono text-gray-400">{parseFloat(item.grossWeight).toFixed(3)}</td>
                                                <td className="p-4 text-right font-mono text-gray-800 font-black">{parseFloat(item.netWeight).toFixed(3)}</td>
                                                <td className="p-4 text-right font-mono text-primary font-bold">{item.salesTouch}%</td>
                                                <td className="p-4 text-right font-black text-gray-900 pr-6">{theme.companyProfile?.currencySymbol || '₹'}{parseFloat(item.grandTotal || 0).toLocaleString()}</td>
                                                <td className="p-4">
                                                    <button onClick={() => setItems(items.filter((_, idx) => idx !== i))} className="text-gray-200 hover:text-red-500 transition-all p-2 hover:bg-red-50 rounded-full">
                                                        <FaTrash size={14} />
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                        {items.length === 0 && (
                                            <tr>
                                                <td colSpan="6" className="p-24 text-center text-gray-200">
                                                    <FaBarcode size={84} className="mx-auto mb-6 opacity-5" />
                                                    <p className="font-black uppercase tracking-[0.2em] text-xs opacity-40">Scan SKU to Begin</p>
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {/* Totals Section */}
                        <div className="bg-white border-2 border-primary/10 p-6 flex justify-between items-center shadow-2xl shadow-primary/5 rounded-3xl">
                            <div className="flex gap-16 ml-4">
                                <div className="border-r border-gray-100 pr-16 py-2">
                                    <span className="text-[10px] text-gray-400 uppercase font-black block mb-2 tracking-widest">Items</span>
                                    <span className="text-3xl font-black text-gray-800">{items.length}</span>
                                </div>
                                <div className="py-2">
                                    <span className="text-[10px] text-gray-400 uppercase font-black block mb-2 tracking-widest">Gross Weight</span>
                                    <span className="text-3xl font-black text-gray-800">{totals.grossWeight.toFixed(3)}<span className="text-xs ml-1 font-bold text-gray-300">G</span></span>
                                </div>
                            </div>
                            <div className="flex gap-6 items-center pr-4">
                                <button onClick={() => handleSave(false)} className="px-8 py-3.5 bg-gray-50 text-gray-500 rounded-2xl font-black hover:bg-gray-100 transition-all uppercase text-[10px] tracking-widest border border-gray-200 active:scale-95 shadow-sm">
                                    Save as Draft
                                </button>
                                <div className="text-right border-l-2 border-gray-50 pl-10">
                                    <span className="text-[10px] text-gray-400 uppercase font-black block mb-2 tracking-widest">Estimated Total</span>
                                    <div className="flex items-center gap-1">
                                        <span className="text-5xl font-black tracking-tighter pr-1" style={{ color: theme.primaryColor }}>
                                            {theme.companyProfile?.currencySymbol || '₹'}{Math.round(totals.grandTotal).toLocaleString()}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Read-only Review Modal (Matches Cash Counter) */}
            {viewingEstimate && (
                <div className="fixed inset-0 bg-black/60 z-[100] flex items-center justify-center backdrop-blur-md p-4 animate-in fade-in duration-300">
                    <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden animate-in zoom-in-95 duration-300">
                        <div className="p-6 border-b flex justify-between items-center bg-gray-50/80">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl flex items-center justify-center shadow-sm border transition-colors" style={{ backgroundColor: theme.primaryColor + '15', color: theme.primaryColor, borderColor: theme.primaryColor + '20' }}>
                                    <FaClock size={16} />
                                </div>
                                <div>
                                    <h3 className="font-black text-gray-800 uppercase tracking-tighter">Estimate Review: {viewingEstimate.invoiceNumber}</h3>
                                    <p className="text-[10px] text-gray-400 uppercase font-black tracking-widest mt-0.5">{new Date(viewingEstimate.createdAt).toLocaleString()}</p>
                                </div>
                            </div>
                            <button onClick={() => setViewingEstimate(null)} className="p-2 text-gray-400 hover:text-red-500 transition-colors bg-white rounded-full shadow-sm">
                                <FaTimes size={18} />
                            </button>
                        </div>
                        <div className="p-8 max-h-[65vh] overflow-auto">
                            <div className="grid grid-cols-2 gap-6 mb-8 bg-gray-50 p-6 rounded-2xl border border-gray-100 shadow-inner">
                                <div>
                                    <div className="text-gray-400 font-black uppercase text-[9px] tracking-[0.2em] mb-2">Customer Info</div>
                                    <div className="font-black text-gray-800 text-base">{viewingEstimate.customer?.name || 'Walk-in'}</div>
                                    <div className="text-xs font-bold text-gray-500 mt-1">{viewingEstimate.customer?.phone}</div>
                                </div>
                                <div>
                                    <div className="text-gray-400 font-black uppercase text-[9px] tracking-[0.2em] mb-2">Prepared By</div>
                                    <div className="font-black text-gray-800 text-base">{viewingEstimate.salesman?.name}</div>
                                    <div className="text-[10px] font-bold text-primary uppercase mt-1">Ready for Cashier</div>
                                </div>
                            </div>

                            <table className="w-full text-xs">
                                <thead className="text-gray-300 uppercase font-black tracking-[0.2em] text-[9px] border-b pb-4">
                                    <tr>
                                        <th className="text-left pb-4">Product Details</th>
                                        <th className="text-right pb-4 px-4">Net Wt</th>
                                        <th className="text-right pb-4">Gross Amt</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50">
                                    {viewingEstimate.items?.map((item, i) => (
                                        <tr key={i} className="group hover:bg-gray-50/50 transition-colors">
                                            <td className="py-4">
                                                <div className="font-black text-gray-800 uppercase tracking-tight">{item.product?.name || item.name}</div>
                                                <div className="text-[10px] text-gray-400 font-mono tracking-widest mt-1">#{item.barcodeNo}</div>
                                            </td>
                                            <td className="text-right py-4 px-4 font-mono font-black text-gray-500">{(parseFloat(item.netWeight) || 0).toFixed(3)}g</td>
                                            <td className="text-right py-4 font-black text-gray-800">{theme.companyProfile?.currencySymbol || '₹'}{parseFloat(item.total).toLocaleString()}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>

                            <div className="mt-8 flex flex-col items-end space-y-3 pt-6 border-t border-dashed border-gray-200">
                                <div className="flex flex-col items-end w-full mb-4 border-b pb-4 border-gray-100 border-dashed">
                                    <div className="flex justify-between w-64 text-[9px] font-black uppercase tracking-widest text-gray-400">
                                        <span>Gross Weight:</span>
                                        <span className="text-gray-600">{(parseFloat(viewingEstimate.grossWeight) || 0).toFixed(3)}g</span>
                                    </div>
                                    <div className="flex justify-between w-64 text-[9px] font-black uppercase tracking-widest text-gray-400">
                                        <span>Stone Weight:</span>
                                        <span className="text-gray-600">{(parseFloat(viewingEstimate.stoneWeight) || 0).toFixed(3)}g</span>
                                    </div>
                                    <div className="flex justify-between w-64 text-[10px] font-black uppercase tracking-widest text-gray-800 mt-1">
                                        <span>Net Weight:</span>
                                        <span>{(parseFloat(viewingEstimate.netWeight) || 0).toFixed(3)}g</span>
                                    </div>
                                </div>
                                <div className="flex justify-between w-64 text-[10px] font-black uppercase tracking-widest text-gray-400">
                                    <span>Taxable Amount:</span>
                                    <span className="text-gray-600">{theme.companyProfile?.currencySymbol || '₹'}{parseFloat(viewingEstimate.subTotal).toLocaleString()}</span>
                                </div>
                                <div className="flex justify-between w-64 text-[10px] font-black uppercase tracking-widest text-gray-400">
                                    <span>GST Amount:</span>
                                    <span className="text-gray-600">{theme.companyProfile?.currencySymbol || '₹'}{parseFloat(viewingEstimate.taxAmount || 0).toLocaleString()}</span>
                                </div>
                                <div className="flex justify-between w-72 text-2xl font-black pt-2" style={{ color: theme.primaryColor }}>
                                    <span className="uppercase tracking-tighter">Total Estimate:</span>
                                    <span>{theme.companyProfile?.currencySymbol || '₹'}{Math.round(viewingEstimate.totalAmount).toLocaleString()}</span>
                                </div>
                            </div>
                        </div>
                        <div className="p-6 bg-gray-50 border-t flex justify-between items-center px-8">
                            <button
                                onClick={() => handleDeleteEstimate(viewingEstimate.id)}
                                className="px-6 py-3 text-red-400 font-black hover:bg-red-50 hover:text-red-600 rounded-xl transition-all text-[10px] uppercase tracking-widest active:scale-95 border border-transparent hover:border-red-100"
                            >
                                Delete Record
                            </button>
                            <div className="flex gap-4">
                                <button
                                    onClick={() => setPrintEstimate(viewingEstimate)}
                                    className="px-6 py-3 bg-white border-2 rounded-xl font-black transition-all text-[10px] uppercase tracking-widest active:scale-95 shadow-sm flex items-center gap-2"
                                    style={{ color: theme.primaryColor, borderColor: theme.primaryColor + '20' }}
                                >
                                    <FaPrint /> Print
                                </button>
                                <button
                                    onClick={() => handleEditEstimate(viewingEstimate)}
                                    className="px-8 py-3 bg-white border-2 border-gray-100 rounded-xl font-black text-gray-500 hover:bg-gray-100 hover:border-gray-200 transition-all text-[10px] uppercase tracking-widest active:scale-95 shadow-sm"
                                >
                                    Modify Estimate
                                </button>
                                <button
                                    onClick={() => handlePushEstimate(viewingEstimate.id)}
                                    className="px-10 py-3 text-white rounded-xl font-black shadow-xl shadow-primary/20 hover:scale-105 active:scale-95 transition-all text-[11px] uppercase tracking-[0.2em]"
                                    style={{ backgroundColor: theme.primaryColor }}
                                    disabled={processing}
                                >
                                    {processing ? "Sending..." : "Push to Cashier"}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Hidden Print Component — only renders with the correct estimate data */}
            <div style={{ display: 'none' }}>
                <EstimatePrint
                    ref={printRef}
                    estimate={printEstimate}
                    company={company}
                />
            </div>
        </div>
    );
}
