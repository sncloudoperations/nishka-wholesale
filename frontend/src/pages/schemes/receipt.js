import { useState, useEffect } from 'react';
import api from '@/lib/api';
import SearchableSelect from '@/components/SearchableSelect';
import { FiDollarSign, FiCalendar, FiUser, FiInfo, FiCheckCircle, FiSearch } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { motion, AnimatePresence } from 'framer-motion';
import Swal from 'sweetalert2';

export default function SchemeReceipt() {
    const [registrations, setRegistrations] = useState([]);
    const [selectedReg, setSelectedReg] = useState(null);
    const [loading, setLoading] = useState(false);
    const [successData, setSuccessData] = useState(null);
    const [formData, setFormData] = useState({
        registrationId: null,
        amount: 0,
        goldWeight: 0,
        goldRate: 0,
        paymentMode: 'CASH',
        reference: '',
        remarks: ''
    });

    useEffect(() => {
        // Fetch only active registrations for initial select? 
        // Actually SearchableSelect will handle the search.
    }, []);

    const handleRegChange = (regId, selectedOption) => {
        if (!regId) {
            setSelectedReg(null);
            return;
        }
        if (selectedOption) {
            setSelectedReg(selectedOption);
            setFormData({
                ...formData,
                registrationId: regId,
                amount: selectedOption.scheme.emiAmount
            });
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        const loadingToast = toast.loading('Recording payment...');
        try {
            const res = await api.post('/schemes/registrations/emi', formData);
            setSuccessData(res.data);
            toast.success('Payment received successfully!', { id: loadingToast });
            setSelectedReg(null);
            setFormData({
                registrationId: null,
                amount: 0,
                goldWeight: 0,
                goldRate: 0,
                paymentMode: 'CASH',
                reference: '',
                remarks: ''
            });
        } catch (error) {
            const msg = error.response?.data?.error || 'Error receiving EMI';
            toast.error(msg, { id: loadingToast });
            if (msg.includes('multiple') || msg.includes('Prisma') || error.response?.status === 500) {
                Swal.fire({
                    icon: 'error',
                    title: 'Payment Rejected',
                    text: msg,
                    confirmButtonColor: '#0f172a'
                });
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="p-6 max-w-5xl mx-auto">
            <div className="mb-8">
                <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">EMI Receipt</h1>
                <p className="text-slate-500 mt-2">Record a monthly installment payment for a scheme</p>
            </div>

            <AnimatePresence mode='wait'>
                {successData ? (
                    <motion.div
                        key="success"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                        className="bg-white rounded-3xl shadow-2xl border border-green-100 p-10 text-center"
                    >
                        <div className="w-24 h-24 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-8 animate-bounce">
                            <FiCheckCircle size={48} />
                        </div>
                        <h2 className="text-3xl font-black text-slate-800 mb-2">EMI Received!</h2>
                        <p className="text-slate-500 mb-8 font-medium">Payment of <span className="text-green-600 font-bold">₹{Number(successData.emi.amount).toLocaleString()}</span> has been recorded.</p>

                        <div className="bg-slate-50 rounded-2xl p-6 mb-10 max-w-md mx-auto text-left space-y-4">
                            <div className="flex justify-between">
                                <span className="text-slate-400 font-bold text-xs uppercase tracking-widest">Receipt No</span>
                                <span className="font-bold text-slate-700">EMI#{successData.emi.emiNumber}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-slate-400 font-bold text-xs uppercase tracking-widest">Account No</span>
                                <span className="font-bold text-primary">{successData.updatedReg.accountNumber}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-slate-400 font-bold text-xs uppercase tracking-widest">Total Paid</span>
                                <span className="font-black text-slate-700">₹{Number(successData.updatedReg.totalPaidAmount).toLocaleString()}</span>
                            </div>
                        </div>

                        <div className="flex gap-4 justify-center">
                            <button
                                onClick={() => setSuccessData(null)}
                                className="px-10 py-4 bg-primary text-white font-black rounded-2xl shadow-xl hover:shadow-2xl hover:scale-[1.02] active:scale-[0.98] transition-all uppercase text-xs tracking-widest"
                            >
                                Next Receipt
                            </button>
                            <button className="px-10 py-4 bg-slate-100 text-slate-600 font-black rounded-2xl hover:bg-slate-200 transition-all uppercase text-xs tracking-widest">
                                Print Slip
                            </button>
                        </div>
                    </motion.div>
                ) : (
                    <motion.div
                        key="form"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="grid grid-cols-1 lg:grid-cols-3 gap-8"
                    >
                        {/* Form Section */}
                        <div className="lg:col-span-2 space-y-8">
                            <div className="bg-white rounded-3xl shadow-xl shadow-slate-200/50 border border-slate-100 p-8">
                                <form onSubmit={handleSubmit} className="space-y-8">
                                    <div className="space-y-3">
                                        <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-1">Find Account</label>
                                        <SearchableSelect
                                            placeholder="Account No, Name or Phone..."
                                            apiEndpoint="/schemes/registrations"
                                            value={formData.registrationId}
                                            onChange={handleRegChange}
                                            labelField="accountNumber"
                                            valueField="id"
                                            subLabelField="customer.name"
                                        />
                                    </div>

                                    <AnimatePresence>
                                        {selectedReg && (
                                            <motion.div
                                                initial={{ opacity: 0, height: 0 }}
                                                animate={{ opacity: 1, height: 'auto' }}
                                                exit={{ opacity: 0, height: 0 }}
                                                className="grid grid-cols-1 md:grid-cols-2 gap-6"
                                            >
                                                <div className="space-y-3">
                                                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-1">Payment Amount (₹)</label>
                                                    <div className="relative group">
                                                        <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold group-focus-within:text-primary transition-colors">₹</div>
                                                        <input
                                                            type="number"
                                                            required
                                                            value={formData.amount}
                                                            onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                                                            className={`w-full pl-10 pr-4 py-4 bg-slate-50 border rounded-2xl focus:outline-none focus:ring-4 transition-all font-black text-slate-700 text-2xl ${selectedReg.scheme.emiType === 'MULTIPLIER' && formData.amount % selectedReg.scheme.emiAmount !== 0 ? 'border-red-300 ring-red-500/10' : 'border-slate-200 focus:ring-primary/10 focus:border-primary/30'}`}
                                                        />
                                                    </div>
                                                    {selectedReg.scheme.emiType === 'MULTIPLIER' && (
                                                        <p className={`text-[10px] font-bold mt-1 ml-1 ${formData.amount % selectedReg.scheme.emiAmount === 0 ? 'text-primary' : 'text-red-500 animate-pulse'}`}>
                                                            Must be a multiple of ₹{Number(selectedReg.scheme.emiAmount).toLocaleString()}
                                                        </p>
                                                    )}
                                                </div>

                                                <div className="space-y-3">
                                                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-1">Payment Mode</label>
                                                    <select
                                                        className="w-full px-5 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-primary/10 font-bold text-slate-700 h-[68px] appearance-none"
                                                        value={formData.paymentMode}
                                                        onChange={(e) => setFormData({ ...formData, paymentMode: e.target.value })}
                                                    >
                                                        <option value="CASH">CASH</option>
                                                        <option value="CARD">CARD / POS</option>
                                                        <option value="UPI">UPI / GPAY</option>
                                                        <option value="BANK">BANK TRANSFER</option>
                                                    </select>
                                                </div>

                                                {selectedReg.scheme.allowGoldWeight && (
                                                    <motion.div
                                                        initial={{ opacity: 0, scale: 0.9 }}
                                                        animate={{ opacity: 1, scale: 1 }}
                                                        className="md:col-span-2 grid grid-cols-2 gap-4 p-4 bg-amber-50 rounded-2xl border border-amber-100"
                                                    >
                                                        <div className="space-y-2">
                                                            <label className="text-[10px] font-black text-amber-600 uppercase tracking-widest">Gold Weight (G)</label>
                                                            <input
                                                                type="number"
                                                                step="0.001"
                                                                value={formData.goldWeight}
                                                                onChange={(e) => setFormData({ ...formData, goldWeight: e.target.value })}
                                                                className="w-full px-4 py-3 bg-white border border-amber-100 rounded-xl focus:outline-none focus:ring-4 focus:ring-amber-500/20 font-bold text-amber-700"
                                                            />
                                                        </div>
                                                        <div className="space-y-2">
                                                            <label className="text-[10px] font-black text-amber-600 uppercase tracking-widest">Rate (Per Gram)</label>
                                                            <input
                                                                type="number"
                                                                value={formData.goldRate}
                                                                onChange={(e) => setFormData({ ...formData, goldRate: e.target.value })}
                                                                className="w-full px-4 py-3 bg-white border border-amber-100 rounded-xl focus:outline-none focus:ring-4 focus:ring-amber-500/20 font-bold text-amber-700"
                                                            />
                                                        </div>
                                                    </motion.div>
                                                )}

                                                <div className="md:col-span-2 space-y-3">
                                                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-1">Reference / Remarks</label>
                                                    <input
                                                        type="text"
                                                        placeholder="Transaction ID or Notes..."
                                                        value={formData.reference}
                                                        onChange={(e) => setFormData({ ...formData, reference: e.target.value })}
                                                        className="w-full px-5 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-primary/10 transition-all font-medium"
                                                    />
                                                </div>
                                            </motion.div>
                                        )}
                                    </AnimatePresence>

                                    <button
                                        type="submit"
                                        disabled={loading || !selectedReg}
                                        className="w-full py-5 bg-primary text-white text-lg font-black rounded-3xl shadow-2xl shadow-primary/30 hover:shadow-primary/40 hover:scale-[1.01] active:scale-[0.99] transition-all disabled:opacity-30 disabled:grayscale uppercase tracking-widest"
                                    >
                                        {loading ? 'Processing...' : 'Confirm Receipt'}
                                    </button>
                                </form>
                            </div>
                        </div>

                        {/* Info Sidebar */}
                        <div className="space-y-6">
                            <AnimatePresence mode='wait'>
                                {selectedReg ? (
                                    <motion.div
                                        key="sidebar-active"
                                        initial={{ opacity: 0, x: 20 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        exit={{ opacity: 0, x: 20 }}
                                        className="bg-primary text-white rounded-3xl p-8 shadow-2xl shadow-primary/20 sticky top-32"
                                    >
                                        <div className="flex items-center gap-3 mb-8">
                                            <div className="w-14 h-14 bg-white/20 rounded-2xl flex items-center justify-center backdrop-blur-md">
                                                <FiUser size={28} />
                                            </div>
                                            <div>
                                                <h3 className="font-black text-2xl leading-tight tracking-tight">{selectedReg.customer.name}</h3>
                                                <p className="text-white/60 text-xs font-bold uppercase tracking-widest mt-1">{selectedReg.accountNumber}</p>
                                            </div>
                                        </div>

                                        <div className="space-y-6 mb-8">
                                            <div className="flex justify-between items-end border-b border-white/10 pb-4">
                                                <span className="text-white/60 text-[10px] font-black uppercase tracking-widest">Active Scheme</span>
                                                <span className="font-bold">{selectedReg.scheme.name}</span>
                                            </div>
                                            <div className="flex justify-between items-end border-b border-white/10 pb-4">
                                                <span className="text-white/60 text-[10px] font-black uppercase tracking-widest">EMI Policy</span>
                                                <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${selectedReg.scheme.emiType === 'FLEXIBLE' ? 'bg-amber-400 text-amber-900' : selectedReg.scheme.emiType === 'MULTIPLIER' ? 'bg-white text-primary' : 'bg-white/20 text-white'}`}>
                                                    {selectedReg.scheme.emiType}
                                                </span>
                                            </div>
                                            <div className="flex justify-between items-end border-b border-white/10 pb-4">
                                                <span className="text-white/60 text-[10px] font-black uppercase tracking-widest">Paid / Total</span>
                                                <span className="font-black text-2xl">{selectedReg.emis.length} <span className="text-sm font-medium text-white/40">/ {selectedReg.scheme.durationMonths}</span></span>
                                            </div>
                                            <div className="flex justify-between items-end border-b border-white/10 pb-4">
                                                <span className="text-white/60 text-[10px] font-black uppercase tracking-widest">Total Collected</span>
                                                <span className="font-black text-3xl tracking-tighter">₹{Number(selectedReg.totalPaidAmount).toLocaleString()}</span>
                                            </div>
                                        </div>

                                        <div className="p-5 bg-white/10 rounded-2xl text-[11px] font-bold border border-white/10 leading-relaxed text-white/80 italic">
                                            <FiInfo className="inline mr-2 mb-0.5 opacity-50" />
                                            Record payments accurately. System validates MULTIPLIER rules automatically.
                                        </div>
                                    </motion.div>
                                ) : (
                                    <motion.div
                                        key="sidebar-empty"
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        className="bg-slate-100 rounded-3xl p-10 text-center border-2 border-dashed border-slate-200 sticky top-32"
                                    >
                                        <div className="p-5 bg-white rounded-[2rem] shadow-sm text-slate-300 w-fit mx-auto mb-6">
                                            <FiSearch size={40} />
                                        </div>
                                        <h3 className="font-black text-slate-400 uppercase text-xs tracking-widest">Select an account<br />to begin</h3>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
