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
        <div ref={moduleRef} className={`flex flex-col bg-slate-50 transition-all duration-300 ${isModuleFullscreen ? 'h-screen' : 'h-[calc(100vh-245px)] rounded-xl shadow-md border border-slate-200 overflow-hidden'}`}>
            {/* Header - Fixed */}
            <div className="flex-none p-4 sm:p-6 pb-0">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                    <div>
                        <h1 className="text-2xl font-black text-slate-800 tracking-tight flex items-center gap-2">
                            <div className="p-2 rounded-lg bg-primary-light/10 text-primary border border-primary/10 shadow-sm">
                                <FiHexagon size={24} />
                            </div>
                            Stone Master
                        </h1>
                        <p className="text-slate-500 text-xs font-bold uppercase tracking-widest mt-1.5 ml-1">{filteredStones.length} Records found</p>
                    </div>
                    <div className="flex gap-3 items-center w-full md:w-auto">
                        <button onClick={() => openModal()} className="btn btn-primary shadow-lg shadow-primary/20 flex-1 md:flex-none h-11 px-6 uppercase font-black text-[10px] tracking-widest">
                            <FiPlus className="text-lg" /> Add Stone
                        </button>
                        <div className="hidden md:block w-px h-8 bg-slate-200 mx-1"></div>
                        <button
                            onClick={() => toggleFullScreen(moduleRef.current)}
                            className="p-2.5 bg-white border border-slate-200 text-slate-500 hover:text-primary hover:border-primary/30 rounded-xl transition-all shadow-sm group h-11"
                            title={isModuleFullscreen ? "Exit Module View" : "Module Focus View"}
                        >
                            {isModuleFullscreen ? <FiMinimize2 size={20} /> : <FiMaximize2 size={20} />}
                        </button>
                    </div>
                </div>

                <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-2 mb-6">
                    <div className="flex items-center gap-3 bg-slate-50/50 px-4 py-2.5 rounded-lg border border-slate-100 transition-all focus-within:bg-white focus-within:ring-2 focus-within:ring-primary/10">
                        <FiSearch className="text-slate-400" />
                        <input
                            type="text"
                            placeholder="Search by stone name or type..."
                            className="flex-1 bg-transparent text-sm focus:outline-none text-slate-700 font-bold placeholder:font-medium placeholder:text-slate-400"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                </div>
            </div>

            {/* Table Area - Scrollable */}
            <div className="flex-1 overflow-y-auto custom-scrollbar px-4 sm:px-6 pb-6">
                <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden relative">
                    <table className="table-modern w-full border-collapse">
                        <thead className="sticky top-0 z-20 shadow-sm">
                            <tr className="bg-slate-50">
                                <th className="bg-slate-50/95 backdrop-blur-sm first:rounded-tl-xl text-left py-4 px-6 border-b border-slate-200">Stone Name</th>
                                <th className="bg-slate-50/95 backdrop-blur-sm text-left py-4 px-6 border-b border-slate-200">Type</th>
                                <th className="bg-slate-50/95 backdrop-blur-sm text-left py-4 px-6 border-b border-slate-200">Attributes</th>
                                <th className="bg-slate-50/95 backdrop-blur-sm text-right py-4 px-6 border-b border-slate-200">Default Rate</th>
                                <th className="bg-slate-50/95 backdrop-blur-sm text-left py-4 px-6 border-b border-slate-200">Description</th>
                                <th className="bg-slate-50/95 backdrop-blur-sm last:rounded-tr-xl text-right py-4 px-6 border-b border-slate-200">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr><td colSpan="6" className="text-center py-20 text-slate-400 font-medium">
                                    <div className="flex flex-col items-center gap-3 animate-pulse">
                                        <div className="w-10 h-10 rounded-full border-2 border-slate-200 border-t-primary animate-spin"></div>
                                        Fetching stone data...
                                    </div>
                                </td></tr>
                            ) : filteredStones.length === 0 ? (
                                <tr><td colSpan="6" className="text-center py-24 text-slate-400 italic">
                                    <div className="flex flex-col items-center gap-2 disappear">
                                        <FiHexagon size={48} className="text-slate-100 mb-2" />
                                        <span className="font-bold text-slate-300">No matching stones found.</span>
                                    </div>
                                </td></tr>
                            ) : (
                                filteredStones.map((stone) => (
                                    <tr key={stone.id} className="hover:bg-slate-50/80 transition-colors group">
                                        <td className="font-black text-slate-800 py-4 px-6">
                                            <div className="flex items-center gap-4">
                                                <div className="w-10 h-10 rounded-xl bg-slate-50 text-slate-400 flex items-center justify-center border border-slate-100 group-hover:border-primary/20 group-hover:bg-primary-light/5 group-hover:text-primary transition-all shadow-sm">
                                                    <FiHexagon size={18} />
                                                </div>
                                                <span className="tracking-tight">{stone.name}</span>
                                            </div>
                                        </td>
                                        <td className="py-4 px-6">
                                            <span className="px-2.5 py-1 rounded-md bg-blue-50 text-blue-600 text-[10px] font-black uppercase tracking-widest border border-blue-100/50 shadow-sm">
                                                {stone.type?.name || 'GENERIC'}
                                            </span>
                                        </td>
                                        <td className="py-4 px-6">
                                            <div className="flex flex-wrap gap-1.5 max-w-[280px]">
                                                {stone.cut && <span className="text-[9px] uppercase font-black px-1.5 py-0.5 bg-indigo-50 text-indigo-600 rounded-md border border-indigo-100/50">Cut: {stone.cut.name}</span>}
                                                {stone.color && <span className="text-[9px] uppercase font-black px-1.5 py-0.5 bg-amber-50 text-amber-600 rounded-md border border-amber-100/50">Col: {stone.color.name}</span>}
                                                {stone.clarity && <span className="text-[9px] uppercase font-black px-1.5 py-0.5 bg-purple-50 text-purple-600 rounded-md border border-purple-100/50">Cla: {stone.clarity.name}</span>}
                                                {stone.caratRange && <span className="text-[9px] uppercase font-black px-1.5 py-0.5 bg-slate-50 text-slate-500 rounded-md border border-slate-100">Ct: {stone.caratRange}</span>}
                                            </div>
                                        </td>
                                        <td className="text-right font-black text-slate-700 font-mono py-4 px-6 text-sm">
                                            ₹ {parseFloat(stone.defaultRate).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                        </td>
                                        <td className="py-4 px-6">
                                            <p className="text-slate-500 text-xs truncate max-w-[200px] font-medium italic group-hover:text-slate-700 transition-colors">
                                                {stone.description || 'No description provided'}
                                            </p>
                                        </td>
                                        <td className="text-right py-4 px-6">
                                            <div className="flex justify-end gap-2">
                                                <button onClick={() => openModal(stone)} className="w-10 h-10 flex items-center justify-center hover:bg-slate-100 rounded-xl text-slate-500 hover:text-primary transition-all border border-transparent hover:border-slate-200">
                                                    <FiEdit size={16} />
                                                </button>
                                                <button onClick={() => handleDelete(stone.id)} className="w-10 h-10 flex items-center justify-center hover:bg-red-50 rounded-xl text-slate-400 hover:text-red-500 transition-all border border-transparent hover:border-red-100">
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
