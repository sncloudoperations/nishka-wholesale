import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { FiFilter, FiCalendar, FiUsers, FiDownload, FiCheck, FiX, FiMinus, FiRefreshCw, FiChevronLeft, FiChevronRight } from 'react-icons/fi';
import { useTheme } from '@/context/ThemeContext';

export default function AttendanceSheet() {
    const { theme } = useTheme();
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [date, setDate] = useState(new Date());
    const [filters, setFilters] = useState({ departmentId: '' });
    const [departments, setDepartments] = useState([]);
    const [syncing, setSyncing] = useState(false);

    useEffect(() => {
        fetchDepartments();
    }, []);

    useEffect(() => {
        fetchBulkAttendance();
    }, [date, filters]);

    const fetchDepartments = async () => {
        try {
            const res = await api.get('/hrms/departments');
            setDepartments(res.data);
        } catch (err) { console.error(err); }
    };

    const fetchBulkAttendance = async () => {
        setLoading(true);
        try {
            const month = date.getMonth() + 1;
            const year = date.getFullYear();
            const res = await api.get(`/hrms/attendance/bulk?month=${month}&year=${year}`);

            let filteredData = res.data;
            if (filters.departmentId) {
                filteredData = filteredData.filter(u => u.employeeProfile?.departmentId === parseInt(filters.departmentId));
            }
            setData(filteredData);
        } catch (err) {
            toast.error("Failed to fetch attendance sheet");
        } finally {
            setLoading(false);
        }
    };

    const handleManualSync = async () => {
        setSyncing(true);
        try {
            // Fetch all active machines first
            const { data: machines } = await api.get('/hrms/biometric/machines');
            const activeMachines = machines.filter(m => m.isActive);

            if (activeMachines.length === 0) {
                toast.info("No active biometric machines configured");
                setSyncing(false);
                return;
            }

            toast.info(`Syncing from ${activeMachines.length} machines...`);

            for (const machine of activeMachines) {
                await api.post(`/hrms/biometric/sync/logs/${machine.id}`);
            }

            toast.success("Sync completed successfully");
            fetchBulkAttendance();
        } catch (err) {
            toast.error("Failed to sync from machines");
        } finally {
            setSyncing(false);
        }
    };

    const daysInMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
    const daysArr = Array.from({ length: daysInMonth }, (_, i) => i + 1);

    const getStatus = (user, day) => {
        const currentDate = new Date(date.getFullYear(), date.getMonth(), day);

        // Local date string helper to avoid UTC shift
        const getLocalDateString = (d) => {
            const dateObj = new Date(d);
            const y = dateObj.getFullYear();
            const m = String(dateObj.getMonth() + 1).padStart(2, '0');
            const dayLocal = String(dateObj.getDate()).padStart(2, '0');
            return `${y}-${m}-${dayLocal}`;
        };

        const dateStr = getLocalDateString(currentDate);

        const att = user.attendance?.find(a => getLocalDateString(a.date) === dateStr);
        if (att) return att.status;

        const leave = user.leaveRequests?.find(l => {
            const s = new Date(l.startDate); s.setHours(0, 0, 0, 0);
            const e = new Date(l.endDate); e.setHours(0, 0, 0, 0);
            return currentDate >= s && currentDate <= e;
        });
        if (leave) return leave.leaveType?.name || 'LEAVE';

        const isWeekOff = currentDate.getDay() === (user.weekOffDay ?? 0);
        if (isWeekOff) return 'WEEK OFF';

        return 'ABSENT';
    };

    const getStatusColor = (status) => {
        switch (status) {
            case 'PRESENT': return 'text-emerald-600 bg-emerald-50 border border-emerald-100';
            case 'HALF_DAY': return 'text-amber-600 bg-amber-50 border border-amber-100';
            case 'ABSENT': return 'text-red-500 bg-red-50 border border-red-100';
            case 'WEEK OFF': return 'text-slate-400 bg-slate-100 border border-slate-200';
            default: return 'text-blue-600 bg-blue-50 border border-blue-100'; // Leaves
        }
    };

    return (
        <div className="w-full px-4 sm:px-6 py-6 font-sans space-y-6 animate-in fade-in duration-500">
            <header className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-6">
                <div>
                    <h1 className="text-2xl font-black text-slate-800 tracking-tight">Attendance Ledger</h1>
                    <p className="text-slate-500 font-medium text-sm mt-0.5">Comprehensive monthly attendance and leave registry</p>
                </div>
                
                <div className="flex flex-wrap items-center gap-3 w-full xl:w-auto">
                    <div className="flex items-center gap-2 bg-white px-4 py-2 rounded-2xl border border-slate-200 shadow-sm flex-1 sm:flex-none">
                        <FiFilter className="text-slate-400" />
                        <select
                            className="bg-transparent border-none text-xs font-black uppercase tracking-widest text-slate-700 focus:ring-0 outline-none min-w-[140px]"
                            value={filters.departmentId}
                            onChange={e => setFilters({ ...filters, departmentId: e.target.value })}
                        >
                            <option value="">All Departments</option>
                            {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                        </select>
                    </div>

                    <div className="flex items-center gap-2 bg-white px-4 py-2 rounded-2xl border border-slate-200 shadow-sm flex-1 sm:flex-none">
                        <FiCalendar className="text-slate-400" />
                        <input
                            type="month"
                            className="bg-transparent border-none text-xs font-black uppercase tracking-widest text-slate-700 focus:ring-0 outline-none"
                            value={`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`}
                            onChange={e => {
                                const [y, m] = e.target.value.split('-');
                                setDate(new Date(y, m - 1, 1));
                            }}
                        />
                    </div>

                    <button
                        className={`h-11 px-6 rounded-2xl font-black text-[10px] uppercase tracking-widest shadow-lg transition-all active:scale-95 flex items-center justify-center gap-2 flex-1 sm:flex-none ${syncing ? 'bg-slate-100 text-slate-400' : 'bg-primary text-white shadow-primary/20 hover:-translate-y-0.5'}`}
                        onClick={handleManualSync}
                        disabled={syncing}
                        style={!syncing ? { backgroundColor: theme.primaryColor } : {}}
                    >
                        <FiRefreshCw className={syncing ? 'animate-spin' : ''} />
                        {syncing ? 'Syncing...' : 'Sync Biometrics'}
                    </button>
                </div>
            </header>

            <div className="bg-white rounded-[2rem] shadow-xl shadow-slate-200/50 border border-slate-200 overflow-hidden">
                <div className="overflow-x-auto overflow-y-auto max-h-[calc(100vh-320px)] custom-scrollbar">
                    <table className="w-full text-left border-collapse min-w-max table-fixed">
                        <thead className="sticky top-0 z-20">
                            <tr className="bg-slate-50 border-b border-slate-200">
                                <th className="p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest sticky left-0 bg-slate-50 z-30 w-64 shadow-[2px_0_10px_-4px_rgba(0,0,0,0.1)]">
                                    <div className="flex items-center gap-2">
                                        <FiUsers className="text-slate-300" /> Employee Details
                                    </div>
                                </th>
                                {daysArr.map(d => (
                                    <th key={d} className="p-2 text-[10px] font-black text-slate-400 uppercase text-center w-12 border-l border-slate-100">
                                        {d}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr>
                                    <td colSpan={daysInMonth + 1} className="p-24 text-center">
                                        <div className="flex flex-col items-center">
                                            <FiRefreshCw className="animate-spin text-primary mb-4" size={32} />
                                            <p className="text-slate-400 font-black text-xs uppercase tracking-widest">Compiling Database...</p>
                                        </div>
                                    </td>
                                </tr>
                            ) : data.length === 0 ? (
                                <tr>
                                    <td colSpan={daysInMonth + 1} className="p-24 text-center">
                                        <p className="text-slate-400 font-black text-xs uppercase tracking-widest">No matching records found</p>
                                    </td>
                                </tr>
                            ) : data.map(user => (
                                <tr key={user.id} className="hover:bg-slate-50/50 transition-colors group">
                                    <td className="p-4 sticky left-0 bg-white group-hover:bg-slate-50 z-10 shadow-[2px_0_10px_-4px_rgba(0,0,0,0.1)] transition-colors">
                                        <div className="flex flex-col">
                                            <span className="font-black text-slate-800 text-xs uppercase tracking-tight truncate">{user.name}</span>
                                            <span className="text-[9px] text-slate-400 font-black uppercase tracking-widest mt-1 opacity-70">
                                                {user.employeeProfile?.department?.name || 'GEN-STAFF'}
                                            </span>
                                        </div>
                                    </td>
                                    {daysArr.map(d => {
                                        const status = getStatus(user, d);
                                        return (
                                            <td key={d} className="p-1 border-l border-slate-100">
                                                <div 
                                                    className={`w-9 h-9 mx-auto rounded-xl flex items-center justify-center text-[10px] font-black transition-all shadow-sm ${getStatusColor(status)} group-hover:scale-110 active:scale-90`}
                                                    title={`${user.name} - ${d} ${date.toLocaleString('default', { month: 'short' })}: ${status}`}
                                                >
                                                    {status === 'PRESENT' ? <FiCheck size={14} /> :
                                                        status === 'ABSENT' ? <FiX size={14} /> :
                                                            status === 'HALF_DAY' ? <FiMinus size={14} /> :
                                                                status === 'WEEK OFF' ? '' : status.charAt(0)}
                                                </div>
                                            </td>
                                        );
                                    })}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            <footer className="flex flex-col md:flex-row justify-between items-start md:items-center p-6 bg-slate-50 rounded-3xl border border-slate-200 gap-6">
                <div className="flex flex-wrap items-center gap-6">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center shadow-sm">
                            <FiCheck size={18} />
                        </div>
                        <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Present</span>
                    </div>
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-red-50 text-red-500 border border-red-100 flex items-center justify-center shadow-sm">
                            <FiX size={18} />
                        </div>
                        <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Absent</span>
                    </div>
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-500 border border-amber-100 flex items-center justify-center shadow-sm">
                            <FiMinus size={18} />
                        </div>
                        <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Half Day</span>
                    </div>
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-500 border border-blue-100 flex items-center justify-center shadow-sm font-black text-[10px]">
                            L
                        </div>
                        <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Leave</span>
                    </div>
                </div>
                <p className="text-[10px] font-bold text-slate-400 italic max-w-md text-right leading-relaxed uppercase">
                    * Blank slots indicate scheduled Week-Offs based on employee profiles.
                </p>
            </footer>
        </div>
    );
}
