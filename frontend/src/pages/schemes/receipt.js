import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import api, { getServerUrl } from '@/lib/api';
import SearchableSelect from '@/components/SearchableSelect';
import { FiDollarSign, FiCalendar, FiUser, FiInfo, FiCheckCircle, FiSearch, FiPlus, FiTrash, FiPrinter } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { motion, AnimatePresence } from 'framer-motion';
import Swal from 'sweetalert2';
import SchemeEMIPrint from '@/components/SchemeEMIPrint';
import { useTheme } from '@/context/ThemeContext';

export default function SchemeReceipt() {
    const router = useRouter();
    const { regId } = router.query;
    const [registrations, setRegistrations] = useState([]);
    const [selectedReg, setSelectedReg] = useState(null);
    const [loading, setLoading] = useState(false);
    const [successData, setSuccessData] = useState(null);
    const [todayGoldRate, setTodayGoldRate] = useState(0);
    const [banks, setBanks] = useState([]);
    const [showPrint, setShowPrint] = useState(false);
    const [formData, setFormData] = useState({
        registrationId: null,
        amount: 0,
        goldWeight: 0,
        goldRate: 0,
        remarks: ''
    });
    const { theme } = useTheme();

    const [payments, setPayments] = useState([{ mode: 'CASH', amount: 0, reference: '', bankId: '' }]);

    useEffect(() => {
        if (regId) {
            fetchInitialRegistration(regId);
        }
    }, [regId]);

    const fetchInitialRegistration = async (id) => {
        try {
            const res = await api.get(`/schemes/registrations?id=${id}`);
            // If the API returns an array, find the exact one or use the first if it's a direct fetch
            const reg = Array.isArray(res.data) ? res.data.find(r => r.id === parseInt(id)) : res.data;
            if (reg) {
                handleRegChange(reg.id, reg);
            }
        } catch (error) {
            console.error('Error fetching initial registration:', error);
        }
    };

    useEffect(() => {
        fetchMetalRates();
        fetchBanks();
    }, []);

    const fetchBanks = async () => {
        try {
            const res = await api.get('/banks');
            setBanks(res.data);
        } catch (error) {
            console.error('Error fetching banks:', error);
        }
    };

    const fetchMetalRates = async () => {
        try {
            const res = await api.get('/metal-prices');
            // Assuming we need 22K gold rate (typically marked as 'GOLD 22K' or '22K' or '916')
            const rates = res.data;
            const rate22k = rates.find(r =>
                (r.metalType?.toUpperCase() === 'GOLD') &&
                (r.purity === '22K' || r.purity === '916' || r.purity === '22 K' || String(r.purity) === '22')
            );

            if (rate22k && rate22k.rate) {
                const rate = Number(rate22k.rate);
                setTodayGoldRate(rate);
                // If a registration is already selected, update its rate too
                if (selectedReg) {
                    setFormData(prev => ({ ...prev, goldRate: rate }));
                }
            } else if (rates.length > 0) {
                const rate = Number(rates[0].rate);
                setTodayGoldRate(rate);
                if (selectedReg) {
                    setFormData(prev => ({ ...prev, goldRate: rate }));
                }
            }
        } catch (error) {
            console.error('Error fetching metal rates:', error);
        }
    };

    const handleRegChange = (regId, selectedOption) => {
        if (!regId) {
            setSelectedReg(null);
            return;
        }
        if (selectedOption) {
            setSelectedReg(selectedOption);

            const emiAmount = Number(selectedOption.scheme.emiAmount) || 0;
            let initialWeight = 0;

            if ((selectedOption.scheme.agreement?.weightBookingApplicable || selectedOption.scheme.allowGoldWeight) && todayGoldRate > 0) {
                initialWeight = (emiAmount / todayGoldRate).toFixed(3);
            }

            setFormData({
                ...formData,
                registrationId: regId,
                amount: emiAmount,
                goldRate: todayGoldRate,
                goldWeight: initialWeight
            });

            // Initialize payments with the EMI amount
            setPayments([{ mode: 'CASH', amount: emiAmount, reference: '', bankId: '' }]);
        }
    };

    const addPayment = () => {
        setPayments([...payments, { mode: 'CASH', amount: 0, reference: '', bankId: '' }]);
    };

    const removePayment = (index) => {
        setPayments(payments.filter((_, i) => i !== index));
    };

    const updatePayment = (index, field, value) => {
        const newPayments = [...payments];
        newPayments[index][field] = value;
        setPayments(newPayments);
    };

    const totalReceived = payments.reduce((sum, p) => sum + parseFloat(p.amount || 0), 0);
    const balanceRemaining = Math.max(0, formData.amount - totalReceived);

    const handleAmountChange = (e) => {
        const amount = e.target.value;
        let weight = formData.goldWeight;

        if ((selectedReg?.scheme?.agreement?.weightBookingApplicable || selectedReg?.scheme?.allowGoldWeight) && Number(formData.goldRate) > 0) {
            weight = (Number(amount) / Number(formData.goldRate)).toFixed(3);
        }

        setFormData({
            ...formData,
            amount: amount,
            goldWeight: weight
        });
    };

    const handleRateChange = (e) => {
        const rate = e.target.value;
        let weight = formData.goldWeight;

        if ((selectedReg?.scheme?.agreement?.weightBookingApplicable || selectedReg?.scheme?.allowGoldWeight) && Number(rate) > 0) {
            weight = (Number(formData.amount) / Number(rate)).toFixed(3);
        }

        setFormData({
            ...formData,
            goldRate: rate,
            goldWeight: weight
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        const loadingToast = toast.loading('Recording payment...');

        // Transform data for backend (supports split payments)
        const payload = {
            registrationId: formData.registrationId,
            goldWeight: formData.goldWeight,
            goldRate: formData.goldRate,
            remarks: formData.remarks,
            payments: payments.filter(p => parseFloat(p.amount) > 0).map(p => ({
                amount: parseFloat(p.amount),
                mode: p.mode,
                reference: p.reference,
                bankId: p.bankId
            }))
        };

        if (payload.payments.length === 0) {
            toast.error('At least one payment amount is required', { id: loadingToast });
            setLoading(false);
            return;
        }

        try {
            const res = await api.post('/schemes/registrations/emi', payload);
            setSuccessData(res.data);
            toast.success('Payment received successfully!', { id: loadingToast });
            setSelectedReg(null);
            setFormData({
                registrationId: null,
                amount: 0,
                goldWeight: 0,
                goldRate: 0,
                remarks: ''
            });
            setPayments([{ mode: 'CASH', amount: 0, reference: '', bankId: '' }]);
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
                            <button
                                onClick={() => setShowPrint(true)}
                                className="px-10 py-4 bg-slate-100 text-slate-600 font-black rounded-2xl hover:bg-slate-200 transition-all uppercase text-xs tracking-widest flex items-center gap-2"
                            >
                                <FiPrinter size={16} /> Print Slip
                            </button>
                        </div>

                        {showPrint && (
                            <SchemeEMIPrint
                                data={successData}
                                onClose={() => setShowPrint(false)}
                            />
                        )}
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
                                            apiEndpoint="/schemes/registrations?status=ACTIVE"
                                            value={formData.registrationId}
                                            onChange={handleRegChange}
                                            labelField="accountNumber"
                                            valueField="id"
                                            subLabelField={["customer.name", "customer.phone"]}
                                            searchParam="search"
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
                                                            onChange={handleAmountChange}
                                                            className={`w-full pl-10 pr-4 py-4 bg-slate-50 border rounded-2xl focus:outline-none focus:ring-4 transition-all font-black text-slate-700 text-2xl ${selectedReg.scheme.emiType === 'MULTIPLIER' && formData.amount % selectedReg.scheme.emiAmount !== 0 ? 'border-red-300 ring-red-500/10' : 'border-slate-200 focus:ring-primary/10 focus:border-primary/30'}`}
                                                        />
                                                    </div>
                                                    {selectedReg.scheme.emiType === 'MULTIPLIER' && (
                                                        <p className={`text-[10px] font-bold mt-1 ml-1 ${formData.amount % selectedReg.scheme.emiAmount === 0 ? 'text-primary' : 'text-red-500 animate-pulse'}`}>
                                                            Must be a multiple of ₹{Number(selectedReg.scheme.emiAmount).toLocaleString()}
                                                        </p>
                                                    )}
                                                </div>

                                                <AnimatePresence>
                                                    {(selectedReg.scheme.agreement?.weightBookingApplicable || selectedReg.scheme.allowGoldWeight) && (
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
                                                                    className="w-full px-4 py-3 bg-white border border-amber-100 rounded-xl focus:outline-none focus:ring-4 focus:ring-amber-500/20 font-bold text-amber-700 h-11"
                                                                />
                                                            </div>
                                                            <div className="space-y-2">
                                                                <label className="text-[10px] font-black text-amber-600 uppercase tracking-widest">Rate (Per Gram)</label>
                                                                <input
                                                                    type="number"
                                                                    value={formData.goldRate}
                                                                    onChange={handleRateChange}
                                                                    className="w-full px-4 py-3 bg-white border border-amber-200 rounded-xl focus:outline-none focus:ring-4 focus:ring-amber-500/20 font-bold text-amber-700 h-11"
                                                                />
                                                            </div>
                                                        </motion.div>
                                                    )}
                                                </AnimatePresence>

                                                <div className="md:col-span-2 space-y-4">
                                                    <div className="flex justify-between items-center px-1">
                                                        <label className="text-xs font-black text-slate-400 uppercase tracking-widest">Payment Split</label>
                                                        <button
                                                            type="button"
                                                            onClick={addPayment}
                                                            className="text-[10px] font-black uppercase py-1.5 px-3 bg-primary/10 text-primary rounded-xl hover:bg-primary hover:text-white transition-all flex items-center gap-1.5"
                                                        >
                                                            <FiPlus size={12} /> Add Method
                                                        </button>
                                                    </div>

                                                    <div className="space-y-4">
                                                        {payments.map((p, index) => (
                                                            <motion.div
                                                                key={index}
                                                                initial={{ opacity: 0, x: -10 }}
                                                                animate={{ opacity: 1, x: 0 }}
                                                                className="relative p-5 bg-slate-50 border border-slate-200 rounded-2xl group/pay"
                                                            >
                                                                {payments.length > 1 && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => removePayment(index)}
                                                                        className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center opacity-0 group-hover/pay:opacity-100 transition-opacity shadow-lg"
                                                                    >
                                                                        <FiTrash size={10} />
                                                                    </button>
                                                                )}

                                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                                    <div className="space-y-1.5">
                                                                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-tight ml-1">Mode</label>
                                                                        <select
                                                                            className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-4 focus:ring-primary/10 font-bold text-slate-700 h-11"
                                                                            value={p.mode}
                                                                            onChange={(e) => updatePayment(index, 'mode', e.target.value)}
                                                                        >
                                                                            <option value="CASH">CASH</option>
                                                                            <option value="CARD">CARD / POS</option>
                                                                            <option value="UPI">UPI / GPAY</option>
                                                                            <option value="BANK">BANK TRANSFER</option>
                                                                        </select>
                                                                    </div>
                                                                    <div className="space-y-1.5">
                                                                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-tight ml-1">Amount (₹)</label>
                                                                        <input
                                                                            type="number"
                                                                            value={p.amount}
                                                                            onChange={(e) => updatePayment(index, 'amount', e.target.value)}
                                                                            className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-4 focus:ring-primary/10 font-bold text-slate-700 h-11"
                                                                        />
                                                                    </div>

                                                                    {(p.mode === 'UPI' || p.mode === 'BANK' || p.mode === 'CARD') && (
                                                                        <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4">
                                                                            <div className="space-y-1.5">
                                                                                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-tight ml-1">Bank / Destination</label>
                                                                                <SearchableSelect
                                                                                    options={banks.map(b => ({ value: b.id, label: b.name }))}
                                                                                    value={p.bankId}
                                                                                    onChange={(val) => updatePayment(index, 'bankId', val)}
                                                                                    placeholder="Select Bank..."
                                                                                    className="h-11"
                                                                                />
                                                                            </div>
                                                                            <div className="space-y-1.5">
                                                                                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-tight ml-1">Ref No.</label>
                                                                                <input
                                                                                    type="text"
                                                                                    placeholder="TXN ID..."
                                                                                    value={p.reference}
                                                                                    onChange={(e) => updatePayment(index, 'reference', e.target.value)}
                                                                                    className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none font-medium h-11"
                                                                                />
                                                                            </div>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            </motion.div>
                                                        ))}
                                                    </div>

                                                    <div className="bg-white p-5 rounded-2xl flex justify-between items-center shadow-md border" style={{ borderColor: `${theme.primaryColor}30` }}>
                                                        <div>
                                                            <div className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Total Received</div>
                                                            <div className="text-xl font-black" style={{ color: theme.primaryColor }}>₹{totalReceived.toLocaleString()}</div>
                                                        </div>
                                                        <div className="text-right">
                                                            <div className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Remaining</div>
                                                            <div className={`text-xl font-black ${balanceRemaining === 0 ? 'text-green-500' : 'text-red-500'}`}>
                                                                ₹{balanceRemaining.toLocaleString()}
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <div className="space-y-3">
                                                        <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-1">Remarks</label>
                                                        <input
                                                            type="text"
                                                            placeholder="Internal notes..."
                                                            value={formData.remarks}
                                                            onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                                                            className="w-full px-5 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-primary/10 transition-all font-medium"
                                                        />
                                                    </div>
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
                                        className="text-white rounded-3xl p-8 shadow-2xl sticky top-32"
                                        style={{ backgroundColor: theme.primaryColor, boxShadow: `0 25px 50px -12px ${theme.primaryColor}33` }}
                                    >
                                        <div className="flex items-center gap-4 mb-8">
                                            <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center backdrop-blur-md overflow-hidden border border-white/10">
                                                {selectedReg.customerPhotoUrl ? (
                                                    <img
                                                        src={getServerUrl(selectedReg.customerPhotoUrl)}
                                                        alt={selectedReg.customer.name}
                                                        className="w-full h-full object-cover"
                                                        onError={(e) => { e.target.onerror = null; e.target.src = ''; }}
                                                    />
                                                ) : (
                                                    <FiUser size={32} />
                                                )}
                                            </div>
                                            <div>
                                                <h3 className="font-black text-2xl leading-tight tracking-tight">{selectedReg.customer.name}</h3>
                                                <div className="flex flex-col mt-1">
                                                    <p className="text-white/60 text-[10px] font-black uppercase tracking-widest">{selectedReg.accountNumber}</p>
                                                    <p className="text-white font-bold text-sm mt-0.5">{selectedReg.customer.phone}</p>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="space-y-6 mb-8">
                                            <div className="flex justify-between items-end border-b border-white/10 pb-4">
                                                <span className="text-white/60 text-[10px] font-black uppercase tracking-widest">Active Scheme</span>
                                                <span className="font-bold">{selectedReg.scheme.name}</span>
                                            </div>
                                            {selectedReg.scheme.agreement && (
                                                <div className="flex justify-between items-end border-b border-white/10 pb-4">
                                                    <span className="text-white/60 text-[10px] font-black uppercase tracking-widest">Agreement</span>
                                                    <span className="font-bold text-right">{selectedReg.scheme.agreement.name}</span>
                                                </div>
                                            )}
                                            <div className="flex justify-between items-end border-b border-white/10 pb-4">
                                                <span className="text-white/60 text-[10px] font-black uppercase tracking-widest">EMI Policy</span>
                                                <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${selectedReg.scheme.emiType === 'FLEXIBLE' ? 'bg-amber-400 text-amber-900' : selectedReg.scheme.emiType === 'MULTIPLIER' ? 'bg-white text-primary' : 'bg-white/20 text-white'}`}>
                                                    {selectedReg.scheme.emiType}
                                                </span>
                                            </div>
                                            <div className="flex justify-between items-end border-b border-white/10 pb-4">
                                                <span className="text-white/60 text-[10px] font-black uppercase tracking-widest">Paid / Total</span>
                                                <span className="font-black text-2xl">{(selectedReg.emis || []).length} <span className="text-sm font-medium text-white/40">/ {selectedReg.scheme.agreement?.installmentCount || selectedReg.scheme.durationMonths}</span></span>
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
