import { useState, useEffect, useRef } from 'react';
import { useFullScreen } from '@/hooks/useFullScreen';
import api from '@/lib/api';
import {
    FiPlus, FiEdit2, FiTrash2, FiSearch, FiLayers,
    FiCheckCircle, FiXCircle, FiDownload, FiMaximize2, FiMinimize2
} from 'react-icons/fi';
import { toast } from 'react-toastify';
import { useTheme } from '@/context/ThemeContext';
import SearchableSelect from '@/components/SearchableSelect';

export default function AdvancePlanMaster() {
    const { theme } = useTheme();
    const moduleRef = useRef(null);
    const { isModuleFullscreen, toggleFullScreen } = useFullScreen();
    const [plans, setPlans] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingPlan, setEditingPlan] = useState(null);
    const [branches, setBranches] = useState([]);
    const [selectedBranch, setSelectedBranch] = useState('');
    const [user, setUser] = useState(null);

    const [formData, setFormData] = useState({
        planName: '',
        advanceFrom: '',
        advanceTo: '',
        days: '',
        isActive: true,
        branchIds: []
    });

    const fetchPlans = async () => {
        try {
            const url = selectedBranch
                ? `/advance-plans?branchId=${selectedBranch}`
                : '/advance-plans';
            const { data } = await api.get(url);
            setPlans(data);
        } catch (error) {
            toast.error('Failed to fetch advance plans');
        } finally {
            setLoading(false);
        }
    };

    const fetchBranches = async () => {
        try {
            const { data } = await api.get('/branches');
            setBranches(data);
        } catch (error) {
            console.error('Failed to fetch branches:', error);
        }
    };

    useEffect(() => {
        const storedUser = JSON.parse(localStorage.getItem('user'));
        setUser(storedUser);
        if (storedUser?.branchId) {
            setSelectedBranch(storedUser.branchId.toString());
        }
        fetchBranches();
    }, []);

    useEffect(() => {
        if (selectedBranch || (user?.role === 'admin' && !selectedBranch)) {
            fetchPlans();
        }
    }, [selectedBranch, user]);

    const resetForm = () => {
        setFormData({
            planName: '',
            advanceFrom: '',
            advanceTo: '',
            days: '',
            isActive: true,
            branchIds: []
        });
        setEditingPlan(null);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        // Basic validation
        if (!formData.planName) {
            return toast.error('Please enter a plan name');
        }

        try {
            if (editingPlan) {
                await api.put(`/advance-plans/${editingPlan.id}`, formData);
                toast.success('Advance plan updated successfully');
            } else {
                await api.post('/advance-plans', formData);
                toast.success('Advance plan created successfully');
            }
            setIsModalOpen(false);
            resetForm();
            fetchPlans();
        } catch (error) {
            const errorMsg = error.response?.data?.error || 'Operation failed';
            toast.error(errorMsg);
        }
    };

    const handleEdit = (plan) => {
        setEditingPlan(plan);
        setFormData({
            planName: plan.planName,
            advanceFrom: plan.advanceFrom,
            advanceTo: plan.advanceTo,
            days: plan.days,
            isActive: plan.isActive,
            branchIds: plan.allowedBranches?.map(b => b.id) || []
        });
        setIsModalOpen(true);
    };

    const handleDelete = async (id) => {
        if (!confirm('Are you sure you want to delete this plan?')) return;
        try {
            await api.delete(`/advance-plans/${id}`);
            toast.success('Advance plan deleted successfully');
            fetchPlans();
        } catch (error) {
            toast.error('Failed to delete advance plan');
        }
    };

    const toggleActive = async (plan) => {
        try {
            await api.put(`/advance-plans/${plan.id}`, { ...plan, isActive: !plan.isActive });
            fetchPlans();
            toast.success(`Plan ${!plan.isActive ? 'activated' : 'deactivated'}`);
        } catch (error) {
            toast.error('Failed to update status');
        }
    };

    const handleExport = () => {
        const csvContent = [
            ['ID', 'Plan Name', 'Branch', 'Advance From (%)', 'Advance To (%)', 'Days', 'Active'],
            ...filteredPlans.map(plan => [
                plan.id,
                plan.planName,
                plan.allowedBranches?.length > 0 ? plan.allowedBranches.map(b => b.name).join(' | ') : 'GLOBAL',
                plan.advanceFrom,
                plan.advanceTo,
                plan.days,
                plan.isActive ? 'YES' : 'NO'
            ])
        ].map(row => row.join(',')).join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'advance-plans.csv';
        a.click();
    };

    const filteredPlans = plans.filter(plan =>
        plan.planName.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <div ref={moduleRef} className={`flex flex-col bg-slate-50 overflow-hidden ${isModuleFullscreen ? 'h-screen p-6 overflow-auto' : 'h-[calc(100vh-245px)] p-4 sm:p-6 rounded-lg shadow-sm border border-gray-200'}`}>
            {/* Header Area */}
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Advance Plan Master</h1>
                    <p className="text-slate-500 text-sm mt-1">{filteredPlans.length} plans found</p>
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
                        style={{ backgroundColor: theme.primaryColor }}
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

            {/* Search Bar & Branch Filter */}
            <div className="mb-4 flex flex-wrap gap-4">
                <div className="relative max-w-md flex-1">
                    <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                    <input
                        type="text"
                        placeholder="Search advance plans..."
                        className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
                {(user?.role === 'admin' || user?.branchType === 'HEAD_OFFICE') && (
                    <div className="w-64">
                        <SearchableSelect
                            options={[{ label: 'Global (All Branches)', value: '' }, ...branches.map(b => ({ label: b.name, value: b.id.toString() }))]}
                            value={selectedBranch}
                            onChange={(val) => setSelectedBranch(val)}
                            placeholder="Filter by Branch"
                        />
                    </div>
                )}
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
                                    <th className="px-6 py-4">Plan Name</th>
                                    <th className="px-6 py-4">Branch</th>
                                    <th className="px-6 py-4 text-center">Advance From</th>
                                    <th className="px-6 py-4 text-center">Advance To</th>
                                    <th className="px-6 py-4 text-center">Days</th>
                                    <th className="px-6 py-4 text-center">Active</th>
                                    <th className="px-6 py-4 text-center">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filteredPlans.length === 0 ? (
                                    <tr>
                                        <td colSpan="8" className="text-center py-12 text-slate-400 font-medium italic">
                                            No advance plans found
                                        </td>
                                    </tr>
                                ) : (
                                    filteredPlans.map((plan) => (
                                        <tr key={plan.id} className="hover:bg-slate-50 transition-colors">
                                            <td className="px-6 py-4 font-mono text-slate-500 text-sm">
                                                {plan.id}
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="font-bold text-slate-800">{plan.planName}</div>
                                            </td>
                                             <td className="px-6 py-4">
                                                <div className="flex flex-wrap gap-1">
                                                    {plan.allowedBranches?.length > 0 ? (
                                                        plan.allowedBranches.map(b => (
                                                            <span key={b.id} className="px-2 py-0.5 rounded-md text-[9px] font-bold uppercase bg-blue-50 text-blue-600 border border-blue-100">
                                                                {b.name}
                                                            </span>
                                                        ))
                                                    ) : (
                                                        <span className="px-2 py-0.5 rounded-md text-[9px] font-bold uppercase bg-slate-50 text-slate-500 border border-slate-100">
                                                            Global
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-center font-mono text-slate-600">
                                                {plan.advanceFrom}%
                                            </td>
                                            <td className="px-6 py-4 text-center font-mono text-slate-600">
                                                {plan.advanceTo}%
                                            </td>
                                            <td className="px-6 py-4 text-center font-mono text-slate-600">
                                                {plan.days}
                                            </td>
                                            <td className="px-6 py-4 text-center">
                                                <button
                                                    onClick={() => toggleActive(plan)}
                                                    className={`text-2xl transition-all active:scale-90 ${plan.isActive ? 'text-blue-600' : 'text-slate-200'}`}
                                                    title={plan.isActive ? 'Deactivate' : 'Activate'}
                                                >
                                                    {plan.isActive ? <FiCheckCircle /> : <FiXCircle />}
                                                </button>
                                            </td>
                                            <td className="px-6 py-4 text-center">
                                                <div className="flex items-center justify-center gap-2">
                                                    <button
                                                        onClick={() => handleEdit(plan)}
                                                        className="p-1.5 text-blue-600 hover:bg-blue-50 rounded transition-colors"
                                                        title="Edit"
                                                    >
                                                        <FiEdit2 size={16} />
                                                    </button>
                                                    <button
                                                        onClick={() => handleDelete(plan.id)}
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
                                {editingPlan ? 'Edit Advance Plan' : 'New Advance Plan'}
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
                                    Plan Name *
                                </label>
                                <input
                                    required
                                    type="text"
                                    placeholder="e.g. Festival Advance"
                                    className="w-full px-4 py-3 border border-slate-200 rounded-xl text-base font-semibold focus:outline-none focus:ring-2 focus:ring-primary/20"
                                    value={formData.planName}
                                    onChange={e => setFormData({ ...formData, planName: e.target.value })}
                                />
                            </div>

                            <div className="space-y-2">
                                <label className="text-xs font-black uppercase tracking-wider text-slate-400">
                                    Branches (Optional)
                                </label>
                                <SearchableSelect
                                    multiple={true}
                                    options={branches.map(b => ({ label: b.name, value: b.id }))}
                                    value={formData.branchIds}
                                    onChange={(val) => setFormData({ ...formData, branchIds: val })}
                                    placeholder="Global (All Branches)"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <label className="text-xs font-black uppercase tracking-wider text-slate-400">
                                        Advance From
                                    </label>
                                    <div className="relative">
                                        <input
                                            type="number"
                                            step="0.01"
                                            placeholder="0.00"
                                            className="w-full px-4 py-3 border border-slate-200 rounded-xl text-base font-semibold focus:outline-none focus:ring-2 focus:ring-primary/20 pr-10"
                                            value={formData.advanceFrom}
                                            onChange={e => setFormData({ ...formData, advanceFrom: e.target.value })}
                                        />
                                        <span className="absolute right-4 top-1/2 -translate-y-1/2 font-bold text-slate-400">%</span>
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <label className="text-xs font-black uppercase tracking-wider text-slate-400">
                                        Advance To
                                    </label>
                                    <div className="relative">
                                        <input
                                            type="number"
                                            step="0.01"
                                            placeholder="0.00"
                                            className="w-full px-4 py-3 border border-slate-200 rounded-xl text-base font-semibold focus:outline-none focus:ring-2 focus:ring-primary/20 pr-10"
                                            value={formData.advanceTo}
                                            onChange={e => setFormData({ ...formData, advanceTo: e.target.value })}
                                        />
                                        <span className="absolute right-4 top-1/2 -translate-y-1/2 font-bold text-slate-400">%</span>
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="text-xs font-black uppercase tracking-wider text-slate-400">
                                    Duration (Days)
                                </label>
                                <input
                                    type="number"
                                    placeholder="e.g. 30"
                                    className="w-full px-4 py-3 border border-slate-200 rounded-xl text-base font-semibold focus:outline-none focus:ring-2 focus:ring-primary/20"
                                    value={formData.days}
                                    onChange={e => setFormData({ ...formData, days: e.target.value })}
                                />
                            </div>

                            <div className="flex gap-3 pt-4">
                                <button
                                    type="button"
                                    onClick={resetForm}
                                    className="flex-1 px-4 py-3 border border-slate-300 rounded-xl font-bold text-slate-600 hover:bg-slate-50 transition-all uppercase tracking-widest text-xs"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="flex-1 px-4 py-3 rounded-xl font-black text-white flex items-center justify-center gap-2 shadow-lg hover:-translate-y-0.5 transition-all active:scale-95 uppercase tracking-widest text-xs"
                                    style={{ backgroundColor: theme.primaryColor }}
                                >
                                    {editingPlan ? 'Update' : 'Save'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
