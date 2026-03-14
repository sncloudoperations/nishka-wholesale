import { useState, useEffect, useRef } from 'react';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { FiPlus, FiEdit2, FiTrash2, FiSearch, FiCheck, FiX, FiPercent, FiMaximize2, FiMinimize2 } from 'react-icons/fi';
import { useFullScreen } from '@/hooks/useFullScreen';
import { useTheme } from '@/context/ThemeContext';

export default function TDSMaster() {
    const { theme } = useTheme();
    const moduleRef = useRef(null);
    const { isModuleFullscreen, toggleFullScreen } = useFullScreen();
    const [tdsRules, setTdsRules] = useState([]);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [ledgers, setLedgers] = useState([]);
    const [formData, setFormData] = useState({
        sectionCode: '',
        description: '',
        thresholdSingle: '',
        thresholdAggregate: '',
        rateWithPan: '',
        rateWithoutPan: '',
        isActive: true,
        ledgerId: ''
    });
    const [editingId, setEditingId] = useState(null);

    useEffect(() => {
        fetchTDS();
        fetchLedgers();
    }, []);

    const fetchLedgers = async () => {
        try {
            const { data } = await api.get('/accounting/ledgers');
            setLedgers(data);
        } catch (err) {
            console.error('Failed to load ledgers', err);
        }
    };

    const fetchTDS = async () => {
        try {
            const { data } = await api.get('/tds');
            setTdsRules(data);
        } catch (err) {
            console.error(err);
            toast.error('Failed to load TDS rules');
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            const submissionData = {
                ...formData,
                thresholdSingle: parseFloat(formData.thresholdSingle) || 0,
                thresholdAggregate: parseFloat(formData.thresholdAggregate) || 0,
                rateWithPan: parseFloat(formData.rateWithPan) || 0,
                rateWithoutPan: parseFloat(formData.rateWithoutPan) || 0
            };

            if (editingId) {
                await api.put(`/tds/${editingId}`, submissionData);
                toast.success('TDS rule updated successfully');
            } else {
                await api.post('/tds', submissionData);
                toast.success('TDS rule created successfully');
            }
            setIsModalOpen(false);
            resetForm();
            fetchTDS();
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to save TDS rule');
        }
    };

    const handleEdit = (rule) => {
        setFormData({
            sectionCode: rule.sectionCode,
            description: rule.description || '',
            thresholdSingle: rule.thresholdSingle ? rule.thresholdSingle.toString() : '',
            thresholdAggregate: rule.thresholdAggregate ? rule.thresholdAggregate.toString() : '',
            rateWithPan: rule.rateWithPan.toString(),
            rateWithoutPan: rule.rateWithoutPan.toString(),
            isActive: rule.isActive,
            ledgerId: rule.ledgerId || ''
        });
        setEditingId(rule.id);
        setIsModalOpen(true);
    };

    const handleDelete = async (id) => {
        if (!confirm('Are you sure you want to delete this TDS rule?')) return;
        try {
            await api.delete(`/tds/${id}`);
            toast.success('TDS rule deleted successfully');
            fetchTDS();
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to delete TDS rule');
        }
    };

    const resetForm = () => {
        setFormData({
            sectionCode: '',
            description: '',
            thresholdSingle: '',
            thresholdAggregate: '',
            rateWithPan: '',
            rateWithoutPan: '',
            isActive: true,
            ledgerId: ''
        });
        setEditingId(null);
    };

    const filteredRules = tdsRules.filter(rule =>
        rule.sectionCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
        rule.description?.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <div ref={moduleRef} className={`flex flex-col bg-white overflow-hidden ${isModuleFullscreen ? 'h-screen p-6 overflow-auto' : 'h-[calc(100vh-245px)] p-4 sm:p-6 rounded-lg shadow-sm border border-gray-200'}`}>
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800 tracking-tight">TDS Master</h1>
                    <p className="text-slate-500 text-sm mt-1">{filteredRules.length} TDS rules configured</p>
                </div>
                <div className="flex gap-3">
                    <button
                        onClick={() => {
                            resetForm();
                            setIsModalOpen(true);
                        }}
                        className="bg-primary text-white px-5 py-2.5 rounded-lg font-semibold text-sm flex items-center gap-2 hover:bg-primary-dark transition-all shadow-sm h-[42px] flex items-center"
                        style={{ backgroundColor: theme.primaryColor }}
                    >
                        <FiPlus size={16} /> Add TDS Rule
                    </button>
                    <button
                        onClick={() => toggleFullScreen(moduleRef.current)}
                        className="p-2.5 bg-white border border-slate-200 text-slate-500 hover:text-primary hover:border-primary/30 rounded-xl transition-all shadow-sm group h-[42px] flex items-center"
                        title={isModuleFullscreen ? "Exit Module View" : "Module Focus View"}
                    >
                        {isModuleFullscreen ? <FiMinimize2 size={20} /> : <FiMaximize2 size={20} />}
                    </button>
                </div>
            </div>

            <div className="mb-4 shrink-0">
                <div className="relative max-w-md">
                    <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                    <input
                        type="text"
                        placeholder="Search by section or nature of payment..."
                        className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
            </div>

            <div className="flex-1 overflow-hidden flex flex-col bg-white rounded-xl shadow-sm border border-slate-200">
                {loading ? (
                    <div className="text-center py-12 text-slate-400">Loading...</div>
                ) : (
                    <div className="overflow-auto flex-1 custom-scrollbar">
                        <table className="w-full text-left border-collapse">
                            <thead className="sticky top-0 bg-white z-10 shadow-sm border-b border-slate-200">
                                <tr>
                                    <th style={{ width: '5%' }}>#</th>
                                    <th style={{ width: '10%' }}>Section</th>
                                    <th style={{ width: '25%' }}>Nature of Payment</th>
                                    <th style={{ width: '12%' }}>Single Limit</th>
                                    <th style={{ width: '12%' }}>Aggr. Limit</th>
                                    <th style={{ width: '10%' }}>Rate (PAN)</th>
                                    <th style={{ width: '10%' }}>Rate (No PAN)</th>
                                    <th className="text-center" style={{ width: '10%' }}>Status</th>
                                    <th className="text-center" style={{ width: '6%' }}>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredRules.length === 0 ? (
                                    <tr>
                                        <td colSpan="9" className="text-center py-8 text-slate-400">
                                            No TDS rules found
                                        </td>
                                    </tr>
                                ) : (
                                    filteredRules.map((rule, index) => (
                                        <tr key={rule.id}>
                                            <td className="text-slate-500">{index + 1}</td>
                                            <td className="font-bold text-slate-800 uppercase tracking-tight">{rule.sectionCode}</td>
                                            <td className="text-slate-600 text-sm">{rule.description || '-'}</td>
                                            <td className="font-mono text-slate-600">₹{parseFloat(rule.thresholdSingle || 0).toLocaleString()}</td>
                                            <td className="font-mono text-slate-600">₹{parseFloat(rule.thresholdAggregate || 0).toLocaleString()}</td>
                                            <td className="font-bold text-primary">{rule.rateWithPan}%</td>
                                            <td className="font-bold text-red-600">{rule.rateWithoutPan}%</td>
                                            <td className="text-center">
                                                <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-widest ${rule.isActive ? 'bg-primary-light/10 text-primary border border-primary-light/20' : 'bg-red-50 text-red-600 border border-red-100'}`}>
                                                    {rule.isActive ? 'Active' : 'Inactive'}
                                                </span>
                                            </td>
                                            <td className="text-center">
                                                <div className="flex items-center justify-center gap-1">
                                                    <button
                                                        onClick={() => handleEdit(rule)}
                                                        className="p-1.5 text-blue-600 hover:bg-blue-50 rounded transition-colors"
                                                        title="Edit"
                                                    >
                                                        <FiEdit2 size={14} />
                                                    </button>
                                                    <button
                                                        onClick={() => handleDelete(rule.id)}
                                                        className="p-1.5 text-red-600 hover:bg-red-50 rounded transition-colors"
                                                        title="Delete"
                                                    >
                                                        <FiTrash2 size={14} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {isModalOpen && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[110] p-4 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full animate-in fade-in zoom-in duration-200">
                        <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/30">
                            <h2 className="text-xl font-bold text-slate-800 tracking-tight">
                                {editingId ? 'Edit TDS Rule' : 'Add New TDS Rule'}
                            </h2>
                            <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-red-500 transition-colors">
                                <FiX size={24} />
                            </button>
                        </div>
                        <form onSubmit={handleSubmit} className="p-6 space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Section Code *</label>
                                    <input
                                        required
                                        type="text"
                                        placeholder="e.g. 194C"
                                        className="input w-full bg-slate-50 border-slate-100 focus:bg-white focus:ring-2 focus:ring-primary-light/30 transition-all py-2.5 text-sm uppercase font-bold"
                                        value={formData.sectionCode}
                                        onChange={e => setFormData({ ...formData, sectionCode: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Nature of Payment</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. Contractors"
                                        className="input w-full bg-slate-50 border-slate-100 focus:bg-white focus:ring-2 focus:ring-primary-light/30 transition-all py-2.5 text-sm"
                                        value={formData.description}
                                        onChange={e => setFormData({ ...formData, description: e.target.value })}
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Single Limit (₹)</label>
                                    <input
                                        type="number"
                                        placeholder="30000"
                                        className="input w-full bg-slate-50 border-slate-100 focus:bg-white focus:ring-2 focus:ring-primary-light/30 transition-all py-2.5 text-sm"
                                        value={formData.thresholdSingle}
                                        onChange={e => setFormData({ ...formData, thresholdSingle: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Aggr. Limit (₹)</label>
                                    <input
                                        type="number"
                                        placeholder="100000"
                                        className="input w-full bg-slate-50 border-slate-100 focus:bg-white focus:ring-2 focus:ring-primary-light/30 transition-all py-2.5 text-sm"
                                        value={formData.thresholdAggregate}
                                        onChange={e => setFormData({ ...formData, thresholdAggregate: e.target.value })}
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Rate with PAN (%)</label>
                                    <div className="relative">
                                        <input
                                            required
                                            type="number"
                                            step="0.01"
                                            placeholder="1.00"
                                            className="input w-full bg-slate-50 border-slate-100 focus:bg-white focus:ring-2 focus:ring-primary-light/30 transition-all py-2.5 text-sm pr-8"
                                            value={formData.rateWithPan}
                                            onChange={e => setFormData({ ...formData, rateWithPan: e.target.value })}
                                        />
                                        <FiPercent className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Rate without PAN (%)</label>
                                    <div className="relative">
                                        <input
                                            required
                                            type="number"
                                            step="0.01"
                                            placeholder="20.00"
                                            className="input w-full bg-slate-50 border-slate-100 focus:bg-white focus:ring-2 focus:ring-primary-light/30 transition-all py-2.5 text-sm pr-8"
                                            value={formData.rateWithoutPan}
                                            onChange={e => setFormData({ ...formData, rateWithoutPan: e.target.value })}
                                        />
                                        <FiPercent className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                                    </div>
                                </div>
                            </div>

                            <div>
                                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Posting Ledger (e.g. TDS Payable)</label>
                                <select
                                    className="input w-full bg-slate-50 border-slate-100 focus:bg-white focus:ring-2 focus:ring-primary-light/30 transition-all py-2.5 text-sm"
                                    value={formData.ledgerId}
                                    onChange={e => setFormData({ ...formData, ledgerId: e.target.value })}
                                >
                                    <option value="">Select Ledger (Default: TDS Payable)</option>
                                    {ledgers.map(l => (
                                        <option key={l.id} value={l.id}>{l.name} ({l.group?.name})</option>
                                    ))}
                                </select>
                                <p className="text-[10px] text-slate-400 mt-1 italic">TDS amounts will be credited to this ledger during purchase entry.</p>
                            </div>

                            <div className="flex items-center gap-2 pt-2">
                                <input
                                    type="checkbox"
                                    id="isActive"
                                    className="w-4 h-4 text-primary rounded border-slate-300 focus:ring-primary"
                                    checked={formData.isActive}
                                    onChange={e => setFormData({ ...formData, isActive: e.target.checked })}
                                />
                                <label htmlFor="isActive" className="text-sm font-medium text-slate-700 cursor-pointer">Set as Active</label>
                            </div>

                            <div className="flex gap-3 pt-6">
                                <button
                                    type="button"
                                    onClick={() => setIsModalOpen(false)}
                                    className="flex-1 px-4 py-2.5 border border-slate-200 rounded-xl font-bold text-[10px] uppercase tracking-widest text-slate-400 hover:text-slate-600 hover:bg-slate-50 transition-all"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="flex-1 px-4 py-2.5 bg-slate-900 text-white rounded-xl font-bold text-[10px] uppercase tracking-widest hover:bg-black hover:shadow-lg active:scale-95 transition-all"
                                >
                                    {editingId ? 'Update Rule' : 'Create Rule'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
