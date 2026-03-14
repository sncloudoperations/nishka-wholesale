import React, { useState, useEffect } from 'react';
import api, { getServerUrl } from '@/lib/api';
import { FiFilter, FiCheckCircle, FiXCircle, FiTrendingUp, FiUser, FiCalendar, FiArrowRight, FiGrid, FiList, FiChevronDown, FiChevronUp, FiPrinter, FiImage } from 'react-icons/fi';
import SchemeEMIPrint from '@/components/SchemeEMIPrint';
import toast from 'react-hot-toast';
import { motion, AnimatePresence } from 'framer-motion';

import { useRouter } from 'next/router';

export default function SchemeClosing() {
    const router = useRouter();
    const [registrations, setRegistrations] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filterStatus, setFilterStatus] = useState('ACTIVE');
    const [processingId, setProcessingId] = useState(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [viewMode, setViewMode] = useState('grid');
    const [expandedRegs, setExpandedRegs] = useState({});
    const [printData, setPrintData] = useState(null);
    const [loadingReceipt, setLoadingReceipt] = useState(false);
    const [otpModal, setOtpModal] = useState({ show: false, regId: null, target: 'customer', status: null, remarks: '' });
    const [otpInput, setOtpInput] = useState('');
    const [otpLoading, setOtpLoading] = useState(false);

    const filteredRegistrations = registrations.filter(reg =>
        reg.customer?.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        reg.accountNumber?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        reg.customer?.phone?.includes(searchQuery)
    );

    useEffect(() => {
        fetchRegistrations();
    }, [filterStatus]);

    const fetchRegistrations = async () => {
        try {
            setLoading(true);
            const res = await api.get(`/schemes/registrations?status=${filterStatus}`);
            setRegistrations(res.data);
        } catch (error) {
            console.error('Error fetching registrations:', error);
        } finally {
            setLoading(false);
        }
    };

    const initiateAction = async (regId, newStatus) => {
        const actionText = newStatus === 'COMPLETED' ? 'complete' : 'close/cancel';
        if (!confirm(`Are you sure you want to ${actionText} this scheme account?`)) return;

        setProcessingId(regId);
        try {
            await api.post(`/schemes/registrations/${regId}/close-otp`, { target: 'customer' });
            setOtpModal({ show: true, regId, target: 'customer', status: newStatus, remarks: `Closed on ${new Date().toLocaleDateString()}` });
            toast.success('OTP sent to Customer');
        } catch (error) {
            // If OTP is not configured, bypass OTP and close directly
            if (error.response?.data?.error?.includes('not configured or active')) {
                await processAction(regId, newStatus, `Closed on ${new Date().toLocaleDateString()}`);
            } else {
                toast.error(error.response?.data?.error || 'Failed to generate OTP');
            }
        } finally {
            setProcessingId(null);
        }
    };

    const handleSendOtp = async (target) => {
        setOtpLoading(true);
        try {
            await api.post(`/schemes/registrations/${otpModal.regId}/close-otp`, { target });
            setOtpModal(prev => ({ ...prev, target }));
            toast.success(`OTP sent to ${target === 'management' ? 'Management' : 'Customer'}`);
        } catch (error) {
            toast.error(error.response?.data?.error || 'Failed to send OTP');
        } finally {
            setOtpLoading(false);
        }
    };

    const processAction = async (regId, newStatus, remarks, otp = null) => {
        setProcessingId('closing_' + regId);
        try {
            await api.put(`/schemes/registrations/${regId}/close`, {
                status: newStatus,
                remarks,
                otp
            });
            toast.success(`Scheme ${newStatus.toLowerCase()} successfully`);
            setOtpModal({ show: false, regId: null, target: 'customer', status: null, remarks: '' });
            setOtpInput('');
            fetchRegistrations();
        } catch (error) {
            toast.error(error.response?.data?.error || 'Error updating status');
        } finally {
            setProcessingId(null);
        }
    };

    const verifyAndClose = async () => {
        if (!otpInput) return toast.error('Please enter OTP');
        await processAction(otpModal.regId, otpModal.status, otpModal.remarks, otpInput);
    };

    const toggleHistory = (regId) => {
        setExpandedRegs(prev => ({
            ...prev,
            [regId]: !prev[regId]
        }));
    };

    const handlePrintReceipt = async (emiId) => {
        setLoadingReceipt(true);
        const toastId = toast.loading('Fetching receipt details...');
        try {
            const res = await api.get(`/schemes/registrations/emi/${emiId}`);
            setPrintData(res.data);
            toast.success('Receipt ready', { id: toastId });
        } catch (error) {
            console.error('Print Error:', error);
            toast.error('Failed to fetch receipt', { id: toastId });
        } finally {
            setLoadingReceipt(false);
        }
    };

    return (
        <div className="p-6">
            <div className="flex justify-between items-center mb-8">
                <div>
                    <h1 className="text-2xl font-black text-slate-800 tracking-tight">Scheme Management</h1>
                    <p className="text-slate-500 font-medium">Monitor active schemes and process completions</p>
                </div>

                <div className="flex gap-4 items-center">
                    <div className="relative group">
                        <input
                            type="text"
                            placeholder="Search customer or account..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="pl-10 pr-4 py-2 bg-slate-100 border-none rounded-2xl text-xs font-bold focus:ring-2 focus:ring-primary/20 transition-all w-64 group-hover:bg-slate-200"
                        />
                        <FiFilter className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-hover:text-primary transition-colors" />
                    </div>

                    <div className="flex bg-slate-100 p-1 rounded-2xl border border-slate-200">
                        {['ACTIVE', 'COMPLETED', 'CLOSED'].map(status => (
                            <button
                                key={status}
                                onClick={() => setFilterStatus(status)}
                                className={`px-6 py-2 rounded-xl text-xs font-bold transition-all ${filterStatus === status ? 'bg-white text-primary shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
                            >
                                {status}
                            </button>
                        ))}
                    </div>

                    <div className="flex bg-slate-100 p-1 rounded-2xl border border-slate-200">
                        <button
                            onClick={() => setViewMode('grid')}
                            className={`p-2 rounded-xl transition-all ${viewMode === 'grid' ? 'bg-white text-primary shadow-sm' : 'text-slate-400'}`}
                            title="Grid View"
                        >
                            <FiGrid size={18} />
                        </button>
                        <button
                            onClick={() => setViewMode('list')}
                            className={`p-2 rounded-xl transition-all ${viewMode === 'list' ? 'bg-white text-primary shadow-sm' : 'text-slate-400'}`}
                            title="List View"
                        >
                            <FiList size={18} />
                        </button>
                    </div>
                </div>
            </div>

            {loading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {[1, 2, 3].map(i => (
                        <div key={i} className="h-64 bg-slate-100 rounded-3xl animate-pulse"></div>
                    ))}
                </div>
            ) : filteredRegistrations.length === 0 ? (
                <div className="bg-white rounded-3xl border border-dashed border-slate-200 p-20 text-center">
                    <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-200">
                        <FiFilter size={40} />
                    </div>
                    <h3 className="text-xl font-bold text-slate-400">No {filterStatus.toLowerCase()} schemes found</h3>
                </div>
            ) : viewMode === 'grid' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredRegistrations.map((reg) => {
                        const paidEMIs = reg.emis?.length || 0;
                        const totalEMIs = reg.scheme.durationMonths;
                        const progress = (paidEMIs / totalEMIs) * 100;
                        const isMature = paidEMIs >= totalEMIs;

                        return (
                            <div key={reg.id} className="bg-white rounded-3xl border border-slate-100 shadow-xl shadow-slate-200/40 overflow-hidden hover:shadow-2xl hover:scale-[1.01] transition-all group">
                                <div className="p-6">
                                    <div className="flex justify-between items-start mb-4">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 bg-slate-50 rounded-xl flex items-center justify-center text-slate-400 group-hover:bg-primary-light group-hover:text-primary transition-all overflow-hidden border border-slate-100">
                                                {reg.customerPhotoUrl ? (
                                                    <img
                                                        src={getServerUrl(reg.customerPhotoUrl)}
                                                        alt={reg.customer?.name}
                                                        className="w-full h-full object-cover"
                                                        onError={(e) => {
                                                            e.target.onerror = null;
                                                            e.target.src = ''; // Fallback to FiUser handled by conditional rendering if we wanted to be fancy, but simple img error is fine
                                                        }}
                                                    />
                                                ) : (
                                                    <FiUser />
                                                )}
                                            </div>
                                            <div>
                                                <h3 className="font-bold text-slate-800 leading-tight">{reg.customer?.name}</h3>
                                                <div className="flex gap-2 items-center">
                                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{reg.accountNumber}</p>
                                                    <span className="w-1 h-1 bg-slate-300 rounded-full" />
                                                    <p className="text-xs font-bold text-primary">{reg.customer?.phone}</p>
                                                </div>
                                            </div>
                                        </div>
                                        {isMature && reg.status === 'ACTIVE' && (
                                            <div className="px-2 py-1 bg-green-100 text-green-600 text-[9px] font-black rounded-lg animate-pulse uppercase tracking-tighter">Mature</div>
                                        )}
                                    </div>

                                    <div className="space-y-4 mb-4">
                                        <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-widest text-slate-400">
                                            <span>Next Due Date</span>
                                            <span className="text-primary font-black text-sm">
                                                {(() => {
                                                    const paidEMIs = reg.emis?.length || 0;
                                                    const totalEMIs = reg.scheme.durationMonths;
                                                    if (paidEMIs >= totalEMIs) return 'Fully Paid';
                                                    const startDate = new Date(reg.startDate);
                                                    const nextDueDate = new Date(startDate);
                                                    nextDueDate.setMonth(startDate.getMonth() + paidEMIs);
                                                    return nextDueDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
                                                })()}
                                            </span>
                                        </div>

                                        <div className="flex flex-col gap-1">
                                            <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">Address</span>
                                            <span className="text-[10px] font-medium text-slate-600 line-clamp-1">
                                                {[reg.customer?.address, reg.customer?.city, reg.customer?.pincode].filter(Boolean).join(', ') || 'N/A'}
                                            </span>
                                        </div>

                                        <div className="pt-2">
                                            <div className="flex justify-between text-[10px] font-black uppercase tracking-widest mb-1.5">
                                                <span className="text-slate-400">Installment Journey</span>
                                                <span className="text-primary">{paidEMIs} / {totalEMIs} Months</span>
                                            </div>

                                            <div className="flex items-center justify-between relative px-1">
                                                {/* Progress Line */}
                                                <div className="absolute left-2 right-2 top-1/2 -translate-y-1/2 h-[2px] bg-slate-100 z-0">
                                                    <div
                                                        className="h-full bg-primary transition-all duration-1000"
                                                        style={{ width: `${Math.min((paidEMIs / (totalEMIs - 1)) * 100, 100)}%` }}
                                                    ></div>
                                                </div>

                                                {/* Journey Dots (Amazon Style) */}
                                                {[...Array(totalEMIs)].map((_, i) => {
                                                    const step = i + 1;
                                                    const isPaid = step <= paidEMIs;
                                                    const isCurrent = step === paidEMIs + 1;

                                                    return (
                                                        <div key={i} className="relative z-10">
                                                            <div className={`
                                                                w-3 h-3 rounded-full border-2 transition-all duration-500 flex items-center justify-center
                                                                ${isPaid ? 'bg-primary border-primary scale-110' :
                                                                    isCurrent ? 'bg-white border-primary animate-pulse shadow-lg scale-125' :
                                                                        'bg-white border-slate-200'}
                                                            `}>
                                                                {isPaid && <FiCheckCircle className="text-white text-[6px]" />}
                                                            </div>
                                                            {(isPaid || isCurrent) && (
                                                                <div className="absolute top-4 left-1/2 -translate-x-1/2 whitespace-nowrap">
                                                                    <div className="w-[1px] h-2 bg-slate-200 mx-auto"></div>
                                                                    <span className={`text-[8px] font-black uppercase leading-none ${isPaid ? 'text-primary' : 'text-slate-400'}`}>
                                                                        {isPaid ? `M${step}` : 'Next'}
                                                                    </span>
                                                                </div>
                                                            )}
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-4 bg-slate-50 rounded-2xl p-4 mb-6">
                                        <div>
                                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Total Paid</p>
                                            <p className="text-lg font-black text-slate-800">₹{Number(reg.totalPaidAmount).toLocaleString()}</p>
                                        </div>
                                        <div>
                                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Scheme</p>
                                            <p className="text-sm font-bold text-slate-600 truncate">{reg.scheme.name}</p>
                                        </div>
                                    </div>

                                    {/* Recent History / Expandable */}
                                    {reg.emis?.length > 0 && (
                                        <div className="mb-6 space-y-2">
                                            <div className="flex justify-between items-center px-1">
                                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Payment History</p>
                                                <button
                                                    onClick={() => toggleHistory(reg.id)}
                                                    className="text-[10px] font-black text-primary uppercase tracking-tight flex items-center gap-1 hover:underline"
                                                >
                                                    {expandedRegs[reg.id] ? (
                                                        <>Show Less <FiChevronUp /></>
                                                    ) : (
                                                        <>Show All <FiChevronDown /></>
                                                    )}
                                                </button>
                                            </div>

                                            <AnimatePresence>
                                                {expandedRegs[reg.id] && (
                                                    <motion.div
                                                        initial={{ height: 0, opacity: 0 }}
                                                        animate={{ height: 'auto', opacity: 1 }}
                                                        exit={{ height: 0, opacity: 0 }}
                                                        className="space-y-1 overflow-hidden thin-scrollbar pr-1"
                                                    >
                                                        {reg.emis.map((emi, idx) => (
                                                            <div key={idx} className="flex justify-between items-center bg-slate-50/50 hover:bg-slate-50 p-2 rounded-xl transition-colors border border-transparent hover:border-slate-100 group/item">
                                                                <div className="flex items-center gap-2">
                                                                    <div className="w-6 h-6 bg-white rounded-lg flex items-center justify-center text-[8px] font-black text-slate-400 shadow-sm">
                                                                        #{emi.emiNumber}
                                                                    </div>
                                                                    <div>
                                                                        <p className="text-[10px] font-bold text-slate-600 leading-none">{new Date(emi.paymentDate).toLocaleDateString(undefined, { day: '2-digit', month: 'short' })}</p>
                                                                        {emi.payment?.mode && <p className="text-[8px] font-black text-slate-300 uppercase mt-0.5">{emi.payment.mode}</p>}
                                                                    </div>
                                                                </div>
                                                                <div className="flex items-center gap-3">
                                                                    <p className="text-[10px] font-black text-slate-800">₹{Number(emi.amount).toLocaleString()}</p>
                                                                    <button
                                                                        onClick={() => handlePrintReceipt(emi.id)}
                                                                        className="opacity-0 group-hover/item:opacity-100 p-1.5 text-slate-400 hover:text-primary transition-all rounded-lg hover:bg-white shadow-sm"
                                                                        title="Print Receipt"
                                                                    >
                                                                        <FiPrinter size={12} />
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </motion.div>
                                                )}
                                            </AnimatePresence>
                                        </div>
                                    )}
                                    <div className="grid grid-cols-2 gap-3 mt-4">
                                        <button
                                            onClick={() => router.push(`/schemes/receipt?regId=${reg.id}`)}
                                            className="px-4 py-3 bg-primary text-white text-[10px] font-black rounded-xl uppercase tracking-widest shadow-lg shadow-primary/10 hover:-translate-y-0.5 transition-all text-center"
                                        >
                                            Payment
                                        </button>
                                        <button
                                            onClick={() => router.push(`/schemes/enrollment?id=${reg.id}`)}
                                            className="px-4 py-3 bg-slate-100 text-slate-600 text-[10px] font-black rounded-xl uppercase tracking-widest hover:bg-slate-200 transition-all text-center"
                                        >
                                            Edit
                                        </button>
                                    </div>

                                    <div className="flex gap-2 mt-4">
                                        {reg.status === 'ACTIVE' ? (
                                            <>
                                                <button
                                                    onClick={() => initiateAction(reg.id, 'COMPLETED')}
                                                    disabled={processingId === reg.id || !isMature}
                                                    className="flex-1 px-4 py-2.5 bg-green-50 text-green-600 text-[10px] font-black rounded-xl flex items-center justify-center gap-2 hover:bg-green-600 hover:text-white transition-all disabled:opacity-50 disabled:grayscale uppercase tracking-widest"
                                                >
                                                    <FiCheckCircle size={14} /> Finish
                                                </button>
                                                <button
                                                    onClick={() => initiateAction(reg.id, 'CLOSED')}
                                                    disabled={processingId === reg.id}
                                                    className="flex-1 px-4 py-2.5 bg-red-50 text-red-600 text-[10px] font-black rounded-xl flex items-center justify-center gap-2 hover:bg-red-600 hover:text-white transition-all disabled:opacity-50 disabled:grayscale uppercase tracking-widest"
                                                >
                                                    <FiXCircle size={14} /> Close
                                                </button>
                                            </>
                                        ) : null}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            ) : (
                <div className="bg-white rounded-3xl border border-slate-100 shadow-xl overflow-hidden overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="bg-slate-50 border-b border-slate-100">
                            <tr>
                                <th className="px-6 py-4 text-[10px] font-black uppercase text-slate-400 tracking-widest">Customer</th>
                                <th className="px-6 py-4 text-[10px] font-black uppercase text-slate-400 tracking-widest">Account #</th>
                                <th className="px-6 py-4 text-[10px] font-black uppercase text-slate-400 tracking-widest">Next Due</th>
                                <th className="px-6 py-4 text-[10px] font-black uppercase text-slate-400 tracking-widest text-center">Journey</th>
                                <th className="px-6 py-4 text-[10px] font-black uppercase text-slate-400 tracking-widest text-right">Paid Amount</th>
                                <th className="px-6 py-4 text-[10px] font-black uppercase text-slate-400 tracking-widest text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                            {filteredRegistrations.map(reg => (
                                <React.Fragment key={reg.id}>
                                    <tr className="hover:bg-slate-50/50 transition-colors group">
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                <div className="w-8 h-8 rounded-lg bg-slate-50 flex items-center justify-center text-slate-400 overflow-hidden border border-slate-100 flex-shrink-0">
                                                    {reg.customerPhotoUrl ? (
                                                        <img
                                                            src={getServerUrl(reg.customerPhotoUrl)}
                                                            alt=""
                                                            className="w-full h-full object-cover"
                                                        />
                                                    ) : (
                                                        <FiUser size={14} />
                                                    )}
                                                </div>
                                                <div>
                                                    <p className="font-bold text-slate-800">{reg.customer?.name}</p>
                                                    <p className="text-sm font-black text-primary tracking-tight">{reg.customer?.phone}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex flex-col">
                                                <span className="font-black text-[11px] text-primary">{reg.accountNumber}</span>
                                                <span className="text-[10px] font-bold text-slate-400 uppercase">{reg.scheme?.name}</span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className="text-sm font-black text-slate-700">
                                                {(() => {
                                                    const paidEMIs = reg.emis?.length || 0;
                                                    const totalEMIs = reg.scheme.durationMonths;
                                                    if (paidEMIs >= totalEMIs) return 'Fully Paid';
                                                    const startDate = new Date(reg.startDate);
                                                    const nextDueDate = new Date(startDate);
                                                    nextDueDate.setMonth(startDate.getMonth() + paidEMIs);
                                                    return nextDueDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
                                                })()}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-center">
                                            <span className="bg-primary/5 text-primary px-3 py-1 rounded-full text-[10px] font-black">
                                                {reg.emis?.length || 0} / {reg.scheme.durationMonths}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-right font-black text-slate-800">₹{Number(reg.totalPaidAmount).toLocaleString()}</td>
                                        <td className="px-6 py-4 text-right">
                                            <div className="flex gap-2 justify-end items-center">
                                                <button
                                                    onClick={() => router.push(`/schemes/receipt?regId=${reg.id}`)}
                                                    className="px-3 py-1.5 bg-primary/5 text-primary text-[9px] font-black rounded-lg uppercase tracking-widest hover:bg-primary hover:text-white transition-all"
                                                >
                                                    Pay
                                                </button>
                                                <button
                                                    onClick={() => router.push(`/schemes/enrollment?id=${reg.id}`)}
                                                    className="px-3 py-1.5 bg-slate-100 text-slate-600 text-[9px] font-black rounded-lg uppercase tracking-widest hover:bg-slate-200 transition-all"
                                                >
                                                    Edit
                                                </button>
                                                <div className="w-px h-6 bg-slate-100 mx-1" />
                                                <button
                                                    onClick={() => toggleHistory(reg.id)}
                                                    className={`p-2 rounded-lg transition-all ${expandedRegs[reg.id] ? 'bg-primary/10 text-primary' : 'text-slate-400 hover:text-primary'}`}
                                                    title="View History"
                                                >
                                                    <FiCalendar />
                                                </button>
                                                {reg.status === 'ACTIVE' ? (
                                                    <>
                                                        <button onClick={() => initiateAction(reg.id, 'COMPLETED')} className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-all" title="Complete"><FiCheckCircle /></button>
                                                        <button onClick={() => initiateAction(reg.id, 'CLOSED')} className="p-2 text-red-400 hover:bg-red-50 rounded-lg transition-all" title="Close"><FiXCircle /></button>
                                                    </>
                                                ) : null}
                                            </div>
                                        </td>
                                    </tr>
                                    {expandedRegs[reg.id] && (
                                        <tr className="bg-slate-50/30">
                                            <td colSpan="6" className="px-12 py-4">
                                                <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm animate-in slide-in-from-top-2 duration-300">
                                                    <div className="flex justify-between items-center mb-4 border-b border-slate-50 pb-2">
                                                        <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Payment Journey History</h4>
                                                        <span className="text-[10px] font-bold text-primary">{reg.emis?.length} Payments Total</span>
                                                    </div>
                                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                                                        {reg.emis?.map((emi, eIdx) => (
                                                            <div key={eIdx} className="flex justify-between items-center bg-slate-50 p-3 rounded-xl border border-slate-100 hover:border-primary/20 transition-all group/emi">
                                                                <div className="flex items-center gap-2">
                                                                    <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center text-[10px] font-black text-slate-400 shadow-sm">
                                                                        #{emi.emiNumber}
                                                                    </div>
                                                                    <div>
                                                                        <p className="text-[11px] font-bold text-slate-700">{new Date(emi.paymentDate).toLocaleDateString()}</p>
                                                                        {emi.payment?.mode && <p className="text-[9px] font-black text-primary/60 uppercase">{emi.payment.mode}</p>}
                                                                    </div>
                                                                </div>
                                                                <div className="flex items-center gap-3">
                                                                    <p className="font-black text-slate-800 text-xs">₹{Number(emi.amount).toLocaleString()}</p>
                                                                    <button
                                                                        onClick={() => handlePrintReceipt(emi.id)}
                                                                        className="p-1.5 text-slate-400 hover:text-primary bg-white rounded-lg shadow-sm border border-slate-100 opacity-0 group-hover/emi:opacity-100 transition-all"
                                                                    >
                                                                        <FiPrinter size={12} />
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            </td>
                                        </tr>
                                    )}
                                </React.Fragment>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {printData && (
                <SchemeEMIPrint
                    data={printData}
                    onClose={() => setPrintData(null)}
                />
            )}

            {otpModal.show && (
                <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        className="bg-white rounded-3xl shadow-xl w-full max-w-sm overflow-hidden border border-slate-100 p-6 flex flex-col items-center text-center"
                    >
                        <div className="w-16 h-16 bg-blue-50 text-blue-500 rounded-full flex items-center justify-center mb-6 shadow-inner">
                            <FiCheckCircle size={32} />
                        </div>
                        <h3 className="text-xl font-black text-slate-800 tracking-tight mb-2">Security Verification</h3>
                        <p className="text-xs font-bold text-slate-500 mb-6">Enter OTP to authorize scheme closure</p>

                        <div className="w-full flex bg-slate-100 p-1 rounded-2xl border border-slate-200 mb-6 relative">
                            <button
                                onClick={() => handleSendOtp('customer')}
                                disabled={otpLoading || otpModal.target === 'customer'}
                                className={`flex-1 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${otpModal.target === 'customer' ? 'bg-white text-primary shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
                            >
                                Customer
                            </button>
                            <button
                                onClick={() => handleSendOtp('management')}
                                disabled={otpLoading || otpModal.target === 'management'}
                                className={`flex-1 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${otpModal.target === 'management' ? 'bg-white text-primary shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
                            >
                                Management
                            </button>
                            {otpLoading && (
                                <div className="absolute inset-0 bg-white/50 backdrop-blur-[1px] rounded-2xl flex items-center justify-center">
                                    <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
                                </div>
                            )}
                        </div>

                        <div className="w-full space-y-4">
                            <input
                                type="text"
                                maxLength={6}
                                value={otpInput}
                                onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                                placeholder="Enter 6-digit OTP"
                                className="w-full text-center text-2xl tracking-[0.5em] font-black bg-slate-50 border-none rounded-2xl py-4 focus:ring-2 focus:ring-primary/20 text-slate-800 placeholder:text-slate-300 transition-all"
                            />

                            <div className="grid grid-cols-2 gap-3 pt-2">
                                <button
                                    onClick={() => {
                                        setOtpModal({ show: false, regId: null, target: 'customer', status: null, remarks: '' });
                                        setOtpInput('');
                                    }}
                                    className="px-4 py-3 bg-slate-100 text-slate-600 text-[11px] font-black rounded-xl uppercase tracking-widest hover:bg-slate-200 transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={verifyAndClose}
                                    disabled={!otpInput || otpInput.length !== 6 || processingId}
                                    className="px-4 py-3 bg-primary text-white text-[11px] font-black rounded-xl uppercase tracking-widest hover:bg-primary-dark hover:-translate-y-0.5 shadow-lg shadow-primary/20 transition-all disabled:opacity-50 disabled:translate-y-0 flex items-center justify-center gap-2"
                                >
                                    {processingId ? 'Verifying...' : 'Verify'}
                                </button>
                            </div>
                        </div>
                    </motion.div>
                </div>
            )}
        </div>
    );
}
