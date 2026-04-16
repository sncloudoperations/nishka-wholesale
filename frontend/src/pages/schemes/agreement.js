import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import api from '@/lib/api';
import { useTheme } from '@/context/ThemeContext';
import { FiEdit2, FiFileText, FiPlus, FiSave, FiTrash2, FiX, FiCheck, FiLayers, FiGrid, FiList, FiClock, FiSettings } from 'react-icons/fi';
import SearchableSelect from '@/components/SearchableSelect';
import toast from 'react-hot-toast';

const emptyRule = {
    installments: 11,
    days: 0,
    bonusType: 'MC %',
    bonusValue: 0,
    note: ''
};

const emptyForm = {
    name: '',
    code: '',
    description: '',
    schemeId: '',
    categoryIds: [],
    rules: [{ ...emptyRule }],
    notes: '',
    terms: '',
    isActive: true
};

export default function SchemeAgreement() {
    const { theme } = useTheme();
    const [agreements, setAgreements] = useState([]);
    const [schemes, setSchemes] = useState([]);
    const [categories, setCategories] = useState([]);
    const [formData, setFormData] = useState(emptyForm);
    const [editing, setEditing] = useState(null);
    const [showForm, setShowForm] = useState(false);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        fetchInitialData();
    }, []);

    const fetchInitialData = async () => {
        setLoading(true);
        try {
            const [agRes, schemeRes, catRes] = await Promise.all([
                api.get('/schemes/agreements'),
                api.get('/schemes/master'),
                api.get('/categories')
            ]);
            setAgreements(agRes.data);
            setSchemes(schemeRes.data);
            setCategories(catRes.data);
        } catch (error) {
            toast.error('Failed to load initial data');
        } finally {
            setLoading(false);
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
            schemeId: agreement.schemeId.toString(),
            categoryIds: (agreement.categories || []).map(c => c.id),
            rules: agreement.rules?.length > 0 ? agreement.rules : [{ ...emptyRule }]
        });
        setShowForm(true);
    };

    const saveAgreement = async (e) => {
        e.preventDefault();
        
        if (!formData.schemeId) return toast.error('Please select a Scheme');
        if (formData.categoryIds.length === 0) return toast.error('Please select at least one Category');
        if (formData.rules.length === 0) return toast.error('Please add at least one Rule');

        const toastId = toast.loading(editing ? 'Updating agreement...' : 'Creating agreement...');
        try {
            if (editing) {
                await api.put(`/schemes/agreements/${editing.id}`, formData);
            } else {
                await api.post('/schemes/agreements', formData);
            }
            toast.success('Scheme agreement saved', { id: toastId });
            setShowForm(false);
            fetchInitialData();
        } catch (error) {
            toast.error(error.response?.data?.error || 'Failed to save agreement', { id: toastId });
        }
    };

    const deleteAgreement = async (agreement) => {
        if (!confirm(`Delete ${agreement.name}? This cannot be undone.`)) return;
        try {
            await api.delete(`/schemes/agreements/${agreement.id}`);
            toast.success('Agreement deleted');
            fetchInitialData();
        } catch (error) {
            toast.error(error.response?.data?.error || 'Failed to delete agreement');
        }
    };

    const setField = (field, value) => setFormData(prev => ({ ...prev, [field]: value }));

    const toggleCategory = (id) => {
        const current = [...formData.categoryIds];
        const index = current.indexOf(id);
        if (index > -1) current.splice(index, 1);
        else current.push(id);
        setField('categoryIds', current);
    };

    const addRule = () => setField('rules', [...formData.rules, { ...emptyRule }]);
    const removeRule = (index) => {
        const rules = [...formData.rules];
        rules.splice(index, 1);
        setField('rules', rules);
    };
    const updateRule = (index, field, value) => {
        const rules = [...formData.rules];
        rules[index] = { ...rules[index], [field]: value };
        setField('rules', rules);
    };

    const selectedScheme = schemes.find(s => s.id.toString() === formData.schemeId);

    return (
        <div className="p-8 w-full space-y-8 animate-in fade-in duration-500">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div>
                    <h1 className="text-3xl font-black text-slate-900 tracking-tight flex items-center gap-3">
                        <div className="p-2.5 rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
                            <FiSettings style={{ color: theme.primaryColor }} />
                        </div>
                        Rules Configuration
                    </h1>
                    <p className="text-slate-500 mt-1 font-medium">Define category-specific installment rules and bonus benefits.</p>
                </div>
                <button
                    onClick={openCreate}
                    className="flex items-center gap-2 px-6 py-3 rounded-xl text-white font-bold shadow-lg transition-all hover:brightness-110 active:scale-95 group"
                    style={{ backgroundColor: theme.primaryColor }}
                >
                    <FiPlus className="transition-transform group-hover:rotate-90" /> New Rule Set
                </button>
            </div>

            {/* List Grid */}
            {loading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 opacity-50 pointer-events-none">
                    {[1, 2, 3].map(i => <div key={i} className="h-64 bg-slate-100 rounded-xl animate-pulse" />)}
                </div>
            ) : agreements.length === 0 ? (
                <div className="bg-white rounded-xl p-20 border-2 border-dashed border-slate-200 flex flex-col items-center justify-center text-center space-y-4">
                    <div className="w-16 h-16 rounded-2xl bg-slate-50 flex items-center justify-center text-3xl text-slate-300">
                        <FiGrid />
                    </div>
                    <div className="max-w-xs">
                        <h3 className="text-xl font-black text-slate-800">No rule sets found</h3>
                        <p className="text-slate-400 text-sm font-medium mt-1">Start by creating your first agreement to define how bonuses are applied across categories.</p>
                    </div>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                    {agreements.map(agreement => (
                        <div key={agreement.id} className="group bg-white rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-all duration-300 overflow-hidden flex flex-col">
                            <div className="p-6 space-y-5 flex-1">
                                <div className="flex items-start justify-between gap-4">
                                    <div className="space-y-1">
                                        <div className="flex items-center gap-2">
                                            <FiFileText className="text-lg" style={{ color: theme.primaryColor }} />
                                            <h3 className="font-black text-slate-800 text-lg leading-tight">{agreement.name}</h3>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <span className="text-[10px] bg-slate-100 text-slate-500 px-2 py-0.5 rounded-lg font-black uppercase tracking-wider">
                                                {agreement.code || 'NO_CODE'}
                                            </span>
                                            <span className="text-slate-300">|</span>
                                            <span className="text-[10px] text-slate-400 font-bold uppercase">{agreement.scheme?.name}</span>
                                        </div>
                                    </div>
                                    <div className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${agreement.isActive ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-50 text-slate-400'}`}>
                                        {agreement.isActive ? 'Active' : 'Paused'}
                                    </div>
                                </div>

                                <div className="flex flex-wrap gap-1.5">
                                    {(agreement.categories || []).map(cat => (
                                        <span key={cat.id} className="text-[9px] font-black bg-indigo-50 text-indigo-600 px-2.5 py-1 rounded-lg uppercase">
                                            {cat.name}
                                        </span>
                                    ))}
                                </div>

                                <div className="space-y-2">
                                    <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                                        <FiList /> Rules Summary
                                    </div>
                                    <div className="bg-slate-50 rounded-xl p-4 border border-slate-100 space-y-2.5">
                                        {(agreement.rules || []).slice(0, 3).map((rule, idx) => (
                                            <div key={idx} className="flex items-center justify-between text-xs font-bold text-slate-600">
                                                <div className="flex items-center gap-2">
                                                    <div className="w-1.5 h-1.5 rounded-full bg-slate-300" />
                                                    <span>{rule.installments} Installments</span>
                                                </div>
                                                <span className="text-slate-900">{rule.bonusValue}{rule.bonusType === 'Fixed' ? ' ₹' : ' ' + rule.bonusType}</span>
                                            </div>
                                        ))}
                                        {agreement.rules?.length > 3 && (
                                            <div className="text-[10px] text-slate-400 font-black text-center pt-1">
                                                + {agreement.rules.length - 3} MORE RULES
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <div className="px-6 py-4 bg-slate-50/50 border-t border-slate-100 flex items-center justify-between">
                                <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                    Last Updated: {new Date(agreement.updatedAt).toLocaleDateString()}
                                </div>
                                <div className="flex items-center gap-1">
                                    <button onClick={() => openEdit(agreement)} className="p-2.5 rounded-xl text-slate-400 hover:bg-white hover:text-indigo-600 hover:shadow-sm transition-all"><FiEdit2 /></button>
                                    <button onClick={() => deleteAgreement(agreement)} className="p-2.5 rounded-xl text-slate-400 hover:bg-white hover:text-red-600 hover:shadow-sm transition-all"><FiTrash2 /></button>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}            {/* Modal Form */}
            {showForm && typeof document !== 'undefined' && createPortal(
                <div className="fixed inset-0 z-[9999] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-300">
                    <form onSubmit={saveAgreement} className="bg-white rounded-xl shadow-2xl w-full max-w-7xl max-h-[95vh] overflow-hidden flex flex-col border border-slate-200">
                        {/* Modal Header */}
                        <div className="px-8 py-6 border-b border-slate-100 flex items-center justify-between bg-white">
                            <div className="flex items-center gap-4">
                                <div className="p-3 rounded-xl bg-indigo-50 text-indigo-600 text-xl">
                                    <FiSettings />
                                </div>
                                <div>
                                    <h2 className="text-2xl font-black text-slate-900 tracking-tight">{editing ? 'Edit Configuration' : 'New Configuration'}</h2>
                                    <p className="text-xs text-slate-400 font-bold uppercase tracking-wider">Configure rules for category-specific benefits.</p>
                                </div>
                            </div>
                            <button type="button" onClick={() => setShowForm(false)} className="p-2.5 rounded-xl hover:bg-slate-100 transition-colors text-slate-400"><FiX size={24} /></button>
                        </div>

                        {/* Modal Body */}
                        <div className="p-8 overflow-y-auto space-y-10 bg-white/50">
                            {/* Basic Details & Scheme Selection */}
                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                                <div className="lg:col-span-4 space-y-6">
                                    <SectionTitle icon={<FiFileText />} title="Baseline Definition" />
                                    <div className="space-y-4">
                                        <div>
                                            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-wider mb-2 ml-1">Target Scheme</label>
                                            <SearchableSelect 
                                                options={schemes.map(s => ({ label: s.name, value: s.id.toString() }))}
                                                value={formData.schemeId} 
                                                onChange={v => setField('schemeId', v)}
                                                placeholder="Search and Select Base Scheme"
                                            />
                                        </div>
                                        <Input label="Agreement Label" required value={formData.name} onChange={v => setField('name', v)} placeholder="e.g., Gold Premium 11 Months" />
                                        <div className="grid grid-cols-2 gap-4">
                                            <Input label="Reference Code" value={formData.code || ''} onChange={v => setField('code', v)} placeholder="GPA-11" />
                                            <div>
                                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-wider mb-2 ml-1">System Status</label>
                                                <SearchableSelect 
                                                    value={formData.isActive ? 'true' : 'false'} 
                                                    onChange={v => setField('isActive', v === 'true')} 
                                                    options={[{ label: 'Active', value: 'true' }, { label: 'Inactive', value: 'false' }]} 
                                                />
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div className="lg:col-span-8">
                                    <div className="h-full rounded-xl bg-slate-50 border border-slate-200 p-6 relative overflow-hidden">
                                        <div className="relative z-10 space-y-6">
                                            <div className="flex items-center justify-between">
                                                <SectionTitle icon={<FiClock />} title="Inherited Attributes" />
                                                {selectedScheme && <span className="text-[10px] font-black bg-indigo-600 text-white px-3 py-1 rounded-full uppercase tracking-widest shadow-lg shadow-indigo-200">Linked</span>}
                                            </div>
                                            
                                            {selectedScheme ? (
                                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 animate-in fade-in slide-in-from-right-4 duration-500">
                                                    <InfoChip label="Total Duration" value={`${selectedScheme.durationMonths} Months`} />
                                                    <InfoChip label="Check Interval" value={`${selectedScheme.installmentDuration} ${selectedScheme.installmentDurationUnit}`} />
                                                    <InfoChip label="EMI Structure" value={`${selectedScheme.emiType} (₹${selectedScheme.emiAmount})`} />
                                                    <InfoChip label="Default Bonus" value={`${selectedScheme.bonusValue}${selectedScheme.bonusType === 'FIXED' ? ' ₹' : '%'}`} />
                                                </div>
                                            ) : (
                                                <div className="flex flex-col items-center justify-center py-10 opacity-40 text-slate-400 space-y-2">
                                                    <FiLayers size={40} strokeWidth={1} />
                                                    <p className="text-sm font-bold uppercase tracking-widest">Select a scheme to view inherited settings</p>
                                                </div>
                                            )}
                                            
                                            <div className="space-y-3">
                                                <SectionTitle icon={<FiLayers />} title="Applicable Categories" />
                                                <div className="flex flex-wrap gap-2 pt-1">
                                                    {categories.map(cat => (
                                                        <button
                                                            key={cat.id}
                                                            type="button"
                                                            onClick={() => toggleCategory(cat.id)}
                                                            className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all border ${
                                                                formData.categoryIds.includes(cat.id)
                                                                    ? 'bg-indigo-600 border-indigo-600 text-white shadow-lg shadow-indigo-100'
                                                                    : 'bg-white border-slate-200 text-slate-400 hover:border-indigo-300'
                                                            }`}
                                                        >
                                                            {cat.name}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                        <div className="absolute -bottom-20 -right-20 w-64 h-64 bg-indigo-500/5 blur-[100px] rounded-full" />
                                    </div>
                                </div>
                            </div>

                            {/* Rule Grid */}
                            <div className="space-y-6">
                                <div className="flex items-center justify-between">
                                    <SectionTitle icon={<FiGrid />} title="Installment Benefit Rules" />
                                    <button
                                        type="button"
                                        onClick={addRule}
                                        className="text-xs font-black text-indigo-600 hover:bg-indigo-50 px-4 py-2 rounded-xl transition-colors flex items-center gap-2"
                                    >
                                        <FiPlus /> Add Rule Row
                                    </button>
                                </div>

                                <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
                                    <table className="w-full text-left border-collapse">
                                        <thead>
                                            <tr className="bg-slate-50 border-b border-slate-200">
                                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Min. Installments</th>
                                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Min. Days</th>
                                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Benefit Type</th>
                                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Value</th>
                                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Public Note</th>
                                                <th className="px-6 py-4"></th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {formData.rules.map((rule, idx) => (
                                                <tr key={idx} className="hover:bg-slate-50/30 transition-colors group">
                                                    <td className="px-6 py-3">
                                                        <input type="number" value={rule.installments} onChange={e => updateRule(idx, 'installments', e.target.value)} className="w-24 bg-transparent outline-none font-black text-slate-700" />
                                                    </td>
                                                    <td className="px-6 py-3">
                                                        <input type="number" value={rule.days} onChange={e => updateRule(idx, 'days', e.target.value)} className="w-24 bg-transparent outline-none font-black text-slate-700" />
                                                    </td>
                                                    <td className="px-6 py-3">
                                                        <select value={rule.bonusType} onChange={e => updateRule(idx, 'bonusType', e.target.value)} className="bg-white px-2 py-1 rounded-lg border border-slate-200 text-xs font-black text-indigo-600 outline-none">
                                                            <option value="MC %">MC %</option>
                                                            <option value="VA %">VA %</option>
                                                            <option value="Diamond %">Diamond %</option>
                                                            <option value="Fixed">Fixed Amount</option>
                                                            <option value="Total %">Total %</option>
                                                        </select>
                                                    </td>
                                                    <td className="px-6 py-3">
                                                        <input type="number" step="0.01" value={rule.bonusValue} onChange={e => updateRule(idx, 'bonusValue', e.target.value)} className="w-24 bg-indigo-50/50 px-3 py-1.5 rounded-lg border border-indigo-100 outline-none font-black text-indigo-700" />
                                                    </td>
                                                    <td className="px-6 py-3">
                                                        <input type="text" value={rule.note} onChange={e => updateRule(idx, 'note', e.target.value)} placeholder="e.g. 50% MC discount" className="w-full bg-transparent outline-none text-xs font-medium text-slate-500" />
                                                    </td>
                                                    <td className="px-6 py-3 text-right">
                                                        {formData.rules.length > 1 && (
                                                            <button type="button" onClick={() => removeRule(idx)} className="p-2.5 rounded-xl text-slate-300 hover:bg-red-50 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all"><FiTrash2 /></button>
                                                        )}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                <Textarea label="Internal Remarks" value={formData.notes || ''} onChange={v => setField('notes', v)} placeholder="Confidential implementation notes..." />
                                <Textarea label="Terms & Conditions Snippet" value={formData.terms || ''} onChange={v => setField('terms', v)} placeholder="Standard eligibility clauses etc." />
                            </div>
                        </div>

                        {/* Modal Footer */}
                        <div className="p-8 border-t border-slate-100 flex items-center justify-between bg-white shadow-2xl">
                            <p className="text-xs text-slate-400 font-bold max-w-sm italic">Changes will apply only to new bills or closures after saving. Historical data remains unaffected.</p>
                            <div className="flex gap-4">
                                <button type="button" onClick={() => setShowForm(false)} className="px-8 py-3 rounded-xl border border-slate-200 bg-white font-bold text-slate-500 hover:bg-slate-50 transition-all">Discard</button>
                                <button type="submit" className="px-10 py-3 rounded-xl text-white font-bold flex items-center gap-3 transition-all hover:brightness-110 shadow-lg" style={{ backgroundColor: theme.primaryColor }}>
                                    <FiSave /> Finalize Rule Set
                                </button>
                            </div>
                        </div>
                    </form>
                </div>,
                document.body
            )}
        </div>
    );
}

function SectionTitle({ icon, title }) {
    return (
        <div className="flex items-center gap-2 mb-4">
            <div className="text-indigo-600 bg-indigo-50 p-1.5 rounded-lg text-sm">{icon}</div>
            <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-400">{title}</h3>
        </div>
    );
}

function InfoChip({ label, value }) {
    return (
        <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-sm">
            <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-normal mb-1">{label}</div>
            <div className="text-sm font-black text-slate-800 tracking-tight">{value}</div>
        </div>
    );
}

function Input({ label, value, onChange, type = 'text', required = false, step, placeholder }) {
    return (
        <label className="block">
            <span className="block text-[10px] font-black text-slate-400 uppercase tracking-wider mb-2 ml-1">{label}</span>
            <input 
                required={required} 
                type={type} 
                step={step} 
                value={value} 
                onChange={e => onChange(e.target.value)} 
                placeholder={placeholder}
                className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500/50 transition-all font-bold text-slate-800 placeholder:text-slate-300 placeholder:font-medium" 
            />
        </label>
    );
}

function Textarea({ label, value, onChange, placeholder }) {
    return (
        <label className="block">
            <span className="block text-[10px] font-black text-slate-400 uppercase tracking-wider mb-2 ml-1">{label}</span>
            <textarea 
                value={value} 
                onChange={e => onChange(e.target.value)} 
                rows={4} 
                placeholder={placeholder}
                className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500/50 transition-all font-medium text-slate-700 min-h-[120px]" 
            />
        </label>
    );
}
