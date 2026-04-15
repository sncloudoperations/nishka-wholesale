import { useEffect, useMemo, useState } from 'react';
import api from '@/lib/api';
import { useTheme } from '@/context/ThemeContext';
import { FiCalendar, FiEdit2, FiPlus, FiSave, FiTrash2 } from 'react-icons/fi';
import toast from 'react-hot-toast';

const emptyRule = {
    agreementId: '',
    name: '',
    bookingPercentage: 10,
    validityDays: 30,
    minAdvanceAmount: 0,
    maxAdvanceAmount: '',
    postExpiryBehavior: 'NORMAL_RATE',
    remarks: '',
    isActive: true
};

export default function AdvanceBooking() {
    const { theme } = useTheme();
    const [agreements, setAgreements] = useState([]);
    const [rules, setRules] = useState([]);
    const [editing, setEditing] = useState(null);
    const [formData, setFormData] = useState(emptyRule);
    const [calculator, setCalculator] = useState({ ruleId: '', advanceAmount: '', currentRate: '', remarks: '' });
    const [calcResult, setCalcResult] = useState(null);

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        try {
            const [agreementRes, ruleRes] = await Promise.all([
                api.get('/schemes/agreements'),
                api.get('/schemes/advance-booking')
            ]);
            setAgreements(agreementRes.data);
            setRules(ruleRes.data);
        } catch (error) {
            toast.error('Failed to load advance booking configuration');
        }
    };

    const activeWeightAgreements = agreements.filter(a => a.isActive && a.weightBookingApplicable);

    const saveRule = async (e) => {
        e.preventDefault();
        const loading = toast.loading(editing ? 'Updating booking rule...' : 'Creating booking rule...');
        try {
            if (editing) {
                await api.put(`/schemes/advance-booking/${editing.id}`, formData);
            } else {
                await api.post('/schemes/advance-booking', formData);
            }
            toast.success('Advance booking rule saved', { id: loading });
            setEditing(null);
            setFormData(emptyRule);
            fetchData();
        } catch (error) {
            toast.error(error.response?.data?.error || 'Failed to save booking rule', { id: loading });
        }
    };

    const editRule = (rule) => {
        setEditing(rule);
        setFormData({
            ...emptyRule,
            ...rule,
            agreementId: rule.agreementId || '',
            maxAdvanceAmount: rule.maxAdvanceAmount || ''
        });
    };

    const deleteRule = async (rule) => {
        if (!confirm(`Delete ${rule.name}?`)) return;
        try {
            await api.delete(`/schemes/advance-booking/${rule.id}`);
            toast.success('Booking rule deleted');
            fetchData();
        } catch (error) {
            toast.error('Failed to delete booking rule');
        }
    };

    const calculateBooking = async () => {
        try {
            const res = await api.post('/schemes/advance-booking/calculate', calculator);
            setCalcResult(res.data);
        } catch (error) {
            toast.error(error.response?.data?.error || 'Could not calculate booking');
        }
    };

    const selectedRule = useMemo(
        () => rules.find(r => r.id === parseInt(calculator.ruleId)),
        [rules, calculator.ruleId]
    );

    return (
        <div className="p-6 space-y-6">
            <div>
                <h1 className="text-2xl font-black text-slate-800 tracking-tight">Advance Booking</h1>
                <p className="text-sm text-slate-500">Configure booking percentages, validity, expiry behavior, and preview booked weight.</p>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                <form onSubmit={saveRule} className="xl:col-span-1 bg-white rounded-2xl border border-slate-100 shadow-sm p-5 space-y-4">
                    <div className="flex items-center justify-between">
                        <h2 className="text-sm font-black text-slate-700 uppercase tracking-widest">{editing ? 'Edit Rule' : 'New Rule'}</h2>
                        {editing && <button type="button" onClick={() => { setEditing(null); setFormData(emptyRule); }} className="text-xs font-bold text-slate-400">Clear</button>}
                    </div>
                    <Field label="Rule Name" value={formData.name} onChange={v => setFormData({ ...formData, name: v })} required />
                    <label className="block">
                        <span className="block text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1.5">Agreement</span>
                        <select value={formData.agreementId || ''} onChange={e => setFormData({ ...formData, agreementId: e.target.value })} className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-700">
                            <option value="">Global / No agreement</option>
                            {activeWeightAgreements.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                        </select>
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                        <Field label="Booking %" type="number" step="0.01" value={formData.bookingPercentage} onChange={v => setFormData({ ...formData, bookingPercentage: v })} />
                        <Field label="Validity Days" type="number" value={formData.validityDays} onChange={v => setFormData({ ...formData, validityDays: v })} />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <Field label="Min Advance" type="number" value={formData.minAdvanceAmount} onChange={v => setFormData({ ...formData, minAdvanceAmount: v })} />
                        <Field label="Max Advance" type="number" value={formData.maxAdvanceAmount} onChange={v => setFormData({ ...formData, maxAdvanceAmount: v })} />
                    </div>
                    <label className="block">
                        <span className="block text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1.5">Post Expiry</span>
                        <select value={formData.postExpiryBehavior} onChange={e => setFormData({ ...formData, postExpiryBehavior: e.target.value })} className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-700">
                            <option value="NORMAL_RATE">Apply Normal Rate</option>
                            <option value="BLOCK_REDEMPTION">Block Redemption</option>
                            <option value="MANAGEMENT_APPROVAL">Management Approval</option>
                        </select>
                    </label>
                    <Field label="Remarks" value={formData.remarks || ''} onChange={v => setFormData({ ...formData, remarks: v })} />
                    <label className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-xl px-4 py-3">
                        <span className="text-xs font-black text-slate-600 uppercase">Active</span>
                        <input type="checkbox" checked={formData.isActive} onChange={e => setFormData({ ...formData, isActive: e.target.checked })} />
                    </label>
                    <button type="submit" className="w-full py-3 rounded-xl text-white font-black flex items-center justify-center gap-2" style={{ backgroundColor: theme.primaryColor }}>
                        <FiSave /> Save Rule
                    </button>
                </form>

                <div className="xl:col-span-2 space-y-6">
                    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                        <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
                            <FiCalendar style={{ color: theme.primaryColor }} />
                            <h2 className="text-sm font-black uppercase tracking-widest text-slate-700">Configured Booking Rules</h2>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-slate-50">
                                    <tr>
                                        {['Rule', 'Agreement', 'Booking', 'Validity', 'Expiry', 'Actions'].map(h => (
                                            <th key={h} className="px-4 py-3 text-left text-[10px] font-black uppercase tracking-widest text-slate-400">{h}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {rules.map(rule => (
                                        <tr key={rule.id}>
                                            <td className="px-4 py-3 font-bold text-slate-700">{rule.name}</td>
                                            <td className="px-4 py-3 text-slate-500">{rule.agreement?.name || 'Global'}</td>
                                            <td className="px-4 py-3 font-black text-slate-700">{Number(rule.bookingPercentage).toFixed(2)}%</td>
                                            <td className="px-4 py-3 text-slate-500">{rule.validityDays} days</td>
                                            <td className="px-4 py-3 text-slate-500">{rule.postExpiryBehavior.replaceAll('_', ' ')}</td>
                                            <td className="px-4 py-3">
                                                <div className="flex gap-2">
                                                    <button onClick={() => editRule(rule)} className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"><FiEdit2 /></button>
                                                    <button onClick={() => deleteRule(rule)} className="p-2 rounded-lg text-red-500 hover:bg-red-50"><FiTrash2 /></button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 space-y-4">
                        <h2 className="text-sm font-black uppercase tracking-widest text-slate-700">Booking Weight Preview</h2>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            <label className="block">
                                <span className="block text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1.5">Rule</span>
                                <select value={calculator.ruleId} onChange={e => setCalculator({ ...calculator, ruleId: e.target.value })} className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl font-bold">
                                    <option value="">Select rule</option>
                                    {rules.filter(r => r.isActive).map(rule => <option key={rule.id} value={rule.id}>{rule.name}</option>)}
                                </select>
                            </label>
                            <Field label="Advance Amount" type="number" value={calculator.advanceAmount} onChange={v => setCalculator({ ...calculator, advanceAmount: v })} />
                            <Field label="Current Rate" type="number" value={calculator.currentRate} onChange={v => setCalculator({ ...calculator, currentRate: v })} />
                        </div>
                        <button onClick={calculateBooking} disabled={!selectedRule} className="px-5 py-3 rounded-xl text-white font-black disabled:opacity-50" style={{ backgroundColor: theme.primaryColor }}>
                            Calculate Booking
                        </button>
                        {calcResult && (
                            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-2">
                                <Metric label="Booked Weight" value={`${calcResult.bookingWeight} g`} />
                                <Metric label="Booking Value" value={`₹${Number(calcResult.bookingValue).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`} />
                                <Metric label="Expiry Date" value={new Date(calcResult.expiryDate).toLocaleDateString('en-IN')} />
                                <Metric label="After Expiry" value={calcResult.postExpiryBehavior.replaceAll('_', ' ')} />
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}

function Field({ label, value, onChange, type = 'text', required = false, step }) {
    return (
        <label className="block">
            <span className="block text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1.5">{label}</span>
            <input required={required} type={type} step={step} value={value} onChange={e => onChange(e.target.value)} className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-4 focus:ring-primary/10 font-bold text-slate-700" />
        </label>
    );
}

function Metric({ label, value }) {
    return (
        <div className="bg-slate-50 rounded-xl border border-slate-100 p-4">
            <div className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{label}</div>
            <div className="mt-1 font-black text-slate-800">{value}</div>
        </div>
    );
}
