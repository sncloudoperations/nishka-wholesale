import { useState, useEffect } from 'react';
import api from '@/lib/api';
import SearchableSelect from '@/components/SearchableSelect';
import { FiUserPlus, FiCalendar, FiArrowRight, FiCheckCircle } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { motion, AnimatePresence } from 'framer-motion';
import Swal from 'sweetalert2';

export default function SchemeEnrollment() {
    const [schemes, setSchemes] = useState([]);
    const [salesmen, setSalesmen] = useState([]);
    const [loading, setLoading] = useState(false);
    const [formData, setFormData] = useState({
        customerId: null,
        schemeId: null,
        salesmanId: null,
        startDate: new Date().toISOString().split('T')[0],
        remarks: ''
    });
    const [enrolledReg, setEnrolledReg] = useState(null);

    useEffect(() => {
        fetchSchemes();
        fetchSalesmen();
    }, []);

    const fetchSchemes = async () => {
        try {
            const res = await api.get('/schemes/master');
            setSchemes(res.data.filter(s => s.isActive));
        } catch (error) {
            console.error('Error fetching schemes:', error);
        }
    };

    const fetchSalesmen = async () => {
        try {
            const res = await api.get('/users?role=salesman');
            setSalesmen(res.data);
        } catch (error) {
            console.error('Error fetching salesmen:', error);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.customerId || !formData.schemeId) {
            toast.error('Please select both a customer and a scheme.');
            return;
        }
        setLoading(true);
        const loadingToast = toast.loading('Processing enrollment...');
        try {
            const res = await api.post('/schemes/registrations/enroll', formData);
            setEnrolledReg(res.data);
            toast.success('Enrollment successful!', { id: loadingToast });
            setFormData({
                customerId: null,
                schemeId: null,
                salesmanId: null,
                startDate: new Date().toISOString().split('T')[0],
                remarks: ''
            });
        } catch (error) {
            const msg = error.response?.data?.error || 'Error enrolling customer';
            toast.error(msg, { id: loadingToast });
            if (msg.includes('Prisma') || error.response?.status === 500) {
                Swal.fire({
                    icon: 'error',
                    title: 'System Update Required',
                    text: 'The scheme rules were updated. Please ask the developer to restart the backend server to sync changes.',
                    confirmButtonColor: '#0f172a'
                });
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="p-6 max-w-4xl mx-auto">
            <div className="mb-8">
                <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Scheme Enrollment</h1>
                <p className="text-slate-500 mt-2">Register a new customer for a monthly installment scheme</p>
            </div>

            <AnimatePresence mode='wait'>
                {enrolledReg ? (
                    <motion.div
                        key="success"
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                        className="bg-white rounded-3xl shadow-xl shadow-green-900/5 border border-green-100 p-8 text-center"
                    >
                        <div className="w-20 h-20 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-6">
                            <FiCheckCircle size={40} />
                        </div>
                        <h2 className="text-2xl font-bold text-slate-800 mb-2">Enrollment Successful!</h2>
                        <p className="text-slate-500 mb-6">Customer has been registered with account number:</p>
                        <div className="text-4xl font-black text-primary tracking-widest mb-8">
                            {enrolledReg.accountNumber}
                        </div>
                        <div className="grid grid-cols-2 gap-4 text-left max-w-sm mx-auto p-4 bg-slate-50 rounded-2xl mb-8">
                            <div>
                                <p className="text-[10px] font-bold text-slate-400 uppercase">Customer</p>
                                <p className="font-bold text-slate-700">{enrolledReg.customer?.name}</p>
                            </div>
                            <div>
                                <p className="text-[10px] font-bold text-slate-400 uppercase">Scheme</p>
                                <p className="font-bold text-slate-700">{enrolledReg.scheme?.name}</p>
                            </div>
                        </div>
                        <button
                            onClick={() => setEnrolledReg(null)}
                            className="px-8 py-3 bg-primary text-white font-bold rounded-2xl hover:shadow-lg transition-all"
                        >
                            Enroll Another Customer
                        </button>
                    </motion.div>
                ) : (
                    <motion.form
                        key="form"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        onSubmit={handleSubmit}
                        className="bg-white rounded-3xl shadow-xl shadow-slate-200/50 border border-slate-100 overflow-hidden transition-all hover:shadow-2xl"
                    >
                        <div className="p-8 space-y-8">
                            {/* Customer Selection */}
                            <div className="space-y-3">
                                <label className="flex items-center gap-2 text-sm font-bold text-slate-700 uppercase tracking-wider">
                                    <div className="p-1 px-2.5 bg-blue-50 text-blue-600 rounded-lg">1</div>
                                    Customer Details
                                </label>
                                <SearchableSelect
                                    placeholder="Search Customer by Name, Phone, or ID..."
                                    apiEndpoint="/customers"
                                    value={formData.customerId}
                                    onChange={(val) => setFormData({ ...formData, customerId: val })}
                                    labelField="name"
                                    valueField="id"
                                    subLabelField="phone"
                                />
                            </div>

                            {/* Scheme Selection */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                <div className="space-y-3">
                                    <label className="flex items-center gap-2 text-sm font-bold text-slate-700 uppercase tracking-wider">
                                        <div className="p-1 px-2.5 bg-amber-50 text-amber-600 rounded-lg">2</div>
                                        Choose Scheme
                                    </label>
                                    <select
                                        required
                                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-primary/10 transition-all font-medium text-slate-700"
                                        value={formData.schemeId || ''}
                                        onChange={(e) => setFormData({ ...formData, schemeId: e.target.value })}
                                    >
                                        <option value="">Select a Scheme</option>
                                        {schemes.map(s => (
                                            <option key={s.id} value={s.id}>{s.name} (₹{s.emiAmount})</option>
                                        ))}
                                    </select>
                                </div>

                                <div className="space-y-3">
                                    <label className="flex items-center gap-2 text-sm font-bold text-slate-700 uppercase tracking-wider">
                                        <div className="p-1 px-2.5 bg-purple-50 text-purple-600 rounded-lg">3</div>
                                        Salesman
                                    </label>
                                    <select
                                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-primary/10 transition-all font-medium text-slate-700"
                                        value={formData.salesmanId || ''}
                                        onChange={(e) => setFormData({ ...formData, salesmanId: e.target.value })}
                                    >
                                        <option value="">Select Salesman</option>
                                        {salesmen.map(s => (
                                            <option key={s.id} value={s.id}>{s.name}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            {/* Registration Details */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                <div className="space-y-3">
                                    <label className="flex items-center gap-2 text-sm font-bold text-slate-700 uppercase tracking-wider">
                                        <FiCalendar className="text-slate-400" />
                                        Starting Date
                                    </label>
                                    <input
                                        type="date"
                                        required
                                        value={formData.startDate}
                                        onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-primary/10 transition-all font-medium text-slate-700"
                                    />
                                </div>
                                <div className="space-y-3">
                                    <label className="flex items-center gap-2 text-sm font-bold text-slate-700 uppercase tracking-wider">
                                        Remarks
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.remarks}
                                        onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                                        placeholder="Any additional notes..."
                                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-primary/10 transition-all font-medium text-slate-700"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="p-8 bg-slate-50 border-t border-slate-100 flex justify-end">
                            <button
                                type="submit"
                                disabled={loading}
                                className={`flex items-center gap-2 px-10 py-4 bg-primary text-white font-black rounded-2xl shadow-xl shadow-primary/20 hover:shadow-2xl hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed`}
                            >
                                {loading ? 'Enrolling...' : (
                                    <>
                                        Complete Enrollment <FiArrowRight className="ml-2" />
                                    </>
                                )}
                            </button>
                        </div>
                    </motion.form>
                )}
            </AnimatePresence>
        </div>
    );
}
