import { useState, useEffect, useRef } from 'react';
import { useFullScreen } from '@/hooks/useFullScreen';
import { useTheme } from '@/context/ThemeContext';
import api from '@/lib/api';
import {
    FiPlus, FiEdit2, FiTrash2, FiSearch, FiLayers,
    FiCheckCircle, FiXCircle, FiDownload, FiMaximize2, FiMinimize2
} from 'react-icons/fi';
import { toast } from 'react-toastify';

export default function PurchaseTypeMaster() {
    const { theme } = useTheme();
    const moduleRef = useRef(null);
    const { isModuleFullscreen, toggleFullScreen } = useFullScreen();
    const [purchaseTypes, setPurchaseTypes] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingType, setEditingType] = useState(null);

    const [formData, setFormData] = useState({
        name: '',
        documentNumber: '',
        prefix: '',
        isActive: true,
        weightTransaction: false
    });

    const fetchPurchaseTypes = async () => {
        try {
            const { data } = await api.get('/purchase-types');
            setPurchaseTypes(data);
        } catch (error) {
            toast.error('Failed to fetch purchase types');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchPurchaseTypes();
    }, []);

    const resetForm = () => {
        setFormData({
            name: '',
            documentNumber: '',
            prefix: '',
            isActive: true,
            weightTransaction: false
        });
        setEditingType(null);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        // Basic validation
        if (!formData.name) {
            return toast.error('Please enter a name');
        }

        try {
            if (editingType) {
                await api.put(`/purchase-types/${editingType.id}`, formData);
                toast.success('Purchase type updated successfully');
            } else {
                await api.post('/purchase-types', formData);
                toast.success('Purchase type created successfully');
            }
            setIsModalOpen(false);
            resetForm();
            fetchPurchaseTypes();
        } catch (error) {
            const errorMsg = error.response?.data?.error || 'Operation failed';
            toast.error(errorMsg);
        }
    };

    const handleEdit = (pt) => {
        setEditingType(pt);
        setFormData({
            name: pt.name,
            documentNumber: pt.documentNumber || '',
            prefix: pt.prefix || '',
            isActive: pt.isActive,
            weightTransaction: pt.weightTransaction || false
        });
        setIsModalOpen(true);
    };

    const handleDelete = async (id) => {
        if (!confirm('Are you sure you want to delete this purchase type?')) return;
        try {
            await api.delete(`/purchase-types/${id}`);
            toast.success('Purchase type deleted successfully');
            fetchPurchaseTypes();
        } catch (error) {
            toast.error('Failed to delete purchase type');
        }
    };

    const toggleActive = async (pt) => {
        try {
            await api.put(`/purchase-types/${pt.id}`, { ...pt, isActive: !pt.isActive });
            fetchPurchaseTypes();
            toast.success(`Purchase type ${!pt.isActive ? 'activated' : 'deactivated'}`);
        } catch (error) {
            toast.error('Failed to update status');
        }
    };

    const handleExport = () => {
        const csvContent = [
            ['ID', 'Purchase Type', 'Document', 'Prefix', 'Active', 'Weight Transaction'],
            ...filteredTypes.map(pt => [
                pt.id,
                pt.name,
                pt.documentNumber || 0,
                pt.prefix || '',
                pt.isActive ? 'YES' : 'NO',
                pt.weightTransaction ? 'YES' : 'NO'
            ])
        ].map(row => row.join(',')).join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'purchase-types.csv';
        a.click();
    };

    const filteredTypes = purchaseTypes.filter(pt =>
        pt.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (pt.prefix && pt.prefix.toLowerCase().includes(searchTerm.toLowerCase()))
    );

    return (
        <div ref={moduleRef} className={`flex flex-col bg-slate-50 overflow-hidden ${isModuleFullscreen ? 'h-screen p-6 overflow-auto' : 'h-[calc(100vh-245px)] p-4 sm:p-6 rounded-lg shadow-sm border border-gray-200'}`}>
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Purchase Type Master</h1>
                    <p className="text-slate-500 text-sm mt-1">{filteredTypes.length} types tracked</p>
                </div>
                <div className="flex gap-3 items-center">
                    <button
                        onClick={handleExport}
                        className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg font-semibold text-sm flex items-center gap-2 hover:bg-slate-50 transition-all h-[42px]"
                    >
                        <FiDownload size={16} /> Export CSV
                    </button>
                    <button
                        onClick={() => {
                            resetForm();
                            setIsModalOpen(true);
                        }}
                        className="bg-primary text-white px-5 py-2 rounded-lg font-semibold text-sm flex items-center gap-2 hover:bg-primary-dark transition-all shadow-sm h-[42px]"
                    >
                        <FiPlus size={16} /> Add New
                    </button>
                    <div className="w-px h-8 bg-slate-200 mx-2"></div>
                    <button
                        onClick={() => toggleFullScreen(moduleRef.current)}
                        className="p-2.5 bg-white border border-slate-200 text-slate-500 hover:text-primary hover:border-primary/30 rounded-xl transition-all shadow-sm group h-[42px] flex items-center"
                        title={isModuleFullscreen ? "Exit Module View" : "Module Focus View"}
                    >
                        {isModuleFullscreen ? <FiMinimize2 size={20} /> : <FiMaximize2 size={20} />}
                    </button>
                </div>
            </div>

            {/* Search Bar */}
            <div className="mb-4">
                <div className="relative max-w-md">
                    <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                    <input
                        type="text"
                        placeholder="Search purchase types..."
                        className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
            </div>

            {/* Data Table */}
            {loading ? (
                <div className="text-center py-12 text-slate-400 font-medium">Loading...</div>
            ) : (
                <div className="card shadow-md border border-slate-200 overflow-hidden flex-1">
                    <div className="table-container">
                        <table className="table-modern w-full">
                            <thead>
                                <tr className="bg-slate-50 text-left text-slate-600 uppercase text-xs font-bold tracking-wider">
                                    <th className="px-6 py-4">ID</th>
                                    <th className="px-6 py-4">Purchase Type</th>
                                    <th className="px-6 py-4 text-center">Document</th>
                                    <th className="px-6 py-4 text-center">Prefix</th>
                                    <th className="px-6 py-4 text-center">Active</th>
                                    <th className="px-6 py-4 text-center">Weight Tx</th>
                                    <th className="px-6 py-4 text-center">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filteredTypes.length === 0 ? (
                                    <tr>
                                        <td colSpan="6" className="text-center py-12 text-slate-400 font-medium italic">
                                            No purchase types found
                                        </td>
                                    </tr>
                                ) : (
                                    filteredTypes.map((pt) => (
                                        <tr key={pt.id} className="hover:bg-slate-50 transition-colors">
                                            <td className="px-6 py-4 font-mono text-slate-500 text-sm">
                                                {pt.id}
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="font-bold text-slate-800">{pt.name}</div>
                                            </td>
                                            <td className="px-6 py-4 text-center font-mono text-slate-600">
                                                {pt.documentNumber || 0}
                                            </td>
                                            <td className="px-6 py-4 text-center font-mono text-slate-600">
                                                {pt.prefix || '-'}
                                            </td>
                                            <td className="px-6 py-4 text-center">
                                                <button
                                                    onClick={() => toggleActive(pt)}
                                                    className={`text-2xl transition-all active:scale-90 ${pt.isActive ? 'text-blue-600' : 'text-slate-200'}`}
                                                    title={pt.isActive ? 'Deactivate' : 'Activate'}
                                                >
                                                    {pt.isActive ? <FiCheckCircle /> : <FiXCircle />}
                                                </button>
                                            </td>
                                            <td className="px-6 py-4 text-center">
                                                <div
                                                    className={`text-2xl transition-all ${pt.weightTransaction ? 'text-green-600' : 'text-slate-200'}`}
                                                    title={pt.weightTransaction ? 'Weight Transaction Enabled' : 'Weight Transaction Disabled'}
                                                >
                                                    {pt.weightTransaction ? <FiCheckCircle /> : <FiXCircle />}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-center">
                                                <div className="flex items-center justify-center gap-2">
                                                    <button
                                                        onClick={() => handleEdit(pt)}
                                                        className="p-1.5 text-blue-600 hover:bg-blue-50 rounded transition-colors"
                                                        title="Edit"
                                                    >
                                                        <FiEdit2 size={16} />
                                                    </button>
                                                    <button
                                                        onClick={() => handleDelete(pt.id)}
                                                        className="p-1.5 text-red-600 hover:bg-red-50 rounded transition-colors"
                                                        title="Delete"
                                                    >
                                                        <FiTrash2 size={16} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Add/Edit Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4 animate-in fade-in duration-200">
                    <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden animate-in zoom-in-95 duration-200">
                        <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                            <h2 className="text-xl font-bold text-slate-800 tracking-tight">
                                {editingType ? 'Edit Purchase Type' : 'New Purchase Type'}
                            </h2>
                            <button
                                onClick={() => { setIsModalOpen(false); resetForm(); }}
                                className="p-2 hover:bg-slate-200 rounded-full transition-colors"
                            >
                                <FiXCircle className="text-slate-400" size={24} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="p-6 space-y-5">
                            <div className="space-y-2">
                                <label className="text-xs font-black uppercase tracking-wider text-slate-400">
                                    Purchase Type Name *
                                </label>
                                <input
                                    required
                                    type="text"
                                    placeholder="e.g. Local Purchase"
                                    className="w-full px-4 py-3 border border-slate-200 rounded-xl text-base font-semibold focus:outline-none focus:ring-2 focus:ring-primary/20"
                                    value={formData.name}
                                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <label className="text-xs font-black uppercase tracking-wider text-slate-400">
                                        Document No.
                                    </label>
                                    <input
                                        type="number"
                                        placeholder="0"
                                        className="w-full px-4 py-3 border border-slate-200 rounded-xl text-base font-semibold focus:outline-none focus:ring-2 focus:ring-primary/20"
                                        value={formData.documentNumber}
                                        onChange={e => setFormData({ ...formData, documentNumber: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-xs font-black uppercase tracking-wider text-slate-400">
                                        Prefix
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="e.g. PUR"
                                        className="w-full px-4 py-3 border border-slate-200 rounded-xl text-base font-semibold focus:outline-none focus:ring-2 focus:ring-primary/20 uppercase"
                                        value={formData.prefix}
                                        onChange={e => setFormData({ ...formData, prefix: e.target.value.toUpperCase() })}
                                    />
                                </div>
                            </div>

                            {/* Weight Transaction Toggle */}
                            <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-100">
                                <div>
                                    <p className="text-sm font-bold text-slate-800">Weight Transaction</p>
                                    <p className="text-[10px] uppercase font-black tracking-widest text-slate-400 mt-0.5">
                                        Impacts Weight Ledger
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setFormData({ ...formData, weightTransaction: !formData.weightTransaction })}
                                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${formData.weightTransaction ? 'bg-green-500' : 'bg-slate-300'
                                        }`}
                                >
                                    <span
                                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${formData.weightTransaction ? 'translate-x-6' : 'translate-x-1'
                                            }`}
                                    />
                                </button>
                            </div>

                            <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-100">
                                <div>
                                    <p className="text-sm font-bold text-slate-800">Active Status</p>
                                    <p className="text-[10px] uppercase font-black tracking-widest text-slate-400 mt-0.5">
                                        Module Availability
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setFormData({ ...formData, isActive: !formData.isActive })}
                                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${formData.isActive ? 'bg-blue-500' : 'bg-slate-300'
                                        }`}
                                >
                                    <span
                                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${formData.isActive ? 'translate-x-6' : 'translate-x-1'
                                            }`}
                                    />
                                </button>
                            </div>

                            <div className="flex gap-3 pt-4">
                                <button
                                    type="button"
                                    onClick={() => { setIsModalOpen(false); resetForm(); }}
                                    className="flex-1 px-4 py-3 border border-slate-300 rounded-xl font-bold text-slate-600 hover:bg-slate-50 transition-all uppercase tracking-widest text-xs"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="flex-1 px-4 py-3 rounded-xl font-black text-white flex items-center justify-center gap-2 shadow-lg hover:-translate-y-0.5 transition-all active:scale-95 uppercase tracking-widest text-xs h-[48px]"
                                    style={{ backgroundColor: theme.primaryColor }}
                                >
                                    {editingType ? 'Update' : 'Save'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
