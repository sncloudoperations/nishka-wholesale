import { useState, useEffect } from 'react';
import Head from 'next/head';
import api, { getServerUrl } from '@/lib/api';
import {
    FiCalendar, FiFilter, FiUser, FiSearch, FiPrinter, FiClock, FiDollarSign,
    FiHash, FiMapPin, FiBriefcase, FiLayers, FiDownload, FiTrash2, FiCheckCircle, FiXCircle, FiAlertCircle
} from 'react-icons/fi';
import { useRouter } from 'next/router';
import { toast } from 'react-hot-toast';
import { motion, AnimatePresence } from 'framer-motion';
import { useTheme } from '@/context/ThemeContext';
import SearchableSelect from '@/components/SearchableSelect';
import SchemeEMIPrint from '@/components/SchemeEMIPrint';

export default function SchemeCollectionHistory() {
    const { theme } = useTheme();
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [history, setHistory] = useState([]);
    const [branches, setBranches] = useState([]);
    const [schemes, setSchemes] = useState([]);
    const [salesmen, setSalesmen] = useState([]);
    const [admins, setAdmins] = useState([]);
    const [user, setUser] = useState(null);
    const [showPrint, setShowPrint] = useState(false);
    const [printData, setPrintData] = useState(null);

    // Cancellation Request State
    const [cancellingEmi, setCancellingEmi] = useState(null);
    const [cancelReason, setCancelReason] = useState('');
    const [selectedAdminId, setSelectedAdminId] = useState('');
    const [submittingCancel, setSubmittingCancel] = useState(false);

    const [filters, setFilters] = useState({
        startDate: new Date(new Date().setDate(new Date().getDate() - 30)).toISOString().split('T')[0],
        endDate: new Date().toISOString().split('T')[0],
        branchId: 'all',
        schemeId: 'all',
        salesmanId: 'all',
        search: ''
    });

    const activeCurrency = theme.companyProfile?.currencySymbol || '₹';

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            const u = JSON.parse(storedUser);
            setUser(u);
            const isHo = u.role === 'admin' || u.branchType === 'HEAD_OFFICE';

            if (isHo) {
                fetchBranches();
            } else {
                setFilters(prev => ({ ...prev, branchId: u.branchId.toString() }));
            }
            fetchAdmins();
        }
        fetchSchemes();
        fetchSalesmen();
    }, []);

    useEffect(() => {
        fetchHistory();
    }, [filters.startDate, filters.endDate, filters.branchId, filters.schemeId, filters.salesmanId, filters.search]);

    const fetchBranches = async () => {
        try {
            const res = await api.get('/branches');
            setBranches(res.data);
        } catch (e) { console.error(e); }
    };

    const fetchAdmins = async () => {
        try {
            const res = await api.get('/users?role=admin');
            setAdmins(res.data);
            if (res.data.length > 0) setSelectedAdminId(res.data[0].id.toString());
        } catch (e) { console.error(e); }
    };

    const fetchSchemes = async () => {
        try {
            const res = await api.get('/schemes/master');
            setSchemes(res.data);
        } catch (e) { console.error(e); }
    };

    const fetchSalesmen = async () => {
        try {
            const res = await api.get('/users?role=salesman');
            setSalesmen(res.data);
        } catch (e) { console.error(e); }
    };

    const fetchHistory = async () => {
        setLoading(true);
        try {
            const params = {
                ...filters,
                branchId: filters.branchId === 'all' ? undefined : filters.branchId,
                schemeId: filters.schemeId === 'all' ? undefined : filters.schemeId,
                salesmanId: filters.salesmanId === 'all' ? undefined : filters.salesmanId,
                search: filters.search || undefined
            };
            const res = await api.get('/schemes/registrations/emi-history', { params });
            setHistory(res.data);
        } catch (error) {
            console.error("Fetch history failed:", error);
            toast.error("Failed to load collection history");
        } finally {
            setLoading(false);
        }
    };

    const handlePrint = (emi) => {
        setPrintData(emi);
        setShowPrint(true);
    };

    const handleRequestCancellation = async () => {
        if (!cancelReason.trim()) return toast.error("Please provide a reason for cancellation");
        if (!selectedAdminId) return toast.error("Please select an admin");

        setSubmittingCancel(true);
        try {
            await api.post(`/schemes/registrations/emi/${cancellingEmi.id}/cancel-request`, {
                reason: cancelReason,
                adminId: selectedAdminId
            });
            toast.success("Cancellation request sent to admin");
            setCancellingEmi(null);
            setCancelReason('');
            fetchHistory();
        } catch (error) {
            toast.error(error.response?.data?.error || "Failed to send request");
        } finally {
            setSubmittingCancel(false);
        }
    };

    const stats = {
        totalAmount: history.reduce((sum, item) => sum + Number(item.amount), 0),
        count: history.length,
        totalWeight: history.reduce((sum, item) => sum + Number(item.goldWeight || 0), 0)
    };

    return (
        <div className="p-4 md:p-8 bg-slate-50 min-h-screen space-y-8">
            <Head>
                <title>Collection History | {theme.companyProfile?.companyName || 'Scheme Management'}</title>
            </Head>

            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div>
                    <h1 className="text-3xl font-black text-slate-800 tracking-tight flex items-center gap-3">
                        <div className="p-2 text-white rounded-xl shadow-lg ring-4 ring-slate-100" style={{ backgroundColor: theme.primaryColor || '#0f172a' }}>
                            <FiClock size={24} />
                        </div>
                        Collection History
                    </h1>
                    <p className="text-slate-500 font-medium text-sm mt-1 uppercase tracking-widest">Audit and track every scheme installment legacy</p>
                </div>

                <div className="grid grid-cols-3 gap-4">
                    <div className="bg-white p-4 rounded-3xl shadow-sm border border-slate-100 text-center min-w-[120px]">
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Receipts</p>
                        <p className="text-xl font-black text-slate-800">{stats.count}</p>
                    </div>
                    <div className="bg-white p-4 rounded-3xl shadow-sm border border-slate-100 text-center min-w-[140px]">
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Volume</p>
                        <p className="text-xl font-black" style={{ color: theme.primaryColor }}>{activeCurrency}{stats.totalAmount.toLocaleString('en-IN')}</p>
                    </div>
                    <div className="bg-white p-4 rounded-3xl shadow-sm border border-slate-100 text-center min-w-[120px]">
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Weight</p>
                        <p className="text-xl font-black text-amber-500">{stats.totalWeight.toFixed(3)}g</p>
                    </div>
                </div>
            </div>

            {/* Filters Bar */}
            <div className="bg-white rounded-[2.5rem] p-6 shadow-xl shadow-slate-200/50 border border-slate-100">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
                    <div className="lg:col-span-2">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block ml-1">Search Payment</label>
                        <div className="relative group">
                            <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 transition-colors" style={{ color: filters.search ? theme.primaryColor : undefined }} />
                            <input
                                type="text"
                                placeholder="Receipt, Customer, Phone, A/c..."
                                className="w-full pl-12 pr-4 py-3.5 bg-slate-50 border-none rounded-2xl text-sm font-bold text-slate-700 transition-all focus:ring-2"
                                style={{ '--tw-ring-color': `${theme.primaryColor}33` }}
                                value={filters.search}
                                onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value }))}
                                onKeyPress={(e) => e.key === 'Enter' && fetchHistory()}
                            />
                        </div>
                    </div>

                    <div>
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block ml-1">From Date</label>
                        <div className="relative">
                            <FiCalendar className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                type="date"
                                className="w-full pl-12 pr-4 py-3.5 bg-slate-50 border-none rounded-2xl focus:ring-2 focus:ring-primary/20 text-sm font-bold text-slate-700"
                                value={filters.startDate}
                                onChange={(e) => setFilters(prev => ({ ...prev, startDate: e.target.value }))}
                            />
                        </div>
                    </div>

                    <div>
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block ml-1">To Date</label>
                        <div className="relative">
                            <FiCalendar className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                type="date"
                                className="w-full pl-12 pr-4 py-3.5 bg-slate-50 border-none rounded-2xl focus:ring-2 focus:ring-primary/20 text-sm font-bold text-slate-700"
                                value={filters.endDate}
                                onChange={(e) => setFilters(prev => ({ ...prev, endDate: e.target.value }))}
                            />
                        </div>
                    </div>

                    {(user?.role === 'admin' || user?.branchType === 'HEAD_OFFICE') ? (
                        <div>
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block ml-1">Branch</label>
                            <SearchableSelect
                                options={[{ value: 'all', label: 'All Branches' }, ...branches.map(b => ({ value: b.id.toString(), label: b.name }))]}
                                value={filters.branchId}
                                onChange={(val) => setFilters(prev => ({ ...prev, branchId: val }))}
                                className="rounded-2xl bg-slate-50 border-none font-bold text-xs h-[46px]"
                            />
                        </div>
                    ) : <div className="hidden lg:block"></div>}

                    <div>
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block ml-1">Scheme</label>
                        <SearchableSelect
                            options={[{ value: 'all', label: 'All Schemes' }, ...schemes.map(s => ({ value: s.id.toString(), label: s.name }))]}
                            value={filters.schemeId}
                            onChange={(val) => setFilters(prev => ({ ...prev, schemeId: val }))}
                            className="rounded-2xl bg-slate-50 border-none font-bold text-xs h-[46px]"
                        />
                    </div>
                </div>
            </div>

            {/* Results Table */}
            <div className="bg-white rounded-[2.5rem] overflow-hidden shadow-xl shadow-slate-200/50 border border-slate-100">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="text-white" style={{ backgroundColor: theme.primaryColor || '#0f172a' }}>
                                <th className="p-5 text-[10px] font-black uppercase tracking-widest">Receipt Info</th>
                                <th className="p-5 text-[10px] font-black uppercase tracking-widest">Customer</th>
                                <th className="p-5 text-[10px] font-black uppercase tracking-widest">Account & Scheme</th>
                                <th className="p-5 text-[10px] font-black uppercase tracking-widest text-right">Payment</th>
                                <th className="p-5 text-[10px] font-black uppercase tracking-widest">Status</th>
                                <th className="p-5 text-[10px] font-black uppercase tracking-widest">Handled By</th>
                                <th className="p-5 text-[10px] font-black uppercase tracking-widest text-center">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                [1, 2, 3, 4, 5].map(i => (
                                    <tr key={i} className="animate-pulse">
                                        <td colSpan="7" className="p-10"><div className="h-4 bg-slate-50 rounded-full w-full"></div></td>
                                    </tr>
                                ))
                            ) : history.length === 0 ? (
                                <tr>
                                    <td colSpan="7" className="p-20 text-center">
                                        <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-200">
                                            <FiSearch size={40} />
                                        </div>
                                        <h3 className="text-xl font-bold text-slate-400">No collection records found</h3>
                                    </td>
                                </tr>
                            ) : history.map((emi, idx) => (
                                <motion.tr
                                    key={emi.id}
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    transition={{ delay: idx * 0.03 }}
                                    className={`hover:bg-slate-50 transition-colors group ${emi.status === 'CANCELLED' ? 'opacity-60 bg-slate-100/50' : ''}`}
                                >
                                    <td className="p-5">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 bg-slate-100 rounded-xl flex items-center justify-center text-slate-400 group-hover:bg-opacity-10 transition-colors" style={{ color: theme.primaryColor, backgroundColor: `${theme.primaryColor}1a` }}>
                                                <TbReceipt size={20} />
                                            </div>
                                            <div>
                                                <p className="text-xs font-black text-slate-800">{emi.receiptNumber || 'N/A'}</p>
                                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter flex items-center gap-1">
                                                    <FiCalendar /> {new Date(emi.paymentDate).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })}
                                                </p>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="p-5">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 bg-slate-100 rounded-full overflow-hidden flex items-center justify-center text-slate-400 group-hover:ring-2 group-hover:ring-indigo-500/20 transition-all shadow-sm">
                                                {emi.registration.customer.customerPhotoUrl ? (
                                                    <img src={getServerUrl(emi.registration.customer.customerPhotoUrl)} alt="" className="w-full h-full object-cover" />
                                                ) : (
                                                    <FiUser size={18} />
                                                )}
                                            </div>
                                            <div>
                                                <p className="text-xs font-black text-slate-800 uppercase tracking-tight">{emi.registration.customer.name}</p>
                                                <p className="text-[10px] font-bold text-slate-400">{emi.registration.customer.phone}</p>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="p-5">
                                        <div className="space-y-1">
                                            <div className="flex items-center gap-2">
                                                <span className="p-1 bg-amber-50 text-amber-600 rounded text-[9px] font-black uppercase"><FiHash size={8} className="inline mr-1" />{emi.registration.accountNumber}</span>
                                                <span className="p-1 bg-slate-100 text-slate-600 rounded text-[9px] font-black uppercase">{emi.registration.scheme.emiType}</span>
                                            </div>
                                            <p className="text-xs font-bold text-slate-700 uppercase tracking-tight">{emi.registration.scheme.name}</p>
                                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1"><FiMapPin />{emi.registration.branch.name}</p>
                                        </div>
                                    </td>
                                    <td className="p-5 text-right">
                                        <p className="text-sm font-black text-slate-900">{activeCurrency}{Number(emi.amount).toLocaleString()}</p>
                                        <div className="flex items-center justify-end gap-1 mt-1">
                                            <span className="text-[9px] font-black text-slate-400 uppercase">{emi.payment?.mode || 'CASH'}</span>
                                            {emi.goldWeight > 0 && (
                                                <span className="px-1.5 py-0.5 bg-amber-500 text-white text-[8px] font-black rounded uppercase">{(Number(emi.goldWeight)).toFixed(3)}g</span>
                                            )}
                                        </div>
                                    </td>
                                    <td className="p-5">
                                        {emi.status === 'CANCELLED' ? (
                                            <span className="px-3 py-1 bg-rose-50 text-rose-500 text-[9px] font-black rounded-full uppercase flex items-center gap-1 w-fit">
                                                <FiXCircle size={10} /> Cancelled
                                            </span>
                                        ) : (
                                            <span className="px-3 py-1 bg-emerald-50 text-emerald-600 text-[9px] font-black rounded-full uppercase flex items-center gap-1 w-fit">
                                                <FiCheckCircle size={10} /> Paid
                                            </span>
                                        )}
                                    </td>
                                    <td className="p-5">
                                        <div className="flex items-center gap-2">
                                            <div className="w-8 h-8 bg-slate-200 rounded-full overflow-hidden flex items-center justify-center text-[10px] text-slate-500 font-black shadow-inner">
                                                {emi.registration.salesman?.profileImage ? (
                                                    <img src={getServerUrl(emi.registration.salesman.profileImage)} alt="" className="w-full h-full object-cover" />
                                                ) : (
                                                    emi.registration.salesman?.name?.charAt(0) || 'S'
                                                )}
                                            </div>
                                            <p className="text-[11px] font-black text-slate-600 uppercase tracking-tight">{emi.registration.salesman?.name || 'Standard User'}</p>
                                        </div>
                                    </td>
                                    <td className="p-5">
                                        <div className="flex items-center justify-center gap-2">
                                            <button
                                                onClick={() => handlePrint(emi)}
                                                className="p-2.5 text-white rounded-xl shadow-lg hover:scale-110 active:scale-95 transition-all"
                                                style={{ backgroundColor: theme.primaryColor || '#0f172a' }}
                                                title="Print Receipt"
                                            >
                                                <FiPrinter size={14} />
                                            </button>
                                            <button
                                                onClick={() => setCancellingEmi(emi)}
                                                className={`p-2.5 rounded-xl transition-all shadow-md active:scale-95 ${emi.status === 'CANCELLED' ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : 'bg-rose-50 text-rose-500 hover:bg-rose-500 hover:text-white hover:rotate-6'}`}
                                                title="Request Cancellation"
                                                disabled={emi.status === 'CANCELLED'}
                                            >
                                                <FiTrash2 size={14} />
                                            </button>
                                        </div>
                                    </td>
                                </motion.tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {history.length > 0 && (
                    <div className="p-6 bg-slate-50 border-t border-slate-100 flex justify-between items-center">
                        <p className="text-xs font-black text-slate-400 uppercase tracking-widest">Showing {history.length} Transactions</p>
                        <button className="flex items-center gap-2 px-5 py-2.5 bg-white text-slate-700 text-[10px] font-black rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-all uppercase tracking-widest">
                            <FiDownload /> Export Audit Log
                        </button>
                    </div>
                )}
            </div>

            {/* Print Component Modal */}
            {showPrint && printData && (
                <div className="hidden">
                    <SchemeEMIPrint
                        receipt={printData}
                        onClose={() => {
                            setShowPrint(false);
                            setPrintData(null);
                        }}
                    />
                </div>
            )}

            {/* Cancellation Request Modal */}
            <AnimatePresence>
                {cancellingEmi && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md">
                        <motion.div
                            initial={{ opacity: 0, scale: 0.9, y: 20 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.9, y: 20 }}
                            className="bg-white rounded-[2.5rem] p-8 max-w-md w-full shadow-2xl border border-white/20"
                        >
                            <div className="flex items-center gap-4 mb-6">
                                <div className="p-4 bg-rose-100 text-rose-600 rounded-2xl shadow-inner">
                                    <FiTrash2 size={28} />
                                </div>
                                <div>
                                    <h2 className="text-2xl font-black text-slate-800 tracking-tight">Revoke Receipt</h2>
                                    <p className="text-slate-400 font-bold text-xs uppercase tracking-widest">#{cancellingEmi.receiptNumber}</p>
                                </div>
                            </div>

                            <div className="bg-slate-50 rounded-3xl p-5 mb-6 border border-slate-100">
                                <div className="flex justify-between items-center mb-1">
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Customer</p>
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Amount</p>
                                </div>
                                <div className="flex justify-between items-center">
                                    <p className="font-bold text-slate-700">{cancellingEmi.registration.customer.name}</p>
                                    <p className="font-black text-slate-900 text-lg">{activeCurrency}{Number(cancellingEmi.amount).toLocaleString()}</p>
                                </div>
                            </div>

                            <div className="space-y-5">
                                <div>
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block ml-1">Send Request To</label>
                                    <select
                                        className="w-full px-4 py-3.5 bg-slate-50 border-none rounded-2xl focus:ring-2 focus:ring-primary/20 text-sm font-bold text-slate-700 appearance-none shadow-sm cursor-pointer"
                                        value={selectedAdminId}
                                        onChange={(e) => setSelectedAdminId(e.target.value)}
                                    >
                                        <option value="">Select an Admin</option>
                                        {admins.map(a => (
                                            <option key={a.id} value={a.id}>{a.name}</option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block ml-1">Reason for Cancellation</label>
                                    <textarea
                                        rows="3"
                                        placeholder="Explain why this receipt needs to be cancelled..."
                                        className="w-full px-4 py-4 bg-slate-50 border-none rounded-2xl focus:ring-2 focus:ring-primary/20 text-sm font-bold text-slate-700 shadow-sm resize-none h-32"
                                        value={cancelReason}
                                        onChange={(e) => setCancelReason(e.target.value)}
                                    ></textarea>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4 mt-8">
                                <button
                                    onClick={() => setCancellingEmi(null)}
                                    className="px-6 py-4 bg-slate-100 text-slate-500 font-black rounded-2xl hover:bg-slate-200 transition-all text-xs uppercase tracking-widest"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleRequestCancellation}
                                    disabled={submittingCancel}
                                    className="px-6 py-4 bg-rose-500 text-white font-black rounded-2xl shadow-xl shadow-rose-200 hover:bg-rose-600 active:scale-95 transition-all text-xs uppercase tracking-widest disabled:opacity-50"
                                >
                                    {submittingCancel ? 'Submitting...' : 'Submit Request'}
                                </button>
                            </div>

                            <div className="mt-6 p-4 bg-amber-50 rounded-2xl border border-amber-100 flex gap-3 text-amber-700">
                                <FiAlertCircle className="shrink-0 mt-0.5" />
                                <p className="text-[10px] font-bold leading-relaxed">Receipt cancellation is irreversible after approval and will automatically reverse the scheme balance and gold totals.</p>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
}

// Support for TbReceipt which might not be imported 
const TbReceipt = (props) => (
    <svg
        viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
        {...props}
    >
        <path d="M5 21v-16a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v16l-3 -2l-2 2l-2 -2l-2 2l-2 -2l-3 2"></path>
        <path d="M9 7h6"></path>
        <path d="M9 11h6"></path>
        <path d="M9 15h4"></path>
    </svg>
);
