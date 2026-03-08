import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { FiCalendar, FiFilter, FiUser, FiArrowRight, FiPhone, FiHash, FiCreditCard } from 'react-icons/fi';
import { useRouter } from 'next/router';
import toast from 'react-hot-toast';
import { motion, AnimatePresence } from 'framer-motion';

export default function SchemePaymentDue() {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [duePayments, setDuePayments] = useState([]);
    const [filters, setFilters] = useState({
        from: new Date().toISOString().split('T')[0],
        to: new Date(new Date().setMonth(new Date().getMonth() + 1)).toISOString().split('T')[0],
        branchId: ''
    });
    const [searchQuery, setSearchQuery] = useState('');

    const fetchDuePayments = async () => {
        setLoading(true);
        try {
            const res = await api.get('/schemes/registrations/due', { params: filters });
            setDuePayments(res.data);
        } catch (error) {
            console.error("Fetch due failed:", error);
            toast.error("Failed to load due payments");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchDuePayments();
    }, []);

    const filteredResults = duePayments.filter(p =>
        p.customerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.customerPhone?.includes(searchQuery) ||
        p.accountNumber.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const handlePayNow = (registrationId) => {
        router.push(`/schemes/receipt?regId=${registrationId}`);
    };

    return (
        <div className="p-4 md:p-8 bg-slate-50 min-h-screen">
            {/* Header */}
            <div className="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-black text-slate-800 tracking-tight">Scheme Payments Due</h1>
                    <p className="text-slate-500 font-medium text-sm">Monitor and track upcoming scheme installments</p>
                </div>
            </div>

            {/* Filters */}
            <div className="bg-white rounded-3xl p-6 shadow-xl shadow-slate-200/50 mb-8 border border-slate-100">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-6 items-end">
                    <div>
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Due From</label>
                        <div className="relative">
                            <FiCalendar className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                type="date"
                                className="w-full pl-10 pr-4 py-3 bg-slate-50 border-none rounded-2xl focus:ring-2 focus:ring-primary/20 text-sm font-bold text-slate-700"
                                value={filters.from}
                                onChange={(e) => setFilters(prev => ({ ...prev, from: e.target.value }))}
                            />
                        </div>
                    </div>
                    <div>
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Due To</label>
                        <div className="relative">
                            <FiCalendar className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                type="date"
                                className="w-full pl-10 pr-4 py-3 bg-slate-50 border-none rounded-2xl focus:ring-2 focus:ring-primary/20 text-sm font-bold text-slate-700"
                                value={filters.to}
                                onChange={(e) => setFilters(prev => ({ ...prev, to: e.target.value }))}
                            />
                        </div>
                    </div>
                    <div className="md:col-span-1">
                        <button
                            onClick={fetchDuePayments}
                            className="w-full py-3.5 bg-primary text-white text-xs font-black rounded-2xl shadow-lg shadow-primary/20 hover:shadow-primary/40 active:scale-95 transition-all flex items-center justify-center gap-2 uppercase tracking-widest"
                        >
                            <FiFilter /> Apply Filters
                        </button>
                    </div>
                    <div>
                        <div className="relative">
                            <FiUser className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                placeholder="Search customer, phone or account..."
                                className="w-full pl-10 pr-4 py-3 bg-slate-50 border-none rounded-2xl focus:ring-2 focus:ring-primary/20 text-sm font-medium"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                        </div>
                    </div>
                </div>
            </div>

            {/* Content */}
            <AnimatePresence mode="wait">
                {loading ? (
                    <motion.div
                        key="loading"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
                    >
                        {[1, 2, 3].map(i => (
                            <div key={i} className="h-48 bg-white rounded-3xl animate-pulse border border-slate-100 shadow-sm"></div>
                        ))}
                    </motion.div>
                ) : filteredResults.length === 0 ? (
                    <motion.div
                        key="empty"
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                        className="bg-white rounded-3xl border border-dashed border-slate-200 p-20 text-center"
                    >
                        <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-200">
                            <FiCalendar size={40} />
                        </div>
                        <h3 className="text-xl font-bold text-slate-400">No payments due found in this range</h3>
                    </motion.div>
                ) : (
                    <motion.div
                        key="content"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
                    >
                        {filteredResults.map((p, idx) => (
                            <motion.div
                                key={idx}
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: idx * 0.05 }}
                                className="bg-white rounded-3xl border border-slate-100 shadow-xl shadow-slate-200/40 overflow-hidden hover:shadow-2xl hover:scale-[1.01] transition-all group"
                            >
                                <div className="p-6">
                                    <div className="flex justify-between items-start mb-4">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 bg-slate-50 rounded-xl flex items-center justify-center text-slate-400 group-hover:bg-primary-light group-hover:text-primary transition-colors">
                                                <FiUser />
                                            </div>
                                            <div>
                                                <h3 className="font-bold text-slate-800 leading-tight">{p.customerName}</h3>
                                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1">
                                                    <FiHash size={10} /> {p.accountNumber}
                                                </p>
                                            </div>
                                        </div>
                                        <div className={`px-2 py-1 bg-red-100 text-red-600 text-[9px] font-black rounded-lg uppercase tracking-tighter`}>
                                            Due
                                        </div>
                                    </div>

                                    <div className="space-y-3 mb-6">
                                        <div className="flex justify-between items-center text-xs">
                                            <span className="text-slate-400 font-bold uppercase tracking-widest text-[9px]">Scheme</span>
                                            <span className="text-slate-700 font-bold">{p.schemeName}</span>
                                        </div>
                                        <div className="flex justify-between items-center text-xs">
                                            <span className="text-slate-400 font-bold uppercase tracking-widest text-[9px]">Installment</span>
                                            <span className="text-primary font-black">Month #{p.emiNumber}</span>
                                        </div>
                                        <div className="flex justify-between items-center text-xs">
                                            <span className="text-slate-400 font-bold uppercase tracking-widest text-[9px]">Due Date</span>
                                            <span className="text-slate-700 font-black">{new Date(p.dueDate).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                                        </div>
                                    </div>

                                    <div className="bg-slate-50 rounded-2xl p-4 mb-6 flex justify-between items-center">
                                        <div>
                                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Amount Due</p>
                                            <p className="text-lg font-black text-slate-800">₹{Number(p.amountDue).toLocaleString()}</p>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Type</p>
                                            <p className="text-[10px] font-bold text-slate-500 bg-white px-2 py-1 rounded-lg border border-slate-100 inline-block uppercase">{p.emiType}</p>
                                        </div>
                                    </div>

                                    <button
                                        onClick={() => handlePayNow(p.registrationId)}
                                        className="w-full py-3 bg-slate-900 text-white text-[10px] font-black rounded-xl shadow-lg border-b-4 border-slate-700 active:border-b-0 active:translate-y-1 transition-all flex items-center justify-center gap-2 uppercase tracking-widest"
                                    >
                                        Receive Payment <FiArrowRight />
                                    </button>
                                </div>
                            </motion.div>
                        ))}
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
