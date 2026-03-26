import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { FiTrash2, FiPlus, FiX, FiCheckCircle, FiEdit2 } from 'react-icons/fi';
import { useTheme } from '@/context/ThemeContext';

export default function LeaveTypes() {
    const { theme } = useTheme();
    const [types, setTypes] = useState([]);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingType, setEditingType] = useState(null);
    const [form, setForm] = useState({ name: '', isPaid: true, monthlyLimit: 0, color: '#3B82F6' });
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchTypes();
    }, []);

    const fetchTypes = async () => {
        try {
            const res = await api.get('/hrms/leave-types');
            setTypes(res.data);
        } catch (err) { console.error(err); }
        finally { setLoading(false); }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            if (editingType) {
                await api.put(`/hrms/leave-types/${editingType.id}`, form);
                toast.success("Leave Type Updated");
            } else {
                await api.post('/hrms/leave-types', form);
                toast.success("Leave Type Created");
            }
            closeModal();
            fetchTypes();
        } catch (err) {
            toast.error(err.response?.data?.error || "Failed to save");
        }
    };

    const handleEdit = (type) => {
        setEditingType(type);
        setForm({
            name: type.name,
            isPaid: type.isPaid,
            monthlyLimit: type.monthlyLimit,
            color: type.color || '#3B82F6'
        });
        setIsModalOpen(true);
    };

    const closeModal = () => {
        setIsModalOpen(false);
        setEditingType(null);
        setForm({ name: '', isPaid: true, monthlyLimit: 0, color: '#3B82F6' });
    };

    const handleDelete = async (id) => {
        if (!confirm("Are you sure?")) return;
        try {
            await api.delete(`/hrms/leave-types/${id}`);
            toast.success("Deleted");
            fetchTypes();
        } catch (err) { toast.error("Failed to delete"); }
    };

    if (loading) return <div className="p-8">Loading...</div>;

    return (
        <div className="w-full px-4 sm:px-6 py-6 font-sans space-y-6 animate-in fade-in duration-500">
            <header className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-2xl font-black text-slate-800 tracking-tight">Leave Categories</h1>
                    <p className="text-slate-500 font-medium text-sm mt-0.5">Define leave types, limits and payment rules</p>
                </div>
                <button
                    onClick={() => {
                        setEditingType(null);
                        setForm({ name: '', isPaid: true, monthlyLimit: 0, color: '#3B82F6' });
                        setIsModalOpen(true);
                    }}
                    className="h-11 px-6 bg-primary text-white rounded-xl font-black text-xs uppercase tracking-widest shadow-lg shadow-primary/20 transition-all active:scale-95 flex items-center gap-2"
                >
                    <FiPlus /> Add New Category
                </button>
            </header>

            {/* List Table */}
            <div className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10">
                            <tr>
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Type Name</th>
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Payment Status</th>
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Monthly Limit</th>
                                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {types.map(t => (
                                <tr key={t.id} className="hover:bg-slate-50/50 transition-colors group">
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-4">
                                            <div className="w-8 h-8 rounded-lg shadow-sm border border-slate-200" style={{ backgroundColor: t.color || '#3B82F6' }}></div>
                                            <span className="text-sm font-black text-slate-800 uppercase italic tracking-tight">{t.name}</span>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 text-center">
                                        <span className={`inline-flex px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${t.isPaid ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' : 'bg-red-50 text-red-500 border border-red-100'}`}>
                                            {t.isPaid ? 'Paid Leave' : 'LOP / Unpaid'}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4">
                                        {t.monthlyLimit === 0 ? (
                                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest italic">No Limit</span>
                                        ) : (
                                            <span className="text-sm font-bold text-slate-600">{t.monthlyLimit} days / month</span>
                                        )}
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        <div className="flex justify-end items-center gap-1 opacity-0 group-hover:opacity-100 transition-all">
                                            <button
                                                onClick={() => handleEdit(t)}
                                                className="w-10 h-10 flex items-center justify-center rounded-xl hover:bg-white hover:shadow-md text-slate-400 hover:text-primary transition-all"
                                                title="Edit Category"
                                            >
                                                <FiEdit2 size={16} />
                                            </button>
                                            <button
                                                onClick={() => handleDelete(t.id)}
                                                className="w-10 h-10 flex items-center justify-center rounded-xl hover:bg-white hover:shadow-md text-slate-400 hover:text-red-500 transition-all"
                                                title="Delete Category"
                                            >
                                                <FiTrash2 size={16} />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                            {types.length === 0 && (
                                <tr>
                                    <td colSpan="4" className="px-6 py-20 text-center">
                                        <div className="flex flex-col items-center">
                                            <div className="w-16 h-16 bg-slate-50 rounded-3xl flex items-center justify-center text-slate-300 mb-4 border border-slate-100">
                                                <FiTrash2 size={24} />
                                            </div>
                                            <p className="text-slate-400 font-medium text-sm">No leave categories found</p>
                                        </div>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-300">
                    <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-300">
                        <div className="p-8 border-b border-slate-100 bg-slate-50/30">
                            <h3 className="text-xl font-black text-slate-800 tracking-tight uppercase italic">{editingType ? 'Edit Category' : 'New Leave Category'}</h3>
                            <p className="text-slate-400 text-[10px] font-black uppercase tracking-widest mt-1">Configure leave policies and limits</p>
                        </div>

                        <form onSubmit={handleSubmit} className="p-8 space-y-6">
                            <div>
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Category Name</label>
                                <input
                                    required
                                    autoFocus
                                    className="w-full h-12 px-4 bg-slate-50 border border-slate-200 rounded-2xl focus:bg-white focus:ring-4 focus:ring-primary/10 transition-all font-bold outline-none uppercase italic"
                                    placeholder="e.g. SICK LEAVE"
                                    value={form.name}
                                    onChange={e => setForm({ ...form, name: e.target.value })}
                                />
                            </div>

                            <div>
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Monthly Quota (Days)</label>
                                <input
                                    type="number"
                                    className="w-full h-12 px-4 bg-slate-50 border border-slate-200 rounded-2xl focus:bg-white focus:ring-4 focus:ring-primary/10 transition-all font-bold outline-none"
                                    min="0"
                                    placeholder="0 = Unlimited"
                                    value={form.monthlyLimit}
                                    onChange={e => setForm({ ...form, monthlyLimit: e.target.value })}
                                />
                                <p className="text-[10px] font-bold text-slate-400 mt-2 italic px-1">Set to 0 if there are no monthly restrictions.</p>
                            </div>

                            <div 
                                className="flex items-center justify-between p-4 rounded-2xl border-2 transition-all cursor-pointer select-none"
                                style={form.isPaid ? { backgroundColor: `${theme.primaryColor}08`, borderColor: theme.primaryColor } : { borderColor: '#f1f5f9' }}
                                onClick={() => setForm({ ...form, isPaid: !form.isPaid })}
                            >
                                <div>
                                    <p className="text-[10px] font-black text-slate-800 uppercase tracking-widest">Paid Leave Status</p>
                                    <p className="text-[10px] font-bold text-slate-400 mt-1 uppercase">{form.isPaid ? 'Salary is not deducted' : 'Full deduction applies'}</p>
                                </div>
                                <div className={`w-12 h-6 rounded-full relative transition-all ${form.isPaid ? 'bg-primary' : 'bg-slate-200'}`}>
                                    <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${form.isPaid ? 'left-7' : 'left-1'}`}></div>
                                </div>
                            </div>

                            <div>
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Color Coding</label>
                                <div className="flex items-center gap-4">
                                    <input
                                        type="color"
                                        className="h-12 w-24 rounded-2xl cursor-pointer border-none bg-transparent"
                                        value={form.color || '#3B82F6'}
                                        onChange={e => setForm({ ...form, color: e.target.value })}
                                    />
                                    <span className="text-xs font-black text-slate-400 font-mono uppercase tracking-widest">{form.color || '#3B82F6'}</span>
                                </div>
                            </div>

                            <div className="pt-2 flex gap-4">
                                <button
                                    type="button"
                                    onClick={closeModal}
                                    className="flex-1 h-12 rounded-2xl font-black text-[11px] uppercase tracking-widest text-slate-400 hover:bg-slate-50 transition-all active:scale-95"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="flex-1 h-12 bg-primary text-white rounded-2xl font-black text-[11px] uppercase tracking-widest shadow-lg shadow-primary/20 hover:-translate-y-0.5 active:scale-95 transition-all"
                                >
                                    {editingType ? 'Update Policy' : 'Save Category'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
