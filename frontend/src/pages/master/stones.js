import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { FiPlus, FiEdit, FiTrash2, FiSearch, FiHexagon } from 'react-icons/fi';
import { toast } from 'react-toastify';
import SearchableSelect from '@/components/SearchableSelect';
import { showDeleteConfirm } from '@/utils/sweetAlert';

export default function StoneMaster() {
    const [stones, setStones] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [showModal, setShowModal] = useState(false);
    const [editingStone, setEditingStone] = useState(null);

    // Attributes
    const [types, setTypes] = useState([]);
    const [cuts, setCuts] = useState([]);
    const [colors, setColors] = useState([]);
    const [clarities, setClarities] = useState([]);

    const [formData, setFormData] = useState({
        name: '',
        typeId: '',
        defaultRate: '',
        cutId: '',
        colorId: '',
        clarityId: '',
        caratRange: '',
        description: ''
    });

    const fetchStones = async () => {
        try {
            const { data } = await api.get('/stones');
            setStones(data);
        } catch (error) {
            toast.error('Failed to fetch stones');
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    const fetchAttributes = async () => {
        try {
            const [t, c, co, cl] = await Promise.all([
                api.get('/stone-attributes/types'),
                api.get('/stone-attributes/cuts'),
                api.get('/stone-attributes/colors'),
                api.get('/stone-attributes/clarities')
            ]);
            setTypes(t.data);
            setCuts(c.data);
            setColors(co.data);
            setClarities(cl.data);
        } catch (error) {
            console.error('Error fetching attributes:', error);
        }
    };

    useEffect(() => {
        fetchStones();
        fetchAttributes();
    }, []);

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            const payload = {
                ...formData,
                typeId: formData.typeId ? parseInt(formData.typeId) : null,
                cutId: formData.cutId ? parseInt(formData.cutId) : null,
                colorId: formData.colorId ? parseInt(formData.colorId) : null,
                clarityId: formData.clarityId ? parseInt(formData.clarityId) : null,
                defaultRate: formData.defaultRate ? parseFloat(formData.defaultRate) : 0
            };

            if (editingStone) {
                await api.put(`/stones/${editingStone.id}`, payload);
                toast.success('Stone updated successfully');
            } else {
                await api.post('/stones', payload);
                toast.success('Stone created successfully');
            }
            setShowModal(false);
            resetForm();
            fetchStones();
        } catch (error) {
            const msg = error.response?.data?.message || error.response?.data?.error || 'Operation failed';
            toast.error(msg);
        }
    };



    const handleDelete = async (id) => {
        const result = await showDeleteConfirm('Are you sure you want to delete this stone?');
        if (!result.isConfirmed) return;

        try {
            await api.delete(`/stones/${id}`);
            toast.success('Stone deactivated successfully');
            fetchStones();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to delete stone');
        }
    };

    const resetForm = () => {
        setFormData({
            name: '',
            typeId: '',
            defaultRate: '',
            cutId: '',
            colorId: '',
            clarityId: '',
            caratRange: '',
            description: ''
        });
        setEditingStone(null);
    };

    const openModal = (stone = null) => {
        if (stone) {
            setEditingStone(stone);
            setFormData({
                name: stone.name,
                typeId: stone.typeId || '',
                defaultRate: stone.defaultRate,
                cutId: stone.cutId || '',
                colorId: stone.colorId || '',
                clarityId: stone.clarityId || '',
                caratRange: stone.caratRange || '',
                description: stone.description || ''
            });
        } else {
            resetForm();
        }
        setShowModal(true);
    };

    const filteredStones = stones.filter(s =>
        s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (s.type?.name || '').toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <div>
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">Stone Master</h1>
                    <p className="text-slate-500 text-sm mt-1">Manage precious and semi-precious stones</p>
                </div>
                <button onClick={() => openModal()} className="btn btn-primary">
                    <FiPlus className="text-lg" /> Add Stone
                </button>
            </div>

            <div className="card mb-6">
                <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-100">
                    <FiSearch className="text-slate-400" />
                    <input
                        type="text"
                        placeholder="Search stones..."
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
                            <th>Stone Name</th>
                            <th>Type</th>
                            <th>Attributes</th>
                            <th className="text-right">Default Rate</th>
                            <th>Description</th>
                            <th className="text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr><td colSpan="6" className="text-center py-8">Loading...</td></tr>
                        ) : filteredStones.length === 0 ? (
                            <tr><td colSpan="6" className="text-center py-8 text-slate-500">No stones found.</td></tr>
                        ) : (
                            filteredStones.map((stone) => (
                                <tr key={stone.id}>
                                    <td className="font-medium text-slate-700">
                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded bg-primary-light/20 flex items-center justify-center text-primary">
                                                <FiHexagon />
                                            </div>
                                            {stone.name}
                                        </div>
                                    </td>
                                    <td>
                                        <span className="badge badge-primary">
                                            {stone.type?.name || '-'}
                                        </span>
                                    </td>
                                    <td>
                                        <div className="flex flex-wrap gap-1">
                                            {stone.cut && <span className="text-xs px-1.5 py-0.5 bg-blue-50 text-blue-600 rounded">Cut: {stone.cut.name}</span>}
                                            {stone.color && <span className="text-xs px-1.5 py-0.5 bg-amber-50 text-amber-600 rounded">Col: {stone.color.name}</span>}
                                            {stone.clarity && <span className="text-xs px-1.5 py-0.5 bg-purple-50 text-purple-600 rounded">Cla: {stone.clarity.name}</span>}
                                            {stone.caratRange && <span className="text-xs px-1.5 py-0.5 bg-gray-50 text-gray-600 rounded">Ct: {stone.caratRange}</span>}
                                        </div>
                                    </td>
                                    <td className="text-right font-medium">
                                        {parseFloat(stone.defaultRate).toFixed(2)}
                                    </td>
                                    <td className="text-slate-500 text-sm truncate max-w-xs">
                                        {stone.description || '-'}
                                    </td>
                                    <td className="text-right">
                                        <div className="flex justify-end gap-2">
                                            <button onClick={() => openModal(stone)} className="p-2 hover:bg-slate-100 rounded text-slate-600 transition-colors">
                                                <FiEdit />
                                            </button>
                                            <button onClick={() => handleDelete(stone.id)} className="p-2 hover:bg-red-50 rounded text-red-500 transition-colors">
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
                    <div className="bg-white rounded-xl shadow-xl w-full max-w-lg">
                        <div className="p-5 border-b border-gray-100 flex justify-between items-center">
                            <h3 className="font-bold text-lg text-slate-800">
                                {editingStone ? 'Edit Stone' : 'Add New Stone'}
                            </h3>
                            <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600">&times;</button>
                        </div>
                        <form onSubmit={handleSubmit} className="p-5">
                            <div className="grid grid-cols-2 gap-4">
                                <div className="col-span-2">
                                    <label className="block text-sm font-medium text-slate-700 mb-1.5">Stone Name <span className="text-red-500">*</span></label>
                                    <input
                                        autoFocus
                                        required
                                        type="text"
                                        className="input w-full"
                                        placeholder="e.g. Diamond, Ruby"
                                        value={formData.name}
                                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                    />
                                </div>

                                <div className="col-span-1">
                                    <label className="block text-sm font-medium text-slate-700 mb-1.5">Type <span className="text-red-500">*</span></label>
                                    <SearchableSelect
                                        required
                                        options={types.map(t => ({ value: t.id, label: t.name }))}
                                        value={formData.typeId}
                                        onChange={(val) => setFormData({ ...formData, typeId: val })}
                                        placeholder="Select Type"
                                        className="w-full"
                                    />
                                </div>

                                <div className="col-span-1">
                                    <label className="block text-sm font-medium text-slate-700 mb-1.5">Default Rate</label>
                                    <input
                                        type="number"
                                        className="input w-full"
                                        placeholder="0.00"
                                        value={formData.defaultRate}
                                        onChange={(e) => setFormData({ ...formData, defaultRate: e.target.value })}
                                    />
                                </div>

                                <div className="col-span-1">
                                    <label className="block text-sm font-medium text-slate-700 mb-1.5">Cut</label>
                                    <SearchableSelect
                                        options={cuts.map(c => ({ value: c.id, label: c.name }))}
                                        value={formData.cutId}
                                        onChange={(val) => setFormData({ ...formData, cutId: val })}
                                        placeholder="Select Cut"
                                        className="w-full"
                                    />
                                </div>

                                <div className="col-span-1">
                                    <label className="block text-sm font-medium text-slate-700 mb-1.5">Color</label>
                                    <SearchableSelect
                                        options={colors.map(c => ({ value: c.id, label: c.name }))}
                                        value={formData.colorId}
                                        onChange={(val) => setFormData({ ...formData, colorId: val })}
                                        placeholder="Select Color"
                                        className="w-full"
                                    />
                                </div>

                                <div className="col-span-1">
                                    <label className="block text-sm font-medium text-slate-700 mb-1.5">Clarity</label>
                                    <SearchableSelect
                                        options={clarities.map(c => ({ value: c.id, label: c.name }))}
                                        value={formData.clarityId}
                                        onChange={(val) => setFormData({ ...formData, clarityId: val })}
                                        placeholder="Select Clarity"
                                        className="w-full"
                                    />
                                </div>

                                <div className="col-span-1">
                                    <label className="block text-sm font-medium text-slate-700 mb-1.5">Carat Range</label>
                                    <input
                                        type="text"
                                        className="input w-full"
                                        placeholder="0.01 - 0.05"
                                        value={formData.caratRange}
                                        onChange={(e) => setFormData({ ...formData, caratRange: e.target.value })}
                                    />
                                </div>

                                <div className="col-span-2">
                                    <label className="block text-sm font-medium text-slate-700 mb-1.5">Description</label>
                                    <textarea
                                        className="input w-full h-20 resize-none"
                                        placeholder="Optional details..."
                                        value={formData.description}
                                        onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                    />
                                </div>
                            </div>

                            <div className="flex justify-end gap-3 pt-4 border-t border-gray-100 mt-4">
                                <button type="button" onClick={() => setShowModal(false)} className="btn btn-secondary">Cancel</button>
                                <button type="submit" className="btn btn-primary">{editingStone ? 'Update' : 'Create'}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
