import { useState, useEffect, useRef } from 'react';
import { useFullScreen } from '@/hooks/useFullScreen';
import { useTheme } from '@/context/ThemeContext';
import api from '@/lib/api';
import { FiPlus, FiEdit, FiSearch, FiPercent, FiMaximize2, FiMinimize2, FiToggleLeft, FiToggleRight, FiCheckCircle, FiXCircle } from 'react-icons/fi';
import { toast } from 'react-toastify';
import SearchableSelect from '@/components/SearchableSelect';

export default function MarginMaster() {
    const { theme } = useTheme();
    const moduleRef = useRef(null);
    const { isModuleFullscreen, toggleFullScreen } = useFullScreen();
    const [margins, setMargins] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [canManage, setCanManage] = useState(false);
    const [filters, setFilters] = useState({
        fromBranchId: '',
        toBranchId: '',
        categoryId: '',
        status: '' // '', 'true', 'false'
    });
    const [showModal, setShowModal] = useState(false);
    const [editingMargin, setEditingMargin] = useState(null);
    const [formData, setFormData] = useState({
        fromBranchId: '',
        toBranchId: '',
        categoryId: '',
        marginPercentage: '',
        isActive: true
    });

    const [branches, setBranches] = useState([]);
    const [categories, setCategories] = useState([]);

    const fetchMargins = async () => {
        setLoading(true);
        try {
            const params = {};
            if (filters.fromBranchId) params.fromBranchId = filters.fromBranchId;
            if (filters.toBranchId) params.toBranchId = filters.toBranchId;
            if (filters.categoryId) params.categoryId = filters.categoryId;
            if (filters.status !== '') params.isActive = filters.status;

            const { data } = await api.get('/margin-master', { params });
            setMargins(data);
        } catch (error) {
            toast.error('Failed to fetch margin configurations');
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    const fetchDependencies = async () => {
        try {
            const [bRes, cRes] = await Promise.all([
                api.get('/branches'),
                api.get('/categories')
            ]);
            setBranches(bRes.data);
            setCategories(cRes.data);
        } catch (error) {
            console.error('Failed to fetch dependencies', error);
        }
    };

    useEffect(() => {
        fetchDependencies();
    }, []);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        try {
            const user = JSON.parse(localStorage.getItem('user') || '{}');
            setCanManage(user?.role === 'admin' || user?.branchType === 'HEAD_OFFICE');
        } catch {
            setCanManage(false);
        }
    }, []);

    useEffect(() => {
        fetchMargins();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [filters.fromBranchId, filters.toBranchId, filters.categoryId, filters.status]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            if (!formData.fromBranchId || !formData.toBranchId || !formData.categoryId) {
                toast.error('Please select From Branch, To Branch, and Category');
                return;
            }

            const duplicateExists = margins.some((m) =>
                m.id !== editingMargin?.id &&
                m.fromBranchId?.toString() === formData.fromBranchId &&
                m.toBranchId?.toString() === formData.toBranchId &&
                m.categoryId?.toString() === formData.categoryId
            );
            if (!editingMargin && duplicateExists) {
                toast.error('Duplicate configuration: From Branch + To Branch + Category already exists');
                return;
            }

            const payload = { 
                ...formData,
                marginPercentage: parseFloat(formData.marginPercentage)
            };

            if (editingMargin) {
                await api.put(`/margin-master/${editingMargin.id}`, payload);
                toast.success('Margin configuration updated');
            } else {
                await api.post('/margin-master', payload);
                toast.success('Margin configuration created');
            }
            setShowModal(false);
            resetForm();
            fetchMargins();
        } catch (error) {
            const msg = error.response?.data?.error || 'Operation failed';
            toast.error(msg);
        }
    };

    const toggleStatus = async (margin) => {
        try {
            await api.put(`/margin-master/${margin.id}`, { isActive: !margin.isActive });
            toast.success(`Margin ${margin.isActive ? 'deactivated' : 'activated'}`);
            fetchMargins();
        } catch (error) {
            toast.error('Failed to update status');
        }
    };

    const resetForm = () => {
        setFormData({
            fromBranchId: '',
            toBranchId: '',
            categoryId: '',
            marginPercentage: '',
            isActive: true
        });
        setEditingMargin(null);
    }

    const openModal = (margin = null) => {
        if (margin) {
            setEditingMargin(margin);
            setFormData({
                fromBranchId: margin.fromBranchId.toString(),
                toBranchId: margin.toBranchId.toString(),
                categoryId: margin.categoryId.toString(),
                marginPercentage: margin.marginPercentage.toString(),
                isActive: margin.isActive
            });
        } else {
            resetForm();
        }
        setShowModal(true);
    };

    const filteredMargins = margins.filter(m =>
        m.fromBranch.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        m.toBranch.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        m.category.name.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <div ref={moduleRef} className={`flex flex-col bg-slate-50 overflow-hidden ${isModuleFullscreen ? 'h-screen p-6 overflow-auto' : 'h-[calc(100vh-210px)] p-4 sm:p-6 rounded-lg shadow-sm border border-gray-200'}`}>
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-black text-slate-800 tracking-tight italic">Margin Master</h1>
                    <p className="text-slate-500 text-sm mt-1 font-medium">Configure from-branch, to-branch, and category specific sale margins</p>
                </div>
                <div className="flex items-center gap-3">
                    {canManage && (
                        <button 
                            onClick={() => openModal()} 
                            className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-primary to-primary-dark text-white rounded-xl font-bold text-sm shadow-lg shadow-primary/25 hover:shadow-primary/40 hover:-translate-y-0.5 transition-all active:scale-95"
                            style={{ backgroundColor: theme.primaryColor }}
                        >
                            <FiPlus className="text-lg" /> Add Margin Configuration
                        </button>
                    )}
                    <div className="w-px h-8 bg-slate-200 mx-1"></div>
                    <button
                        onClick={() => toggleFullScreen(moduleRef.current)}
                        className="p-2.5 bg-white border border-slate-200 text-slate-500 hover:text-primary hover:border-primary/30 rounded-xl transition-all shadow-sm group"
                    >
                        {isModuleFullscreen ? <FiMinimize2 size={20} /> : <FiMaximize2 size={20} />}
                    </button>
                </div>
            </div>

            <div className="card mb-6">
                <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-100">
                    <FiSearch className="text-slate-400" />
                    <input
                        type="text"
                        placeholder="Search by from branch, to branch, or category..."
                        className="flex-1 bg-transparent text-sm focus:outline-none text-slate-700"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                    <div>
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">From Branch</label>
                        <SearchableSelect
                            variant="compact"
                            options={[{ value: '', label: 'All' }, ...branches.map(b => ({ value: b.id.toString(), label: b.name }))]}
                            value={filters.fromBranchId}
                            onChange={(val) => setFilters((p) => ({ ...p, fromBranchId: val }))}
                            placeholder="All"
                            fixed={true}
                        />
                    </div>

                    <div>
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">To Branch</label>
                        <SearchableSelect
                            variant="compact"
                            options={[{ value: '', label: 'All' }, ...branches.map(b => ({ value: b.id.toString(), label: b.name }))]}
                            value={filters.toBranchId}
                            onChange={(val) => setFilters((p) => ({ ...p, toBranchId: val }))}
                            placeholder="All"
                            fixed={true}
                        />
                    </div>

                    <div>
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Category</label>
                        <SearchableSelect
                            variant="compact"
                            options={[{ value: '', label: 'All' }, ...categories.map(c => ({ value: c.id.toString(), label: c.name }))]}
                            value={filters.categoryId}
                            onChange={(val) => setFilters((p) => ({ ...p, categoryId: val }))}
                            placeholder="All"
                            fixed={true}
                        />
                    </div>

                    <div>
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Status</label>
                        <SearchableSelect
                            variant="compact"
                            options={[
                                { value: '', label: 'All' },
                                { value: 'true', label: 'Active' },
                                { value: 'false', label: 'Inactive' }
                            ]}
                            value={filters.status}
                            onChange={(val) => setFilters((p) => ({ ...p, status: val }))}
                            placeholder="All"
                            fixed={true}
                        />
                    </div>

                    <div className="flex items-end">
                        <button
                            type="button"
                            onClick={() => setFilters({ fromBranchId: '', toBranchId: '', categoryId: '', status: '' })}
                            className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 transition-all font-bold text-xs"
                        >
                            Clear Filters
                        </button>
                    </div>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto thin-scrollbar rounded-xl border border-slate-200 bg-white">
                <table className="table-modern table-compact w-full">
                    <thead>
                        <tr>
                            <th>From Branch</th>
                            <th>To Branch</th>
                            <th>Category</th>
                            <th className="text-center">Margin (%)</th>
                            <th className="text-center">Status</th>
                            <th className="text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr><td colSpan="6" className="text-center py-8">Loading...</td></tr>
                        ) : filteredMargins.length === 0 ? (
                            <tr><td colSpan="6" className="text-center py-8 text-slate-500">No margin configurations found.</td></tr>
                        ) : (
                            filteredMargins.map((margin) => (
                                <tr key={margin.id}>
                                    <td className="font-bold text-slate-700">{margin.fromBranch.name}</td>
                                    <td className="font-bold text-slate-700">{margin.toBranch.name}</td>
                                    <td className="font-medium text-slate-600">
                                        <span className="px-2 py-0.5 bg-slate-100 rounded-md text-xs">{margin.category.name}</span>
                                    </td>
                                    <td className="text-center">
                                        <span className="text-sm font-bold" style={{ color: theme.primaryColor }}>{margin.marginPercentage}%</span>
                                    </td>
                                    <td className="text-center">
                                        {canManage ? (
                                            <button 
                                                onClick={() => toggleStatus(margin)}
                                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider transition-all ${margin.isActive ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' : 'bg-rose-50 text-rose-600 border border-rose-100'}`}
                                            >
                                                {margin.isActive ? <FiCheckCircle /> : <FiXCircle />}
                                                {margin.isActive ? 'Active' : 'Inactive'}
                                            </button>
                                        ) : (
                                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${margin.isActive ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' : 'bg-rose-50 text-rose-600 border border-rose-100'}`}>
                                                {margin.isActive ? <FiCheckCircle /> : <FiXCircle />}
                                                {margin.isActive ? 'Active' : 'Inactive'}
                                            </span>
                                        )}
                                    </td>
                                    <td className="text-right">
                                        <div className="flex justify-end gap-2">
                                            {canManage ? (
                                                <button onClick={() => openModal(margin)} className="p-1.5 hover:bg-slate-100 rounded text-slate-600 transition-colors">
                                                    <FiEdit />
                                                </button>
                                            ) : (
                                                <span className="text-xs text-slate-400">—</span>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            {showModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
                        <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-slate-50">
                            <div>
                                <h3 className="font-black text-xl text-slate-800 tracking-tight">
                                    {editingMargin ? 'Edit Configuration' : 'Add Configuration'}
                                </h3>
                                <p className="text-slate-500 text-xs font-medium uppercase tracking-widest mt-1">Margin Settings</p>
                            </div>
                            <button onClick={() => setShowModal(false)} className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-red-50 hover:text-red-500 text-slate-400 transition-all font-bold text-xl">&times;</button>
                        </div>
                        <form onSubmit={handleSubmit} className="p-6 space-y-5">
                            <div>
                                <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest mb-2">From Branch <span className="text-red-500">*</span></label>
                                <SearchableSelect
                                    disabled={!!editingMargin}
                                    options={branches.map(b => ({ value: b.id.toString(), label: b.name }))}
                                    value={formData.fromBranchId}
                                    onChange={(val) => setFormData({ ...formData, fromBranchId: val })}
                                    placeholder="Choose From Branch"
                                    fixed={true}
                                />
                            </div>

                            <div>
                                <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest mb-2">To Branch <span className="text-red-500">*</span></label>
                                <SearchableSelect
                                    disabled={!!editingMargin}
                                    options={branches.map(b => ({ value: b.id.toString(), label: b.name }))}
                                    value={formData.toBranchId}
                                    onChange={(val) => setFormData({ ...formData, toBranchId: val })}
                                    placeholder="Choose To Branch"
                                    fixed={true}
                                />
                            </div>

                            <div>
                                <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest mb-2">Select Category <span className="text-red-500">*</span></label>
                                <SearchableSelect
                                    disabled={!!editingMargin}
                                    options={categories.map(c => ({ value: c.id.toString(), label: c.name }))}
                                    value={formData.categoryId}
                                    onChange={(val) => setFormData({ ...formData, categoryId: val })}
                                    placeholder="Choose Category"
                                    fixed={true}
                                />
                            </div>

                            <div>
                                <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest mb-2">Margin Percentage (%) <span className="text-red-500">*</span></label>
                                <div className="relative">
                                    <FiPercent className="absolute left-4 top-1/2 -translate-y-1/2 text-primary" style={{ color: theme.primaryColor }} />
                                    <input
                                        required
                                        type="number"
                                        step="0.01"
                                        className="input w-full pl-11 font-bold"
                                        placeholder="0.00"
                                        value={formData.marginPercentage}
                                        onChange={(e) => setFormData({ ...formData, marginPercentage: e.target.value })}
                                    />
                                </div>
                            </div>

                            <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-100">
                                <div>
                                    <p className="text-xs font-black text-slate-700 uppercase tracking-tight">Active Status</p>
                                    <p className="text-[10px] text-slate-500 font-medium">Toggle configuration availability</p>
                                </div>
                                <button 
                                    type="button"
                                    onClick={() => setFormData({ ...formData, isActive: !formData.isActive })}
                                    className="text-3xl transition-colors outline-none"
                                >
                                    {formData.isActive ? (
                                        <FiToggleRight className="text-emerald-500" />
                                    ) : (
                                        <FiToggleLeft className="text-slate-300" />
                                    )}
                                </button>
                            </div>

                            <div className="flex justify-end gap-3 pt-4 border-t border-slate-50">
                                <button type="button" onClick={() => setShowModal(false)} className="px-6 py-2.5 rounded-xl font-bold text-slate-400 hover:bg-slate-50 transition-all uppercase text-[11px] tracking-widest">Cancel</button>
                                <button 
                                    type="submit" 
                                    className="px-8 py-2.5 bg-primary text-white rounded-xl font-black text-sm shadow-lg shadow-primary/20 hover:shadow-primary/40 hover:-translate-y-0.5 transition-all"
                                    style={{ backgroundColor: theme.primaryColor }}
                                >
                                    {editingMargin ? 'Update Configuration' : 'Save Configuration'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
