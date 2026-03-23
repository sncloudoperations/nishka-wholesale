import React, { useState, useEffect } from 'react';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { useTheme } from '@/context/ThemeContext';
import { FiLoader, FiCheck, FiMaximize2, FiMinimize2 } from 'react-icons/fi';
import SearchableSelect from './SearchableSelect';

const CustomerModal = ({ isOpen, onClose, onSuccess, initialData = null }) => {
    const { theme } = useTheme();
    const isEdit = !!initialData;
    const [formData, setFormData] = useState({
        name: '', phone: '', email: '', address: '',
        city: '', state: '', pincode: '', gstin: '', partyType: 'B2C',
        nationality: '', community: '', language: '',
        panNumber: '', birthday: '', weddingDate: ''
    });
    const [verifyingGST, setVerifyingGST] = useState(false);
    const [gstVerified, setGstVerified] = useState(false);
    const [isMaximized, setIsMaximized] = useState(false);
    const [states, setStates] = useState([]);

    useEffect(() => {
        if (isOpen) {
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
                    weddingDate: initialData.weddingDate ? new Date(initialData.weddingDate).toISOString().split('T')[0] : ''
                });
                setGstVerified(!!initialData.gstin);
            } else {
                setFormData({ 
                    name: '', phone: '', email: '', address: '', city: '', state: '', pincode: '', gstin: '', partyType: 'B2C',
                    nationality: '', community: '', language: '', panNumber: '', birthday: '', weddingDate: ''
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

    const handleSubmit = async (e) => {
        e.preventDefault();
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

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-0 md:p-4">
            <div className={`bg-white shadow-2xl overflow-y-auto animate-in fade-in zoom-in-95 duration-200 transition-all ${
                isMaximized 
                ? 'w-full h-full max-w-none max-h-none rounded-none' 
                : 'w-full max-w-lg max-h-[90vh] rounded-2xl'
            }`}>
                <div className="p-6 border-b border-slate-100 flex justify-between items-center sticky top-0 bg-white z-10">
                    <div className="flex items-center gap-3">
                        <h2 className="text-xl font-bold text-slate-800">{isEdit ? 'Edit Customer' : 'Add Customer'}</h2>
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
                <form onSubmit={handleSubmit} className="p-6 space-y-4">
                    {/* GSTIN Verification Section */}
                    <div
                        className="border rounded-xl p-4 transition-colors"
                        style={{
                            backgroundColor: `${theme.primaryColor}10`, // 10% opacity for bg
                            borderColor: `${theme.primaryColor}30` // 30% opacity for border
                        }}
                    >
                        <label
                            className="block text-sm font-semibold mb-2"
                            style={{ color: theme.primaryColor }}
                        >
                            🔍 GST Number Lookup
                        </label>
                        <div className="flex gap-2">
                            <input
                                className="w-full border border-slate-300 rounded-md h-10 px-3 uppercase font-mono focus:outline-none focus:ring-2 transition-all flex-1"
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
                                className={`px-4 py-2 rounded-lg font-medium flex items-center gap-2 transition-all text-white disabled:opacity-50 disabled:cursor-not-allowed`}
                                style={{
                                    backgroundColor: gstVerified ? theme.secondaryColor : theme.primaryColor
                                }}
                            >
                                {verifyingGST ? (
                                    <><FiLoader className="animate-spin" /> Verifying...</>
                                ) : gstVerified ? (
                                    <><FiCheck /> Verified</>
                                ) : (
                                    'Verify'
                                )}
                            </button>
                        </div>
                        <p
                            className="text-xs mt-2 opacity-80"
                            style={{ color: theme.primaryColor }}
                        >
                            Enter GSTIN to auto-fill business details from GST portal
                        </p>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="col-span-2">
                            <label className="block text-sm font-medium text-slate-700 mb-1">Business / Customer Name <span className="text-red-500">*</span></label>
                            <input
                                required
                                className="w-full border border-slate-300 rounded-md h-9 px-3 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all"
                                value={formData.name}
                                onChange={e => setFormData({ ...formData, name: e.target.value })}
                                placeholder={gstVerified ? 'Auto-filled from GST' : 'Enter name'}
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Phone</label>
                            <input
                                className="w-full border border-slate-300 rounded-md h-9 px-3 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all"
                                value={formData.phone}
                                onChange={e => setFormData({ ...formData, phone: e.target.value })}
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
                            <input
                                type="email"
                                className="w-full border border-slate-300 rounded-md h-9 px-3 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all"
                                value={formData.email}
                                onChange={e => setFormData({ ...formData, email: e.target.value })}
                            />
                        </div>
                        <div className="col-span-2">
                            <label className="block text-sm font-medium text-slate-700 mb-1">Address</label>
                            <textarea
                                className="w-full border border-slate-300 rounded-md p-2 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all"
                                rows="2"
                                value={formData.address}
                                onChange={e => setFormData({ ...formData, address: e.target.value })}
                            ></textarea>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">City</label>
                            <input
                                className="w-full border border-slate-300 rounded-md h-9 px-3 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all"
                                value={formData.city}
                                onChange={e => setFormData({ ...formData, city: e.target.value })}
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">State</label>
                            <SearchableSelect
                                options={states}
                                value={formData.state}
                                onChange={(val) => setFormData({ ...formData, state: val })}
                                placeholder="Select State"
                                className="h-9"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Pincode</label>
                            <input
                                className="w-full border border-slate-300 rounded-md h-9 px-3 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all"
                                value={formData.pincode}
                                onChange={e => setFormData({ ...formData, pincode: e.target.value })}
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Party Type</label>
                            <select
                                className="w-full border border-slate-300 rounded-md h-9 px-3 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all"
                                value={formData.partyType}
                                onChange={e => setFormData({ ...formData, partyType: e.target.value })}
                            >
                                <option value="B2C">B2C (Consumer)</option>
                                <option value="B2B">B2B (Business)</option>
                                <option value="Unregistered">Unregistered</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Nationality</label>
                            <input
                                className="w-full border border-slate-300 rounded-md h-9 px-3 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all"
                                value={formData.nationality}
                                onChange={e => setFormData({ ...formData, nationality: e.target.value })}
                                placeholder="Enter nationality"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Community</label>
                            <input
                                className="w-full border border-slate-300 rounded-md h-9 px-3 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all"
                                value={formData.community}
                                onChange={e => setFormData({ ...formData, community: e.target.value })}
                                placeholder="Enter community"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Language</label>
                            <input
                                className="w-full border border-slate-300 rounded-md h-9 px-3 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all"
                                value={formData.language}
                                onChange={e => setFormData({ ...formData, language: e.target.value })}
                                placeholder="Enter primary language"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">PAN Number <span className="text-red-500">*</span></label>
                            <input
                                required
                                className="w-full border border-slate-300 rounded-md h-9 px-3 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all font-mono uppercase"
                                value={formData.panNumber}
                                onChange={e => setFormData({ ...formData, panNumber: e.target.value.toUpperCase() })}
                                placeholder="ABCDE1234F"
                                maxLength={10}
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Birthday</label>
                            <input
                                type="date"
                                className="w-full border border-slate-300 rounded-md h-9 px-3 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all font-mono"
                                value={formData.birthday}
                                onChange={e => setFormData({ ...formData, birthday: e.target.value })}
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Wedding Date</label>
                            <input
                                type="date"
                                className="w-full border border-slate-300 rounded-md h-9 px-3 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all font-mono"
                                value={formData.weddingDate}
                                onChange={e => setFormData({ ...formData, weddingDate: e.target.value })}
                            />
                        </div>
                    </div>
                    <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-slate-50">
                        <button
                            type="button"
                            className="px-4 py-2 rounded-lg text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors text-sm font-medium"
                            onClick={onClose}
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="px-6 py-2 rounded-lg text-white shadow-md hover:shadow-lg hover:scale-[1.02] active:scale-95 transition-all text-sm font-medium"
                            style={{ backgroundColor: theme.primaryColor }}
                        >
                            {isEdit ? 'Update Customer' : 'Save Customer'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default CustomerModal;
