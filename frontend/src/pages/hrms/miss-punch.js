import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { FiPlus, FiClock, FiCheck, FiX, FiCalendar } from 'react-icons/fi';

export default function MissPunchRequests() {
    const [requests, setRequests] = useState([]);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [loading, setLoading] = useState(true);
    const [user, setUser] = useState(null);
    const [formData, setFormData] = useState({
        date: '',
        checkInTime: '',
        checkOutTime: '',
        reason: ''
    });

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            setUser(JSON.parse(storedUser));
        }
        fetchRequests();
    }, []);

    const fetchRequests = async () => {
        try {
            const res = await api.get('/hrms/miss-punch');
            setRequests(res.data);
        } catch (err) {
            console.error(err);
            toast.error('Failed to load requests');
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            await api.post('/hrms/miss-punch', formData);
            toast.success('Miss punch request submitted successfully');
            setIsModalOpen(false);
            setFormData({ date: '', checkInTime: '', checkOutTime: '', reason: '' });
            fetchRequests();
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to submit request');
        }
    };

    const handleStatusUpdate = async (id, status) => {
        try {
            await api.put(`/hrms/miss-punch/${id}/status`, { status });
            toast.success(`Request ${status.toLowerCase()} successfully`);
            fetchRequests();
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to update status');
        }
    };

    const getStatusBadge = (status) => {
        const styles = {
            'PENDING': 'bg-amber-50 text-amber-600 border-amber-100',
            'APPROVED': 'bg-emerald-50 text-emerald-600 border-emerald-100',
            'REJECTED': 'bg-red-50 text-red-600 border-red-100'
        };
        return (
            <span className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border ${styles[status] || 'bg-slate-100 text-slate-500 border-slate-200'}`}>
                {status}
            </span>
        );
    };

    const isAdmin = user?.role === 'admin';

    return (
        <div className="w-full px-4 sm:px-6 py-6 font-sans space-y-6 animate-in fade-in duration-500">
            <header className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-2xl font-black text-slate-800 tracking-tight flex items-center gap-2">
                        <FiClock className="text-primary" /> Miss Punch Requests
                    </h1>
                    <p className="text-slate-500 font-medium text-sm mt-0.5">Request and track attendance corrections</p>
                </div>
                <button
                    onClick={() => setIsModalOpen(true)}
                    className="h-11 px-6 bg-primary text-white rounded-xl font-black text-xs uppercase tracking-widest shadow-lg shadow-primary/20 transition-all active:scale-95 flex items-center gap-2"
                >
                    <FiPlus /> Request Miss Punch
                </button>
            </header>

            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="sticky top-0 z-10 bg-slate-50 border-b border-slate-200">
                            <tr>
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-left">Employee</th>
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-left">Date</th>
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-left">Check-In</th>
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-left">Check-Out</th>
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-left">Reason</th>
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Status</th>
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-left">Reviewed By</th>
                                {isAdmin && <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Actions</th>}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr><td colSpan={isAdmin ? "8" : "7"} className="p-8 text-center text-slate-400">Loading...</td></tr>
                            ) : requests.length === 0 ? (
                                <tr><td colSpan={isAdmin ? "8" : "7"} className="p-8 text-center text-slate-400">No requests found</td></tr>
                            ) : (
                                requests.map(req => (
                                    <tr key={req.id} className="hover:bg-slate-50 transition-colors">
                                        <td className="px-6 py-4">
                                            <div className="font-bold text-slate-800 text-sm">{req.user?.name}</div>
                                            <div className="text-[10px] text-slate-400 font-medium">@{req.user?.username}</div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="font-bold text-slate-700 text-sm">
                                                {new Date(req.date).toLocaleDateString()}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className="px-2 py-1 bg-slate-100 text-slate-600 rounded text-xs font-bold">
                                                {req.checkInTime || 'N/A'}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-slate-600">
                                            <span className="px-2 py-1 bg-slate-100 text-slate-600 rounded text-xs font-bold">
                                                {req.checkOutTime || 'N/A'}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4">
                                            <p className="text-sm text-slate-600 max-w-xs">{req.reason}</p>
                                        </td>
                                        <td className="px-6 py-4 text-center">
                                            {getStatusBadge(req.status)}
                                        </td>
                                        <td className="px-6 py-4">
                                            {req.reviewer ? (
                                                <div>
                                                    <div className="font-bold text-slate-800 text-xs">{req.reviewer.name}</div>
                                                    <div className="text-[10px] text-slate-400 font-medium italic">
                                                        {req.reviewedAt ? new Date(req.reviewedAt).toLocaleDateString() : ''}
                                                    </div>
                                                </div>
                                            ) : (
                                                <span className="text-[10px] font-black text-slate-300 uppercase italic tracking-widest">Pending Review</span>
                                            )}
                                        </td>
                                        {isAdmin && (
                                            <td className="px-6 py-4 text-right">
                                                {req.status === 'PENDING' && (
                                                    <div className="flex justify-end gap-2">
                                                        <button
                                                            onClick={() => handleStatusUpdate(req.id, 'APPROVED')}
                                                            className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-600 rounded-lg text-[10px] font-black uppercase tracking-widest hover:bg-emerald-100 transition-colors"
                                                            title="Approve"
                                                        >
                                                            <FiCheck size={14} /> Approve
                                                        </button>
                                                        <button
                                                            onClick={() => handleStatusUpdate(req.id, 'REJECTED')}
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
                                <FiClock className="text-primary" /> Request Miss Punch
                            </h2>
                            <p className="text-sm text-slate-500 font-medium mt-1">Submit a request for missed attendance punch</p>
                        </div>
                        <form onSubmit={handleSubmit} className="p-8 space-y-6">
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                                    Date
                                </label>
                                <input
                                    required
                                    type="date"
                                    className="w-full h-11 px-4 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                                    value={formData.date}
                                    onChange={e => setFormData({ ...formData, date: e.target.value })}
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-6">
                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                                        Check-In Time
                                    </label>
                                    <input
                                        type="time"
                                        className="w-full h-11 px-4 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                                        value={formData.checkInTime}
                                        onChange={e => setFormData({ ...formData, checkInTime: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                                        Check-Out Time
                                    </label>
                                    <input
                                        type="time"
                                        className="w-full h-11 px-4 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                                        value={formData.checkOutTime}
                                        onChange={e => setFormData({ ...formData, checkOutTime: e.target.value })}
                                    />
                                </div>
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                                    Reason
                                </label>
                                <textarea
                                    required
                                    rows="3"
                                    className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-primary/20 outline-none transition-all resize-none"
                                    value={formData.reason}
                                    onChange={e => setFormData({ ...formData, reason: e.target.value })}
                                    placeholder="Explain why you missed the punch..."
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
