import { useState, useEffect } from 'react';
import api, { getServerUrl } from '@/lib/api';
import { useTheme } from '@/context/ThemeContext';
import { FiUser, FiMail, FiPhone, FiMapPin, FiBriefcase, FiLayers, FiCalendar, FiDollarSign, FiCreditCard, FiHash, FiClock, FiFileText, FiAward, FiSettings, FiActivity, FiHeart, FiDownload, FiPaperclip, FiTrendingUp, FiChevronRight } from 'react-icons/fi';
import { formatDate } from '@/utils/dateUtils';
import { toast } from 'react-toastify';

export default function MyProfile() {
    const { theme } = useTheme();
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchProfile();
    }, []);

    const fetchProfile = async () => {
        try {
            const { data } = await api.get('/users/me');
            setProfile(data);
        } catch (err) {
            console.error(err);
            toast.error('Failed to fetch profile details');
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-[60vh]">
                <div className="relative w-12 h-12">
                    <div className="absolute top-0 left-0 w-full h-full border-4 border-slate-100 rounded-full"></div>
                    <div className="absolute top-0 left-0 w-full h-full border-4 border-primary rounded-full animate-spin border-t-transparent" style={{ borderColor: `${theme.primaryColor} transparent transparent transparent` }}></div>
                </div>
            </div>
        );
    }

    if (!profile) return null;

    const emp = profile.employeeProfile || {};

    return (
        <div className="w-full px-4 sm:px-6 py-6 font-sans space-y-8 animate-in fade-in duration-500">
            {/* Header Profile Section */}
            <div className="relative overflow-hidden bg-white rounded-[2.5rem] shadow-xl border border-slate-100 group">
                <div className="absolute top-0 left-0 w-full h-32" style={{ backgroundImage: `linear-gradient(to right, ${theme.primaryColor}15, ${theme.primaryColor}05, transparent)` }}></div>

                <div className="relative p-8 pt-16 flex flex-col md:flex-row items-center md:items-end gap-8">
                    {/* Avatar Section */}
                    <div className="relative">
                        <div className="w-40 h-40 rounded-[2rem] overflow-hidden border-8 border-white shadow-2xl bg-slate-100 flex items-center justify-center transform group-hover:scale-[1.02] transition-transform duration-500">
                            {profile.profileImage ? (
                                <img src={`${getServerUrl()}${profile.profileImage}`} alt={profile.name} className="w-full h-full object-cover" />
                            ) : (
                                <FiUser size={64} className="text-slate-300" />
                            )}
                        </div>
                        <div className="absolute -bottom-2 -right-2 w-10 h-10 bg-emerald-500 border-4 border-white rounded-full flex items-center justify-center shadow-lg" title="Active Account">
                            <div className="w-2 h-2 bg-white rounded-full animate-pulse"></div>
                        </div>
                    </div>

                    <div className="flex-1 text-center md:text-left space-y-2">
                        <div className="flex flex-wrap items-center justify-center md:justify-start gap-3">
                            <h1 className="text-4xl font-black text-slate-800 tracking-tight leading-none">{profile.name}</h1>
                            <span className="px-3 py-1 bg-slate-900 text-white text-[10px] font-black uppercase tracking-widest rounded-full">{profile.role}</span>
                        </div>
                        <p className="text-xl text-slate-400 font-medium tracking-tight">@{profile.username}</p>
                        <div className="flex flex-wrap justify-center md:justify-start gap-4 mt-4">
                            <div className="flex items-center gap-2 text-slate-500 bg-slate-50 px-4 py-2 rounded-2xl border border-slate-100 text-sm font-bold">
                                <FiHash className="text-primary" style={{ color: theme.primaryColor }} />
                                {emp.employeeCode || 'N/A'}
                            </div>
                            <div className="flex items-center gap-2 text-slate-500 bg-slate-50 px-4 py-2 rounded-2xl border border-slate-100 text-sm font-bold">
                                <FiMapPin className="text-primary" style={{ color: theme.primaryColor }} />
                                {profile.branch?.name || 'Global'}
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-col gap-3">
                        <button 
                            className="px-8 h-12 rounded-2xl text-[10px] font-black uppercase tracking-widest text-white shadow-lg shadow-slate-200 transition-all hover:-translate-y-0.5 active:scale-95 flex items-center gap-2"
                            style={{ backgroundColor: theme.primaryColor }}
                        >
                            <FiSettings /> Security & Keys
                        </button>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Left Column: HR Details */}
                <div className="lg:col-span-2 space-y-8">
                    <div className="bg-white rounded-[2.5rem] p-8 shadow-sm border border-slate-100">
                        <div className="flex items-center justify-between mb-8">
                            <h3 className="text-xl font-black text-slate-800 tracking-tight flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary" style={{ backgroundColor: `${theme.primaryColor}15`, color: theme.primaryColor }}>
                                    <FiBriefcase size={20} />
                                </div>
                                Professional Details
                            </h3>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                            <div className="space-y-6">
                                <InfoItem icon={<FiAward />} label="Designation" value={emp.designation?.name} />
                                <InfoItem icon={<FiLayers />} label="Department" value={emp.department?.name} />
                                <InfoItem icon={<FiCalendar />} label="Joining Date" value={formatDate(emp.joiningDate)} />
                            </div>
                            <div className="space-y-6">
                                <InfoItem icon={<FiClock />} label="Weekly Off" value={['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][profile.weekOffDay || 0]} />
                                <InfoItem icon={<FiFileText />} label="National ID" value={emp.nationalId} />
                                <InfoItem icon={<FiCreditCard />} label="Biometric ID" value={emp.biometricId} />
                            </div>
                        </div>
                    </div>

                    <div className="bg-white rounded-[2.5rem] p-8 shadow-sm border border-slate-100">
                        <h3 className="text-xl font-black text-slate-800 tracking-tight flex items-center gap-3 mb-8">
                            <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-500">
                                <FiDollarSign size={20} />
                            </div>
                            Earnings & Settlement
                        </h3>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                            <div className="p-8 bg-slate-50 rounded-[2rem] border border-slate-100 flex items-center gap-6 relative overflow-hidden group">
                                <div className="absolute top-0 right-0 p-4 text-emerald-500/10 group-hover:scale-125 transition-transform">
                                    <FiDollarSign size={64} />
                                </div>
                                <div className="w-16 h-16 rounded-2xl bg-white shadow-sm flex items-center justify-center text-emerald-500 relative z-10">
                                    <FiDollarSign size={28} />
                                </div>
                                <div className="relative z-10">
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Guaranteed Basic</p>
                                    <p className="text-3xl font-black text-slate-800 tracking-tight">₹{emp.basicSalary?.toLocaleString() || '0'}</p>
                                </div>
                            </div>

                            <div className="p-8 bg-slate-50 rounded-[2rem] border border-slate-100 flex items-center gap-6 relative overflow-hidden group">
                                <div className="absolute top-0 right-0 p-4 text-primary/10 group-hover:scale-125 transition-transform" style={{ color: `${theme.primaryColor}15` }}>
                                    <FiTrendingUp size={64} />
                                </div>
                                <div className="w-16 h-16 rounded-2xl bg-white shadow-sm flex items-center justify-center text-primary relative z-10" style={{ color: theme.primaryColor }}>
                                    <FiActivity size={28} />
                                </div>
                                <div className="relative z-10">
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Performance Bonus</p>
                                    <p className="text-3xl font-black text-slate-800 tracking-tight">{profile.incentivePercentage || 0}%</p>
                                </div>
                            </div>

                            <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-3 gap-8 pt-4 px-4 font-sans">
                                <div className="space-y-2">
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Disbursement Bank</p>
                                    <div className="flex items-center gap-3">
                                        <div className="w-2 h-2 rounded-full bg-slate-300"></div>
                                        <p className="text-sm font-black text-slate-800 uppercase tracking-tight">{emp.bankName || 'NOT LINKED'}</p>
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Settlement Account</p>
                                    <div className="flex items-center gap-3">
                                        <div className="w-2 h-2 rounded-full bg-slate-300"></div>
                                        <p className="text-sm font-black font-mono text-slate-800 tracking-tighter">{emp.accountNumber || '0000 0000 0000'}</p>
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">IFSC Protocol</p>
                                    <div className="flex items-center gap-3">
                                        <div className="w-2 h-2 rounded-full bg-slate-300"></div>
                                        <p className="text-sm font-black font-mono text-slate-800 uppercase">{emp.ifscCode || 'N/A'}</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white rounded-[2.5rem] p-8 shadow-sm border border-slate-100">
                        <h3 className="text-xl font-black text-slate-800 tracking-tight flex items-center gap-3 mb-8">
                            <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center text-red-500">
                                <FiHeart size={20} />
                            </div>
                            Family Details
                        </h3>

                        {(!emp.familyDetails || emp.familyDetails.length === 0) ? (
                            <div className="text-center py-10 bg-slate-50 rounded-3xl border-2 border-dashed border-slate-200">
                                <p className="text-xs text-slate-400 font-medium tracking-tight">No family details provided</p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                {emp.familyDetails.map((member, idx) => (
                                    <div key={idx} className="p-6 bg-slate-50 rounded-3xl border border-slate-100 relative group overflow-hidden">
                                        <div className="absolute top-0 right-0 w-24 h-24 bg-red-500/5 rounded-full -mr-8 -mt-8 blur-2xl"></div>
                                        <div className="flex items-center gap-4 relative">
                                            <div className="w-12 h-12 rounded-2xl bg-white shadow-sm flex items-center justify-center text-red-400">
                                                <FiUser size={20} />
                                            </div>
                                            <div>
                                                <p className="text-sm font-black text-slate-800 tracking-tight">{member.name}</p>
                                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{member.relation}</p>
                                            </div>
                                        </div>
                                        <div className="mt-4 pt-4 border-t border-slate-200/50 grid grid-cols-2 gap-4">
                                            <div>
                                                <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">Phone</p>
                                                <p className="text-xs font-bold text-slate-700">{member.phone || 'N/A'}</p>
                                            </div>
                                            <div>
                                                <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">DOB</p>
                                                <p className="text-xs font-bold text-slate-700">{formatDate(member.dob)}</p>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="bg-white rounded-[2.5rem] p-8 shadow-sm border border-slate-100">
                        <h3 className="text-xl font-black text-slate-800 tracking-tight flex items-center gap-3 mb-8">
                            <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center text-blue-500">
                                <FiFileText size={20} />
                            </div>
                            Documents & Attachments
                        </h3>

                        {(!emp.documents || emp.documents.length === 0) ? (
                            <div className="text-center py-10 bg-slate-50 rounded-3xl border-2 border-dashed border-slate-200">
                                <p className="text-xs text-slate-400 font-medium tracking-tight">No documents attached</p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                {emp.documents.map((doc, idx) => (
                                    <div key={idx} className="p-5 bg-slate-50 rounded-3xl border border-slate-100 flex flex-col items-center text-center group hover:bg-white hover:shadow-xl transition-all duration-300">
                                        <div className="w-12 h-12 rounded-2xl bg-white shadow-sm flex items-center justify-center text-blue-400 mb-4 group-hover:scale-110 transition-transform">
                                            <FiPaperclip size={20} />
                                        </div>
                                        <p className="text-xs font-black text-slate-800 tracking-tight mb-1 line-clamp-1">{doc.type}</p>
                                        <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-4">#{doc.number || 'N/A'}</p>

                                        {doc.fileUrl && (
                                            <a
                                                href={`${getServerUrl()}${doc.fileUrl}`}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="mt-auto w-full py-2 bg-slate-900 text-white rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-primary transition-colors"
                                            >
                                                <FiDownload size={12} /> Download
                                            </a>
                                        )}
                                        {doc.expiry && (
                                            <div className="mt-3 pt-3 border-t border-slate-200 w-full">
                                                <p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">Expires: {formatDate(doc.expiry)}</p>
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* Right Column: Mini Stats */}
                <div className="space-y-8">
                    <div 
                        className="rounded-[2.5rem] p-8 text-white shadow-xl relative overflow-hidden transition-all duration-500"
                        style={{ 
                            background: theme.gradientType === 'linear' 
                                ? `linear-gradient(135deg, ${theme.primaryColor}, ${theme.secondaryColor || theme.primaryColor})`
                                : theme.primaryColor 
                        }}
                    >
                        <div className="absolute -top-10 -right-10 w-40 h-40 bg-white/10 rounded-full blur-3xl"></div>
                        <h3 className="text-lg font-bold mb-6 flex items-center gap-2">
                            <FiActivity className="text-white" /> System Access
                        </h3>
                        <div className="space-y-6">
                            <div>
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">System Access Permissions</p>
                                <div className="flex flex-wrap gap-2">
                                    {profile.allowedModules && !Array.isArray(profile.allowedModules) ? (
                                        <>
                                            {/* Show FULL access modules */}
                                            {Object.entries(profile.allowedModules.moduleAccess || {})
                                                .filter(([_, type]) => type === 'FULL')
                                                .map(([mod]) => (
                                                    <span key={mod} className="px-3 py-1 bg-emerald-500/20 text-emerald-100 rounded-full text-[9px] font-black border border-emerald-500/30 uppercase tracking-tight">
                                                        {mod}: FULL
                                                    </span>
                                                ))
                                            }
                                            {/* Show CUSTOM access summary */}
                                            {Object.entries(profile.allowedModules.moduleAccess || {})
                                                .filter(([_, type]) => type === 'CUSTOM')
                                                .map(([mod]) => (
                                                    <span key={mod} className="px-3 py-1 bg-amber-500/20 text-amber-100 rounded-full text-[9px] font-black border border-amber-500/30 uppercase tracking-tight">
                                                        {mod}: CUSTOM ({profile.allowedModules.customPermissions?.filter(p => p.startsWith(`${mod}:`)).length || 0})
                                                    </span>
                                                ))
                                            }
                                        </>
                                    ) : (
                                        (profile.allowedModules || []).slice(0, 8).map(mod => (
                                            <span key={mod} className="px-3 py-1 bg-black/10 hover:bg-black/20 transition-colors rounded-full text-[10px] font-bold border border-white/10 uppercase tracking-tight">
                                                {mod.includes(':') ? mod.split(':')[1] : mod}
                                            </span>
                                        ))
                                    )}
                                    {Array.isArray(profile.allowedModules) && profile.allowedModules.length > 8 && (
                                        <span className="px-3 py-1 bg-white/10 text-white rounded-full text-[10px] font-bold">
                                            +{profile.allowedModules.length - 8} more
                                        </span>
                                    )}
                                </div>
                            </div>

                            <div>
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Authorized Terminals</p>
                                <div className="space-y-2">
                                    {(profile.terminals || []).map(t => (
                                        <div key={t.id} className="flex items-center justify-between text-xs font-bold text-white/90 bg-black/10 p-2 rounded-xl">
                                            <span>{t.name}</span>
                                            <span className="text-[9px] text-white/50 font-mono">{t.terminalCode}</span>
                                        </div>
                                    ))}
                                    {(!profile.terminals || profile.terminals.length === 0) && <p className="text-xs text-slate-600 italic">No terminals assigned</p>}
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white rounded-[2.5rem] p-8 shadow-sm border border-slate-100">
                        <h3 className="text-xl font-black text-slate-800 tracking-tight flex items-center gap-3 mb-8">
                            <div className="w-10 h-10 rounded-xl bg-orange-50 flex items-center justify-center text-orange-500">
                                <FiClock size={20} />
                            </div>
                            Recent Punching Details
                        </h3>
                        <div className="space-y-4">
                            {(!profile.biometricLogs || profile.biometricLogs.length === 0) ? (
                                <p className="text-xs text-slate-400 italic text-center py-4 bg-slate-50 rounded-2xl border border-dashed border-slate-200">No punches recorded recently</p>
                            ) : (
                                <div className="space-y-3">
                                    {profile.biometricLogs.map((log, idx) => (
                                        <div key={log.id} className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 border border-slate-100 hover:bg-slate-100 transition-colors">
                                            <div className="flex items-center gap-3">
                                                <div className="w-8 h-8 rounded-lg bg-white shadow-xs flex items-center justify-center">
                                                    <FiActivity size={14} className="text-orange-400" />
                                                </div>
                                                <div>
                                                    <p className="text-xs font-bold text-slate-700">{new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</p>
                                                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{formatDate(log.timestamp)}</p>
                                                </div>
                                            </div>
                                            <div className="text-right">
                                                <span className="text-[9px] font-black px-2 py-0.5 bg-white border border-slate-200 rounded-full text-slate-500 uppercase tracking-tighter">
                                                    {log.machine?.name || 'Device'}
                                                </span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="bg-white rounded-[2.5rem] p-8 shadow-sm border border-slate-100">
                        <h3 className="text-xl font-black text-slate-800 tracking-tight flex items-center gap-3 mb-8">
                            <div className="w-10 h-10 rounded-xl bg-pink-50 flex items-center justify-center text-pink-500">
                                <FiHeart size={20} />
                            </div>
                            Personal Life
                        </h3>
                        <div className="space-y-6">
                            <InfoItem icon={<FiCalendar className="text-pink-500" />} label="Birth Date" value={formatDate(emp.dob)} />
                            <InfoItem icon={<FiAward className="text-red-500" />} label="Wedding Date" value={formatDate(emp.weddingDate)} />
                            <div className="pt-4 mt-4 border-t border-slate-50">
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Labour Rule</p>
                                <p className="text-sm font-bold text-slate-700">{emp.labourRule || 'Standard Regulation'}</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

function InfoItem({ icon, label, value }) {
    return (
        <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center text-slate-400">
                {icon}
            </div>
            <div>
                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">{label}</p>
                <p className="text-sm font-bold text-slate-700">{value || 'Not Specified'}</p>
            </div>
        </div>
    );
}
