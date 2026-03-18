
import React, { useState, useEffect, useRef } from 'react';
import { FiX, FiCheckCircle, FiInfo } from 'react-icons/fi';
import { FaTicketAlt, FaPiggyBank, FaAward, FaUserCircle } from 'react-icons/fa';
import { useTheme } from '@/context/ThemeContext';
import api, { getServerUrl } from '@/lib/api';
import toast from 'react-hot-toast';
import { motion, AnimatePresence } from 'framer-motion';

export default function VoucherRedemptionModal({ 
    isOpen, 
    onClose, 
    onSave, 
    customerId, 
    branchId, 
    requireApproval = true, 
    boardRate = 0, 
    appliedRedemptions = { advances: [], schemes: [] },
    preFetchedData = null 
}) {
    const { theme } = useTheme();
    const primary = theme?.primaryColor || '#2563eb';

    const parseSafe = (val) => {
        if (!val) return 0;
        if (typeof val === 'number') return val;
        const sanitized = val.toString().replace(/,/g, '');
        return parseFloat(sanitized) || 0;
    };

    const [activeTab, setActiveTab] = useState('advances'); // 'advances' | 'schemes'
    const [advances, setAdvances] = useState([]);
    const [schemes, setSchemes] = useState([]);
    const [loading, setLoading] = useState(false);
    const [selectedRedemptions, setSelectedRedemptions] = useState({
        advances: {}, // { id: amount }
        schemes: {}    // { id: { amount: number, bonus: number } }
    });

    // OTP States
    const [otpModal, setOtpModal] = useState(false);
    const [otpInput, setOtpInput] = useState('');
    const [otpLoading, setOtpLoading] = useState(false);
    const [otpMessage, setOtpMessage] = useState('Enter the 6-digit OTP sent to the customer\'s mobile to authorize this redemption.');
    const [otpRemainingSeconds, setOtpRemainingSeconds] = useState(0);

    const [forceManagement, setForceManagement] = useState(false);
    const [managementUsers, setManagementUsers] = useState([]);
    const [selectedManagementUserId, setSelectedManagementUserId] = useState(null);
    const [loadingUsers, setLoadingUsers] = useState(false);

    // Fetch management users when forceManagement is checked
    useEffect(() => {
        if (forceManagement && branchId) {
            const fetchUsers = async () => {
                setLoadingUsers(true);
                try {
                    const res = await api.get(`/new-pos/sales/management-users/${branchId}`);
                    setManagementUsers(res.data);
                    if (res.data.length > 0) {
                        setSelectedManagementUserId(res.data[0].id);
                    }
                } catch (error) {
                    console.error("Failed to fetch mgmt users:", error);
                } finally {
                    setLoadingUsers(false);
                }
            };
            fetchUsers();
        } else {
            setManagementUsers([]);
            setSelectedManagementUserId(null);
        }
    }, [forceManagement, branchId]);

    const lastFetchRef = useRef(null);

    useEffect(() => {
        if (preFetchedData && preFetchedData.customerId === customerId) {
            setAdvances(preFetchedData.advances || []);
            setSchemes(preFetchedData.schemes || []);
            setLoading(false);
            return;
        }

        const fetchKey = `${isOpen}-${customerId}`;
        if (isOpen && customerId && lastFetchRef.current !== fetchKey) {
            lastFetchRef.current = fetchKey;
            fetchData();
        }
        
        if (!isOpen) {
            lastFetchRef.current = null;
        }
    }, [isOpen, customerId]);

    // Handle OTP countdown timer
    useEffect(() => {
        if (!isOpen || !customerId) return;
        
        const checkPendingOtp = () => {
            const pendingKey = `pending_voucher_otp_${customerId}`;
            const expiryStr = localStorage.getItem(pendingKey);
            if (expiryStr) {
                const expiryTime = parseInt(expiryStr);
                const remaining = Math.max(0, Math.floor((expiryTime - Date.now()) / 1000));
                
                if (remaining > 0) {
                    setOtpRemainingSeconds(remaining);
                } else {
                    setOtpRemainingSeconds(0);
                    localStorage.removeItem(pendingKey);
                }
            }
        };

        checkPendingOtp();
        const interval = setInterval(checkPendingOtp, 1000);
        return () => clearInterval(interval);
    }, [isOpen, customerId, otpModal]);

    const formatTime = (seconds) => {
        const m = Math.floor(seconds / 60);
        const s = seconds % 60;
        return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    };

    const fetchData = async () => {
        if (loading) return;
        setLoading(true);
        try {
            const [advRes, schRes] = await Promise.all([
                api.get(`/customer-advances?customerId=${customerId}&status=OPEN&branchId=${branchId}`),
                api.get(`/schemes/registrations?customerId=${customerId}&status=ACTIVE&branchId=${branchId}`)
            ]);
            
            // Filter advances which have a balance
            setAdvances(advRes.data.filter(a => parseFloat(a.balanceAmount) > 0));
            setSchemes(schRes.data);
        } catch (error) {
            console.error("Failed to fetch redemption data:", error);
        } finally {
            setLoading(false);
        }
    };

    const handleAdvanceChange = (id, amount, maxAmount) => {
        const val = Math.min(parseFloat(amount || 0), parseFloat(maxAmount));
        setSelectedRedemptions(prev => ({
            ...prev,
            advances: {
                ...prev.advances,
                [id]: val
            }
        }));
    };


    const handleSchemeChange = (scheme, isSelected) => {
        if (isSelected) {
            setSelectedRedemptions(prev => ({
                ...prev,
                schemes: {
                    ...prev.schemes,
                    [scheme.id]: {
                        schemeNo: scheme.schemeNumber || scheme.schemeNo,
                        total: parseFloat(scheme.totalPayable) + (parseFloat(scheme.eligibleBonusAmount) || 0),
                        principal: parseFloat(scheme.totalPayable),
                        bonus: scheme.eligibleBonusAmount || 0,
                        accountNumber: scheme.accountNumber,
                        schemeName: scheme.scheme?.name
                    }
                }
            }));
        } else {
            setSelectedRedemptions(prev => {
                const newSchemes = { ...prev.schemes };
                delete newSchemes[scheme.id];
                return { ...prev, schemes: newSchemes };
            });
        }
    };

    const applyRedemptions = () => {
        const result = {
            advances: Object.entries(selectedRedemptions.advances)
                .filter(([_, amt]) => amt > 0)
                .map(([id, amt]) => {
                    const adv = advances.find(a => a.id === parseInt(id));
                    const advanceAmount = parseSafe(adv?.advanceAmount || 0);
                    const balanceAmount = parseSafe(adv?.balanceAmount || adv?.paidAmount || advanceAmount);
                    const bookingWeight = parseSafe(adv?.bookingWeight || 0);
                    const redeemedAmt = parseSafe(amt);

                    // Calculate the weight proportional to how much of the advance is being redeemed.
                    // If redeeming full balance, use full booking weight. If partial, scale proportionally.
                    const weight = balanceAmount > 0
                        ? (redeemedAmt / balanceAmount) * bookingWeight
                        : (adv?.goldRate > 0 ? redeemedAmt / adv.goldRate : 0);

                    return {
                        id: parseInt(id),
                        amount: redeemedAmt,
                        advanceNumber: adv?.advanceNumber,
                        goldRate: adv?.goldRate || 0,
                        weight,
                        purity: adv?.purity
                    };
                }),
            schemes: Object.entries(selectedRedemptions.schemes).map(([id, data]) => ({
                id: parseInt(id),
                ...data
            }))
        };
        onSave(result);
        setOtpModal(false);
        setOtpInput('');
        onClose();
    };

    const handleConfirm = async () => {
        const totalRedeemed = 
            Object.values(selectedRedemptions.advances).reduce((a, b) => a + (parseFloat(b) || 0), 0) +
            Object.values(selectedRedemptions.schemes).reduce((a, b) => a + (parseFloat(b.total) || 0), 0);

        if (totalRedeemed <= 0) {
            toast.error("Please select at least one item to redeem");
            return;
        }

        // Check if OTP is required for this branch
        if (requireApproval === false) {
            applyRedemptions();
            return;
        }

        // Broad search is allowed now, we don't strictly require selectedManagementUserId
        // but if they check "Send to Management" and nobody exists, the backend will catch it.

        // Check if there is an active OTP session for this customer
        try {
            const savedOtpsStr = localStorage.getItem('verified_vouchers_otp');
            if (savedOtpsStr) {
                const savedOtps = JSON.parse(savedOtpsStr);
                const customerSession = savedOtps[customerId];
                if (customerSession && (Date.now() - customerSession) < 10 * 60 * 1000) {
                    // Active session found (< 10 mins). Skip OTP.
                    toast.success("Using existing verified session");
                    applyRedemptions();
                    return;
                }
            }
        } catch (e) {
            console.error("Failed to parse verified OTPs", e);
        }

        // Check if there is already a pending OTP sent within the 10 minute window
        const pendingKey = `pending_voucher_otp_${customerId}`;
        const existingExpiry = localStorage.getItem(pendingKey);
        if (existingExpiry && parseInt(existingExpiry) > Date.now()) {
            setOtpModal(true);
            setOtpMessage('An OTP is already active. Please enter it below.');
            return;
        }

        generateNewOtp();
    };

    const generateNewOtp = async () => {
        console.log('[OTP DEBUG] Generating new OTP request...');
        setOtpLoading(true);
        try {
            // Aggregate values for the OTP Chat UI Card
            const totalRedeemedAmount = 
                Object.values(selectedRedemptions.advances).reduce((a, b) => a + (parseFloat(b) || 0), 0) +
                Object.values(selectedRedemptions.schemes).reduce((a, b) => a + (parseFloat(b.total) || 0), 0);
            
            const totalRedeemedWeight = Object.entries(selectedRedemptions.advances)
                .reduce((total, [id, amt]) => {
                    const adv = advances.find(a => a.id === parseInt(id));
                    if (adv && adv.goldRate > 0) {
                        return total + (parseFloat(amt) / parseFloat(adv.goldRate));
                    }
                    return total;
                }, 0);

            const redemptionIdentifiers = [
                ...Object.keys(selectedRedemptions.advances).filter(id => selectedRedemptions.advances[id] > 0).map(id => advances.find(a => a.id === parseInt(id))?.advanceNumber),
                ...Object.keys(selectedRedemptions.schemes).filter(id => selectedRedemptions.schemes[id]?.total > 0).map(id => schemes.find(s => s.id === parseInt(id))?.schemeNumber)
            ].filter(Boolean).join(', ');

            const firstAdvanceId = Object.keys(selectedRedemptions.advances).find(id => selectedRedemptions.advances[id] > 0);
            const firstAdvance = firstAdvanceId ? advances.find(a => a.id === parseInt(firstAdvanceId)) : null;
            const metalRate = firstAdvance?.goldRate || null;
            const dueDate = firstAdvance?.dueDate || null;
            const planName = firstAdvance?.advancePlan?.planName || null;

            const res = await api.post('/new-pos/sales/generate-redemption-otp', { 
                customerId, 
                branchId,
                forceManagement,
                selectedManagementUserId,
                summary: {
                    totalRedeemedAmount,
                    totalRedeemedWeight: totalRedeemedWeight > 0 ? totalRedeemedWeight.toFixed(3) : null,
                    metalRate,
                    purity: firstAdvance?.purity || null,
                    purityName: firstAdvance?.purityName || null,
                    dueDate,
                    planName,
                    redemptionIdentifiers,
                    advanceDate: firstAdvance?.advanceDate || null,
                    customerPhone: firstAdvance?.customer?.phone || null,
                    currentMetalRate: boardRate
                }
            });
            
            // Set 10-minute expiry in local storage
            const expiryTime = Date.now() + 10 * 60 * 1000;
            localStorage.setItem(`pending_voucher_otp_${customerId}`, expiryTime.toString());
            setOtpRemainingSeconds(10 * 60);

            setOtpModal(true);
            setOtpInput(''); // Clear previous input
            const msg = res.data?.message || 'OTP sent to Customer';
            setOtpMessage(msg);
            toast.success(msg);
        } catch (error) {
            toast.error(error.response?.data?.error || 'Failed to send OTP');
        } finally {
            setOtpLoading(false);
        }
    };

    const verifyAndApply = async () => {
        if (!otpInput || otpInput.length !== 6) return toast.error('Enter a valid 6-digit OTP');
        
        setOtpLoading(true);
        try {
            await api.post('/new-pos/sales/verify-redemption-otp', { customerId, otp: otpInput });
            toast.success('OTP Verified Successfully');

            // Save verification timestamp to localStorage
            try {
                const savedOtpsStr = localStorage.getItem('verified_vouchers_otp');
                const savedOtps = savedOtpsStr ? JSON.parse(savedOtpsStr) : {};
                savedOtps[customerId] = Date.now();
                localStorage.setItem('verified_vouchers_otp', JSON.stringify(savedOtps));
                localStorage.removeItem(`pending_voucher_otp_${customerId}`); // clear pending state
            } catch (e) {
                console.error("Failed to save verified OTP", e);
            }
            
            applyRedemptions();
        } catch (error) {
            toast.error(error.response?.data?.error || 'Invalid OTP');
        } finally {
            setOtpLoading(false);
        }
    };

    if (!isOpen) return null;

    const totalRedeemed = 
        Object.values(selectedRedemptions.advances).reduce((a, b) => a + (parseFloat(b) || 0), 0) +
        Object.values(selectedRedemptions.schemes).reduce((a, b) => a + (parseFloat(b.total) || 0), 0);

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm transition-opacity">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl flex flex-col max-h-[90vh] overflow-hidden border border-slate-200">
                {/* Header */}
                <div className="flex items-center justify-between p-5 border-b" style={{ backgroundColor: `${primary}08` }}>
                    <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg" style={{ backgroundColor: `${primary}20`, color: primary }}>
                            <FaTicketAlt size={18} />
                        </div>
                        <div>
                            <h2 className="text-xl font-bold tracking-tight text-slate-800">Voucher Redemption</h2>
                            <p className="text-xs font-semibold text-slate-500">Redeem customer advances and schemes.</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-2 rounded-xl hover:bg-slate-100 text-slate-400 hover:text-red-500 transition-colors">
                        <FiX size={20} />
                    </button>
                </div>

                {/* Tabs */}
                <div className="flex border-b">
                    <button 
                        className={`flex-1 py-4 text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-2 transition-all ${activeTab === 'advances' ? 'border-b-2 bg-slate-50' : 'text-slate-400 hover:bg-slate-50 hover:text-slate-600'}`}
                        style={{ 
                            borderColor: activeTab === 'advances' ? primary : 'transparent',
                            color: activeTab === 'advances' ? primary : undefined
                        }}
                        onClick={() => setActiveTab('advances')}
                    >
                        <FaPiggyBank /> Advances ({advances.length})
                    </button>
                    <button 
                        className={`flex-1 py-4 text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-2 transition-all ${activeTab === 'schemes' ? 'border-b-2 bg-slate-50' : 'text-slate-400 hover:bg-slate-50 hover:text-slate-600'}`}
                        style={{ 
                            borderColor: activeTab === 'schemes' ? primary : 'transparent',
                            color: activeTab === 'schemes' ? primary : undefined
                        }}
                        onClick={() => setActiveTab('schemes')}
                    >
                        <FaAward /> Schemes ({schemes.length})
                    </button>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto p-6 bg-slate-50/50">
                    {loading ? (
                        <div className="h-40 flex items-center justify-center">
                            <div className="w-8 h-8 border-4 border-slate-200 border-t-blue-600 rounded-full animate-spin"></div>
                        </div>
                    ) : activeTab === 'advances' ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {advances.map(adv => {
                                    const existingRedemption = appliedRedemptions?.advances?.find(a => a.id === adv.id)?.amount || 0;
                                    const currentBalance = parseSafe(adv.balanceAmount) - parseSafe(existingRedemption);
                                    
                                    return (
                                        <div key={adv.id} className="bg-white rounded-xl border object-cover shadow-sm p-4 relative overflow-hidden transition-all hover:shadow-md"
                                             style={{ borderColor: selectedRedemptions.advances[adv.id] > 0 ? primary : '#e2e8f0' }}>
                                            
                                            {selectedRedemptions.advances[adv.id] > 0 && (
                                                <div className="absolute top-0 right-0 w-16 h-16 overflow-hidden">
                                                    <div className="absolute top-3 -right-6 text-white text-[8px] font-bold uppercase py-1 px-8 rotate-45 text-center shadow-sm"
                                                         style={{ backgroundColor: primary }}>
                                                        Selected
                                                    </div>
                                                </div>
                                            )}

                                            <div className="flex justify-between items-start mb-2">
                                                <div>
                                                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">#{adv.advanceNumber}</p>
                                                    <p className="text-sm font-black text-slate-800">{new Date(adv.advanceDate).toLocaleDateString()}</p>
                                                </div>
                                                <div className="text-right">
                                                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Balance</p>
                                                    <p className="text-sm font-black text-green-600">₹{currentBalance.toLocaleString()}</p>
                                                </div>
                                            </div>

                                            {/* Amount Details Layer */}
                                            <div className="grid grid-cols-2 gap-2 mb-3 bg-slate-50/50 p-2 rounded-lg border border-slate-100 border-dashed">
                                                <div>
                                                    <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Original Paid</p>
                                                    <p className="text-[10px] font-bold text-slate-600">₹{parseFloat(adv.paidAmount || 0).toLocaleString()}</p>
                                                </div>
                                                <div className="text-right">
                                                    <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Already Settled</p>
                                                    <p className="text-[10px] font-bold text-slate-600">
                                                        ₹{(parseSafe(adv.paidAmount) - currentBalance + parseSafe(selectedRedemptions.advances[adv.id])).toLocaleString()}
                                                    </p>
                                                </div>
                                            </div>

                                    <div className="flex justify-between items-center mb-3">
                                        <div>
                                            <p className="text-[px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Plan</p>
                                            <p className="text-[10px] font-bold text-blue-600 truncate max-w-[120px]">{adv.advancePlan?.planName || 'Standard'}</p>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1 text-red-400">Due Date</p>
                                            <p className="text-[10px] font-bold text-red-500">{adv.dueDate ? new Date(adv.dueDate).toLocaleDateString() : '—'}</p>
                                        </div>
                                    </div>

                                    {/* Additional Detail Layer */}
                                    <div className="grid grid-cols-3 gap-2 mb-4 pt-3 border-t border-slate-100">
                                        <div>
                                            <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Rate</span>
                                            <p className="text-xs font-bold text-slate-700">₹{parseFloat(adv.goldRate || 0).toLocaleString()}</p>
                                        </div>
                                        <div className="border-l border-slate-100 pl-2">
                                            <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Purchase Wt</span>
                                            <p className="text-xs font-bold text-slate-700">{parseFloat(adv.bookingWeight || 0).toFixed(3)}g</p>
                                        </div>
                                        <div className="text-right border-l border-slate-100 pl-2">
                                            <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Actual Wt</span>
                                            <p className="text-xs font-bold text-slate-700">{parseFloat(adv.actualWeight || 0).toFixed(3)}g</p>
                                        </div>
                                                                               <div className="flex flex-col gap-2">
                                                <div className="relative">
                                                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[9px] font-black text-slate-400 uppercase">Amount</span>
                                                    <input 
                                                        type="number" 
                                                        value={selectedRedemptions.advances[adv.id] || ''}
                                                        onChange={(e) => {
                                                            const val = parseFloat(e.target.value || 0);
                                                            if (val > currentBalance) {
                                                                toast.error(`Amount cannot exceed balance of ₹${currentBalance}`);
                                                                handleAdvanceChange(adv.id, currentBalance, currentBalance);
                                                            } else {
                                                                handleAdvanceChange(adv.id, e.target.value, currentBalance);
                                                            }
                                                        }}
                                                        placeholder="0.00"
                                                        className={`w-full border rounded-lg pl-14 pr-3 py-2 text-sm font-bold focus:ring-2 outline-none transition-all placeholder:font-medium placeholder:text-slate-300 ${selectedRedemptions.advances[adv.id] > 0 ? '' : 'border-slate-200'}`}
                                                        style={{ 
                                                            '--tw-ring-color': `${primary}40`,
                                                            borderColor: selectedRedemptions.advances[adv.id] > 0 ? primary : undefined,
                                                            backgroundColor: selectedRedemptions.advances[adv.id] > 0 ? `${primary}08` : undefined
                                                        }}
                                                    />
                                                </div>
                                                <div className="flex justify-between items-center text-[8px] font-bold text-slate-400 uppercase tracking-tighter px-1">
                                                    <span>Available: ₹{currentBalance.toLocaleString()} (Approx. {(currentBalance / (adv.goldRate || boardRate || 1)).toFixed(3)}g)</span>
                                                    <button 
                                                        onClick={() => handleAdvanceChange(adv.id, currentBalance, currentBalance)}
                                                        className="text-primary hover:underline"
                                                    >
                                                        Max Value
                                                    </button>
                                                </div>
                                             </div>
     </div>
                                        </div>
                                    );
                                })}
                            {advances.length === 0 && (
                                <div className="col-span-full py-12 flex flex-col items-center justify-center text-slate-400 border-2 border-dashed border-slate-200 rounded-2xl">
                                    <FaPiggyBank size={32} className="mb-3 text-slate-300" />
                                    <p className="text-sm font-bold">No active advances found</p>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {schemes.map(sch => (
                                <div key={sch.id} 
                                     onClick={() => handleSchemeChange(sch, !selectedRedemptions.schemes[sch.id])}
                                     className={`bg-white rounded-xl border p-4 relative overflow-hidden transition-all cursor-pointer hover:shadow-md ${selectedRedemptions.schemes[sch.id] ? 'ring-2' : ''}`}
                                     style={{ 
                                         borderColor: selectedRedemptions.schemes[sch.id] ? primary : '#e2e8f0',
                                         '--tw-ring-color': selectedRedemptions.schemes[sch.id] ? `${primary}40` : 'transparent'
                                     }}>
                                    
                                    {selectedRedemptions.schemes[sch.id] && (
                                        <div className="absolute top-3 right-3 text-white rounded-full p-1 shadow-sm" style={{ backgroundColor: primary }}>
                                            <FiCheckCircle size={14} />
                                        </div>
                                    )}

                                    <div className="flex gap-4">
                                        <div className="w-12 h-12 rounded-xl flex items-center justify-center text-xl shadow-inner" style={{ backgroundColor: `${primary}15`, color: primary }}>
                                            <FaAward />
                                        </div>
                                        <div className="flex-1">
                                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{sch.accountNumber}</p>
                                            <p className="text-sm font-bold text-slate-800 leading-tight mb-3">{sch.scheme?.name}</p>
                                            
                                            <div className="grid grid-cols-2 gap-y-2 gap-x-4 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                                                <div>
                                                    <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Paid Total</p>
                                                    <p className="text-xs font-bold text-slate-700">₹{parseFloat(sch.totalPayable).toLocaleString()}</p>
                                                </div>
                                                <div>
                                                    <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Bonus</p>
                                                    <p className="text-xs font-bold text-green-600">+₹{parseFloat(sch.eligibleBonusAmount || 0).toLocaleString()}</p>
                                                </div>
                                                <div className="col-span-2 pt-1.5 border-t border-slate-200 mt-1">
                                                    <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Total Value</p>
                                                    <p className="text-sm font-black text-slate-800">₹{(parseFloat(sch.totalPayable) + parseFloat(sch.eligibleBonusAmount || 0)).toLocaleString()}</p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                            {schemes.length === 0 && (
                                <div className="col-span-full py-12 flex flex-col items-center justify-center text-slate-400 border-2 border-dashed border-slate-200 rounded-2xl">
                                    <FaAward size={32} className="mb-3 text-slate-300" />
                                    <p className="text-sm font-bold">No active schemes found</p>
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="p-4 border-t flex flex-col md:flex-row justify-between items-center gap-4 bg-slate-50">
                    <div className="flex flex-col flex-1">
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-tight">Total Voucher Redemption</span>
                        <span className="text-xl font-black font-mono leading-none mt-1" style={{ color: primary }}>₹{totalRedeemed.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                        
                        <label className="flex items-center gap-2 mt-2 cursor-pointer border border-slate-200 py-1.5 px-3 rounded-lg bg-white w-max hover:bg-amber-50 hover:border-amber-200 transition-colors group">
                            <input 
                                type="checkbox"
                                checked={forceManagement}
                                onChange={(e) => setForceManagement(e.target.checked)}
                                className="w-3.5 h-3.5 text-amber-500 rounded border-slate-300 focus:ring-amber-500 cursor-pointer"
                            />
                            <span className="text-[10px] font-black uppercase tracking-wider text-slate-600 group-hover:text-amber-700">Send OTP to Management</span>
                        </label>
                        
                        <AnimatePresence>
                            {forceManagement && (
                                <motion.div 
                                    initial={{ opacity: 0, height: 0, marginTop: 0 }}
                                    animate={{ opacity: 1, height: 'auto', marginTop: 12 }}
                                    exit={{ opacity: 0, height: 0, marginTop: 0 }}
                                    className="overflow-hidden"
                                >
                                    <div className="p-3 bg-white border border-amber-200 rounded-xl shadow-sm">
                                        <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                                            <FiInfo className="text-amber-500" /> Wait for specific manager approval
                                        </p>
                                        {loadingUsers ? (
                                            <div className="text-xs font-medium text-slate-400 animate-pulse">Loading branch managers...</div>
                                        ) : managementUsers.length === 0 ? (
                                            <div className="text-xs font-bold text-red-500 bg-red-50 p-2 rounded-lg border border-red-100">No management users isolated for this branch! Check settings.</div>
                                        ) : (
                                            <div className="flex flex-wrap gap-2">
                                                {managementUsers.map(u => (
                                                    <button
                                                        key={u.id}
                                                        onClick={() => setSelectedManagementUserId(u.id)}
                                                        className={`flex items-center gap-2 p-1.5 pr-3 rounded-full border transition-all ${selectedManagementUserId === u.id ? 'border-amber-400 bg-amber-50 ring-2 ring-amber-400/30' : 'border-slate-200 hover:border-slate-300 bg-slate-50'}`}
                                                    >
                                                        <div className="w-7 h-7 rounded-full bg-slate-200 overflow-hidden flex items-center justify-center border border-white shadow-sm">
                                                            {u.profileImage ? (
                                                                <img src={`${getServerUrl().replace('/api', '')}${u.profileImage}`} className="w-full h-full object-cover" alt={u.name} />
                                                            ) : (
                                                                <FaUserCircle className="text-slate-400 w-full h-full" />
                                                            )}
                                                        </div>
                                                        <div className="flex flex-col items-start translate-y-px">
                                                            <span className={`text-[10px] font-black leading-none ${selectedManagementUserId === u.id ? 'text-amber-900' : 'text-slate-700'}`}>{u.name || u.username}</span>
                                                            <span className="text-[8px] font-bold text-slate-400 uppercase tracking-wider leading-none mt-0.5">{u.role}</span>
                                                        </div>
                                                        {selectedManagementUserId === u.id && (
                                                            <FiCheckCircle className="text-amber-500 ml-1" size={12} />
                                                        )}
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>

                    <div className="flex gap-3 w-full md:w-auto h-full items-end mt-4 md:mt-0">
                        <button 
                            onClick={onClose}
                            className="flex-1 md:flex-none px-8 py-3 rounded-xl border border-slate-200 text-slate-600 font-black text-[10px] uppercase tracking-widest hover:bg-slate-100 transition-all shadow-sm bg-white"
                        >
                            Cancel
                        </button>
                        <button 
                            onClick={handleConfirm}
                            className="flex-1 md:flex-none px-10 py-3 rounded-xl text-white font-black text-[10px] uppercase tracking-widest shadow-lg transition-all flex items-center justify-center gap-2 group"
                            style={{ backgroundColor: primary, boxShadow: `0 4px 14px ${primary}40` }}
                        >
                            <FiCheckCircle className="transition-transform group-active:scale-90" />
                            Apply Redemptions
                        </button>
                    </div>
                </div>
            </div>

            {/* OTP Modal Overlay */}
            <AnimatePresence>
                {otpModal && (
                    <motion.div
                        key="otp-overlay"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md"
                    >
                        <motion.div
                            initial={{ scale: 0.95, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.95, opacity: 0 }}
                            className="bg-white rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden border border-slate-100 p-8 flex flex-col items-center text-center"
                        >
                            <div className="w-16 h-16 rounded-full flex items-center justify-center mb-6 shadow-inner" style={{ backgroundColor: `${primary}15`, color: primary }}>
                                <FiCheckCircle size={32} />
                            </div>
                            <h3 className="text-xl font-black text-slate-800 tracking-tight mb-2">Verify Redemption</h3>
                            <p className={`text-xs font-bold mb-6 px-4 ${otpMessage.includes('Management') || otpMessage.includes('internally') ? 'text-amber-600' : 'text-slate-500'}`}>
                                {otpMessage}
                            </p>

                            <div className="w-full space-y-4">
                                <input
                                    type="text"
                                    maxLength={6}
                                    value={otpInput}
                                    onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                                    placeholder="• • • • • •"
                                    className="w-full text-center text-3xl tracking-[0.5em] font-black bg-slate-50 border-none rounded-2xl py-4 focus:ring-2 outline-none text-slate-800 placeholder:text-slate-300 transition-all font-mono"
                                    style={{ '--tw-ring-color': `${primary}30` }}
                                    autoFocus
                                />

                                <div className="grid grid-cols-2 gap-3 pt-4">
                                    <button
                                        onClick={() => {
                                            setOtpModal(false);
                                            setOtpInput('');
                                        }}
                                        className="px-4 py-3 bg-slate-100 text-slate-600 text-[11px] font-black rounded-xl uppercase tracking-widest hover:bg-slate-200 transition-colors"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        onClick={verifyAndApply}
                                        disabled={otpInput.length !== 6 || otpLoading || otpRemainingSeconds === 0}
                                        className="px-4 py-3 text-white text-[11px] font-black rounded-xl uppercase tracking-widest hover:-translate-y-0.5 shadow-lg transition-all disabled:opacity-50 disabled:translate-y-0 flex items-center justify-center gap-2"
                                        style={{ backgroundColor: primary, boxShadow: `0 4px 14px ${primary}40` }}
                                    >
                                        {otpLoading ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : 'Verify'}
                                    </button>
                                </div>
                                <div className="pt-2 text-center">
                                    {otpRemainingSeconds > 0 ? (
                                        <div className="flex flex-col items-center gap-1.5">
                                            <p className="text-xs font-bold text-slate-400 font-mono">
                                                Expires in <span style={{ color: primary }}>{formatTime(otpRemainingSeconds)}</span>
                                            </p>
                                            {/* Allow resend after 30 seconds of issuance (600 - 30 = 570) */}
                                            {otpRemainingSeconds < 570 && (
                                                <button 
                                                    onClick={generateNewOtp}
                                                    disabled={otpLoading}
                                                    className="text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-slate-600 transition-colors disabled:opacity-50"
                                                >
                                                    {otpLoading ? 'Sending...' : 'Resend Code'}
                                                </button>
                                            )}
                                        </div>
                                    ) : (
                                        <div className="flex flex-col items-center gap-2">
                                            <p className="text-xs font-bold text-red-500">OTP Expired</p>
                                            <button 
                                                onClick={generateNewOtp}
                                                disabled={otpLoading}
                                                className="text-xs font-bold underline hover:text-slate-800 transition-colors"
                                                style={{ color: primary }}
                                            >
                                                {otpLoading ? 'Sending...' : 'Resend OTP'}
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
