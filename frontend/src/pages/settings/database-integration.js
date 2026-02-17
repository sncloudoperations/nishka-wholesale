import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { FiDatabase, FiLock, FiTerminal, FiPlay, FiCheckCircle, FiFileText, FiRefreshCw, FiChevronRight, FiGrid, FiActivity, FiBox, FiShoppingBag, FiLayers, FiUsers, FiTrendingUp, FiPlus, FiTrash2, FiSave, FiClock, FiAlertCircle } from 'react-icons/fi';

export default function DatabaseIntegration() {
    // Config State
    const [configs, setConfigs] = useState([]);
    const [selectedConfigId, setSelectedConfigId] = useState(null);
    const [isEditing, setIsEditing] = useState(false);

    // Form State
    const [configName, setConfigName] = useState('New Connection');
    const [dbPath, setDbPath] = useState('');
    const [password, setPassword] = useState('');

    // App State
    const [activeTab, setActiveTab] = useState('CONNECTION'); // CONNECTION, HISTORY
    const [history, setHistory] = useState([]);
    const [branchId, setBranchId] = useState('');
    const [branches, setBranches] = useState([]);

    // Status State
    const [loading, setLoading] = useState(false);
    const [testing, setTesting] = useState(false);
    const [previewLoading, setPreviewLoading] = useState(false);
    const [syncing, setSyncing] = useState(false);
    const [connectionOk, setConnectionOk] = useState(false);

    // Data State
    const [previewData, setPreviewData] = useState([]);
    const [previewColumns, setPreviewColumns] = useState([]);
    const [accessTables, setAccessTables] = useState([]);
    const [selectedTable, setSelectedTable] = useState('');
    const [selectedChildTables, setSelectedChildTables] = useState([]);
    const [targetModule, setTargetModule] = useState('PURCHASE');


    const APP_MODULES = [
        { id: 'PURCHASE', name: 'Purchase Invoices', icon: <FiShoppingBag className="text-blue-500" />, accessTable: 'Purchases', defaultChildren: ['Purchasedetails'] },
        { id: 'SKU_STOCK', name: 'SKU Stock (Barcodes)', icon: <FiBox className="text-purple-500" />, accessTable: 'Barcodestock', defaultChildren: ['Barcodestonedetails'] },
        { id: 'SALES', name: 'Sales Invoices', icon: <FiTrendingUp className="text-emerald-500" />, accessTable: 'Sales', defaultChildren: ['Saledetails'] },
        { id: 'CUSTOMER', name: 'Customer Master', icon: <FiUsers className="text-indigo-500" />, accessTable: 'Customer' },
        { id: 'SUPPLIER', name: 'Suppliers Master', icon: <FiLayers className="text-green-500" />, accessTable: 'Suppliers' },
        { id: 'PRODUCT', name: 'Product Master', icon: <FiActivity className="text-amber-500" />, accessTable: 'Productmaster' },
        { id: 'MODEL', name: 'Model Master', icon: <FiLayers className="text-pink-500" />, accessTable: 'Modelmaster' },
        { id: 'CATEGORY', name: 'Categories', icon: <FiGrid className="text-rose-500" />, accessTable: 'Itemmaster' },
    ];

    useEffect(() => {
        fetchBranches();
        fetchConfigs();
        fetchHistory();
    }, []);

    const fetchBranches = async () => {
        try {
            const res = await api.get('/branches');
            setBranches(res.data);
            if (res.data.length > 0) setBranchId(res.data[0].id);
        } catch (err) {
            toast.error('Failed to fetch branches');
        }
    };

    const fetchConfigs = async () => {
        try {
            const res = await api.get('/access-integration/config');
            setConfigs(res.data);
            if (res.data.length > 0 && !selectedConfigId) {
                selectConfig(res.data[0]);
            } else if (res.data.length === 0) {
                startNewConfig();
            }
        } catch (err) {
            console.error('Failed to fetch configs', err);
        }
    };

    const fetchHistory = async () => {
        try {
            const res = await api.get('/access-integration/history');
            setHistory(res.data);
        } catch (err) {
            console.error('Failed to fetch history', err);
        }
    };

    const selectConfig = (config) => {
        setSelectedConfigId(config.id);
        setConfigName(config.name);
        setDbPath(config.dbPath);
        setPassword(config.password || '');
        setConnectionOk(false);
        setAccessTables([]);
        setPreviewData([]);
        setIsEditing(false);
    };

    const startNewConfig = () => {
        setSelectedConfigId(null);
        setConfigName('New Connection');
        setDbPath('');
        setPassword('');
        setConnectionOk(false);
        setAccessTables([]);
        setIsEditing(true);
    };

    const handleSaveConfig = async () => {
        if (!configName || !dbPath) {
            toast.error('Name and Path are required');
            return;
        }
        try {
            const payload = { id: selectedConfigId, name: configName, dbPath, password };
            const res = await api.post('/access-integration/config', payload);
            toast.success('Configuration saved');
            fetchConfigs();
            setIsEditing(false);
            if (!selectedConfigId) {
                setSelectedConfigId(res.data.id); // Select newly created
            }
        } catch (err) {
            toast.error('Failed to save configuration');
        }
    };

    const handleDeleteConfig = async (id) => {
        if (!window.confirm('Are you sure you want to delete this connection?')) return;
        try {
            await api.delete(`/access-integration/config/${id}`);
            toast.success('Configuration deleted');
            fetchConfigs(); // This will auto-select another or new
        } catch (err) {
            toast.error('Failed to delete configuration');
        }
    };

    const handleTestConnection = async () => {
        setTesting(true);
        try {
            const res = await api.post('/access-integration/test-connection', { dbPath, password });
            if (res.data.status === 'success') {
                toast.success('Connection successful!');
                setConnectionOk(true);
                // Auto-save if new or changed
                if (isEditing || !selectedConfigId) {
                    await handleSaveConfig();
                }
                await fetchTables(dbPath, password);
            } else {
                toast.error(`Connection failed: ${res.data.message}`);
                setConnectionOk(false);
            }
        } catch (err) {
            toast.error('Connection failed. Check path and password.');
            setConnectionOk(false);
        } finally {
            setTesting(false);
        }
    };

    const fetchTables = async (path, pwd) => {
        try {
            const res = await api.get('/access-integration/tables', {
                params: { dbPath: path, password: pwd }
            });
            if (res.data.status === 'success') {
                setAccessTables(res.data.tables);
                // Auto set table based on target module
                const mod = APP_MODULES.find(m => m.id === targetModule);
                if (mod) {
                    if (res.data.tables.includes(mod.accessTable)) setSelectedTable(mod.accessTable);
                    if (mod.defaultChildren) {
                        const existing = mod.defaultChildren.filter(t => res.data.tables.includes(t));
                        setSelectedChildTables(existing);
                    } else {
                        setSelectedChildTables([]);
                    }
                } else if (res.data.tables.length > 0) {
                    setSelectedTable(res.data.tables[0]);
                }
            }
        } catch (err) {
            console.error('Failed to fetch tables', err);
        }
    };

    const handlePreview = async () => {
        if (!connectionOk) {
            toast.warning('Please test connection first');
            return;
        }
        setPreviewLoading(true);
        try {
            const res = await api.get('/access-integration/preview', {
                params: { dbPath, password, table: selectedTable }
            });
            if (res.data.status === 'success') {
                setPreviewData(res.data.data);
                setPreviewColumns(res.data.columns || (res.data.data.length > 0 ? Object.keys(res.data.data[0]) : []));
                toast.success(`Fetched ${res.data.data.length} records for preview`);
            } else {
                toast.error(res.data.message);
            }
        } catch (err) {
            toast.error('Failed to fetch preview');
        } finally {
            setPreviewLoading(false);
        }
    };

    const handleSync = async () => {
        if (!branchId) {
            toast.warning('Please select a branch');
            return;
        }
        if (!selectedConfigId) {
            toast.warning('Please select/save a configuration first');
            return;
        }

        setSyncing(true);
        const endpoints = {
            'PURCHASE': '/access-integration/sync',
            'SKU_STOCK': '/access-integration/sync-sku-stock',
            'SALES': '/access-integration/sync-sales',
            'CUSTOMER': '/access-integration/sync-customers',
            'CATEGORY': '/access-integration/sync-categories',
            'SUPPLIER': '/access-integration/sync-suppliers',
            'PRODUCT': '/access-integration/sync-products',
            'MODEL': '/access-integration/sync-models'
        };
        const endpoint = endpoints[targetModule] || '/access-integration/sync';

        try {
            const res = await api.post(endpoint, {
                configId: selectedConfigId,
                dbPath,
                password,
                branchId,
                parentTable: selectedTable,
                childTable: selectedChildTables
            });
            if (res.data.status === 'success') {
                toast.success(res.data.message || 'Data synchronized successfully!');
                fetchHistory(); // Refresh history
            } else {
                toast.error(res.data.message);
            }
        } catch (err) {
            const msg = err.response?.data?.message || 'Sync failed';
            toast.error(msg);
        } finally {
            setSyncing(false);
        }
    };

    return (
        <div className="max-w-7xl mx-auto space-y-6 p-4">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                        <FiDatabase className="text-blue-600" /> Database Integration
                    </h1>
                    <p className="text-slate-500 text-sm">Synchronize your MS Access data with the Jewellery Management System.</p>
                </div>
                <div className="flex gap-2">
                    <button
                        onClick={() => setActiveTab('CONNECTION')}
                        className={`px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 transition-all ${activeTab === 'CONNECTION' ? 'bg-blue-100 text-blue-700' : 'text-slate-500 hover:bg-slate-100'}`}
                    >
                        <FiTerminal /> Connections
                    </button>
                    <button
                        onClick={() => { setActiveTab('HISTORY'); fetchHistory(); }}
                        className={`px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 transition-all ${activeTab === 'HISTORY' ? 'bg-blue-100 text-blue-700' : 'text-slate-500 hover:bg-slate-100'}`}
                    >
                        <FiClock /> Sync History
                    </button>
                </div>
            </div>

            {activeTab === 'HISTORY' && (
                <div className="card bg-white shadow-sm p-6 space-y-4">
                    <div className="flex justify-between items-center mb-4">
                        <h3 className="font-bold text-slate-700">Sync History Logs</h3>
                        <button onClick={fetchHistory} className="text-blue-600 hover:text-blue-800"><FiRefreshCw /></button>
                    </div>
                    <div className="overflow-x-auto custom-scrollbar max-h-[600px]">
                        <table className="w-full text-sm text-left">
                            <thead className="bg-slate-50 text-slate-500 uppercase text-xs font-bold">
                                <tr>
                                    <th className="px-4 py-3">Date</th>
                                    <th className="px-4 py-3">Process</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3">Records</th>
                                    <th className="px-4 py-3">Connection</th>
                                    <th className="px-4 py-3">Message</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {history.map(item => (
                                    <tr key={item.id} className="hover:bg-slate-50">
                                        <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{new Date(item.createdAt).toLocaleString()}</td>
                                        <td className="px-4 py-3 font-semibold text-slate-700">{item.type}</td>
                                        <td className="px-4 py-3">
                                            <span className={`px-2 py-1 rounded text-xs font-bold ${item.status === 'SUCCESS' ? 'bg-green-100 text-green-700' : item.status === 'ERROR' ? 'bg-red-100 text-red-700' : 'bg-blue-100 text-blue-700'}`}>
                                                {item.status}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 font-mono text-slate-600">{item.recordsProcessed}</td>
                                        <td className="px-4 py-3 text-slate-500 text-xs">{item.config?.name || '-'}</td>
                                        <td className="px-4 py-3 text-slate-500 max-w-xs truncate" title={item.message}>{item.message}</td>
                                    </tr>
                                ))}
                                {history.length === 0 && (
                                    <tr>
                                        <td colSpan="6" className="text-center py-8 text-slate-400 italic">No history found</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {activeTab === 'CONNECTION' && (
                <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                    {/* Sidebar: Connections List */}
                    <div className="card p-4 space-y-4 h-fit">
                        <div className="flex justify-between items-center">
                            <h3 className="text-xs font-black text-slate-400 uppercase tracking-wider">Connections</h3>
                            <button onClick={startNewConfig} className="text-blue-600 hover:bg-blue-50 p-1 rounded"><FiPlus /></button>
                        </div>
                        <div className="space-y-2">
                            {configs.map(conf => (
                                <div
                                    key={conf.id}
                                    onClick={() => selectConfig(conf)}
                                    className={`p-3 rounded-lg border text-sm cursor-pointer transition-all flex justify-between items-center group ${selectedConfigId === conf.id ? 'bg-blue-50 border-blue-200 shadow-sm ring-1 ring-blue-200' : 'bg-white border-slate-100 hover:border-slate-300'}`}
                                >
                                    <div className="flex items-center gap-2 overflow-hidden">
                                        <FiDatabase className={selectedConfigId === conf.id ? 'text-blue-500' : 'text-slate-400'} />
                                        <span className={`truncate font-medium ${selectedConfigId === conf.id ? 'text-blue-700' : 'text-slate-600'}`}>{conf.name}</span>
                                    </div>
                                    <button
                                        onClick={(e) => { e.stopPropagation(); handleDeleteConfig(conf.id); }}
                                        className="opacity-0 group-hover:opacity-100 text-red-400 hover:text-red-600 p-1"
                                    >
                                        <FiTrash2 />
                                    </button>
                                </div>
                            ))}
                            {configs.length === 0 && <p className="text-xs text-slate-400 italic text-center py-4">No connections saved.</p>}
                        </div>
                    </div>

                    {/* Main Content: Connection Details & Sync */}
                    <div className="lg:col-span-3 space-y-6">
                        {/* 1. Configuration Form */}
                        <div className="card space-y-6">
                            <div className="flex justify-between items-center border-b border-slate-100 pb-2 mb-2">
                                <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] flex items-center gap-2">
                                    <FiTerminal className="text-slate-300" /> Connection Details
                                </h3>
                                {(selectedConfigId || isEditing) && (
                                    <div className={`px-3 py-1 rounded-full text-[10px] font-bold flex items-center gap-2 ${connectionOk ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-700'}`}>
                                        <div className={`w-2 h-2 rounded-full ${connectionOk ? 'bg-green-500' : 'bg-amber-500'}`} />
                                        {connectionOk ? 'Online' : 'Offline'}
                                    </div>
                                )}
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="md:col-span-2">
                                    <label className="block text-[11px] font-bold text-slate-500 mb-1 uppercase tracking-tight">Connection Name</label>
                                    <input
                                        type="text"
                                        className="input text-sm focus:ring-2 focus:ring-blue-500"
                                        placeholder="e.g. Wholesale DB"
                                        value={configName}
                                        onChange={(e) => { setConfigName(e.target.value); setIsEditing(true); }}
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-bold text-slate-500 mb-1 uppercase tracking-tight">Access DB Path</label>
                                    <input
                                        type="text"
                                        className="input text-sm focus:ring-2 focus:ring-blue-500"
                                        placeholder="D:\test\Inventory.accde"
                                        value={dbPath}
                                        onChange={(e) => { setDbPath(e.target.value); setIsEditing(true); }}
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-bold text-slate-500 mb-1 uppercase tracking-tight">Password</label>
                                    <div className="relative">
                                        <FiLock className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                        <input
                                            type="password"
                                            className="input pl-10 text-sm focus:ring-2 focus:ring-blue-500"
                                            placeholder="Password"
                                            value={password}
                                            onChange={(e) => { setPassword(e.target.value); setIsEditing(true); }}
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="flex gap-4">
                                <button
                                    onClick={handleTestConnection}
                                    disabled={testing}
                                    className={`btn flex-1 flex items-center justify-center gap-2 transition-all ${connectionOk ? 'btn-secondary opacity-70 hover:opacity-100' : 'btn-primary'}`}
                                >
                                    {testing ? <FiRefreshCw className="animate-spin" /> : connectionOk ? <FiCheckCircle /> : <FiTerminal />}
                                    {testing ? 'Verifying...' : 'Test & Connect'}
                                </button>
                                <button
                                    onClick={handleSaveConfig}
                                    disabled={!isEditing}
                                    className="btn btn-secondary flex items-center gap-2"
                                >
                                    <FiSave /> Save Config
                                </button>
                            </div>
                        </div>

                        {/* 2. Mapping & Sync */}
                        <div className={`transition-all duration-300 ${!connectionOk ? 'opacity-50 pointer-events-none grayscale' : 'opacity-100'}`}>
                            <div className="card space-y-6">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                    {/* Target App Module */}
                                    <div className="space-y-4">
                                        <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] flex items-center gap-2">
                                            <FiGrid className="text-slate-300" /> Target Module
                                        </h3>
                                        <div className="grid grid-cols-1 gap-2 max-h-[300px] overflow-y-auto custom-scrollbar pr-1">
                                            {APP_MODULES.map(mod => (
                                                <div
                                                    key={mod.id}
                                                    onClick={() => {
                                                        setTargetModule(mod.id);
                                                        if (accessTables.includes(mod.accessTable)) setSelectedTable(mod.accessTable);
                                                        if (mod.defaultChildren) {
                                                            const existing = mod.defaultChildren.filter(t => accessTables.includes(t));
                                                            setSelectedChildTables(existing);
                                                        } else {
                                                            setSelectedChildTables([]);
                                                        }
                                                    }}
                                                    className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${targetModule === mod.id
                                                        ? 'bg-blue-50 border-blue-200 shadow-sm ring-1 ring-blue-200'
                                                        : 'bg-white border-slate-100 hover:border-slate-300'
                                                        }`}
                                                >
                                                    <div className="flex items-center gap-3">
                                                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center bg-white shadow-sm border ${targetModule === mod.id ? 'border-blue-100' : 'border-slate-50'}`}>
                                                            {mod.icon}
                                                        </div>
                                                        <span className={`text-sm font-semibold ${targetModule === mod.id ? 'text-blue-700' : 'text-slate-700'}`}>{mod.name}</span>
                                                    </div>
                                                    {targetModule === mod.id && <FiCheckCircle className="text-blue-500" />}
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Access Table Selection */}
                                    <div className="space-y-4">
                                        <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] flex items-center gap-2">
                                            <FiDatabase className="text-slate-300" /> Access Tables
                                        </h3>
                                        <div className="space-y-4">
                                            <div className="grid grid-cols-1 gap-4">
                                                <div>
                                                    <label className="block text-[11px] font-bold text-slate-500 mb-1 uppercase tracking-tight">Main Table (Parent)</label>
                                                    <select
                                                        className="input text-sm bg-slate-50 border-slate-200"
                                                        value={selectedTable}
                                                        onChange={(e) => setSelectedTable(e.target.value)}
                                                    >
                                                        <option value="">-- Choose Access Table --</option>
                                                        {accessTables.length > 0 ? (
                                                            accessTables.map(t => <option key={t} value={t}>{t}</option>)
                                                        ) : (
                                                            <option disabled>Connect to load tables</option>
                                                        )}
                                                    </select>
                                                </div>

                                                {(targetModule === 'PURCHASE' || targetModule === 'SKU_STOCK' || targetModule === 'SALES') && (
                                                    <div className="space-y-3">
                                                        <label className="block text-[11px] font-bold text-slate-500 mb-1 uppercase tracking-tight">Supporting Tables (Child)</label>

                                                        {/* Selected Tables Tags */}
                                                        <div className="flex flex-wrap gap-2 mb-2">
                                                            {selectedChildTables.map(t => (
                                                                <span key={t} className="px-2 py-1 bg-blue-100 text-blue-700 rounded text-[10px] font-bold flex items-center gap-1 border border-blue-200 shadow-sm">
                                                                    {t}
                                                                    <button
                                                                        onClick={() => setSelectedChildTables(prev => prev.filter(item => item !== t))}
                                                                        className="hover:text-red-500 transition-colors"
                                                                    >
                                                                        ×
                                                                    </button>
                                                                </span>
                                                            ))}
                                                        </div>

                                                        <div className="flex gap-2">
                                                            <select
                                                                className="input text-sm bg-slate-50 border-slate-200 flex-1"
                                                                value=""
                                                                onChange={(e) => {
                                                                    const val = e.target.value;
                                                                    if (val && !selectedChildTables.includes(val)) {
                                                                        setSelectedChildTables(prev => [...prev, val]);
                                                                    }
                                                                }}
                                                            >
                                                                <option value="">-- Add Supporting Table --</option>
                                                                {accessTables.filter(t => t !== selectedTable && !selectedChildTables.includes(t)).map(t => (
                                                                    <option key={t} value={t}>{t}</option>
                                                                ))}
                                                            </select>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>

                                            <div>
                                                <label className="block text-[11px] font-bold text-slate-500 mb-1 uppercase tracking-tight">Destination Branch</label>
                                                <select
                                                    className="input text-sm"
                                                    value={branchId}
                                                    onChange={(e) => setBranchId(e.target.value)}
                                                >
                                                    <option value="">Select Branch</option>
                                                    {branches.map(b => (
                                                        <option key={b.id} value={b.id}>{b.name}</option>
                                                    ))}
                                                </select>
                                            </div>

                                            {/* Execute Action */}
                                            <div className="flex justify-end p-2 pb-6">
                                                <button
                                                    onClick={handleSync}
                                                    disabled={syncing || !connectionOk || !selectedTable || !branchId}
                                                    className={`btn btn-primary px-10 py-3 rounded-full flex items-center gap-3 text-base shadow-lg shadow-blue-500/20 transform hover:-translate-y-0.5 active:translate-y-0 transition-all ${syncing ? 'animate-pulse' : ''}`}
                                                >
                                                    {syncing ? <FiRefreshCw className="animate-spin text-xl" /> : <FiPlay className="text-xl" />}
                                                    <div className="text-left">
                                                        <div className="font-bold">Execute Full Sync</div>
                                                        <div className="text-[10px] opacity-80 font-normal">Action: {APP_MODULES.find(m => m.id === targetModule)?.name}</div>
                                                    </div>
                                                    <FiChevronRight className="ml-2 text-xl opacity-60" />
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* 3. Preview Section */}
                        <div className={`card space-y-4 p-6 shadow-xl border-slate-200/60 bg-white transition-opacity ${connectionOk ? 'opacity-100' : 'opacity-50 pointer-events-none'}`}>
                            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                                <div className="flex items-center gap-3">
                                    <div className="p-2 bg-blue-50 rounded-lg text-blue-600">
                                        <FiFileText className="text-xl" />
                                    </div>
                                    <div>
                                        <h3 className="text-lg font-bold text-slate-800">Live Data Preview</h3>
                                        <p className="text-xs text-slate-500">Previewing records from <b>{selectedTable || 'No Table Selected'}</b></p>
                                    </div>
                                </div>
                                <button
                                    onClick={handlePreview}
                                    disabled={previewLoading || !selectedTable}
                                    className="btn btn-secondary py-2 text-xs px-6 flex items-center gap-2 bg-slate-50 hover:bg-slate-100 border-slate-200"
                                >
                                    {previewLoading ? <FiRefreshCw className="animate-spin" /> : <FiFileText />}
                                    Refresh Preview
                                </button>
                            </div>

                            <div className="border border-slate-100 rounded-2xl overflow-hidden bg-slate-50/30 shadow-inner min-h-[300px]">
                                <div className="overflow-x-auto max-h-[600px] custom-scrollbar">
                                    {previewData.length > 0 ? (
                                        <table className="w-full text-[12px] text-left border-collapse bg-white">
                                            <thead className="bg-[#f8fafc] sticky top-0 z-20 border-b border-slate-200">
                                                <tr>
                                                    {previewColumns.map(key => (
                                                        <th key={key} className="px-6 py-4 font-bold text-slate-600 uppercase tracking-tight border-r border-slate-100 last:border-0 whitespace-nowrap">{key}</th>
                                                    ))}
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100">
                                                {previewData.map((row, i) => (
                                                    <tr key={i} className="hover:bg-blue-50/50 group transition-colors odd:bg-white even:bg-slate-50/30">
                                                        {previewColumns.map((col, j) => (
                                                            <td key={j} className="px-6 py-4 text-slate-600 border-r border-slate-50 last:border-0 group-hover:border-blue-100/50">
                                                                {row[col]?.toString() || '-'}
                                                            </td>
                                                        ))}
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    ) : (
                                        <div className="flex flex-col items-center justify-center p-24 text-slate-400 gap-4">
                                            <div className="w-20 h-20 rounded-full bg-slate-100 flex items-center justify-center">
                                                <FiDatabase className="w-10 h-10 opacity-20" />
                                            </div>
                                            <p className="text-base italic font-semibold text-slate-500">Select a table and click Refresh to preview data</p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                    </div>
                </div>
            )}
        </div>
    );
}
