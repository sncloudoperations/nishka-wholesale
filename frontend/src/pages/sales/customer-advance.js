import { useState, useEffect } from 'react';
import api from '@/lib/api';
import {
    FiCheckCircle, FiXCircle, FiPrinter, FiPlusCircle, FiDollarSign, FiBox, FiSettings,
    FiSearch, FiUser, FiCalendar, FiSave, FiList
} from 'react-icons/fi';
import { toast } from 'react-toastify';
import { useTheme } from '@/context/ThemeContext';
import SearchableSelect from '@/components/SearchableSelect';
import { format, addDays } from 'date-fns';

export default function CustomerAdvance() {
    const { theme } = useTheme();
    const [view, setView] = useState('list'); // 'list' or 'create'
    const [loading, setLoading] = useState(false);
    const [advances, setAdvances] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [salesmen, setSalesmen] = useState([]);
    const [plans, setPlans] = useState([]);
    const [boardRates, setBoardRates] = useState([]);
    const [branches, setBranches] = useState([]);
    const [selectedBranch, setSelectedBranch] = useState('');
    const [user, setUser] = useState(null);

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
    }, [selectedBranch, user]);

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
            const url = selectedBranch
                ? `/customer-advances?branchId=${selectedBranch}`
                : '/customer-advances';
            const { data } = await api.get(url);
            setAdvances(data);
        } catch (error) {
            toast.error('Failed to fetch advances');
        } finally {
            setLoading(false);
        }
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

    // Calculate values based on weight or amount
    const calculateFromWeight = (weight, rate, percentage) => {
        if (!weight || !rate || !percentage) return {};
        const w = parseFloat(weight);
        const r = parseFloat(rate);
        const p = parseFloat(percentage);
        const amount = (w * r) * (p / 100);
        const actualWt = amount / r;
        return {
            advanceAmount: amount.toFixed(2),
            actualWeight: actualWt.toFixed(3)
        };
    };

    const calculateFromAmount = (amount, rate, percentage) => {
        if (!amount || !rate || !percentage) return {};
        const a = parseFloat(amount);
        const r = parseFloat(rate);
        const p = parseFloat(percentage);
        const weight = a / (r * (p / 100));
        const actualWt = a / r;
        return {
            bookingWeight: weight.toFixed(3),
            actualWeight: actualWt.toFixed(3)
        };
    };

    useEffect(() => {
        if (formData.advancePlanId) {
            const plan = plans.find(p => p.id == formData.advancePlanId);
            if (plan) {
                const startDate = formData.advanceDate ? new Date(formData.advanceDate) : new Date();
                const dDate = addDays(startDate, plan.days);
                setDueDate(format(dDate, 'dd-MM-yyyy'));

                const percentage = parseFloat(plan.advanceFrom) || 0;
                setFormData(prev => ({ ...prev, bookingPercentage: percentage }));

                // If values exist, refresh calculation
                if (formData.bookingWeight && formData.goldRate) {
                    const updates = calculateFromWeight(formData.bookingWeight, formData.goldRate, percentage);
                    setFormData(prev => ({ ...prev, ...updates }));
                }
            }
        }
    }, [formData.advancePlanId, formData.advanceDate, plans]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            await api.post('/customer-advances', { ...formData, status: 'DRAFT' });
            toast.success('Advance saved as Draft');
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
            setView('list');
            fetchAdvances();
        } catch (error) {
            toast.error(error.response?.data?.error || 'Failed to create advance');
        }
    };

    return (
        <div className="p-4 max-w-[1600px] mx-auto min-h-screen bg-slate-50">
            {/* Header Area */}
            <div className="flex justify-between items-center mb-4">
                <div>
                    <h1 className="text-xl font-black text-slate-800 tracking-tight flex items-center gap-3">
                        <FiDollarSign className="text-primary" style={{ color: theme.primaryColor }} />
                        Customer Advance
                    </h1>
                    <p className="text-xs text-slate-500 font-medium">Manage gold booking advances and price fixing</p>
                </div>
                <div className="flex items-center gap-3">
                    {(user?.role === 'admin' || user?.branchType === 'HEAD_OFFICE') && view === 'list' && (
                        <div className="w-64">
                            <SearchableSelect
                                options={branches.map(b => ({ label: b.name, value: b.id.toString() }))}
                                value={selectedBranch}
                                onChange={(val) => setSelectedBranch(val)}
                                placeholder="Filter by Branch"
                            />
                        </div>
                    )}
                    <button
                        onClick={() => setView(view === 'list' ? 'create' : 'list')}
                        className="flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-sm text-white shadow-md transition-all hover:scale-105 active:scale-95"
                        style={{ backgroundColor: theme.primaryColor }}
                    >
                        {view === 'list' ? <><FiPlusCircle /> New Advance</> : <><FiList /> View List</>}
                    </button>
                </div>
            </div>

            {view === 'create' ? (
                <div className="bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden animate-in slide-in-from-bottom-5 duration-300">
                    <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
                        <h2 className="text-sm font-bold text-slate-700 uppercase tracking-widest flex items-center gap-2">
                            New Advance Payment
                        </h2>
                    </div>

                    <form onSubmit={handleSubmit} className="p-6">
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                            {/* Left Column: Selection & Identity */}
                            <div className="space-y-8">
                                <div className="space-y-2">
                                    <label className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-2">
                                        <FiUser /> Select Customer
                                    </label>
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

                                <div className="space-y-2">
                                    <label className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-2">
                                        <FiUser /> Select Sales Man
                                    </label>
                                    <SearchableSelect
                                        options={salesmen.map(s => ({ label: s.name, value: s.id }))}
                                        value={formData.salesmanId}
                                        onChange={(val) => setFormData({ ...formData, salesmanId: val })}
                                        placeholder="Choose a salesman..."
                                    />
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs font-black uppercase tracking-wider text-slate-400">Advance Plan</label>
                                    <SearchableSelect
                                        options={plans.map(p => ({ label: `${p.planName} (${p.advanceFrom}%)`, value: p.id }))}
                                        value={formData.advancePlanId}
                                        onChange={(val) => setFormData({ ...formData, advancePlanId: val })}
                                        placeholder="Select a plan..."
                                    />
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs font-black uppercase tracking-wider text-slate-400">Rate Purity</label>
                                    <SearchableSelect
                                        options={boardRates
                                            .filter(r => r.metalType === 'GOLD')
                                            .map(r => ({ label: `${r.purity} Gold`, value: r.purity }))
                                        }
                                        value={formData.purity}
                                        onChange={(val) => setFormData({ ...formData, purity: val })}
                                        placeholder="Select purity..."
                                    />
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs font-black uppercase tracking-wider text-slate-400">Remarks</label>
                                    <textarea
                                        className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold focus:outline-none focus:ring-4 focus:ring-primary/10 transition-all min-h-[100px]"
                                        placeholder="Any special notes..."
                                        value={formData.remarks}
                                        onChange={e => setFormData({ ...formData, remarks: e.target.value })}
                                    />
                                </div>
                            </div>

                            {/* Right Column: Values & Weight */}
                            <div className="bg-slate-50/50 p-6 rounded-2xl border border-slate-100 space-y-4">
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <label className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-2">
                                            <FiCalendar /> Advance Date
                                        </label>
                                        <input
                                            type="date"
                                            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm font-bold text-slate-700"
                                            value={formData.advanceDate}
                                            onChange={e => setFormData({ ...formData, advanceDate: e.target.value })}
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-2">
                                            <FiCalendar /> Due Date
                                        </label>
                                        <input
                                            readOnly
                                            type="text"
                                            className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-lg text-sm font-bold text-slate-600 cursor-not-allowed"
                                            value={dueDate}
                                            placeholder="Auto-calculated"
                                        />
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-2">
                                        <FiDollarSign /> Advance Gold Rate (Board Rate)
                                    </label>
                                    <input
                                        readOnly
                                        type="number"
                                        className="w-full px-4 py-2.5 bg-slate-100 border-2 border-slate-200 rounded-xl text-lg font-black text-slate-600 cursor-not-allowed"
                                        placeholder="Select purity to fetch rate"
                                        value={formData.goldRate}
                                    />
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <label className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-2">
                                            <FiBox /> Booking Weight (Gms)
                                        </label>
                                        <input
                                            type="number"
                                            step="0.001"
                                            className="w-full px-4 py-2.5 bg-white border-2 border-slate-200 rounded-xl text-lg font-black text-slate-800 focus:border-primary focus:outline-none transition-all"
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
                                        <label className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-2">
                                            <FiBox /> Actual Weight
                                        </label>
                                        <input
                                            readOnly
                                            type="number"
                                            step="0.001"
                                            className="w-full px-4 py-2.5 bg-slate-100 border border-slate-200 rounded-xl text-lg font-black text-slate-600 cursor-not-allowed"
                                            placeholder="0.000"
                                            value={formData.actualWeight}
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-6 pt-4">
                                    <div className="bg-primary/5 p-4 rounded-2xl border border-primary/10">
                                        <p className="text-[10px] font-black text-primary uppercase tracking-widest mb-1">Booking %</p>
                                        <p className="text-2xl font-black text-primary">{formData.bookingPercentage || 0}%</p>
                                    </div>
                                    <div className="bg-emerald-50 p-4 rounded-2xl border border-emerald-100">
                                        <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest mb-1">Advance Amount ({theme.companyProfile?.currencySymbol || '₹'})</p>
                                        <input
                                            type="number"
                                            step="0.01"
                                            className="w-full bg-transparent text-2xl font-black text-emerald-700 focus:outline-none"
                                            value={formData.advanceAmount}
                                            onChange={e => {
                                                const val = e.target.value;
                                                const updates = calculateFromAmount(val, formData.goldRate, formData.bookingPercentage);
                                                setFormData({ ...formData, advanceAmount: val, ...updates });
                                            }}
                                            placeholder="0.00"
                                        />
                                    </div>
                                </div>

                                <div className="pt-4">
                                    <button
                                        type="submit"
                                        className="w-full py-3 rounded-2xl font-black text-lg text-white shadow-lg transition-all hover:-translate-y-1 active:scale-95 flex items-center justify-center gap-3"
                                        style={{ backgroundColor: theme.primaryColor || '#800020' }}
                                    >
                                        <FiSave size={20} /> Create Advance
                                    </button>
                                </div>
                            </div>
                        </div>
                    </form>
                </div>
            ) : (
                <div className="bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden animate-in fade-in duration-300">
                    <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
                        <div className="relative max-w-md w-full">
                            <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-semibold focus:outline-none focus:ring-4 focus:ring-primary/10 transition-all"
                                placeholder="Search by number, customer or phone..."
                            />
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50/50 text-slate-400 text-[10px] font-black uppercase tracking-[0.2em] border-b border-slate-100">
                                    <th className="px-8 py-5">Advance Details</th>
                                    <th className="px-8 py-5">Customer</th>
                                    <th className="px-8 py-5 text-center">Plan</th>
                                    <th className="px-8 py-5 text-center">Weight</th>
                                    <th className="px-8 py-5 text-right">Amount</th>
                                    <th className="px-8 py-5 text-center">Status</th>
                                    <th className="px-8 py-5 text-center">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {loading ? (
                                    <tr><td colSpan="7" className="text-center py-20 text-slate-400 font-bold uppercase tracking-widest animate-pulse">Loading Advances...</td></tr>
                                ) : advances.length === 0 ? (
                                    <tr><td colSpan="7" className="text-center py-20 text-slate-400 font-medium italic">No advances found</td></tr>
                                ) : (
                                    advances.map(adv => (
                                        <tr key={adv.id} className="group hover:bg-slate-50 transition-colors">
                                            <td className="px-8 py-6">
                                                <div className="font-black text-slate-800">{adv.advanceNumber}</div>
                                                <div className="text-[10px] font-bold text-slate-400 mt-1 uppercase tracking-wider flex items-center gap-1">
                                                    <FiCalendar size={10} /> {format(new Date(adv.advanceDate), 'dd MMM yyyy')}
                                                </div>
                                            </td>
                                            <td className="px-8 py-6">
                                                <div className="font-bold text-slate-700">{adv.customer?.name}</div>
                                                <div className="text-xs text-slate-400">{adv.customer?.phone}</div>
                                            </td>
                                            <td className="px-8 py-6 text-center">
                                                <span className="px-3 py-1 bg-blue-50 text-blue-600 rounded-full text-[10px] font-black uppercase tracking-wider border border-blue-100">
                                                    {adv.advancePlan?.planName}
                                                </span>
                                                <div className="text-[10px] font-bold text-slate-400 mt-1 uppercase">
                                                    Due: {format(new Date(adv.dueDate), 'dd/MM/yy')}
                                                </div>
                                            </td>
                                            <td className="px-8 py-6 text-center font-mono text-slate-600 font-bold">
                                                {adv.bookingWeight}g
                                            </td>
                                            <td className="px-8 py-6 text-right">
                                                <div className="font-black text-slate-800">{theme.companyProfile?.currencySymbol || '₹'}{parseFloat(adv.advanceAmount).toLocaleString()}</div>
                                                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-tight">
                                                    {adv.purity} @{theme.companyProfile?.currencySymbol || '₹'}{parseInt(adv.goldRate)}/g
                                                </div>
                                            </td>
                                            <td className="px-8 py-6 text-center">
                                                <span className={`px-4 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest ${adv.status === 'OPEN' ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' :
                                                    'bg-slate-100 text-slate-500 border border-slate-200'
                                                    }`}>
                                                    {adv.status}
                                                </span>
                                            </td>
                                            <td className="px-8 py-6 text-center">
                                                <div className="flex items-center justify-center gap-2">
                                                    <button className="p-2 text-slate-400 hover:text-primary hover:bg-white rounded-full transition-all shadow-sm" title="Print Advance">
                                                        <FiPrinter size={18} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
}
