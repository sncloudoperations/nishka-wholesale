import { useState, useEffect } from 'react';
import api from '@/lib/api';
import {
    FiCheckCircle, FiXCircle, FiPrinter, FiPlusCircle, FiDollarSign, FiBox, FiSettings,
    FiSearch, FiUser, FiCalendar, FiSave, FiList, FiArrowRight, FiArrowLeft, FiEdit, FiTrash2, FiX
} from 'react-icons/fi';
import { toast } from 'react-toastify';
import { useTheme } from '@/context/ThemeContext';
import SearchableSelect from '@/components/SearchableSelect';
import CustomerModal from '@/components/CustomerModal';
import { format, addDays } from 'date-fns';

export default function CustomerAdvance() {
    const { theme } = useTheme();
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [activeTab, setActiveTab] = useState('history');
    const [view, setView] = useState('list'); // 'list' is now the only primary view
    const [loading, setLoading] = useState(false);
    const [advances, setAdvances] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [salesmen, setSalesmen] = useState([]);
    const [plans, setPlans] = useState([]);
    const [boardRates, setBoardRates] = useState([]);
    const [branches, setBranches] = useState([]);
    const [selectedBranch, setSelectedBranch] = useState('');
    const [user, setUser] = useState(null);
    const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [fromDate, setFromDate] = useState(format(new Date(new Date().getFullYear(), new Date().getMonth(), 1), 'yyyy-MM-dd'));
    const [toDate, setToDate] = useState(format(new Date(), 'yyyy-MM-dd'));

    const [step, setStep] = useState(1);
    const [editingId, setEditingId] = useState(null);

    const [formData, setFormData] = useState({
        customerId: '',
        salesmanId: '',
        advancePlanId: '',
        purity: '',
        goldRate: '',
        bookingWeight: '',
        actualWeight: '',
        bookingPercentage: '',
        advanceAmount: '',
        remarks: '',
        advanceDate: format(new Date(), 'yyyy-MM-dd')
    });

    const [dueDate, setDueDate] = useState('');
    const [selectedAdvance, setSelectedAdvance] = useState(null);

    useEffect(() => {
        const storedUser = JSON.parse(localStorage.getItem('user'));
        setUser(storedUser);
        if (storedUser?.branchId) {
            setSelectedBranch(storedUser.branchId.toString());
        }
        fetchData();
    }, []);

    useEffect(() => {
        if (selectedBranch || (user?.role === 'admin' && !selectedBranch)) {
            fetchAdvances();
        }
    }, [selectedBranch, user, fromDate, toDate]);

    const fetchData = async () => {
        try {
            const [custRes, salesRes, plansRes, ratesRes, branchRes] = await Promise.all([
                api.get('/customers'),
                api.get('/users'),
                api.get('/advance-plans'),
                api.get('/metal-prices'),
                api.get('/branches')
            ]);
            setCustomers(custRes.data);
            setSalesmen(salesRes.data);
            setPlans(plansRes.data.filter(p => p.isActive));
            setBoardRates(ratesRes.data);
            setBranches(branchRes.data);
        } catch (error) {
            console.error('Fetch Data Error:', error);
        }
    };

    const fetchAdvances = async () => {
        setLoading(true);
        try {
            let url = `/customer-advances?fromDate=${fromDate}&toDate=${toDate}`;
            if (selectedBranch) {
                url += `&branchId=${selectedBranch}`;
            }
            const { data } = await api.get(url);
            setAdvances(data);
        } catch (error) {
            toast.error('Failed to fetch advances');
        } finally {
            setLoading(false);
        }
    };

    const handleCustomerCreated = (newCustomer) => {
        setCustomers(prev => [...prev, newCustomer]);
        setFormData(prev => ({ ...prev, customerId: newCustomer.id }));
        setIsCustomerModalOpen(false);
        toast.success(`Customer ${newCustomer.name} created and selected`);
    };

    // Auto-calculations
    useEffect(() => {
        if (formData.purity) {
            const rateObj = boardRates.find(r => r.purity === formData.purity && r.metalType === 'GOLD');
            if (rateObj) {
                const newRate = rateObj.rate;
                setFormData(prev => {
                    const updates = calculateFromWeight(prev.bookingWeight, newRate, prev.bookingPercentage);
                    return { ...prev, goldRate: newRate, ...updates };
                });
            }
        }
    }, [formData.purity, boardRates]);

    const findPlanByPercentage = (percentage) => {
        if (!percentage || isNaN(percentage)) return null;
        const p = parseFloat(percentage);
        return plans.find(plan => 
            p >= parseFloat(plan.advanceFrom) && 
            p <= parseFloat(plan.advanceTo)
        );
    };

    const autoSelectPlan = (percentage) => {
        const matchingPlan = findPlanByPercentage(percentage);
        if (matchingPlan) {
            setFormData(prev => ({ 
                ...prev, 
                advancePlanId: matchingPlan.id,
                bookingPercentage: percentage
            }));
            return matchingPlan.id;
        }
        return null;
    };

    const calculateFromWeight = (weight, rate, currentPercentage) => {
        if (!weight || !rate) return {};
        const w = parseFloat(weight);
        const r = parseFloat(rate);
        
        const p = parseFloat(currentPercentage || 0);
        const amount = (w * r) * (p / 100);
        const actualWt = amount / r;
        return {
            advanceAmount: amount.toFixed(2),
            actualWeight: actualWt.toFixed(3)
        };
    };

    const calculateFromAmount = (amount, rate, currentPercentage, currentBookingWt) => {
        if (!amount || !rate) return {};
        const a = parseFloat(amount);
        const r = parseFloat(rate);
        
        const actualWt = a / r;
        const cbw = parseFloat(currentBookingWt || 0);

        // If we have a booking weight, we calculate the percentage from it (Auto-mapping)
        if (cbw > 0) {
            const percentage = (a / (cbw * r)) * 100;
            const matchingPlan = findPlanByPercentage(percentage);
            return {
                bookingPercentage: percentage.toFixed(2),
                advancePlanId: matchingPlan?.id || formData.advancePlanId,
                actualWeight: actualWt.toFixed(3)
            };
        } else {
            // If No booking weight, calculate it based on current percentage
            const p = parseFloat(currentPercentage || 100);
            const bookingWt = a / (r * (p / 100));
            return {
                bookingWeight: bookingWt.toFixed(3),
                actualWeight: actualWt.toFixed(3)
            };
        }
    };

    useEffect(() => {
        if (formData.advancePlanId) {
            const plan = plans.find(p => p.id == formData.advancePlanId);
            if (plan) {
                const startDate = formData.advanceDate ? new Date(formData.advanceDate) : new Date();
                const dDate = addDays(startDate, plan.days);
                setDueDate(format(dDate, 'dd-MM-yyyy'));

                const currentP = parseFloat(formData.bookingPercentage || 0);
                const minP = parseFloat(plan.advanceFrom);
                const maxP = parseFloat(plan.advanceTo);

                if (currentP < minP || currentP > maxP) {
                    const newP = minP;
                    setFormData(prev => {
                        const newState = { ...prev, bookingPercentage: newP };
                        if (parseFloat(prev.bookingWeight || 0) > 0 && prev.goldRate) {
                            const updates = calculateFromWeight(prev.bookingWeight, prev.goldRate, newP);
                            return { ...newState, ...updates };
                        } else if (parseFloat(prev.advanceAmount || 0) > 0 && prev.goldRate) {
                            const updates = calculateFromAmount(prev.advanceAmount, prev.goldRate, newP, prev.bookingWeight);
                            return { ...newState, ...updates };
                        }
                        return newState;
                    });
                }
            }
        }
    }, [formData.advancePlanId, formData.advanceDate, plans]);

    const handleSubmit = async (e) => {
        if (e) e.preventDefault();
        try {
            if (editingId) {
                await api.put(`/customer-advances/${editingId}`, { ...formData });
                toast.success('Advance updated successfully');
            } else {
                await api.post('/customer-advances', { ...formData, status: 'DRAFT' });
                toast.success('Advance saved as Draft');
            }
            resetForm();
            setActiveTab('history');
            fetchAdvances();
        } catch (error) {
            toast.error(error.response?.data?.error || 'Failed to save advance');
        }
    };

    const resetForm = () => {
        setFormData({
            customerId: '',
            salesmanId: '',
            advancePlanId: '',
            purity: '',
            goldRate: '',
            bookingWeight: '',
            actualWeight: '',
            bookingPercentage: '',
            advanceAmount: '',
            remarks: '',
            advanceDate: format(new Date(), 'yyyy-MM-dd')
        });
        setStep(1);
        setEditingId(null);
    };

    const handleEdit = (adv) => {
        setFormData({
            customerId: adv.customerId?.toString() || '',
            salesmanId: adv.salesmanId?.toString() || '',
            advancePlanId: adv.advancePlanId?.toString() || '',
            purity: adv.purity || '',
            goldRate: adv.goldRate ? parseFloat(adv.goldRate) : '',
            bookingWeight: adv.bookingWeight ? parseFloat(adv.bookingWeight) : '',
            actualWeight: adv.actualWeight ? parseFloat(adv.actualWeight) : '',
            bookingPercentage: adv.bookingPercentage ? parseFloat(adv.bookingPercentage) : '',
            advanceAmount: adv.advanceAmount ? parseFloat(adv.advanceAmount) : '',
            remarks: adv.remarks || '',
            advanceDate: format(new Date(adv.advanceDate), 'yyyy-MM-dd')
        });
        setEditingId(adv.id);
        setStep(1);
        setActiveTab('create');
    };

    const handleCancel = async (id) => {
        if (!window.confirm('Are you sure you want to cancel this advance? This will void all associated financial records.')) return;
        try {
            await api.post(`/customer-advances/${id}/cancel`);
            toast.success('Advance cancelled and finance reversed');
            fetchAdvances();
        } catch (error) {
            toast.error(error.response?.data?.error || 'Failed to cancel advance');
        }
    };

    const filteredAdvances = advances.filter(adv =>
        adv.advanceNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        adv.customer?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        adv.customer?.phone?.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const totals = filteredAdvances.reduce((acc, curr) => {
        if (curr.status === 'CANCELLED') return acc;
        return {
            amount: acc.amount + parseFloat(curr.advanceAmount || 0),
            paid: acc.paid + parseFloat(curr.paidAmount || 0),
            balance: acc.balance + parseFloat(curr.balanceAmount || 0),
            actualWt: acc.actualWt + parseFloat(curr.actualWeight || 0),
            bookingWt: acc.bookingWt + parseFloat(curr.bookingWeight || 0)
        };
    }, { amount: 0, paid: 0, balance: 0, actualWt: 0, bookingWt: 0 });

    return (
        <div className="w-full p-4 md:p-6 animate-in fade-in duration-500">
            {/* Header */}
            <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                <div>
                    <h1 className="text-2xl font-semibold text-slate-800 flex items-center gap-3">
                        Customer Advance
                    </h1>
                    <p className="text-slate-500 text-[11px] font-semibold uppercase mt-1 tracking-wider">{filteredAdvances.length} advances detected</p>
                </div>
                <div className="flex gap-3">
                    <select
                        className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg font-semibold text-[11px] uppercase hover:bg-slate-50 transition-all shadow-sm"
                        value={selectedBranch}
                        onChange={(e) => setSelectedBranch(e.target.value)}
                    >
                        <option value="">All Branches</option>
                        {branches.map(b => (
                            <option key={b.id} value={b.id}>{b.name}</option>
                        ))}
                    </select>
                    <button
                        onClick={() => { resetForm(); setActiveTab('create'); }}
                        className="bg-primary text-white px-5 py-2 rounded-lg font-semibold text-[11px] uppercase flex items-center gap-2 hover:bg-primary-dark transition-all shadow-sm"
                    >
                        <FiPlusCircle size={16} /> New Advance
                    </button>
                </div>
            </header>

            {/* Search bar (history only) */}
            {activeTab === 'history' && (
                <div className="mb-4">
                    <div className="relative max-w-md">
                        <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                        <input
                            type="text"
                            placeholder="Search by advance no, customer name or phone..."
                            className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg text-[11px] font-semibold uppercase focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                </div>
            )}

            {/* Date filter bar (history only) */}
            {activeTab === 'history' && (
                <div className="mb-4 flex items-center gap-3">
                    <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-widest">From</span>
                    <input
                        type="date"
                        value={fromDate}
                        onChange={(e) => setFromDate(e.target.value)}
                        className="px-3 py-1.5 border border-slate-200 rounded-lg text-[11px] font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                    <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-widest">To</span>
                    <input
                        type="date"
                        value={toDate}
                        onChange={(e) => setToDate(e.target.value)}
                        className="px-3 py-1.5 border border-slate-200 rounded-lg text-[11px] font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                </div>
            )}

            {activeTab === 'create' ? (
                <div className="space-y-4">
                    <div className="flex justify-between items-center mb-4">
                        <button
                            onClick={() => { setActiveTab('history'); resetForm(); }}
                            className="text-slate-500 hover:text-slate-800 font-semibold text-[11px] uppercase flex items-center gap-2"
                        >
                            â† Back to Advances List
                        </button>
                    </div>

                    <div className="bg-white rounded-xl shadow-md border border-slate-200">
                        {/* Status / Header Bar */}
                        <div className={`px-6 py-2 flex justify-between items-center ${editingId ? 'bg-primary-dark/90' : 'bg-primary'} transition-colors rounded-t-xl`}>
                            <div className="flex items-center gap-4">
                                <span className="text-[11px] font-semibold text-white/70 uppercase tracking-widest">Type:</span>
                                <span className="text-[11px] font-semibold text-white uppercase tracking-wider">
                                    {editingId ? 'AMENDMENT MODE' : 'CUSTOMER ADVANCE CREATION'}
                                </span>
                            </div>
                            {editingId && (
                                <button onClick={resetForm} className="text-[11px] font-semibold text-white uppercase tracking-wider hover:underline flex items-center gap-1">
                                    <FiX size={14} /> Cancel Editing
                                </button>
                            )}
                        </div>

                        {/* Step Indicator */}
                        <div className="px-6 pt-5 pb-4 border-b border-slate-100">
                            <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden mb-3">
                                <div
                                    className="h-full transition-all duration-500 ease-out"
                                    style={{ width: `${(step / 3) * 100}%`, backgroundColor: theme.primaryColor }}
                                />
                            </div>
                            <div className="flex justify-between">
                                {['Identity', 'Plan & Rate', 'Weight & Amount'].map((s, i) => (
                                    <span
                                        key={s}
                                        className={`text-[11px] font-semibold uppercase tracking-widest transition-colors ${step >= i + 1 ? '' : 'text-slate-300'}`}
                                        style={step >= i + 1 ? { color: theme.primaryColor } : {}}
                                    >
                                        {s}
                                    </span>
                                ))}
                            </div>
                        </div>

                        <div className="p-6">
                            {step === 1 && (
                                <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
                                    <div className="space-y-2">
                                        <div className="flex justify-between items-end">
                                            <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Select Customer</label>
                                            <button
                                                onClick={() => setIsCustomerModalOpen(true)}
                                                className="text-[11px] font-semibold uppercase tracking-widest flex items-center gap-1 hover:underline"
                                                style={{ color: theme.primaryColor }}
                                            >
                                                <FiPlusCircle size={12} /> New Customer
                                            </button>
                                        </div>
                                        <SearchableSelect
                                            options={customers.map(c => ({ label: `${c.name} (${c.phone || ''})`, value: c.id }))}
                                            value={formData.customerId}
                                            onChange={(val) => {
                                                const cust = customers.find(c => c.id == val);
                                                setFormData({ ...formData, customerId: val, customerName: cust?.name, customerPhone: cust?.phone });
                                            }}
                                            placeholder="Choose a customer..."
                                        />
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <div className="space-y-2">
                                            <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Sales Man</label>
                                            <SearchableSelect
                                                options={salesmen.map(s => ({ label: s.name, value: s.id }))}
                                                value={formData.salesmanId}
                                                onChange={(val) => setFormData({ ...formData, salesmanId: val })}
                                                placeholder="Choose a salesman..."
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Advance Date</label>
                                            <input
                                                type="date"
                                                className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-lg text-[11px] font-semibold text-slate-700 focus:ring-2 focus:ring-primary focus:border-primary focus:outline-none transition-all"
                                                value={formData.advanceDate}
                                                onChange={e => setFormData({ ...formData, advanceDate: e.target.value })}
                                            />
                                        </div>
                                    </div>
                                </div>
                            )}

                            {step === 2 && (
                                <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <div className="space-y-2">
                                            <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Advance Plan Slab</label>
                                            <SearchableSelect
                                                options={plans.map(p => ({ label: `${p.planName} (${p.advanceFrom}% - ${p.advanceTo}%)`, value: p.id }))}
                                                value={formData.advancePlanId}
                                                onChange={(val) => {
                                                    const plan = plans.find(p => p.id == val);
                                                    setFormData({ ...formData, advancePlanId: val, bookingPercentage: plan?.advanceFrom || 0 });
                                                }}
                                                placeholder="Select a plan..."
                                            />
                                            <div className="flex items-center justify-between px-1">
                                                <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest">Selected Slab Range</span>
                                                <span className="text-[10px] font-semibold uppercase" style={{ color: theme.primaryColor }}>
                                                    {plans.find(p => p.id == formData.advancePlanId)?.days || 0} Days Validity
                                                </span>
                                            </div>
                                        </div>
                                        <div className="space-y-2">
                                            <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Rate Purity</label>
                                            <SearchableSelect
                                                options={boardRates.filter(r => r.metalType === 'GOLD').map(r => ({ label: `${r.purity} Gold`, value: r.purity }))}
                                                value={formData.purity}
                                                onChange={(val) => setFormData({ ...formData, purity: val })}
                                                placeholder="Select purity..."
                                            />
                                        </div>
                                    </div>
                                    <div className="bg-slate-50 p-5 rounded-lg border border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <div className="space-y-2">
                                            <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Gold Rate</label>
                                            <input
                                                readOnly
                                                type="number"
                                                className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-lg text-lg font-semibold text-slate-700 focus:outline-none"
                                                placeholder="Select purity"
                                                value={formData.goldRate}
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Due Date (Expiry)</label>
                                            <input
                                                readOnly
                                                type="text"
                                                className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-lg text-lg font-semibold text-slate-500 focus:outline-none"
                                                value={dueDate}
                                                placeholder="Calculated"
                                            />
                                        </div>
                                    </div>
                                </div>
                            )}

                            {step === 3 && (
                                <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                        <div className="space-y-4">
                                            <div className="space-y-2">
                                                <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Booking Weight (Gms)</label>
                                                <input
                                                    type="number"
                                                    step="0.001"
                                                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xl font-semibold text-slate-800 focus:ring-2 focus:ring-primary/20 focus:outline-none transition-all"
                                                    placeholder="0.000"
                                                    value={formData.bookingWeight}
                                                    onChange={e => {
                                                        const val = e.target.value;
                                                        const updates = calculateFromWeight(val, formData.goldRate, formData.bookingPercentage);
                                                        setFormData({ ...formData, bookingWeight: val, ...updates });
                                                    }}
                                                />
                                            </div>
                                            <div className="space-y-2">
                                                <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Actual Weight (Gold to Deliver)</label>
                                                <input
                                                    readOnly
                                                    type="number"
                                                    step="0.001"
                                                    className="w-full px-4 py-2.5 bg-slate-100 border border-slate-200 rounded-lg text-lg font-semibold text-slate-500 focus:outline-none"
                                                    value={formData.actualWeight}
                                                />
                                            </div>
                                        </div>

                                        <div className="p-5 rounded-xl border space-y-4 shadow-sm" style={{ backgroundColor: `${theme.primaryColor}05`, borderColor: `${theme.primaryColor}20` }}>
                                            <div className="space-y-1">
                                                <div className="flex justify-between items-center mb-1">
                                                    <p className="text-[11px] font-semibold uppercase tracking-widest" style={{ color: theme.primaryColor }}>Advance To Pay (&#8377;)</p>
                                                    <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full border" style={{ backgroundColor: `${theme.primaryColor}10`, borderColor: `${theme.primaryColor}20` }}>
                                                        <FiCalendar style={{ color: theme.primaryColor }} size={10} />
                                                        <span className="text-[11px] font-semibold uppercase" style={{ color: theme.primaryColor }}>{plans.find(p => p.id == formData.advancePlanId)?.days || 0} Days</span>
                                                    </div>
                                                </div>
                                                <input
                                                    type="number"
                                                    step="0.01"
                                                    className="w-full bg-transparent text-3xl font-semibold focus:outline-none"
                                                    style={{ color: theme.primaryColor }}
                                                    value={formData.advanceAmount}
                                                    onChange={e => {
                                                        const val = e.target.value;
                                                        const updates = calculateFromAmount(val, formData.goldRate, formData.bookingPercentage, formData.bookingWeight);
                                                        setFormData({ ...formData, advanceAmount: val, ...updates });
                                                    }}
                                                    placeholder="0.00"
                                                />
                                            </div>
                                            <div className="pt-2 border-t flex justify-between items-center" style={{ borderColor: `${theme.primaryColor}15` }}>
                                                <div className="flex flex-col">
                                                    <span className="text-[11px] font-semibold uppercase" style={{ color: theme.primaryColor }}>Booking Percentage</span>
                                                    <span className="text-[11px] font-semibold text-slate-400 italic">Auto-mapped</span>
                                                </div>
                                                <span className="text-2xl font-semibold" style={{ color: theme.primaryColor }}>{parseFloat(formData.bookingPercentage || 0).toFixed(2)}%</span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="space-y-2">
                                        <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Public / Internal Remarks</label>
                                        <textarea
                                            rows="2"
                                            className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg text-[11px] font-semibold focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all resize-none italic uppercase"
                                            placeholder="Any special notes..."
                                            value={formData.remarks}
                                            onChange={e => setFormData({ ...formData, remarks: e.target.value })}
                                        />
                                    </div>
                                </div>
                            )}

                            {/* Navigation Footer */}
                            <div className="flex items-center justify-between pt-6 mt-6 border-t border-slate-100">
                                <button
                                    type="button"
                                    onClick={() => step > 1 ? setStep(step - 1) : (setActiveTab('history'), resetForm())}
                                    className="flex items-center gap-2 px-5 py-2.5 rounded-lg font-semibold text-[11px] uppercase text-slate-500 hover:bg-slate-100 transition-all"
                                >
                                    <FiArrowLeft size={14} /> {step === 1 ? 'Cancel' : 'Back'}
                                </button>
                                {step < 3 ? (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (step === 1 && !formData.customerId) return toast.error('Please select a customer');
                                            if (step === 2 && (!formData.advancePlanId || !formData.purity)) return toast.error('Please select plan and purity');
                                            setStep(step + 1);
                                        }}
                                        className="flex items-center gap-2 px-6 py-2.5 rounded-lg font-semibold text-[11px] uppercase text-white shadow-sm transition-all hover:brightness-110 active:scale-95"
                                        style={{ backgroundColor: theme.primaryColor }}
                                    >
                                        Next Step <FiArrowRight size={14} />
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() => handleSubmit()}
                                        className="flex items-center gap-2 px-8 py-2.5 rounded-lg font-semibold text-[11px] uppercase text-white shadow-sm transition-all hover:brightness-110 active:scale-95"
                                        style={{ backgroundColor: theme.primaryColor }}
                                    >
                                        <FiCheckCircle size={14} /> {editingId ? 'Update Advance' : 'Create Advance'}
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="bg-slate-800 rounded-xl p-3 flex items-center gap-3 border-l-4 border-primary shadow-sm">
                        <div className="w-6 h-6 rounded bg-primary/20 flex items-center justify-center text-white font-bold text-xs" style={{ color: theme.primaryColor }}>!</div>
                        <p className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider">
                            Customer advances are tracked against booking weight and linked to financial ledgers.
                        </p>
                    </div>
                </div>
            ) : (
                <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                    <div className="bg-white rounded-xl shadow-md border border-slate-200 overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="table-modern w-full">
                                <thead>
                                    <tr className="bg-slate-50 border-b border-slate-200">
                                        <th className="px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider text-left w-[15%]">Advance Details</th>
                                        <th className="px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider text-left w-[20%]">Customer Info</th>
                                        <th className="px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider text-center w-[13%]">Booking Plan</th>
                                        <th className="px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider text-right w-[17%]">Weights (G)</th>
                                        <th className="px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider text-right w-[15%]">Finances</th>
                                        <th className="px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider text-center w-[10%]">Status</th>
                                        <th className="px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider text-center w-[10%]">Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {loading ? (
                                        <tr>
                                            <td colSpan="7" className="px-6 py-16 text-center text-slate-400">
                                                <div className="animate-spin rounded-full h-10 w-10 border-2 border-primary border-t-transparent mx-auto mb-4"></div>
                                                <span className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">Loading advances...</span>
                                            </td>
                                        </tr>
                                    ) : filteredAdvances.length === 0 ? (
                                        <tr>
                                            <td colSpan="7" className="px-6 py-16 text-center text-slate-400 font-semibold uppercase tracking-widest text-[11px]">
                                                No advances found
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredAdvances.map(adv => (
                                            <tr key={adv.id} className={`hover:bg-slate-50/50 transition-colors group border-b border-slate-100 last:border-0 ${adv.status === 'CANCELLED' ? 'opacity-50 grayscale' : ''}`}>
                                                <td className="px-4 py-4">
                                                    <div className="flex flex-col">
                                                        <span className="text-[11px] font-semibold text-slate-800 tracking-tight uppercase">{adv.advanceNumber}</span>
                                                        <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-tighter flex items-center gap-1 mt-0.5">
                                                            <FiCalendar size={10} /> {format(new Date(adv.advanceDate), 'dd MMM yyyy')}
                                                        </span>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-4">
                                                    <div className="flex flex-col">
                                                        <span className="text-[11px] font-semibold text-slate-800 uppercase">{adv.customer?.name}</span>
                                                        <span className="text-[11px] font-semibold text-slate-400">{adv.customer?.phone}</span>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-4 text-center">
                                                    <span className="text-[11px] font-semibold text-slate-700 bg-slate-100 px-2 py-1 rounded border border-slate-200 uppercase">
                                                        {adv.advancePlan?.planName}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-4">
                                                    <div className="flex flex-col gap-0.5 items-end">
                                                        <div className="flex justify-between w-full">
                                                            <span className="text-[11px] font-semibold text-slate-400 uppercase">Book:</span>
                                                            <span className="text-[11px] font-semibold font-mono text-slate-700">{parseFloat(adv.bookingWeight).toFixed(3)}g</span>
                                                        </div>
                                                        <div className="flex justify-between w-full border-t border-slate-100 mt-0.5 pt-0.5">
                                                            <span className="text-[11px] font-semibold text-slate-400 uppercase">Bal:</span>
                                                            <span className="text-[11px] font-semibold font-mono" style={{ color: theme.primaryColor }}>{(parseFloat(adv.bookingWeight) - parseFloat(adv.actualWeight)).toFixed(3)}g</span>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-4 text-right">
                                                    <div className="flex flex-col items-end gap-1">
                                                        <span className="text-[11px] font-semibold text-slate-900 font-mono">&#8377;{parseFloat(adv.advanceAmount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                                        <span className="text-[11px] font-semibold text-slate-400 uppercase">Paid: &#8377;{parseFloat(adv.paidAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-4 text-center">
                                                    <span
                                                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-widest border ${
                                                            adv.status === 'CANCELLED' ? 'bg-red-50 text-red-600 border-red-100' : 'bg-slate-50 text-slate-600 border-slate-200'
                                                        }`}
                                                        style={adv.status === 'OPEN' ? { backgroundColor: `${theme.primaryColor}10`, color: theme.primaryColor, borderColor: `${theme.primaryColor}20` } : {}}
                                                    >
                                                        {adv.status}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-4 text-center">
                                                    <div className="flex items-center justify-center gap-1.5">
                                                        <button onClick={() => handleEdit(adv)} className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors" title="Edit">
                                                            <FiEdit size={14} />
                                                        </button>
                                                        <button className="p-1.5 text-slate-400 hover:text-primary hover:bg-slate-100 rounded transition-colors" title="Print">
                                                            <FiPrinter size={14} />
                                                        </button>
                                                        <button onClick={() => handleCancel(adv.id)} className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors" title="Cancel">
                                                            <FiTrash2 size={14} />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                                {!loading && filteredAdvances.length > 0 && (
                                    <tfoot style={{ backgroundColor: theme.primaryColor }}>
                                        <tr>
                                            <td colSpan="3" className="px-4 py-4">
                                                <span className="text-[11px] font-semibold uppercase tracking-widest text-white">
                                                    Summary of {filteredAdvances.length} Records
                                                </span>
                                            </td>
                                            <td className="px-4 py-4">
                                                <div className="flex flex-col gap-1 text-white">
                                                    <div className="flex justify-between w-full">
                                                        <span className="text-[11px] font-semibold uppercase opacity-80">Total Book:</span>
                                                        <span className="text-[11px] font-semibold font-mono">{totals.bookingWt.toFixed(3)}g</span>
                                                    </div>
                                                    <div className="flex justify-between w-full">
                                                        <span className="text-[11px] font-semibold uppercase opacity-80">Total Act:</span>
                                                        <span className="text-[11px] font-semibold font-mono">{totals.actualWt.toFixed(3)}g</span>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-4 py-4 text-right text-white">
                                                <div className="text-[13px] font-semibold">&#8377;{totals.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
                                                <div className="text-[11px] font-semibold uppercase opacity-80">Paid: &#8377;{totals.paid.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
                                            </td>
                                            <td colSpan="2" className="px-4 py-4 text-right pr-6 text-white">
                                                <div className="text-[11px] font-semibold uppercase tracking-widest opacity-80 mb-0.5">Total Balance</div>
                                                <div className="text-[18px] font-bold">&#8377;{(totals.amount - totals.paid).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
                                            </td>
                                        </tr>
                                    </tfoot>
                                )}
                            </table>
                        </div>
                    </div>
                </div>
            )}

            <CustomerModal
                isOpen={isCustomerModalOpen}
                onClose={() => setIsCustomerModalOpen(false)}
                onSuccess={handleCustomerCreated}
            />
        </div>
    );
}
