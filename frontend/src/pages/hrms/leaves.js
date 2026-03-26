import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import SearchableSelect from '@/components/SearchableSelect';
import { FiCalendar, FiPlus, FiCheckCircle, FiXCircle, FiClock, FiFileText, FiPrinter } from 'react-icons/fi';

export default function LeavesPage() {
    const [activeTab, setActiveTab] = useState('my-leaves');
    const [user, setUser] = useState(null);

    useEffect(() => {
        const u = JSON.parse(localStorage.getItem('user'));
        setUser(u);
    }, []);

    const isAdmin = user?.role === 'admin';

    return (
        <div className="w-full px-4 sm:px-6 py-6 font-sans space-y-6 animate-in fade-in duration-500">
            <header className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div className="flex-1">
                    <h1 className="text-2xl font-black text-slate-800 tracking-tight flex items-center gap-2">
                        <FiCalendar className="text-primary" /> Leaves Management
                    </h1>
                    <p className="text-slate-500 font-medium text-sm mt-0.5">Apply and track your leave requests</p>
                </div>
                
                <div className="flex items-center gap-3">
                    {isAdmin && (
                        <div className="flex bg-slate-100/50 p-1 rounded-xl border border-slate-200 shadow-sm">
                            {[
                                { id: 'my-leaves', label: 'My Leaves', icon: FiFileText },
                                { id: 'manage', label: 'Approve Requests', icon: FiCheckCircle }
                            ].map(tab => (
                                <button
                                    key={tab.id}
                                    onClick={() => setActiveTab(tab.id)}
                                    className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 ${
                                        activeTab === tab.id 
                                        ? 'bg-white shadow-sm text-primary' 
                                        : 'text-slate-400 hover:text-slate-600'
                                    }`}
                                >
                                    <tab.icon size={12} /> {tab.label}
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            </header>

            {activeTab === 'my-leaves' ? <MyLeaves user={user} /> : <ManageLeaves />}
        </div>
    );
}

function MyLeaves({ user }) {
    const [leaves, setLeaves] = useState([]);
    const [leaveTypes, setLeaveTypes] = useState([]);
    const [showForm, setShowForm] = useState(false);
    const [loading, setLoading] = useState(false);
    const [formData, setFormData] = useState({ startDate: '', endDate: '', reason: '', leaveTypeId: '', isHalfDay: false });

    useEffect(() => {
        if (user) {
            fetchLeaves();
            fetchLeaveTypes();
        }
    }, [user]);

    const fetchLeaves = async () => {
        setLoading(true);
        try {
            const res = await api.get(`/hrms/leaves?userId=${user.id}`);
            setLeaves(res.data);
        } catch (err) { console.error(err); }
        setLoading(false);
    };

    const fetchLeaveTypes = async () => {
        try {
            const res = await api.get('/hrms/leave-types');
            setLeaveTypes(res.data);
        } catch (err) { console.error(err); }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            const data = { ...formData, userId: user.id };
            await api.post('/hrms/leaves/apply', data);
            toast.success("Leave Applied Successfully");
            setShowForm(false);
            setFormData({ startDate: '', endDate: '', reason: '', leaveTypeId: '', isHalfDay: false });
            fetchLeaves();
        } catch (err) {
            toast.error(err.response?.data?.error || "Failed to apply");
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex justify-end sticky top-0 z-20">
                <button
                    onClick={() => setShowForm(!showForm)}
                    className={`h-11 px-6 rounded-xl font-black text-xs uppercase tracking-widest shadow-lg transition-all active:scale-95 flex items-center gap-2 ${
                        showForm 
                        ? 'bg-slate-100 text-slate-600' 
                        : 'bg-primary text-white shadow-primary/20'
                    }`}
                >
                    {showForm ? <FiXCircle /> : <FiPlus />}
                    {showForm ? 'Cancel Application' : 'Apply for Leave'}
                </button>
            </div>

            {showForm && (
                <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-xl max-w-xl mx-auto animate-in slide-in-from-top-4 duration-300">
                    <h3 className="text-lg font-black text-slate-800 mb-6 flex items-center gap-2">
                        <FiPlus className="text-primary" /> New Leave Request
                    </h3>
                    <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="md:col-span-2 space-y-1.5">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Leave Type</label>
                            <SearchableSelect
                                options={leaveTypes.map(t => ({
                                    value: t.id,
                                    label: `${t.name} (${t.isPaid ? 'Paid' : 'Unpaid'})`
                                }))}
                                value={formData.leaveTypeId}
                                onChange={val => setFormData({ ...formData, leaveTypeId: val })}
                                placeholder="Select Leave Type"
                            />
                        </div>

                        <div className="md:col-span-2 flex items-center gap-3 p-4 bg-slate-50 rounded-xl border border-slate-100">
                            <label className="relative inline-flex items-center cursor-pointer">
                                <input
                                    type="checkbox"
                                    id="halfDay"
                                    className="sr-only peer"
                                    checked={formData.isHalfDay}
                                    onChange={e => setFormData({ ...formData, isHalfDay: e.target.checked })}
                                />
                                <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all after:shadow-sm peer-checked:bg-primary"></div>
                                <span className="ml-3 text-sm font-bold text-slate-700 uppercase tracking-tight">Half Day Leave</span>
                            </label>
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Start Date</label>
                            <input required type="date" className="w-full h-11 px-4 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                                value={formData.startDate} onChange={e => {
                                    setFormData(prev => ({
                                        ...prev,
                                        startDate: e.target.value,
                                        endDate: prev.isHalfDay ? e.target.value : prev.endDate
                                    }))
                                }}
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">End Date</label>
                            <input required type="date" className="w-full h-11 px-4 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold focus:ring-2 focus:ring-primary/20 outline-none transition-all disabled:opacity-50"
                                value={formData.endDate} onChange={e => setFormData({ ...formData, endDate: e.target.value })}
                                disabled={formData.isHalfDay}
                            />
                        </div>
                        <div className="md:col-span-2 space-y-1.5">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Reason</label>
                            <textarea required className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-primary/20 outline-none transition-all" rows="3"
                                placeholder="Explain why you need leave..."
                                value={formData.reason} onChange={e => setFormData({ ...formData, reason: e.target.value })}
                            ></textarea>
                        </div>
                        <div className="md:col-span-2">
                            <button type="submit" className="w-full h-12 bg-primary text-white rounded-xl font-black text-xs uppercase tracking-widest shadow-xl shadow-primary/20 active:scale-95 transition-all">
                                Submit Leave Application
                            </button>
                        </div>
                    </form>
                </div>
            )}

            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="sticky top-0 z-10 bg-slate-50 border-b border-slate-200">
                            <tr>
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Type</th>
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Dates</th>
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Reason</th>
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Status</th>
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Applied On</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr>
                                    <td colSpan="5" className="px-6 py-20 text-center">
                                        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto"></div>
                                    </td>
                                </tr>
                            ) : leaves.length === 0 ? (
                                <tr>
                                    <td colSpan="5" className="px-6 py-20 text-center">
                                        <div className="opacity-30 space-y-2">
                                            <FiFileText size={48} className="mx-auto" />
                                            <p className="font-bold uppercase tracking-widest text-[10px]">No leave history found</p>
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                leaves.map(l => (
                                    <tr key={l.id} className="hover:bg-slate-50 transition-colors">
                                        <td className="px-6 py-4">
                                            <div className="font-bold text-slate-800 text-sm">
                                                {l.leaveType ? l.leaveType.name : 'Other'}
                                            </div>
                                            <div className="flex gap-2 mt-1">
                                                {l.isHalfDay && <span className="px-1.5 py-0.5 bg-amber-50 text-amber-600 border border-amber-100 text-[9px] rounded font-black uppercase">Half Day</span>}
                                                {l.leaveType && <span className="text-[9px] font-black uppercase text-slate-400">{l.leaveType.isPaid ? 'Paid' : 'Unpaid'}</span>}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="font-bold text-slate-700 text-sm">
                                                {new Date(l.startDate).toLocaleDateString()}
                                            </div>
                                            {!l.isHalfDay && l.startDate !== l.endDate && (
                                                <div className="text-[10px] text-slate-400 font-medium italic">to {new Date(l.endDate).toLocaleDateString()}</div>
                                            )}
                                        </td>
                                        <td className="px-6 py-4">
                                            <p className="text-sm text-slate-600 max-w-xs">{l.reason}</p>
                                        </td>
                                        <td className="px-6 py-4 text-center">
                                            <StatusBadge status={l.status} />
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <div className="text-xs text-slate-500 font-medium">{new Date(l.createdAt).toLocaleDateString()}</div>
                                            <div className="text-[10px] text-slate-400 font-medium">{new Date(l.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}

function ManageLeaves() {
    const [leaves, setLeaves] = useState([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        fetchLeaves();
    }, []);

    const fetchLeaves = async () => {
        setLoading(true);
        try {
            const res = await api.get(`/hrms/leaves`); // gets all
            setLeaves(res.data);
        } catch (err) { console.error(err); }
        setLoading(false);
    };

    const updateStatus = async (id, status) => {
        try {
            const user = JSON.parse(localStorage.getItem('user'));
            await api.put(`/hrms/leaves/${id}/status`, { status, approvedById: user.id });
            toast.success(`Request ${status}`);
            fetchLeaves();
        } catch (err) {
            toast.error("Failed to update");
        }
    };

    return (
        <div className="space-y-6">
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="sticky top-0 z-10 bg-slate-50 border-b border-slate-200">
                            <tr>
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Employee</th>
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Type</th>
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Dates</th>
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Reason</th>
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Status</th>
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr>
                                    <td colSpan="6" className="px-6 py-20 text-center">
                                        <div className="flex flex-col items-center gap-2">
                                            <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
                                            <p className="text-slate-400 font-medium italic">Fetching leave requests...</p>
                                        </div>
                                    </td>
                                </tr>
                            ) : leaves.length === 0 ? (
                                <tr>
                                    <td colSpan="6" className="px-6 py-20 text-center">
                                        <div className="max-w-xs mx-auto space-y-2 opacity-50">
                                            <FiCalendar size={48} className="mx-auto text-slate-300" />
                                            <p className="text-slate-500 font-bold">No requests found</p>
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                leaves.map(l => (
                                    <tr key={l.id} className="hover:bg-slate-50 transition-colors">
                                        <td className="px-6 py-4">
                                            <div className="font-bold text-slate-800 text-sm">{l.user?.name || l.user?.username}</div>
                                            <div className="text-[10px] text-slate-400 font-medium">Employee ID: {l.user?.id}</div>
                                        </td>
                                        <td className="px-6 py-4">
                                            {l.leaveType ? (
                                                <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-widest border ${l.leaveType.isPaid ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 'bg-red-50 text-red-600 border-red-100'}`}>
                                                    {l.leaveType.name}
                                                </span>
                                            ) : <span className="text-slate-400 text-[10px] font-black uppercase">Other</span>}
                                            {l.isHalfDay && <div className="mt-1"><span className="px-1.5 py-0.5 bg-amber-50 text-amber-600 border border-amber-100 text-[9px] font-black uppercase tracking-wider rounded">Half Day</span></div>}
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="font-bold text-slate-700 text-sm">{new Date(l.startDate).toLocaleDateString()}</div>
                                            {!l.isHalfDay && l.startDate !== l.endDate && (
                                                <div className="text-[10px] text-slate-400 font-medium italic">to {new Date(l.endDate).toLocaleDateString()}</div>
                                            )}
                                        </td>
                                        <td className="px-6 py-4">
                                            <p className="text-sm text-slate-600 max-w-xs line-clamp-2">{l.reason}</p>
                                        </td>
                                        <td className="px-6 py-4 text-center">
                                            <StatusBadge status={l.status} />
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center justify-center gap-2">
                                                {l.status === 'PENDING' && (
                                                    <>
                                                        <button
                                                            onClick={() => updateStatus(l.id, 'APPROVED')}
                                                            className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-600 rounded-lg text-xs font-black uppercase tracking-widest hover:bg-emerald-100 transition-colors"
                                                        >
                                                            <FiCheckCircle size={14} /> Approve
                                                        </button>
                                                        <button
                                                            onClick={() => updateStatus(l.id, 'REJECTED')}
                                                            className="flex items-center gap-1.5 px-3 py-1.5 bg-red-50 text-red-600 rounded-lg text-xs font-black uppercase tracking-widest hover:bg-red-100 transition-colors"
                                                        >
                                                            <FiXCircle size={14} /> Reject
                                                        </button>
                                                    </>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}

function StatusBadge({ status }) {
    const colors = {
        'PENDING': 'bg-amber-50 text-amber-600 border-amber-100',
        'APPROVED': 'bg-emerald-50 text-emerald-600 border-emerald-100',
        'REJECTED': 'bg-red-50 text-red-600 border-red-100'
    };
    return (
        <span className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border ${colors[status] || 'bg-slate-100 text-slate-500 border-slate-200'}`}>
            {status}
        </span>
    );
}
