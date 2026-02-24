import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { FiPlus, FiEdit, FiTrash2, FiSearch, FiGrid } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { showDeleteConfirm, showSuccess, showError } from '@/utils/sweetAlert';
import SearchableSelect from '@/components/SearchableSelect';

export default function CategoryMaster() {
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [showModal, setShowModal] = useState(false);
    const [editingCategory, setEditingCategory] = useState(null);
    const [formData, setFormData] = useState({ name: '', unitType: '', allowedBranchIds: [] });

    const UNIT_TYPES = [
        // Mass
        { value: 'kg', label: 'Kilogram (kg)' },
        { value: 'g', label: 'Gram (g)' },
        { value: 'mg', label: 'Milligram (mg)' },
        // Volume
        { value: 'l', label: 'Litre (l)' },
        { value: 'ml', label: 'Millilitre (ml)' },
        // Length
        { value: 'm', label: 'Meter (m)' },
        { value: 'cm', label: 'Centimeter (cm)' },
        { value: 'mm', label: 'Millimeter (mm)' },
        { value: 'ft', label: 'Feet (ft)' },
        // Quantity
        { value: 'pcs', label: 'Pieces (pcs)' },
        { value: 'box', label: 'Box' },
        { value: 'doz', label: 'Dozen (doz)' },
        { value: 'set', label: 'Set' },
        { value: 'pair', label: 'Pair' },
        { value: 'pkt', label: 'Packet (pkt)' },
        { value: 'bag', label: 'Bag' },
        { value: 'roll', label: 'Roll' },
        { value: 'bundle', label: 'Bundle' }
    ];

    const [labelTemplates, setLabelTemplates] = useState([]);
    const [branches, setBranches] = useState([]); // Add branches state

    const fetchCategories = async () => {
        try {
            const { data } = await api.get('/categories');
            setCategories(data);
        } catch (error) {
            toast.error('Failed to fetch categories');
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    const fetchLabelTemplates = async () => {
        try {
            const { data } = await api.get('/label-templates');
            setLabelTemplates(data);
        } catch (error) {
            console.error('Failed to fetch label templates', error);
        }
    };

    useEffect(() => {
        fetchCategories();
        fetchLabelTemplates();
        api.get('/branches').then(res => setBranches(res.data)).catch(err => console.error(err));
    }, []);

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            const payload = { ...formData };
            if (payload.allowedBranchIds && payload.allowedBranchIds.length > 0) {
                // Ensure it's an array for the backend
            } else {
                // If empty, backend might handle it as "no change" for update if not passed, 
                // or we should pass empty array if we want to clear?
                // My backend logic: if allowedBranchIds is passed, it sets it.
                // So we should pass it.
            }

            if (editingCategory) {
                await api.put(`/categories/${editingCategory.id}`, payload);
                toast.success('Category updated successfully');
            } else {
                await api.post('/categories', payload);
                toast.success('Category created successfully');
            }
            setShowModal(false);
            setFormData({ name: '', unitType: '', labelTemplateId: '', allowedBranchIds: [] });
            setEditingCategory(null);
            fetchCategories();
        } catch (error) {
            const msg = error.response?.data?.message || error.response?.data?.error || 'Operation failed';
            toast.error(msg);
        }
    };

    const handleDelete = async (id) => {
        const result = await showDeleteConfirm();

        if (result.isConfirmed) {
            try {
                await api.delete(`/categories/${id}`);
                showSuccess('Deleted!', 'Category has been deleted.');
                fetchCategories();
            } catch (error) {
                showError('Error!', error.response?.data?.message || 'Failed to delete category');
            }
        }
    };

    const openModal = (category = null) => {
        if (category) {
            setEditingCategory(category);
            setFormData({
                name: category.name,
                unitType: category.unitType || '',
                labelTemplateId: category.labelTemplateId || '',
                allowedBranchIds: category.allowedBranches ? category.allowedBranches.map(b => b.id.toString()) : []
            });
        } else {
            setEditingCategory(null);
            setFormData({ name: '', unitType: '', labelTemplateId: '', allowedBranchIds: [] });
        }
        setShowModal(true);
    };

    const filteredCategories = categories.filter(c =>
        c.name.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <div>
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">Category Master</h1>
                    <p className="text-slate-500 text-sm mt-1">Manage product categories</p>
                </div>
                {(typeof window !== 'undefined' && (() => {
                    const user = JSON.parse(localStorage.getItem('user') || '{}');
                    return user.role === 'admin' || user.branchType === 'HEAD_OFFICE';
                })()) && (
                        <button onClick={() => openModal()} className="btn btn-primary">
                            <FiPlus className="text-lg" /> Add Category
                        </button>
                    )}
            </div>

            <div className="card mb-6">
                <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-100">
                    <FiSearch className="text-slate-400" />
                    <input
                        type="text"
                        placeholder="Search categories..."
                        className="flex-1 bg-transparent text-sm focus:outline-none text-slate-700"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
            </div>

            <div className="card overflow-hidden">
                <table className="table-modern">
                    <thead>
                        <tr>
                            <th>Category Name</th>
                            <th>Unit Type</th>
                            <th>Default Label</th>
                            <th>Products Linked</th>
                            <th className="text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr><td colSpan="5" className="text-center py-8">Loading...</td></tr>
                        ) : filteredCategories.length === 0 ? (
                            <tr><td colSpan="5" className="text-center py-8 text-slate-500">No categories found.</td></tr>
                        ) : (
                            filteredCategories.map((category) => (
                                <tr key={category.id}>
                                    <td className="font-medium text-slate-700">
                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded bg-primary-light/20 flex items-center justify-center text-primary">
                                                <FiGrid />
                                            </div>
                                            {category.name}
                                        </div>
                                    </td>
                                    <td>
                                        {category.unitType ? (
                                            <span className="px-2 py-1 bg-slate-100 text-slate-600 rounded text-xs font-medium uppercase">
                                                {category.unitType}
                                            </span>
                                        ) : (
                                            <span className="text-slate-400 text-xs">-</span>
                                        )}
                                    </td>
                                    <td>
                                        {category.labelTemplate ? (
                                            <span className="text-xs font-medium text-blue-600 bg-blue-50 px-2 py-1 rounded">
                                                {category.labelTemplate.name}
                                            </span>
                                        ) : (
                                            <span className="text-slate-400 text-xs italic">Default</span>
                                        )}
                                    </td>
                                    <td>
                                        <span className="badge badge-info">
                                            {category._count?.products || 0} Products
                                        </span>
                                    </td>
                                    <td className="text-right">
                                        <div className="flex justify-end gap-2">
                                            <button onClick={() => openModal(category)} className="p-2 hover:bg-slate-100 rounded text-slate-600 transition-colors">
                                                <FiEdit />
                                            </button>
                                            <button onClick={() => handleDelete(category.id)} className="p-2 hover:bg-red-50 rounded text-red-500 transition-colors">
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
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
                    <div className="bg-white rounded-xl shadow-xl w-full max-w-md">
                        <div className="p-5 border-b border-gray-100 flex justify-between items-center">
                            <h3 className="font-bold text-lg text-slate-800">
                                {editingCategory ? 'Edit Category' : 'Add New Category'}
                            </h3>
                            <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600">&times;</button>
                        </div>
                        <form onSubmit={handleSubmit} className="p-5">
                            <div className="mb-4">
                                <label className="block text-sm font-medium text-slate-700 mb-1.5">Category Name <span className="text-red-500">*</span></label>
                                <input
                                    autoFocus
                                    required
                                    type="text"
                                    className="input w-full"
                                    placeholder="e.g. Electronics, Clothing"
                                    value={formData.name}
                                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                />
                            </div>

                            <div className="mb-4">
                                <label className="block text-sm font-medium text-slate-700 mb-1.5">Default Unit Type</label>
                                <select
                                    className="input w-full"
                                    value={formData.unitType}
                                    onChange={(e) => setFormData({ ...formData, unitType: e.target.value })}
                                >
                                    <option value="">Select Unit</option>
                                    {UNIT_TYPES.map(unit => (
                                        <option key={unit.value} value={unit.value}>{unit.label}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="mb-4">
                                <label className="block text-sm font-medium text-slate-700 mb-1.5">Default Label Design</label>
                                <select
                                    className="input w-full"
                                    value={formData.labelTemplateId}
                                    onChange={(e) => setFormData({ ...formData, labelTemplateId: e.target.value })}
                                >
                                    <option value="">System Default</option>
                                    {labelTemplates.map(t => (
                                        <option key={t.id} value={t.id}>{t.name}</option>
                                    ))}
                                </select>
                                <p className="text-xs text-slate-400 mt-1">If set, new barcodes for this category will use this label design.</p>
                            </div>

                            <div className="mb-4">
                                <SearchableSelect
                                    label="Allowed Branches"
                                    options={branches.map(b => ({ value: b.id.toString(), label: b.name }))}
                                    value={formData.allowedBranchIds}
                                    onChange={(vals) => setFormData({ ...formData, allowedBranchIds: vals })}
                                    placeholder="Select Allowed Branches"
                                    multiple={true}
                                    fixed={true}
                                />
                                <p className="text-xs text-slate-400 mt-1">Select branches where this category should be visible.</p>
                            </div>

                            <div className="flex justify-end gap-3 pt-2">
                                <button type="button" onClick={() => setShowModal(false)} className="btn btn-secondary">Cancel</button>
                                <button type="submit" className="btn btn-primary">{editingCategory ? 'Update' : 'Create'}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
