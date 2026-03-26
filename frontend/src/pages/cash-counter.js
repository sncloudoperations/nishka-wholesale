import React, { useState, useEffect, useRef } from 'react';
import { useFullScreen } from '@/hooks/useFullScreen';
import { FiMaximize2, FiMinimize2 } from 'react-icons/fi';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { toast } from 'react-toastify';
import api from '../lib/api';
import { useTheme } from '@/context/ThemeContext';
import { FaSync, FaMoneyBillWave, FaCheck, FaTimes, FaSearch, FaPlus, FaTrash, FaPrint, FaEye, FaList, FaThLarge, FaArrowLeft, FaDownload, FaFileInvoice } from 'react-icons/fa';
import SearchableSelect from '@/components/SearchableSelect';
import { useReactToPrint } from 'react-to-print';
import EstimatePrint from '@/components/EstimatePrint';
import { showDeleteConfirm, showConfirm, showError, showSuccess } from '@/utils/sweetAlert';
import Swal from 'sweetalert2';
import SalesInvoicePrint from '@/components/SalesInvoicePrint';
import DynamicInvoice from '@/components/DynamicInvoice';
import RetailInvoicePrint from '@/components/RetailInvoicePrint';
import TaxInvoicePrint from '@/components/TaxInvoicePrint';

