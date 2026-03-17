import { useState, useEffect } from 'react';
import Head from 'next/head';
import { useTheme } from '@/context/ThemeContext';
import api from '@/lib/api';
import { 
    FiClock, FiCheckCircle, FiXCircle, FiUsers, FiUserCheck, 
    FiCalendar, FiArrowRight, FiFileText, FiBriefcase, FiDollarSign,
    FiPlusCircle, FiTrendingUp, FiActivity
} from 'react-icons/fi';
import { toast } from 'react-toastify';
import { useRouter } from 'next/router';

export default function HRMSDashboard() {
    const { theme } = useTheme();
    const router = useRouter();
    const [user, setUser] = useState(null);
    const [status, setStatus] = useState(null);
    const [loading, setLoading] = useState(true);
    const [adminStats, setAdminStats] = useState({
        totalEmployees: 0,
        presentToday: 0,
        onLeave: 0,
        pendingLeaves: 0,
        pendingAdvances: 0
    });

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            const u = JSON.parse(storedUser);
            setUser(u);
            fetchInitialData(u);
        }
    }, []);

    const fetchInitialData = async (u) => {
        setLoading(true);
        await Promise.all([
            fetchStatus(u.id),
            u.role === 'admin' ? fetchAdminStats() : Promise.resolve()
        ]);
        setLoading(false);
    };

    const fetchStatus = async (userId) => {
        try {
            const res = await api.get(`/hrms/attendance/status?userId=${userId}`);
            setStatus(res.data.attendance || null);
        } catch (err) {
            console.error('Error fetching attendance status:', err);
        }
    };

    const fetchAdminStats = async () => {
        try {
            const today = new Date();
            const month = today.getMonth() + 1;
            const year = today.getFullYear();

            const [attendanceRes, leaveRes, advanceRes] = await Promise.all([
                api.get(`/hrms/attendance/bulk?month=${month}&year=${year}`),
                api.get('/hrms/leaves?status=PENDING'),
                api.get('/hrms/salary-advance?status=PENDING')
            ]);

            const bulkData = attendanceRes.data || [];
            const todayStr = today.toISOString().split('T')[0];

            let present = 0;
            bulkData.forEach(emp => {
                if (emp.attendance?.some(a => a.date.split('T')[0] === todayStr && a.status === 'PRESENT')) {
                    present++;
                }
            });

            setAdminStats({
                totalEmployees: bulkData.length,
                presentToday: present,
                onLeave: bulkData.filter(emp => emp.leaveRequests?.some(l => {
                    const s = new Date(l.startDate);
                    const e = new Date(l.endDate);
                    return today >= s && today <= e;
                })).length,
                pendingLeaves: leaveRes.data?.length || 0,
                pendingAdvances: advanceRes.data?.length || 0
            });
        } catch (err) {
            console.error('Error fetching admin stats:', err);
        }
    };

    const handleCheckIn = async () => {
        try {
            await api.post('/hrms/attendance/check-in', { userId: user.id });
            toast.success("Checked In Successfully!");
            fetchStatus(user.id);
        } catch (err) {
            toast.error(err.response?.data?.error || "Check-in failed");
        }
    };

    const handleCheckOut = async () => {
        try {
            await api.post('/hrms/attendance/check-out', { userId: user.id });
            toast.success("Checked Out Successfully!");
            fetchStatus(user.id);
        } catch (err) {
            toast.error(err.response?.data?.error || "Check-out failed");
        }
    };

    const quickActions = [
        { name: 'Apply Leave', icon: FiCalendar, path: '/hrms/leaves', color: 'bg-blue-500' },
        { name: 'Miss Punch', icon: FiActivity, path: '/hrms/miss-punch', color: 'bg-orange-500' },
        { name: 'Payslips', icon: FiFileText, path: '/hrms/payroll', color: 'bg-emerald-500' },
        { name: 'Advance', icon: FiDollarSign, path: '/hrms/salary-advance', color: 'bg-purple-500' },
    ];

    if (loading) return (
        <div className="flex items-center justify-center min-h-[60vh]">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
        </div>
    );

    const isCheckedIn = !!status?.checkIn;
    const isCheckedOut = !!status?.checkOut;

    return (
        <div className="max-w-[1600px] mx-auto p-4 sm:p-6 lg:p-8 space-y-8 animate-in fade-in duration-500">
            <Head>
                <title>HRMS Dashboard | {theme.companyProfile?.companyName || 'Jewellery ERP'}</title>
            </Head>

            {/* Welcome Banner */}
            <div 
                className="relative overflow-hidden rounded-[2rem] p-8 bg-white shadow-sm border border-slate-100 transition-all duration-500"
            >
                <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div>
                        <h1 className="text-3xl sm:text-4xl font-black tracking-tight mb-2" style={{ color: theme.primaryColor }}>
                             Good {new Date().getHours() < 12 ? 'Morning' : new Date().getHours() < 17 ? 'Afternoon' : 'Evening'}, {user?.name.split(' ')[0]}!
                        </h1>
                        <p className="text-slate-400 font-medium flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: theme.primaryColor }} />
                            System is running smooth • {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
                        </p>
                    </div>
                    {(user?.role === 'admin' || user?.branchType === 'HEAD_OFFICE') && (
                        <div className="flex gap-4">
                             <div className="px-6 py-3 bg-slate-50 rounded-2xl border border-slate-100">
                                <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Company Staff</span>
                                <span className="text-2xl font-black" style={{ color: theme.primaryColor }}>{adminStats.totalEmployees}</span>
                             </div>
                        </div>
                    )}
                </div>
                {/* Abstract background blobs - more subtle on white */}
                <div className="absolute -right-20 -top-20 w-96 h-96 opacity-10 rounded-full blur-[100px]" style={{ backgroundColor: theme.primaryColor }} />
                <div className="absolute -left-20 -bottom-20 w-64 h-64 opacity-5 rounded-full blur-[80px]" style={{ backgroundColor: theme.secondaryColor || theme.primaryColor }} />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                {/* User Stats & Attendance */}
                <div className="lg:col-span-4 space-y-8">
                    {/* Attendance Card */}
                    <div className="bg-white rounded-[2rem] p-8 shadow-sm border border-slate-100 relative overflow-hidden group">
                        <div className="flex items-center justify-between mb-8">
                            <div className="flex items-center gap-4">
                                <div className="p-3 rounded-2xl transition-colors" style={{ backgroundColor: `${theme.primaryColor}15`, color: theme.primaryColor }}>
                                    <FiClock size={24} />
                                </div>
                                <div>
                                    <h3 className="text-lg font-black text-slate-800">Attendance</h3>
                                    <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: theme.primaryColor }}>{status?.status || 'NOT MARKED'}</p>
                                </div>
                            </div>
                            <span className="text-2xl font-mono font-bold text-slate-700">
                                {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                        </div>

                        <div className="space-y-6">
                            <div className="grid grid-cols-2 gap-4">
                                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                                    <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Check In</span>
                                    <span className="font-bold text-slate-700">
                                        {status?.checkIn ? new Date(status.checkIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '--:--'}
                                    </span>
                                </div>
                                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                                    <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Check Out</span>
                                    <span className="font-bold text-slate-700">
                                        {status?.checkOut ? new Date(status.checkOut).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '--:--'}
                                    </span>
                                </div>
                            </div>

                            {!isCheckedIn ? (
                                <button
                                    onClick={handleCheckIn}
                                    className="w-full py-4 rounded-2xl text-white font-black uppercase tracking-[0.2em] shadow-xl transition-all hover:-translate-y-1 active:scale-95 flex items-center justify-center gap-3"
                                    style={{ 
                                        backgroundColor: theme.primaryColor,
                                        boxShadow: `0 10px 25px -5px ${theme.primaryColor}40`
                                    }}
                                >
                                    <FiCheckCircle size={20} /> Punch In
                                </button>
                            ) : !isCheckedOut ? (
                                <button
                                    onClick={handleCheckOut}
                                    className="w-full py-4 rounded-2xl bg-amber-500 text-white font-black uppercase tracking-[0.2em] shadow-xl shadow-amber-500/20 hover:shadow-amber-500/40 transition-all hover:-translate-y-1 active:scale-95 flex items-center justify-center gap-3"
                                >
                                    <FiBriefcase size={20} /> Punch Out
                                </button>
                            ) : (
                                <div 
                                    className="w-full py-4 rounded-2xl font-black uppercase tracking-[0.2em] border flex items-center justify-center gap-3"
                                    style={{ 
                                        backgroundColor: `${theme.primaryColor}08`, 
                                        color: theme.primaryColor,
                                        borderColor: `${theme.primaryColor}20`
                                    }}
                                >
                                    <FiCheckCircle size={20} /> Shift Completed
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Quick Access Grid */}
                    <div className="bg-white rounded-[2rem] p-8 shadow-sm border border-slate-100">
                         <h3 className="text-xs font-black uppercase tracking-[0.2em] mb-6 flex items-center gap-2" style={{ color: theme.primaryColor }}>
                            <FiPlusCircle /> Self Service
                         </h3>
                         <div className="grid grid-cols-2 gap-4">
                            {quickActions.map((action, idx) => (
                                <button
                                    key={idx}
                                    onClick={() => router.push(action.path)}
                                    className="flex flex-col items-center gap-3 p-6 rounded-3xl border border-slate-100 transition-all group"
                                    style={{ 
                                        '--hover-bg': `${theme.primaryColor}05`,
                                        '--hover-border': `${theme.primaryColor}20`
                                    }}
                                >
                                    <div 
                                        className="p-4 rounded-2xl text-white shadow-lg shadow-black/5 transition-transform group-hover:scale-110"
                                        style={{ backgroundColor: action.color.startsWith('bg-') ? undefined : action.color }}
                                    >
                                        <action.icon size={20} />
                                    </div>
                                    <span className="text-xs font-bold text-slate-600 tracking-tight">{action.name}</span>
                                </button>
                            ))}
                         </div>
                    </div>
                </div>

                {/* Performance & Admin Dashboard */}
                <div className="lg:col-span-8 space-y-8">
                    {/* Admin Aggregates */}
                    {(user?.role === 'admin' || user?.branchType === 'HEAD_OFFICE') && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                            {[
                                { label: 'Present Today', value: adminStats.presentToday, icon: FiUserCheck, color: 'text-emerald-500', bg: 'bg-emerald-50' },
                                { label: 'On Leave', value: adminStats.onLeave, icon: FiCalendar, color: 'text-blue-500', bg: 'bg-blue-50' },
                                { label: 'Leave Requests', value: adminStats.pendingLeaves, icon: FiFileText, color: 'text-orange-500', bg: 'bg-orange-50' },
                                { label: 'Salary Advance', value: adminStats.pendingAdvances, icon: FiDollarSign, color: 'text-purple-500', bg: 'bg-purple-50' },
                            ].map((stat, i) => (
                                <div key={i} className="bg-white p-6 rounded-[2rem] shadow-sm border border-slate-100 flex items-center gap-4 hover:shadow-md transition-shadow">
                                    <div className={`w-12 h-12 rounded-2xl ${stat.bg} ${stat.color} flex items-center justify-center flex-shrink-0`}>
                                        <stat.icon size={24} />
                                    </div>
                                    <div>
                                        <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">{stat.label}</span>
                                        <span className="text-xl font-black text-slate-800">{stat.value}</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* Performance / Highlights Placeholder */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        {/* Weekly Attendance Placeholder */}
                        <div className="bg-white rounded-[2rem] p-8 shadow-sm border border-slate-100">
                            <div className="flex items-center justify-between mb-8">
                                <h3 className="text-xs font-black uppercase tracking-[0.2em] flex items-center gap-2" style={{ color: theme.primaryColor }}>
                                    <FiTrendingUp /> Attendance Overview
                                </h3>
                                <button className="text-[10px] font-black uppercase tracking-widest" style={{ color: theme.primaryColor }}>Detail</button>
                            </div>
                            <div className="flex items-end justify-between h-40 px-2">
                                {[65, 85, 40, 95, 75, 55, 90].map((h, i) => (
                                    <div key={i} className="group relative flex flex-col items-center gap-2 w-full">
                                        <div className="w-2 sm:w-3 bg-slate-100 rounded-full h-full absolute bottom-0 -z-10" />
                                        <div 
                                            className="w-2 sm:w-3 rounded-full transition-all group-hover:brightness-110" 
                                            style={{ height: `${h}%`, backgroundColor: theme.primaryColor }}
                                        />
                                        <span className="text-[9px] font-bold text-slate-400 rotate-45 mt-4">Day {i+1}</span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Recent Activity */}
                        <div className="bg-white rounded-[2rem] p-8 shadow-sm border border-slate-100">
                             <h3 className="text-xs font-black uppercase tracking-[0.2em] mb-6 flex items-center gap-2" style={{ color: theme.primaryColor }}>
                                <FiActivity /> Announcements & Notices
                             </h3>
                             <div className="space-y-6">
                                {[
                                    { title: 'New Leave Policy', time: '2 hours ago', tag: 'Policy' },
                                    { title: 'Public Holiday: Holi', time: 'Yesterday', tag: 'Holiday' },
                                    { title: 'Team Outing Plans', time: '2 days ago', tag: 'Event' },
                                ].map((item, i) => (
                                    <div key={i} className="flex gap-4 items-start group cursor-pointer">
                                        <div 
                                            className="w-1 h-8 rounded-full bg-slate-100 transition-colors mt-1 group-hover:bg-[var(--hover-bg)]" 
                                            style={{ '--hover-bg': theme.primaryColor }} 
                                        />
                                        <div>
                                            <p 
                                                className="text-sm font-bold text-slate-700 leading-tight mb-1 transition-colors group-hover:text-[var(--hover-text)]" 
                                                style={{ '--hover-text': theme.primaryColor }}
                                            >
                                                {item.title}
                                            </p>
                                            <div className="flex items-center gap-3">
                                                <span className="text-[10px] text-slate-400 font-medium">{item.time}</span>
                                                <span className="text-[9px] px-2 py-0.5 bg-slate-50 text-slate-400 rounded-full font-black uppercase tracking-tighter">{item.tag}</span>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                             </div>
                        </div>
                    </div>

                    {/* Bottom Navigation Shortcut */}
                    <div className="p-8 rounded-[2rem] bg-indigo-50 border border-indigo-100 flex flex-col sm:flex-row items-center justify-between gap-6">
                         <div className="flex items-center gap-6 text-center sm:text-left">
                            <div className="w-16 h-16 rounded-2xl bg-white shadow-xl flex items-center justify-center text-indigo-500">
                                <FiBriefcase size={32} />
                            </div>
                            <div>
                                <h4 className="text-lg font-black text-indigo-900 leading-tight">Manage Your Profile</h4>
                                <p className="text-sm text-indigo-600/70 font-medium">Update documents, bank details & personal info</p>
                            </div>
                         </div>
                         <button 
                            onClick={() => router.push('/hrms/profile')}
                            className="px-8 py-4 bg-white rounded-2xl text-indigo-900 text-xs font-black uppercase tracking-widest shadow-xl shadow-indigo-200/50 flex items-center gap-3 hover:-translate-y-1 transition-transform"
                         >
                            My Profile <FiArrowRight />
                         </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
