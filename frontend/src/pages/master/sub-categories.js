import { useState, useEffect, useRef } from 'react';
import api from '@/lib/api';
import { showDeleteConfirm } from '@/utils/sweetAlert';
import { FiPlus, FiEdit2, FiTrash2, FiSave, FiX, FiSearch, FiMaximize2, FiMinimize2 } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { useTheme } from '@/context/ThemeContext';
import SearchableSelect from '@/components/SearchableSelect';
import { useFullScreen } from '@/hooks/useFullScreen';

export default function SubCategories() {
    const { theme } = useTheme();
    const moduleRef = useRef(null);
    const { isModuleFullscreen, toggleFullScreen } = useFullScreen();
    const [subCategories, setSubCategories] = useState([]);
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [formData, setFormData] = useState({ name: '', categoryId: '' });

    useEffect(() => {
        fetchSubCategories();
        fetchCategories();
    }, []);

    const fetchSubCategories = async () => {
        try {
            const { data } = await api.get('/sub-categories');
            setSubCategories(data);
        } catch (error) {
            toast.error('Failed to fetch sub-categories');
        } finally {
            setLoading(false);
        }
    };

    const fetchCategories = async () => {
        try {
            const { data } = await api.get('/categories');
            setCategories(data);
        } catch (error) {
            toast.error('Failed to fetch categories');
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            if (editingId) {
                await api.put(`/sub-categories/${editingId}`, formData);
                toast.success('Sub-Category updated successfully');
            } else {
                await api.post('/sub-categories', formData);
                toast.success('Sub-Category created successfully');
            }
            setIsModalOpen(false);
            resetForm();
            fetchSubCategories();
        } catch (error) {
            toast.error(error.response?.data?.error || 'Operation failed');
        }
    };

    const handleDelete = async (id) => {
        const result = await showDeleteConfirm('Delete Sub-Category', 'Are you sure you want to delete this sub-category?');
        if (!result.isConfirmed) return;

        try {
            await api.delete(`/sub-categories/${id}`);
            toast.success('Sub-Category deleted successfully');
            fetchSubCategories();
        } catch (error) {
            toast.error('Failed to delete sub-category');
        }
    };

    const handleEdit = (subCategory) => {
        setEditingId(subCategory.id);
        setFormData({ name: subCategory.name, categoryId: subCategory.categoryId });
        setIsModalOpen(true);
    };

    const resetForm = () => {
        setFormData({ name: '', categoryId: '' });
        setEditingId(null);
    };

    const filteredSubCategories = subCategories.filter(sc =>
        sc.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        sc.category?.name.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <div ref={moduleRef} className={`flex flex-col bg-white overflow-hidden ${isModuleFullscreen ? 'h-screen p-6 overflow-auto' : 'h-[calc(100vh-245px)] p-4 sm:p-6 rounded-lg shadow-sm border border-gray-200'}`}>
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-black text-slate-800 tracking-tight italic">Sub-Category Master</h1>
                    <p className="text-slate-500 text-sm font-medium">Manage product sub-categories</p>
                </div>
                <div className="flex items-center gap-3">
                    <button
                        onClick={() => { resetForm(); setIsModalOpen(true); }}
                        className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-primary to-primary-dark text-white rounded-xl font-bold text-sm shadow-lg shadow-primary/25 hover:shadow-primary/40 hover:-translate-y-0.5 transition-all active:scale-95"
                        style={{ backgroundColor: theme.primaryColor }}
                    >
                        <FiPlus className="text-lg" /> Add Sub-Category
                    </button>
                    <div className="w-px h-8 bg-slate-200 mx-1"></div>
                    <button
                        onClick={() => toggleFullScreen(moduleRef.current)}
                        className="p-2.5 bg-white border border-slate-200 text-slate-500 hover:text-primary hover:border-primary/30 rounded-xl transition-all shadow-sm group"
                        title={isModuleFullscreen ? "Exit Module View" : "Module Focus View"}
                    >
                        {isModuleFullscreen ? <FiMinimize2 size={20} /> : <FiMaximize2 size={20} />}
                    </button>
                </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                <div className="p-4 border-b border-slate-100 flex gap-4">
                    <div className="relative flex-1 max-w-md">
                        <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            placeholder="Search sub-categories..."
                            className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                </div>

                <div className="overflow-auto flex-1 custom-scrollbar">
                    <table className="w-full text-left border-collapse">
                        <thead className="sticky top-0 bg-white z-10 shadow-sm">
                            <tr className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider">
                                <th className="px-6 py-3 font-semibold border-b border-slate-200">Name</th>
                                <th className="px-6 py-3 font-semibold border-b border-slate-200">Category</th>
                                <th className="px-6 py-3 font-semibold border-b border-slate-200 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr>
                                    <td colSpan="3" className="px-6 py-8 text-center text-slate-500">Loading...</td>
                                </tr>
                            ) : filteredSubCategories.length === 0 ? (
                                <tr>
                                    <td colSpan="3" className="px-6 py-8 text-center text-slate-500">No sub-categories found</td>
                                </tr>
                            ) : (
                                filteredSubCategories.map((sc) => (
                                    <tr key={sc.id} className="hover:bg-slate-50 transition-colors">
                                        <td className="px-6 py-3 text-sm font-medium text-slate-800">{sc.name}</td>
                                        <td className="px-6 py-3 text-sm text-slate-600">
                                            <span className="px-2 py-1 bg-blue-50 text-blue-700 rounded text-xs font-bold border border-blue-100">
                                                {sc.category?.name}
                                            </span>
                                        </td>
                                        <td className="px-6 py-3 text-right space-x-2">
                                            <button
                                                onClick={() => handleEdit(sc)}
                                                className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
                                                title="Edit"
                                            >
                                                <FiEdit2 size={16} />
                                            </button>
                                            <button
                                                onClick={() => handleDelete(sc.id)}
                                                className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                                                title="Delete"
                                            >
                                                <FiTrash2 size={16} />
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
                    <div className="bg-white rounded-xl shadow-xl w-full max-w-md animate-in zoom-in-95 duration-200">
                        <div className="flex justify-between items-center p-5 border-b border-slate-100">
                            <h2 className="text-lg font-bold text-slate-800">
                                {editingId ? 'Edit Sub-Category' : 'Add Sub-Category'}
                            </h2>
                            <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                                <FiX size={24} />
                            </button>
                        </div>
                        <form onSubmit={handleSubmit} className="p-5 space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Category</label>
                                <SearchableSelect
                                    options={categories.map(c => ({ value: c.id, label: c.name }))}
                                    value={formData.categoryId}
                                    onChange={(val) => setFormData({ ...formData, categoryId: val })}
                                    placeholder="Select Category"
                                    required
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Sub-Category Name</label>
                                <input
                                    type="text"
                                    required
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                                    value={formData.name}
                                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                    placeholder="Enter sub-category name"
                                />
                            </div>
                            <div className="pt-2 flex gap-3">
                                <button
                                    type="button"
                                    onClick={() => setIsModalOpen(false)}
                                    className="flex-1 px-4 py-2 border border-slate-300 rounded-lg text-slate-700 font-medium hover:bg-slate-50"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="flex-1 px-4 py-2 bg-primary text-white rounded-lg font-medium hover:bg-primary-dark shadow-sm"
                                    style={{ backgroundColor: theme.primaryColor }}
                                >
                                    {editingId ? 'Update' : 'Create'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
