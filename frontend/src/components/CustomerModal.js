import React, { useState, useEffect } from 'react';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { useTheme } from '@/context/ThemeContext';
import { FiLoader, FiCheck, FiMaximize2, FiMinimize2, FiChevronRight, FiChevronLeft, FiUser, FiMapPin, FiInfo, FiCalendar, FiFileText } from 'react-icons/fi';
import SearchableSelect from './SearchableSelect';

const CustomerModal = ({ isOpen, onClose, onSuccess, initialData = null }) => {
    const { theme } = useTheme();
    const isEdit = !!initialData;
    const [step, setStep] = useState(1);
    const [formData, setFormData] = useState({
        name: '', phone: '', email: '', address: '',
        city: '', state: '', pincode: '', gstin: '', partyType: 'B2C',
        nationality: '', community: '', language: '',
        panNumber: '', birthday: '', weddingDate: '', notes: '', accountManagerId: ''
    });
    const [verifyingGST, setVerifyingGST] = useState(false);
    const [gstVerified, setGstVerified] = useState(false);
    const [isMaximized, setIsMaximized] = useState(false);
    const [states, setStates] = useState([]);

    useEffect(() => {
        if (isOpen) {
            setStep(1);
            if (initialData) {
                setFormData({
                    name: initialData.name || '',
                    phone: initialData.phone || '',
                    email: initialData.email || '',
                    address: initialData.address || '',
                    city: initialData.city || '',
                    state: initialData.state || '',
                    pincode: initialData.pincode || '',
                    gstin: initialData.gstin || '',
                    partyType: initialData.partyType || 'B2C',
                    nationality: initialData.nationality || '',
                    community: initialData.community || '',
                    language: initialData.language || '',
                    panNumber: initialData.panNumber || '',
                    birthday: initialData.birthday ? new Date(initialData.birthday).toISOString().split('T')[0] : '',
                    weddingDate: initialData.weddingDate ? new Date(initialData.weddingDate).toISOString().split('T')[0] : '',
                    notes: initialData.notes || '',
                    accountManagerId: initialData.accountManagerId || ''
                });
                setGstVerified(!!initialData.gstin);
            } else {
                setFormData({ 
                    name: '', phone: '', email: '', address: '', city: '', state: '', pincode: '', gstin: '', partyType: 'B2C',
                    nationality: '', community: '', language: '', panNumber: '', birthday: '', weddingDate: '', notes: '', accountManagerId: ''
                });
                setGstVerified(false);
            }
        }
    }, [isOpen, initialData]);

    useEffect(() => {
        if (isOpen) {
            fetchStates();
        }
    }, [isOpen]);

    const fetchStates = async () => {
        try {
            const { data } = await api.get('/states');
            setStates(data.map(s => ({ value: s.name, label: s.name })));
        } catch (err) {
            console.error('Failed to fetch states', err);
        }
    };

    const handleGSTINChange = (value) => {
        setFormData({ ...formData, gstin: value.toUpperCase() });
        setGstVerified(false);
    };

    const verifyGSTIN = async () => {
        const gstin = formData.gstin.trim().toUpperCase();

        if (!gstin) {
            toast.error('Please enter a GSTIN number');
            return;
        }

        if (gstin.length !== 15) {
            toast.error('GSTIN must be 15 characters');
            return;
        }

        setVerifyingGST(true);
        try {
            const { data } = await api.get(`/gst/verify/${gstin}`);

            if (data.valid) {
                setFormData(prev => ({
                    ...prev,
                    gstin: data.gstin,
                    name: data.legalName || data.tradeName || prev.name,
                    address: data.address || prev.address,
                    city: data.city || prev.city,
                    state: data.state || prev.state,
                    pincode: data.pincode || prev.pincode,
                    partyType: 'B2B'
                }));

                setGstVerified(true);

                if (data.manualEntry) {
                    toast.warning(data.message || 'GSTIN verified. Please enter details manually.');
                } else {
                    toast.success(`GSTIN verified! ${data.legalName || data.tradeName}`);
                }
            } else {
                toast.error(data.error || 'Invalid GSTIN');
                setGstVerified(false);
            }
        } catch (err) {
            console.error(err);
            toast.error(err.response?.data?.error || 'Failed to verify GSTIN');
            setGstVerified(false);
        } finally {
            setVerifyingGST(false);
        }
    };

    const nextStep = () => {
        if (step === 1 && !formData.name) {
            toast.error('Customer name is required');
            return;
        }
        setStep(prev => prev + 1);
    };

    const prevStep = () => setStep(prev => prev - 1);

    const handleSubmit = async (e) => {
        if (e) e.preventDefault();
        try {
            let response;
            if (isEdit) {
                response = await api.put(`/customers/${initialData.id}`, formData);
                toast.success('Customer updated');
            } else {
                response = await api.post('/customers', formData);
                toast.success('Customer added');
            }
            if (onSuccess) onSuccess(response.data);
            onClose();
        } catch (err) {
            toast.error(err.response?.data?.error || 'Operation failed');
        }
    };

    if (!isOpen) return null;

    const steps = [
        { id: 1, label: 'Basic', icon: <FiUser /> },
        { id: 2, label: 'Address', icon: <FiMapPin /> },
        { id: 3, label: 'Additional', icon: <FiInfo /> },
        { id: 4, label: 'Timeline', icon: <FiCalendar /> }
    ];

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-0 md:p-4">
            <div className={`bg-white shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200 transition-all ${
                isMaximized 
                ? 'w-full h-full max-w-none max-h-none rounded-none' 
                : 'w-full max-w-lg h-[650px] max-h-[90vh] rounded-2xl'
            }`}>
                {/* Header */}
                <div className="p-4 md:p-6 border-b border-slate-100 flex justify-between items-center bg-white z-10">
                    <div className="flex items-center gap-3">
                        <div 
                            className="w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-lg"
                            style={{ backgroundColor: theme.primaryColor }}
                        >
                            <FiUser size={20} />
                        </div>
                        <div>
                            <h2 className="text-xl font-bold text-slate-800 tracking-tight">{isEdit ? 'Edit Customer' : 'Add Customer'}</h2>
                            <p className="text-[10px] uppercase font-bold text-slate-400 tracking-widest mt-0.5">Step {step} of 4</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        <button 
                            type="button"
                            onClick={() => setIsMaximized(!isMaximized)}
                            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-all"
                            title={isMaximized ? "Minimize" : "Maximize"}
                        >
                            {isMaximized ? <FiMinimize2 size={20} /> : <FiMaximize2 size={20} />}
                        </button>
                        <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-all text-2xl leading-none">&times;</button>
                    </div>
                </div>

                {/* Progress Bar */}
                <div className="px-6 py-4 bg-slate-50/50 flex justify-between items-center relative">
                    <div className="absolute top-1/2 left-6 right-6 h-0.5 bg-slate-200 -z-10 -translate-y-1/2"></div>
                    {steps.map((s) => (
                        <div key={s.id} className="flex flex-col items-center gap-1">
                            <div 
                                className={`w-8 h-8 rounded-full flex items-center justify-center transition-all duration-300 border-2 ${
                                    step >= s.id 
                                    ? 'bg-white text-primary border-primary' 
                                    : 'bg-slate-100 text-slate-300 border-slate-100'
                                }`}
                                style={{ 
                                    borderColor: step >= s.id ? theme.primaryColor : '',
                                    color: step >= s.id ? theme.primaryColor : ''
                                }}
                            >
                                {step > s.id ? <FiCheck /> : s.icon}
                            </div>
                            <span className={`text-[9px] font-bold uppercase tracking-widest ${step >= s.id ? 'text-slate-600' : 'text-slate-300'}`}>
                                {s.label}
                            </span>
                        </div>
                    ))}
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto p-6">
                    {step === 1 && (
                        <div className="space-y-4 animate-in slide-in-from-right-4 duration-300">
                            {/* GSTIN Verification Section */}
                            <div
                                className="border rounded-xl p-4 transition-colors"
                                style={{
                                    backgroundColor: `${theme.primaryColor}10`,
                                    borderColor: `${theme.primaryColor}30`
                                }}
                            >
                                <label className="block text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: theme.primaryColor }}>
                                    🔍 GST Number Lookup
                                </label>
                                <div className="flex gap-2">
                                    <input
                                        className="w-full border border-slate-300 rounded-lg h-10 px-3 uppercase font-mono focus:outline-none focus:ring-2 transition-all flex-1 text-sm"
                                        placeholder="Enter 15-digit GSTIN"
                                        value={formData.gstin}
                                        onChange={e => handleGSTINChange(e.target.value)}
                                        maxLength={15}
                                        style={{ borderColor: `${theme.primaryColor}30`, '--tw-ring-color': `${theme.primaryColor}30` }}
                                    />
                                    <button
                                        type="button"
                                        onClick={verifyGSTIN}
                                        disabled={verifyingGST || formData.gstin.length !== 15}
                                        className="px-4 py-2 rounded-lg font-bold text-xs flex items-center gap-2 transition-all text-white disabled:opacity-50 disabled:cursor-not-allowed shadow-sm hover:shadow-md"
                                        style={{ backgroundColor: gstVerified ? '#10b981' : theme.primaryColor }}
                                    >
                                        {verifyingGST ? <FiLoader className="animate-spin" /> : gstVerified ? <FiCheck /> : 'Verify'}
                                    </button>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 gap-4 pt-2">
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5">Business / Customer Name <span className="text-red-500">*</span></label>
                                    <input
                                        required
                                        className="w-full border border-slate-300 rounded-lg h-10 px-3 text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                                        value={formData.name}
                                        onChange={e => setFormData({ ...formData, name: e.target.value })}
                                        placeholder={gstVerified ? 'Auto-filled from GST' : 'Enter name'}
                                        style={{ '--tw-ring-color': theme.primaryColor, focusBorderColor: theme.primaryColor }}
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5">Phone</label>
                                        <input
                                            className="w-full border border-slate-300 rounded-lg h-10 px-3 text-sm focus:outline-none focus:ring-1 transition-all"
                                            value={formData.phone}
                                            onChange={e => setFormData({ ...formData, phone: e.target.value })}
                                            placeholder="10-digit number"
                                            style={{ '--tw-ring-color': theme.primaryColor }}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5">Party Type</label>
                                        <select
                                            className="w-full border border-slate-300 rounded-lg h-10 px-3 text-sm bg-white focus:outline-none focus:ring-1 transition-all"
                                            value={formData.partyType}
                                            onChange={e => setFormData({ ...formData, partyType: e.target.value })}
                                            style={{ '--tw-ring-color': theme.primaryColor }}
                                        >
                                            <option value="B2C">B2C (Consumer)</option>
                                            <option value="B2B">B2B (Business)</option>
                                            <option value="Unregistered">Unregistered</option>
                                        </select>
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5">Email (Optional)</label>
                                    <input
                                        type="email"
                                        className="w-full border border-slate-300 rounded-lg h-10 px-3 text-sm focus:outline-none focus:ring-1 transition-all"
                                        value={formData.email}
                                        onChange={e => setFormData({ ...formData, email: e.target.value })}
                                        placeholder="customer@email.com"
                                        style={{ '--tw-ring-color': theme.primaryColor }}
                                    />
                                </div>
                            </div>
                        </div>
                    )}

                    {step === 2 && (
                        <div className="space-y-4 animate-in slide-in-from-right-4 duration-300">
                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5">Permanent Address</label>
                                <textarea
                                    className="w-full border border-slate-300 rounded-lg p-3 text-sm focus:outline-none focus:ring-1 transition-all min-h-[100px] resize-none"
                                    value={formData.address}
                                    onChange={e => setFormData({ ...formData, address: e.target.value })}
                                    placeholder="Enter full address..."
                                    style={{ '--tw-ring-color': theme.primaryColor }}
                                ></textarea>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5">City</label>
                                    <input
                                        className="w-full border border-slate-300 rounded-lg h-10 px-3 text-sm focus:outline-none focus:ring-1 transition-all"
                                        value={formData.city}
                                        onChange={e => setFormData({ ...formData, city: e.target.value })}
                                        placeholder="e.g. Kozhikode"
                                        style={{ '--tw-ring-color': theme.primaryColor }}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5">Pincode</label>
                                    <input
                                        className="w-full border border-slate-300 rounded-lg h-10 px-3 text-sm focus:outline-none focus:ring-1 transition-all"
                                        value={formData.pincode}
                                        onChange={e => setFormData({ ...formData, pincode: e.target.value })}
                                        placeholder="6-digit code"
                                        style={{ '--tw-ring-color': theme.primaryColor }}
                                    />
                                </div>
                                <div className="col-span-2">
                                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5">State</label>
                                    <SearchableSelect
                                        options={states}
                                        value={formData.state}
                                        onChange={(val) => setFormData({ ...formData, state: val })}
                                        placeholder="Select State"
                                        className="h-10"
                                    />
                                </div>
                            </div>
                        </div>
                    )}

                    {step === 3 && (
                        <div className="space-y-4 animate-in slide-in-from-right-4 duration-300">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5">Nationality</label>
                                    <input
                                        className="w-full border border-slate-300 rounded-lg h-10 px-3 text-sm focus:outline-none focus:ring-1 transition-all"
                                        value={formData.nationality}
                                        onChange={e => setFormData({ ...formData, nationality: e.target.value })}
                                        placeholder="Indian"
                                        style={{ '--tw-ring-color': theme.primaryColor }}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5">Community</label>
                                    <input
                                        className="w-full border border-slate-300 rounded-lg h-10 px-3 text-sm focus:outline-none focus:ring-1 transition-all"
                                        value={formData.community}
                                        onChange={e => setFormData({ ...formData, community: e.target.value })}
                                        placeholder="Enter community"
                                        style={{ '--tw-ring-color': theme.primaryColor }}
                                    />
                                </div>
                                <div className="col-span-2">
                                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5">Native Language</label>
                                    <input
                                        className="w-full border border-slate-300 rounded-lg h-10 px-3 text-sm focus:outline-none focus:ring-1 transition-all"
                                        value={formData.language}
                                        onChange={e => setFormData({ ...formData, language: e.target.value })}
                                        placeholder="Malayalam / English / Arabic"
                                        style={{ '--tw-ring-color': theme.primaryColor }}
                                    />
                                </div>
                                <div className="col-span-2">
                                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5">PAN Number</label>
                                    <div className="relative">
                                        <input
                                            className="w-full border border-slate-300 rounded-lg h-10 px-3 text-sm focus:outline-none focus:ring-1 transition-all font-mono uppercase"
                                            value={formData.panNumber}
                                            onChange={e => setFormData({ ...formData, panNumber: e.target.value.toUpperCase() })}
                                            placeholder="ABCDE1234F"
                                            maxLength={10}
                                            style={{ '--tw-ring-color': theme.primaryColor }}
                                        />
                                    </div>
                                </div>
                                <div className="col-span-2">
                                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5">Assigned Account Manager</label>
                                    <SearchableSelect
                                        apiEndpoint="/hrms/employees/search"
                                        searchParam="q"
                                        placeholder="Search Staff / Manager"
                                        value={formData.accountManagerId}
                                        onChange={(val) => setFormData({ ...formData, accountManagerId: val })}
                                        labelField="label"
                                        valueField="id"
                                        className="h-10"
                                    />
                                </div>
                            </div>
                        </div>
                    )}

                    {step === 4 && (
                        <div className="space-y-4 animate-in slide-in-from-right-4 duration-300">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5">Birthday</label>
                                    <input
                                        type="date"
                                        className="w-full border border-slate-300 rounded-lg h-10 px-3 text-sm focus:outline-none focus:ring-1 transition-all font-mono"
                                        value={formData.birthday}
                                        onChange={e => setFormData({ ...formData, birthday: e.target.value })}
                                        style={{ '--tw-ring-color': theme.primaryColor }}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5">Wedding Date</label>
                                    <input
                                        type="date"
                                        className="w-full border border-slate-300 rounded-lg h-10 px-3 text-sm focus:outline-none focus:ring-1 transition-all font-mono"
                                        value={formData.weddingDate}
                                        onChange={e => setFormData({ ...formData, weddingDate: e.target.value })}
                                        style={{ '--tw-ring-color': theme.primaryColor }}
                                    />
                                </div>
                            </div>
                            <div className="pt-2">
                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5 flex items-center gap-2">
                                    <FiFileText /> Internal Notes / Interests
                                </label>
                                <textarea
                                    className="w-full border border-slate-300 rounded-lg p-3 text-sm focus:outline-none focus:ring-1 transition-all min-h-[120px] resize-none"
                                    value={formData.notes}
                                    onChange={e => setFormData({ ...formData, notes: e.target.value })}
                                    placeholder="Add any specific interests, preferences or relationship notes..."
                                    style={{ '--tw-ring-color': theme.primaryColor }}
                                ></textarea>
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="p-4 md:p-6 bg-slate-50 border-t border-slate-100 flex justify-between items-center gap-3">
                    <div className="flex gap-2">
                        {step > 1 && (
                            <button
                                type="button"
                                className="px-5 py-2.5 rounded-xl text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 transition-all text-xs font-bold flex items-center gap-2 shadow-sm"
                                onClick={prevStep}
                            >
                                <FiChevronLeft /> Previous
                            </button>
                        )}
                        <button
                            type="button"
                            className="px-5 py-2.5 rounded-xl text-slate-500 hover:text-slate-700 hover:bg-slate-200 transition-all text-xs font-bold"
                            onClick={onClose}
                        >
                            Cancel
                        </button>
                    </div>
                    
                    {step < 4 ? (
                        <button
                            type="button"
                            className="px-6 py-2.5 rounded-xl text-white shadow-lg hover:shadow-xl hover:scale-[1.02] active:scale-95 transition-all text-xs font-bold flex items-center gap-2"
                            style={{ backgroundColor: theme.primaryColor }}
                            onClick={nextStep}
                        >
                            Continue <FiChevronRight />
                        </button>
                    ) : (
                        <button
                            type="button"
                            disabled={!formData.name}
                            className="px-8 py-2.5 rounded-xl text-white shadow-lg hover:shadow-xl hover:scale-[1.02] active:scale-95 transition-all text-xs font-black uppercase tracking-widest flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                            style={{ backgroundColor: theme.secondaryColor || theme.primaryColor }}
                            onClick={handleSubmit}
                        >
                            {isEdit ? 'Update Customer' : 'Finish & Save'} <FiCheck />
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};

export default CustomerModal;
