import { useState, useEffect, useRef } from 'react';
import { useFullScreen } from '@/hooks/useFullScreen';
import { useTheme } from '@/context/ThemeContext';
import api from '@/lib/api';
import { showDeleteConfirm } from '@/utils/sweetAlert';
import { FiPlus, FiEdit, FiTrash2, FiSearch, FiLayers, FiMaximize2, FiMinimize2 } from 'react-icons/fi';
import { toast } from 'react-toastify';

export default function BrandMaster() {
    const { theme } = useTheme();
    const moduleRef = useRef(null);
    const { isModuleFullscreen, toggleFullScreen } = useFullScreen();
    const [brands, setBrands] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [showModal, setShowModal] = useState(false);
    const [editingBrand, setEditingBrand] = useState(null);
    const [formData, setFormData] = useState({ name: '' });

    const fetchBrands = async () => {
        try {
            const { data } = await api.get('/brands');
            setBrands(data);
        } catch (error) {
            toast.error('Failed to fetch brands');
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchBrands();
    }, []);

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            if (editingBrand) {
                await api.put(`/brands/${editingBrand.id}`, formData);
                toast.success('Brand updated successfully');
            } else {
                await api.post('/brands', formData);
                toast.success('Brand created successfully');
            }
            setShowModal(false);
            setFormData({ name: '' });
            setEditingBrand(null);
            fetchBrands();
        } catch (error) {
            const msg = error.response?.data?.message || error.response?.data?.error || 'Operation failed';
            toast.error(msg);
        }
    };

    const handleDelete = async (id) => {
        const result = await showDeleteConfirm('Delete Brand', 'Are you sure you want to delete this brand?');
        if (!result.isConfirmed) return;

        try {
            await api.delete(`/brands/${id}`);
            toast.success('Brand deleted successfully');
            fetchBrands();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to delete brand');
        }
    };

    const openModal = (brand = null) => {
        if (brand) {
            setEditingBrand(brand);
            setFormData({
                name: brand.name
            });
        } else {
            setEditingBrand(null);
            setFormData({ name: '' });
        }
        setShowModal(true);
    };

    const filteredBrands = brands.filter(b =>
        b.name.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <div ref={moduleRef} className={`flex flex-col bg-slate-50 overflow-hidden ${isModuleFullscreen ? 'h-screen p-6 overflow-auto' : 'h-[calc(100vh-245px)] p-4 sm:p-6 rounded-lg shadow-sm border border-gray-200'}`}>
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">Brand Master</h1>
                    <p className="text-slate-500 text-sm mt-1">{filteredBrands.length} brands tracked</p>
                </div>
                <div className="flex gap-3 items-center">
                    <button onClick={() => openModal()} className="btn btn-primary">
                        <FiPlus className="text-lg" /> Add Brand
                    </button>
                    <div className="w-px h-8 bg-slate-200 mx-2"></div>
                    <button
                        onClick={() => toggleFullScreen(moduleRef.current)}
                        className="p-2.5 bg-white border border-slate-200 text-slate-500 hover:text-primary hover:border-primary/30 rounded-xl transition-all shadow-sm group"
                        title={isModuleFullscreen ? "Exit Module View" : "Module Focus View"}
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
                        placeholder="Search brands..."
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
                            <th>Brand Name</th>
                            <th>Products Linked</th>
                            <th className="text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr><td colSpan="3" className="text-center py-8">Loading...</td></tr>
                        ) : filteredBrands.length === 0 ? (
                            <tr><td colSpan="3" className="text-center py-8 text-slate-500">No brands found.</td></tr>
                        ) : (
                            filteredBrands.map((brand) => (
                                <tr key={brand.id}>
                                    <td className="font-medium text-slate-700">
                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded bg-primary-light/20 flex items-center justify-center text-primary">
                                                <FiLayers />
                                            </div>
                                            {brand.name}
                                        </div>
                                    </td>
                                    <td>
                                        <span className="badge badge-info">
                                            {brand._count?.products || 0} Products
                                        </span>
                                    </td>
                                    <td className="text-right">
                                        <div className="flex justify-end gap-2">
                                            <button onClick={() => openModal(brand)} className="p-2 hover:bg-slate-100 rounded text-slate-600 transition-colors">
                                                <FiEdit />
                                            </button>
                                            <button onClick={() => handleDelete(brand.id)} className="p-2 hover:bg-red-50 rounded text-red-500 transition-colors">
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
                                {editingBrand ? 'Edit Brand' : 'Add New Brand'}
                            </h3>
                            <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600">&times;</button>
                        </div>
                        <form onSubmit={handleSubmit} className="p-5">
                            <div className="mb-4">
                                <label className="block text-sm font-medium text-slate-700 mb-1.5">Brand Name <span className="text-red-500">*</span></label>
                                <input
                                    autoFocus
                                    required
                                    type="text"
                                    className="input w-full"
                                    placeholder="e.g. Swatch, Rolex"
                                    value={formData.name}
                                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                />
                            </div>

                            <div className="flex justify-end gap-3 pt-2">
                                <button type="button" onClick={() => setShowModal(false)} className="btn btn-secondary">Cancel</button>
                                <button type="submit" className="btn btn-primary">{editingBrand ? 'Update' : 'Create'}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
