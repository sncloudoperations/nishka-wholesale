import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { FiChevronLeft, FiChevronRight, FiClock, FiCalendar } from 'react-icons/fi';

export default function AttendanceCalendar() {
    const [date, setDate] = useState(new Date());
    const [attendanceData, setAttendanceData] = useState([]);
    const [leaveData, setLeaveData] = useState([]);
    const [loading, setLoading] = useState(false);
    const [user, setUser] = useState(null);
    const [stats, setStats] = useState({ present: 0, halfDay: 0, totalHours: 0 });
    const [weekOffDay, setWeekOffDay] = useState(0); // 0 = Sunday

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) setUser(JSON.parse(storedUser));
    }, []);

    useEffect(() => {
        if (user) {
            fetchAttendance();
        }
    }, [user, date]);

    const fetchAttendance = async () => {
        setLoading(true);
        try {
            const month = date.getMonth() + 1;
            const year = date.getFullYear();
            const res = await api.get(`/hrms/attendance/history?month=${month}&year=${year}&userId=${user.id}`);
            setAttendanceData(res.data.attendance || []);
            setLeaveData(res.data.leaves || []);
            setWeekOffDay(res.data.weekOffDay || 0);
            calculateStats(res.data.attendance || []);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const calculateStats = (data) => {
        let present = 0;
        let halfDay = 0;
        let hours = 0;

        data.forEach(record => {
            if (record.status === 'PRESENT') present++;
            if (record.status === 'HALF_DAY') halfDay++;

            if (record.checkIn && record.checkOut) {
                const diff = new Date(record.checkOut) - new Date(record.checkIn);
                hours += diff / (1000 * 60 * 60);
            }
        });

        setStats({ present, halfDay, totalHours: hours.toFixed(1) });
    };

    const handlePrevMonth = () => {
        setDate(new Date(date.getFullYear(), date.getMonth() - 1, 1));
    };

    const handleNextMonth = () => {
        setDate(new Date(date.getFullYear(), date.getMonth() + 1, 1));
    };

    const getDaysInMonth = (year, month) => new Date(year, month + 1, 0).getDate();
    const getFirstDayOfMonth = (year, month) => new Date(year, month, 1).getDay();

    const renderCalendarDays = () => {
        const year = date.getFullYear();
        const month = date.getMonth();
        const daysInMonth = getDaysInMonth(year, month);
        const firstDay = getFirstDayOfMonth(year, month);

        const days = [];
        const today = new Date();

        // Empty cells for previous month
        for (let i = 0; i < firstDay; i++) {
            days.push(<div key={`empty-${i}`} className="h-24 bg-slate-50/50 border border-slate-100/50"></div>);
        }

        // Days of current month
        for (let day = 1; day <= daysInMonth; day++) {
            const currentDayDate = new Date(year, month, day);

            // Local date string helper to avoid UTC shift
            const getLocalDateString = (d) => {
                const dateObj = new Date(d);
                const y = dateObj.getFullYear();
                const m = String(dateObj.getMonth() + 1).padStart(2, '0');
                const dayLocal = String(dateObj.getDate()).padStart(2, '0');
                return `${y}-${m}-${dayLocal}`;
            };

            const dateString = getLocalDateString(currentDayDate);

            // Find attendance record for this day
            const record = attendanceData.find(a => {
                return getLocalDateString(a.date) === dateString;
            });

            // Find leave record for this day
            const leave = leaveData.find(l => {
                const s = new Date(l.startDate); s.setHours(0, 0, 0, 0);
                const e = new Date(l.endDate); e.setHours(0, 0, 0, 0);
                return currentDayDate >= s && currentDayDate <= e;
            });

            const isToday = currentDayDate.getDate() === today.getDate() &&
                currentDayDate.getMonth() === today.getMonth() &&
                currentDayDate.getFullYear() === today.getFullYear();

            const isWeekOff = currentDayDate.getDay() === weekOffDay;

            // Determine Background Color
            let bgClass = '';
            let customStyle = {};

            if (isToday) bgClass = 'bg-primary-light/10';

            if (leave) {
                // If leave exists, use its color with opacity
                customStyle = { backgroundColor: `${leave.leaveType?.color}20`, borderColor: leave.leaveType?.color };
            } else if (!record && !isWeekOff && currentDayDate < today) {
                bgClass = 'bg-red-50/50';
            }

            days.push(
                <div key={day} className={`h-24 border border-slate-100 p-2 relative group transition-all hover:bg-slate-50 ${bgClass}`} style={customStyle}>
                    <div className="flex justify-between items-start">
                        <span className={`text-sm font-medium w-6 h-6 flex items-center justify-center rounded-full ${isToday ? 'bg-primary text-white' : isWeekOff ? 'text-red-400 font-black' : 'text-slate-700'}`}>
                            {day}
                        </span>

                        <div className="flex flex-col items-end gap-1">
                            {record && (
                                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${record.status === 'PRESENT' ? 'bg-green-100 text-green-700' :
                                    record.status === 'HALF_DAY' ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'
                                    }`}>
                                    {record.status}
                                </span>
                            )}
                            {leave && (
                                <span
                                    className="text-[10px] font-bold px-1.5 py-0.5 rounded text-white shadow-sm"
                                    style={{ backgroundColor: leave.leaveType?.color || '#3B82F6' }}
                                >
                                    {leave.leaveType?.name}
                                </span>
                            )}
                        </div>
                    </div>

                    {record ? (
                        <div className="mt-2 space-y-1">
                            {record.checkIn && (
                                <div className="text-xs text-slate-500 flex items-center gap-1">
                                    <div className="w-1.5 h-1.5 rounded-full bg-primary"></div>
                                    {new Date(record.checkIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </div>
                            )}
                            {record.checkOut && (
                                <div className="text-xs text-slate-500 flex items-center gap-1">
                                    <div className="w-1.5 h-1.5 rounded-full bg-slate-400"></div>
                                    {new Date(record.checkOut).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </div>
                            )}
                        </div>
                    ) : leave ? (
                        null
                    ) : isWeekOff ? (
                        <div className="mt-4 flex justify-center">
                            <span className="text-[10px] text-slate-400 font-black tracking-widest bg-slate-100 px-2 py-0.5 rounded-full">WEEK OFF</span>
                        </div>
                    ) : currentDayDate < today ? (
                        <div className="mt-4 flex justify-center">
                            <span className="text-[10px] text-red-500 font-black tracking-widest bg-red-100 px-2 py-0.5 rounded-full">ABSENT</span>
                        </div>
                    ) : null}
                </div>
            );
        }

        return days;
    };

    return (
        <div className="w-full px-4 sm:px-6 py-6 font-sans space-y-8 animate-in fade-in duration-500">
            <header className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
                <div>
                    <h1 className="text-2xl font-black text-slate-800 tracking-tight flex items-center gap-2">
                        <FiCalendar className="text-primary" /> My Attendance
                    </h1>
                    <p className="text-slate-500 font-medium text-sm mt-1">Track your daily check-ins and work hours</p>
                </div>

                {/* Summary Stats Cards */}
                <div className="flex flex-wrap items-center gap-3 ml-auto">
                    {[
                        { label: 'Present', value: stats.present, color: 'text-emerald-500', bg: 'bg-emerald-50' },
                        { label: 'Half Day', value: stats.halfDay, color: 'text-amber-500', bg: 'bg-amber-50' },
                        { label: 'Total Hours', value: stats.totalHours, color: 'text-blue-500', bg: 'bg-blue-50' },
                        { label: 'This Month', value: date.toLocaleDateString('en-US', { month: 'short' }), color: 'text-purple-500', bg: 'bg-purple-50' }
                    ].map((stat, i) => (
                        <div key={i} className="bg-white px-5 py-3 rounded-2xl border border-slate-100 shadow-sm flex flex-col items-center justify-center min-w-[100px] hover:shadow-md transition-all">
                            <span className={`text-xl font-black ${stat.color}`}>{stat.value}</span>
                            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest mt-0.5">{stat.label}</span>
                        </div>
                    ))}
                </div>
            </header>

            {/* Calendar Controls */}
            <div className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden">
                <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/50 backdrop-blur-sm">
                    <button onClick={handlePrevMonth} className="p-2 hover:bg-white rounded-lg transition-colors border border-transparent hover:border-slate-200 hover:shadow-sm text-slate-600">
                        <FiChevronLeft size={20} />
                    </button>
                    <h2 className="text-lg font-bold text-slate-700 flex items-center gap-2">
                        <FiCalendar className="text-primary mb-0.5" />
                        {date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                    </h2>
                    <button onClick={handleNextMonth} className="p-2 hover:bg-white rounded-lg transition-colors border border-transparent hover:border-slate-200 hover:shadow-sm text-slate-600">
                        <FiChevronRight size={20} />
                    </button>
                </div>

                {/* Days Header */}
                <div className="grid grid-cols-7 bg-white border-b border-slate-100">
                    {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
                        <div key={day} className="py-3 text-center text-xs font-bold text-slate-400 uppercase tracking-wider">
                            {day}
                        </div>
                    ))}
                </div>

                {/* Calendar Grid */}
                <div className="grid grid-cols-7 bg-white">
                    {loading ? (
                        <div className="col-span-7 h-64 flex items-center justify-center text-slate-400">
                            Loading calendar...
                        </div>
                    ) : renderCalendarDays()}
                </div>
            </div>
        </div>
    );
}
