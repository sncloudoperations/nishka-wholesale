import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { useTheme } from '@/context/ThemeContext';
import { 
    FiList, FiSearch, FiRefreshCw, FiClock, FiUser, FiActivity, FiGlobe, FiAlertCircle 
} from 'react-icons/fi';
import Head from 'next/head';
import { toast } from 'react-toastify';

export default function AMLAuditLogs() {
    const { theme } = useTheme();
    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [pagination, setPagination] = useState({ page: 1, limit: 50, total: 0, pages: 1 });

    useEffect(() => {
        fetchLogs();
    }, [pagination.page, searchQuery]);

    const fetchLogs = async () => {
        try {
            setLoading(true);
            const res = await api.get('/aml/audit', {
                params: {
                    page: pagination.page,
                    limit: pagination.limit,
                    search: searchQuery
                }
            });
            setLogs(res.data.logs);
            setPagination(prev => ({ ...prev, ...res.data.pagination }));
        } catch (error) {
            console.error('Fetch Audit Logs Error:', error);
            toast.error('Failed to load audit logs');
        } finally {
            setLoading(false);
        }
    };

    const formatDate = (dateString) => {
        const date = new Date(dateString);
        return new Intl.DateTimeFormat('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
        }).format(date);
    };

    const getActionBadge = (action) => {
        const styles = {
            'KYC_UPDATE': 'bg-blue-50 text-blue-600 border-blue-100',
            'STR_CREATED': 'bg-amber-50 text-amber-600 border-amber-100',
            'AML_DECISION': 'bg-purple-50 text-purple-600 border-purple-100',
            'SYSTEM_SYNC': 'bg-slate-50 text-slate-600 border-slate-100'
        };

        return (
            <span className={`px-2 py-1 rounded-md text-[10px] font-black uppercase tracking-wider border ${styles[action] || 'bg-slate-50 text-slate-500 border-slate-100'}`}>
                {action.replace(/_/g, ' ')}
            </span>
        );
    };

    return (
        <div className="max-w-7xl mx-auto space-y-8 pb-12">
            <Head>
                <title>AML Audit Logs | {theme.companyProfile?.companyName || 'Jewellery ERP'}</title>
            </Head>

            <div className="flex justify-between items-end">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800 tracking-tight flex items-center gap-3">
                        <FiList className="text-primary" /> Compliance Audit Trail
                    </h1>
                    <p className="text-slate-500 text-sm">Review all regulatory actions and system decisions.</p>
                </div>
                <button 
                    onClick={() => fetchLogs()}
                    className="p-3 bg-white border border-slate-200 rounded-2xl text-slate-400 hover:text-primary hover:border-primary transition-all shadow-sm"
                >
                    <FiRefreshCw className={loading ? 'animate-spin' : ''} />
                </button>
            </div>

            <div className="bg-white border border-slate-200 rounded-[32px] overflow-hidden shadow-sm">
                <div className="p-6 border-b border-slate-100 flex items-center gap-4">
                    <div className="relative flex-1">
                        <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input 
                            type="text"
                            placeholder="Search by action or details..."
                            className="w-full pl-12 pr-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl outline-none focus:bg-white focus:border-primary transition-all text-sm font-bold shadow-inner"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                </div>

                <div className="overflow-x-auto min-h-[500px]">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50/50">
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100">Timestamp</th>
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100">User</th>
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100">Action</th>
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100">Details</th>
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100">IP Address</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                            {loading ? (
                                Array(5).fill(0).map((_, i) => (
                                    <tr key={i} className="animate-pulse">
                                        <td colSpan="5" className="px-6 py-4 bg-slate-50/20"></td>
                                    </tr>
                                ))
                            ) : logs.length > 0 ? (
                                logs.map((log) => (
                                    <tr key={log.id} className="hover:bg-slate-50/50 transition-colors group">
                                        <td className="px-6 py-5">
                                            <div className="flex items-center gap-3">
                                                <div className="p-2 bg-slate-100 text-slate-400 rounded-lg group-hover:bg-primary/10 group-hover:text-primary transition-colors">
                                                    <FiClock size={14} />
                                                </div>
                                                <span className="text-xs font-bold text-slate-700">{formatDate(log.createdAt)}</span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-5">
                                            <div className="flex items-center gap-3">
                                                <div className="w-8 h-8 bg-slate-100 text-slate-500 rounded-full flex items-center justify-center text-[10px] font-black border border-white shadow-sm">
                                                    {(log.user?.name || log.user?.username || '?')[0].toUpperCase()}
                                                </div>
                                                <div>
                                                    <p className="text-xs font-bold text-slate-800">{log.user?.name || 'System'}</p>
                                                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-tighter">@{log.user?.username || 'system'}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-5">
                                            {getActionBadge(log.action)}
                                        </td>
                                        <td className="px-6 py-5">
                                            <p className="text-xs font-medium text-slate-600 max-w-md">{log.details}</p>
                                        </td>
                                        <td className="px-6 py-5">
                                            <div className="flex items-center gap-2 text-[10px] font-bold text-slate-400">
                                                <FiGlobe /> {log.ipAddress || '0.0.0.0'}
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan="5" className="px-6 py-20 text-center">
                                        <div className="flex flex-col items-center justify-center text-slate-300">
                                            <FiActivity size={48} className="mb-4 opacity-20" />
                                            <p className="text-sm font-bold">No logs found</p>
                                            <p className="text-xs">Try adjusting your search terms.</p>
                                        </div>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                {pagination.pages > 1 && (
                    <div className="p-6 border-t border-slate-100 bg-slate-50/30 flex justify-between items-center">
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                            Showing {logs.length} of {pagination.total} entries
                        </p>
                        <div className="flex gap-2">
                            <button 
                                onClick={() => setPagination(p => ({ ...p, page: Math.max(1, p.page - 1) }))}
                                disabled={pagination.page === 1}
                                className="px-4 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-600 disabled:opacity-30 hover:shadow-md transition-all active:scale-95"
                            >
                                Previous
                            </button>
                            <button 
                                onClick={() => setPagination(p => ({ ...p, page: Math.min(p.pages, p.page + 1) }))}
                                disabled={pagination.page === pagination.pages}
                                className="px-4 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-600 disabled:opacity-30 hover:shadow-md transition-all active:scale-95"
                            >
                                Next
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