export default function CashCounter() {
    const router = useRouter();
    const { theme } = useTheme();
    const moduleRef = useRef(null);
    const { isModuleFullscreen, toggleFullScreen } = useFullScreen();

    const [drafts, setDrafts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [viewMode, setViewMode] = useState('card'); // 'card' or 'table'

    const [user, setUser] = useState(null);
    const [branches, setBranches] = useState([]);
    const [selectedBranch, setSelectedBranch] = useState('');
    const [processing, setProcessing] = useState(false);

    // Payment Modal State
    const [selectedDraft, setSelectedDraft] = useState(null);
    const [viewingDraft, setViewingDraft] = useState(null); // For details view
    const [payments, setPayments] = useState([{ mode: 'CASH', amount: '', reference: '', bankId: '', bankName: '' }]);
    const [banks, setBanks] = useState([]);
    const [notes, setNotes] = useState('');
    const [companyProfile, setCompanyProfile] = useState(null);
    const [invoiceSettings, setInvoiceSettings] = useState(null);
    const [printSaleData, setPrintSaleData] = useState(null);
    const [showInvoicePreview, setShowInvoicePreview] = useState(false);

    const printRef = useRef();
    const invoicePrintRef = useRef();

    const handlePrint = useReactToPrint({
        contentRef: printRef,
    });

    const handleInvoicePrint = useReactToPrint({
        contentRef: invoicePrintRef,
    });

    const closeInvoicePreview = () => {
        setShowInvoicePreview(false);
        setPrintSaleData(null);
    };

    // Fetch Drafts
    const fetchDrafts = async (branchIdOverride) => {
        setLoading(true);
        try {
            const bId = branchIdOverride || selectedBranch;
            if (!bId) return;

            const [salesRes, advanceRes] = await Promise.all([
                api.get(`/new-pos/sales/drafts?branchId=${bId}`),
                api.get(`/customer-advances?status=DRAFT&branchId=${bId}`)
            ]);

            const sales = salesRes.data.map(s => ({ ...s, _type: 'SALE' }));
            const advances = advanceRes.data.map(a => ({
                ...a,
                _type: 'ADVANCE',
                invoiceNumber: a.advanceNumber,
                totalAmount: a.advanceAmount,
                items: [] // Advances don't have items in this UI context
            }));

            const combined = [...sales, ...advances].sort((a, b) =>
                new Date(b.createdAt) - new Date(a.createdAt)
            );

            setDrafts(combined);
        } catch (error) {
            console.error(error);
            toast.error("Failed to fetch pending items");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        const storedUser = JSON.parse(localStorage.getItem('user'));
        setUser(storedUser);
        if (storedUser?.branchId) {
            setSelectedBranch(storedUser.branchId.toString());
        }

        api.get('/branches').then(res => setBranches(res.data)).catch(console.error);
        api.get('/banks').then(res => setBanks(res.data)).catch(console.error);

        // Fetch company and invoice settings
        api.get('/company').then(res => setCompanyProfile(res.data)).catch(console.error);
        api.get('/company/invoice-settings').then(res => setInvoiceSettings(res.data)).catch(console.error);
    }, []);

    useEffect(() => {
        if (!selectedBranch) return;

        fetchDrafts();
        const interval = setInterval(fetchDrafts, 15000); // Auto-refresh every 15s
        return () => clearInterval(interval);
    }, [selectedBranch]);

    const handleSelectDraft = (draft) => {
        setSelectedDraft(draft);
        setPayments([{ mode: 'CASH', amount: draft.totalAmount, reference: '', bankId: '', bankName: '' }]);
    };

    const addPayment = () => {
        setPayments([...payments, { mode: 'CASH', amount: '', reference: '', bankId: '', bankName: '' }]);
    };

    const removePayment = (index) => {
        setPayments(payments.filter((_, i) => i !== index));
    };

    const updatePayment = (index, field, value) => {
        const newPayments = [...payments];
        newPayments[index][field] = value;

        // Auto-fill bankName if bankId is set
        if (field === 'bankId') {
            const bank = banks.find(b => b.id === parseInt(value));
            newPayments[index].bankName = bank ? bank.name : '';
        }

        // Validation for CONVERT_TO_ADVANCE (only negative accepted)
        if (field === 'amount' && newPayments[index].mode === 'CONVERT_TO_ADVANCE') {
            const val = parseFloat(value);
            if (val > 0) {
                toast.warning("Advance conversion must be a negative amount (the change to return)");
                newPayments[index].amount = -Math.abs(val);
            }
        }

        setPayments(newPayments);
    };

    const totalReceived = payments.reduce((sum, p) => sum + parseFloat(p.amount || 0), 0);
    const originalTotal = selectedDraft ? parseFloat(selectedDraft.totalAmount) : 0;
    const totalDiscount = Math.max(0, originalTotal - totalReceived);
    const amountToPay = originalTotal - totalDiscount;
    const balanceRemaining = Math.max(0, amountToPay - totalReceived);

    const handleFinalize = async (autoPrint = false) => {
        await processFinalize(autoPrint);
    };

    const processFinalize = async (autoPrint = false) => {
        if (!selectedDraft || processing) return;
        if (totalReceived <= 0) return toast.warning("Enter valid payment amounts");

        const result = await showConfirm(
            'Finalize Transaction?',
            `Confirm payment of ₹${totalReceived.toLocaleString()} and generate invoice.`,
            'Yes, Finalize',
            'question'
        );
        if (!result.isConfirmed) return;

        setProcessing(true);
        try {
            let res;
            if (selectedDraft._type === 'ADVANCE') {
                const payload = {
                    payments: payments.filter(p => parseFloat(p.amount) > 0).map(p => ({
                        ...p,
                        amount: parseFloat(p.amount)
                    })),
                    notes
                };
                res = await api.post(`/customer-advances/${selectedDraft.id}/finalize`, payload);
                toast.success(`Advance Finalized! Number: ${res.data.advanceNumber}`);
            } else {
                // Calculate pro-rata discounts for items based on Amount (more robust for mixed items)
                const finalizedItems = selectedDraft.items.map(item => {
                    const itemTotal = parseFloat(item.total || 0) + parseFloat(item.taxAmount || 0);
                    const discountFraction = originalTotal > 0 ? (itemTotal / originalTotal) : 0;
                    const itemDiscountInclusive = parseFloat(totalDiscount) * discountFraction;
                    
                    // Derive tax-exclusive discount (Approximate)
                    const taxRate = parseFloat(item.taxRate || 3) / 100;
                    const itemDiscountExclusive = itemDiscountInclusive / (1 + taxRate);

                    return {
                        ...item,
                        discountAmount: itemDiscountExclusive,
                        finalAmount: parseFloat(item.total) - itemDiscountExclusive
                    };
                });

                const payload = {
                    saleId: selectedDraft.id,
                    discountAmount: parseFloat(totalDiscount),
                    items: finalizedItems,
                    payments: payments.filter(p => parseFloat(p.amount) > 0).map(p => ({
                        ...p,
                        amount: parseFloat(p.amount)
                    })),
                    paymentDetails: { notes }
                };

                res = await api.post('/new-pos/sales/finalize', payload);
                const finalSaleData = res.data.sale || res.data;
                toast.success(`Bill Finalized! Invoice: ${finalSaleData?.invoiceNumber}`);

                // Open Invoice Preview Modal
                if (finalSaleData) {
                    setPrintSaleData(finalSaleData);
                    setShowInvoicePreview(true);
                }
            }

            // Close Modal & Refresh
            setSelectedDraft(null);
            setNotes('');
            fetchDrafts();
        } catch (error) {
            console.error(error);
            const errorMsg = error.response?.data?.error || "Finalize Failed";
            toast.error(errorMsg);
            
            // If the error indicates it's already completed, we should refresh the UI
            if (errorMsg.toLowerCase().includes("already completed") || errorMsg.toLowerCase().includes("already finalized")) {
                setSelectedDraft(null);
                fetchDrafts();
            }
        } finally {
            setProcessing(false);
        }
    };

    const handleDeleteDraft = async () => {
        if (!selectedDraft) return;

        const result = await showDeleteConfirm(
            'Delete Draft?',
            'This will unlock all items in this bill. This action cannot be undone.'
        );
        if (!result.isConfirmed) return;

        setProcessing(true);
        try {
            await api.delete(`/new-pos/sales/${selectedDraft.id}`);
            showSuccess("Deleted!", "Draft deleted and SKUs unlocked.");
            setSelectedDraft(null);
            fetchDrafts();
        } catch (error) {
            console.error(error);
            showError("Delete Failed", error.response?.data?.error || "Unable to delete draft");
        } finally {
            setProcessing(false);
        }
    };

    const handleReverseToEstimate = async (draftId) => {
        const id = draftId || selectedDraft?.id;
        if (!id) return;

        const result = await showConfirm(
            'Reverse to Estimate?',
            'This will send the bill back to the salesman for corrections.',
            'Yes, Reverse It',
            'question'
        );
        if (!result.isConfirmed) return;

        setProcessing(true);
        try {
            await api.post(`/new-pos/sales/reverse/${id}`);
            showSuccess("Reversed", "Bill sent back to Salesman.");
            setSelectedDraft(null);
            setViewingDraft(null);
            fetchDrafts();
        } catch (error) {
            console.error(error);
            showError("Reverse Failed", error.response?.data?.error || "Unable to reverse bill");
        } finally {
            setProcessing(false);
        }
    };

    // Filtered Drafts
    const filteredDrafts = drafts.filter(d =>
        (d.invoiceNumber?.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (d.customer?.name?.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (d.salesman?.name?.toLowerCase().includes(searchTerm.toLowerCase()))
    );

    return (
        <div ref={moduleRef} className={`flex flex-col bg-gray-50 overflow-hidden ${isModuleFullscreen ? 'h-screen p-6 overflow-auto' : 'h-[calc(100vh-245px)] p-4 sm:p-6 rounded-lg shadow-sm border border-gray-200'}`}>
            <Head>
                <title>Cash Counter | {theme.companyProfile?.companyName || 'Jewellery ERP'}</title>
            </Head>

            {/* Header */}
            <div className="bg-white shadow-sm border-b p-4 flex justify-between items-center" style={{ borderTop: `4px solid ${theme.primaryColor}` }}>
                <h1 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                    <FaMoneyBillWave className="text-green-600" /> Cash Counter
                </h1>
                <div className="flex gap-4 items-center">
                    {(user?.role === 'admin' || user?.branchType === 'HEAD_OFFICE') && (
                        <div className="w-48">
                            <SearchableSelect
                                options={branches.map(b => ({ value: b.id.toString(), label: b.name }))}
                                value={selectedBranch}
                                onChange={(val) => setSelectedBranch(val)}
                                className="font-bold text-gray-700"
                                disabled={!(user?.role === 'admin' && (!user?.branchId || user?.branchType === 'HEAD_OFFICE'))}
                            />
                        </div>
                    )}
                    <div className="flex bg-gray-100 p-1 rounded-xl border border-gray-200">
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
                    <div className="relative">
                        <input
                            type="text"
                            placeholder="Search Bills..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="pl-8 pr-4 py-1.5 border rounded-full text-xs outline-none w-48 md:w-64"
                            style={{ borderColor: theme.primaryColor + '30' }}
                        />
                        <FaSearch className="absolute left-3 top-2 text-gray-400" size={12} />
                    </div>
                    <button onClick={() => fetchDrafts()} className="p-2 bg-gray-100 rounded-full hover:bg-gray-200 transition">
                        <FaSync size={14} className={loading ? "animate-spin text-gray-600" : "text-gray-600"} />
                    </button>
                    <div className="w-px h-8 bg-gray-200 mx-2"></div>
                    <button
                        onClick={() => toggleFullScreen(moduleRef.current)}
                        className="p-2.5 bg-white border border-slate-200 text-slate-500 hover:text-primary hover:border-primary/30 rounded-xl transition-all shadow-sm group"
                        title={isModuleFullscreen ? "Exit Module View" : "Module Focus View"}
                    >
                        {isModuleFullscreen ? <FiMinimize2 size={20} /> : <FiMaximize2 size={20} />}
                    </button>
                </div>
            </div>

            {/* Main Content */}
            <div className="flex-1 overflow-auto p-4">
                {filteredDrafts.length === 0 ? (
                    <div className="flex flex-col items-center justify-center p-24 text-gray-300 opacity-60 bg-white rounded-3xl border-2 border-dashed">
                        <FaCheck size={64} className="mb-4 opacity-20" />
                        <p className="font-black uppercase tracking-widest text-sm">No pending bills</p>
                    </div>
                ) : viewMode === 'card' ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 animate-in fade-in slide-in-from-bottom-5 duration-500">
                        {filteredDrafts.map(draft => (
                            <div key={draft.id}
                                className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 hover:shadow-md transition cursor-pointer group relative overflow-hidden flex flex-col h-full"
                                onClick={() => handleSelectDraft(draft)}
                            >
                                <div className="absolute top-0 left-0 w-1 h-full" style={{ backgroundColor: theme.primaryColor }}></div>
                                <div className="flex justify-between items-start mb-3">
                                    <div>
                                        <div className="flex gap-2">
                                            <span className="text-[10px] font-black bg-gray-100 px-2 py-0.5 rounded text-gray-600 uppercase tracking-widest">
                                                {draft.invoiceNumber}
                                            </span>
                                            {draft._type === 'ADVANCE' && (
                                                <span className="text-[10px] font-black bg-primary-light px-2 py-0.5 rounded text-primary uppercase tracking-widest">
                                                    ADVANCE
                                                </span>
                                            )}
                                            {draft.status === 'APPROVED' && (
                                                <span className="text-[10px] font-black bg-green-50 px-2 py-0.5 rounded text-green-600 uppercase tracking-widest border border-green-100">
                                                    APPROVED
                                                </span>
                                            )}
                                        </div>
                                        <div className="text-base font-black text-gray-800 mt-2 truncate max-w-[150px]">{draft.customer?.name || "Walk-in"}</div>
                                        <div className="text-[10px] text-gray-500 font-bold mt-1 uppercase tracking-tight">{draft.salesman?.name ? `By ${draft.salesman.name}` : ''}</div>
                                    </div>
                                    <div className="text-right">
                                        <div className="text-xl font-black" style={{ color: theme.primaryColor }}>₹{parseFloat(draft.totalAmount).toLocaleString()}</div>
                                        <div className="text-[10px] text-gray-400 font-mono mt-1 font-bold">{new Date(draft.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                                    </div>
                                </div>
                                {/* Financial & Weight Summary */}
                                <div className="mt-auto pt-3 border-t border-dashed space-y-2">
                                    <div className="flex justify-between text-[10px] font-black text-gray-400 uppercase tracking-widest">
                                        <span>{draft.items?.length || 0} Items</span>
                                        <div className="flex gap-2">
                                            <span>GW: <span className="text-gray-600">{(parseFloat(draft.grossWeight) || 0).toFixed(3)}g</span></span>
                                            <span>NW: <span className="text-gray-600">{(parseFloat(draft.netWeight) || 0).toFixed(3)}g</span></span>
                                        </div>
                                    </div>
                                    {draft._type === 'SALE' && (
                                        <div className="flex justify-between text-[9px] font-bold text-gray-400 uppercase tracking-tighter">
                                            <span>SW: {(parseFloat(draft.stoneWeight) || 0).toFixed(3)}g</span>
                                            <div className="flex gap-2">
                                                <span>Taxable: <span className="text-gray-700">₹{parseFloat(draft.subTotal || 0).toLocaleString()}</span></span>
                                                <span>Tax: <span className="text-gray-700">₹{parseFloat(draft.taxAmount || 0).toLocaleString()}</span></span>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                <div className="mt-3 flex gap-2">
                                    <button
                                        onClick={(e) => { e.stopPropagation(); setViewingDraft(draft); }}
                                        className="flex-1 text-[9px] uppercase font-black tracking-widest py-2 bg-gray-50 rounded-lg hover:bg-gray-100 text-gray-500 flex items-center justify-center gap-2 transition-all"
                                    >
                                        <FaEye size={12} /> View
                                    </button>
                                    <button
                                        onClick={(e) => { e.stopPropagation(); handleReverseToEstimate(draft.id); }}
                                        className="flex-1 text-[9px] uppercase font-black tracking-widest py-2 bg-orange-50 text-orange-600 rounded-lg hover:bg-orange-100 flex items-center justify-center gap-2 transition-all"
                                        title="Reverse to Estimate"
                                    >
                                        <FaArrowLeft size={10} /> Reverse
                                    </button>
                                    <button
                                        onClick={(e) => { e.stopPropagation(); handleSelectDraft(draft); }}
                                        className="flex-1 text-[9px] uppercase font-black tracking-widest py-2 text-white rounded-lg shadow-lg shadow-primary/10 transition-all flex items-center justify-center gap-2"
                                        style={{ backgroundColor: theme.primaryColor }}
                                    >
                                        <FaMoneyBillWave size={12} /> Pay
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    /* Table View */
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
                                    <th className="p-5 text-right text-primary" style={{ color: theme.primaryColor }}>Grand Total</th>
                                    <th className="p-5 text-center">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {filteredDrafts.map(draft => (
                                    <tr key={draft.id} className="hover:bg-primary/5 transition-colors group cursor-pointer" onClick={() => handleSelectDraft(draft)}>
                                        <td className="p-5">
                                            <div className="flex items-center gap-2">
                                                <span className="font-black text-gray-800 block">{draft.invoiceNumber}</span>
                                                {draft._type === 'ADVANCE' && (
                                                    <span className="text-[8px] font-black px-1.5 py-0.5 bg-primary-light text-primary rounded-md border border-primary/20">ADVANCE</span>
                                                )}
                                                {draft.status === 'APPROVED' && (
                                                    <span className="text-[8px] font-black px-1.5 py-0.5 bg-green-50 text-green-600 rounded-md border border-green-200">APPROVED</span>
                                                )}
                                            </div>
                                            <span className="text-[10px] text-gray-400 font-mono mt-0.5 block">{new Date(draft.createdAt).toLocaleString()}</span>
                                        </td>
                                        <td className="p-5">
                                            <span className="font-black text-gray-800 block text-sm">{draft.customer?.name || "Walk-in"}</span>
                                            <span className="text-[10px] text-gray-400 font-bold block mt-0.5">{draft.customer?.phone}</span>
                                        </td>
                                        <td className="p-5">
                                            <span className="font-bold text-gray-600 block">{draft.salesman?.name}</span>
                                        </td>
                                        <td className="p-5 text-right font-black text-gray-400">
                                            {draft.items?.length || 0}
                                        </td>
                                        <td className="p-5 text-right">
                                            <div className="font-mono font-black text-gray-600">{(parseFloat(draft.grossWeight) || 0).toFixed(3)}g</div>
                                            <div className="text-[10px] font-bold text-gray-400">{(parseFloat(draft.netWeight) || 0).toFixed(3)}g</div>
                                        </td>
                                        <td className="p-5 text-right font-mono font-bold text-gray-400">
                                            {(parseFloat(draft.stoneWeight) || 0).toFixed(3)}g
                                        </td>
                                        <td className="p-5 text-right font-bold text-gray-500">
                                            ₹{parseFloat((draft._type === 'SALE' ? draft.subTotal : draft.totalAmount) || 0).toLocaleString()}
                                        </td>
                                        <td className="p-5 text-right font-bold text-gray-500">
                                            ₹{parseFloat(draft.taxAmount || 0).toLocaleString()}
                                        </td>
                                        <td className="p-5 text-right">
                                            <span className="text-base font-black" style={{ color: theme.primaryColor }}>₹{parseFloat(draft.totalAmount).toLocaleString()}</span>
                                        </td>
                                        <td className="p-5" onClick={(e) => e.stopPropagation()}>
                                            <div className="flex justify-center gap-2">
                                                <button onClick={() => setViewingDraft(draft)} className="p-2 hover:bg-primary-light text-gray-300 hover:text-primary rounded-lg transition-all" title="View"><FaEye size={16} /></button>
                                                <button onClick={() => handleReverseToEstimate(draft.id)} className="p-2 hover:bg-orange-50 text-gray-300 hover:text-orange-600 rounded-lg transition-all" title="Reverse to Estimate"><FaArrowLeft size={14} /></button>
                                                <button
                                                    onClick={() => handleSelectDraft(draft)}
                                                    className="px-4 py-2 text-white rounded-lg font-black text-[10px] uppercase tracking-widest shadow-lg shadow-primary/20 transition-all hover:scale-105"
                                                    style={{ backgroundColor: theme.primaryColor }}
                                                >
                                                    Pay Now
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Payment Modal */}
            {selectedDraft && (
                <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center backdrop-blur-md p-4 animate-in fade-in duration-300">
                    <div className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-2xl overflow-hidden animate-in zoom-in-95 duration-300 border border-white/20">
                        {/* Modal Header */}
                        <div className="relative p-8 pb-6 overflow-hidden">
                            <div className="absolute top-0 left-0 w-full h-full opacity-[0.03] pointer-events-none" style={{ backgroundColor: theme.primaryColor }}></div>
                            <div className="flex justify-between items-start relative z-10">
                                <div>
                                    <h2 className="text-2xl font-black text-gray-800 tracking-tight flex items-center gap-3">
                                        Complete Payment
                                        <span className="text-[10px] font-black px-2 py-1 rounded-full bg-gray-100 text-gray-400 uppercase tracking-widest border border-gray-200">
                                            {selectedDraft.invoiceNumber}
                                        </span>
                                    </h2>
                                    <p className="text-xs text-gray-400 font-bold mt-1 uppercase tracking-tighter">Please review the bill and finalize the transaction</p>
                                </div>
                                <button
                                    onClick={() => setSelectedDraft(null)}
                                    className="p-2 transition-all hover:rotate-90 hover:text-red-500 bg-gray-50 rounded-full border border-gray-100 text-gray-400 shadow-sm"
                                >
                                    <FaTimes size={20} />
                                </button>
                            </div>
                        </div>

                        <div className="px-8 pb-3 max-h-[65vh] overflow-y-auto custom-scrollbar">
                            {/* Main Amount Card */}
                            <div className="relative p-6 rounded-3xl border-2 mb-6 overflow-hidden transition-all group shadow-xl shadow-primary/5"
                                style={{ backgroundColor: theme.primaryColor + '08', borderColor: theme.primaryColor + '15' }}
                            >
                                <div className="absolute top-0 right-0 p-8 opacity-[0.05] group-hover:scale-110 transition-transform duration-700">
                                    <FaMoneyBillWave size={120} style={{ color: theme.primaryColor }} />
                                </div>
                                <div className="relative z-10">
                                    <div className="flex justify-between items-start">
                                        <div>
                                            <span className="text-[10px] font-black uppercase tracking-[0.2em] opacity-40" style={{ color: theme.primaryColor }}>Net Payable</span>
                                            <div className="text-5xl font-black mt-1 flex items-baseline gap-2 tracking-tighter" style={{ color: theme.primaryColor }}>
                                                <span className="text-2xl opacity-60">₹</span>
                                                {amountToPay.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                            </div>
                                        </div>
                                        <div className="text-right">
                                            <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest">Original Total</span>
                                            <div className="text-sm font-bold text-gray-400 line-through">₹ {parseFloat(selectedDraft.totalAmount).toLocaleString()}</div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Info Grid */}
                            <div className="grid grid-cols-3 gap-3 mb-6">
                                <div className="p-4 bg-gray-50/50 rounded-2xl border border-gray-100 flex flex-col gap-1 group hover:border-primary/20 transition-all">
                                    <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest">Total Weight</span>
                                    <div className="text-sm font-black text-gray-700">{(parseFloat(selectedDraft.grossWeight) || 0).toFixed(3)}g</div>
                                    <div className="flex justify-between text-[8px] text-gray-400 font-bold uppercase tracking-tight">
                                        <span>NW: {(parseFloat(selectedDraft.netWeight) || 0).toFixed(3)}g</span>
                                        <span>SW: {(parseFloat(selectedDraft.stoneWeight) || 0).toFixed(3)}g</span>
                                    </div>
                                </div>
                                <div className="p-4 bg-gray-50/50 rounded-2xl border border-gray-100 flex flex-col gap-1 group hover:border-primary/20 transition-all">
                                    <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest">Taxable Amount</span>
                                    <div className="text-sm font-black text-gray-700">₹{parseFloat(selectedDraft.taxableAmount || selectedDraft.subTotal || 0).toLocaleString()}</div>
                                </div>
                                <div className="p-4 bg-gray-50/50 rounded-2xl border border-gray-100 flex flex-col gap-1 group hover:border-primary/20 transition-all">
                                    <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest">GST (VAT)</span>
                                    <div className="text-sm font-black text-primary" style={{ color: theme.primaryColor }}>
                                        ₹{selectedDraft._type === 'ADVANCE' ? 'N/A' : parseFloat(selectedDraft.taxAmount || 0).toLocaleString()}
                                    </div>
                                </div>
                            </div>

                            {/* Discount & Payment Control */}
                            <div className="space-y-4">
                                <div className="flex gap-4 p-5 bg-gray-50/80 rounded-2xl border border-gray-100 relative overflow-hidden group">
                                    <div className="absolute top-0 left-0 w-1 h-full" style={{ backgroundColor: theme.primaryColor }}></div>
                                    <div className="flex-1">
                                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 block">System Discount (Auto)</label>
                                        <div className="relative">
                                            <span className="absolute left-4 top-1/2 -translate-y-1/2 font-black text-gray-300">₹</span>
                                            <input
                                                type="text"
                                                readOnly
                                                value={totalDiscount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                className="w-full pl-8 pr-4 py-3 bg-white border-2 border-gray-100 rounded-xl text-sm font-black text-red-500 outline-none transition-all"
                                            />
                                        </div>
                                    </div>
                                    <div className="w-[1px] bg-gray-200 flex-none h-auto my-2"></div>
                                    <div className="flex-col flex justify-center px-4">
                                        <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1">Due After Disc</span>
                                        <div className="text-lg font-black text-gray-800">₹ {amountToPay.toLocaleString()}</div>
                                    </div>
                                </div>

                                <div className="flex justify-between items-center px-1">
                                    <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Payment Breakdown</h4>
                                    <button
                                        onClick={addPayment}
                                        className="text-[9px] font-black uppercase py-1.5 px-4 rounded-full text-white shadow-lg shadow-primary/20 flex items-center gap-2 hover:scale-105 active:scale-95 transition-all"
                                        style={{ backgroundColor: theme.primaryColor }}
                                    >
                                        <FaPlus size={8} /> Split Payment
                                    </button>
                                </div>

                                {payments.map((p, index) => (
                                    <div key={index} className="p-5 rounded-3xl bg-white border border-gray-100 shadow-sm space-y-4 relative group/pay animate-in slide-in-from-right-5 hover:shadow-md transition-shadow">
                                        {payments.length > 1 && (
                                            <button
                                                onClick={() => removePayment(index)}
                                                className="absolute top-4 right-4 text-gray-300 hover:text-red-500 transition-colors p-2 hover:bg-red-50 rounded-full"
                                            >
                                                <FaTrash size={12} />
                                            </button>
                                        )}
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                            <div className="space-y-1.5">
                                                <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest block ml-1">Payment Mode</label>
                                                <SearchableSelect
                                                    options={['CASH', 'CARD', 'UPI', 'BANK_TRANSFER', 'CREDIT', 'CONVERT_TO_ADVANCE'].map(m => ({ value: m, label: m.replace(/_/g, ' ') }))}
                                                    value={p.mode}
                                                    onChange={(val) => {
                                                        const update = { mode: val };
                                                        if (val === 'CONVERT_TO_ADVANCE' && (!p.amount || parseFloat(p.amount) > 0)) {
                                                            const currentReceived = payments.reduce((sum, pay, i) => i === index ? sum : sum + parseFloat(pay.amount || 0), 0);
                                                            const change = amountToPay - currentReceived;
                                                            if (change < 0) update.amount = change;
                                                        }
                                                        updatePayment(index, 'mode', val);
                                                        if (update.amount) updatePayment(index, 'amount', update.amount);
                                                    }}
                                                    className="w-full text-xs font-black h-11"
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest block ml-1">Amount</label>
                                                <input
                                                    type="number"
                                                    value={p.amount}
                                                    onChange={(e) => updatePayment(index, 'amount', e.target.value)}
                                                    placeholder="0.00"
                                                    className="w-full px-4 h-11 border-2 border-gray-50 bg-gray-50/50 rounded-xl text-sm font-black focus:bg-white focus:border-primary/20 outline-none transition-all"
                                                />
                                            </div>
                                        </div>

                                        {(p.mode === 'UPI' || p.mode === 'BANK_TRANSFER') && (
                                            <div className="space-y-1.5 animate-in slide-in-from-top-2">
                                                <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest block ml-1">Select Bank Account</label>
                                                <SearchableSelect
                                                    options={banks.map(b => ({ value: b.id, label: b.name }))}
                                                    value={p.bankId}
                                                    onChange={(val) => updatePayment(index, 'bankId', val)}
                                                    placeholder="Choose Destination Bank..."
                                                    className="text-xs h-11"
                                                />
                                            </div>
                                        )}

                                        {p.mode !== 'CASH' && (
                                            <div className="relative animate-in slide-in-from-top-2">
                                                <input
                                                    type="text"
                                                    placeholder="Reference Number / TXN ID"
                                                    value={p.reference}
                                                    onChange={(e) => updatePayment(index, 'reference', e.target.value)}
                                                    className="w-full px-4 py-2 border border-gray-100 rounded-xl text-[10px] bg-gray-50 font-bold focus:bg-white outline-none border-dashed uppercase tracking-wider"
                                                />
                                            </div>
                                        )}
                                    </div>
                                ))}

                                <div className="flex justify-between items-center py-4 px-6 bg-gray-50 rounded-3xl border border-gray-100 border-dashed">
                                    <div>
                                        <div className="text-[9px] font-black text-gray-400 uppercase tracking-widest">Total Received</div>
                                        <div className="text-lg font-black text-gray-800">₹ {totalReceived.toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
                                    </div>
                                    <div className="text-right">
                                        <div className="text-[9px] font-black text-gray-400 uppercase tracking-widest">Remaining</div>
                                        <div className={`text-xl font-black ${balanceRemaining === 0 ? 'text-green-600' : 'text-red-500'} flex items-center justify-end gap-2`}>
                                            {balanceRemaining === 0 && <FaCheck size={12} />}
                                            ₹ {Math.abs(balanceRemaining).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                            {balanceRemaining < 0 && <span className="text-[10px]">(Change)</span>}
                                        </div>
                                    </div>
                                </div>
                                {balanceRemaining > 0 && (
                                    <div className="mt-4 px-6 py-3 bg-red-50 border border-red-100 rounded-2xl flex items-center justify-between group animate-pulse">
                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded-full bg-red-100 text-red-600 flex items-center justify-center">
                                                <FaExclamationCircle size={14} />
                                            </div>
                                            <div>
                                                <div className="text-[10px] font-black text-red-600 uppercase tracking-widest leading-none mb-1">Payment Required</div>
                                                <div className="text-[9px] text-red-400 font-bold">Please settle the remaining balance to finalize</div>
                                            </div>
                                        </div>
                                        <div className="text-right">
                                            <div className="text-[14px] font-black text-red-600 leading-none">₹{balanceRemaining.toLocaleString()}</div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Modal Footer */}
                        <div className="p-8 pt-4 bg-white border-t flex flex-wrap gap-4 items-center justify-end">

                            <button
                                onClick={() => setSelectedDraft(null)}
                                className="px-8 py-4 text-gray-400 font-black hover:text-gray-600 transition text-[10px] uppercase tracking-widest"
                            >
                                Back
                            </button>

                            <button
                                onClick={() => handleFinalize(true)}
                                disabled={processing || balanceRemaining > 0}
                                className="px-10 py-4 border-2 border-primary text-primary font-black rounded-2xl shadow-xl transition flex justify-center items-center gap-3 text-[10px] uppercase tracking-[0.2em] shadow-primary/5 disabled:opacity-50 disabled:grayscale hover:bg-primary hover:text-white transition-all"
                                style={{ borderColor: theme.primaryColor, color: theme.primaryColor }}
                                onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = theme.primaryColor; e.currentTarget.style.color = '#fff'; }}
                                onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = theme.primaryColor; }}
                            >
                                {processing ? <FaSync className="animate-spin" /> : <FaPrint size={14} />}
                                Finalize & View Print
                            </button>

                            <button
                                onClick={() => handleFinalize(false)}
                                disabled={processing || balanceRemaining > 0}
                                className="px-10 py-4 text-white font-black rounded-2xl shadow-xl transition flex justify-center items-center gap-3 text-[10px] uppercase tracking-[0.2em] shadow-primary/20 disabled:opacity-50 disabled:grayscale hover:scale-[1.02] active:scale-95 transition-all"
                                style={{ backgroundColor: theme.primaryColor }}
                            >
                                {processing ? <FaSync className="animate-spin" /> : <FaCheck size={14} />}
                                Finalize Transaction
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Read-Only Bill View */}
            {
                viewingDraft && (
                    <div className="fixed inset-0 bg-black/50 z-[60] flex items-center justify-center backdrop-blur-sm p-4">
                        <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden animate-scale-in">
                            <div className="p-4 border-b flex justify-between items-center bg-gray-50">
                                <h3 className="font-bold text-gray-800">Bill Details: {viewingDraft.invoiceNumber}</h3>
                                <button onClick={() => setViewingDraft(null)} className="text-gray-400 hover:text-red-500"><FaTimes /></button>
                            </div>
                            <div className="p-6 max-h-[70vh] overflow-auto">
                                <div className="grid grid-cols-2 gap-4 mb-6 text-xs bg-primary-light/50 p-4 rounded-lg border border-primary/20">
                                    <div>
                                        <div className="text-gray-400 font-bold uppercase text-[9px]">Customer</div>
                                        <div className="font-bold text-primary-dark">{viewingDraft.customer?.name || 'Walk-in'}</div>
                                        <div className="text-gray-500">{viewingDraft.customer?.phone}</div>
                                    </div>
                                    <div>
                                        <div className="text-gray-400 font-bold uppercase text-[9px]">Salesman</div>
                                        <div className="font-bold text-primary-dark">{viewingDraft.salesman?.name}</div>
                                    </div>
                                </div>

                                <table className="w-full text-xs">
                                    <thead className="text-gray-400 border-b">
                                        <tr>
                                            <th className="text-left font-bold pb-2">Item</th>
                                            <th className="text-right font-bold pb-2">G.Wt</th>
                                            <th className="text-right font-bold pb-2">Amount</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {viewingDraft.items?.map((item, i) => (
                                            <tr key={i} className="border-b border-gray-50 bg-white">
                                                <td className="py-3">
                                                    <div className="font-bold text-gray-800">{item.product?.name || item.name}</div>
                                                    <div className="text-[10px] text-gray-400 capitalize">{item.purity} {item.makingChargeType}</div>
                                                </td>
                                                <td className="text-right py-3 font-mono text-gray-600">{(parseFloat(item.grossWeight) || 0).toFixed(3)}</td>
                                                <td className="text-right py-3 font-bold text-gray-800">₹ {parseFloat(item.total).toLocaleString()}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>

                                <div className="mt-6 flex flex-col items-end space-y-2 border-t pt-4 border-dashed border-gray-200">
                                    <div className="flex flex-col items-end w-full mb-3 border-b pb-3 border-gray-100 border-dashed">
                                        <div className="flex justify-between w-48 text-[9px] font-black uppercase tracking-widest text-gray-400">
                                            <span>Gross Weight:</span>
                                            <span className="text-gray-600">{(parseFloat(viewingDraft.grossWeight) || 0).toFixed(3)}g</span>
                                        </div>
                                        <div className="flex justify-between w-48 text-[9px] font-black uppercase tracking-widest text-gray-400">
                                            <span>Stone Weight:</span>
                                            <span className="text-gray-600">{(parseFloat(viewingDraft.stoneWeight) || 0).toFixed(3)}g</span>
                                        </div>
                                        <div className="flex justify-between w-48 text-[10px] font-black uppercase tracking-widest text-gray-800 mt-1">
                                            <span>Net Weight:</span>
                                            <span>{(parseFloat(viewingDraft.netWeight) || 0).toFixed(3)}g</span>
                                        </div>
                                    </div>
                                    <div className="flex justify-between w-48 text-[10px] font-black text-gray-400 uppercase tracking-widest">
                                        <span>Taxable:</span>
                                        <span className="text-gray-600">₹{parseFloat((viewingDraft._type === 'SALE' ? viewingDraft.subTotal : viewingDraft.totalAmount) || 0).toLocaleString()}</span>
                                    </div>
                                    <div className="flex justify-between w-48 text-[10px] font-black text-gray-400 uppercase tracking-widest">
                                        <span>GST Amount:</span>
                                        <span className="text-gray-600">₹{parseFloat(viewingDraft.taxAmount || 0).toLocaleString()}</span>
                                    </div>
                                    <div className="flex justify-between w-56 text-lg font-black pt-2" style={{ color: theme.primaryColor }}>
                                        <span className="uppercase tracking-tighter">Grand Total:</span>
                                        <span>₹{parseFloat(viewingDraft.totalAmount).toLocaleString()}</span>
                                    </div>
                                </div>
                            </div>
                            <div className="p-4 bg-gray-50 border-t flex justify-end gap-3">
                                <button
                                    onClick={() => handleReverseToEstimate(viewingDraft.id)}
                                    className="px-6 py-2 bg-orange-50 text-orange-600 border border-orange-100 rounded-lg font-bold text-xs uppercase tracking-widest hover:bg-orange-100 transition flex items-center gap-2"
                                >
                                    <FaArrowLeft size={12} /> Reverse
                                </button>
                                <button
                                    onClick={() => setViewingDraft(null)}
                                    className="px-6 py-2 bg-white border border-gray-200 rounded-lg font-bold text-gray-600 hover:bg-gray-100 transition text-xs uppercase tracking-widest"
                                >
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>
                )
            }

            {/* Hidden Estimate Print Content */}
            <div className="hidden">
                <EstimatePrint
                    ref={printRef}
                    data={{
                        sale: selectedDraft,
                        company: companyProfile || JSON.parse(localStorage.getItem('companyProfile') || '{}')
                    }}
                />
            </div>

            {/* Invoice Print Preview Modal */}
            {showInvoicePreview && printSaleData && (
                <div className="fixed inset-0 z-[70] flex flex-col bg-black/80 backdrop-blur-md animate-in fade-in duration-300">
                    <style type="text/css">
                        {`
                            @media print {
                                .modal-header, .modal-footer { display: none !important; }
                                .flex-1 { overflow: visible !important; height: auto !important; }
                                body { background: white !important; }
                            }
                        `}
                    </style>

                    {/* Modal Header - Clean Title Only */}
                    <div className="modal-header flex-none flex items-center justify-between px-8 py-5 bg-white border-b shadow-sm">
                        <div className="flex items-center gap-4">
                            <div className="w-10 h-10 rounded-2xl flex items-center justify-center shadow-inner" style={{ backgroundColor: theme.primaryColor + '10' }}>
                                <FaFileInvoice style={{ color: theme.primaryColor }} size={18} />
                            </div>
                            <div>
                                <h2 className="text-lg font-black text-gray-800 leading-none tracking-tight">Invoice Preview</h2>
                                <p className="text-[10px] text-gray-400 font-bold uppercase tracking-[0.2em] mt-1.5 flex items-center gap-2">
                                    <span style={{ color: theme.primaryColor }}>●</span> {printSaleData?.invoiceNumber || 'GENERATING...'}
                                </p>
                            </div>
                        </div>
                        <button
                            onClick={closeInvoicePreview}
                            className="p-2.5 bg-gray-50 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-full transition-all border border-gray-100"
                            title="Close Preview"
                        >
                            <FaTimes size={18} />
                        </button>
                    </div>

                    {/* Invoice Scrollable Body */}
                    <div className="flex-1 overflow-y-auto py-12 px-6 flex justify-center bg-gray-900/10 custom-scrollbar">
                        <div className="shadow-[0_20px_50px_rgba(0,0,0,0.3)] rounded-lg overflow-hidden bg-white h-fit ring-1 ring-black/5">
                            {(() => {
                                const selectedBranchRecord = branches.find(b => b.id.toString() === selectedBranch);
                                const template = selectedBranchRecord?.invoiceTemplate || 'sales_invoice';
                                const commonProps = { 
                                    ref: invoicePrintRef, 
                                    data: { 
                                        sale: {
                                            ...printSaleData,
                                            // Ensure balance exists for display
                                            paidAmount: printSaleData.paidAmount ?? printSaleData.totalAmount,
                                            balanceAmount: printSaleData.balanceAmount ?? 0
                                        }, 
                                        company: companyProfile, 
                                        settings: invoiceSettings 
                                    } 
                                };

                                if (template === 'dynamic_invoice') {
                                    return <DynamicInvoice {...commonProps} printData={commonProps.data.sale} companyProfile={companyProfile} invoiceSettings={invoiceSettings} />;
                                } else if (template === 'retail_invoice') {
                                    return <RetailInvoicePrint {...commonProps} />;
                                } else if (template === 'tax_invoice') {
                                    return <TaxInvoicePrint {...commonProps} />;
                                } else {
                                    return <SalesInvoicePrint {...commonProps} />;
                                }
                            })()}
                        </div>
                    </div>

                    {/* Sticky Modal Footer - Consolidated Actions */}
                    <div className="modal-footer flex-none flex items-center justify-center gap-5 px-8 py-5 bg-white border-t border-gray-100 shadow-[0_-10px_25px_rgba(0,0,0,0.05)]">
                        <button
                            onClick={handleInvoicePrint}
                            className="group flex items-center gap-3 px-10 py-3.5 text-white text-[11px] font-black uppercase tracking-[0.2em] rounded-2xl shadow-xl transition-all hover:scale-105 active:scale-95 hover:shadow-primary/30"
                            style={{ backgroundColor: theme.primaryColor }}
                        >
                            <FaPrint size={14} className="group-hover:animate-bounce" /> Print Invoice
                        </button>
                        
                        <button
                            onClick={handleInvoicePrint} // PDF logic is typically built into print dialog or separate hook
                            className="group flex items-center gap-3 px-8 py-3.5 bg-emerald-500 text-white text-[11px] font-black uppercase tracking-[0.2em] rounded-2xl shadow-xl transition-all hover:scale-105 active:scale-95 hover:bg-emerald-600 hover:shadow-emerald-200"
                        >
                            <FaDownload size={14} className="group-hover:translate-y-0.5" /> Download PDF
                        </button>

                        <div className="w-[1px] h-8 bg-gray-100 mx-2"></div>

                        <button
                            onClick={closeInvoicePreview}
                            className="px-8 py-3.5 bg-gray-50 text-gray-500 text-[11px] font-black uppercase tracking-[0.2em] rounded-2xl border border-gray-200 transition-all hover:bg-red-50 hover:text-red-500 hover:border-red-100 active:scale-95"
                        >
                            Close Preview
                        </button>
                    </div>
                </div>
            )}
        </div >
    );
}
