import { useState, useEffect } from 'react';
import api from '@/lib/api';
import {
    FiClock, FiSearch, FiFilter, FiCheckCircle, FiChevronRight,
    FiUser, FiLayers, FiPrinter
} from 'react-icons/fi';
import { toast } from 'react-toastify';
import { useTheme } from '@/context/ThemeContext';
import Head from 'next/head';

const STATUS_COLORS = {
    RECEIVED: 'bg-slate-100 text-slate-600 border-slate-200',
    IN_PROGRESS: 'bg-amber-50 text-amber-600 border-amber-200',
    READY: 'bg-blue-50 text-blue-600 border-blue-200',
    DELIVERED: 'bg-emerald-50 text-emerald-600 border-emerald-200',
    CANCELLED: 'bg-red-50 text-red-600 border-red-200',
};

export default function RepairTrack() {
    const { theme } = useTheme();
    const [repairs, setRepairs] = useState([]);
    const [loading, setLoading] = useState(false);
    const [filterStatus, setFilterStatus] = useState('');
    const [search, setSearch] = useState('');
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [currentUser, setCurrentUser] = useState(null);

    // Modal
    const [confirmModal, setConfirmModal] = useState({ show: false, repair: null, newStatus: '' });

    useEffect(() => {
        const user = JSON.parse(localStorage.getItem('user') || '{}');
        setCurrentUser(user);
        fetchRepairs();
    }, [filterStatus, search, page]);

    const fetchRepairs = async () => {
        setLoading(true);
        try {
            const { data } = await api.get('/repairs', {
                params: {
                    status: filterStatus || undefined,
                    search: search || undefined,
                    page,
                    limit: 15
                }
            });
            setRepairs(data.repairs || []);
            setTotalPages(data.pages || 1);
        } catch (error) {
            toast.error('Failed to load repairs');
        } finally {
            setLoading(false);
        }
    };

    const handleStatusChange = async () => {
        const { repair, newStatus } = confirmModal;
        try {
            await api.put(`/repairs/${repair.id}/status`, { status: newStatus });
            toast.success(`Repair ${repair.repairNo} status updated to ${newStatus}`);
            fetchRepairs();
            setConfirmModal({ show: false, repair: null, newStatus: '' });
        } catch (error) {
            toast.error(error.response?.data?.error || 'Failed to update status');
        }
    };

    return (
        <div className="min-h-screen bg-slate-50/50">
            <Head>
                <title>Repair Tracking | {theme.companyProfile?.companyName}</title>
            </Head>

            {/* Header */}
            <div className="bg-white border-b border-slate-200 px-6 py-4 sticky top-0 z-30">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl flex items-center justify-center relative overflow-hidden">
                            <div className="absolute inset-0 bg-primary opacity-10" style={{ backgroundColor: theme.primaryColor }}></div>
                            <FiClock size={16} className="text-primary" style={{ color: theme.primaryColor }} />
                        </div>
                        <div>
                            <h1 className="text-lg font-black text-slate-800 tracking-tight">Repair Tracking</h1>
                            <p className="text-[10px] text-slate-400 font-medium uppercase tracking-widest">Monitor & Update Job Statuses</p>
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-4 mt-4">
                    <div className="relative flex-1 max-w-sm">
                        <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                        <input
                            type="text"
                            placeholder="Search by Repair No, Customer Name, Phone..."
                            className="input w-full pl-9 h-9 text-xs"
                            value={search}
                            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                        />
                    </div>
                    <div className="relative">
                        <FiFilter className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                        <select
                            className="input pl-9 h-9 text-xs font-bold appearance-none bg-white pr-8"
                            value={filterStatus}
                            onChange={(e) => { setFilterStatus(e.target.value); setPage(1); }}
                        >
                            <option value="">All Statuses</option>
                            <option value="RECEIVED">Received</option>
                            <option value="IN_PROGRESS">In Progress</option>
                            <option value="READY">Ready</option>
                            <option value="DELIVERED">Delivered</option>
                            <option value="CANCELLED">Cancelled</option>
                        </select>
                    </div>
                </div>
            </div>

            <div className="p-6 max-w-7xl mx-auto space-y-4">
                {loading ? (
                    <div className="text-center py-12 text-slate-400 text-sm font-bold animate-pulse">
                        Loading Repair Jobs...
                    </div>
                ) : repairs.length === 0 ? (
                    <div className="text-center py-12 text-slate-400">
                        <FiLayers size={32} className="mx-auto mb-3 opacity-50" />
                        <p className="text-sm font-bold">No repairs found</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {repairs.map(job => (
                            <div key={job.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 hover:border-slate-300 transition-colors group relative overflow-hidden">

                                <div className="flex items-start justify-between mb-4">
                                    <div>
                                        <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{job.branch?.name || 'Branch'}</div>
                                        <div className="font-mono text-sm font-black text-slate-800">{job.repairNo}</div>
                                    </div>
                                    <div className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-wider border ${STATUS_COLORS[job.status] || STATUS_COLORS.RECEIVED}`}>
                                        {job.status.replace('_', ' ')}
                                    </div>
                                </div>

                                <div className="space-y-3">
                                    <div className="flex items-center gap-2 text-sm text-slate-600">
                                        <FiUser size={14} className="text-slate-400" />
                                        <span className="font-bold">{job.customer?.name}</span>
                                        <span className="text-xs text-slate-400 ml-auto">{job.customer?.phone}</span>
                                    </div>

                                    <div className="flex items-center gap-2 text-sm text-slate-600">
                                        <FiLayers size={14} className="text-slate-400" />
                                        <span className="text-xs font-bold">{job._count?.items} Item(s)</span>
                                    </div>

                                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                                        <div className="text-slate-400">
                                            Est &middot; <span className="font-bold text-slate-700">₹{parseFloat(job.totalEstimatedCost).toLocaleString()}</span>
                                        </div>
                                        <div className="text-slate-400 text-[10px] uppercase font-bold tracking-wider">
                                            Due {job.expectedDeliveryDate ? new Date(job.expectedDeliveryDate).toLocaleDateString() : 'N/A'}
                                        </div>
                                    </div>
                                </div>

                                {/* Quick Actions Overlay */}
                                {job.status !== 'DELIVERED' && job.status !== 'CANCELLED' && (
                                    <div className="absolute inset-0 bg-white/95 backdrop-blur-sm border-t border-slate-100 p-4 translate-y-full group-hover:translate-y-0 transition-transform flex flex-col justify-end gap-2">
                                        <div className="text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1 text-center">Update Status</div>

                                        {job.status === 'RECEIVED' && (
                                            <button onClick={() => setConfirmModal({ show: true, repair: job, newStatus: 'IN_PROGRESS' })} className="w-full py-2 rounded-xl text-xs font-black uppercase tracking-wider bg-amber-50 text-amber-600 hover:bg-amber-100 transition-colors">
                                                Start Processing
                                            </button>
                                        )}
                                        {job.status === 'IN_PROGRESS' && (
                                            <button onClick={() => setConfirmModal({ show: true, repair: job, newStatus: 'READY' })} className="w-full py-2 rounded-xl text-xs font-black uppercase tracking-wider bg-blue-50 text-blue-600 hover:bg-blue-100 transition-colors">
                                                Mark as Ready
                                            </button>
                                        )}
                                        <button className="w-full py-2 rounded-xl text-xs font-black uppercase tracking-wider border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors">
                                            View Details
                                        </button>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Pagination Controls... */}

            {/* Confirm Modal */}
            {confirmModal.show && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm shadow-xl" onClick={() => setConfirmModal({ show: false, repair: null, newStatus: '' })}></div>
                    <div className="relative bg-white rounded-3xl p-6 shadow-2xl w-full max-w-sm text-center">
                        <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-500 flex items-center justify-center mx-auto mb-4">
                            <FiCheckCircle size={24} />
                        </div>
                        <h3 className="text-lg font-black text-slate-800 tracking-tight mb-2">Update Status</h3>
                        <p className="text-sm text-slate-500 mb-6">
                            Mark repair <span className="font-mono font-black text-slate-700">{confirmModal.repair?.repairNo}</span> as <span className="font-black text-slate-800">{confirmModal.newStatus.replace('_', ' ')}</span>?
                        </p>
                        <div className="flex gap-3">
                            <button
                                onClick={() => setConfirmModal({ show: false, repair: null, newStatus: '' })}
                                className="flex-1 px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleStatusChange}
                                className="flex-1 px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider text-white transition-all active:scale-95"
                                style={{ backgroundColor: theme.primaryColor }}
                            >
                                Confirm
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
