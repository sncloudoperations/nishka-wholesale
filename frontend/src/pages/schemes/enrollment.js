import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/router';
import api, { getServerUrl } from '@/lib/api';
import SearchableSelect from '@/components/SearchableSelect';
import { FiUserPlus, FiCalendar, FiArrowRight, FiArrowLeft, FiCheckCircle, FiUser, FiFileText, FiCheckSquare, FiBriefcase, FiCreditCard, FiCamera, FiImage, FiCameraOff, FiX, FiHome } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { motion, AnimatePresence } from 'framer-motion';
import Swal from 'sweetalert2';
import CustomerModal from '@/components/CustomerModal';
import { useTheme } from '@/context/ThemeContext';

export default function SchemeEnrollment() {
    const router = useRouter();
    const { id } = router.query;
    const { theme } = useTheme();
    const [schemes, setSchemes] = useState([]);
    const [salesmen, setSalesmen] = useState([]);
    const [loading, setLoading] = useState(false);
    const [currentStep, setCurrentStep] = useState(1);
    const [showCustomerModal, setShowCustomerModal] = useState(false);
    const [branches, setBranches] = useState([]);
    const [loadingBranches, setLoadingBranches] = useState(false);
    const [formData, setFormData] = useState({
        customerId: null,
        schemeId: null,
        branchId: null,
        salesmanId: null,
        startDate: new Date().toISOString().split('T')[0],
        remarks: '',
        // Nominee
        nomineeName: '',
        nomineeRelation: '',
        nomineePhone: '',
        // Guardian
        isMinor: false,
        guardianName: '',
        guardianRelation: '',
        // ID Proof
        idProofType: '',
        idProofNumber: '',
        idProofUrl: '',
        // Bank
        bankName: '',
        bankAccountNo: '',
        bankIfsc: '',
        bankBranch: '',
        customerPhotoUrl: ''
    });
    const [enrolledReg, setEnrolledReg] = useState(null);
    const [selectedCustomer, setSelectedCustomer] = useState(null);

    const [showCamera, setShowCamera] = useState(false);
    const videoRef = useRef(null);
    const canvasRef = useRef(null);

    const steps = [
        { id: 1, label: 'Details', icon: <FiUser /> },
        { id: 2, label: 'Documentation', icon: <FiFileText /> },
        { id: 3, label: 'Review', icon: <FiCheckSquare /> }
    ];

    const startCamera = async () => {
        setShowCamera(true);
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
            if (videoRef.current) {
                videoRef.current.srcObject = stream;
                videoRef.current.onloadedmetadata = () => {
                    videoRef.current.play();
                };
            }
        } catch (err) {
            console.error("Camera access error:", err);
            toast.error("Could not access camera. Please check permissions.");
            setShowCamera(false);
        }
    };

    const stopCamera = () => {
        if (videoRef.current && videoRef.current.srcObject) {
            const tracks = videoRef.current.srcObject.getTracks();
            tracks.forEach(track => track.stop());
            videoRef.current.srcObject = null;
        }
        setShowCamera(false);
    };

    const capturePhoto = () => {
        if (videoRef.current && canvasRef.current) {
            const context = canvasRef.current.getContext('2d');
            canvasRef.current.width = videoRef.current.videoWidth;
            canvasRef.current.height = videoRef.current.videoHeight;
            context.drawImage(videoRef.current, 0, 0, canvasRef.current.width, canvasRef.current.height);

            canvasRef.current.toBlob(async (blob) => {
                const file = new File([blob], "customer_photo.jpg", { type: "image/jpeg" });
                uploadFile(file, 'Customer Photo');
            }, 'image/jpeg', 0.8);

            stopCamera();
        }
    };

    const handleFileUpload = async (e, type = 'ID Proof') => {
        const file = e.target.files[0];
        if (!file) return;
        uploadFile(file, type);
    };

    const uploadFile = async (file, type = 'ID Proof') => {
        const uploadData = new FormData();
        uploadData.append('file', file);

        const loadingToast = toast.loading(`Uploading ${type}...`);
        try {
            const res = await api.post('/schemes/registrations/upload-id-proof', uploadData);
            if (type === 'Customer Photo') {
                setFormData({ ...formData, customerPhotoUrl: res.data.url });
            } else {
                setFormData({ ...formData, idProofUrl: res.data.url });
            }
            toast.success(`${type} uploaded!`, { id: loadingToast });
        } catch (error) {
            toast.error('Upload failed', { id: loadingToast });
        }
    };

    useEffect(() => {
        fetchSchemes();
        fetchSalesmen();
        fetchBranches();
        if (id) {
            fetchRegistration(id);
        }
    }, [id]);

    const handleCustomerChange = (val, opt) => {
        setFormData({ ...formData, customerId: val });
        setSelectedCustomer(opt);
    };

    const fetchRegistration = async (regId) => {
        try {
            const res = await api.get(`/schemes/registrations?id=${regId}`);
            const data = Array.isArray(res.data) ? res.data.find(r => r.id === parseInt(regId)) : res.data;
            if (data) {
                setFormData({
                    customerId: data.customerId,
                    schemeId: data.schemeId.toString(),
                    branchId: data.branchId?.toString(),
                    salesmanId: data.salesmanId?.toString(),
                    startDate: new Date(data.startDate).toISOString().split('T')[0],
                    remarks: data.remarks || '',
                    nomineeName: data.nomineeName || '',
                    nomineeRelation: data.nomineeRelation || '',
                    nomineePhone: data.nomineePhone || '',
                    isMinor: data.isMinor || false,
                    guardianName: data.guardianName || '',
                    guardianRelation: data.guardianRelation || '',
                    idProofType: data.idProofType || '',
                    idProofNumber: data.idProofNumber || '',
                    idProofUrl: data.idProofUrl || '',
                    bankName: data.bankName || '',
                    bankAccountNo: data.bankAccountNo || '',
                    bankIfsc: data.bankIfsc || '',
                    bankBranch: data.bankBranch || '',
                    customerPhotoUrl: data.customerPhotoUrl || ''
                });
                if (data.customer) {
                    setSelectedCustomer(data.customer);
                }
            }
        } catch (error) {
            console.error('Error fetching registration:', error);
            toast.error('Failed to load registration data');
        }
    };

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

    const fetchBranches = async () => {
        setLoadingBranches(true);
        try {
            const res = await api.get('/branches');
            setBranches(res.data);

            // Auto select branch if user is linked to one
            const userStr = localStorage.getItem('user');
            if (userStr) {
                const user = JSON.parse(userStr);
                if (user.branchId) {
                    setFormData(prev => ({ ...prev, branchId: user.branchId.toString() }));
                }
            }
        } catch (error) {
            console.error('Error fetching branches:', error);
            toast.error('Failed to load branches');
        } finally {
            setLoadingBranches(false);
        }
    };

    const nextStep = () => {
        if (currentStep === 1) {
            if (!formData.customerId || !formData.schemeId || !formData.branchId) {
                toast.error('Please select customer, scheme, and branch.');
                return;
            }
        }
        setCurrentStep(prev => Math.min(prev + 1, 3));
    };

    const prevStep = () => setCurrentStep(prev => Math.max(prev - 1, 1));

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        const loadingToast = toast.loading('Processing enrollment...');
        try {
            if (id) {
                await api.put(`/schemes/registrations/${id}`, formData);
                toast.success('Registration updated successfully!', { id: loadingToast });
                router.push('/schemes/closing'); // Back to management
            } else {
                const res = await api.post('/schemes/registrations/enroll', formData);
                setEnrolledReg(res.data);
                toast.success('Enrollment successful!', { id: loadingToast });
                setSelectedCustomer(null);
                setFormData({
                    customerId: null,
                    schemeId: null,
                    salesmanId: null,
                    startDate: new Date().toISOString().split('T')[0],
                    remarks: '',
                    nomineeName: '',
                    nomineeRelation: '',
                    nomineePhone: '',
                    isMinor: false,
                    guardianName: '',
                    guardianRelation: '',
                    idProofType: '',
                    idProofNumber: '',
                    idProofUrl: '',
                    bankName: '',
                    bankAccountNo: '',
                    bankIfsc: '',
                    bankBranch: ''
                });
                setCurrentStep(1);
            }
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

    const selectedScheme = schemes.find(s => s.id === parseInt(formData.schemeId));
    const selectedSalesman = salesmen.find(s => s.id === parseInt(formData.salesmanId));

    return (
        <div className="p-6 max-w-5xl mx-auto">
            <div className="mb-10 text-center">
                <h1 className="text-4xl font-black text-slate-900 tracking-tight">Scheme Enrollment</h1>
                <p className="text-slate-500 mt-2 font-medium">Register a new customer for a monthly installment scheme</p>
            </div>

            {/* Step Indicator */}
            {!enrolledReg && (
                <div className="flex items-center justify-center mb-12 relative max-w-2xl mx-auto">
                    <div className="absolute top-1/2 left-0 w-full h-0.5 bg-slate-100 -translate-y-1/2 z-0" />
                    <div className="flex justify-between w-full relative z-10">
                        {steps.map((step) => (
                            <div key={step.id} className="flex flex-col items-center group">
                                <motion.div
                                    initial={false}
                                    animate={{
                                        backgroundColor: currentStep >= step.id ? theme.primaryColor : '#ffffff',
                                        borderColor: currentStep >= step.id ? theme.primaryColor : '#e2e8f0',
                                        color: currentStep >= step.id ? '#ffffff' : '#94a3b8',
                                        scale: currentStep === step.id ? 1.2 : 1
                                    }}
                                    className={`w-12 h-12 rounded-full border-2 flex items-center justify-center text-lg transition-colors shadow-sm`}
                                >
                                    {currentStep > step.id ? <FiCheckCircle /> : step.icon}
                                </motion.div>
                                <span className={`mt-3 text-[10px] font-black uppercase tracking-widest transition-colors ${currentStep >= step.id ? 'text-slate-900' : 'text-slate-400'}`}>
                                    {step.label}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            <AnimatePresence mode='wait'>
                {enrolledReg ? (
                    <motion.div
                        key="success"
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                        className="bg-white rounded-[3rem] shadow-2xl shadow-green-900/10 border border-green-100 p-12 text-center"
                    >
                        <motion.div
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            transition={{ type: 'spring', damping: 10 }}
                            className="w-24 h-24 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-8 shadow-inner"
                        >
                            <FiCheckCircle size={48} />
                        </motion.div>
                        <h2 className="text-3xl font-black text-slate-900 mb-3">CONGRATULATIONS!</h2>
                        <p className="text-slate-500 font-medium mb-8">The enrollment process is complete. New Account Number:</p>
                        <div className="bg-slate-50 rounded-3xl p-8 mb-10 border border-slate-100">
                            <div className="text-5xl font-black tracking-[0.2em] mb-2 uppercase" style={{ color: theme.primaryColor }}>
                                {enrolledReg.accountNumber}
                            </div>
                            <div className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">Official Statement Identity</div>
                        </div>
                        <div className="grid grid-cols-2 gap-6 text-left max-w-md mx-auto p-6 bg-slate-50 rounded-[2rem] border border-slate-100 mb-10">
                            <div>
                                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Customer</p>
                                <p className="font-bold text-slate-800 text-lg">{enrolledReg.customer?.name}</p>
                            </div>
                            <div>
                                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Scheme</p>
                                <p className="font-bold text-slate-800 text-lg">{enrolledReg.scheme?.name}</p>
                            </div>
                        </div>
                        <div className="flex justify-center gap-4 flex-wrap">
                            <button
                                onClick={() => setEnrolledReg(null)}
                                className="px-8 py-5 bg-white text-slate-700 font-black rounded-3xl border-2 border-slate-200 hover:border-slate-300 hover:shadow-xl hover:-translate-y-1 transition-all uppercase tracking-widest text-sm"
                            >
                                Enroll Another
                            </button>
                            <button
                                onClick={() => router.push(`/schemes/receipt?regId=${enrolledReg.id}`)}
                                style={{ backgroundColor: theme.primaryColor, boxShadow: `0 20px 25px -5px ${theme.primaryColor}40` }}
                                className="px-8 py-5 text-white font-black rounded-3xl hover:-translate-y-1 transition-all uppercase tracking-widest text-sm flex items-center gap-2"
                            >
                                <FiCreditCard size={18} /> Make Payment
                            </button>
                        </div>
                    </motion.div>
                ) : (
                    <motion.div
                        key={currentStep}
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                        className="bg-white rounded-[2.5rem] shadow-2xl shadow-slate-200/50 border border-slate-100 overflow-hidden"
                    >
                        <div className="p-10">
                            {/* Step 1: Details */}
                            {currentStep === 1 && (
                                <div className="space-y-10 animate-in fade-in slide-in-from-right-4">
                                    {/* Branch & Scheme Selection Row */}
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 p-8 bg-slate-50/50 rounded-[2.5rem] border border-slate-100">
                                        <div className="space-y-4">
                                            <div className="flex items-center justify-between">
                                                <label className="text-xs font-black text-slate-500 uppercase tracking-widest ml-1 flex items-center gap-2">
                                                    <FiHome style={{ color: theme.primaryColor }} /> Select Branch
                                                </label>
                                            </div>
                                            <SearchableSelect
                                                options={branches.map(b => ({ value: b.id.toString(), label: b.name }))}
                                                value={formData.branchId}
                                                onChange={(val) => setFormData({ ...formData, branchId: val })}
                                                placeholder="Choose Enrollment Branch..."
                                                className="!rounded-[1.5rem] !py-2 shadow-sm focus-within:shadow-md transition-all"
                                                disabled={!!id}
                                            />
                                        </div>

                                        <div className="space-y-4">
                                            <div className="flex items-center justify-between">
                                                <label className="text-xs font-black text-slate-500 uppercase tracking-widest ml-1 flex items-center gap-2">
                                                    <FiCheckCircle style={{ color: theme.primaryColor }} /> Choose Scheme
                                                </label>
                                            </div>
                                            <SearchableSelect
                                                options={schemes.map(s => ({ value: s.id.toString(), label: s.name }))}
                                                value={formData.schemeId}
                                                onChange={(val) => setFormData({ ...formData, schemeId: val })}
                                                placeholder="Select a Scheme..."
                                                className="!rounded-[1.5rem] !py-2 shadow-sm focus-within:shadow-md transition-all"
                                                disabled={!!id}
                                            />
                                        </div>
                                    </div>

                                    {selectedScheme?.agreement && (
                                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 p-5 bg-white rounded-[2rem] border border-slate-100 shadow-sm">
                                            <div>
                                                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Agreement</p>
                                                <p className="font-black text-slate-800">{selectedScheme.agreement.name}</p>
                                            </div>
                                            <div>
                                                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Installments</p>
                                                <p className="font-black text-slate-800">{selectedScheme.agreement.installmentCount}</p>
                                            </div>
                                            <div>
                                                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Eligibility</p>
                                                <p className="font-black text-slate-800">{selectedScheme.agreement.minimumInstallments || 0} EMI min</p>
                                            </div>
                                            <div>
                                                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Weight Booking</p>
                                                <p className="font-black text-slate-800">{selectedScheme.agreement.weightBookingApplicable ? 'Applicable' : 'No'}</p>
                                            </div>
                                        </div>
                                    )}

                                    {/* Selected Scheme Details Brief */}
                                    <div className="space-y-4">
                                        <div className="flex items-center justify-between gap-3">
                                            <label className="flex items-center gap-3 text-sm font-black text-slate-800 uppercase tracking-widest">
                                                <div className="p-2 rounded-xl" style={{ backgroundColor: `${theme.primaryColor}15`, color: theme.primaryColor }}><FiUser size={18} /></div>
                                                Customer Selection
                                            </label>
                                            <button
                                                type="button"
                                                onClick={() => setShowCustomerModal(true)}
                                                className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-xl text-[10px] font-black uppercase tracking-widest text-slate-600 hover:border-primary hover:text-primary transition-all shadow-sm"
                                            >
                                                <FiUserPlus /> New Customer
                                            </button>
                                        </div>
                                        <SearchableSelect
                                            placeholder="Search Customer by Name, Phone, or ID..."
                                            apiEndpoint="/customers"
                                            value={formData.customerId}
                                            onChange={handleCustomerChange}
                                            labelField="name"
                                            valueField="id"
                                            subLabelField="phone"
                                            disabled={!!id}
                                        />

                                        {/* Customer Details Display */}
                                        <AnimatePresence>
                                            {selectedCustomer && (
                                                <motion.div
                                                    initial={{ opacity: 0, y: -10 }}
                                                    animate={{ opacity: 1, y: 0 }}
                                                    exit={{ opacity: 0, y: -10 }}
                                                    className="mt-4 p-6 bg-white rounded-[2rem] shadow-xl relative overflow-hidden group"
                                                    style={{ border: `1px solid ${theme.primaryColor}20` }}
                                                >
                                                    <div className="absolute top-0 right-0 w-32 h-32 rounded-full -translate-y-1/2 translate-x-1/2 blur-2xl transition-all" style={{ backgroundColor: `${theme.primaryColor}15` }} />
                                                    <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 gap-6">
                                                        <div className="space-y-1">
                                                            <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Full Name</p>
                                                            <p className="font-bold text-lg" style={{ color: theme.primaryColor }}>{selectedCustomer.name}</p>
                                                        </div>
                                                        <div className="space-y-1">
                                                            <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Phone Number</p>
                                                            <p className="font-bold text-lg text-slate-800">{selectedCustomer.phone || '-'}</p>
                                                        </div>
                                                        <div className="md:col-span-2 space-y-1">
                                                            <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Permanent Address</p>
                                                            <p className="font-medium text-sm text-slate-600">
                                                                {[
                                                                    selectedCustomer.address,
                                                                    selectedCustomer.city,
                                                                    selectedCustomer.state,
                                                                    selectedCustomer.pincode
                                                                ].filter(Boolean).join(', ') || 'Address details not provided'}
                                                            </p>
                                                        </div>
                                                    </div>
                                                </motion.div>
                                            )}
                                        </AnimatePresence>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                                        <div className="space-y-4">
                                            <label className="flex items-center gap-3 text-sm font-black text-slate-800 uppercase tracking-widest">
                                                <div className="p-2 bg-purple-50 text-purple-600 rounded-xl"><FiUser size={18} /></div>
                                                Assign Salesman
                                            </label>
                                            <SearchableSelect
                                                placeholder="Select Salesman..."
                                                options={salesmen.map(s => ({ label: s.name, value: s.id }))}
                                                value={formData.salesmanId}
                                                onChange={(val) => setFormData({ ...formData, salesmanId: val })}
                                            />
                                        </div>
                                        <div className="space-y-4">
                                            <label className="flex items-center gap-3 text-sm font-black text-slate-800 uppercase tracking-widest">
                                                <div className="p-2 bg-green-50 text-green-600 rounded-xl"><FiCalendar size={18} /></div>
                                                Start Date
                                            </label>
                                            <input
                                                type="date"
                                                required
                                                className="w-full px-6 py-4 bg-slate-50 border border-slate-200 rounded-[1.5rem] focus:outline-none focus:ring-4 focus:ring-primary/10 transition-all font-bold text-slate-700"
                                                value={formData.startDate}
                                                onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                                            />
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Step 2: Documentation */}
                            {currentStep === 2 && (
                                <div className="space-y-12 animate-in fade-in slide-in-from-right-4">
                                    {/* Nominee */}
                                    <div className="space-y-6">
                                        <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest flex items-center gap-3">
                                            <div className="w-1.5 h-8 rounded-full shadow-[0_0_15px_rgba(30,41,59,0.3)]" style={{ backgroundColor: theme.primaryColor }} />
                                            Nominee Information
                                        </h3>
                                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                            <div className="space-y-2">
                                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider ml-1">Full Name</label>
                                                <input
                                                    type="text"
                                                    value={formData.nomineeName}
                                                    onChange={(e) => setFormData({ ...formData, nomineeName: e.target.value })}
                                                    className="w-full px-5 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:border-primary/30 font-bold text-slate-700 transition-all"
                                                    placeholder="As per ID Proof"
                                                />
                                            </div>
                                            <div className="space-y-2">
                                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider ml-1">Relationship</label>
                                                <input
                                                    type="text"
                                                    value={formData.nomineeRelation}
                                                    onChange={(e) => setFormData({ ...formData, nomineeRelation: e.target.value })}
                                                    className="w-full px-5 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:border-primary/30 font-bold text-slate-700 transition-all"
                                                    placeholder="Spouse, Child, Parent..."
                                                />
                                            </div>
                                            <div className="space-y-2">
                                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider ml-1">Contact Phone</label>
                                                <input
                                                    type="text"
                                                    value={formData.nomineePhone}
                                                    onChange={(e) => setFormData({ ...formData, nomineePhone: e.target.value })}
                                                    className="w-full px-5 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:border-primary/30 font-bold text-slate-700 transition-all"
                                                    placeholder="+91"
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    {/* Guardian & Minor Toggle */}
                                    <div className="space-y-6 bg-amber-50/20 p-8 rounded-[2rem] border border-amber-100/50">
                                        <div className="flex items-center justify-between">
                                            <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest flex items-center gap-3">
                                                <div className="w-1.5 h-8 bg-amber-500 rounded-full" />
                                                Guardian Details
                                            </h3>
                                            <label className="flex items-center gap-3 cursor-pointer bg-white px-5 py-3 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-all">
                                                <input
                                                    type="checkbox"
                                                    checked={formData.isMinor}
                                                    onChange={(e) => setFormData({ ...formData, isMinor: e.target.checked })}
                                                    className="w-5 h-5 rounded-lg border-slate-300 focus:ring-primary cursor-pointer"
                                                    style={{ color: theme.primaryColor }}
                                                />
                                                <span className="text-xs font-black text-slate-700 uppercase tracking-wider">Nominee is Minor</span>
                                            </label>
                                        </div>

                                        <AnimatePresence>
                                            {formData.isMinor && (
                                                <motion.div
                                                    initial={{ height: 0, opacity: 0 }}
                                                    animate={{ height: 'auto', opacity: 1 }}
                                                    exit={{ height: 0, opacity: 0 }}
                                                    className="overflow-hidden"
                                                >
                                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
                                                        <div className="space-y-2">
                                                            <label className="text-[10px] font-black text-amber-600 uppercase tracking-wider ml-1">Guardian Name</label>
                                                            <input
                                                                type="text"
                                                                value={formData.guardianName}
                                                                onChange={(e) => setFormData({ ...formData, guardianName: e.target.value })}
                                                                className="w-full px-5 py-4 bg-white border border-amber-200 rounded-2xl focus:outline-none focus:border-amber-400 font-bold text-slate-700 transition-all"
                                                                placeholder="Legal Guardian Name"
                                                            />
                                                        </div>
                                                        <div className="space-y-2">
                                                            <label className="text-[10px] font-black text-amber-600 uppercase tracking-wider ml-1">Guardian Relation</label>
                                                            <input
                                                                type="text"
                                                                value={formData.guardianRelation}
                                                                onChange={(e) => setFormData({ ...formData, guardianRelation: e.target.value })}
                                                                className="w-full px-5 py-4 bg-white border border-amber-200 rounded-2xl focus:outline-none focus:border-amber-400 font-bold text-slate-700 transition-all"
                                                            />
                                                        </div>
                                                    </div>
                                                </motion.div>
                                            )}
                                        </AnimatePresence>
                                    </div>

                                    {/* Customer Photo Upload Section */}
                                    <div className="space-y-6">
                                        <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest flex items-center gap-3">
                                            <div className="w-1.5 h-8 bg-blue-500 rounded-full" />
                                            Customer Digital Profile
                                        </h3>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                            <div className="relative group">
                                                {showCamera ? (
                                                    <div className="relative w-full aspect-square bg-black rounded-[2rem] overflow-hidden border-4 border-slate-900 shadow-2xl">
                                                        <video ref={videoRef} className="w-full h-full object-cover rounded-[1.8rem]" autoPlay playsInline muted />
                                                        <div className="absolute bottom-6 left-0 w-full flex justify-center gap-4 px-6 z-20">
                                                            <button
                                                                type="button"
                                                                onClick={capturePhoto}
                                                                className="w-16 h-16 bg-white rounded-full flex items-center justify-center shadow-2xl text-slate-900 hover:scale-110 active:scale-90 transition-all border-4 border-slate-900"
                                                            >
                                                                <div className="w-10 h-10 border-2 border-slate-300 rounded-full flex items-center justify-center">
                                                                    <div className="w-6 h-6 bg-red-500 rounded-full shadow-inner" />
                                                                </div>
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={stopCamera}
                                                                className="w-16 h-16 bg-slate-800 text-white rounded-full flex items-center justify-center shadow-2xl hover:bg-slate-700 transition-all border-4 border-slate-900"
                                                            >
                                                                <FiCameraOff size={24} />
                                                            </button>
                                                        </div>
                                                        <div className="absolute top-4 right-4 z-20">
                                                            <div className="px-3 py-1 bg-red-500 text-white text-[9px] font-black uppercase rounded-full animate-pulse shadow-lg flex items-center gap-2">
                                                                <div className="w-1.5 h-1.5 bg-white rounded-full" /> Live Preview
                                                            </div>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <div className="flex flex-col gap-4">
                                                        <div className={`w-full aspect-square rounded-[2rem] border-2 border-dashed flex flex-col items-center justify-center transition-all overflow-hidden relative ${formData.customerPhotoUrl ? 'border-green-200 bg-green-50 shadow-inner' : 'border-slate-200 bg-slate-50'}`}>
                                                            {formData.customerPhotoUrl ? (
                                                                <>
                                                                    <img src={getServerUrl(formData.customerPhotoUrl)} className="w-full h-full object-cover" alt="Customer" />
                                                                    <div className="absolute top-4 right-4 flex gap-2">
                                                                        <button
                                                                            onClick={() => setFormData({ ...formData, customerPhotoUrl: '' })}
                                                                            className="p-2 bg-white/90 backdrop-blur-sm text-red-500 rounded-xl shadow-lg border border-red-50 hover:bg-red-50 transition-colors"
                                                                        >
                                                                            <FiX size={16} />
                                                                        </button>
                                                                    </div>
                                                                    <div className="absolute bottom-4 left-4 right-4 px-4 py-2 bg-white/90 backdrop-blur-sm border border-green-100 rounded-2xl flex items-center justify-center gap-2">
                                                                        <FiCheckCircle className="text-green-600" size={14} />
                                                                        <span className="text-[10px] font-black text-green-700 uppercase tracking-widest">Digital Photo Secured</span>
                                                                    </div>
                                                                </>
                                                            ) : (
                                                                <div className="text-center p-8">
                                                                    <div className="w-16 h-16 bg-white rounded-3xl shadow-sm border border-slate-100 flex items-center justify-center mx-auto mb-4 text-slate-400">
                                                                        <FiUser size={32} />
                                                                    </div>
                                                                    <p className="text-xs font-black text-slate-800 uppercase tracking-widest">No Portrait Yet</p>
                                                                    <p className="text-[10px] text-slate-400 mt-1 uppercase font-bold">Capture or upload to continue</p>
                                                                </div>
                                                            )}
                                                        </div>
                                                        <div className="grid grid-cols-2 gap-3">
                                                            <button
                                                                type="button"
                                                                onClick={startCamera}
                                                                className="flex items-center justify-center gap-2 py-4 bg-slate-900 text-white rounded-[1.25rem] text-[10px] font-black uppercase tracking-widest shadow-lg shadow-slate-900/10 hover:-translate-y-1 transition-all"
                                                            >
                                                                <FiCamera size={16} /> Use Camera
                                                            </button>
                                                            <div className="relative">
                                                                <input type="file" id="customerPhotoUpload" onChange={(e) => handleFileUpload(e, 'Customer Photo')} className="hidden" accept="image/*" />
                                                                <label
                                                                    htmlFor="customerPhotoUpload"
                                                                    className="flex items-center justify-center gap-2 py-4 bg-white border border-slate-200 text-slate-600 rounded-[1.25rem] text-[10px] font-black uppercase tracking-widest cursor-pointer hover:bg-slate-50 transition-all shadow-sm"
                                                                >
                                                                    <FiImage size={16} /> File Upload
                                                                </label>
                                                            </div>
                                                        </div>
                                                    </div>
                                                )}
                                                <canvas ref={canvasRef} className="hidden" />
                                            </div>
                                            <div className="bg-slate-50/50 rounded-[2rem] border border-slate-200/50 p-8 flex flex-col justify-center">
                                                <div className="space-y-4">
                                                    <div className="flex items-start gap-4">
                                                        <div className="w-10 h-10 rounded-xl border border-slate-200 bg-white flex items-center justify-center text-primary shrink-0 shadow-sm">
                                                            <FiCheckCircle size={18} style={{ color: theme.primaryColor }} />
                                                        </div>
                                                        <div>
                                                            <p className="text-[10px] font-black text-slate-800 uppercase tracking-widest">Official Portrait</p>
                                                            <p className="text-[10px] text-slate-500 font-medium leading-relaxed mt-1">Take a clear photo of the customer for scheme passbook and digital identity verification.</p>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-start gap-4">
                                                        <div className="w-10 h-10 rounded-xl border border-slate-200 bg-white flex items-center justify-center text-primary shrink-0 shadow-sm">
                                                            <FiCheckCircle size={18} style={{ color: theme.primaryColor }} />
                                                        </div>
                                                        <div>
                                                            <p className="text-[10px] font-black text-slate-800 uppercase tracking-widest">Instant Sync</p>
                                                            <p className="text-[10px] text-slate-500 font-medium leading-relaxed mt-1">Photos are instantly encrypted and synced with the customer's master profile.</p>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* ID Proof & Bank */}
                                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
                                        <div className="space-y-6">
                                            <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest flex items-center gap-3">
                                                <div className="w-1.5 h-8 bg-purple-500 rounded-full" />
                                                Identity Verification
                                            </h3>
                                            <div className="grid grid-cols-2 gap-4">
                                                <div className="space-y-2">
                                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider ml-1">ID Type</label>
                                                    <select
                                                        value={formData.idProofType}
                                                        onChange={(e) => setFormData({ ...formData, idProofType: e.target.value })}
                                                        className="w-full px-4 py-4 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-slate-700"
                                                    >
                                                        <option value="">Select</option>
                                                        <option value="AADHAAR">Aadhaar</option>
                                                        <option value="PAN">PAN Card</option>
                                                        <option value="VOTER">Voter ID</option>
                                                        <option value="DRIVING">Driving</option>
                                                    </select>
                                                </div>
                                                <div className="space-y-2">
                                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider ml-1">ID Number</label>
                                                    <input
                                                        type="text"
                                                        value={formData.idProofNumber}
                                                        onChange={(e) => setFormData({ ...formData, idProofNumber: e.target.value })}
                                                        className="w-full px-4 py-4 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-slate-700"
                                                        placeholder="XXXX-XXXX-XXXX"
                                                    />
                                                </div>
                                            </div>
                                            <div className="relative">
                                                <input type="file" id="idProofUpload" onChange={handleFileUpload} className="hidden" accept="image/*" />
                                                <label
                                                    htmlFor="idProofUpload"
                                                    className={`w-full flex flex-col items-center justify-center p-8 rounded-[2rem] border-2 border-dashed transition-all cursor-pointer group ${formData.idProofUrl ? 'bg-green-50 border-green-200' : 'bg-slate-50 border-slate-200 hover:border-primary hover:bg-slate-100'}`}
                                                >
                                                    {formData.idProofUrl ? (
                                                        <>
                                                            <div className="w-12 h-12 bg-green-200 text-green-600 rounded-full flex items-center justify-center mb-3">
                                                                <FiCheckCircle size={24} />
                                                            </div>
                                                            <span className="text-xs font-black text-green-700 uppercase tracking-widest">Document Secured</span>
                                                            <span className="text-[9px] text-green-500 mt-1 uppercase font-bold">Image Verified & Ready</span>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <FiFileText size={32} className="text-slate-300 group-hover:text-primary mb-3" />
                                                            <span className="text-xs font-bold text-slate-500 group-hover:text-primary uppercase tracking-widest">Upload ID Document</span>
                                                            <span className="text-[9px] text-slate-400 mt-1 uppercase">JPG, PNG up to 5MB</span>
                                                        </>
                                                    )}
                                                </label>
                                            </div>
                                        </div>

                                        <div className="space-y-6">
                                            <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest flex items-center gap-3">
                                                <div className="w-1.5 h-8 bg-green-500 rounded-full" />
                                                Bank Settlement Details
                                            </h3>
                                            <div className="grid grid-cols-2 gap-4">
                                                <div className="space-y-2">
                                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider ml-1">Bank Name</label>
                                                    <input
                                                        type="text"
                                                        value={formData.bankName}
                                                        onChange={(e) => setFormData({ ...formData, bankName: e.target.value })}
                                                        className="w-full px-4 py-4 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-slate-700"
                                                    />
                                                </div>
                                                <div className="space-y-2">
                                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider ml-1">Account No</label>
                                                    <input
                                                        type="text"
                                                        value={formData.bankAccountNo}
                                                        onChange={(e) => setFormData({ ...formData, bankAccountNo: e.target.value })}
                                                        className="w-full px-4 py-4 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-slate-700"
                                                    />
                                                </div>
                                                <div className="space-y-2">
                                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider ml-1">IFSC Code</label>
                                                    <input
                                                        type="text"
                                                        value={formData.bankIfsc}
                                                        onChange={(e) => setFormData({ ...formData, bankIfsc: e.target.value })}
                                                        className="w-full px-4 py-4 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-slate-700 uppercase"
                                                    />
                                                </div>
                                                <div className="space-y-2">
                                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider ml-1">Branch</label>
                                                    <input
                                                        type="text"
                                                        value={formData.bankBranch}
                                                        onChange={(e) => setFormData({ ...formData, bankBranch: e.target.value })}
                                                        className="w-full px-4 py-4 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-slate-700"
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Step 3: Review */}
                            {currentStep === 3 && (
                                <div className="space-y-10 animate-in fade-in slide-in-from-right-4">
                                    <div className="bg-white rounded-[2.5rem] p-10 shadow-2xl relative overflow-hidden" style={{ border: `1px solid ${theme.primaryColor}20` }}>
                                        <div className="absolute top-0 right-0 w-64 h-64 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl" style={{ backgroundColor: `${theme.primaryColor}10` }} />
                                        <div className="relative z-10 flex flex-col md:flex-row justify-between gap-10">
                                            <div className="flex flex-col md:flex-row gap-10 items-center md:items-start text-center md:text-left">
                                                {formData.customerPhotoUrl && (
                                                    <div className="w-24 h-24 rounded-full border-4 overflow-hidden shadow-2xl shrink-0" style={{ borderColor: `${theme.primaryColor}30` }}>
                                                        <img src={getServerUrl(formData.customerPhotoUrl)} className="w-full h-full object-cover" alt="Customer Profile" />
                                                    </div>
                                                )}
                                                <div className="space-y-6">
                                                    <div>
                                                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-2">Selected Scheme</p>
                                                        <h4 className="text-3xl font-black" style={{ color: theme.primaryColor }}>{selectedScheme?.name || 'Error'}</h4>
                                                        <div className="inline-flex mt-2 px-4 py-1.5 rounded-full border" style={{ backgroundColor: `${theme.primaryColor}10`, borderColor: `${theme.primaryColor}30` }}>
                                                            <span className="text-xs font-black uppercase tracking-widest italic" style={{ color: theme.primaryColor }}>{selectedScheme?.durationMonths} Months Duration</span>
                                                        </div>
                                                    </div>
                                                    <div className="grid grid-cols-2 gap-10">
                                                        <div>
                                                            <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1">Monthly EMI</p>
                                                            <p className="text-2xl font-black text-slate-800">₹{selectedScheme?.emiAmount?.toLocaleString()}</p>
                                                        </div>
                                                        <div>
                                                            <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1">Start Date</p>
                                                            <p className="text-2xl font-black text-slate-800">{new Date(formData.startDate).toLocaleDateString()}</p>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="md:w-px h-auto bg-slate-200" />
                                            <div className="space-y-6">
                                                <div>
                                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-2">Sales Agent</p>
                                                    <p className="text-xl font-black text-slate-800">{selectedSalesman?.name || 'Not Selected'}</p>
                                                </div>
                                                <div className="p-5 rounded-[1.5rem] border" style={{ backgroundColor: `${theme.primaryColor}05`, borderColor: `${theme.primaryColor}20` }}>
                                                    <div className="flex items-center gap-3" style={{ color: theme.primaryColor }}>
                                                        <FiCheckCircle />
                                                        <span className="text-xs font-black uppercase tracking-widest">Pricing Policy Applied</span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                        <div className="bg-slate-50 rounded-[2rem] p-8 space-y-6 border border-slate-100">
                                            <h5 className="text-[11px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-200 pb-3 flex items-center gap-2">
                                                <FiUser style={{ color: theme.primaryColor }} /> Enrollment Details
                                            </h5>
                                            <div className="grid grid-cols-2 gap-y-6">
                                                <div>
                                                    <p className="text-[9px] font-black text-slate-400 uppercase mb-1">Nominee</p>
                                                    <p className="font-bold text-slate-800">{formData.nomineeName || '-'}</p>
                                                </div>
                                                <div>
                                                    <p className="text-[9px] font-black text-slate-400 uppercase mb-1">Relation</p>
                                                    <p className="font-bold text-slate-800">{formData.nomineeRelation || '-'}</p>
                                                </div>
                                                {formData.isMinor && (
                                                    <div className="col-span-2 p-4 bg-amber-50 rounded-2xl border border-amber-100">
                                                        <p className="text-[9px] font-black text-amber-600 uppercase mb-1">Guardian ({formData.guardianRelation})</p>
                                                        <p className="font-bold text-slate-800">{formData.guardianName}</p>
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        <div className="bg-slate-50 rounded-[2rem] p-8 space-y-6 border border-slate-100">
                                            <h5 className="text-[11px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-200 pb-3 flex items-center gap-2">
                                                <FiCreditCard style={{ color: theme.primaryColor }} /> Verification & Bank
                                            </h5>
                                            <div className="grid grid-cols-2 gap-y-6">
                                                <div>
                                                    <p className="text-[9px] font-black text-slate-400 uppercase mb-1">ID Type</p>
                                                    <p className="font-bold text-slate-800">{formData.idProofType} ({formData.idProofNumber})</p>
                                                </div>
                                                <div>
                                                    <p className="text-[9px] font-black text-slate-400 uppercase mb-1">Document Status</p>
                                                    <div className="flex items-center gap-1 text-green-600 font-black text-xs">
                                                        <FiCheckCircle /> SECURED
                                                    </div>
                                                </div>
                                                <div className="col-span-2">
                                                    <p className="text-[9px] font-black text-slate-400 uppercase mb-1">Bank Account</p>
                                                    <p className="font-bold text-slate-800">{formData.bankName} - {formData.bankAccountNo}</p>
                                                    <p className="text-[10px] text-slate-500 font-bold uppercase">{formData.bankIfsc}</p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="p-8 rounded-[2.5rem] border-2 border-dashed text-center" style={{ backgroundColor: `${theme.primaryColor}05`, borderColor: `${theme.primaryColor}10` }}>
                                        <p className="text-xs font-black uppercase tracking-[0.2em]" style={{ color: theme.primaryColor }}>Final Verification Required</p>
                                        <p className="text-slate-500 text-[10px] mt-1 font-bold">Please ensure all details match the physical documents provided by the customer.</p>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Navigation Footer */}
                        <div className="p-8 bg-slate-50 border-t border-slate-100 flex justify-between items-center">
                            <button
                                type="button"
                                onClick={prevStep}
                                disabled={currentStep === 1 || loading}
                                className={`flex items-center gap-2 px-8 py-4 text-slate-500 font-black rounded-2xl hover:bg-slate-200 transition-all uppercase text-xs tracking-widest disabled:opacity-0`}
                            >
                                <FiArrowLeft /> Back
                            </button>

                            {currentStep < 3 ? (
                                <button
                                    type="button"
                                    onClick={nextStep}
                                    className="flex items-center gap-2 px-12 py-4 bg-slate-900 text-white font-black rounded-2xl shadow-xl shadow-slate-900/20 hover:shadow-2xl hover:scale-[1.02] active:scale-[0.98] transition-all uppercase text-xs tracking-widest group"
                                >
                                    Continue <FiArrowRight className="ml-2 group-hover:translate-x-1 transition-transform" />
                                </button>
                            ) : (
                                <button
                                    onClick={handleSubmit}
                                    disabled={loading}
                                    style={{ backgroundColor: theme.primaryColor, boxShadow: `0 20px 25px -5px ${theme.primaryColor}30` }}
                                    className={`flex items-center gap-2 px-12 py-4 text-white font-black rounded-2xl transition-all uppercase text-xs tracking-widest disabled:opacity-50`}
                                >
                                    {loading ? 'Processing...' : (
                                        <>
                                            Complete Registration <FiCheckCircle className="ml-2" />
                                        </>
                                    )}
                                </button>
                            )}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
            <CustomerModal
                isOpen={showCustomerModal}
                onClose={() => setShowCustomerModal(false)}
                onSuccess={(newCustomer) => {
                    setFormData({ ...formData, customerId: newCustomer.id });
                    setShowCustomerModal(false);
                }}
            />
        </div>
    );
}
