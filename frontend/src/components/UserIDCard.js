import React, { useRef } from 'react';
import { FiMail, FiPhone, FiMapPin, FiCalendar, FiBriefcase, FiDownload, FiX, FiPrinter } from 'react-icons/fi';
import { getServerUrl } from '@/lib/api';
import html2canvas from 'html2canvas';

const UserIDCard = ({ user, branches = [], onClose, theme }) => {
    if (!user) return null;

    const branchName = branches.find(b => b.id === user.branchId)?.name || 'Head Office';
    const profileImage = user.profileImage ? `${getServerUrl()}${user.profileImage}` : null;
    const employeeCode = user.employeeProfile?.employeeCode || 'EMP-001';
    const designation = user.employeeProfile?.designation?.name || 'Staff';
    const department = user.employeeProfile?.department?.name || 'General';
    const joiningDate = user.employeeProfile?.joiningDate;
    const cardRef = useRef(null);

    const handleDownload = async () => {
        if (!cardRef.current) return;
        try {
            const canvas = await html2canvas(cardRef.current, {
                useCORS: true,
                scale: 3,
                backgroundColor: '#ffffff',
                logging: false,
                onclone: (clonedDoc) => {
                    const el = clonedDoc.getElementById('id-card-container');
                    if (el) el.style.boxShadow = 'none';
                }
            });
            const link = document.createElement('a');
            link.download = `ID_Card_${user.name.replace(/\s+/g, '_')}.png`;
            link.href = canvas.toDataURL('image/png', 1.0);
            link.click();
        } catch (error) {
            console.error('Download failed:', error);
        }
    };

    return (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 text-left">
            <div className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-md overflow-hidden flex flex-col animate-in fade-in zoom-in duration-300">
                <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50 flex-shrink-0">
                    <div>
                        <h2 className="text-sm font-black text-slate-900 uppercase tracking-widest">Employee ID Card</h2>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-tight italic">Professional Identification</p>
                    </div>
                    <div className="flex gap-2">
                         <button 
                            onClick={() => window.print()} 
                            className="w-8 h-8 flex items-center justify-center rounded-full bg-white border border-slate-200 text-slate-400 hover:text-primary transition-all"
                            title="Print Card"
                        >
                            <FiPrinter size={14} />
                        </button>
                        <button 
                            onClick={onClose} 
                            className="w-8 h-8 flex items-center justify-center rounded-full bg-white border border-slate-200 text-slate-400 hover:text-red-500 transition-all font-bold"
                        >
                            <FiX size={16} />
                        </button>
                    </div>
                </div>

                <div className="p-8 flex flex-col items-center">
                    {/* ID Card Wrapper */}
                    <div id="id-card-container" ref={cardRef} className="w-[320px] h-[500px] bg-white rounded-3xl shadow-2xl border border-slate-100 relative overflow-hidden flex flex-col">
                        {/* Header Background */}
                        <div className="h-32 w-full relative overflow-hidden" style={{ backgroundColor: theme.primaryColor }}>
                             <div className="absolute inset-0 opacity-20" style={{ 
                                backgroundImage: `radial-gradient(circle at 20% 30%, white 1px, transparent 1px)`,
                                backgroundSize: '20px 20px'
                             }}></div>
                             <div className="absolute top-6 left-1/2 -translate-x-1/2 flex flex-col items-center">
                                <div className="text-white text-xs font-black tracking-[0.2em] uppercase opacity-80 mb-1">SN TECH KERALA</div>
                                <div className="text-[8px] text-white/60 font-medium uppercase tracking-[0.1em]">Jewellery Management System</div>
                             </div>
                        </div>

                        {/* Profile Image */}
                        <div className="absolute top-20 left-1/2 -translate-x-1/2">
                            <div className="w-32 h-32 rounded-3xl border-[6px] border-white shadow-xl overflow-hidden bg-slate-100 flex items-center justify-center ring-1 ring-slate-100 rotate-3 transform transition-transform hover:rotate-0 duration-500">
                                {profileImage ? (
                                    <img src={profileImage} alt={user.name} className="w-full h-full object-cover" />
                                ) : (
                                    <div className="w-full h-full flex items-center justify-center text-slate-300">
                                        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Card Details */}
                        <div className="mt-24 px-6 pb-8 flex flex-col flex-1">
                            <div className="text-center mb-6">
                                <h3 className="text-xl font-black text-slate-800 uppercase leading-tight mb-1 break-words px-2">{user.name}</h3>
                                <div className="inline-block px-3 py-1 rounded-full text-[10px] font-black tracking-[0.15em] uppercase text-white shadow-sm" style={{ backgroundColor: theme.primaryColor }}>
                                    {designation}
                                </div>
                            </div>

                            <div className="space-y-4 flex-1">
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="flex flex-col">
                                        <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-0.5">EMP ID</span>
                                        <span className="text-xs font-black text-slate-800">{employeeCode}</span>
                                    </div>
                                    <div className="flex flex-col text-right">
                                        <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Department</span>
                                        <span className="text-xs font-black text-slate-800">{department}</span>
                                    </div>
                                </div>

                                <div className="flex flex-col">
                                    <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Branch Location</span>
                                    <div className="flex items-center gap-2">
                                        <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: theme.primaryColor }}></div>
                                        <span className="text-xs font-bold text-slate-700">{branchName}</span>
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-4 pt-2">
                                     <div className="flex flex-col">
                                        <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Blood Group</span>
                                        <span className="text-xs font-black text-red-500 font-mono italic">O+ Positive</span>
                                    </div>
                                    <div className="flex flex-col text-right">
                                        <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Valid Thru</span>
                                        <span className="text-xs font-black text-slate-800">DEC 2026</span>
                                    </div>
                                </div>
                            </div>

                            {/* Barcode / Footer Area */}
                            <div className="mt-auto pt-6 border-t border-slate-50 flex flex-col items-center">
                                <div className="w-full h-10 bg-slate-50 rounded-lg flex items-center justify-center p-2 border border-slate-100 mb-2">
                                    {/* Simulated Barcode */}
                                    <div className="w-full h-full flex gap-[2px]">
                                        {[1,4,2,6,1,8,3,2,5,7,1,4,2,6,1,8,3,2,5,7,1,4,2].map((w, i) => (
                                            <div key={i} className="flex-1 bg-slate-800 opacity-80" style={{ flexGrow: w }}></div>
                                        ))}
                                    </div>
                                </div>
                                <div className="text-[7px] text-slate-400 font-bold uppercase tracking-[0.3em]">Verified Associate</div>
                            </div>
                        </div>

                         {/* Side Edge Decoration */}
                         <div className="absolute top-0 bottom-0 left-0 w-1 opacity-20" style={{ backgroundColor: theme.primaryColor }}></div>
                    </div>
                </div>

                <div className="p-6 bg-slate-50 border-t border-slate-100 flex gap-4 flex-shrink-0">
                    <button
                        onClick={onClose}
                        className="flex-1 py-3 text-slate-400 font-bold uppercase tracking-widest text-[10px] hover:text-slate-600 transition-all"
                    >
                        Close Preview
                    </button>
                    <button
                        onClick={handleDownload}
                        className="flex-[2] py-3 text-white font-black uppercase tracking-widest text-[10px] rounded-xl shadow-lg hover:-translate-y-0.5 active:scale-95 transition-all flex items-center justify-center gap-2"
                        style={{ backgroundColor: theme.primaryColor, boxShadow: `0 10px 15px -3px ${theme.primaryColor}40` }}
                    >
                        <FiDownload /> Download Pass
                    </button>
                </div>
            </div>
        </div>
    );
};

export default UserIDCard;
