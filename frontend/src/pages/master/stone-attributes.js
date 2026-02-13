import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import api from '@/lib/api';
import { FiPlus, FiTrash2, FiLayers, FiHexagon, FiDisc, FiTrendingUp, FiActivity } from 'react-icons/fi';
import { useTheme } from '@/context/ThemeContext';

function AttributeManager({ title, endpoint, icon: Icon }) {
    const { theme } = useTheme();
    const [items, setItems] = useState([]);
    const [newItem, setNewItem] = useState('');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchItems();
    }, []);

    const fetchItems = async () => {
        try {
            const res = await api.get(endpoint);
            setItems(res.data);
        } catch (error) {
            console.error(`Error fetching ${title}:`, error);
        } finally {
            setLoading(false);
        }
    };

    const handleAdd = async (e) => {
        e.preventDefault();
        if (!newItem.trim()) return;
        try {
            await api.post(endpoint, { name: newItem });
            setNewItem('');
            fetchItems();
        } catch (error) {
            alert(error.response?.data?.error || `Failed to add ${title}`);
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Are you sure?')) return;
        try {
            await api.delete(`${endpoint}/${id}`);
            fetchItems();
        } catch (error) {
            alert(error.response?.data?.error || `Failed to delete ${title}`);
        }
    };

    return (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
            <div className="flex items-center gap-3 mb-6">
                <div
                    className="w-10 h-10 rounded-lg flex items-center justify-center transition-colors"
                    style={{ backgroundColor: theme.primaryColor + '15', color: theme.primaryColor }}
                >
                    <Icon size={20} />
                </div>
                <div>
                    <h3 className="text-lg font-bold text-slate-800">{title}</h3>
                    <p className="text-sm text-slate-500">Manage {title.toLowerCase()} options</p>
                </div>
            </div>

            <form onSubmit={handleAdd} className="flex gap-2 mb-6">
                <input
                    type="text"
                    value={newItem}
                    onChange={(e) => setNewItem(e.target.value)}
                    placeholder={`Add new ${title.toLowerCase()}...`}
                    className="flex-1 px-4 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:border-transparent text-sm"
                    style={{ '--tw-ring-color': theme.primaryColor + '40' }}
                />
                <button
                    type="submit"
                    disabled={!newItem.trim()}
                    className="text-white px-4 py-2 rounded-lg font-medium flex items-center gap-2 transition-all hover:opacity-90 disabled:opacity-50"
                    style={{ backgroundColor: theme.primaryColor }}
                >
                    <FiPlus /> Add
                </button>
            </form>

            <div className="space-y-2 max-h-[400px] overflow-y-auto custom-scrollbar">
                {items.length === 0 && !loading ? (
                    <div className="text-center py-8 text-slate-400 italic">No items found</div>
                ) : (
                    items.map(item => (
                        <div key={item.id} className="flex items-center justify-between p-3 bg-slate-50 border border-transparent rounded-lg group hover:bg-slate-100 transition-colors">
                            <span className="font-medium text-slate-700">{item.name}</span>
                            <button
                                onClick={() => handleDelete(item.id)}
                                className="text-slate-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all p-1"
                            >
                                <FiTrash2 />
                            </button>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
}

export default function StoneAttributes() {
    const { theme } = useTheme();

    return (
        <div className="min-h-screen bg-slate-50 pb-20">
            <Head>
                <title>Stone Attributes | Jewellery ERP</title>
            </Head>

            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <div className="mb-8">
                    <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                        <FiLayers style={{ color: theme.primaryColor }} />
                        Stone Attributes
                    </h1>
                    <p className="text-slate-500 text-sm mt-1">Manage standard attributes for stones</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <AttributeManager
                        title="Stone Types"
                        endpoint="/stone-attributes/types"
                        icon={FiHexagon}
                    />
                    <AttributeManager
                        title="Stone Cuts"
                        endpoint="/stone-attributes/cuts"
                        icon={FiActivity}
                    />
                    <AttributeManager
                        title="Stone Colors"
                        endpoint="/stone-attributes/colors"
                        icon={FiDisc}
                    />
                    <AttributeManager
                        title="Stone Clarities"
                        endpoint="/stone-attributes/clarities"
                        icon={FiTrendingUp}
                    />
                </div>
            </main>
        </div>
    );
}
