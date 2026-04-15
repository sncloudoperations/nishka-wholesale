import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { FiPlus, FiEdit2, FiTrash2, FiSave, FiX, FiCheck, FiSearch } from 'react-icons/fi';
import { motion, AnimatePresence } from 'framer-motion';
import SearchableSelect from '@/components/SearchableSelect';
import Swal from 'sweetalert2';
import toast from 'react-hot-toast';
import { useTheme } from '@/context/ThemeContext';

export default function SchemeMaster() {
    const { theme } = useTheme();
    const [schemes, setSchemes] = useState([]);
    const [branches, setBranches] = useState([]);
    const [agreements, setAgreements] = useState([]);
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingScheme, setEditingScheme] = useState(null);
    const [currentStep, setCurrentStep] = useState(1);
    const [filters, setFilters] = useState({
        search: '',
        branchId: '',
        status: 'ALL'
    });
    const [formData, setFormData] = useState({
        name: '',
        description: '',
        durationMonths: 12,
        emiType: 'FIXED',
        emiAmount: 0,
        bonusType: 'PERCENTAGE',
        bonusValue: 0,
        agreementId: '',
        allowGoldWeight: false,
        isActive: true,
        // Application Number Config
        appNumberPrefix: '',
        appNumberStarting: 1,
        includeFYInAppNumber: true,
        // EMI Receipt Config
        emiReceiptPrefix: '',
        emiReceiptStarting: 1,
        includeFYInEMIReceipt: true
    });

    useEffect(() => {
        const storedUser = JSON.parse(localStorage.getItem('user') || '{}');
        setUser(storedUser);
        fetchSchemes();
        fetchBranches();
        fetchAgreements();
    }, []);

    const fetchBranches = async () => {
        try {
            const res = await api.get('/branches');
            setBranches(res.data);
        } catch (error) {
            console.error('Error fetching branches:', error);
        }
    };

    const fetchSchemes = async () => {
        try {
            const res = await api.get('/schemes/master');
            setSchemes(res.data);
        } catch (error) {
            console.error('Error fetching schemes:', error);
        } finally {
            setLoading(false);
        }
    };

    const fetchAgreements = async () => {
        try {
            const res = await api.get('/schemes/agreements');
            setAgreements(res.data.filter(a => a.isActive));
        } catch (error) {
            console.error('Error fetching scheme agreements:', error);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const loadingToast = toast.loading(editingScheme ? 'Updating scheme...' : 'Creating scheme...');
        try {
            if (editingScheme) {
                await api.put(`/schemes/master/${editingScheme.id}`, formData);
                toast.success('Scheme updated successfully!', { id: loadingToast });
            } else {
                await api.post('/schemes/master', formData);
                toast.success('New scheme created!', { id: loadingToast });
            }
            setIsModalOpen(false);
            setEditingScheme(null);
            resetForm();
            fetchSchemes();
        } catch (error) {
            const msg = error.response?.data?.error || 'Error saving scheme';
            toast.error(msg, { id: loadingToast });
            if (msg.includes('Prisma') || error.response?.status === 500) {
                Swal.fire({
                    icon: 'error',
                    title: 'System Sync Required',
                    text: 'The database schema changed. Please ask the developer to restart the backend server to apply changes.',
                    confirmButtonColor: '#0f172a'
                });
            }
        }
    };

    const resetForm = () => {
        setFormData({
            name: '',
            description: '',
            durationMonths: 12,
            emiType: 'FIXED',
            emiAmount: 0,
            bonusType: 'PERCENTAGE',
            bonusValue: 0,
            agreementId: '',
            allowGoldWeight: false,
            isActive: true,
            appNumberPrefix: '',
            appNumberStarting: 1,
            includeFYInAppNumber: true,
            emiReceiptPrefix: '',
            emiReceiptStarting: 1,
            includeFYInEMIReceipt: true,
            branchId: ''
        });
        setCurrentStep(1);
    };

    const handleEdit = (scheme) => {
        setEditingScheme(scheme);
        setFormData({
            name: scheme.name,
            description: scheme.description || '',
            durationMonths: scheme.durationMonths,
            emiType: scheme.emiType || 'FIXED',
            emiAmount: scheme.emiAmount,
            bonusType: scheme.bonusType || 'PERCENTAGE',
            bonusValue: scheme.bonusValue || 0,
            agreementId: scheme.agreementId || '',
            allowGoldWeight: scheme.allowGoldWeight,
            isActive: scheme.isActive,
            appNumberPrefix: scheme.appNumberPrefix || '',
            appNumberStarting: scheme.appNumberStarting || 1,
            includeFYInAppNumber: scheme.includeFYInAppNumber !== undefined ? scheme.includeFYInAppNumber : true,
            emiReceiptPrefix: scheme.emiReceiptPrefix || '',
            emiReceiptStarting: scheme.emiReceiptStarting || 1,
            includeFYInEMIReceipt: scheme.includeFYInEMIReceipt !== undefined ? scheme.includeFYInEMIReceipt : true,
            branchId: scheme.branchId || ''
        });
        setCurrentStep(1);
        setIsModalOpen(true);
    };

    const handleDelete = async (id) => {
        const result = await Swal.fire({
            title: 'Delete Scheme?',
            text: "Customers enrolled in this scheme might be affected.",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#ef4444',
            cancelButtonColor: '#94a3b8',
            confirmButtonText: 'Yes, delete it!',
            background: '#ffffff',
            borderRadius: '1.5rem'
        });

        if (result.isConfirmed) {
            try {
                await api.delete(`/schemes/master/${id}`);
                toast.success('Scheme deleted');
                fetchSchemes();
            } catch (error) {
                toast.error(error.response?.data?.error || 'Error deleting scheme');
            }
        }
    };

    const filteredSchemes = schemes.filter(scheme => {
        const matchesSearch = scheme.name.toLowerCase().includes(filters.search.toLowerCase()) ||
            (scheme.description && scheme.description.toLowerCase().includes(filters.search.toLowerCase()));

        const matchesBranch = !filters.branchId || scheme.branchId === filters.branchId || !scheme.branchId;

        const matchesStatus = filters.status === 'ALL' ||
            (filters.status === 'ACTIVE' && scheme.isActive) ||
            (filters.status === 'INACTIVE' && !scheme.isActive);

        return matchesSearch && matchesBranch && matchesStatus;
    });

    return (
        <div className="p-6">
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Scheme Master</h1>
                    <p className="text-slate-500 text-sm">Define and manage monthly installment schemes</p>
                </div>
                <button
                    onClick={() => { resetForm(); setEditingScheme(null); setCurrentStep(1); setIsModalOpen(true); }}
                    style={{ backgroundColor: theme.primaryColor, boxShadow: `0 10px 15px -3px ${theme.primaryColor}30` }}
                    className="flex items-center gap-2 px-5 py-2.5 text-white rounded-xl hover:scale-[1.02] active:scale-[0.98] transition-all font-bold"
                >
                    <FiPlus /> New Scheme
                </button>
            </div>

            {/* Filter Bar */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6 bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
                <div className="md:col-span-2">
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Search Schemes</label>
                    <div className="relative">
                        <input
                            type="text"
                            placeholder="Find by name or description..."
                            value={filters.search}
                            onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-4 focus:ring-primary/10 transition-all font-bold text-slate-700"
                        />
                        <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    </div>
                </div>
                <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">By Branch</label>
                    <SearchableSelect
                        options={[
                            { label: 'All Branches', value: '' },
                            ...branches.map(b => ({ label: b.name, value: b.id }))
                        ]}
                        value={filters.branchId}
                        onChange={(val) => setFilters({ ...filters, branchId: val })}
                    />
                </div>
                <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Status</label>
                    <SearchableSelect
                        options={[
                            { label: 'All Status', value: 'ALL' },
                            { label: 'Active Only', value: 'ACTIVE' },
                            { label: 'Inactive Only', value: 'INACTIVE' }
                        ]}
                        value={filters.status}
                        onChange={(val) => setFilters({ ...filters, status: val })}
                    />
                </div>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                <table className="w-full text-left">
                    <thead className="bg-slate-50 border-b border-slate-100">
                        <tr>
                            <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase">Scheme Name</th>
                            <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase">Branch</th>
                            <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase">Agreement</th>
                            <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase">Duration</th>
                            <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase">EMI (₹)</th>
                            <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase">Sequences</th>
                            <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        <AnimatePresence mode='popLayout'>
                            {filteredSchemes.map((scheme, index) => (
                                <motion.tr
                                    key={scheme.id}
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, scale: 0.95 }}
                                    transition={{ delay: index * 0.05 }}
                                    className="hover:bg-slate-50 transition-colors group"
                                >
                                    <td className="px-6 py-4">
                                        <div className="font-bold text-slate-700">{scheme.name}</div>
                                        <div className="text-xs text-slate-500 truncate max-w-xs">{scheme.description}</div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="font-bold text-slate-700">{scheme.branch?.name || 'All Branches'}</div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="font-bold text-slate-700">{scheme.agreement?.name || 'Legacy Rules'}</div>
                                        <div className="text-[10px] font-bold uppercase text-slate-400">
                                            {scheme.agreement ? `${scheme.agreement.installmentCount} installments` : 'Scheme fields'}
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="font-bold text-slate-700">{scheme.durationMonths} Months</div>
                                        <div className={`text-[10px] font-bold ${scheme.isActive ? 'text-green-500' : 'text-red-400'}`}>{scheme.isActive ? 'ACTIVE' : 'INACTIVE'}</div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="font-bold text-slate-700">₹{Number(scheme.emiAmount).toLocaleString()}</div>
                                        <div className={`text-[10px] font-bold uppercase ${scheme.emiType === 'MULTIPLIER' ? 'text-amber-600' : 'text-slate-400'}`}>
                                            {scheme.emiType} {scheme.emiType === 'MULTIPLIER' ? '(N × EMI)' : 'AMOUNT'}
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="text-xs text-slate-700"><span className="text-slate-400">App No: </span><span className="font-bold">{scheme.appNumberPrefix || ''}{scheme.appNumberStarting}</span></div>
                                        <div className="text-xs text-slate-700 mt-1"><span className="text-slate-400">Receipt No: </span><span className="font-bold">{scheme.emiReceiptPrefix || ''}{scheme.emiReceiptStarting}</span></div>
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        <div className="flex justify-end gap-2 translate-x-4 opacity-0 group-hover:translate-x-0 group-hover:opacity-100 transition-all duration-300">
                                            <button onClick={() => handleEdit(scheme)} className="p-2 text-slate-400 hover:text-white rounded-lg transition-all" style={{ '--hover-bg': theme.primaryColor }} onMouseEnter={(e) => e.currentTarget.style.backgroundColor = theme.primaryColor} onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}><FiEdit2 /></button>
                                            <button onClick={() => handleDelete(scheme.id)} className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"><FiTrash2 /></button>
                                        </div>
                                    </td>
                                </motion.tr>
                            ))}
                        </AnimatePresence>
                    </tbody>
                </table>
            </div>

            <AnimatePresence>
                {isModalOpen && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => setIsModalOpen(false)}
                            className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
                        />
                        <motion.div
                            initial={{ opacity: 0, scale: 0.9, y: 20 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.9, y: 20 }}
                            onClick={(e) => e.stopPropagation()}
                            className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-lg overflow-hidden relative z-10"
                        >
                            <div className="px-8 py-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                                <div>
                                    <h2 className="text-2xl font-black text-slate-800 tracking-tight">{editingScheme ? 'Edit Scheme' : 'New Scheme'}</h2>
                                    <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mt-1">Step {currentStep} of 3</p>
                                </div>
                                <button onClick={() => setIsModalOpen(false)} className="w-10 h-10 flex items-center justify-center bg-white rounded-full shadow-sm text-slate-400 hover:text-slate-600 hover:shadow-md transition-all"><FiX size={20} /></button>
                            </div>

                            {/* Progress Bar */}
                            <div className="flex h-1 bg-slate-100 overflow-hidden">
                                <motion.div
                                    className="h-full"
                                    style={{ backgroundColor: theme.primaryColor, boxShadow: `0 0 10px ${theme.primaryColor}50` }}
                                    initial={{ width: '0%' }}
                                    animate={{ width: `${(currentStep / 3) * 100}%` }}
                                />
                            </div>

                            <form onSubmit={handleSubmit} className="flex flex-col max-h-[75vh]">
                                <div className="p-8 space-y-6 overflow-y-auto thin-scrollbar">
                                    <AnimatePresence mode="wait">
                                        {currentStep === 1 && (
                                            <motion.div
                                                key="step1"
                                                initial={{ opacity: 0, x: 20 }}
                                                animate={{ opacity: 1, x: 0 }}
                                                exit={{ opacity: 0, x: -20 }}
                                                className="space-y-4"
                                            >
                                                <h3 className="text-[11px] font-black uppercase tracking-widest mb-4" style={{ color: theme.primaryColor }}>Core Configuration</h3>
                                                <div className="grid grid-cols-1 gap-4">
                                                    <div>
                                                        <label className="block text-[11px] font-black text-slate-400 uppercase tracking-wider mb-2 ml-1">Scheme Name</label>
                                                        <input
                                                            required
                                                            type="text"
                                                            value={formData.name}
                                                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                                            className="w-full px-5 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-primary/10 focus:border-primary/30 transition-all font-bold text-slate-700"
                                                            placeholder="e.g. Suvarna Soubhagya"
                                                        />
                                                    </div>
                                                    {user?.role === 'admin' && (
                                                        <div>
                                                            <label className="block text-xs font-black text-slate-400 uppercase tracking-wider mb-2 ml-1">Branch Availability</label>
                                                            <SearchableSelect
                                                                options={[
                                                                    { value: '', label: 'All Branches (Global)' },
                                                                    ...branches.map(b => ({ value: b.id, label: b.name }))
                                                                ]}
                                                                value={formData.branchId || ''}
                                                                onChange={(val) => setFormData({ ...formData, branchId: val })}
                                                                placeholder="Select Branch"
                                                            />
                                                        </div>
                                                    )}
                                                    <div>
                                                        <label className="block text-xs font-black text-slate-400 uppercase tracking-wider mb-2 ml-1">Scheme Agreement</label>
                                                        <SearchableSelect
                                                            options={[
                                                                { value: '', label: 'Use legacy scheme rules' },
                                                                ...agreements.map(a => ({ value: a.id, label: a.name }))
                                                            ]}
                                                            value={formData.agreementId || ''}
                                                            onChange={(val) => setFormData({ ...formData, agreementId: val })}
                                                            placeholder="Select Agreement"
                                                        />
                                                        <p className="mt-2 text-[10px] font-bold text-slate-400 uppercase tracking-wide">
                                                            Linked agreements control eligibility, bonus, duration, and weight booking behavior.
                                                        </p>
                                                    </div>
                                                </div>
                                                <div className="grid grid-cols-2 gap-4">
                                                    <div>
                                                        <label className="block text-xs font-black text-slate-400 uppercase tracking-wider mb-2 ml-1">EMI Type</label>
                                                        <SearchableSelect
                                                            value={formData.emiType}
                                                            onChange={(val) => setFormData({ ...formData, emiType: val })}
                                                            options={[
                                                                { label: 'FIXED', value: 'FIXED' },
                                                                { label: 'FLEXIBLE', value: 'FLEXIBLE' },
                                                                { label: 'MULTIPLIER', value: 'MULTIPLIER' },
                                                            ]}
                                                        />
                                                    </div>
                                                    <div>
                                                        <label className="block text-xs font-black text-slate-400 uppercase tracking-wider mb-2 ml-1">Base EMI (₹)</label>
                                                        <input
                                                            required
                                                            type="number"
                                                            value={formData.emiAmount}
                                                            onChange={(e) => setFormData({ ...formData, emiAmount: e.target.value })}
                                                            className="w-full px-5 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-primary/10 font-bold text-slate-700"
                                                        />
                                                    </div>
                                                </div>
                                                <div className="grid grid-cols-2 gap-4">
                                                    <div>
                                                        <label className="block text-xs font-black text-slate-400 uppercase tracking-wider mb-2 ml-1">Duration</label>
                                                        <div className="relative">
                                                            <input
                                                                required
                                                                type="number"
                                                                value={formData.durationMonths}
                                                                onChange={(e) => setFormData({ ...formData, durationMonths: e.target.value })}
                                                                className="w-full px-5 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-primary/10 font-bold text-slate-700"
                                                            />
                                                            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[11px] font-black text-slate-400 uppercase">Months</span>
                                                        </div>
                                                    </div>
                                                    <div>
                                                        <label className="block text-[11px] font-black text-slate-400 uppercase tracking-wider mb-2 ml-1" style={{ color: theme.primaryColor }}>Yearly Bonus</label>
                                                        <div className="relative">
                                                            <input
                                                                type="number"
                                                                step="0.01"
                                                                value={formData.bonusValue}
                                                                onChange={(e) => setFormData({ ...formData, bonusValue: e.target.value })}
                                                                style={{ backgroundColor: `${theme.primaryColor}05`, borderColor: `${theme.primaryColor}10`, color: theme.primaryColor }}
                                                                className="w-full px-5 py-3 border rounded-2xl focus:outline-none focus:ring-4 focus:ring-primary/10 font-bold"
                                                            />
                                                            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-black uppercase" style={{ color: `${theme.primaryColor}50` }}>%</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </motion.div>
                                        )}

                                        {currentStep === 2 && (
                                            <motion.div
                                                key="step2"
                                                initial={{ opacity: 0, x: 20 }}
                                                animate={{ opacity: 1, x: 0 }}
                                                exit={{ opacity: 0, x: -20 }}
                                                className="space-y-6"
                                            >
                                                <h3 className="text-[11px] font-black uppercase tracking-widest mb-4" style={{ color: theme.primaryColor }}>Sequence Management</h3>
                                                <div className="p-6 bg-slate-50 rounded-[2rem] border border-slate-100">
                                                    <div className="text-[11px] font-black text-slate-500 uppercase mb-4 text-center">Application / Account Number</div>
                                                    <div className="grid grid-cols-2 gap-4">
                                                        <div>
                                                            <label className="text-[10px] font-bold text-slate-400 uppercase ml-1">Prefix</label>
                                                            <input
                                                                type="text"
                                                                value={formData.appNumberPrefix}
                                                                onChange={(e) => setFormData({ ...formData, appNumberPrefix: e.target.value })}
                                                                className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl focus:outline-none font-bold text-slate-700"
                                                                placeholder="e.g. SCH"
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="text-[10px] font-bold text-slate-400 uppercase ml-1">Start #</label>
                                                            <input
                                                                type="number"
                                                                value={formData.appNumberStarting}
                                                                onChange={(e) => setFormData({ ...formData, appNumberStarting: e.target.value })}
                                                                className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl focus:outline-none font-bold text-slate-700"
                                                            />
                                                        </div>
                                                    </div>
                                                    <label className="flex items-center gap-3 mt-4 cursor-pointer">
                                                        <input
                                                            type="checkbox"
                                                            checked={formData.includeFYInAppNumber}
                                                            onChange={(e) => setFormData({ ...formData, includeFYInAppNumber: e.target.checked })}
                                                            className="w-4 h-4 rounded border-slate-300 text-primary focus:ring-primary font-bold"
                                                        />
                                                        <span className="text-[12px] font-bold text-slate-500 uppercase">Include Financial Year</span>
                                                    </label>
                                                </div>

                                                <div className="p-6 bg-slate-50 rounded-[2rem] border border-slate-100">
                                                    <div className="text-[10px] font-black text-slate-500 uppercase mb-4 text-center">EMI Receipt Number</div>
                                                    <div className="grid grid-cols-2 gap-4">
                                                        <div>
                                                            <label className="text-[10px] font-bold text-slate-400 uppercase ml-1">Prefix</label>
                                                            <input
                                                                type="text"
                                                                value={formData.emiReceiptPrefix}
                                                                onChange={(e) => setFormData({ ...formData, emiReceiptPrefix: e.target.value })}
                                                                className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl focus:outline-none font-bold text-slate-700"
                                                                placeholder="e.g. REC"
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="text-[10px] font-bold text-slate-400 uppercase ml-1">Start #</label>
                                                            <input
                                                                type="number"
                                                                value={formData.emiReceiptStarting}
                                                                onChange={(e) => setFormData({ ...formData, emiReceiptStarting: e.target.value })}
                                                                className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl focus:outline-none font-bold text-slate-700"
                                                            />
                                                        </div>
                                                    </div>
                                                    <label className="flex items-center gap-3 mt-4 cursor-pointer">
                                                        <input
                                                            type="checkbox"
                                                            checked={formData.includeFYInEMIReceipt}
                                                            onChange={(e) => setFormData({ ...formData, includeFYInEMIReceipt: e.target.checked })}
                                                            className="w-4 h-4 rounded border-slate-300 text-primary focus:ring-primary font-bold"
                                                        />
                                                        <span className="text-[12px] font-bold text-slate-500 uppercase">Include Financial Year</span>
                                                    </label>
                                                </div>
                                            </motion.div>
                                        )}

                                        {currentStep === 3 && (
                                            <motion.div
                                                key="step3"
                                                initial={{ opacity: 0, x: 20 }}
                                                animate={{ opacity: 1, x: 0 }}
                                                exit={{ opacity: 0, x: -20 }}
                                                className="space-y-6"
                                            >
                                                <h3 className="text-[11px] font-black uppercase tracking-widest mb-4" style={{ color: theme.primaryColor }}>Final Review & Status</h3>

                                                <div className="p-6 bg-slate-900 rounded-[2rem] text-white shadow-xl">
                                                    <div className="space-y-3">
                                                        <div className="flex justify-between items-center pb-2 border-b border-white/5">
                                                            <span className="text-[10px] font-bold text-white/50 uppercase">Scheme Name</span>
                                                            <span className="text-sm font-black">{formData.name}</span>
                                                        </div>
                                                        <div className="flex justify-between items-center pb-2 border-b border-white/5">
                                                            <span className="text-[10px] font-bold text-white/50 uppercase">Base Amount</span>
                                                            <span className="text-sm font-black" style={{ color: theme.primaryColor }}>₹{formData.emiAmount}</span>
                                                        </div>
                                                        <div className="flex justify-between items-center">
                                                            <span className="text-[10px] font-bold text-white/50 uppercase">Plan Term</span>
                                                            <span className="text-sm font-black text-emerald-400">{formData.durationMonths} Months</span>
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="flex flex-col gap-3">
                                                    <label className="flex items-center justify-between p-5 bg-slate-50 rounded-2xl cursor-pointer hover:bg-slate-100 transition-all border border-slate-100 group">
                                                        <div className="flex items-center gap-4">
                                                            <div 
                                                                className={`w-10 h-10 rounded-xl border-2 flex items-center justify-center transition-all ${formData.allowGoldWeight ? 'text-white' : 'bg-white border-slate-200 text-slate-300'}`}
                                                                style={formData.allowGoldWeight ? { backgroundColor: theme.primaryColor, borderColor: theme.primaryColor } : {}}
                                                            >
                                                                <FiCheck size={20} className={formData.allowGoldWeight ? 'opacity-100' : 'opacity-0'} />
                                                                <input type="checkbox" className="hidden" checked={formData.allowGoldWeight} onChange={(e) => setFormData({ ...formData, allowGoldWeight: e.target.checked })} />
                                                            </div>
                                                            <div>
                                                                <p className="text-[11px] font-black text-slate-700 uppercase">Enable Gold Accumulation</p>
                                                                <p className="text-[10px] font-bold text-slate-400 uppercase">Calculate pure gold grams on payment</p>
                                                            </div>
                                                        </div>
                                                    </label>
                                                    <label className="flex items-center justify-between p-5 bg-slate-50 rounded-2xl cursor-pointer hover:bg-slate-100 transition-all border border-slate-100 group">
                                                        <div className="flex items-center gap-4">
                                                            <div className={`w-10 h-10 rounded-xl border-2 flex items-center justify-center transition-all ${formData.isActive ? 'bg-green-500 border-green-500 text-white' : 'bg-white border-slate-200 text-slate-300'}`}>
                                                                <FiCheck size={20} className={formData.isActive ? 'opacity-100' : 'opacity-0'} />
                                                                <input type="checkbox" className="hidden" checked={formData.isActive} onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })} />
                                                            </div>
                                                            <div>
                                                                <p className="text-[11px] font-black text-slate-700 uppercase">Mark as Active</p>
                                                                <p className="text-[9px] font-bold text-slate-400 uppercase">Allow enrollments for this scheme</p>
                                                            </div>
                                                        </div>
                                                    </label>
                                                </div>
                                            </motion.div>
                                        )}
                                    </AnimatePresence>
                                </div>

                                <div className="p-8 bg-slate-50/50 border-t border-slate-100 flex gap-4">
                                    {currentStep > 1 && (
                                        <button
                                            type="button"
                                            onClick={(e) => { e.preventDefault(); e.stopPropagation(); setCurrentStep(currentStep - 1); }}
                                            className="flex-1 py-4 bg-white border border-slate-200 text-slate-500 font-black rounded-2xl hover:bg-slate-50 transition-all uppercase text-xs tracking-widest shadow-sm"
                                        >
                                            Back
                                        </button>
                                    )}
                                    {currentStep < 3 ? (
                                        <button
                                            type="button"
                                            onClick={(e) => { e.preventDefault(); e.stopPropagation(); setCurrentStep(currentStep + 1); }}
                                            style={{ backgroundColor: '#0f172a' }}
                                            className="flex-[2] py-4 text-white font-black rounded-2xl shadow-xl hover:scale-[1.02] active:scale-[0.98] transition-all uppercase text-xs tracking-widest"
                                        >
                                            Next Step
                                        </button>
                                    ) : (
                                        <button
                                            type="submit"
                                            style={{ backgroundColor: theme.primaryColor, boxShadow: `0 10px 15px -3px ${theme.primaryColor}30` }}
                                            className="flex-[2] py-4 text-white font-black rounded-2xl hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2 uppercase text-xs tracking-widest whitespace-nowrap"
                                        >
                                            <FiSave /> {editingScheme ? 'Update Scheme' : 'Launch Scheme'}
                                        </button>
                                    )}
                                </div>
                            </form>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
}
