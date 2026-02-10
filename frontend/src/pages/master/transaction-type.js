import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { FiPlus, FiEdit2, FiTrash2, FiSearch, FiFileText, FiCheck, FiX, FiRefreshCw } from 'react-icons/fi';
import { toast } from 'react-toastify';
import ConfirmationModal from '@/components/ConfirmationModal';
import { exportToExcel, exportToPDF } from '@/utils/exportUtils';
import SearchableSelect from '@/components/SearchableSelect';

export default function TransactionTypeMaster() {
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

    // Delete Modal
    const [deleteModalOpen, setDeleteModalOpen] = useState(false);
    const [deleteId, setDeleteId] = useState(null);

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

    const handleDelete = async () => {
        try {
            await api.delete(`/transaction-types/${deleteId}`);
            toast.success('Transaction Type deleted successfully');
            setDeleteModalOpen(false);
            fetchTransactionTypes();
        } catch (error) {
            toast.error(error.response?.data?.error || 'Failed to delete transaction type');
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
        <div className="p-6">
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">Transaction Type Master</h1>
                    <p className="text-slate-500 text-sm">Manage Transaction Types & Links</p>
                </div>
                <div className="flex gap-2">
                    <button onClick={() => { resetForm(); setIsModalOpen(true); }} className="btn bg-primary hover:bg-primary-dark text-white gap-2">
                        <FiPlus /> Add New
                    </button>
                </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                {/* Toolbar */}
                <div className="p-4 border-b border-slate-100 flex flex-wrap gap-4 justify-between items-center bg-slate-50/50">
                    <div className="relative flex-1 max-w-md">
                        <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            placeholder="Search types..."
                            className="input pl-10 w-full bg-white"
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                        />
                    </div>
                    <div className="flex gap-2">
                        <button onClick={() => exportToExcel(filteredData, 'TransactionTypes')} className="btn btn-outline gap-2 text-emerald-600 border-emerald-200 hover:bg-emerald-50">
                            Excel
                        </button>
                        <button onClick={() => exportToPDF(filteredData, 'Transaction Types', ['id', 'name', 'linkedType', 'isActive'])} className="btn btn-outline gap-2 text-red-600 border-red-200 hover:bg-red-50">
                            PDF
                        </button>
                        <button onClick={fetchTransactionTypes} className="btn btn-ghost text-slate-500"><FiRefreshCw /></button>
                    </div>
                </div>

                {/* Table */}
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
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
                                            <button onClick={() => { setDeleteId(item.id); setDeleteModalOpen(true); }} className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors" title="Delete">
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
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={() => setIsModalOpen(false)}>
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden" onClick={e => e.stopPropagation()}>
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

            <ConfirmationModal
                isOpen={deleteModalOpen}
                onClose={() => setDeleteModalOpen(false)}
                onConfirm={handleDelete}
                title="Delete Transaction Type?"
                message="Are you sure you want to delete this transaction type? This action cannot be undone."
            />
        </div>
    );
}
