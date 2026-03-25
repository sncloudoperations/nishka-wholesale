import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { showDeleteConfirm } from '@/utils/sweetAlert';
import { FiPlus, FiEdit2, FiTrash2, FiMove, FiCheck, FiX } from 'react-icons/fi';
import { useTheme } from '@/context/ThemeContext';

export default function CRMStages() {
    const [stages, setStages] = useState([]);
    const [loading, setLoading] = useState(true);
    const { theme } = useTheme();
    const [showModal, setShowModal] = useState(false);
    const [form, setForm] = useState({ name: '', color: 'bg-blue-500', order: 0, isActive: true });
    const [editingId, setEditingId] = useState(null);

    const colors = [
        { name: 'Blue', class: 'bg-blue-500' },
        { name: 'Indigo', class: 'bg-indigo-500' },
        { name: 'Purple', class: 'bg-purple-500' },
        { name: 'Pink', class: 'bg-pink-500' },
        { name: 'Red', class: 'bg-red-500' },
        { name: 'Orange', class: 'bg-orange-500' },
        { name: 'Amber', class: 'bg-amber-500' },
        { name: 'Yellow', class: 'bg-yellow-500' },
        { name: 'Green', class: 'bg-green-500' },
        { name: 'Emerald', class: 'bg-emerald-500' },
        { name: 'Teal', class: 'bg-teal-500' },
        { name: 'Cyan', class: 'bg-cyan-500' },
        { name: 'Slate', class: 'bg-slate-500' },
    ];

    useEffect(() => {
        fetchStages();
    }, []);

    const fetchStages = async () => {
        try {
            const res = await api.get('/crm/stages');
            setStages(res.data);
        } catch (err) {
            console.error(err);
            toast.error("Failed to fetch stages");
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            if (editingId) {
                await api.put(`/crm/stages/${editingId}`, form);
                toast.success("Stage updated");
            } else {
                await api.post('/crm/stages', form);
                toast.success("Stage created");
            }
            setShowModal(false);
            setEditingId(null);
            setForm({ name: '', color: 'bg-blue-500', order: 0, isActive: true });
            fetchStages();
        } catch (err) {
            toast.error(err.response?.data?.error || "Failed to save stage");
        }
    };

    const handleEdit = (stage) => {
        setForm({
            name: stage.name,
            color: stage.color,
            order: stage.order,
            isActive: stage.isActive
        });
        setEditingId(stage.id);
        setShowModal(true);
    };

    const handleDelete = async (id) => {
        const result = await showDeleteConfirm();
        if (result.isConfirmed) {
            try {
                await api.delete(`/crm/stages/${id}`);
                toast.success("Stage deleted");
                fetchStages();
            } catch (err) {
                toast.error(err.response?.data?.error || "Failed to delete stage");
            }
        }
    };

    return (
        <div className="p-8 w-full mx-auto min-h-screen" style={{ backgroundColor: 'var(--background)' }}>
            <div className="flex justify-between items-center mb-8">
                <div>
                    <h1 className="text-3xl font-black tracking-tight" style={{ color: 'var(--text-primary)' }}>CRM Stage Master</h1>
                    <p className="mt-1 font-medium" style={{ color: 'var(--text-secondary)' }}>Manage your sales pipeline stages</p>
                </div>
                <button
                    onClick={() => {
                        setEditingId(null);
                        setForm({ name: '', color: 'bg-blue-500', order: stages.length, isActive: true });
                        setShowModal(true);
                    }}
                    className="flex items-center gap-2 text-white px-5 py-3 rounded-xl font-bold transition shadow-lg active:scale-95 border-none"
                    style={{ backgroundColor: 'var(--primary)', boxShadow: `0 10px 15px -3px var(--primary-light)` }}
                >
                    <FiPlus /> Add Stage
                </button>
            </div>

            <div className="rounded-3xl shadow-sm border overflow-hidden" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                <table className="w-full text-sm text-left">
                    <thead className="font-bold border-b uppercase tracking-wider text-xs" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
                        <tr>
                            <th className="px-6 py-5 w-20 text-center">Order</th>
                            <th className="px-6 py-5">Stage Name</th>
                            <th className="px-6 py-5">Color Identifier</th>
                            <th className="px-6 py-5">Status</th>
                            <th className="px-6 py-5 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y" style={{ divideColor: 'var(--border)' }}>
                        {stages.map((stage, idx) => (
                            <tr key={stage.id} className="transition-colors group hover:opacity-80">
                                <td className="px-6 py-4 text-center">
                                    <span className="font-mono font-bold" style={{ color: 'var(--text-secondary)', opacity: 0.5 }}>#{stage.order}</span>
                                </td>
                                <td className="px-6 py-4">
                                    <p className="font-bold text-base" style={{ color: 'var(--text-primary)' }}>{stage.name}</p>
                                </td>
                                <td className="px-6 py-4">
                                    <div className="flex items-center gap-3">
                                        <div className={`w-4 h-4 rounded-full ${stage.color} shadow-sm border border-white`}></div>
                                        <span className="font-medium uppercase text-[10px] tracking-widest" style={{ color: 'var(--text-secondary)' }}>{stage.color.replace('bg-', '')}</span>
                                    </div>
                                </td>
                                <td className="px-6 py-4">
                                    {stage.isActive ? (
                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 w-fit" style={{ backgroundColor: 'var(--success-light)', color: 'var(--success)' }}>
                                            <FiCheck /> Active
                                        </span>
                                    ) : (
                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 w-fit" style={{ backgroundColor: 'var(--background)', color: 'var(--text-secondary)' }}>
                                            <FiX /> Inactive
                                        </span>
                                    )}
                                </td>
                                <td className="px-6 py-4 text-right">
                                    <div className="flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <button onClick={() => handleEdit(stage)} className="p-2 transition-colors rounded-lg" style={{ color: 'var(--text-secondary)' }} onMouseEnter={e => e.currentTarget.style.color = 'var(--primary)'} onMouseLeave={e => e.currentTarget.style.color = 'var(--text-secondary)'}><FiEdit2 /></button>
                                        <button onClick={() => handleDelete(stage.id)} className="p-2 transition-colors rounded-lg" style={{ color: 'var(--text-secondary)' }} onMouseEnter={e => e.currentTarget.style.color = 'var(--danger)'} onMouseLeave={e => e.currentTarget.style.color = 'var(--text-secondary)'}><FiTrash2 /></button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                        {stages.length === 0 && !loading && (
                            <tr><td colSpan="5" className="p-12 text-center font-medium" style={{ color: 'var(--text-secondary)' }}>No stages configured. Add your first stage to start managing your pipeline.</td></tr>
                        )}
                        {loading && (
                            <tr><td colSpan="5" className="p-12 text-center font-medium animate-pulse" style={{ color: 'var(--text-secondary)' }}>Loading stages...</td></tr>
                        )}
                    </tbody>
                </table>
            </div>

            {showModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-md">
                    <div className="rounded-3xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200 border" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                        <div className="p-6 border-b flex justify-between items-center" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                            <h2 className="text-xl font-black" style={{ color: 'var(--text-primary)' }}>{editingId ? 'Edit Stage' : 'New Stage'}</h2>
                            <button onClick={() => setShowModal(false)} className="w-8 h-8 rounded-full flex items-center justify-center transition-colors border" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>✕</button>
                        </div>
                        <form onSubmit={handleSubmit} className="p-8 space-y-6">
                            <div>
                                <label className="block text-xs font-bold uppercase mb-2 ml-1" style={{ color: 'var(--text-secondary)' }}>Stage Name</label>
                                <input required className="input w-full border-none focus:ring-4 transition-all font-bold" style={{ backgroundColor: 'var(--background)', color: 'var(--text-primary)', '--tw-ring-color': 'var(--primary-light)' }} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. Negotiation" />
                            </div>

                            <div>
                                <label className="block text-xs font-bold uppercase mb-3 ml-1" style={{ color: 'var(--text-secondary)' }}>Pipeline Theme Color</label>
                                <div className="grid grid-cols-7 gap-3">
                                    {colors.map((c) => (
                                        <button
                                            key={c.class}
                                            type="button"
                                            onClick={() => setForm({ ...form, color: c.class })}
                                            className={`w-9 h-9 rounded-xl transition-all ${c.class} ${form.color === c.class ? 'ring-4 ring-offset-2 ring-slate-800 scale-110 shadow-lg' : 'hover:scale-105 opacity-80 hover:opacity-100'}`}
                                            title={c.name}
                                        ></button>
                                    ))}
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-6">
                                <div>
                                    <label className="block text-xs font-bold uppercase mb-2 ml-1" style={{ color: 'var(--text-secondary)' }}>Display Order</label>
                                    <input type="number" required className="input w-full border-none font-bold" style={{ backgroundColor: 'var(--background)', color: 'var(--text-primary)' }} value={form.order} onChange={e => setForm({ ...form, order: e.target.value })} />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold uppercase mb-2 ml-1" style={{ color: 'var(--text-secondary)' }}>Visible in CRM</label>
                                    <div className="flex items-center gap-3 mt-2">
                                        <button
                                            type="button"
                                            onClick={() => setForm({ ...form, isActive: !form.isActive })}
                                            className="relative inline-flex h-6 w-11 items-center rounded-full transition-colors"
                                            style={{ backgroundColor: form.isActive ? 'var(--primary)' : 'var(--border)' }}
                                        >
                                            <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${form.isActive ? 'translate-x-6' : 'translate-x-1'}`} />
                                        </button>
                                        <span className="text-sm font-bold" style={{ color: 'var(--text-secondary)' }}>{form.isActive ? 'Online' : 'Hidden'}</span>
                                    </div>
                                </div>
                            </div>

                             <div className="pt-4 flex gap-3">
                                <button type="submit" className="flex-1 text-white py-4 rounded-2xl font-black text-lg transition shadow-xl active:scale-[0.98] border-none" style={{ backgroundColor: 'var(--primary)', boxShadow: `0 20px 25px -5px var(--primary-light)` }}>
                                    {editingId ? 'Update Stage' : 'Create Stage'}
                                </button>
                                <button type="button" onClick={() => setShowModal(false)} className="px-6 py-4 rounded-2xl font-bold transition border-none" style={{ backgroundColor: 'var(--background)', color: 'var(--text-secondary)' }}>
                                    Exit
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

        </div>
    );
}
