import { useState, useEffect, useRef } from 'react';
import { useFullScreen } from '@/hooks/useFullScreen';
import { useTheme } from '@/context/ThemeContext';
import api from '@/lib/api';
import { showDeleteConfirm } from '@/utils/sweetAlert';
import { FiPlus, FiEdit, FiTrash2, FiSearch, FiDollarSign, FiPercent, FiHash, FiMaximize2, FiMinimize2 } from 'react-icons/fi';
import { toast } from 'react-toastify';

export default function OtherChargesMaster() {
    const { theme } = useTheme();
    const moduleRef = useRef(null);
    const { isModuleFullscreen, toggleFullScreen } = useFullScreen();
    const [charges, setCharges] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [showModal, setShowModal] = useState(false);
    const [ledgers, setLedgers] = useState([]);
    const [editingCharge, setEditingCharge] = useState(null);
    const [formData, setFormData] = useState({
        name: '',
        hsnCode: '',
        gstPercent: '',
        defaultRate: '',
        isActive: true,
        ledgerId: ''
    });

    const fetchCharges = async () => {
        try {
            const { data } = await api.get('/other-charges');
            setCharges(data);
            const ledgerRes = await api.get('/accounting/ledgers');
            setLedgers(ledgerRes.data);
        } catch (error) {
            toast.error('Failed to fetch master data');
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchCharges();
    }, []);

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            if (editingCharge) {
                await api.put(`/other-charges/${editingCharge.id}`, formData);
                toast.success('Other charge updated successfully');
            } else {
                await api.post('/other-charges', formData);
                toast.success('Other charge created successfully');
            }
            setShowModal(false);
            resetForm();
            fetchCharges();
        } catch (error) {
            const msg = error.response?.data?.message || error.response?.data?.error || 'Operation failed';
            toast.error(msg);
        }
    };

    const handleDelete = async (id) => {
        const result = await showDeleteConfirm('Delete Charge', 'Are you sure you want to delete this charge type?');
        if (!result.isConfirmed) return;

        try {
            await api.delete(`/other-charges/${id}`);
            toast.success('Charge deleted successfully');
            fetchCharges();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to delete charge');
        }
    };

    const resetForm = () => {
        setFormData({
            name: '',
            hsnCode: '',
            gstPercent: '',
            defaultRate: '',
            isActive: true
        });
        setEditingCharge(null);
    };

    const openModal = (charge = null) => {
        if (charge) {
            setEditingCharge(charge);
            setFormData({
                name: charge.name,
                hsnCode: charge.hsnCode || '',
                gstPercent: charge.gstPercent.toString(),
                defaultRate: charge.defaultRate.toString(),
                isActive: charge.isActive
            });
        } else {
            resetForm();
        }
        setShowModal(true);
    };

    const filteredCharges = charges.filter(c =>
        c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (c.hsnCode && c.hsnCode.includes(searchTerm))
    );

    return (
        <div ref={moduleRef} className={`flex flex-col bg-slate-50 overflow-hidden ${isModuleFullscreen ? 'h-screen p-6 overflow-auto' : 'h-[calc(100vh-245px)] p-4 sm:p-6 rounded-lg shadow-sm border border-gray-200'}`}>
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Other Charges Master</h1>
                    <p className="text-slate-500 text-sm mt-1">{filteredCharges.length} types tracked</p>
                </div>
                <div className="flex gap-3 items-center">
                    <button onClick={() => openModal()} className="btn btn-primary shadow-lg shadow-primary/20">
                        <FiPlus className="text-lg" /> Add Other Charge
                    </button>
                    <div className="w-px h-8 bg-slate-200 mx-2"></div>
                    <button
                        onClick={() => toggleFullScreen(moduleRef.current)}
                        className="p-2.5 bg-white border border-slate-200 text-slate-500 hover:text-primary hover:border-primary/30 rounded-xl transition-all shadow-sm group"
                        title={isModuleFullscreen ? "Exit Module View" : "Module Focus View"}
                    >
                        {isModuleFullscreen ? <FiMinimize2 size={20} /> : <FiMaximize2 size={20} />}
                    </button>
                </div>
            </div>

            <div className="card mb-6 p-4">
                <div className="flex items-center gap-2 bg-slate-50 px-4 py-3 rounded-xl border border-slate-100">
                    <FiSearch className="text-slate-400" />
                    <input
                        type="text"
                        placeholder="Search by name or HSN/SAC code..."
                        className="flex-1 bg-transparent text-sm focus:outline-none text-slate-700 font-medium"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
            </div>

            <div className="card overflow-hidden">
                <table className="table-modern">
                    <thead>
                        <tr>
                            <th>Charge Name</th>
                            <th>GST %</th>
                            <th>Default Rate</th>
                            <th>HSN / SAC Code</th>
                            <th>Status</th>
                            <th className="text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr><td colSpan="6" className="text-center py-12">
                                <div className="flex flex-col items-center gap-2">
                                    <div className="loading loading-spinner text-primary"></div>
                                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Loading Records...</p>
                                </div>
                            </td></tr>
                        ) : filteredCharges.length === 0 ? (
                            <tr><td colSpan="6" className="text-center py-12 text-slate-400 italic">No charges found.</td></tr>
                        ) : (
                            filteredCharges.map((charge) => (
                                <tr key={charge.id} className="hover:bg-slate-50/50 transition-colors">
                                    <td className="font-bold text-slate-800">
                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center text-indigo-500 border border-indigo-100/50">
                                                <FiDollarSign />
                                            </div>
                                            {charge.name}
                                        </div>
                                    </td>
                                    <td>
                                        <span className="font-bold text-slate-600 flex items-center gap-1">
                                            <FiPercent size={12} className="text-slate-300" /> {parseFloat(charge.gstPercent).toFixed(2)}%
                                        </span>
                                    </td>
                                    <td>
                                        <span className="font-bold text-slate-600">
                                            ₹{parseFloat(charge.defaultRate).toLocaleString()}
                                        </span>
                                    </td>
                                    <td>
                                        <span className="font-mono text-xs bg-slate-100 text-slate-500 px-2 py-1 rounded">
                                            {charge.hsnCode || 'N/A'}
                                        </span>
                                    </td>
                                    <td>
                                        <span className={`badge ${charge.isActive ? 'badge-success' : 'badge-ghost text-slate-400'}`}>
                                            {charge.isActive ? 'Active' : 'Inactive'}
                                        </span>
                                    </td>
                                    <td className="text-right">
                                        <div className="flex justify-end gap-2">
                                            <button onClick={() => openModal(charge)} className="p-2 hover:bg-slate-100 rounded-lg text-slate-600 transition-colors">
                                                <FiEdit />
                                            </button>
                                            <button onClick={() => handleDelete(charge.id)} className="p-2 hover:bg-red-50 rounded-lg text-red-500 transition-colors">
                                                <FiTrash2 />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            {showModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg border border-slate-100 overflow-hidden">
                        <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                            <div>
                                <h3 className="font-black text-xl text-slate-800 tracking-tight">
                                    {editingCharge ? 'Edit Charge Detail' : 'Add Other Charge'}
                                </h3>
                                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-1">Master Records Management</p>
                            </div>
                            <button onClick={() => setShowModal(false)} className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-slate-200 text-slate-400 transition-colors">&times;</button>
                        </div>
                        <form onSubmit={handleSubmit} className="p-8">
                            <div className="space-y-6">
                                <div>
                                    <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Charge Name <span className="text-red-500">*</span></label>
                                    <div className="relative">
                                        <FiPlus className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300" />
                                        <input
                                            autoFocus
                                            required
                                            type="text"
                                            className="input w-full pl-11 h-12 bg-slate-50 border-slate-100 focus:bg-white transition-all font-bold text-slate-700"
                                            placeholder="e.g. Labour Charges, Certification"
                                            value={formData.name}
                                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-6">
                                    <div>
                                        <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">GST Percentage</label>
                                        <div className="relative">
                                            <FiPercent className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300" />
                                            <input
                                                type="number"
                                                step="0.01"
                                                className="input w-full pl-11 h-12 bg-slate-50 border-slate-100 focus:bg-white transition-all font-bold text-slate-700 text-right pr-6"
                                                placeholder="0.00"
                                                value={formData.gstPercent}
                                                onChange={(e) => setFormData({ ...formData, gstPercent: e.target.value })}
                                            />
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Default Rate</label>
                                        <div className="relative">
                                            <FiDollarSign className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300" />
                                            <input
                                                type="number"
                                                step="0.01"
                                                className="input w-full pl-11 h-12 bg-slate-50 border-slate-100 focus:bg-white transition-all font-bold text-slate-700 text-right pr-6"
                                                placeholder="0.00"
                                                value={formData.defaultRate}
                                                onChange={(e) => setFormData({ ...formData, defaultRate: e.target.value })}
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">HSN / SAC Code</label>
                                    <div className="relative">
                                        <FiHash className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300" />
                                        <input
                                            type="text"
                                            className="input w-full pl-11 h-12 bg-slate-50 border-slate-100 focus:bg-white transition-all font-bold text-slate-700"
                                            placeholder="e.g. 998892"
                                            value={formData.hsnCode}
                                            onChange={(e) => setFormData({ ...formData, hsnCode: e.target.value })}
                                        />
                                    </div>
                                </div>

                                <div className="flex items-center gap-3 bg-slate-50 p-4 rounded-xl border border-slate-100">
                                    <input
                                        type="checkbox"
                                        id="isActive"
                                        className="checkbox checkbox-primary"
                                        checked={formData.isActive}
                                        onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                                    />
                                    <label htmlFor="isActive" className="text-xs font-bold text-slate-600 cursor-pointer uppercase tracking-wider">Is Active / Show in Lists</label>
                                </div>
                            </div>

                            <div className="flex justify-end gap-3 pt-8 mt-4 border-t border-slate-50">
                                <button type="button" onClick={() => setShowModal(false)} className="btn btn-secondary h-12 px-8 uppercase font-black text-[10px] tracking-widest">Cancel</button>
                                <button type="submit" className="btn btn-primary h-12 px-8 uppercase font-black text-[10px] tracking-widest shadow-lg shadow-primary/30">
                                    {editingCharge ? 'Update Detail' : 'Create Charge'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
