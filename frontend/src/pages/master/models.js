import { useState, useEffect, useRef } from 'react';
import api from '@/lib/api';
import {
    FiPlus, FiEdit2, FiTrash2, FiSearch, FiLayers,
    FiPercent, FiHash, FiImage, FiCheckCircle, FiXCircle, FiGrid, FiDownload
} from 'react-icons/fi';
import { toast } from 'react-toastify';
import { useTheme } from '@/context/ThemeContext';

export default function ModelMaster() {
    const { theme } = useTheme();
    const [models, setModels] = useState([]);
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingModel, setEditingModel] = useState(null);
    const [imagePreview, setImagePreview] = useState(null);
    const fileInputRef = useRef(null);

    const [formData, setFormData] = useState({
        name: '',
        touchPercent: '',
        touchCode: '',
        categoryId: '',
        isActive: true,
        image: null
    });

    const fetchModels = async () => {
        try {
            const branchId = localStorage.getItem('branchId');
            const { data } = await api.get(`/model-masters${branchId ? `?branchId=${branchId}` : ''}`);
            setModels(data);
        } catch (error) {
            toast.error('Failed to fetch models');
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

    useEffect(() => {
        fetchModels();
        fetchCategories();
    }, []);

    const handleImageChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            setFormData({ ...formData, image: file });
            setImagePreview(URL.createObjectURL(file));
        }
    };

    const resetForm = () => {
        setFormData({
            name: '',
            touchPercent: '',
            touchCode: '',
            categoryId: '',
            isActive: true,
            image: null
        });
        setImagePreview(null);
        setEditingModel(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const branchId = localStorage.getItem('branchId');

        if (!formData.categoryId) {
            return toast.error('Please select a category');
        }

        const data = new FormData();
        data.append('name', formData.name);
        data.append('touchPercent', formData.touchPercent);
        data.append('touchCode', formData.touchCode);
        data.append('categoryId', formData.categoryId);
        data.append('isActive', formData.isActive);
        if (branchId) data.append('branchId', branchId);
        if (formData.image) data.append('image', formData.image);

        try {
            if (editingModel) {
                await api.put(`/model-masters/${editingModel.id}`, data, {
                    headers: { 'Content-Type': 'multipart/form-data' }
                });
                toast.success('Model updated successfully');
            } else {
                await api.post('/model-masters', data, {
                    headers: { 'Content-Type': 'multipart/form-data' }
                });
                toast.success('Model created successfully');
            }
            setIsModalOpen(false);
            resetForm();
            fetchModels();
        } catch (error) {
            toast.error(error.response?.data?.error || 'Operation failed');
        }
    };

    const handleEdit = (model) => {
        setEditingModel(model);
        setFormData({
            name: model.name,
            touchPercent: model.touchPercent,
            touchCode: model.touchCode || '',
            categoryId: model.categoryId.toString(),
            isActive: model.isActive,
            image: null
        });
        setImagePreview(model.imageUrl ? `${process.env.NEXT_PUBLIC_API_URL || ''}${model.imageUrl}` : null);
        setIsModalOpen(true);
    };

    const handleDelete = async (id) => {
        if (!confirm('Are you sure you want to delete this model?')) return;
        try {
            await api.delete(`/model-masters/${id}`);
            toast.success('Model deleted successfully');
            fetchModels();
        } catch (error) {
            toast.error('Failed to delete model');
        }
    };

    const toggleActive = async (model) => {
        try {
            await api.put(`/model-masters/${model.id}`, { isActive: !model.isActive });
            fetchModels();
        } catch (error) {
            toast.error('Failed to update status');
        }
    };

    const handleTouchChange = (val) => {
        const touch = parseFloat(val);
        let calculatedCode = formData.touchCode;

        if (!isNaN(touch)) {
            // Logic: 90.5 -> #090500 (multiply by 1000 and pad to 6 digits)
            calculatedCode = '#' + Math.round(touch * 1000).toString().padStart(6, '0');
        }

        setFormData({
            ...formData,
            touchPercent: val,
            touchCode: calculatedCode
        });
    };

    const handleExport = () => {
        const csvContent = [
            ['#', 'Model Name', 'Touch %', 'Category', 'Touch Code', 'Active'],
            ...filteredModels.map((m, i) => [
                i + 1,
                m.name,
                parseFloat(m.touchPercent).toFixed(2),
                m.category?.name || 'Uncategorized',
                m.touchCode || '-',
                m.isActive ? 'YES' : 'NO'
            ])
        ].map(row => row.join(',')).join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'model-master.csv';
        a.click();
    };

    const filteredModels = models.filter(m =>
        m.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        m.category?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        m.touchCode?.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <div className="p-6 max-w-[1600px] mx-auto">
            {/* Header Area */}
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">Model Master</h1>
                    <p className="text-slate-500 text-sm mt-1">{filteredModels.length} models tracked</p>
                </div>
                <div className="flex gap-3">
                    <button
                        onClick={handleExport}
                        className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg font-semibold text-sm flex items-center gap-2 hover:bg-slate-50 transition-all"
                    >
                        <FiDownload size={16} /> Export CSV
                    </button>
                    <button
                        onClick={() => {
                            resetForm();
                            setIsModalOpen(true);
                        }}
                        className="bg-primary text-white px-5 py-2 rounded-lg font-semibold text-sm flex items-center gap-2 hover:bg-primary-dark transition-all shadow-sm"
                        style={{ backgroundColor: theme.primaryColor }}
                    >
                        <FiPlus size={16} /> Add Model
                    </button>
                </div>
            </div>

            {/* Search Bar */}
            <div className="mb-4">
                <div className="relative max-w-md">
                    <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                    <input
                        type="text"
                        placeholder="Search models, categories, or codes..."
                        className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
            </div>

            {/* Model Grid Table */}
            {loading ? (
                <div className="text-center py-12 text-slate-400 font-medium">Loading models...</div>
            ) : (
                <div className="card shadow-md border border-slate-200 overflow-hidden">
                    <div className="table-container">
                        <table className="table-modern">
                            <thead>
                                <tr>
                                    <th style={{ width: '5%' }}>#</th>
                                    <th style={{ width: '30%' }}>Model Name</th>
                                    <th style={{ width: '15%' }}>Touch %</th>
                                    <th style={{ width: '20%' }}>Category</th>
                                    <th style={{ width: '15%' }}>Touch Code</th>
                                    <th className="text-center" style={{ width: '5%' }}>Status</th>
                                    <th className="text-center" style={{ width: '10%' }}>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredModels.length === 0 ? (
                                    <tr>
                                        <td colSpan="7" className="text-center py-12 text-slate-400 font-bold uppercase tracking-widest italic">
                                            No models found
                                        </td>
                                    </tr>
                                ) : (
                                    filteredModels.map((model, index) => (
                                        <tr key={model.id} className="hover:bg-slate-50 transition-colors">
                                            <td className="text-slate-500 font-medium">{index + 1}</td>
                                            <td className="font-bold text-slate-800">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-9 h-9 rounded-lg bg-slate-100 overflow-hidden flex items-center justify-center text-slate-400 border border-slate-200/50">
                                                        {model.imageUrl ? (
                                                            <img src={`${process.env.NEXT_PUBLIC_API_URL || ''}${model.imageUrl}`} alt={model.name} className="w-full h-full object-cover" />
                                                        ) : (
                                                            <FiLayers size={16} />
                                                        )}
                                                    </div>
                                                    {model.name}
                                                </div>
                                            </td>
                                            <td className="text-slate-700 font-bold">
                                                {parseFloat(model.touchPercent).toFixed(2)}%
                                            </td>
                                            <td>
                                                <span className="px-2.5 py-1 bg-slate-100 text-slate-600 rounded-lg text-[10px] font-bold uppercase border border-slate-200">
                                                    {model.category?.name || 'Uncategorized'}
                                                </span>
                                            </td>
                                            <td className="font-mono text-slate-600 font-semibold tracking-wider">
                                                {model.touchCode || '-'}
                                            </td>
                                            <td className="text-center">
                                                <button
                                                    onClick={() => toggleActive(model)}
                                                    className={`text-xl transition-all active:scale-90 ${model.isActive ? 'text-green-500' : 'text-slate-300'}`}
                                                >
                                                    {model.isActive ? <FiCheckCircle /> : <FiXCircle />}
                                                </button>
                                            </td>
                                            <td className="text-center">
                                                <div className="flex items-center justify-center gap-2">
                                                    <button
                                                        onClick={() => handleEdit(model)}
                                                        className="p-1.5 text-blue-600 hover:bg-blue-50 rounded transition-colors"
                                                        title="Edit"
                                                    >
                                                        <FiEdit2 size={16} />
                                                    </button>
                                                    <button
                                                        onClick={() => handleDelete(model.id)}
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

                    {/* Summary Footer */}
                    <div className="bg-slate-50 border-t border-slate-200 px-6 py-4 flex justify-between items-center">
                        <div className="text-sm text-slate-600 font-medium">
                            Showing <span className="font-bold text-slate-800">{filteredModels.length}</span> models
                        </div>
                        <div className="text-sm text-slate-500 italic">
                            * Touch percentages are normalized to base 100
                        </div>
                    </div>
                </div>
            )}

            {/* Add/Edit Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4 animate-in fade-in duration-200">
                    <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden animate-in zoom-in-95 duration-200">
                        <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                            <h2 className="text-xl font-bold text-slate-800 tracking-tight">
                                {editingModel ? 'Update Model Details' : 'Register New Model'}
                            </h2>
                            <button
                                onClick={() => { setIsModalOpen(false); resetForm(); }}
                                className="p-2 hover:bg-slate-200 rounded-full transition-colors"
                            >
                                <FiXCircle className="text-slate-400" size={24} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="p-8 space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="space-y-2">
                                    <label className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-2">
                                        <FiLayers /> Model Name *
                                    </label>
                                    <input
                                        required
                                        type="text"
                                        placeholder="e.g. Moulding, Handmade"
                                        className="w-full px-4 py-3 border border-slate-200 rounded-xl text-lg font-bold focus:outline-none focus:ring-2 focus:ring-primary/20"
                                        value={formData.name}
                                        onChange={e => setFormData({ ...formData, name: e.target.value })}
                                    />
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-2">
                                        <FiPercent /> Touch % *
                                    </label>
                                    <input
                                        required
                                        type="number"
                                        step="0.01"
                                        placeholder="91.60"
                                        className="w-full px-4 py-3 border border-slate-200 rounded-xl text-lg font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20"
                                        value={formData.touchPercent}
                                        onChange={e => handleTouchChange(e.target.value)}
                                    />
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-2">
                                        <FiGrid /> Category Name *
                                    </label>
                                    <select
                                        required
                                        className="w-full px-4 py-3 border border-slate-200 rounded-xl text-lg font-bold focus:outline-none focus:ring-2 focus:ring-primary/20 bg-white"
                                        value={formData.categoryId}
                                        onChange={e => setFormData({ ...formData, categoryId: e.target.value })}
                                    >
                                        <option value="">Select Category</option>
                                        {categories.map(cat => (
                                            <option key={cat.id} value={cat.id}>{cat.name}</option>
                                        ))}
                                    </select>
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-2">
                                        <FiHash /> Touch Code
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="#090500"
                                        className="w-full px-4 py-3 border border-slate-200 rounded-xl text-lg font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20"
                                        value={formData.touchCode}
                                        onChange={e => setFormData({ ...formData, touchCode: e.target.value })}
                                    />
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-2">
                                    <FiImage /> Model Showcase Image
                                </label>
                                <div
                                    onClick={() => fileInputRef.current.click()}
                                    className="relative h-48 bg-slate-50 border-2 border-dashed border-slate-200 rounded-2xl flex flex-col items-center justify-center cursor-pointer hover:border-slate-400 transition-all overflow-hidden group/img"
                                >
                                    {imagePreview ? (
                                        <img src={imagePreview} alt="Preview" className="w-full h-full object-contain" />
                                    ) : (
                                        <div className="text-center">
                                            <FiPlus className="mx-auto text-3xl text-slate-300 mb-2" />
                                            <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Select Image</span>
                                        </div>
                                    )}
                                    {imagePreview && (
                                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/img:opacity-100 flex items-center justify-center transition-all">
                                            <span className="text-white text-xs font-black uppercase tracking-tighter">Replace Image</span>
                                        </div>
                                    )}
                                </div>
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={handleImageChange}
                                />
                            </div>

                            <div className="flex gap-4 pt-4">
                                <button
                                    type="button"
                                    onClick={() => { setIsModalOpen(false); resetForm(); }}
                                    className="flex-1 px-6 py-3 border border-slate-300 rounded-xl font-bold text-slate-600 hover:bg-slate-50 transition-all uppercase tracking-widest text-xs"
                                >
                                    Dismiss
                                </button>
                                <button
                                    type="submit"
                                    className="flex-1 px-6 py-3 rounded-xl font-black text-white flex items-center justify-center gap-3 shadow-xl hover:-translate-y-0.5 transition-all active:scale-95 uppercase tracking-tighter"
                                    style={{ backgroundColor: theme.primaryColor }}
                                >
                                    <FiCheckCircle size={20} />
                                    {editingModel ? 'Update Model' : 'Save Model'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
