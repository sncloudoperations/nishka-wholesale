import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { FiPlus, FiEdit2, FiTrash2, FiSearch, FiDownload, FiUpload } from 'react-icons/fi';

export default function ChartOfAccounts() {
    const [ledgers, setLedgers] = useState([]);
    const [groups, setGroups] = useState([]);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [branches, setBranches] = useState([]);
    const [formData, setFormData] = useState({
        name: '',
        groupId: '',
        openingBalance: '0',
        balanceType: 'DEBIT',
        description: '',
        branchBalances: [] // [{ branchId, openingBalance, balanceType }]
    });
    const [editingId, setEditingId] = useState(null);

    // Group Modal State
    const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);
    const [groupFormData, setGroupFormData] = useState({
        name: '',
        groupType: 'ASSETS',
        parentId: ''
    });

    // Parent Group Modal State
    const [isParentModalOpen, setIsParentModalOpen] = useState(false);
    const [parentFormData, setParentFormData] = useState({
        name: '',
        groupType: 'ASSETS',
        parentId: ''
    });

    useEffect(() => {
        fetchData();
        fetchBranches();
    }, []);

    const fetchBranches = async () => {
        try {
            const res = await api.get('/branches');
            setBranches(res.data);
        } catch (err) {
            console.error('Failed to fetch branches', err);
        }
    };

    // ... (rest of fetchData)



    const handleParentSubmit = async (e) => {
        e.preventDefault();
        try {
            const res = await api.post('/accounting/groups', parentFormData);
            toast.success('Parent Group created successfully');

            // Update local groups state immediately and select the new parent
            setGroups(prev => [...prev, res.data]);
            setGroupFormData(prev => ({ ...prev, parentId: res.data.id }));

            setIsParentModalOpen(false);
            setParentFormData({ name: '', groupType: 'ASSETS', parentId: '' });
            // We don't strictly need fetchData here since we updated locally, but good for sync
            fetchData();
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to create parent group');
        }
    };

    const fetchData = async () => {
        try {
            const [ledgersRes, groupsRes] = await Promise.all([
                api.get('/accounting/ledgers'),
                api.get('/accounting/groups')
            ]);
            setLedgers(ledgersRes.data);
            setGroups(groupsRes.data);
        } catch (err) {
            console.error(err);
            toast.error('Failed to load data');
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            // Filter out zero balances if necessary, or send all
            const payload = {
                ...formData,
                branchBalances: formData.branchBalances.filter(b => parseFloat(b.openingBalance) !== 0)
            };

            if (editingId) {
                await api.put(`/accounting/ledgers/${editingId}`, payload);
                toast.success('Ledger updated successfully');
            } else {
                await api.post('/accounting/ledgers', payload);
                toast.success('Ledger created successfully');
            }
            setIsModalOpen(false);
            resetForm();
            fetchData();
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to save ledger');
        }
    };

    const handleEdit = (ledger) => {
        setFormData({
            name: ledger.name,
            groupId: ledger.groupId.toString(),
            openingBalance: ledger.openingBalance.toString(),
            balanceType: ledger.balanceType,
            description: ledger.description || '',
            branchBalances: (ledger.branchBalances || []).map(bb => ({
                branchId: bb.branchId,
                openingBalance: bb.openingBalance.toString(),
                balanceType: bb.balanceType
            }))
        });
        setEditingId(ledger.id);
        setIsModalOpen(true);
    };

    const handleDelete = async (id) => {
        if (!confirm('Are you sure you want to delete this ledger?')) return;

        try {
            await api.delete(`/accounting/ledgers/${id}`);
            toast.success('Ledger deleted successfully');
            fetchData();
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to delete ledger');
        }
    };

    const resetForm = () => {
        setFormData({
            name: '',
            groupId: '',
            openingBalance: '0',
            balanceType: 'DEBIT',
            description: '',
            branchBalances: []
        });
        setEditingId(null);
    };

    const handleBranchBalanceChange = (branchId, field, value) => {
        setFormData(prev => {
            const existing = prev.branchBalances.find(b => b.branchId === branchId);
            let newBalances = [];
            if (existing) {
                newBalances = prev.branchBalances.map(b =>
                    b.branchId === branchId ? { ...b, [field]: value } : b
                );
            } else {
                newBalances = [...prev.branchBalances, { branchId, openingBalance: '0', balanceType: prev.balanceType, [field]: value }];
            }
            return { ...prev, branchBalances: newBalances };
        });
    };

    // Filter ledgers based on search
    const filteredLedgers = ledgers.filter(ledger =>
        ledger.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        ledger.group?.name.toLowerCase().includes(searchTerm.toLowerCase())
    );

    // Export to CSV
    const handleExport = () => {
        const csvContent = [
            ['Ledger Name', 'Group', 'Group Type', 'Opening Balance', 'Current Balance', 'Balance Type'],
            ...filteredLedgers.map(l => [
                l.name,
                l.group?.name || '',
                l.group?.groupType || '',
                l.openingBalance,
                l.currentBalance || 0,
                l.balanceType
            ])
        ].map(row => row.join(',')).join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'chart-of-accounts.csv';
        a.click();
    };

    // Import from CSV
    const handleImportCSV = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async (event) => {
            try {
                const text = event.target.result;
                const rows = text.split('\n').filter(row => row.trim());
                if (rows.length < 2) {
                    toast.error('CSV file is empty or missing data');
                    return;
                }

                // Simple CSV parser (handles basic comma separation)
                const headers = rows[0].split(',').map(h => h.trim().toLowerCase());
                const mappings = {
                    'ledger name': 'name',
                    'name': 'name',
                    'group': 'groupName',
                    'group name': 'groupName',
                    'group type': 'groupType',
                    'type': 'groupType',
                    'opening balance': 'openingBalance',
                    'balance type': 'balanceType',
                    'description': 'description'
                };

                const jsonLedgers = rows.slice(1).map(row => {
                    // Split by comma, handling potential quotes if needed (simplified here)
                    const values = row.split(',').map(v => v.trim());
                    const obj = {};
                    headers.forEach((header, i) => {
                        const field = mappings[header];
                        if (field) obj[field] = values[i];
                    });
                    return obj;
                });

                setLoading(true);
                const res = await api.post('/accounting/ledgers/import', { ledgers: jsonLedgers });

                const { imported, errors } = res.data;
                if (imported.length > 0) {
                    toast.success(`Successfully imported ${imported.length} ledgers`);
                }
                if (errors.length > 0) {
                    toast.warning(`${errors.length} items failed to import`);
                    console.error('Import Errors:', errors);
                }

                fetchData();
            } catch (err) {
                console.error(err);
                toast.error('Failed to parse or import CSV');
            } finally {
                setLoading(false);
                // Clear input
                e.target.value = '';
            }
        };
        reader.readAsText(file);
    };

    const handleGroupSubmit = async (e) => {
        e.preventDefault();
        try {
            await api.post('/accounting/groups', groupFormData);
            toast.success('Account Group created successfully');
            setIsGroupModalOpen(false);
            setGroupFormData({ name: '', groupType: 'ASSETS', parentId: '' });
            fetchData();
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to create group');
        }
    };

    return (
        <div className="p-6 max-w-[1600px] mx-auto">
            {/* Header */}
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">Chart of Accounts</h1>
                    <p className="text-slate-500 text-sm mt-1">{filteredLedgers.length} ledgers</p>
                </div>
                <div className="flex gap-3">
                    <button
                        onClick={handleExport}
                        className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg font-semibold text-sm flex items-center gap-2 hover:bg-slate-50 transition-all"
                    >
                        <FiDownload size={16} /> Export CSV
                    </button>
                    <label className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg font-semibold text-sm flex items-center gap-2 hover:bg-slate-50 transition-all cursor-pointer shadow-sm">
                        <FiUpload size={16} /> Import CSV
                        <input
                            type="file"
                            accept=".csv"
                            className="hidden"
                            onChange={handleImportCSV}
                        />
                    </label>
                    <button
                        onClick={() => setIsGroupModalOpen(true)}
                        className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg font-semibold text-sm flex items-center gap-2 hover:bg-slate-50 transition-all shadow-sm"
                    >
                        <FiPlus size={16} /> Add Group
                    </button>
                    <button
                        onClick={() => {
                            resetForm();
                            setIsModalOpen(true);
                        }}
                        className="bg-primary text-white px-5 py-2 rounded-lg font-semibold text-sm flex items-center gap-2 hover:bg-primary-dark transition-all shadow-sm"
                    >
                        <FiPlus size={16} /> Add Ledger
                    </button>
                </div>
            </div>

            {/* Search Bar */}
            <div className="mb-4">
                <div className="relative max-w-md">
                    <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                    <input
                        type="text"
                        placeholder="Search ledgers or groups..."
                        className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
            </div>

            {loading ? (
                <div className="text-center py-12 text-slate-400">Loading...</div>
            ) : (
                <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="table-modern">
                            <thead>
                                <tr>
                                    <th style={{ width: '5%' }} className="text-center px-4">#</th>
                                    <th style={{ width: '25%' }} className="px-4">Ledger Name</th>
                                    <th style={{ width: '18%' }} className="px-4">Group</th>
                                    <th style={{ width: '10%' }} className="text-center px-4">Type</th>
                                    <th className="text-right px-4" style={{ width: '13%' }}>Opening Balance</th>
                                    <th className="text-right px-4" style={{ width: '13%' }}>Current Balance</th>
                                    <th className="text-center px-4" style={{ width: '6%' }}>Dr/Cr</th>
                                    <th className="text-center px-4" style={{ width: '10%' }}>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredLedgers.length === 0 ? (
                                    <tr>
                                        <td colSpan="8" className="text-center py-12 text-slate-400 font-medium">
                                            No ledgers found for "{searchTerm}"
                                        </td>
                                    </tr>
                                ) : (
                                    filteredLedgers.map((ledger, index) => (
                                        <tr key={ledger.id} className="hover:bg-slate-50/50 transition-colors">
                                            <td className="text-center text-slate-400 font-medium px-4">
                                                {index + 1}
                                            </td>
                                            <td className="font-bold text-slate-800 px-4">
                                                <div className="flex flex-col">
                                                    <span>{ledger.name}</span>
                                                    {ledger.description && (
                                                        <span className="text-[10px] text-slate-400 font-normal mt-0.5 line-clamp-1">
                                                            {ledger.description}
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="text-slate-600 px-4">
                                                {ledger.group?.parent ? (
                                                    <div className="flex flex-col">
                                                        <span className="font-semibold text-slate-700">{ledger.group.name}</span>
                                                        <span className="text-[10px] text-slate-400 uppercase tracking-wider">{ledger.group.parent.name}</span>
                                                    </div>
                                                ) : (
                                                    <span className="font-semibold text-slate-700">{ledger.group?.name || '-'}</span>
                                                )}
                                            </td>
                                            <td className="text-center px-4">
                                                <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                                    ledger.group?.groupType === 'ASSETS' ? 'bg-blue-50 text-blue-700 border border-blue-100' :
                                                    ledger.group?.groupType === 'LIABILITIES' ? 'bg-red-50 text-red-700 border border-red-100' :
                                                    ledger.group?.groupType === 'EQUITY' ? 'bg-purple-50 text-purple-700 border border-purple-100' :
                                                    ledger.group?.groupType === 'INCOME' ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' :
                                                    ledger.group?.groupType === 'EXPENSES' ? 'bg-orange-50 text-orange-700 border border-orange-100' :
                                                    'bg-slate-50 text-slate-600 border border-slate-200'
                                                }`}>
                                                    {ledger.group?.groupType || '-'}
                                                </span>
                                            </td>
                                            <td className="text-right font-mono text-slate-600 font-medium px-4">
                                                ₹{parseFloat(ledger.openingBalance).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                            </td>
                                            <td className="text-right font-mono px-4">
                                                <span className={`font-bold ${parseFloat(ledger.currentBalance || 0) >= 0 ? 'text-primary' : 'text-rose-600'}`}>
                                                    ₹{parseFloat(ledger.currentBalance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                </span>
                                            </td>
                                            <td className="text-center px-4">
                                                <span className={`inline-flex items-center justify-center w-6 h-6 rounded text-[10px] font-bold ${
                                                    ledger.balanceType === 'DEBIT'
                                                        ? 'bg-blue-50 text-blue-700 border border-blue-100'
                                                        : 'bg-emerald-50 text-emerald-700 border border-emerald-100'
                                                }`}>
                                                    {ledger.balanceType === 'DEBIT' ? 'Dr' : 'Cr'}
                                                </span>
                                            </td>
                                            <td className="text-center px-4">
                                                <div className="flex items-center justify-center gap-1.5">
                                                    <button
                                                        onClick={() => handleEdit(ledger)}
                                                        className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all"
                                                        title="Edit Ledger"
                                                    >
                                                        <FiEdit2 size={14} />
                                                    </button>
                                                    {!ledger.isSystem && (
                                                        <button
                                                            onClick={() => handleDelete(ledger.id)}
                                                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                                                            title="Delete Ledger"
                                                        >
                                                            <FiTrash2 size={14} />
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Summary Footer */}
                    <div className="bg-slate-50/80 border-t border-slate-200 px-6 py-4 flex flex-col md:flex-row justify-between items-center gap-4">
                        <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                            Showing <span className="text-slate-800">{filteredLedgers.length}</span> of <span className="text-slate-800">{ledgers.length}</span> ledgers
                        </div>
                        <div className="flex flex-wrap justify-center md:justify-end gap-x-8 gap-y-2">
                            <div className="flex items-center gap-3">
                                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-tight">Total Opening</span>
                                <span className="font-mono text-sm font-bold text-slate-700">
                                    ₹{ledgers.reduce((sum, l) => sum + parseFloat(l.openingBalance), 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                </span>
                            </div>
                            <div className="flex items-center gap-3">
                                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-tight">Total Current</span>
                                <div className="bg-primary/5 px-3 py-1 rounded-lg border border-primary/10">
                                    <span className="font-mono text-sm font-bold text-primary">
                                        ₹{ledgers.reduce((sum, l) => sum + parseFloat(l.currentBalance || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Add/Edit Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[100] p-4">
                    <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full">
                        <div className="p-6 border-b border-slate-200">
                            <h2 className="text-xl font-bold text-slate-800">
                                {editingId ? 'Edit Ledger' : 'Add New Ledger'}
                            </h2>
                        </div>
                        <form onSubmit={handleSubmit} className="p-6 space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-2">
                                    Ledger Name *
                                </label>
                                <input
                                    required
                                    type="text"
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                                    value={formData.name}
                                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                                />
                            </div>
                            <div>
                                <div className="flex justify-between items-center mb-2">
                                    <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide text-left">
                                        Account Group *
                                    </label>
                                    <button
                                        type="button"
                                        onClick={() => setIsGroupModalOpen(true)}
                                        className="text-xs text-primary font-bold hover:underline flex items-center gap-1 uppercase tracking-wide"
                                    >
                                        <FiPlus size={12} /> Create Group
                                    </button>
                                </div>
                                <select
                                    required
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                                    value={formData.groupId}
                                    onChange={e => setFormData({ ...formData, groupId: e.target.value })}
                                >
                                    <option value="">Select Group</option>
                                    {groups.map(group => (
                                        <option key={group.id} value={group.id}>
                                            {group.parent ? `${group.parent.name} > ` : ''}{group.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-2">
                                        Legacy Opening Balance
                                    </label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                                        value={formData.openingBalance}
                                        onChange={e => setFormData({ ...formData, openingBalance: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-2">
                                        Balance Type
                                    </label>
                                    <select
                                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                                        value={formData.balanceType}
                                        onChange={e => setFormData({ ...formData, balanceType: e.target.value })}
                                    >
                                        <option value="DEBIT">Debit</option>
                                        <option value="CREDIT">Credit</option>
                                    </select>
                                </div>
                            </div>

                            {/* Branch-wise Opening Balances */}
                            <div className="mt-4 border-t border-slate-100 pt-4">
                                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-3">
                                    Branch-wise Opening Balances
                                </label>
                                <div className="space-y-3 max-h-48 overflow-y-auto pr-2">
                                    {branches.map(branch => {
                                        const branchData = formData.branchBalances.find(b => b.branchId === branch.id) || { openingBalance: '0', balanceType: formData.balanceType };
                                        return (
                                            <div key={branch.id} className="grid grid-cols-12 gap-2 items-center bg-slate-50 p-2 rounded-lg border border-slate-200">
                                                <div className="col-span-4 text-xs font-medium text-slate-700 truncate" title={branch.name}>
                                                    {branch.name}
                                                </div>
                                                <div className="col-span-5">
                                                    <input
                                                        type="number"
                                                        step="0.01"
                                                        placeholder="Balance"
                                                        className="w-full px-2 py-1 border border-slate-300 rounded text-xs focus:ring-1 focus:ring-primary outline-none"
                                                        value={branchData.openingBalance}
                                                        onChange={e => handleBranchBalanceChange(branch.id, 'openingBalance', e.target.value)}
                                                    />
                                                </div>
                                                <div className="col-span-3">
                                                    <select
                                                        className="w-full px-1 py-1 border border-slate-300 rounded text-[10px] focus:ring-1 focus:ring-primary outline-none bg-white"
                                                        value={branchData.balanceType}
                                                        onChange={e => handleBranchBalanceChange(branch.id, 'balanceType', e.target.value)}
                                                    >
                                                        <option value="DEBIT">Dr</option>
                                                        <option value="CREDIT">Cr</option>
                                                    </select>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-2">
                                    Description (Optional)
                                </label>
                                <textarea
                                    rows="2"
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent resize-none"
                                    value={formData.description}
                                    onChange={e => setFormData({ ...formData, description: e.target.value })}
                                />
                            </div>
                            <div className="flex gap-3 pt-4">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setIsModalOpen(false);
                                        resetForm();
                                    }}
                                    className="flex-1 px-4 py-2 border border-slate-300 rounded-lg font-semibold text-sm text-slate-700 hover:bg-slate-50 transition-all"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="flex-1 px-4 py-2 bg-primary text-white rounded-lg font-semibold text-sm hover:bg-primary-dark transition-all"
                                >
                                    {editingId ? 'Update' : 'Create'} Ledger
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
            {/* Add Group Modal */}
            {isGroupModalOpen && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[100] p-4">
                    <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full">
                        <div className="p-6 border-b border-slate-200">
                            <h2 className="text-xl font-bold text-slate-800">Add New Account Group</h2>
                        </div>
                        <form onSubmit={handleGroupSubmit} className="p-6 space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-2">
                                    Group Name *
                                </label>
                                <input
                                    required
                                    type="text"
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                                    value={groupFormData.name}
                                    onChange={e => setGroupFormData({ ...groupFormData, name: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-2">
                                    Group Type *
                                </label>
                                <select
                                    required
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                                    value={groupFormData.groupType}
                                    onChange={e => setGroupFormData({ ...groupFormData, groupType: e.target.value })}
                                >
                                    <option value="ASSETS">Assets</option>
                                    <option value="LIABILITIES">Liabilities</option>
                                    <option value="EQUITY">Equity</option>
                                    <option value="INCOME">Income</option>
                                    <option value="EXPENSES">Expenses</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-2">
                                    Parent Group (Optional)
                                </label>
                                <select
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                                    value={groupFormData.parentId}
                                    onChange={e => setGroupFormData({ ...groupFormData, parentId: e.target.value })}
                                >
                                    <option value="">None (Primary Group)</option>
                                    {groups.filter(g => g.groupType === groupFormData.groupType).map(group => (
                                        <option key={group.id} value={group.id}>
                                            {group.parent ? `${group.parent.name} > ` : ''}{group.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="flex gap-3 pt-4">
                                <button
                                    type="button"
                                    onClick={() => setIsGroupModalOpen(false)}
                                    className="flex-1 px-4 py-2 border border-slate-300 rounded-lg font-semibold text-sm text-slate-700 hover:bg-slate-50 transition-all"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="flex-1 px-4 py-2 bg-primary text-white rounded-lg font-semibold text-sm hover:bg-primary-dark transition-all"
                                >
                                    Create Group
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
