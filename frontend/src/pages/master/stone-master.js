import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import api from '@/lib/api';
import { FiPlus, FiEdit2, FiTrash2, FiSearch, FiHexagon, FiX, FiSave, FiAlertCircle, FiMaximize2, FiMinimize2 } from 'react-icons/fi';
import SearchableSelect from '@/components/SearchableSelect';
import { useTheme } from '@/context/ThemeContext';
import { useFullScreen } from '@/hooks/useFullScreen';

export default function StoneMaster() {
    const { theme } = useTheme();
    const moduleRef = useRef(null);
    const { isModuleFullscreen, toggleFullScreen } = useFullScreen();
    const [stones, setStones] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingId, setEditingId] = useState(null);

    // Master Lists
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

    useEffect(() => {
        fetchStones();
        fetchAttributes();
    }, []);

    const fetchStones = async () => {
        try {
            const res = await api.get('/stones');
            setStones(res.data);
            setLoading(false);
        } catch (error) {
            console.error('Error fetching stones:', error);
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

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            if (editingId) {
                await api.put(`/stones/${editingId}`, formData);
            } else {
                await api.post('/stones', formData);
            }
            fetchStones();
            closeModal();
        } catch (error) {
            console.error('Error saving stone:', error);
            alert(error.response?.data?.error || 'Failed to save stone');
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Are you sure you want to delete this stone?')) return;
        try {
            await api.delete(`/stones/${id}`);
            fetchStones();
        } catch (error) {
            console.error('Error deleting stone:', error);
            alert(error.response?.data?.error || 'Failed to delete stone');
        }
    };

    const openModal = (stone = null) => {
        if (stone) {
            setEditingId(stone.id);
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
            setEditingId(null);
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
        }
        setIsModalOpen(true);
    };

    const closeModal = () => {
        setIsModalOpen(false);
        setEditingId(null);
    };

    const filteredStones = stones.filter(s =>
        s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (s.type?.name || '').toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <div ref={moduleRef} className={`flex flex-col bg-white dark:bg-slate-900 overflow-hidden ${isModuleFullscreen ? 'h-screen p-6 overflow-auto' : 'h-[calc(100vh-245px)] p-4 sm:p-6 rounded-lg shadow-sm border border-gray-200'}`}>
            <Head>
                <title>Stone Master | Jewellery ERP</title>
            </Head>

            <main className="max-w-7xl mx-auto px-4 md:px-8 w-full">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
                    <div>
                        <h1 className="text-2xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
                            <FiHexagon style={{ color: theme.primaryColor }} />
                            Stone Master
                        </h1>
                        <p className="text-slate-500 text-sm mt-1 dark:text-slate-400">Manage stone types, rates, and specifications</p>
                    </div>
                    <div className="flex gap-3">
                        <a href="/master/stone-attributes" className="bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-600 px-4 py-2.5 rounded-lg shadow-sm font-medium flex items-center justify-center gap-2 transition-colors hover:bg-slate-50 dark:hover:bg-slate-700 h-[42px] flex items-center">
                            Attributes Master
                        </a>
                        <button
                            onClick={() => openModal()}
                            className="text-white px-4 py-2.5 rounded-lg shadow-sm font-medium flex items-center justify-center gap-2 transition-all hover:opacity-90 h-[42px]"
                            style={{ backgroundColor: theme.primaryColor }}
                        >
                            <FiPlus size={18} />
                            Add New Stone
                        </button>
                        <button
                            onClick={() => toggleFullScreen(moduleRef.current)}
                            className="p-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-primary hover:border-primary/30 rounded-xl transition-all shadow-sm group h-[42px] flex items-center"
                            title={isModuleFullscreen ? "Exit Module View" : "Module Focus View"}
                        >
                            {isModuleFullscreen ? <FiMinimize2 size={20} /> : <FiMaximize2 size={20} />}
                        </button>
                    </div>
                </div>

                {/* Search & Filter */}
                <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-4 mb-6">
                    <div className="relative max-w-md">
                        <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            placeholder="Search stones..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full pl-10 pr-4 py-2 rounded-lg border border-slate-200 dark:border-slate-600 dark:bg-slate-700 focus:outline-none focus:ring-2 focus:border-transparent transition-all"
                            style={{ '--tw-ring-color': theme.primaryColor + '40' }}
                        />
                    </div>
                </div>

                {/* Stones Grid */}
                {loading ? (
                    <div className="text-center py-20 text-slate-500">Loading stones...</div>
                ) : filteredStones.length === 0 ? (
                    <div className="text-center py-20 bg-white dark:bg-slate-800 rounded-xl border border-dashed border-slate-300 dark:border-slate-700">
                        <div className="mx-auto w-16 h-16 bg-slate-100 dark:bg-slate-700 rounded-full flex items-center justify-center mb-4">
                            <FiHexagon size={24} className="text-slate-400" />
                        </div>
                        <h3 className="text-lg font-medium text-slate-900 dark:text-white">No stones found</h3>
                        <p className="text-slate-500 mt-1">Get started by creating a new stone type.</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pb-20">
                        {filteredStones.map(stone => (
                            <div key={stone.id} className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-5 hover:shadow-md transition-shadow group">
                                <div className="flex justify-between items-start mb-4">
                                    <div className="flex items-center gap-3">
                                        <div className={`w-10 h-10 rounded-lg flex items-center justify-center text-lg font-bold bg-slate-100 text-slate-600`}>
                                            {stone.name.charAt(0)}
                                        </div>
                                        <div>
                                            <h3 className="font-bold text-slate-800 dark:text-white">{stone.name}</h3>
                                            <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-400 font-medium">
                                                {stone.type?.name || 'Unknown Type'}
                                            </span>
                                        </div>
                                    </div>
                                    <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <button onClick={() => openModal(stone)} className="p-1.5 text-slate-400 hover:text-primary hover:bg-slate-50 rounded-lg transition-colors">
                                            <FiEdit2 size={16} />
                                        </button>
                                        <button onClick={() => handleDelete(stone.id)} className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                                            <FiTrash2 size={16} />
                                        </button>
                                    </div>
                                </div>

                                <div className="space-y-3">
                                    <div className="flex justify-between items-center text-sm">
                                        <span className="text-slate-500 dark:text-slate-400">Default Rate</span>
                                        <span className="font-mono font-bold text-slate-700 dark:text-slate-200">
                                            ₹{parseFloat(stone.defaultRate).toLocaleString()}
                                        </span>
                                    </div>

                                    {(stone.cut || stone.color || stone.clarity) && (
                                        <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-700">
                                            {stone.cut && (
                                                <span className="px-2 py-1 bg-blue-50 text-blue-600 text-[10px] font-bold uppercase tracking-wider rounded">Cut: {stone.cut.name}</span>
                                            )}
                                            {stone.color && (
                                                <span className="px-2 py-1 bg-amber-50 text-amber-600 text-[10px] font-bold uppercase tracking-wider rounded">Color: {stone.color.name}</span>
                                            )}
                                            {stone.clarity && (
                                                <span className="px-2 py-1 bg-purple-50 text-purple-600 text-[10px] font-bold uppercase tracking-wider rounded">Clarity: {stone.clarity.name}</span>
                                            )}
                                        </div>
                                    )}

                                    {stone.caratRange && (
                                        <div className="pt-2 border-t border-slate-100 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400">
                                            <span className="font-semibold">Range:</span> {stone.caratRange} ct
                                        </div>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </main>

            {/* Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                    <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in duration-200">
                        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center bg-slate-50 dark:bg-slate-800/50">
                            <h3 className="font-bold text-lg text-slate-800 dark:text-white flex items-center gap-2">
                                {editingId ? <FiEdit2 /> : <FiPlus />}
                                {editingId ? 'Edit Stone' : 'Add New Stone'}
                            </h3>
                            <button onClick={closeModal} className="text-slate-400 hover:text-slate-600 transition-colors">
                                <FiX size={20} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="p-6 space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div className="col-span-2">
                                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Stone Name <span className="text-red-500">*</span></label>
                                    <input
                                        type="text"
                                        required
                                        value={formData.name}
                                        onChange={e => setFormData({ ...formData, name: e.target.value })}
                                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 dark:bg-slate-700 focus:outline-none focus:ring-2 focus:border-transparent"
                                        style={{ '--tw-ring-color': theme.primaryColor + '40' }}
                                        placeholder="e.g. Diamond Round, Blue Sapphire"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Type <span className="text-red-500">*</span></label>
                                    <SearchableSelect
                                        required
                                        options={types.map(t => ({ value: t.id, label: t.name }))}
                                        value={types.find(t => t.id == formData.typeId) || null}
                                        onChange={(selected) => setFormData({ ...formData, typeId: selected?.value || '' })}
                                        placeholder="Select Type"
                                        className="w-full"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Default Rate (₹)</label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        value={formData.defaultRate}
                                        onChange={e => setFormData({ ...formData, defaultRate: e.target.value })}
                                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 dark:bg-slate-700 focus:outline-none focus:ring-2 focus:border-transparent"
                                        style={{ '--tw-ring-color': theme.primaryColor + '40' }}
                                        placeholder="0.00"
                                    />
                                </div>

                                {/* New Fields */}
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Cut</label>
                                    <SearchableSelect
                                        options={cuts.map(c => ({ value: c.id, label: c.name }))}
                                        value={cuts.find(c => c.id == formData.cutId) || null}
                                        onChange={(selected) => setFormData({ ...formData, cutId: selected?.value || '' })}
                                        placeholder="Select Cut"
                                        className="w-full"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Color</label>
                                    <SearchableSelect
                                        options={colors.map(c => ({ value: c.id, label: c.name }))}
                                        value={colors.find(c => c.id == formData.colorId) || null}
                                        onChange={(selected) => setFormData({ ...formData, colorId: selected?.value || '' })}
                                        placeholder="Select Color"
                                        className="w-full"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Clarity</label>
                                    <SearchableSelect
                                        options={clarities.map(c => ({ value: c.id, label: c.name }))}
                                        value={clarities.find(c => c.id == formData.clarityId) || null}
                                        onChange={(selected) => setFormData({ ...formData, clarityId: selected?.value || '' })}
                                        placeholder="Select Clarity"
                                        className="w-full"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Carat Range</label>
                                    <input
                                        type="text"
                                        value={formData.caratRange}
                                        onChange={e => setFormData({ ...formData, caratRange: e.target.value })}
                                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 dark:bg-slate-700 focus:outline-none focus:ring-2 focus:border-transparent"
                                        style={{ '--tw-ring-color': theme.primaryColor + '40' }}
                                        placeholder="e.g. 0.01 - 0.05"
                                    />
                                </div>

                                <div className="col-span-2">
                                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Description</label>
                                    <textarea
                                        rows="2"
                                        value={formData.description}
                                        onChange={e => setFormData({ ...formData, description: e.target.value })}
                                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 dark:bg-slate-700 focus:outline-none focus:ring-2 focus:border-transparent"
                                        style={{ '--tw-ring-color': theme.primaryColor + '40' }}
                                        placeholder="Additional details..."
                                    />
                                </div>
                            </div>

                            <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-700">
                                <button
                                    type="button"
                                    onClick={closeModal}
                                    className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="px-6 py-2 text-white rounded-lg font-bold shadow-lg transition-all active:scale-95 flex items-center gap-2"
                                    style={{ backgroundColor: theme.primaryColor, boxShadow: `0 10px 15px -3px ${theme.primaryColor}50` }}
                                >
                                    <FiSave />
                                    {editingId ? 'Update Stone' : 'Save Stone'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div >
            )
            }
        </div >
    );
}
