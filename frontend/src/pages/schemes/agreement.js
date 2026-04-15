import { useEffect, useState } from 'react';
import api from '@/lib/api';
import { useTheme } from '@/context/ThemeContext';
import { FiEdit2, FiFileText, FiPlus, FiSave, FiTrash2, FiX } from 'react-icons/fi';
import toast from 'react-hot-toast';

const emptyForm = {
    name: '',
    code: '',
    description: '',
    installmentCount: 11,
    installmentDuration: 1,
    installmentDurationUnit: 'MONTHS',
    bonusType: 'PERCENTAGE',
    bonusValue: 0,
    bonusCalculationLogic: 'SCHEME_PERCENT',
    minimumInstallments: 11,
    minimumCompletionDays: 0,
    requireFullDuration: false,
    weightBookingApplicable: false,
    fullVA: false,
    diamondBonusPercent: 0,
    notes: '',
    terms: '',
    isActive: true
};

export default function SchemeAgreement() {
    const { theme } = useTheme();
    const [agreements, setAgreements] = useState([]);
    const [formData, setFormData] = useState(emptyForm);
    const [editing, setEditing] = useState(null);
    const [showForm, setShowForm] = useState(false);

    useEffect(() => {
        fetchAgreements();
    }, []);

    const fetchAgreements = async () => {
        try {
            const res = await api.get('/schemes/agreements');
            setAgreements(res.data);
        } catch (error) {
            toast.error('Failed to load scheme agreements');
        }
    };

    const openCreate = () => {
        setEditing(null);
        setFormData(emptyForm);
        setShowForm(true);
    };

    const openEdit = (agreement) => {
        setEditing(agreement);
        setFormData({
            ...emptyForm,
            ...agreement,
            installmentCount: agreement.installmentCount || 11,
            minimumInstallments: agreement.minimumInstallments || 0
        });
        setShowForm(true);
    };

    const saveAgreement = async (e) => {
        e.preventDefault();
        const loading = toast.loading(editing ? 'Updating agreement...' : 'Creating agreement...');
        try {
            if (editing) {
                await api.put(`/schemes/agreements/${editing.id}`, formData);
            } else {
                await api.post('/schemes/agreements', formData);
            }
            toast.success('Scheme agreement saved', { id: loading });
            setShowForm(false);
            fetchAgreements();
        } catch (error) {
            toast.error(error.response?.data?.error || 'Failed to save agreement', { id: loading });
        }
    };

    const deleteAgreement = async (agreement) => {
        if (!confirm(`Delete ${agreement.name}?`)) return;
        try {
            await api.delete(`/schemes/agreements/${agreement.id}`);
            toast.success('Agreement deleted');
            fetchAgreements();
        } catch (error) {
            toast.error(error.response?.data?.error || 'Failed to delete agreement');
        }
    };

    const setField = (field, value) => setFormData(prev => ({ ...prev, [field]: value }));

    return (
        <div className="p-6 space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-black text-slate-800 tracking-tight">Scheme Agreement</h1>
                    <p className="text-sm text-slate-500">Define scheme rules for installments, eligibility, bonus, and booking behavior.</p>
                </div>
                <button
                    onClick={openCreate}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-white font-bold shadow-lg"
                    style={{ backgroundColor: theme.primaryColor }}
                >
                    <FiPlus /> New Agreement
                </button>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
                {agreements.map(agreement => (
                    <div key={agreement.id} className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 space-y-4">
                        <div className="flex items-start justify-between gap-3">
                            <div>
                                <div className="flex items-center gap-2">
                                    <FiFileText style={{ color: theme.primaryColor }} />
                                    <h3 className="font-black text-slate-800">{agreement.name}</h3>
                                </div>
                                <p className="text-xs text-slate-400 font-bold uppercase mt-1">{agreement.code || 'No code'}</p>
                            </div>
                            <span className={`text-[10px] px-2 py-1 rounded-full font-black uppercase ${agreement.isActive ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'}`}>
                                {agreement.isActive ? 'Active' : 'Inactive'}
                            </span>
                        </div>
                        <p className="text-sm text-slate-500 min-h-[40px]">{agreement.description || 'No description added.'}</p>
                        <div className="grid grid-cols-2 gap-3 text-xs">
                            <div className="bg-slate-50 rounded-xl p-3">
                                <div className="text-slate-400 font-black uppercase text-[9px]">Installments</div>
                                <div className="font-black text-slate-700">{agreement.installmentCount}</div>
                            </div>
                            <div className="bg-slate-50 rounded-xl p-3">
                                <div className="text-slate-400 font-black uppercase text-[9px]">Duration</div>
                                <div className="font-black text-slate-700">{agreement.installmentDuration} {agreement.installmentDurationUnit}</div>
                            </div>
                            <div className="bg-slate-50 rounded-xl p-3">
                                <div className="text-slate-400 font-black uppercase text-[9px]">Bonus</div>
                                <div className="font-black text-slate-700">{agreement.bonusValue}%</div>
                            </div>
                            <div className="bg-slate-50 rounded-xl p-3">
                                <div className="text-slate-400 font-black uppercase text-[9px]">Weight Booking</div>
                                <div className="font-black text-slate-700">{agreement.weightBookingApplicable ? 'Yes' : 'No'}</div>
                            </div>
                        </div>
                        <div className="flex justify-end gap-2 pt-2">
                            <button onClick={() => openEdit(agreement)} className="p-2 rounded-lg text-slate-500 hover:bg-slate-100" title="Edit"><FiEdit2 /></button>
                            <button onClick={() => deleteAgreement(agreement)} className="p-2 rounded-lg text-red-500 hover:bg-red-50" title="Delete"><FiTrash2 /></button>
                        </div>
                    </div>
                ))}
            </div>

            {showForm && (
                <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
                    <form onSubmit={saveAgreement} className="bg-white rounded-3xl shadow-2xl w-full max-w-5xl max-h-[90vh] overflow-hidden flex flex-col">
                        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                            <div>
                                <h2 className="text-xl font-black text-slate-800">{editing ? 'Edit Agreement' : 'New Agreement'}</h2>
                                <p className="text-xs text-slate-400 font-bold uppercase">Rules are used by newly linked scheme activity.</p>
                            </div>
                            <button type="button" onClick={() => setShowForm(false)} className="p-2 rounded-xl hover:bg-slate-100"><FiX /></button>
                        </div>

                        <div className="p-6 overflow-y-auto space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <Input label="Agreement Name" required value={formData.name} onChange={v => setField('name', v)} />
                                <Input label="Code" value={formData.code || ''} onChange={v => setField('code', v)} />
                                <Select label="Status" value={formData.isActive ? 'true' : 'false'} onChange={v => setField('isActive', v === 'true')} options={[['true', 'Active'], ['false', 'Inactive']]} />
                                <div className="md:col-span-3">
                                    <Input label="Description" value={formData.description || ''} onChange={v => setField('description', v)} />
                                </div>
                            </div>

                            <Section title="Installment Structure">
                                <Input label="No. of Installments" type="number" value={formData.installmentCount} onChange={v => setField('installmentCount', v)} />
                                <Input label="Interval" type="number" value={formData.installmentDuration} onChange={v => setField('installmentDuration', v)} />
                                <Select label="Interval Unit" value={formData.installmentDurationUnit} onChange={v => setField('installmentDurationUnit', v)} options={[['MONTHS', 'Months'], ['DAYS', 'Days']]} />
                            </Section>

                            <Section title="Bonus & Eligibility">
                                <Select label="Bonus Type" value={formData.bonusType} onChange={v => setField('bonusType', v)} options={[['PERCENTAGE', 'Percentage'], ['MC', 'MC'], ['VA', 'VA'], ['DIAMOND', 'Diamond'], ['FIXED', 'Fixed']]} />
                                <Input label="Bonus Value" type="number" step="0.01" value={formData.bonusValue} onChange={v => setField('bonusValue', v)} />
                                <Select label="Calculation Logic" value={formData.bonusCalculationLogic} onChange={v => setField('bonusCalculationLogic', v)} options={[
                                    ['SCHEME_PERCENT', 'Scheme %'],
                                    ['LOWER_OF_SCHEME_AND_PRODUCT_MC', 'Lower of Scheme % / Product MC %'],
                                    ['FULL_VA', 'Full VA'],
                                    ['DIAMOND_PERCENT', 'Diamond %']
                                ]} />
                                <Input label="Minimum Installments" type="number" value={formData.minimumInstallments} onChange={v => setField('minimumInstallments', v)} />
                                <Input label="Minimum Completion Days" type="number" value={formData.minimumCompletionDays} onChange={v => setField('minimumCompletionDays', v)} />
                                <Input label="Diamond Bonus %" type="number" step="0.01" value={formData.diamondBonusPercent} onChange={v => setField('diamondBonusPercent', v)} />
                            </Section>

                            <Section title="Special Conditions">
                                <Check label="Require Full Duration" checked={formData.requireFullDuration} onChange={v => setField('requireFullDuration', v)} />
                                <Check label="Weight Booking Applicable" checked={formData.weightBookingApplicable} onChange={v => setField('weightBookingApplicable', v)} />
                                <Check label="Full VA" checked={formData.fullVA} onChange={v => setField('fullVA', v)} />
                            </Section>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <Textarea label="Notes" value={formData.notes || ''} onChange={v => setField('notes', v)} />
                                <Textarea label="Additional Terms" value={formData.terms || ''} onChange={v => setField('terms', v)} />
                            </div>
                        </div>

                        <div className="p-6 border-t border-slate-100 flex justify-end gap-3 bg-slate-50">
                            <button type="button" onClick={() => setShowForm(false)} className="px-5 py-3 rounded-xl border border-slate-200 bg-white font-bold text-slate-500">Cancel</button>
                            <button type="submit" className="px-6 py-3 rounded-xl text-white font-black flex items-center gap-2" style={{ backgroundColor: theme.primaryColor }}>
                                <FiSave /> Save Agreement
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}

function Section({ title, children }) {
    return (
        <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100">
            <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-4">{title}</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">{children}</div>
        </div>
    );
}

function Input({ label, value, onChange, type = 'text', required = false, step }) {
    return (
        <label className="block">
            <span className="block text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1.5">{label}</span>
            <input required={required} type={type} step={step} value={value} onChange={e => onChange(e.target.value)} className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl outline-none focus:ring-4 focus:ring-primary/10 font-bold text-slate-700" />
        </label>
    );
}

function Select({ label, value, onChange, options }) {
    return (
        <label className="block">
            <span className="block text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1.5">{label}</span>
            <select value={value} onChange={e => onChange(e.target.value)} className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl outline-none font-bold text-slate-700">
                {options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
        </label>
    );
}

function Check({ label, checked, onChange }) {
    return (
        <label className="flex items-center justify-between gap-4 bg-white border border-slate-200 rounded-xl px-4 py-3 cursor-pointer">
            <span className="text-xs font-black text-slate-600 uppercase tracking-wide">{label}</span>
            <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} className="w-4 h-4" />
        </label>
    );
}

function Textarea({ label, value, onChange }) {
    return (
        <label className="block">
            <span className="block text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1.5">{label}</span>
            <textarea value={value} onChange={e => onChange(e.target.value)} rows={4} className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl outline-none font-medium text-slate-700" />
        </label>
    );
}
