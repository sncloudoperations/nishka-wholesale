import { useState, useEffect, useRef } from 'react';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { FiSearch, FiFilter, FiCalendar, FiMapPin, FiServer, FiUser, FiClock, FiDownload, FiCheckCircle, FiXCircle } from 'react-icons/fi';
import { formatDateTime } from '@/utils/dateUtils';
import { initSocket, getSocket } from '@/utils/socket';

export default function PunchingHistory() {
    const [logs, setLogs] = useState([]);
    const [branches, setBranches] = useState([]);
    const [machines, setMachines] = useState([]);
    const [loading, setLoading] = useState(true);

    // Filters
    const [filters, setFilters] = useState({
        startDate: new Date().toISOString().split('T')[0],
        endDate: new Date().toISOString().split('T')[0],
        branchId: '',
        biometricId: '',
        search: ''
    });

    useEffect(() => {
        fetchMetadata();
        fetchLogs();

        // Socket Integration
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            const user = JSON.parse(storedUser);
            initSocket(user.id);
            const socket = getSocket();

            if (socket) {
                socket.on('new_biometric_log', (data) => {
                    console.log('Real-time Biometric Update:', data);
                    // Only toast if it's currently relevant? Or just toast and refresh.
                    fetchLogs();
                });

                return () => {
                    socket.off('new_biometric_log');
                };
            }
        }
    }, []);

    const fetchMetadata = async () => {
        try {
            const [branchRes, machineRes] = await Promise.all([
                api.get('/branches'),
                api.get('/hrms/biometric/machines')
            ]);
            setBranches(branchRes.data);
            setMachines(machineRes.data);
        } catch (err) {
            console.error('Failed to fetch metadata:', err);
        }
    };

    const fetchLogs = async (currentFilters = filters) => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (currentFilters.startDate) params.append('startDate', currentFilters.startDate);
            if (currentFilters.endDate) params.append('endDate', currentFilters.endDate);
            if (currentFilters.branchId) params.append('branchId', currentFilters.branchId);
            if (currentFilters.biometricId) params.append('biometricId', currentFilters.biometricId);
            if (currentFilters.search) params.append('search', currentFilters.search);

            const { data } = await api.get(`/hrms/biometric/punch-history?${params.toString()}`);
            setLogs(data);
        } catch (err) {
            toast.error('Failed to fetch punching history');
        } finally {
            setLoading(false);
        }
    };

    const handleFilterChange = (e) => {
        const { name, value } = e.target;
        setFilters(prev => ({ ...prev, [name]: value }));
    };

    const applyFilters = () => {
        fetchLogs();
    };

    const resetFilters = () => {
        const reset = {
            startDate: new Date().toISOString().split('T')[0],
            endDate: new Date().toISOString().split('T')[0],
            branchId: '',
            biometricId: '',
            search: ''
        };
        setFilters(reset);
        fetchLogs(reset);
    };

    return (
        <div className="w-full px-4 sm:px-6 py-6 font-sans space-y-6 animate-in fade-in duration-500">
            <header className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-2xl font-black text-slate-800 tracking-tight flex items-center gap-2">
                        <FiClock className="text-primary" /> Punching History
                    </h1>
                    <p className="text-slate-500 font-medium text-sm mt-0.5">View raw logs and punches from biometric machines</p>
                </div>
                <div className="flex items-center gap-3 ml-auto">
                    <div className="bg-white px-5 py-3 rounded-2xl border border-slate-100 shadow-sm flex flex-col items-center justify-center min-w-[120px]">
                        <span className="text-xl font-black text-primary">{logs.length}</span>
                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest mt-0.5">Total Records</span>
                    </div>
                </div>
            </header>

            {/* Filter Bar */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-wrap items-end gap-4 overflow-visible">
                <div className="flex-1 min-w-[200px] space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Search</label>
                    <div className="relative">
                        <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            name="search"
                            placeholder="Employee or Device ID..."
                            value={filters.search}
                            onChange={handleFilterChange}
                            onKeyPress={(e) => e.key === 'Enter' && applyFilters()}
                            className="w-full pl-10 pr-4 h-10 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                        />
                    </div>
                </div>
                <div className="w-40 space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Start Date</label>
                    <div className="relative">
                        <FiCalendar className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            type="date"
                            name="startDate"
                            value={filters.startDate}
                            onChange={handleFilterChange}
                            className="w-full pl-10 pr-3 h-10 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                        />
                    </div>
                </div>
                <div className="w-40 space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">End Date</label>
                    <div className="relative">
                        <FiCalendar className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            type="date"
                            name="endDate"
                            value={filters.endDate}
                            onChange={handleFilterChange}
                            className="w-full pl-10 pr-3 h-10 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                        />
                    </div>
                </div>
                <div className="w-44 space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Branch</label>
                    <div className="relative">
                        <FiMapPin className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <select
                            name="branchId"
                            value={filters.branchId}
                            onChange={handleFilterChange}
                            className="w-full pl-10 pr-3 h-10 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-primary/20 outline-none appearance-none font-medium"
                        >
                            <option value="">All Branches</option>
                            {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                        </select>
                    </div>
                </div>
                <div className="w-44 space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Machine</label>
                    <div className="relative">
                        <FiServer className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <select
                            name="biometricId"
                            value={filters.biometricId}
                            onChange={handleFilterChange}
                            className="w-full pl-10 pr-3 h-10 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-primary/20 outline-none appearance-none font-medium"
                        >
                            <option value="">All Machines</option>
                            {machines.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                        </select>
                    </div>
                </div>
                <div className="flex gap-2 ml-auto">
                    <button
                        onClick={applyFilters}
                        className="h-10 px-6 bg-primary text-white rounded-lg font-black text-[10px] uppercase tracking-widest shadow-lg shadow-primary/20 active:scale-95 transition-all"
                    >
                        Apply
                    </button>
                    <button
                        onClick={resetFilters}
                        className="h-10 px-4 bg-slate-100 text-slate-500 rounded-lg font-black text-[10px] uppercase tracking-widest hover:bg-slate-200 active:scale-95 transition-all"
                    >
                        Reset
                    </button>
                </div>
            </div>

            {/* Table */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="sticky top-0 z-10 bg-slate-50 border-b border-slate-200">
                            <tr>
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Date & Time</th>
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Employee</th>
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Machine User ID</th>
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Machine Name</th>
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Type</th>
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr>
                                    <td colSpan="6" className="px-6 py-20 text-center">
                                        <div className="flex flex-col items-center gap-2">
                                            <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
                                            <p className="text-slate-400 font-medium">Fetching history...</p>
                                        </div>
                                    </td>
                                </tr>
                            ) : logs.length === 0 ? (
                                <tr>
                                    <td colSpan="6" className="px-6 py-20 text-center">
                                        <div className="max-w-xs mx-auto space-y-2 opacity-50">
                                            <FiClock size={48} className="mx-auto text-slate-300" />
                                            <p className="text-slate-500 font-bold">No punches found</p>
                                            <p className="text-xs text-slate-400">Try adjusting your filters or search criteria</p>
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                logs.map((log) => (
                                    <tr key={log.id} className="hover:bg-slate-50 transition-colors group">
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 group-hover:bg-primary/10 group-hover:text-primary transition-colors">
                                                    <FiClock size={18} />
                                                </div>
                                                <div>
                                                    <p className="text-sm font-bold text-slate-700">{formatDateTime(log.timestamp).split(' ')[0]}</p>
                                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-tighter">
                                                        {formatDateTime(log.timestamp).split(' ').slice(1).join(' ')}
                                                    </p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            {log.user ? (
                                                <div className="flex items-center gap-2">
                                                    <div className="w-2 h-2 rounded-full bg-green-500"></div>
                                                    <div>
                                                        <p className="text-sm font-bold text-slate-700">{log.user.name}</p>
                                                        <p className="text-[10px] text-slate-400 font-medium uppercase">{log.user.employeeProfile?.employeeCode}</p>
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="flex items-center gap-2 text-slate-400 italic">
                                                    <div className="w-2 h-2 rounded-full bg-slate-300"></div>
                                                    <span className="text-xs">Unmapped User</span>
                                                </div>
                                            )}
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className="font-mono text-xs px-2 py-1 bg-slate-100 rounded text-slate-600 font-bold">{log.machineId}</span>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex flex-col">
                                                <span className="text-sm font-medium text-slate-700">{log.machine?.name}</span>
                                                <span className="text-[10px] text-slate-400 font-black tracking-widest uppercase">{log.machine?.branch?.name}</span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className={`text-[10px] font-black px-2 py-1 rounded-full uppercase tracking-widest ${log.status === 'CHECK_IN' ? 'bg-indigo-50 text-indigo-600' : 'bg-rose-50 text-rose-600'
                                                }`}>
                                                {log.status || 'N/A'}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-center">
                                            <div className="flex justify-center">
                                                {log.synced ? (
                                                    <div className="bg-green-50 text-green-600 px-3 py-1 rounded-full text-[10px] font-black uppercase flex items-center gap-1.5 shadow-sm border border-green-100">
                                                        <FiCheckCircle size={12} />
                                                        Synced
                                                    </div>
                                                ) : (
                                                    <div className="bg-amber-50 text-amber-600 px-3 py-1 rounded-full text-[10px] font-black uppercase flex items-center gap-1.5 shadow-sm border border-amber-100">
                                                        <FiXCircle size={12} />
                                                        Pending
                                                    </div>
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
            <p className="text-center text-[10px] text-slate-400 font-black uppercase tracking-[0.2em] pt-4">© SN Tech Solutions - HRMS Biometric Core</p>
        </div>
    );
}
