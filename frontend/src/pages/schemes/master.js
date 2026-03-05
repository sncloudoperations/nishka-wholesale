import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { FiPlus, FiEdit2, FiTrash2, FiSave, FiX, FiCheck } from 'react-icons/fi';
import { motion, AnimatePresence } from 'framer-motion';
import SearchableSelect from '@/components/SearchableSelect';
import Swal from 'sweetalert2';
import toast from 'react-hot-toast';

export default function SchemeMaster() {
    const [schemes, setSchemes] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingScheme, setEditingScheme] = useState(null);
    const [formData, setFormData] = useState({
        name: '',
        description: '',
        durationMonths: 12,
        emiType: 'FIXED',
        emiAmount: 0,
        bonusType: 'PERCENTAGE',
        bonusValue: 0,
        allowGoldWeight: false,
        isActive: true
    });

    useEffect(() => {
        fetchSchemes();
    }, []);

    const fetchSchemes = async () => {
        try {
            const res = await api.get('/schemes/master');
            setSchemes(res.data);
        } catch (error) {
            console.error('Error fetching schemes:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const loadingToast = toast.loading(editingScheme ? 'Updating scheme...' : 'Creating scheme...');
        try {
            if (editingScheme) {
                await api.put(`/schemes/master/${editingScheme.id}`, formData);
                toast.success('Scheme updated successfully!', { id: loadingToast });
            } else {
                await api.post('/schemes/master', formData);
                toast.success('New scheme created!', { id: loadingToast });
            }
            setIsModalOpen(false);
            setEditingScheme(null);
            resetForm();
            fetchSchemes();
        } catch (error) {
            const msg = error.response?.data?.error || 'Error saving scheme';
            toast.error(msg, { id: loadingToast });
            if (msg.includes('Prisma') || error.response?.status === 500) {
                Swal.fire({
                    icon: 'error',
                    title: 'System Sync Required',
                    text: 'The database schema changed. Please ask the developer to restart the backend server to apply changes.',
                    confirmButtonColor: '#0f172a'
                });
            }
        }
    };

    const resetForm = () => {
        setFormData({
            name: '',
            description: '',
            durationMonths: 12,
            emiType: 'FIXED',
            emiAmount: 0,
            bonusType: 'PERCENTAGE',
            bonusValue: 0,
            allowGoldWeight: false,
            isActive: true
        });
    };

    const handleEdit = (scheme) => {
        setEditingScheme(scheme);
        setFormData({
            name: scheme.name,
            description: scheme.description || '',
            durationMonths: scheme.durationMonths,
            emiType: scheme.emiType || 'FIXED',
            emiAmount: scheme.emiAmount,
            bonusType: scheme.bonusType || 'PERCENTAGE',
            bonusValue: scheme.bonusValue || 0,
            allowGoldWeight: scheme.allowGoldWeight,
            isActive: scheme.isActive
        });
        setIsModalOpen(true);
    };

    const handleDelete = async (id) => {
        const result = await Swal.fire({
            title: 'Delete Scheme?',
            text: "Customers enrolled in this scheme might be affected.",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#ef4444',
            cancelButtonColor: '#94a3b8',
            confirmButtonText: 'Yes, delete it!',
            background: '#ffffff',
            borderRadius: '1.5rem'
        });

        if (result.isConfirmed) {
            try {
                await api.delete(`/schemes/master/${id}`);
                toast.success('Scheme deleted');
                fetchSchemes();
            } catch (error) {
                toast.error(error.response?.data?.error || 'Error deleting scheme');
            }
        }
    };

    return (
        <div className="p-6">
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">Scheme Master</h1>
                    <p className="text-slate-500">Define and manage monthly installment schemes</p>
                </div>
                <button
                    onClick={() => { resetForm(); setEditingScheme(null); setIsModalOpen(true); }}
                    className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-xl shadow-lg hover:shadow-xl transition-all"
                >
                    <FiPlus /> New Scheme
                </button>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                <table className="w-full text-left">
                    <thead className="bg-slate-50 border-b border-slate-100">
                        <tr>
                            <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase">Scheme Name</th>
                            <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase">Duration</th>
                            <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase">EMI (₹)</th>
                            <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase">Bonus Rule</th>
                            <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        <AnimatePresence mode='popLayout'>
                            {schemes.map((scheme, index) => (
                                <motion.tr
                                    key={scheme.id}
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, scale: 0.95 }}
                                    transition={{ delay: index * 0.05 }}
                                    className="hover:bg-slate-50 transition-colors group"
                                >
                                    <td className="px-6 py-4">
                                        <div className="font-bold text-slate-700">{scheme.name}</div>
                                        <div className="text-xs text-slate-500 truncate max-w-xs">{scheme.description}</div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="font-bold text-slate-700">{scheme.durationMonths} Months</div>
                                        <div className={`text-[10px] font-bold ${scheme.isActive ? 'text-green-500' : 'text-red-400'}`}>{scheme.isActive ? 'ACTIVE' : 'INACTIVE'}</div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="font-bold text-slate-700">₹{Number(scheme.emiAmount).toLocaleString()}</div>
                                        <div className={`text-[10px] font-bold uppercase ${scheme.emiType === 'MULTIPLIER' ? 'text-amber-600' : 'text-slate-400'}`}>
                                            {scheme.emiType} {scheme.emiType === 'MULTIPLIER' ? '(N × EMI)' : 'AMOUNT'}
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="font-bold text-primary">
                                            {scheme.bonusValue}% of Total
                                        </div>
                                        <div className="text-[10px] text-slate-400 font-bold uppercase">YEARLY BONUS</div>
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        <div className="flex justify-end gap-2 translate-x-4 opacity-0 group-hover:translate-x-0 group-hover:opacity-100 transition-all duration-300">
                                            <button onClick={() => handleEdit(scheme)} className="p-2 text-slate-400 hover:text-primary hover:bg-primary-light rounded-lg transition-all"><FiEdit2 /></button>
                                            <button onClick={() => handleDelete(scheme.id)} className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"><FiTrash2 /></button>
                                        </div>
                                    </td>
                                </motion.tr>
                            ))}
                        </AnimatePresence>
                    </tbody>
                </table>
            </div>

            <AnimatePresence>
                {isModalOpen && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => setIsModalOpen(false)}
                            className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
                        />
                        <motion.div
                            initial={{ opacity: 0, scale: 0.9, y: 20 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.9, y: 20 }}
                            className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-lg overflow-hidden relative z-10"
                        >
                            <div className="px-8 py-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                                <div>
                                    <h2 className="text-2xl font-black text-slate-800 tracking-tight">{editingScheme ? 'Edit Scheme' : 'New Scheme'}</h2>
                                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">Configuration Master</p>
                                </div>
                                <button onClick={() => setIsModalOpen(false)} className="w-10 h-10 flex items-center justify-center bg-white rounded-full shadow-sm text-slate-400 hover:text-slate-600 hover:shadow-md transition-all"><FiX size={20} /></button>
                            </div>
                            <form onSubmit={handleSubmit} className="p-8 space-y-6">
                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-xs font-black text-slate-400 uppercase tracking-wider mb-2 ml-1">Scheme Name</label>
                                        <input
                                            required
                                            type="text"
                                            value={formData.name}
                                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                            className="w-full px-5 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-primary/10 focus:border-primary/30 transition-all font-bold text-slate-700"
                                            placeholder="e.g. Suvarna Soubhagya"
                                        />
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-xs font-black text-slate-400 uppercase tracking-wider mb-2 ml-1">EMI Type</label>
                                            <SearchableSelect
                                                value={formData.emiType}
                                                onChange={(val) => setFormData({ ...formData, emiType: val })}
                                                options={[
                                                    { label: 'FIXED', value: 'FIXED' },
                                                    { label: 'FLEXIBLE', value: 'FLEXIBLE' },
                                                    { label: 'MULTIPLIER', value: 'MULTIPLIER' },
                                                ]}
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-black text-slate-400 uppercase tracking-wider mb-2 ml-1">Base EMI (₹)</label>
                                            <input
                                                required
                                                type="number"
                                                value={formData.emiAmount}
                                                onChange={(e) => setFormData({ ...formData, emiAmount: e.target.value })}
                                                className="w-full px-5 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-primary/10 font-bold text-slate-700"
                                            />
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-xs font-black text-slate-400 uppercase tracking-wider mb-2 ml-1">Duration</label>
                                            <div className="relative">
                                                <input
                                                    required
                                                    type="number"
                                                    value={formData.durationMonths}
                                                    onChange={(e) => setFormData({ ...formData, durationMonths: e.target.value })}
                                                    className="w-full px-5 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-primary/10 font-bold text-slate-700"
                                                />
                                                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-black text-slate-400 uppercase">Months</span>
                                            </div>
                                        </div>
                                        <div>
                                            <label className="block text-xs font-black text-slate-400 uppercase tracking-wider mb-2 ml-1 text-primary">Yearly Bonus</label>
                                            <div className="relative">
                                                <input
                                                    type="number"
                                                    step="0.01"
                                                    value={formData.bonusValue}
                                                    onChange={(e) => setFormData({ ...formData, bonusValue: e.target.value })}
                                                    className="w-full px-5 py-3 bg-primary/5 border border-primary/10 rounded-2xl focus:outline-none focus:ring-4 focus:ring-primary/10 font-bold text-primary"
                                                />
                                                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-black text-primary/50 uppercase">%</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center gap-6 p-4 bg-slate-50 rounded-2xl">
                                    <label className="flex items-center gap-3 cursor-pointer group">
                                        <div className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all ${formData.allowGoldWeight ? 'bg-primary border-primary' : 'bg-white border-slate-200 group-hover:border-primary/50'}`}>
                                            {formData.allowGoldWeight && <FiCheck className="text-white" />}
                                            <input type="checkbox" className="hidden" checked={formData.allowGoldWeight} onChange={(e) => setFormData({ ...formData, allowGoldWeight: e.target.checked })} />
                                        </div>
                                        <span className={`text-xs font-bold transition-colors ${formData.allowGoldWeight ? 'text-primary' : 'text-slate-500'}`}>Gold Based</span>
                                    </label>
                                    <label className="flex items-center gap-3 cursor-pointer group">
                                        <div className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all ${formData.isActive ? 'bg-green-500 border-green-500' : 'bg-white border-slate-200 group-hover:border-green-500/50'}`}>
                                            {formData.isActive && <FiCheck className="text-white" />}
                                            <input type="checkbox" className="hidden" checked={formData.isActive} onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })} />
                                        </div>
                                        <span className={`text-xs font-bold transition-colors ${formData.isActive ? 'text-green-600' : 'text-slate-500'}`}>Active</span>
                                    </label>
                                </div>

                                <div className="pt-4 flex gap-4">
                                    <button
                                        type="button"
                                        onClick={() => setIsModalOpen(false)}
                                        className="flex-1 py-4 bg-slate-100 text-slate-500 font-black rounded-2xl hover:bg-slate-200 transition-all uppercase text-xs tracking-widest"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        className="flex-[2] py-4 bg-primary text-white font-black rounded-2xl shadow-xl shadow-primary/30 hover:shadow-primary/40 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2 uppercase text-xs tracking-widest whitespace-nowrap"
                                    >
                                        <FiSave /> {editingScheme ? 'Update Scheme' : 'Launch Scheme'}
                                    </button>
                                </div>
                            </form>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
}
