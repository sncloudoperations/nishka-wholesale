import { useState, useEffect, useRef } from 'react';
import { useFullScreen } from '@/hooks/useFullScreen';
import { useTheme } from '@/context/ThemeContext';
import api from '@/lib/api';
import { FiPlus, FiEdit, FiTrash2, FiSearch, FiHexagon, FiMaximize2, FiMinimize2 } from 'react-icons/fi';
import { toast } from 'react-toastify';
import SearchableSelect from '@/components/SearchableSelect';
import { showDeleteConfirm } from '@/utils/sweetAlert';

export default function StoneMaster() {
    const { theme } = useTheme();
    const moduleRef = useRef(null);
    const { isModuleFullscreen, toggleFullScreen } = useFullScreen();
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
        <div ref={moduleRef} className={`flex flex-col bg-slate-50 overflow-hidden ${isModuleFullscreen ? 'h-screen p-6 overflow-auto' : 'h-[calc(100vh-245px)] p-4 sm:p-6 rounded-lg shadow-sm border border-gray-200'}`}>
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Stone Master</h1>
                    <p className="text-slate-500 text-sm mt-1">{filteredStones.length} stones tracked</p>
                </div>
                <div className="flex gap-3 items-center">
                    <button onClick={() => openModal()} className="btn btn-primary shadow-lg shadow-primary/20">
                        <FiPlus className="text-lg" /> Add Stone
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

            <div className="card mb-6 p-4">
                <div className="flex items-center gap-2 bg-slate-50 px-4 py-3 rounded-xl border border-slate-100">
                    <FiSearch className="text-slate-400" />
                    <input
                        type="text"
                        placeholder="Search stones..."
                        className="flex-1 bg-transparent text-sm focus:outline-none text-slate-700 font-medium"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
            </div>

            <div className="card overflow-hidden flex-1">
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
                            <tr><td colSpan="6" className="text-center py-12 text-slate-400">Loading...</td></tr>
                        ) : filteredStones.length === 0 ? (
                            <tr><td colSpan="6" className="text-center py-12 text-slate-400 italic">No stones found.</td></tr>
                        ) : (
                            filteredStones.map((stone) => (
                                <tr key={stone.id} className="hover:bg-slate-50/50">
                                    <td className="font-bold text-slate-800">
                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded-lg bg-primary-light/10 flex items-center justify-center text-primary border border-primary/10">
                                                <FiHexagon />
                                            </div>
                                            {stone.name}
                                        </div>
                                    </td>
                                    <td>
                                        <span className="badge badge-info uppercase tracking-tighter font-bold text-[10px]">
                                            {stone.type?.name || '-'}
                                        </span>
                                    </td>
                                    <td>
                                        <div className="flex flex-wrap gap-1">
                                            {stone.cut && <span className="text-[10px] uppercase font-black px-1.5 py-0.5 bg-blue-50 text-blue-600 rounded">Cut: {stone.cut.name}</span>}
                                            {stone.color && <span className="text-[10px] uppercase font-black px-1.5 py-0.5 bg-amber-50 text-amber-600 rounded">Col: {stone.color.name}</span>}
                                            {stone.clarity && <span className="text-[10px] uppercase font-black px-1.5 py-0.5 bg-purple-50 text-purple-600 rounded">Cla: {stone.clarity.name}</span>}
                                            {stone.caratRange && <span className="text-[10px] uppercase font-black px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded">Ct: {stone.caratRange}</span>}
                                        </div>
                                    </td>
                                    <td className="text-right font-black text-slate-700">
                                        {parseFloat(stone.defaultRate).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                    </td>
                                    <td className="text-slate-500 text-xs truncate max-w-xs font-medium">
                                        {stone.description || '-'}
                                    </td>
                                    <td className="text-right">
                                        <div className="flex justify-end gap-1">
                                            <button onClick={() => openModal(stone)} className="p-2 hover:bg-slate-100 rounded-lg text-slate-600 transition-colors">
                                                <FiEdit />
                                            </button>
                                            <button onClick={() => handleDelete(stone.id)} className="p-2 hover:bg-red-50 rounded-lg text-red-500 transition-colors">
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
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg border border-slate-100 overflow-hidden">
                        <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                            <div>
                                <h3 className="font-black text-xl text-slate-800 tracking-tight">
                                    {editingStone ? 'Edit Stone Detail' : 'Add New Stone'}
                                </h3>
                                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-1">Master Records Management</p>
                            </div>
                            <button onClick={() => setShowModal(false)} className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-slate-200 text-slate-400 transition-colors">&times;</button>
                        </div>
                        <form onSubmit={handleSubmit} className="p-8">
                            <div className="grid grid-cols-2 gap-6">
                                <div className="col-span-2">
                                    <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Stone Name <span className="text-red-500">*</span></label>
                                    <input
                                        autoFocus
                                        required
                                        type="text"
                                        className="input h-12 w-full bg-slate-50 border-slate-100 font-bold text-slate-700 focus:bg-white"
                                        placeholder="e.g. Diamond, Ruby"
                                        value={formData.name}
                                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                    />
                                </div>

                                <div className="col-span-1">
                                    <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Type <span className="text-red-500">*</span></label>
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
                                    <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Default Rate</label>
                                    <input
                                        type="number"
                                        className="input h-12 w-full bg-slate-50 border-slate-100 font-bold text-slate-700 focus:bg-white pr-6 text-right"
                                        placeholder="0.00"
                                        value={formData.defaultRate}
                                        onChange={(e) => setFormData({ ...formData, defaultRate: e.target.value })}
                                    />
                                </div>

                                <div className="col-span-1">
                                    <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Cut</label>
                                    <SearchableSelect
                                        options={cuts.map(c => ({ value: c.id, label: c.name }))}
                                        value={formData.cutId}
                                        onChange={(val) => setFormData({ ...formData, cutId: val })}
                                        placeholder="Select Cut"
                                        className="w-full"
                                    />
                                </div>

                                <div className="col-span-1">
                                    <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Color</label>
                                    <SearchableSelect
                                        options={colors.map(c => ({ value: c.id, label: c.name }))}
                                        value={formData.colorId}
                                        onChange={(val) => setFormData({ ...formData, colorId: val })}
                                        placeholder="Select Color"
                                        className="w-full"
                                    />
                                </div>

                                <div className="col-span-1">
                                    <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Clarity</label>
                                    <SearchableSelect
                                        options={clarities.map(c => ({ value: c.id, label: c.name }))}
                                        value={formData.clarityId}
                                        onChange={(val) => setFormData({ ...formData, clarityId: val })}
                                        placeholder="Select Clarity"
                                        className="w-full"
                                    />
                                </div>

                                <div className="col-span-1">
                                    <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Carat Range</label>
                                    <input
                                        type="text"
                                        className="input h-12 w-full bg-slate-50 border-slate-100 font-bold text-slate-700 focus:bg-white"
                                        placeholder="0.01 - 0.05"
                                        value={formData.caratRange}
                                        onChange={(e) => setFormData({ ...formData, caratRange: e.target.value })}
                                    />
                                </div>

                                <div className="col-span-2">
                                    <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Description</label>
                                    <textarea
                                        className="input h-20 w-full bg-slate-50 border-slate-100 font-bold text-slate-700 focus:bg-white p-4 resize-none"
                                        placeholder="Optional details..."
                                        value={formData.description}
                                        onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                    />
                                </div>
                            </div>

                            <div className="flex justify-end gap-3 pt-8 mt-4 border-t border-slate-50">
                                <button type="button" onClick={() => setShowModal(false)} className="btn btn-secondary h-12 px-8 uppercase font-black text-[10px] tracking-widest">Cancel</button>
                                <button type="submit" className="btn btn-primary h-12 px-8 uppercase font-black text-[10px] tracking-widest shadow-lg shadow-primary/30">{editingStone ? 'Update Detail' : 'Create Stone'}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
