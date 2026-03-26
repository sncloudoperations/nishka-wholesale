import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { FiPlus, FiDollarSign, FiCheck, FiX, FiCheckCircle } from 'react-icons/fi';

export default function SalaryAdvance() {
    const [advances, setAdvances] = useState([]);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [loading, setLoading] = useState(true);
    const [user, setUser] = useState(null);
    const [companyProfile, setCompanyProfile] = useState(null);
    const [formData, setFormData] = useState({
        amount: '',
        reason: ''
    });

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            setUser(JSON.parse(storedUser));
        }
        fetchAdvances();
        fetchCompanyProfile();
    }, []);

    const fetchAdvances = async () => {
        try {
            const res = await api.get('/hrms/salary-advance');
            setAdvances(res.data);
        } catch (err) {
            console.error(err);
            toast.error('Failed to load advances');
        } finally {
            setLoading(false);
        }
    };

    const fetchCompanyProfile = async () => {
        try {
            const res = await api.get('/company');
            setCompanyProfile(res.data);
        } catch (err) {
            console.error(err);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            await api.post('/hrms/salary-advance', formData);
            toast.success('Salary advance request submitted successfully');
            setIsModalOpen(false);
            setFormData({ amount: '', reason: '' });
            fetchAdvances();
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to submit request');
        }
    };

    const handleStatusUpdate = async (id, status) => {
        try {
            await api.put(`/hrms/salary-advance/${id}/status`, { status });
            toast.success(`Request ${status.toLowerCase()} successfully`);
            fetchAdvances();
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to update status');
        }
    };

    const getStatusBadge = (advance) => {
        if (advance.deductedInPayroll) {
            return (
                <span className="px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border bg-slate-100 text-slate-500 border-slate-200">
                    DEDUCTED
                </span>
            );
        }

        const styles = {
            'PENDING': 'bg-amber-50 text-amber-600 border-amber-100',
            'APPROVED': 'bg-emerald-50 text-emerald-600 border-emerald-100',
            'REJECTED': 'bg-red-50 text-red-600 border-red-100'
        };
        return (
            <span className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border ${styles[advance.status] || 'bg-slate-100 text-slate-500 border-slate-200'}`}>
                {advance.status}
            </span>
        );
    };

    const isAdmin = user?.role === 'admin';
    const currencySymbol = companyProfile?.currencySymbol || '₹';

    // Calculate pending approved advances total
    const pendingTotal = advances
        .filter(a => a.status === 'APPROVED' && !a.deductedInPayroll)
        .reduce((sum, a) => sum + parseFloat(a.amount), 0);

    return (
        <div className="w-full px-4 sm:px-6 py-6 font-sans space-y-6 animate-in fade-in duration-500">
            <header className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-2xl font-black text-slate-800 tracking-tight flex items-center gap-2">
                        <FiDollarSign className="text-primary" /> Salary Advance
                    </h1>
                    <p className="text-slate-500 font-medium text-sm mt-0.5">Request and manage salary advances</p>
                </div>
                <button
                    onClick={() => setIsModalOpen(true)}
                    className="h-11 px-6 bg-primary text-white rounded-xl font-black text-xs uppercase tracking-widest shadow-lg shadow-primary/20 transition-all active:scale-95 flex items-center gap-2"
                >
                    <FiPlus /> Request Advance
                </button>
            </header>

            {/* Pending Advances Alert */}
            {!isAdmin && pendingTotal > 0 && (
                <div className="bg-amber-50 border border-amber-200/50 rounded-2xl p-5 flex items-start gap-4 animate-in slide-in-from-left-4 duration-500">
                    <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center flex-shrink-0 text-amber-600">
                        <FiCheckCircle size={20} />
                    </div>
                    <div>
                        <p className="text-xs font-black text-amber-900 uppercase tracking-widest mb-1">Pending Deduction</p>
                        <p className="text-sm text-amber-700 font-medium">
                            You have <span className="font-black">{currencySymbol}{pendingTotal.toFixed(2)}</span> in approved advances that will be deducted from your next salary.
                        </p>
                    </div>
                </div>
            )}

            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="sticky top-0 z-10 bg-slate-50 border-b border-slate-200">
                            <tr>
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-left">Employee</th>
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Amount</th>
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-left">Reason</th>
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-left">Request Date</th>
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Status</th>
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-left">Approved By</th>
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-left">Deducted In</th>
                                {isAdmin && <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Actions</th>}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr><td colSpan={isAdmin ? "8" : "7"} className="p-8 text-center text-slate-400">Loading...</td></tr>
                            ) : advances.length === 0 ? (
                                <tr><td colSpan={isAdmin ? "8" : "7"} className="p-8 text-center text-slate-400">No advance requests found</td></tr>
                            ) : (
                                advances.map(adv => (
                                    <tr key={adv.id} className="hover:bg-slate-50 transition-colors">
                                        <td className="px-6 py-4">
                                            <div className="font-bold text-slate-800 text-sm">{adv.user?.name}</div>
                                            <div className="text-[10px] text-slate-400 font-medium italic">@{adv.user?.username}</div>
                                            {adv.user?.employeeProfile?.basicSalary && (
                                                <div className="text-[10px] font-black text-slate-400 uppercase tracking-tighter mt-1 bg-slate-50 px-1.5 py-0.5 rounded border border-slate-100 inline-block">
                                                    Sal: {currencySymbol}{parseFloat(adv.user.employeeProfile.basicSalary).toFixed(2)}
                                                </div>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <span className="font-bold text-primary text-sm">
                                                {currencySymbol}{parseFloat(adv.amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4">
                                            <p className="text-sm text-slate-600 max-w-xs">{adv.reason}</p>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="text-sm font-bold text-slate-700">{new Date(adv.requestDate).toLocaleDateString()}</div>
                                        </td>
                                        <td className="px-6 py-4 text-center">
                                            {getStatusBadge(adv)}
                                        </td>
                                        <td className="px-6 py-4">
                                            {adv.approver ? (
                                                <div>
                                                    <div className="font-bold text-slate-800 text-xs">{adv.approver.name}</div>
                                                    <div className="text-[10px] text-slate-400 font-medium italic">
                                                        {adv.approvedAt ? new Date(adv.approvedAt).toLocaleDateString() : ''}
                                                    </div>
                                                </div>
                                            ) : (
                                                <span className="text-[10px] font-black text-slate-300 uppercase italic tracking-widest">Pending Review</span>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 text-slate-600">
                                            {adv.payroll ? (
                                                <div>
                                                    <div className="font-medium">{adv.payroll.month} {adv.payroll.year}</div>
                                                    <div className="text-xs text-slate-400">
                                                        Net: {currencySymbol}{parseFloat(adv.payroll.netSalary).toFixed(2)}
                                                    </div>
                                                </div>
                                            ) : '-'}
                                        </td>
                                        {isAdmin && (
                                            <td className="px-6 py-4 text-right">
                                                {adv.status === 'PENDING' && (
                                                    <div className="flex justify-end gap-2">
                                                        <button
                                                            onClick={() => handleStatusUpdate(adv.id, 'APPROVED')}
                                                            className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-600 rounded-lg text-[10px] font-black uppercase tracking-widest hover:bg-emerald-100 transition-colors"
                                                            title="Approve"
                                                        >
                                                            <FiCheck size={14} /> Approve
                                                        </button>
                                                        <button
                                                            onClick={() => handleStatusUpdate(adv.id, 'REJECTED')}
                                                            className="flex items-center gap-1.5 px-3 py-1.5 bg-red-50 text-red-600 rounded-lg text-[10px] font-black uppercase tracking-widest hover:bg-red-100 transition-colors"
                                                            title="Reject"
                                                        >
                                                            <FiX size={14} /> Reject
                                                        </button>
                                                    </div>
                                                )}
                                            </td>
                                        )}
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Request Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4 animate-in fade-in duration-300">
                    <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full overflow-hidden border border-white/20 animate-in zoom-in-95 duration-300">
                        <div className="p-8 border-b border-slate-100 bg-slate-50/50">
                            <h2 className="text-xl font-black text-slate-800 tracking-tight flex items-center gap-2">
                                <FiDollarSign className="text-primary" /> Request Salary Advance
                            </h2>
                            <p className="text-sm text-slate-500 font-medium mt-1">Submit a request for salary advance</p>
                        </div>
                        <form onSubmit={handleSubmit} className="p-8 space-y-6">
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                                    Amount ({currencySymbol})
                                </label>
                                <input
                                    required
                                    type="number"
                                    step="0.01"
                                    min="0.01"
                                    className="w-full h-12 px-5 bg-slate-50 border border-slate-200 rounded-xl text-xl font-black focus:ring-2 focus:ring-primary/20 outline-none transition-all placeholder:text-slate-300"
                                    value={formData.amount}
                                    onChange={e => setFormData({ ...formData, amount: e.target.value })}
                                    placeholder="0.00"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                                    Reason
                                </label>
                                <textarea
                                    required
                                    rows="4"
                                    className="w-full p-5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-primary/20 outline-none transition-all resize-none"
                                    value={formData.reason}
                                    onChange={e => setFormData({ ...formData, reason: e.target.value })}
                                    placeholder="Explain why you need the advance..."
                                />
                            </div>
                            <div className="flex gap-4 pt-4">
                                <button
                                    type="button"
                                    onClick={() => setIsModalOpen(false)}
                                    className="flex-1 h-12 border border-slate-200 rounded-xl font-black text-xs uppercase tracking-widest text-slate-500 hover:bg-slate-50 transition-all active:scale-95"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="flex-1 h-12 bg-primary text-white rounded-xl font-black text-xs uppercase tracking-widest hover:shadow-lg shadow-primary/20 transition-all active:scale-95"
                                >
                                    Submit Request
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
