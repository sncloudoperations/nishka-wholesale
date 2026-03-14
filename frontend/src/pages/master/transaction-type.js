import { useState, useEffect, useRef } from 'react';
import api from '@/lib/api';
import { FiPlus, FiEdit2, FiTrash2, FiSearch, FiFileText, FiCheck, FiX, FiRefreshCw, FiMaximize2, FiMinimize2 } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { showDeleteConfirm, showSuccess, showError } from '@/utils/sweetAlert';
import { exportToExcel, exportToPDF } from '@/utils/exportUtils';
import SearchableSelect from '@/components/SearchableSelect';
import { useTheme } from '@/context/ThemeContext';
import { useFullScreen } from '@/hooks/useFullScreen';

export default function TransactionTypeMaster() {
    const { theme } = useTheme();
    const moduleRef = useRef(null);
    const { isModuleFullscreen, toggleFullScreen } = useFullScreen();
    const [transactionTypes, setTransactionTypes] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');

    // Modal State
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [formData, setFormData] = useState({
        name: '',
        linkedType: '',
        isActive: true
    });



    useEffect(() => {
        fetchTransactionTypes();
    }, []);

    const fetchTransactionTypes = async () => {
        try {
            setLoading(true);
            const res = await api.get('/transaction-types');
            setTransactionTypes(res.data);
        } catch (error) {
            console.error(error);
            toast.error('Failed to load transaction types');
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async (e) => {
        e.preventDefault();
        try {
            if (editingId) {
                await api.put(`/transaction-types/${editingId}`, formData);
                toast.success('Transaction Type updated successfully');
            } else {
                await api.post('/transaction-types', formData);
                toast.success('Transaction Type created successfully');
            }
            setIsModalOpen(false);
            resetForm();
            fetchTransactionTypes();
        } catch (error) {
            toast.error(error.response?.data?.error || 'Failed to save transaction type');
        }
    };

    const handleDelete = async (id) => {
        const result = await showDeleteConfirm();
        if (result.isConfirmed) {
            try {
                await api.delete(`/transaction-types/${id}`);
                showSuccess('Deleted!', 'Transaction Type deleted successfully');
                fetchTransactionTypes();
            } catch (error) {
                showError('Error!', error.response?.data?.error || 'Failed to delete transaction type');
            }
        }
    };

    const resetForm = () => {
        setEditingId(null);
        setFormData({ name: '', linkedType: '', isActive: true });
    };

    const openEdit = (item) => {
        setEditingId(item.id);
        setFormData({
            name: item.name,
            linkedType: item.linkedType,
            isActive: item.isActive
        });
        setIsModalOpen(true);
    };

    const filteredData = transactionTypes.filter(item =>
        item.name.toLowerCase().includes(search.toLowerCase()) ||
        item.linkedType.toLowerCase().includes(search.toLowerCase())
    );

    const toggleStatus = async (item) => {
        try {
            await api.put(`/transaction-types/${item.id}`, { ...item, isActive: !item.isActive });
            toast.success(`Transaction Type ${!item.isActive ? 'activated' : 'deactivated'}`);
            fetchTransactionTypes();
        } catch (error) {
            toast.error('Failed to update status');
        }
    };

    const linkedTypeOptions = [
        { value: 'Purchase', label: 'Purchase' },
        { value: 'Smith Reciepts', label: 'Smith Reciepts' }, // Typos as per user request
        { value: 'Branch Reciepts', label: 'Branch Reciepts' },
        { value: 'Sales', label: 'Sales' },
        { value: 'Others', label: 'Others' }
    ];

    return (
        <div ref={moduleRef} className={`flex flex-col bg-white overflow-hidden ${isModuleFullscreen ? 'h-screen p-6 overflow-auto' : 'h-[calc(100vh-245px)] p-4 sm:p-6 rounded-lg shadow-sm border border-gray-200'}`}>
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">Transaction Type Master</h1>
                    <p className="text-slate-500 text-sm">Manage Transaction Types & Links</p>
                </div>
                <div className="flex gap-3">
                    <button
                        onClick={() => { resetForm(); setIsModalOpen(true); }}
                        className="flex items-center gap-2 px-4 py-2.5 bg-primary text-white rounded-lg hover:bg-primary-dark transition-colors shadow-sm font-medium h-[42px] flex items-center"
                        style={{ backgroundColor: theme.primaryColor }}
                    >
                        <FiPlus /> Add New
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

            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col flex-1 min-h-0">
                {/* Toolbar */}
                <div className="p-4 border-b border-slate-100 flex flex-wrap gap-4 justify-between items-center bg-slate-50/50 shrink-0">
                    <div className="relative flex-1 max-w-md">
                        <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            placeholder="Search types..."
                            className="w-full pl-10 pr-4 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-primary/20"
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                        />
                    </div>
                    <div className="flex gap-2">
                        <button onClick={() => exportToExcel(filteredData, 'TransactionTypes')} className="px-4 py-2 border border-emerald-200 text-emerald-600 rounded-lg hover:bg-emerald-50 text-sm font-medium transition-colors">
                            Excel
                        </button>
                        <button onClick={() => exportToPDF(filteredData, 'Transaction Types', ['id', 'name', 'linkedType', 'isActive'])} className="px-4 py-2 border border-red-200 text-red-600 rounded-lg hover:bg-red-50 text-sm font-medium transition-colors">
                            PDF
                        </button>
                        <button onClick={fetchTransactionTypes} className="p-2 text-slate-400 hover:text-slate-600"><FiRefreshCw /></button>
                    </div>
                </div>

                {/* Table */}
                <div className="overflow-auto flex-1 custom-scrollbar">
                    <table className="w-full text-left text-sm border-collapse">
                        <thead className="sticky top-0 bg-white z-10 shadow-sm border-b border-slate-200">
                            <tr>
                                <th className="p-4 w-20">ID</th>
                                <th className="p-4">Transaction Type</th>
                                <th className="p-4">Linked Type</th>
                                <th className="p-4 text-center w-32">Status</th>
                                <th className="p-4 text-center w-32">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr><td colSpan="5" className="p-8 text-center text-slate-500">Loading...</td></tr>
                            ) : filteredData.length === 0 ? (
                                <tr><td colSpan="5" className="p-8 text-center text-slate-500">No records found</td></tr>
                            ) : (
                                filteredData.map(item => (
                                    <tr key={item.id} className="hover:bg-slate-50/80 transition-colors group">
                                        <td className="p-4 text-slate-500 font-mono">#{item.id}</td>
                                        <td className="p-4 font-medium text-slate-800">{item.name}</td>
                                        <td className="p-4">
                                            <span className="px-2 py-1 rounded-md bg-blue-50 text-blue-700 text-xs font-medium border border-blue-100">
                                                {item.linkedType}
                                            </span>
                                        </td>
                                        <td className="p-4 text-center">
                                            <button
                                                onClick={() => toggleStatus(item)}
                                                className={`badge px-3 py-1 rounded-full text-xs font-bold transition-all ${item.isActive ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}
                                            >
                                                {item.isActive ? 'Active' : 'Inactive'}
                                            </button>
                                        </td>
                                        <td className="p-4 flex justify-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                            <button onClick={() => openEdit(item)} className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors" title="Edit">
                                                <FiEdit2 />
                                            </button>
                                            <button onClick={() => handleDelete(item.id)} className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors" title="Delete">
                                                <FiTrash2 />
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Add/Edit Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={() => setIsModalOpen(false)}>
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200" onClick={e => e.stopPropagation()}>
                        <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                            <h3 className="text-lg font-bold text-slate-800">{editingId ? 'Edit Transaction Type' : 'New Transaction Type'}</h3>
                            <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600 transition-colors"><FiX size={20} /></button>
                        </div>

                        <form onSubmit={handleSave} className="p-6 space-y-4">
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-1">Transaction Type Name</label>
                                <input
                                    autoFocus
                                    required
                                    className="input w-full border-slate-200 focus:border-primary focus:ring-4 focus:ring-primary/10 transition-all font-medium"
                                    placeholder="e.g. Receipt For Jobwork"
                                    value={formData.name}
                                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-1">Linked Type</label>
                                <SearchableSelect
                                    options={linkedTypeOptions}
                                    value={formData.linkedType}
                                    onChange={val => setFormData({ ...formData, linkedType: val })}
                                    placeholder="Select Linked Type"
                                    className="w-full"
                                />
                            </div>

                            <div className="flex items-center gap-3 bg-slate-50 p-3 rounded-lg border border-slate-100">
                                <input
                                    type="checkbox"
                                    id="isActive"
                                    className="w-5 h-5 rounded border-slate-300 text-primary focus:ring-primary"
                                    checked={formData.isActive}
                                    onChange={e => setFormData({ ...formData, isActive: e.target.checked })}
                                />
                                <label htmlFor="isActive" className="text-sm font-medium text-slate-700 cursor-pointer select-none">
                                    Active Status
                                </label>
                            </div>

                            <div className="pt-4 flex gap-3">
                                <button type="button" onClick={() => setIsModalOpen(false)} className="btn btn-ghost flex-1 text-slate-500">Cancel</button>
                                <button type="submit" className="btn bg-primary hover:bg-primary-dark text-white flex-1 shadow-lg shadow-primary/30">
                                    {editingId ? 'Update Type' : 'Create Type'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}


        </div>
    );
}
