import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useRouter } from 'next/router';
import api from '@/lib/api';
import { FiSearch, FiPrinter, FiEye, FiRefreshCw, FiArrowLeft, FiFilter, FiDownload, FiX, FiActivity, FiList, FiEdit2, FiSend, FiClock, FiCheckCircle, FiXCircle, FiCheck, FiLock, FiChevronDown, FiChevronUp } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { useReactToPrint } from 'react-to-print';
import DynamicInvoice from '@/components/DynamicInvoice';
import SalesInvoicePrint from '@/components/SalesInvoicePrint';
import EstimatePrint from '@/components/EstimatePrint';
import Link from 'next/link';
import { formatDate, formatTime } from '@/utils/dateUtils';
import SaleEditModal from '@/components/SaleEditModal';
import { getSocket } from '@/utils/socket';
import { useTheme } from '@/context/ThemeContext';

export default function SalesHistory() {
    const [sales, setSales] = useState([]);
    const [loading, setLoading] = useState(false);
    const [user, setUser] = useState(null);
    const [processing, setProcessing] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [dateRange, setDateRange] = useState({
        from: new Date(new Date().setDate(new Date().getDate() - 30)).toISOString().split('T')[0],
        to: new Date().toISOString().split('T')[0]
    });

    // Invoice Printing
    const [selectedSale, setSelectedSale] = useState(null);
    const [companyProfile, setCompanyProfile] = useState(null);
    const [invoiceSettings, setInvoiceSettings] = useState(null);
    const [showPrintModal, setShowPrintModal] = useState(false); // Modal for selection
    const [printType, setPrintType] = useState('tax'); // 'tax', 'estimate', 'dynamic'
    const [pageSize, setPageSize] = useState('A4'); // 'A4', 'A5'
    const [showDetailModal, setShowDetailModal] = useState(false);
    const [expandedItems, setExpandedItems] = useState(new Set());

    const toggleStones = (itemId) => {
        setExpandedItems(prev => {
            const next = new Set(prev);
            if (next.has(itemId)) next.delete(itemId);
            else next.add(itemId);
            return next;
        });
    };

    const componentRef = useRef();
    const handlePrint = useReactToPrint({ contentRef: componentRef });

    // Audit Trail State
    const [showAuditModal, setShowAuditModal] = useState(false);
    const [selectedVoucher, setSelectedVoucher] = useState(null);
    const [auditEntries, setAuditEntries] = useState([]);
    const [auditLoading, setAuditLoading] = useState(false);

    // ── Edit Workflow State ──────────────────────────────────────────
    const [showEditRequestModal, setShowEditRequestModal] = useState(false);
    const [editTargetSale, setEditTargetSale] = useState(null);
    const [editReason, setEditReason] = useState('');
    const [editRequestLoading, setEditRequestLoading] = useState(false);
    const [editRequestStatuses, setEditRequestStatuses] = useState({}); // { [saleId]: { status, requestId } }
    const [showEditModal, setShowEditModal] = useState(false);
    const [editSaleFull, setEditSaleFull] = useState(null); // full sale data for edit
    const [activeRequestId, setActiveRequestId] = useState(null);
    const [branchAdmins, setBranchAdmins] = useState([]);
    const [selectedAdminId, setSelectedAdminId] = useState('');
    const pollingRef = useRef({});
    const router = useRouter();
    const { theme } = useTheme();

    useEffect(() => {
        fetchSales();
        fetchCompanyDetails();

        // Load user from localStorage
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            try {
                setUser(JSON.parse(storedUser));
            } catch (e) {
                console.error("Failed to parse user from localStorage");
            }
        }
    }, [dateRange]);

    // ── Socket listener for real-time approval/rejection ─────────────
    useEffect(() => {
        let socket;
        try { socket = getSocket(); } catch { return; }
        if (!socket) return; // socket not yet initialised (no ChatSidebar on this page)
        const handler = ({ saleId, status, requestId }) => {
            setEditRequestStatuses(prev => ({ ...prev, [saleId]: { status, requestId } }));
            if (status === 'APPROVED') {
                openEditForm(saleId, requestId);
            }
        };
        socket.on('edit_request_response', handler);
        return () => socket.off('edit_request_response', handler);
    }, []);

    const fetchSales = async () => {
        setLoading(true);
        try {
            const { data } = await api.get(`/sales?startDate=${dateRange.from}&endDate=${dateRange.to}`);
            setSales(data);

            // Prefetch edit-request statuses for all loaded sales so status chips show on page load
            const statusMap = {};
            await Promise.allSettled(
                data.map(async (sale) => {
                    try {
                        const { data: sr } = await api.get(`/sales/${sale.id}/edit-request/status`);
                        if (sr.status && sr.status !== 'NONE') {
                            statusMap[sale.id] = {
                                status: sr.status,
                                requestId: sr.id,
                                adminName: sr.admin?.name
                            };
                            // Resume polling for any still-pending requests
                            if (sr.status === 'PENDING') startPolling(sale.id);
                        }
                    } catch { /* per-sale errors are silent */ }
                })
            );
            if (Object.keys(statusMap).length > 0) {
                setEditRequestStatuses(prev => ({ ...prev, ...statusMap }));
            }
        } catch (err) {
            toast.error("Failed to fetch sales history");
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const fetchCompanyDetails = async () => {
        try {
            const { data } = await api.get('/company');
            setCompanyProfile(data);
            setInvoiceSettings(data?.invoiceSettings);
        } catch (err) {
            console.error("Failed to load company details");
        }
    };

    const initiatePrint = (sale) => {
        setSelectedSale(sale);
        setShowPrintModal(true);
    };

    const confirmPrint = (type, size = 'A4') => {
        setPrintType(type);
        setPageSize(size);
        setShowPrintModal(false);
        setTimeout(() => {
            handlePrint();
        }, 500); // Wait for render
    };

    const openAuditTrail = async (voucherId) => {
        if (!voucherId) return;
        setAuditLoading(true);
        setShowAuditModal(true);
        try {
            const { data } = await api.get(`/accounting/vouchers/${voucherId}`);
            setSelectedVoucher(data);
            setAuditEntries(data.entries || []);
        } catch (err) {
            toast.error("Failed to load audit trail details");
            setShowAuditModal(false);
        } finally {
            setAuditLoading(false);
        }
    };

    const openSaleDetails = (sale) => {
        setSelectedSale(sale);
        setShowDetailModal(true);
    };

    // ── Edit Workflow Handlers ─────────────────────────────────────────
    const initiateEdit = async (sale) => {
        setEditTargetSale(sale);
        setEditReason('');
        setSelectedAdminId('');
        // Fetch branch admins for selector
        try {
            const { data } = await api.get('/sales/branch-admins');
            setBranchAdmins(data || []);
            if (data?.length === 1) setSelectedAdminId(String(data[0].id)); // auto-select if only one
        } catch {
            setBranchAdmins([]);
        }
        setShowEditRequestModal(true);
    };

    const submitEditRequest = async () => {
        if (!editTargetSale) return;
        if (branchAdmins.length > 1 && !selectedAdminId) {
            toast.warning('Please select an admin to send the request to.');
            return;
        }
        setEditRequestLoading(true);
        try {
            const { data } = await api.post(`/sales/${editTargetSale.id}/edit-request`, {
                reason: editReason,
                adminId: selectedAdminId || undefined
            });
            toast.info(`Edit request sent to ${data.adminName || 'admin'}. Waiting for approval...`);
            setShowEditRequestModal(false);
            setEditRequestStatuses(prev => ({ ...prev, [editTargetSale.id]: { status: 'PENDING', requestId: data.requestId } }));
            startPolling(editTargetSale.id);
        } catch (err) {
            if (err.response?.status === 409) {
                const reqId = err.response.data?.requestId;
                toast.warning('An edit request is already pending for this invoice.');
                setShowEditRequestModal(false);
                setEditRequestStatuses(prev => ({ ...prev, [editTargetSale.id]: { status: 'PENDING', requestId: reqId } }));
                if (reqId) startPolling(editTargetSale.id);
            } else {
                toast.error(err.response?.data?.error || 'Failed to send edit request');
            }
        } finally {
            setEditRequestLoading(false);
        }
    };

    const startPolling = useCallback((saleId) => {
        if (pollingRef.current[saleId]) return;
        pollingRef.current[saleId] = setInterval(async () => {
            try {
                const { data } = await api.get(`/sales/${saleId}/edit-request/status`);
                if (data.status && data.status !== 'PENDING') {
                    clearInterval(pollingRef.current[saleId]);
                    delete pollingRef.current[saleId];
                    setEditRequestStatuses(prev => ({ ...prev, [saleId]: { status: data.status, requestId: data.id } }));
                    if (data.status === 'APPROVED') {
                        openEditForm(saleId, data.id);
                    } else if (data.status === 'REJECTED') {
                        toast.error(`Edit request rejected${data.adminNote ? `: ${data.adminNote}` : ''}`);
                    } else if (data.status === 'EXPIRED') {
                        toast.warning('Your edit approval expired (day was closed). Please request again.');
                    }
                }
            } catch { /* silent */ }
        }, 5000);
    }, []);

    const handleRepostToFinance = async (sale) => {
        const result = await api.post(`/accounting/repost/SALE/${sale.id}`);
        if (result.status === 200) {
            toast.success("Transaction successfully posted to finance.");
            fetchSales();
        }
    };

    const openEditForm = (saleId, requestId) => {
        router.push(`/pos?edit=${saleId}&requestId=${requestId}`);
    };

    const filteredSales = sales.filter(s =>
        s.invoiceNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
        s.customerName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (s.customer?.name?.toLowerCase() || '').includes(searchTerm.toLowerCase())
    );

    const totals = useMemo(() => {
        return filteredSales.reduce((acc, sale) => ({
            items: acc.items + (sale.totalItems || sale.items?.length || 0),
            grossWeight: acc.grossWeight + (parseFloat(sale.grossWeight) || 0),
            taxable: acc.taxable + (parseFloat(sale.totalAmount - (sale.taxAmount || 0)) || 0),
            gst: acc.gst + (parseFloat(sale.taxAmount) || 0),
            net: acc.net + (parseFloat(sale.totalAmount) || 0)
        }), { items: 0, grossWeight: 0, taxable: 0, gst: 0, net: 0 });
    }, [filteredSales]);

    return (
        <div className="flex h-screen flex-col bg-slate-50">
            {/* Header */}
            <header 
                className="px-8 py-4 flex items-center justify-between shrink-0 shadow-lg relative overflow-hidden"
                style={{ background: `linear-gradient(135deg, ${theme.primaryColor}, ${theme.secondaryColor})` }}
            >
                <div className="relative z-10">
                    <h1 className="text-xl font-black tracking-tight text-white flex items-center gap-3">
                        <Link href="/dashboard" className="p-1.5 bg-white/10 rounded-lg hover:bg-white/20 transition-all backdrop-blur-sm"><FiArrowLeft /></Link>
                        Sales History
                    </h1>
                    <p className="text-white/70 text-[10px] mt-0.5 font-bold uppercase tracking-widest ml-12">View and manage past sales invoices</p>
                </div>
                
                {/* Decorative */}
                <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -mr-20 -mt-20 blur-3xl pointer-events-none"></div>
                <div className="absolute bottom-0 left-0 w-32 h-32 bg-black/10 rounded-full -ml-10 -mb-10 blur-2xl pointer-events-none"></div>
            </header>

            {/* Content */}
            <div className="flex-1 p-8 overflow-hidden flex flex-col min-h-0">

                {/* Filters */}
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-end gap-4 mb-6 shrink-0">
                    <div className="flex-1">
                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Search Invoices</label>
                        <div className="relative">
                            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                value={searchTerm}
                                onChange={e => setSearchTerm(e.target.value)}
                                className="w-full h-10 pl-9 pr-4 bg-slate-50 border border-slate-200 rounded-lg text-sm font-semibold outline-none focus:border-primary transition-all"
                                placeholder="Search by Invoice # or Customer..."
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">From Date</label>
                        <input
                            type="date"
                            value={dateRange.from}
                            onChange={e => setDateRange(prev => ({ ...prev, from: e.target.value }))}
                            className="h-10 px-3 bg-slate-50 border border-slate-200 rounded-lg text-sm font-bold text-slate-700 outline-none focus:border-primary"
                        />
                    </div>

                    <div>
                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">To Date</label>
                        <input
                            type="date"
                            value={dateRange.to}
                            onChange={e => setDateRange(prev => ({ ...prev, to: e.target.value }))}
                            className="h-10 px-3 bg-slate-50 border border-slate-200 rounded-lg text-sm font-bold text-slate-700 outline-none focus:border-primary"
                        />
                    </div>

                    <button onClick={fetchSales} className="h-10 px-4 bg-slate-100 text-slate-600 rounded-lg font-bold border border-slate-200 hover:bg-slate-200 transition-colors flex items-center gap-2">
                        <FiRefreshCw />
                    </button>
                </div>

                {/* Table */}
                <div className="bg-white border border-slate-200 rounded-xl flex-1 overflow-hidden flex flex-col shadow-sm">
                    <div className="overflow-auto flex-1">
                        <table className="w-full text-left border-collapse">
                            <thead className="bg-slate-50 sticky top-0 z-10 border-b border-slate-200 shadow-sm">
                                <tr>
                                    <th className="p-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest w-16 text-center">#</th>
                                    <th className="p-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest">Date</th>
                                    <th className="p-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest">Invoice No</th>
                                    <th className="p-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest">Customer</th>
                                    <th className="p-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest text-center">Items</th>
                                    <th className="p-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest text-center">Gross Wt</th>
                                    <th className="p-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest text-right">Taxable</th>
                                    <th className="p-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest text-right">GST</th>
                                    <th className="p-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest text-right">Net Total</th>
                                    <th className="p-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest text-center">Status</th>
                                    <th className="p-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {loading ? (
                                    <tr>
                                        <td colSpan="8" className="p-8 text-center text-slate-400 text-sm font-medium">Loading sales data...</td>
                                    </tr>
                                ) : filteredSales.length === 0 ? (
                                    <tr>
                                        <td colSpan="8" className="p-8 text-center text-slate-400 text-sm font-medium">No sales found for this period.</td>
                                    </tr>
                                ) : (
                                    filteredSales.map((sale, idx) => (
                                        <tr key={sale.id} className="hover:bg-slate-50 transition-colors group">
                                            <td className="p-3 text-center text-xs font-bold text-slate-400">{idx + 1}</td>
                                            <td className="p-3 text-sm font-bold text-slate-600">{formatDate(sale.saleDate)}</td>
                                            <td className="p-3 text-sm font-mono font-bold text-slate-800">{sale.invoiceNumber}</td>
                                            <td className="p-3">
                                                <div className="text-sm font-bold text-slate-900">{sale.customerName || sale.customer?.name || 'Walk-in'}</div>
                                                <div className="text-[10px] font-bold text-slate-400">{sale.customer?.phone || '-'}</div>
                                            </td>
                                            <td className="p-3 text-center text-sm font-bold text-slate-600 bg-slate-50/50">{sale.totalItems || sale.items?.length}</td>
                                            <td className="p-3 text-center text-sm font-bold text-slate-600">{parseFloat(sale.grossWeight || 0).toFixed(3)}g</td>
                                            <td className="p-3 text-right text-sm font-bold text-slate-600">{theme.companyProfile?.currencySymbol || '₹'}{parseFloat(sale.totalAmount - (sale.taxAmount || 0)).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                            <td className="p-3 text-right text-sm font-bold text-orange-600">{theme.companyProfile?.currencySymbol || '₹'}{parseFloat(sale.taxAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                            <td className="p-3 text-right text-sm font-black text-primary">{theme.companyProfile?.currencySymbol || '₹'}{parseFloat(sale.totalAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                            <td className="p-3 text-center">
                                                <div className="flex flex-col items-center gap-1">
                                                    {(() => {
                                                        const status = sale.status || 'Paid';
                                                        const isEstimate = sale.transactionType?.name === 'Estimate' || sale.isEstimate;
                                                        const config = {
                                                            Paid: { bg: 'bg-emerald-100 text-emerald-700', icon: <FiCheckCircle size={10} /> },
                                                            COMPLETED: { bg: 'bg-emerald-100 text-emerald-700', icon: <FiCheckCircle size={10} /> },
                                                            DRAFT: { bg: 'bg-slate-100 text-slate-700', icon: <FiClock size={10} /> },
                                                            ESTIMATE: { bg: 'bg-amber-100 text-amber-700', icon: <FiClock size={10} /> },
                                                            CANCELLED: { bg: 'bg-red-100 text-red-700', icon: <FiXCircle size={10} /> }
                                                        }[status] || { bg: 'bg-slate-100 text-slate-700', icon: <FiClock size={10} /> };

                                                        return (
                                                            <span className={`px-2 py-1 rounded text-[10px] font-black uppercase tracking-wide flex items-center gap-1.5 ${config.bg}`}>
                                                                {config.icon} {status}
                                                            </span>
                                                        );
                                                    })()}
                                                    {/* Edit request status chip */}
                                                    {editRequestStatuses[sale.id] && (() => {
                                                        const es = editRequestStatuses[sale.id].status;
                                                        const chip = {
                                                            PENDING: 'bg-yellow-100 text-yellow-700',
                                                            APPROVED: 'bg-emerald-100 text-emerald-700',
                                                            REJECTED: 'bg-red-100 text-red-600',
                                                            CONSUMED: 'bg-slate-100 text-slate-500',
                                                            EXPIRED: 'bg-orange-100 text-orange-600'
                                                        }[es] || 'bg-slate-100 text-slate-500';
                                                        const icon = {
                                                            PENDING: <FiClock size={9} />,
                                                            APPROVED: <FiCheckCircle size={9} />,
                                                            REJECTED: <FiXCircle size={9} />,
                                                            CONSUMED: <FiCheck size={9} />,
                                                            EXPIRED: <FiLock size={9} />
                                                        }[es] || null;
                                                        return (
                                                            <div className="flex flex-col items-center gap-0.5">
                                                                <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wide flex items-center gap-1 ${chip}`}>
                                                                    {icon} {es}
                                                                </span>
                                                                {editRequestStatuses[sale.id].adminName && (
                                                                    <span className="text-[8px] font-bold text-slate-400">By {editRequestStatuses[sale.id].adminName}</span>
                                                                )}
                                                            </div>
                                                        );
                                                    })()}
                                                </div>
                                            </td>
                                            <td className="p-3 text-right">
                                                <div className="flex justify-end gap-1">
                                                    <button
                                                        onClick={() => openSaleDetails(sale)}
                                                        className="p-1.5 text-slate-400 hover:text-primary hover:bg-primary-light rounded-lg transition-all"
                                                        title="View Sale Details"
                                                    >
                                                        <FiEye size={16} />
                                                    </button>
                                                    <button
                                                        onClick={() => {
                                                            if (sale.voucherId) {
                                                                openAuditTrail(sale.voucherId);
                                                            } else {
                                                                toast.info("No accounting voucher linked to this sale yet.");
                                                            }
                                                        }}
                                                        className="p-1.5 text-slate-400 hover:text-primary hover:bg-primary-light rounded-lg transition-all"
                                                        title="Finance View (Audit Trail)"
                                                    >
                                                        <FiActivity size={16} />
                                                    </button>
                                                    {/* Edit button — disabled if rejected or already consumed */}
                                                    {sale.status !== 'cancelled' && editRequestStatuses[sale.id]?.status !== 'REJECTED' && editRequestStatuses[sale.id]?.status !== 'CONSUMED' && (
                                                        editRequestStatuses[sale.id]?.status === 'APPROVED' ? (
                                                            <button
                                                                onClick={() => openEditForm(sale.id, editRequestStatuses[sale.id]?.requestId)}
                                                                className="p-1.5 text-amber-500 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-all"
                                                                title="Edit Invoice (Approved — click to open editor)"
                                                            >
                                                                <FiEdit2 size={16} />
                                                            </button>
                                                        ) : editRequestStatuses[sale.id]?.status === 'PENDING' ? (
                                                            <button
                                                                disabled
                                                                className="p-1.5 text-yellow-400 rounded-lg cursor-not-allowed"
                                                                title="Edit request pending admin approval"
                                                            >
                                                                <FiClock size={16} />
                                                            </button>
                                                        ) : editRequestStatuses[sale.id]?.status === 'EXPIRED' ? (
                                                            // Expired: approval was wiped by day-closing — allow re-request
                                                            <button
                                                                onClick={() => {
                                                                    // Clear expired state so user can fresh-request
                                                                    setEditRequestStatuses(prev => {
                                                                        const next = { ...prev };
                                                                        delete next[sale.id];
                                                                        return next;
                                                                    });
                                                                    initiateEdit(sale);
                                                                }}
                                                                className="p-1.5 text-orange-400 hover:text-orange-600 hover:bg-orange-50 rounded-lg transition-all"
                                                                title="Approval expired (day closed). Click to re-request."
                                                            >
                                                                <FiEdit2 size={16} />
                                                            </button>
                                                        ) : (
                                                            <button
                                                                onClick={() => initiateEdit(sale)}
                                                                className="p-1.5 text-slate-400 hover:text-amber-500 hover:bg-amber-50 rounded-lg transition-all"
                                                                title="Request Edit"
                                                            >
                                                                <FiEdit2 size={16} />
                                                            </button>
                                                        )
                                                    )}
                                                    <button
                                                        onClick={() => initiatePrint(sale)}
                                                        className="px-3 py-1.5 bg-white border border-slate-200 text-slate-600 text-xs font-bold rounded-lg shadow-sm hover:bg-slate-50 hover:text-primary transition-all flex items-center gap-2"
                                                    >
                                                        <FiPrinter /> Print
                                                    </button>
                                                    {user?.role === 'admin' && (
                                                        <button
                                                            onClick={async () => {
                                                                setProcessing(true);
                                                                try {
                                                                    await handleRepostToFinance(sale);
                                                                } catch (err) {
                                                                    toast.error(err.response?.data?.error || "Finance posting failed");
                                                                } finally {
                                                                    setProcessing(false);
                                                                }
                                                            }}
                                                            disabled={processing}
                                                            className="px-3 py-1.5 text-white text-xs font-bold rounded-lg shadow-md transition-all flex items-center gap-2 disabled:opacity-50"
                                                            style={{ backgroundColor: theme.primaryColor }}
                                                            title="Post to Finance"
                                                        >
                                                            <FiActivity /> Post
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                            <tfoot 
                                className="sticky bottom-0 z-10 text-white font-black shadow-[0_-4px_15px_rgba(0,0,0,0.1)]"
                                style={{ background: `linear-gradient(to right, ${theme.primaryColor}, ${theme.secondaryColor})` }}
                            >
                                <tr>
                                    <td colSpan="4" className="p-4 text-[10px] uppercase tracking-[0.2em] text-slate-400">Total Summary</td>
                                    <td className="p-3 text-center text-sm">{totals.items}</td>
                                    <td className="p-3 text-center text-sm font-mono">{totals.grossWeight.toFixed(3)}g</td>
                                    <td className="p-3 text-right text-sm font-mono">{theme.companyProfile?.currencySymbol || '₹'}{totals.taxable.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                    <td className="p-3 text-right text-sm font-mono text-orange-400">{theme.companyProfile?.currencySymbol || '₹'}{totals.gst.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                    <td className="p-3 text-right text-base font-mono text-white">{theme.companyProfile?.currencySymbol || '₹'}{totals.net.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                    <td colSpan="2"></td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                </div>
            </div>

            {/* Print Selection Modal */}
            {showPrintModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm px-4">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden animate-in fade-in zoom-in duration-200 p-6">
                        <div className="flex justify-between items-center mb-6">
                            <h3 className="text-lg font-bold text-slate-900">Select Print Format</h3>
                            <button onClick={() => setShowPrintModal(false)} className="text-slate-400 hover:text-slate-600">
                                <FiX size={20} />
                            </button>
                        </div>

                        <div className="space-y-3">
                            <div className="p-4 border border-slate-200 rounded-xl bg-slate-50">
                                <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3">Professional Tax Invoice</p>
                                <div className="grid grid-cols-2 gap-3">
                                    <button
                                        onClick={() => confirmPrint('tax', 'A4')}
                                        className="p-3 bg-white border border-slate-200 rounded-lg hover:border-primary hover:text-primary transition-all text-center group"
                                    >
                                        <p className="font-bold text-sm">A4 Size</p>
                                        <p className="text-[10px] text-slate-400">Full Sheet</p>
                                    </button>
                                    <button
                                        onClick={() => confirmPrint('tax', 'A5')}
                                        className="p-3 bg-white border border-slate-200 rounded-lg hover:border-primary hover:text-primary transition-all text-center group"
                                    >
                                        <p className="font-bold text-sm">A5 Size</p>
                                        <p className="text-[10px] text-slate-400">Half Sheet</p>
                                    </button>
                                </div>
                            </div>

                            <button
                                onClick={() => confirmPrint('estimate')}
                                className="w-full p-4 border border-slate-200 rounded-xl hover:bg-slate-50 hover:border-slate-300 transition-all text-left flex items-center gap-4 group"
                            >
                                <div className="w-10 h-10 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center font-bold text-lg group-hover:scale-110 transition-transform">
                                    E
                                </div>
                                <div>
                                    <p className="font-bold text-slate-800">Estimate Print</p>
                                    <p className="text-xs text-slate-500">Simplified format (Sale vs Other)</p>
                                </div>
                            </button>

                            <button
                                onClick={() => confirmPrint('dynamic')}
                                className="w-full p-4 border border-slate-200 rounded-xl hover:bg-slate-50 hover:border-slate-300 transition-all text-left flex items-center gap-4 group"
                            >
                                <div className="w-10 h-10 rounded-full bg-purple-50 text-purple-600 flex items-center justify-center font-bold text-lg group-hover:scale-110 transition-transform">
                                    D
                                </div>
                                <div>
                                    <p className="font-bold text-slate-800">Default Layout</p>
                                    <p className="text-xs text-slate-500">Uses system configured print layout</p>
                                </div>
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Audit Trail Modal */}
            {showAuditModal && (
                <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => setShowAuditModal(false)}>
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
                        <div className="p-5 border-b flex justify-between items-center bg-slate-50">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-primary rounded-lg text-white">
                                    <FiActivity size={18} />
                                </div>
                                <div>
                                    <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight">Finance Audit Trail</h3>
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">Voucher: {selectedVoucher?.voucherNumber || 'Loading...'}</p>
                                </div>
                            </div>
                            <button onClick={() => setShowAuditModal(false)} className="text-slate-400 hover:text-slate-600 text-xl font-bold">✕</button>
                        </div>

                        <div className="flex-1 overflow-auto p-6">
                            {auditLoading ? (
                                <div className="flex flex-col items-center justify-center py-20 gap-4">
                                    <div className="w-12 h-12 border-4 border-primary-light border-t-primary rounded-full animate-spin"></div>
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-[3px]">Retrieving Accounting Entries...</p>
                                </div>
                            ) : (
                                <div className="space-y-6">
                                    {/* Voucher Info Cards */}
                                    <div className="grid grid-cols-3 gap-4">
                                        <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                                            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Transaction Ref</span>
                                            <span className="text-sm font-black text-slate-800">{selectedVoucher?.reference || '-'}</span>
                                        </div>
                                        <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                                            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Voucher Type</span>
                                            <span className="text-sm font-black text-primary uppercase">{selectedVoucher?.voucherType || '-'}</span>
                                        </div>
                                        <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                                            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Posting Status</span>
                                            <span className={`text-[10px] font-black px-2 py-0.5 rounded-full uppercase ${selectedVoucher?.status === 'CANCELLED' ? 'bg-red-100 text-red-600' : 'bg-green-100 text-green-600'}`}>
                                                {selectedVoucher?.status || 'POSTED'}
                                            </span>
                                        </div>
                                    </div>

                                    {/* Entries Table */}
                                    <div className="border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                                        <table className="w-full text-sm text-left border-collapse">
                                            <thead className="bg-primary text-white text-[10px] font-black uppercase tracking-widest">
                                                <tr>
                                                    <th className="p-4">Ledger Account</th>
                                                    <th className="p-4 text-right">Debit (DR)</th>
                                                    <th className="p-4 text-right">Credit (CR)</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100 bg-white">
                                                {auditEntries.map((entry, idx) => {
                                                    const ledgerName = entry.debitLedger?.name || entry.creditLedger?.name || 'Unknown Ledger';
                                                    const side = entry.debitLedgerId ? 'DEBIT' : 'CREDIT';
                                                    return (
                                                        <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                                                            <td className="p-4">
                                                                <div className="flex flex-col">
                                                                    <span className="font-bold text-slate-800">{ledgerName}</span>
                                                                    <span className="text-[9px] text-slate-400 uppercase tracking-tighter">{entry.description}</span>
                                                                </div>
                                                            </td>
                                                            <td className="p-4 text-right font-black text-red-600">
                                                                {side === 'DEBIT' ? `${theme.companyProfile?.currencySymbol || '₹'} ${parseFloat(entry.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '-'}
                                                            </td>
                                                            <td className="p-4 text-right font-black text-green-600">
                                                                {side === 'CREDIT' ? `${theme.companyProfile?.currencySymbol || '₹'} ${parseFloat(entry.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '-'}
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                            <tfoot className="bg-slate-50 border-t border-slate-200 font-black">
                                                <tr>
                                                    <td className="p-4 text-[10px] uppercase tracking-widest text-slate-500">Totals</td>
                                                    <td className="p-4 text-right text-slate-900 border-none">
                                                        {theme.companyProfile?.currencySymbol || '₹'} {auditEntries.filter(e => e.debitLedgerId).reduce((s, e) => s + parseFloat(e.amount), 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                    </td>
                                                    <td className="p-4 text-right text-slate-900 border-none">
                                                        {theme.companyProfile?.currencySymbol || '₹'} {auditEntries.filter(e => e.creditLedgerId).reduce((s, e) => s + parseFloat(e.amount), 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                    </td>
                                                </tr>
                                            </tfoot>
                                        </table>
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="p-4 bg-slate-50 border-t flex justify-end">
                            <button
                                onClick={() => setShowAuditModal(false)}
                                className="px-6 py-2 bg-primary text-white rounded-xl font-bold text-[11px] uppercase tracking-widest hover:opacity-90 transition-all shadow-md active:scale-95"
                            >
                                Close Audit Trail
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Edit Request Modal ── */}
            {showEditRequestModal && editTargetSale && (
                <div className="fixed inset-0 z-[1100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => setShowEditRequestModal(false)}>
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden" onClick={e => e.stopPropagation()}>
                        <div className="px-6 py-4 border-b bg-amber-50 flex items-center justify-between">
                            <div>
                                <p className="text-[10px] font-black text-amber-600 uppercase tracking-widest mb-0.5">Request Permission to Edit</p>
                                <h3 className="text-lg font-black text-slate-900">Invoice #{editTargetSale.invoiceNumber}</h3>
                            </div>
                            <button onClick={() => setShowEditRequestModal(false)} className="p-2 text-slate-400 hover:text-rose-500 rounded-lg transition-all">
                                <FiX size={20} />
                            </button>
                        </div>
                        <div className="p-6 space-y-4">
                            <p className="text-sm text-slate-600">
                                An edit request will be sent to your <span className="font-bold">branch admin</span> for approval via internal chat.
                                You will be notified once approved or rejected.
                            </p>
                            {/* Admin selector — shown only when multiple admins */}
                            {branchAdmins.length > 1 && (
                                <div>
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">
                                        Select Admin to Notify <span className="text-rose-500">*</span>
                                    </label>
                                    <div className="grid grid-cols-1 gap-2">
                                        {branchAdmins.map(admin => (
                                            <button
                                                key={admin.id}
                                                type="button"
                                                onClick={() => setSelectedAdminId(String(admin.id))}
                                                className={`flex items-center gap-3 px-4 py-3 rounded-xl border-2 text-left transition-all ${selectedAdminId === String(admin.id)
                                                    ? 'border-amber-400 bg-amber-50 text-amber-800'
                                                    : 'border-slate-200 bg-white text-slate-700 hover:border-amber-200 hover:bg-amber-50/30'
                                                    }`}
                                            >
                                                <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center text-[10px] font-black text-slate-500 shrink-0">
                                                    {(admin.name || admin.username || '?')[0].toUpperCase()}
                                                </div>
                                                <div>
                                                    <p className="text-sm font-bold">{admin.name || admin.username}</p>
                                                    <p className="text-[10px] text-slate-400 uppercase tracking-wide">Admin</p>
                                                </div>
                                                {selectedAdminId === String(admin.id) && (
                                                    <span className="ml-auto text-amber-500 font-black">✓</span>
                                                )}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                            <div>
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Reason for Edit</label>
                                <textarea
                                    rows={3}
                                    value={editReason}
                                    onChange={e => setEditReason(e.target.value)}
                                    placeholder="Describe why you need to edit this invoice..."
                                    className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm font-semibold outline-none focus:border-amber-400 resize-none transition-all"
                                />
                            </div>
                        </div>
                        <div className="px-6 py-4 border-t bg-slate-50 flex justify-end gap-3">
                            <button
                                onClick={() => setShowEditRequestModal(false)}
                                className="px-5 py-2.5 border border-slate-200 text-slate-600 text-sm font-bold rounded-xl hover:bg-slate-100 transition-all"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={submitEditRequest}
                                disabled={editRequestLoading}
                                className="px-6 py-2.5 bg-amber-500 hover:bg-amber-600 text-white text-sm font-black rounded-xl transition-all flex items-center gap-2 shadow-md shadow-amber-200 disabled:opacity-60"
                            >
                                {editRequestLoading ? (
                                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                ) : <FiSend size={14} />}
                                Send Request
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Edit Invoice Modal (unlocked after approval) ── */}
            {showEditModal && editSaleFull && (
                <SaleEditModal
                    sale={editSaleFull}
                    requestId={activeRequestId}
                    onClose={() => setShowEditModal(false)}
                    onSaved={() => {
                        fetchSales();
                        setEditRequestStatuses(prev => ({
                            ...prev,
                            [editSaleFull.id]: { status: 'CONSUMED', requestId: activeRequestId }
                        }));
                    }}
                />
            )}


            {/* Sale Detail Modal */}
            {showDetailModal && selectedSale && (
                <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-md" onClick={() => setShowDetailModal(false)}>
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-7xl max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200" onClick={e => e.stopPropagation()}>
                        {/* Header */}
                        <div className="px-8 py-5 border-b flex justify-between items-center bg-slate-50/80 sticky top-0 z-10">
                            <div className="flex items-center gap-4">
                                <div className="p-3 rounded-xl text-white shadow-lg" style={{ backgroundColor: theme.primaryColor }}>
                                    <FiList size={22} />
                                </div>
                                <div>
                                    <p className="text-[10px] font-black uppercase tracking-[2px] mb-0.5" style={{ color: theme.primaryColor }}>Commercial Invoice Details</p>
                                    <h3 className="text-xl font-black text-slate-900 flex items-center gap-2">
                                        #{selectedSale.invoiceNumber}
                                        <span className={`text-[10px] px-2 py-0.5 rounded-full ${selectedSale.status === 'Paid' ? 'bg-emerald-100 text-emerald-600' : 'bg-amber-100 text-amber-600'}`}>
                                            {selectedSale.status || 'POSTED'}
                                        </span>
                                    </h3>
                                </div>
                            </div>
                            <div className="flex items-center gap-3">
                                <button
                                    onClick={() => initiatePrint(selectedSale)}
                                    className="px-5 py-2.5 bg-slate-900 text-white rounded-xl font-black text-xs hover:bg-slate-800 transition-all flex items-center gap-2 shadow-md active:scale-95"
                                >
                                    <FiPrinter size={16} /> Print Document
                                </button>
                                <button onClick={() => setShowDetailModal(false)} className="p-2.5 rounded-xl bg-white border border-slate-200 text-slate-400 hover:text-rose-500 hover:border-rose-100 transition-all shadow-sm">
                                    <FiX size={20} />
                                </button>
                            </div>
                        </div>

                        {/* Top Metadata */}
                        <div className="px-8 py-6 bg-white grid grid-cols-4 gap-8 border-b border-slate-100">
                            <div>
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Customer Profile</p>
                                <p className="text-sm font-black text-slate-800">{selectedSale.customerName || selectedSale.customer?.name || 'Walk-in'}</p>
                                <p className="text-[10px] font-bold text-slate-400 mt-0.5">{selectedSale.customer?.phone || 'No Phone Registered'}</p>
                                {selectedSale.customer && (selectedSale.customer.address || selectedSale.customer.city) && (
                                    <p className="text-[9px] font-medium text-slate-400 mt-1 max-w-[200px] leading-tight capitalize">
                                        {[
                                            selectedSale.customer.address,
                                            selectedSale.customer.city,
                                            selectedSale.customer.state,
                                            selectedSale.customer.pincode
                                        ].filter(Boolean).join(', ')}
                                    </p>
                                )}
                            </div>
                            <div>
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Billing Date</p>
                                <p className="text-sm font-black text-slate-800">{formatDate(selectedSale.saleDate)}</p>
                                <p className="text-[10px] font-bold text-slate-400 mt-0.5">{formatTime(selectedSale.saleDate)}</p>
                            </div>
                            <div>
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Payment via</p>
                                <span className="inline-flex px-2 py-0.5 bg-slate-100 text-slate-600 rounded text-[10px] font-black uppercase tracking-tighter">
                                    {selectedSale.paymentMethod || 'Multi-Mode'}
                                </span>
                            </div>
                            <div>
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Managed By</p>
                                <p className="text-sm font-black text-slate-800">{selectedSale.salesman?.name || 'Admin User'}</p>
                            </div>
                        </div>

                        {/* Detailed Line Items Table */}
                        <div className="flex-1 overflow-auto bg-slate-50/30">
                            <table className="w-full text-left border-collapse min-w-[1200px]">
                                <thead className="bg-slate-900 text-white sticky top-0 z-10">
                                    <tr>
                                        <th className="p-4 text-[9px] font-black uppercase tracking-widest">Product Details</th>
                                        <th className="p-4 text-center text-[9px] font-black uppercase tracking-widest">Gross Wt</th>
                                        <th className="p-4 text-center text-[9px] font-black uppercase tracking-widest">Stone Wt</th>
                                        <th className="p-4 text-center text-[9px] font-black uppercase tracking-widest">Net Wt</th>
                                        <th className="p-4 text-center text-[9px] font-black uppercase tracking-widest">Pure Wt</th>
                                        <th className="p-4 text-center text-[9px] font-black uppercase tracking-widest">Metal Rate</th>
                                        <th className="p-4 text-center text-[9px] font-black uppercase tracking-widest">MC Type</th>
                                        <th className="p-4 text-center text-[9px] font-black uppercase tracking-widest">MC Value</th>
                                        <th className="p-4 text-right text-[9px] font-black uppercase tracking-widest">Stone Chrg</th>
                                        <th className="p-4 text-right text-[9px] font-black uppercase tracking-widest">Taxable</th>
                                        <th className="p-4 text-center text-[9px] font-black uppercase tracking-widest">GST%</th>
                                        <th className="p-4 text-right text-[9px] font-black uppercase tracking-widest">Line Total</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 bg-white">
                                    {(selectedSale.items || []).map((item, idx) => (
                                        <tr key={item.id} className="hover:bg-blue-50/30 transition-colors">
                                            <td className="p-4">
                                                <div className="flex flex-col">
                                                    <span className="font-bold text-slate-800">{item.product?.name || "Inventory Item"}</span>
                                                    <div className="flex items-center gap-2 mt-1">
                                                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-tight">
                                                            {item.purity || item.product?.purity || '-'} | {item.product?.hsnCode || 'No HSN'}
                                                        </span>
                                                        {item.product?.barcode && (
                                                            <div className="flex items-center gap-1.5 px-1.5 py-0.5 rounded-md border border-slate-200/50 whitespace-nowrap flex-shrink-0" style={{ backgroundColor: `${theme.primaryColor}10`, color: theme.primaryColor }}>
                                                                <span className="text-[7px] font-black uppercase opacity-70">SKU / Barcode</span>
                                                                <span className="text-[8px] font-black tracking-tighter">{item.product.barcode}</span>
                                                            </div>
                                                        )}
                                                    </div>

                                                    {/* Stone Splitup Section */}
                                                    {item.stones && item.stones.length > 0 && (
                                                        <div className="mt-3">
                                                            <button
                                                                onClick={() => toggleStones(item.id)}
                                                                className="flex items-center gap-2 group transition-all duration-200"
                                                            >
                                                                <div className="p-1 rounded group-hover:opacity-80 transition-opacity" style={{ backgroundColor: `${theme.primaryColor}15`, color: theme.primaryColor }}>
                                                                    {expandedItems.has(item.id) ? <FiChevronUp size={10} /> : <FiChevronDown size={10} />}
                                                                </div>
                                                                <span className="text-[8px] font-black uppercase tracking-widest transition-colors" style={{ color: expandedItems.has(item.id) ? theme.primaryColor : '#94a3b8' }}>
                                                                    {expandedItems.has(item.id) ? 'Hide Stone Splitup' : `Stone Splitup (${item.stones.length})`}
                                                                </span>
                                                            </button>

                                                            {expandedItems.has(item.id) && (
                                                                <div className="mt-2 bg-slate-50/50 rounded-lg border border-slate-100 p-2 max-w-sm animate-in fade-in duration-200">
                                                                    <table className="w-full text-[9px]">
                                                                        <thead>
                                                                            <tr className="text-slate-400 font-bold">
                                                                                <th className="text-left pb-1">Name</th>
                                                                                <th className="text-center pb-1">Pcs/Wt</th>
                                                                                <th className="text-right pb-1">Rate</th>
                                                                                <th className="text-right pb-1">Total</th>
                                                                            </tr>
                                                                        </thead>
                                                                        <tbody className="divide-y divide-slate-100/50">
                                                                            {item.stones.map(s => (
                                                                                <tr key={s.id}>
                                                                                    <td className="py-1 font-bold text-slate-600">{s.stone?.name || s.description || 'Stone'}</td>
                                                                                    <td className="py-1 text-center text-slate-500">{s.pieces} pcs / {parseFloat(s.weight || 0).toFixed(3)}g</td>
                                                                                    <td className="py-1 text-right text-slate-500">{theme.companyProfile?.currencySymbol || '₹'}{parseFloat(s.rate || 0).toLocaleString()}</td>
                                                                                    <td className="py-1 text-right font-black text-slate-700">{theme.companyProfile?.currencySymbol || '₹'}{parseFloat(s.amount || 0).toLocaleString()}</td>
                                                                                </tr>
                                                                            ))}
                                                                        </tbody>
                                                                    </table>
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="p-4 text-center font-bold text-slate-600">{parseFloat(item.grossWeight || 0).toFixed(3)}g</td>
                                            <td className="p-4 text-center font-bold text-slate-400">{parseFloat(item.stoneWeight || 0).toFixed(3)}g</td>
                                            <td className="p-4 text-center font-black text-slate-900 border-x border-slate-50">{parseFloat(item.netWeight || 0).toFixed(3)}g</td>
                                            <td className="p-4 text-center font-bold" style={{ color: theme.primaryColor }}>{parseFloat(item.pureWeight || 0).toFixed(3)}g</td>
                                            <td className="p-4 text-center font-bold text-slate-600">{theme.companyProfile?.currencySymbol || '₹'}{parseFloat(item.metalRate || 0).toLocaleString()}</td>
                                            <td className="p-4 text-center">
                                                <span className="text-[8px] font-black px-1.5 py-0.5 bg-slate-100 text-slate-500 rounded uppercase">
                                                    {(item.makingChargeType || 'per_gram').replace('_', ' ')}
                                                </span>
                                            </td>
                                            <td className="p-4 text-center font-bold text-slate-600">
                                                {item.makingChargeType === 'percentage' ? `${item.makingCharge}%` : `${theme.companyProfile?.currencySymbol || '₹'}${item.makingCharge}`}
                                            </td>
                                            <td className="p-4 text-right font-bold text-slate-600">{theme.companyProfile?.currencySymbol || '₹'}{parseFloat(item.stoneCharges || 0).toLocaleString()}</td>
                                            <td className="p-4 text-right font-bold text-slate-600">{theme.companyProfile?.currencySymbol || '₹'}{parseFloat(item.total - item.taxAmount).toLocaleString()}</td>
                                            <td className="p-4 text-center text-[10px] font-black text-slate-400">{parseFloat(item.taxRate || 3)}%</td>
                                            <td className="p-4 text-right font-black" style={{ color: theme.primaryColor, backgroundColor: `${theme.primaryColor}10` }}>
                                                {theme.companyProfile?.currencySymbol || '₹'}{parseFloat(item.total || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {/* Footer Summary Bar */}
                        <div className="bg-slate-900 p-6 grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-6 items-center border-t border-slate-800">
                            <div className="border-r border-slate-800 pr-6">
                                <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">Gross Weight</p>
                                <p className="text-lg font-black text-white">{parseFloat(selectedSale.grossWeight || 0).toFixed(3)}g</p>
                            </div>
                            <div className="border-r border-slate-800 pr-6">
                                <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">Stone Weight</p>
                                <p className="text-lg font-black text-white">{parseFloat(selectedSale.stoneWeight || 0).toFixed(3)}g</p>
                            </div>
                            <div className="border-r border-slate-800 pr-6">
                                <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">Net Weight</p>
                                <p className="text-lg font-black" style={{ color: `${theme.primaryColor}CC` }}>{parseFloat(selectedSale.netWeight || 0).toFixed(3)}g</p>
                            </div>
                            <div className="border-r border-slate-800 pr-6">
                                <p className="text-[8px] font-black text-emerald-400 uppercase tracking-widest mb-1">Pure Weight</p>
                                <p className="text-lg font-black text-white">
                                    {(() => {
                                        const pure = (selectedSale.items || []).reduce((acc, item) => acc + parseFloat(item.pureWeight || 0), 0);
                                        return pure.toFixed(3);
                                    })()}g
                                </p>
                            </div>
                            <div className="border-r border-slate-800 pr-6">
                                <p className="text-[8px] font-black text-indigo-300 uppercase tracking-widest mb-1">Total Items</p>
                                <p className="text-lg font-black text-white">{selectedSale.items?.length || 0}</p>
                            </div>
                            <div className="border-r border-slate-800 pr-6">
                                <p className="text-[8px] font-black text-rose-300 uppercase tracking-widest mb-1">Tax Split (GST)</p>
                                <p className="text-[10px] font-black text-white whitespace-nowrap">
                                    {(() => {
                                        const tax = parseFloat(selectedSale.taxAmount || 0);
                                        const cgst = parseFloat(selectedSale.cgstAmount || 0) || (tax / 2);
                                        const sgst = parseFloat(selectedSale.sgstAmount || 0) || (tax / 2);
                                        return `CGST: ${theme.companyProfile?.currencySymbol || '₹'}${cgst.toFixed(2)} | SGST: ${theme.companyProfile?.currencySymbol || '₹'}${sgst.toFixed(2)}`;
                                    })()}
                                </p>
                            </div>
                            <div className="text-right">
                                <p className="text-[8px] font-black text-emerald-400 uppercase tracking-widest mb-1">Payable Amount</p>
                                <p className="text-2xl font-black text-white tabular-nums">{theme.companyProfile?.currencySymbol || '₹'}{parseFloat(selectedSale.totalAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</p>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Hidden Print Components */}
            <div style={{ display: 'none' }}>
                {printType === 'tax' ? (
                    <SalesInvoicePrint ref={componentRef} pageSize={pageSize} data={{ sale: selectedSale, company: companyProfile, settings: invoiceSettings }} />
                ) : printType === 'estimate' ? (
                    <EstimatePrint ref={componentRef} data={{ sale: selectedSale, company: companyProfile }} />
                ) : (
                    <DynamicInvoice ref={componentRef} printData={selectedSale} companyProfile={companyProfile} invoiceSettings={invoiceSettings} />
                )}
            </div>
        </div>
    );
}
