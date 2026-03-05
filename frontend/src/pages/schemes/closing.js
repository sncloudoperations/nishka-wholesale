import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { FiFilter, FiCheckCircle, FiXCircle, FiTrendingUp, FiUser, FiCalendar, FiArrowRight } from 'react-icons/fi';

export default function SchemeClosing() {
    const [registrations, setRegistrations] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filterStatus, setFilterStatus] = useState('ACTIVE');
    const [processingId, setProcessingId] = useState(null);

    useEffect(() => {
        fetchRegistrations();
    }, [filterStatus]);

    const fetchRegistrations = async () => {
        try {
            setLoading(true);
            const res = await api.get(`/schemes/registrations?status=${filterStatus}`);
            setRegistrations(res.data);
        } catch (error) {
            console.error('Error fetching registrations:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleAction = async (regId, newStatus) => {
        const actionText = newStatus === 'COMPLETED' ? 'complete' : 'close/cancel';
        if (!confirm(`Are you sure you want to ${actionText} this scheme account?`)) return;

        setProcessingId(regId);
        try {
            await api.put(`/schemes/registrations/${regId}/close`, {
                status: newStatus,
                remarks: `Closed on ${new Date().toLocaleDateString()}`
            });
            fetchRegistrations();
        } catch (error) {
            alert('Error updating status');
        } finally {
            setProcessingId(null);
        }
    };

    return (
        <div className="p-6">
            <div className="flex justify-between items-center mb-8">
                <div>
                    <h1 className="text-2xl font-black text-slate-800 tracking-tight">Scheme Management</h1>
                    <p className="text-slate-500 font-medium">Monitor active schemes and process completions</p>
                </div>

                <div className="flex bg-slate-100 p-1 rounded-2xl border border-slate-200">
                    {['ACTIVE', 'COMPLETED', 'CLOSED'].map(status => (
                        <button
                            key={status}
                            onClick={() => setFilterStatus(status)}
                            className={`px-6 py-2 rounded-xl text-xs font-bold transition-all ${filterStatus === status ? 'bg-white text-primary shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
                        >
                            {status}
                        </button>
                    ))}
                </div>
            </div>

            {loading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {[1, 2, 3].map(i => (
                        <div key={i} className="h-64 bg-slate-100 rounded-3xl animate-pulse"></div>
                    ))}
                </div>
            ) : registrations.length === 0 ? (
                <div className="bg-white rounded-3xl border border-dashed border-slate-200 p-20 text-center">
                    <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-200">
                        <FiFilter size={40} />
                    </div>
                    <h3 className="text-xl font-bold text-slate-400">No {filterStatus.toLowerCase()} schemes found</h3>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {registrations.map((reg) => {
                        const progress = (reg.emis.length / reg.scheme.durationMonths) * 100;
                        const isMature = reg.emis.length >= reg.scheme.durationMonths;

                        return (
                            <div key={reg.id} className="bg-white rounded-3xl border border-slate-100 shadow-xl shadow-slate-200/40 overflow-hidden hover:shadow-2xl hover:scale-[1.01] transition-all group">
                                <div className="p-6">
                                    <div className="flex justify-between items-start mb-4">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 bg-slate-50 rounded-xl flex items-center justify-center text-slate-400 group-hover:bg-primary-light group-hover:text-primary transition-colors">
                                                <FiUser />
                                            </div>
                                            <div>
                                                <h3 className="font-bold text-slate-800 leading-tight">{reg.customer?.name}</h3>
                                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{reg.accountNumber}</p>
                                            </div>
                                        </div>
                                        {isMature && reg.status === 'ACTIVE' && (
                                            <div className="px-2 py-1 bg-green-100 text-green-600 text-[9px] font-black rounded-lg animate-pulse uppercase tracking-tighter">Mature</div>
                                        )}
                                    </div>

                                    <div className="space-y-4 mb-6">
                                        <div className="flex justify-between text-xs font-medium">
                                            <span className="text-slate-400">EMI Progress</span>
                                            <span className="text-slate-700 font-bold">{reg.emis.length} / {reg.scheme.durationMonths}</span>
                                        </div>
                                        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                                            <div
                                                className={`h-full rounded-full transition-all duration-1000 ${isMature ? 'bg-green-500' : 'bg-primary'}`}
                                                style={{ width: `${Math.min(progress, 100)}%` }}
                                            ></div>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-4 bg-slate-50 rounded-2xl p-4 mb-6">
                                        <div>
                                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Total Paid</p>
                                            <p className="text-lg font-black text-slate-800">₹{Number(reg.totalPaidAmount).toLocaleString()}</p>
                                        </div>
                                        <div>
                                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Scheme</p>
                                            <p className="text-sm font-bold text-slate-600 truncate">{reg.scheme.name}</p>
                                        </div>
                                    </div>

                                    {reg.status === 'ACTIVE' && (
                                        <div className="flex gap-2">
                                            <button
                                                onClick={() => handleAction(reg.id, 'COMPLETED')}
                                                disabled={processingId === reg.id}
                                                className="flex-1 py-3 bg-green-600 text-white text-xs font-bold rounded-xl shadow-lg shadow-green-900/10 hover:shadow-green-900/20 active:scale-95 transition-all flex items-center justify-center gap-2"
                                            >
                                                <FiCheckCircle /> Complete
                                            </button>
                                            <button
                                                onClick={() => handleAction(reg.id, 'CLOSED')}
                                                disabled={processingId === reg.id}
                                                className="flex-1 py-3 bg-slate-100 text-slate-600 text-xs font-bold rounded-xl hover:bg-red-50 hover:text-red-600 transition-all flex items-center justify-center gap-2"
                                            >
                                                <FiXCircle /> Close
                                            </button>
                                        </div>
                                    )}

                                    {reg.status !== 'ACTIVE' && (
                                        <div className="py-3 px-4 bg-slate-50 text-slate-400 text-xs font-bold rounded-xl text-center flex items-center justify-center gap-2 uppercase tracking-widest">
                                            Status: {reg.status}
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
