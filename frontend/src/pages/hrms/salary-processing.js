import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { FiPlus, FiCalendar, FiDollarSign, FiUsers, FiCheckCircle, FiLoader, FiTrash2, FiFileText, FiTrendingUp, FiArrowRight } from 'react-icons/fi';
import ProfessionalModal from '@/components/ProfessionalModal';
import SearchableSelect from '@/components/SearchableSelect';
import { useTheme } from '@/context/ThemeContext';

export default function SalaryProcessing() {
    const { theme } = useTheme();
    const [users, setUsers] = useState([]);
    const [companyProfile, setCompanyProfile] = useState(null);
    const [processingMode, setProcessingMode] = useState('individual'); // 'individual' or 'bulk'
    const [processingData, setProcessingData] = useState({
        userId: '',
        fromDate: '',
        toDate: '',
        allowances: '0',
        deductions: '0',
        month: '',
        year: new Date().getFullYear().toString()
    });
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [recentProcessed, setRecentProcessed] = useState([]);
    const [bulkProgress, setBulkProgress] = useState({ current: 0, total: 0, processing: false });

    // Confirmation Modal State
    const [confirmModal, setConfirmModal] = useState({
        isOpen: false,
        type: 'info',
        title: '',
        message: '',
        confirmText: 'Confirm',
        onConfirm: () => { },
        details: []
    });

    const [preview, setPreview] = useState(null);
    const [loadingPreview, setLoadingPreview] = useState(false);

    useEffect(() => {
        fetchUsers();
        fetchCompanyProfile();
        fetchRecentProcessed();
    }, []);

    useEffect(() => {
        if (processingMode === 'individual' && processingData.userId && processingData.fromDate && processingData.toDate) {
            fetchPreview();
        } else {
            setPreview(null);
        }
    }, [processingData.userId, processingData.fromDate, processingData.toDate, processingMode]);

    const fetchPreview = async () => {
        setLoadingPreview(true);
        try {
            const res = await api.get(`/hrms/payroll/preview`, {
                params: {
                    userId: processingData.userId,
                    fromDate: processingData.fromDate,
                    toDate: processingData.toDate
                }
            });
            setPreview(res.data);
        } catch (err) {
            console.error("Preview failed:", err);
        } finally {
            setLoadingPreview(false);
        }
    };

    const fetchUsers = async () => {
        try {
            const res = await api.get('/users');
            setUsers(res.data);
        } catch (err) {
            console.error(err);
            toast.error('Failed to load users');
        }
    };

    const fetchCompanyProfile = async () => {
        try {
            const res = await api.get('/company');
            setCompanyProfile(res.data);
        } catch (err) {
            console.error("Failed to fetch company profile:", err);
        }
    };

    const fetchRecentProcessed = async () => {
        try {
            const res = await api.get('/hrms/payroll/history');
            setRecentProcessed(res.data.slice(0, 10));
        } catch (err) {
            console.error(err);
        }
    };

    const handleProcessSalary = async (e) => {
        e.preventDefault();
        if (!processingData.userId || !processingData.fromDate || !processingData.toDate) {
            toast.error("Please fill all required fields");
            return;
        }

        setIsSubmitting(true);
        try {
            const payload = {
                ...processingData,
                allowances: parseFloat(processingData.allowances || 0),
                deductions: parseFloat(processingData.deductions || 0),
                year: parseInt(processingData.year),
                month: processingData.month || new Date(processingData.fromDate).toLocaleString('default', { month: 'long' })
            };
            await api.post('/hrms/payroll/generate', payload);
            toast.success("Salary Processed Successfully!");
            setProcessingData({
                userId: '', fromDate: '', toDate: '',
                allowances: '0', deductions: '0',
                month: '', year: new Date().getFullYear().toString()
            });
            fetchRecentProcessed();
        } catch (err) {
            toast.error(err.response?.data?.error || "Failed to process salary");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleBulkProcess = async (e) => {
        e.preventDefault();
        if (!processingData.fromDate || !processingData.toDate) {
            toast.error("Please select date range");
            return;
        }

        const eligibleUsers = users.filter(u => u.employeeProfile?.basicSalary > 0);
        if (eligibleUsers.length === 0) {
            toast.error("No employees with salary configured");
            return;
        }

        setBulkProgress({ current: 0, total: eligibleUsers.length, processing: true });
        let successCount = 0;
        let failCount = 0;

        for (let i = 0; i < eligibleUsers.length; i++) {
            const user = eligibleUsers[i];
            try {
                const payload = {
                    userId: user.id,
                    fromDate: processingData.fromDate,
                    toDate: processingData.toDate,
                    allowances: parseFloat(processingData.allowances || 0),
                    deductions: parseFloat(processingData.deductions || 0),
                    year: parseInt(processingData.year),
                    month: processingData.month || new Date(processingData.fromDate).toLocaleString('default', { month: 'long' })
                };
                await api.post('/hrms/payroll/generate', payload);
                successCount++;
            } catch (err) {
                console.error(`Failed to process salary for ${user.name}:`, err);
                failCount++;
            }
            setBulkProgress({ current: i + 1, total: eligibleUsers.length, processing: true });
            // Small delay to prevent overwhelming the server
            await new Promise(resolve => setTimeout(resolve, 100));
        }

        setBulkProgress({ current: 0, total: 0, processing: false });
        toast.success(`Processed ${successCount} employees successfully${failCount > 0 ? `, ${failCount} failed` : ''}`);
        fetchRecentProcessed();
    };

    const handleApprovePayroll = (payroll) => {
        setConfirmModal({
            isOpen: true,
            type: 'success',
            title: 'Approve Payroll',
            message: `Are you sure you want to approve the salary for ${payroll.user?.name}? Once approved, the record will be locked and ready for payment disbursement.`,
            confirmText: 'Approve Now',
            onConfirm: () => executeApprove(payroll.id),
            details: [
                { label: 'Employee', value: payroll.user?.name },
                { label: 'Period', value: `${payroll.month} ${payroll.year}` },
                { label: 'Net Salary', value: `${companyProfile?.currencySymbol || '₹'}${parseFloat(payroll.netSalary).toLocaleString()}` }
            ]
        });
    };

    const executeApprove = async (id) => {
        setConfirmModal(prev => ({ ...prev, isOpen: false }));
        try {
            await api.put(`/hrms/payroll/${id}/status`, { status: 'APPROVED' });
            toast.success("Payroll approved successfully");
            fetchRecentProcessed();
        } catch (err) {
            toast.error(err.response?.data?.error || "Failed to approve payroll");
        }
    };

    const handleDeletePayroll = (payroll) => {
        setConfirmModal({
            isOpen: true,
            type: 'danger',
            title: 'Delete Payroll Record',
            message: `You are about to delete the generated payroll for ${payroll.user?.name}. This action will reset any associated salary advances so they can be processed again. This cannot be undone.`,
            confirmText: 'Yes, Delete',
            onConfirm: () => executeDelete(payroll.id),
            details: [
                { label: 'Employee', value: payroll.user?.name },
                { label: 'Period', value: `${payroll.month} ${payroll.year}` },
                { label: 'Amount to Void', value: `${companyProfile?.currencySymbol || '₹'}${parseFloat(payroll.netSalary).toLocaleString()}` }
            ]
        });
    };

    const executeDelete = async (id) => {
        setConfirmModal(prev => ({ ...prev, isOpen: false }));
        try {
            await api.delete(`/hrms/payroll/${id}`);
            toast.success("Payroll deleted successfully");
            fetchRecentProcessed();
        } catch (err) {
            toast.error(err.response?.data?.error || "Failed to delete payroll");
        }
    };

    const progressPercentage = bulkProgress.total > 0 ? (bulkProgress.current / bulkProgress.total) * 100 : 0;

    return (
        <div className="w-full px-4 sm:px-6 py-6 font-sans space-y-6 animate-in fade-in duration-500">
            <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                <div>
                    <h1 className="text-2xl font-black text-slate-800 tracking-tight">Salary Processing</h1>
                    <p className="text-slate-500 font-medium text-sm mt-0.5">Automated payroll generation and bulk processing</p>
                </div>

                <div className="flex bg-slate-100 p-1 rounded-2xl gap-1 shadow-inner border border-slate-200">
                    <button
                        onClick={() => setProcessingMode('individual')}
                        className={`px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${processingMode === 'individual' ? 'bg-white shadow-md text-primary' : 'text-slate-500 hover:text-slate-700'}`}
                        style={processingMode === 'individual' ? { color: theme.primaryColor } : {}}
                    >
                        Individual
                    </button>
                    <button
                        onClick={() => setProcessingMode('bulk')}
                        className={`px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${processingMode === 'bulk' ? 'bg-white shadow-md text-primary' : 'text-slate-500 hover:text-slate-700'}`}
                        style={processingMode === 'bulk' ? { color: theme.primaryColor } : {}}
                    >
                        Bulk Batch
                    </button>
                </div>
            </header>

            {/* Bulk Progress Bar */}
            {bulkProgress.processing && (
                <div className="bg-white rounded-[2rem] shadow-xl shadow-slate-200/50 border border-slate-200 p-8 animate-in slide-in-from-top-5 duration-500 overflow-hidden relative">
                    <div className="absolute top-0 left-0 w-1 h-full bg-primary" style={{ backgroundColor: theme.primaryColor }}></div>
                    <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary animate-pulse" style={{ color: theme.primaryColor, backgroundColor: `${theme.primaryColor}10` }}>
                                <FiLoader className="animate-spin" size={20} />
                            </div>
                            <div>
                                <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest">Processing Payroll Batch</h3>
                                <p className="text-xs text-slate-500 font-medium">Please do not refresh the page while batch is running</p>
                            </div>
                        </div>
                        <div className="text-right">
                            <span className="text-lg font-black text-slate-800">{bulkProgress.current}</span>
                            <span className="text-slate-400 font-bold mx-1 text-sm">/</span>
                            <span className="text-sm font-bold text-slate-400">{bulkProgress.total} records</span>
                        </div>
                    </div>
                    
                    <div className="relative w-full h-4 bg-slate-100 rounded-full overflow-hidden border border-slate-200/50 shadow-inner">
                        <div
                            className="absolute top-0 left-0 h-full bg-gradient-to-r from-primary to-primary-dark transition-all duration-700 ease-out shadow-lg shadow-primary/20"
                            style={{ width: `${progressPercentage}%`, backgroundColor: theme.primaryColor }}
                        >
                            <div className="absolute inset-0 bg-white/20 animate-[pulse_1.5s_infinite]"></div>
                        </div>
                    </div>
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Process Salary Form */}
                <div className="lg:col-span-1 space-y-6">
                    <div className="bg-white rounded-[2rem] shadow-xl shadow-slate-200/50 border border-slate-200 overflow-hidden">
                        <div className="p-6 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
                            <h2 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                Transaction Setup
                            </h2>
                            <FiDollarSign className="text-slate-300" />
                        </div>
                        
                        <form onSubmit={processingMode === 'individual' ? handleProcessSalary : handleBulkProcess} className="p-6 space-y-6">
                            {processingMode === 'individual' && (
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                                        <FiUsers size={12} /> Target Employee
                                    </label>
                                    <SearchableSelect
                                        options={users.map(u => ({
                                            value: u.id,
                                            label: `${u.name} (@${u.username})${u.employeeProfile?.basicSalary ? ` - ${companyProfile?.currencySymbol || '₹'}${u.employeeProfile.basicSalary}` : ' - No salary set'}`
                                        }))}
                                        value={processingData.userId}
                                        onChange={val => setProcessingData({ ...processingData, userId: val })}
                                        placeholder="Select Employee Profile"
                                        className="premium-select"
                                    />
                                </div>
                            )}

                            {processingMode === 'bulk' && (
                                <div className="bg-primary/5 border border-primary/10 rounded-2xl p-5 relative overflow-hidden" 
                                     style={{ borderColor: `${theme.primaryColor}20`, backgroundColor: `${theme.primaryColor}10` }}>
                                    <div className="absolute top-0 right-0 p-4 opacity-10">
                                        <FiTrendingUp size={48} />
                                    </div>
                                    <h3 className="text-sm font-black text-slate-800 uppercase tracking-tight mb-2">Omnibus Batch Mode</h3>
                                    <p className="text-xs text-slate-600 font-medium leading-relaxed">
                                        This engine will sequentially process payroll for <span className="text-primary font-bold" style={{ color: theme.primaryColor }}>{users.filter(u => u.employeeProfile?.basicSalary > 0).length} employees</span> with active basic salary configurations.
                                    </p>
                                </div>
                            )}

                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                                        <FiCalendar size={12} /> Start Date
                                    </label>
                                    <input
                                        required
                                        type="date"
                                        className="w-full h-12 bg-slate-50 border-slate-200 rounded-xl px-4 text-sm font-bold text-slate-700 focus:ring-2 focus:ring-primary/20 focus:bg-white transition-all outline-none"
                                        value={processingData.fromDate}
                                        onChange={e => setProcessingData({ ...processingData, fromDate: e.target.value })}
                                        style={{ '--tw-ring-color': theme.primaryColor }}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                                        <FiArrowRight size={12} /> End Date
                                    </label>
                                    <input
                                        required
                                        type="date"
                                        className="w-full h-12 bg-slate-50 border-slate-200 rounded-xl px-4 text-sm font-bold text-slate-700 focus:ring-2 focus:ring-primary/20 focus:bg-white transition-all outline-none"
                                        value={processingData.toDate}
                                        onChange={e => setProcessingData({ ...processingData, toDate: e.target.value })}
                                        style={{ '--tw-ring-color': theme.primaryColor }}
                                    />
                                </div>
                            </div>

                             {/* Preview Section */}
                            {processingMode === 'individual' && preview && (
                                <div className="bg-slate-50 rounded-3xl border-2 border-dashed border-slate-200 p-6 space-y-5 animate-in fade-in zoom-in-95 duration-500">
                                    <div className="flex justify-between items-center bg-white px-4 py-2 rounded-2xl border border-slate-100 shadow-sm">
                                        <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Real-time Calculation</h3>
                                        <div className="flex items-center gap-2">
                                            <span className="w-1.5 h-1.5 rounded-full animate-ping" style={{ backgroundColor: theme.primaryColor }}></span>
                                            <span className="text-[10px] font-black uppercase text-primary tracking-widest" style={{ color: theme.primaryColor }}>Live Sync</span>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm transition-transform hover:-translate-y-1">
                                            <p className="text-[10px] text-slate-400 font-bold uppercase mb-1">Calendar Days</p>
                                            <p className="text-2xl font-black text-slate-800 tracking-tight">{preview.calculation.totalDays}</p>
                                        </div>
                                        <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm transition-transform hover:-translate-y-1 group">
                                            <div className="flex items-center justify-between">
                                                <p className="text-[10px] font-bold uppercase mb-1 text-primary" style={{ color: theme.primaryColor }}>Payable</p>
                                                <FiTrendingUp className="text-primary opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: theme.primaryColor }} />
                                            </div>
                                            <p className="text-2xl font-black text-primary tracking-tight" style={{ color: theme.primaryColor }}>{preview.calculation.payableDays}</p>
                                        </div>
                                    </div>

                                    <div className="space-y-4 px-1">
                                        <div className="flex justify-between text-xs font-bold text-slate-600">
                                            <span className="flex items-center gap-2 font-black uppercase tracking-widest text-[10px] text-slate-400">Basic Configuration</span>
                                            <span className="font-black text-slate-800">{companyProfile?.currencySymbol || '₹'}{parseFloat(preview.basicSalary).toLocaleString()}</span>
                                        </div>
                                        <div className="flex justify-between text-xs font-black text-red-500 bg-red-50 py-2 px-3 rounded-xl border border-red-100">
                                            <span className="uppercase tracking-widest text-[9px]">Attendance Docking ({preview.calculation.totalDays - preview.calculation.payableDays} Days)</span>
                                            <span className="tracking-tighter">-{companyProfile?.currencySymbol || '₹'}{(parseFloat(preview.basicSalary) - parseFloat(preview.calculation.calculatedBasic)).toLocaleString()}</span>
                                        </div>
                                        {preview.pendingAdvances > 0 && (
                                            <div className="flex justify-between text-xs font-black text-amber-600 bg-amber-50 p-3 rounded-xl border border-amber-100">
                                                <span className="uppercase tracking-widest text-[9px]">Outstanding Advances</span>
                                                <span className="tracking-tighter">-{companyProfile?.currencySymbol || '₹'}{parseFloat(preview.pendingAdvances).toLocaleString()}</span>
                                            </div>
                                        )}
                                        <div className="bg-slate-800 rounded-2xl p-5 text-white flex justify-between items-center shadow-lg shadow-slate-200">
                                            <div>
                                                <span className="block text-[9px] font-black uppercase tracking-[0.2em] text-slate-400 mb-0.5">Estimated Basic Pay</span>
                                                <span className="text-2xl font-black tracking-tight">{companyProfile?.currencySymbol || '₹'}{parseFloat(preview.calculation.calculatedBasic).toLocaleString()}</span>
                                            </div>
                                            <FiChevronRight className="text-slate-500" />
                                        </div>
                                    </div>
                                </div>
                            )}

                            {processingMode === 'individual' && loadingPreview && (
                                <div className="p-20 text-center bg-slate-50 rounded-[2.5rem] border-2 border-dashed border-slate-200 animate-pulse">
                                    <div className="w-12 h-12 bg-white rounded-2xl shadow-sm flex items-center justify-center mx-auto mb-4 border border-slate-100">
                                        <FiLoader className="text-primary animate-spin" size={24} style={{ color: theme.primaryColor }} />
                                    </div>
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-relaxed">Cross-referencing<br/>Biometric Data...</p>
                                </div>
                            )}

                            <div className="space-y-4 pt-2">
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                                        <FiPlus size={12} className="text-emerald-500" /> Statutory Allowances
                                    </label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        className="w-full h-12 bg-slate-50 border-slate-200 rounded-xl px-4 text-sm font-bold text-slate-700 focus:ring-2 focus:ring-emerald-200 focus:bg-white transition-all outline-none"
                                        value={processingData.allowances}
                                        onChange={e => setProcessingData({ ...processingData, allowances: e.target.value })}
                                        placeholder="0.00"
                                    />
                                </div>

                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                                        <FiPlus size={12} className="text-red-500 rotate-45" /> Additional Deductions
                                    </label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        className="w-full h-12 bg-slate-50 border-slate-200 rounded-xl px-4 text-sm font-bold text-slate-700 focus:ring-2 focus:ring-red-100 focus:bg-white transition-all outline-none"
                                        value={processingData.deductions}
                                        onChange={e => setProcessingData({ ...processingData, deductions: e.target.value })}
                                        placeholder="0.00"
                                    />
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={isSubmitting || bulkProgress.processing}
                                className="w-full h-14 rounded-2xl font-black text-xs uppercase tracking-[0.2em] shadow-lg transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 group"
                                style={{ 
                                    backgroundColor: isSubmitting || bulkProgress.processing ? '#f1f5f9' : theme.primaryColor,
                                    color: isSubmitting || bulkProgress.processing ? '#94a3b8' : 'white'
                                }}
                            >
                                {isSubmitting || bulkProgress.processing ? (
                                    <>
                                        <FiLoader className="animate-spin" size={18} />
                                        Processing Workflow...
                                    </>
                                ) : (
                                    <>
                                        {processingMode === 'individual' ? 'Commit Payroll' : `Batch Process ${users.filter(u => u.employeeProfile?.basicSalary > 0).length} Files`}
                                        <FiArrowRight className="group-hover:translate-x-1 transition-transform" />
                                    </>
                                )}
                            </button>
                        </form>
                    </div>
                </div>

                 {/* Recent Processed & Stats */}
                <div className="lg:col-span-2 space-y-6">
                    <div className="bg-white rounded-[2rem] shadow-xl shadow-slate-200/50 border border-slate-200 overflow-hidden">
                        <div className="p-6 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
                            <h2 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Transaction History</h2>
                            <FiFileText className="text-slate-300" />
                        </div>
                        <div className="p-4 sm:p-6">
                            {recentProcessed.length === 0 ? (
                                <div className="text-center py-20 bg-slate-50/50 rounded-[2rem] border-2 border-dashed border-slate-200">
                                    <div className="w-16 h-16 bg-white rounded-2xl shadow-sm flex items-center justify-center mx-auto mb-4 border border-slate-100">
                                        <FiCalendar className="text-slate-200" size={32} />
                                    </div>
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">No salaries recorded in this cycle</p>
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    {recentProcessed.map(p => (
                                        <div key={p.id} className="flex flex-col sm:flex-row sm:items-center justify-between p-5 bg-white rounded-3xl border border-slate-100 hover:border-primary/20 hover:shadow-lg transition-all group relative overflow-hidden">
                                            <div className="absolute top-0 left-0 w-1 h-full bg-slate-100 group-hover:bg-primary transition-colors" style={{ backgroundColor: p.status === 'GENERATED' ? '#f8fafc' : theme.primaryColor }}></div>
                                            
                                            <div className="flex items-center gap-4 mb-4 sm:mb-0">
                                                <div className="w-12 h-12 rounded-2xl bg-slate-50 flex items-center justify-center text-slate-300 group-hover:bg-primary/10 group-hover:text-primary transition-all">
                                                    <FiCheckCircle size={22} style={p.status !== 'GENERATED' ? { color: theme.primaryColor } : {}} />
                                                </div>
                                                <div>
                                                    <div className="font-black text-slate-800 uppercase tracking-tight">{p.user?.name || 'Unknown Staff'}</div>
                                                    <div className="flex items-center gap-2 mt-1">
                                                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Cycle:</span>
                                                        <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-lg">
                                                            {p.fromDate && p.toDate ? (
                                                                `${new Date(p.fromDate).toLocaleDateString()} - ${new Date(p.toDate).toLocaleDateString()}`
                                                            ) : (
                                                                `${p.month} ${p.year}`
                                                            )}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                            
                                            <div className="flex items-center gap-6 justify-between sm:justify-end">
                                                <div className="text-right">
                                                    <div className="text-lg font-black text-slate-900 tracking-tight">
                                                        {companyProfile?.currencySymbol || '₹'}{parseFloat(p.netSalary).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                    </div>
                                                    <div className={`text-[9px] font-black uppercase tracking-widest mt-0.5 px-2 py-0.5 rounded-lg inline-block ${p.status === 'GENERATED' ? 'bg-amber-50 text-amber-600 border border-amber-100' : 'bg-emerald-50 text-emerald-600 border border-emerald-100'}`}>
                                                        {p.status}
                                                    </div>
                                                </div>

                                                <div className="flex items-center gap-2">
                                                    {p.status === 'GENERATED' ? (
                                                        <>
                                                            <button
                                                                onClick={() => handleApprovePayroll(p)}
                                                                className="w-10 h-10 flex items-center justify-center bg-slate-100 text-slate-400 rounded-xl hover:bg-emerald-500 hover:text-white transition-all shadow-sm hover:shadow-emerald-200"
                                                                title="Verify & Finalize"
                                                            >
                                                                <FiCheckCircle size={18} />
                                                            </button>
                                                            <button
                                                                onClick={() => handleDeletePayroll(p)}
                                                                className="w-10 h-10 flex items-center justify-center bg-slate-100 text-slate-400 rounded-xl hover:bg-red-500 hover:text-white transition-all shadow-sm hover:shadow-red-200"
                                                                title="Delete Entry"
                                                            >
                                                                <FiTrash2 size={18} />
                                                            </button>
                                                        </>
                                                    ) : (
                                                        <div className="w-10 h-10 flex items-center justify-center bg-emerald-50 text-emerald-500 rounded-xl cursor-default" title="Verified & Locked">
                                                            <FiCheckCircle size={18} />
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            <ProfessionalModal
                isOpen={confirmModal.isOpen}
                onClose={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
                onConfirm={confirmModal.onConfirm}
                type={confirmModal.type}
                title={confirmModal.title}
                message={confirmModal.message}
                confirmText={confirmModal.confirmText}
                details={confirmModal.details}
            />
        </div>
    );
}
