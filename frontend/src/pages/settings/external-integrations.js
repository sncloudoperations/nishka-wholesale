import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { useTheme } from '@/context/ThemeContext';
import { toast } from 'react-toastify';
import { 
    FiSave, FiRefreshCw, FiExternalLink, FiSettings, 
    FiCheck, FiInfo, FiActivity, FiGlobe, FiDatabase,
    FiLock, FiKey, FiTerminal, FiPackage
} from 'react-icons/fi';
import Head from 'next/head';

const PROVIDERS = [
    { id: 'rapnet', name: 'RapNet', color: '#B91C1C' },
    { id: 'planetpayment', name: 'PlanetPayment', color: '#4F46E5' },
    { id: 'aml', name: 'Crowe Mak (Cygnus Scan)', color: '#0891B2' },
    { id: 'tally', name: 'Tally', color: '#EA580C' },
    { id: 'quickbook', name: 'QuickBook', color: '#16A34A' },
    { id: 'einvoice', name: 'E-Invoice', color: '#6366F1' },
    { id: 'certification', name: 'Certification', color: '#4338CA' },
];

export default function ExternalIntegrations() {
    const { theme } = useTheme();
    const [integrations, setIntegrations] = useState([]);
    const [branches, setBranches] = useState([]);
    const [selectedBranch, setSelectedBranch] = useState('');
    const [selectedProvider, setSelectedProvider] = useState(PROVIDERS[0].id);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [formData, setFormData] = useState({
        clientId: '',
        clientSecret: '',
        terminalCode: '',
        merchandiseCode: '',
        isSandbox: false,
        isActive: true,
        iconUrl: '',
        config: {}
    });

    const activeProvider = PROVIDERS.find(p => p.id === selectedProvider) || PROVIDERS[0];
    const activeIntegration = integrations.find(i => i.provider === selectedProvider);

    useEffect(() => {
        fetchInitialData();
    }, []);

    useEffect(() => {
        if (selectedBranch) {
            fetchIntegrations();
        }
    }, [selectedBranch]);

    const fetchInitialData = async () => {
        try {
            const branchRes = await api.get('/branches');
            setBranches(branchRes.data);
            if (branchRes.data.length > 0) {
                setSelectedBranch(branchRes.data[0].id.toString());
            }
        } catch (error) {
            console.error('Fetch Branches Error:', error);
        }
    };

    useEffect(() => {
        if (activeIntegration) {
            setFormData({
                clientId: activeIntegration.clientId || '',
                clientSecret: activeIntegration.clientSecret || '',
                terminalCode: activeIntegration.terminalCode || '',
                merchandiseCode: activeIntegration.merchandiseCode || '',
                isSandbox: activeIntegration.isSandbox || false,
                isActive: activeIntegration.isActive ?? true,
                iconUrl: activeIntegration.iconUrl || '',
                config: activeIntegration.config || {}
            });
        } else {
            setFormData({
                clientId: '',
                clientSecret: '',
                terminalCode: '',
                merchandiseCode: '',
                isSandbox: false,
                isActive: true,
                iconUrl: '',
                config: {}
            });
        }
    }, [selectedProvider, integrations]);

    const fetchIntegrations = async () => {
        if (!selectedBranch) return;
        try {
            setLoading(true);
            const res = await api.get(`/external-integrations?branchId=${selectedBranch}`);
            if (res.data.length === 0) {
                // Seed for this branch
                await api.get(`/external-integrations/seed?branchId=${selectedBranch}`);
                const seedRes = await api.get(`/external-integrations?branchId=${selectedBranch}`);
                setIntegrations(seedRes.data);
            } else {
                setIntegrations(res.data);
            }
        } catch (error) {
            console.error('Fetch Integrations Error:', error);
            toast.error('Failed to load integration settings');
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async () => {
        try {
            setSaving(true);
            const res = await api.post('/external-integrations/upsert', {
                provider: selectedProvider,
                branchId: parseInt(selectedBranch),
                title: activeProvider.name,
                ...formData
            });
            
            // Update local state
            setIntegrations(prev => {
                const index = prev.findIndex(i => i.provider === selectedProvider);
                if (index >= 0) {
                    const updated = [...prev];
                    updated[index] = res.data;
                    return updated;
                }
                return [...prev, res.data];
            });

            toast.success(`${activeProvider.name} configuration saved!`);
        } catch (error) {
            console.error('Save Integration Error:', error);
            toast.error('Failed to save configuration');
        } finally {
            setSaving(false);
        }
    };

    const handleIconUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const formDataUpload = new FormData();
        formDataUpload.append('icon', file);

        try {
            setUploading(true);
            const res = await api.post(`/external-integrations/upload-icon/${selectedProvider}?branchId=${selectedBranch}`, formDataUpload, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            
            setFormData(prev => ({ ...prev, iconUrl: res.data.iconUrl }));
            
            // Update integrations list
            setIntegrations(prev => prev.map(i => i.provider === selectedProvider ? res.data.integration : i));
            
            toast.success('Icon uploaded successfully!');
        } catch (error) {
            console.error('Icon Upload Error:', error);
            toast.error('Failed to upload icon');
        } finally {
            setUploading(false);
        }
    };

    const getProviderIcon = (id, large = false) => {
        const integration = integrations.find(i => i.provider === id);
        if (integration?.iconUrl) {
            return (
                <div 
                    className={`${large ? 'w-16 h-16' : 'w-8 h-8'} rounded-full overflow-hidden border border-slate-100 shadow-sm bg-white flex-shrink-0`}
                >
                    <img 
                        src={`http://localhost:5000${integration.iconUrl}`} 
                        alt={id} 
                        className="w-full h-full object-contain"
                    />
                </div>
            );
        }

        const char = id.charAt(0).toUpperCase();
        const color = PROVIDERS.find(p => p.id === id)?.color || '#94a3b8';
        return (
            <div 
                className={`${large ? 'w-16 h-16 text-xl' : 'w-8 h-8 text-xs'} rounded-full flex items-center justify-center text-white font-black shadow-sm flex-shrink-0`}
                style={{ backgroundColor: color }}
            >
                {char}
            </div>
        );
    };

    return (
        <div className="max-w-6xl mx-auto space-y-6 pb-12">
            <Head>
                <title>External Integrations | {theme.companyProfile?.companyName || 'Jewellery ERP'}</title>
            </Head>

            <div className="flex justify-between items-end">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">External Integrations</h1>
                    <p className="text-slate-500 text-sm">Configure third-party services per branch.</p>
                </div>
                <div className="flex items-center gap-4">
                    <div className="flex flex-col items-end">
                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1.5 px-1">Select Branch</span>
                        <select 
                            value={selectedBranch}
                            onChange={(e) => setSelectedBranch(e.target.value)}
                            className="bg-white border border-slate-200 rounded-xl px-4 py-2 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all shadow-sm min-w-[200px]"
                        >
                            {branches.map(b => (
                                <option key={b.id} value={b.id}>{b.name}</option>
                            ))}
                        </select>
                    </div>
                    <button 
                        onClick={fetchIntegrations}
                        className="p-2.5 rounded-xl text-slate-400 hover:bg-slate-100 transition-colors border border-slate-200"
                        title="Refresh"
                    >
                        <FiRefreshCw size={18} className={loading ? 'animate-spin' : ''} />
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 bg-white border border-slate-200 rounded-[32px] overflow-hidden shadow-sm min-h-[700px]">
                
                {/* Left Side: Provider List */}
                <div className="lg:col-span-4 border-r border-slate-100 bg-slate-50/30">
                    <div className="p-6 border-b border-slate-100">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">Integrate With</span>
                    </div>
                    <div className="divide-y divide-slate-100">
                        {PROVIDERS.map((provider) => (
                            <div
                                key={provider.id}
                                onClick={() => setSelectedProvider(provider.id)}
                                className={`flex items-center gap-4 p-5 cursor-pointer transition-all hover:bg-white
                                    ${selectedProvider === provider.id ? 'bg-white border-l-4 border-primary shadow-sm' : ''}
                                `}
                            >
                                {getProviderIcon(provider.id)}
                                <div className="flex-1">
                                    <span className={`text-sm font-bold ${selectedProvider === provider.id ? 'text-primary' : 'text-slate-600'}`}>
                                        {provider.name}
                                    </span>
                                </div>
                                {integrations.find(i => i.provider === provider.id && i.isActive) && (
                                    <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                                )}
                            </div>
                        ))}
                    </div>
                </div>

                {/* Right Side: Form */}
                <div className="lg:col-span-8 p-10 space-y-8 animate-in fade-in slide-in-from-right-4 duration-300 flex flex-col">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                            {getProviderIcon(selectedProvider, true)}
                            <div>
                                <h3 className="text-xl font-black text-slate-800 tracking-tight">{activeProvider.name} Settings</h3>
                                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Configuration credentials</p>
                            </div>
                        </div>

                        {/* Icon Upload Button */}
                        <div className="relative">
                            <input
                                type="file"
                                id="icon-upload"
                                className="hidden"
                                accept="image/*"
                                onChange={handleIconUpload}
                                disabled={uploading}
                            />
                            <label
                                htmlFor="icon-upload"
                                className="flex items-center gap-2 px-4 py-2 bg-slate-50 hover:bg-slate-100 border border-slate-100 rounded-xl text-[10px] font-bold text-slate-500 uppercase tracking-widest cursor-pointer transition-all active:scale-95"
                            >
                                {uploading ? <FiRefreshCw className="animate-spin" /> : <FiPackage />}
                                {formData.iconUrl ? 'Change Icon' : 'Upload Icon'}
                            </label>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-8">
                        <div>
                            <label className="flex items-center gap-2 text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3 pl-1">
                                <FiKey size={12} className="text-primary" /> {selectedProvider === 'aml' ? 'User Id' : 'Client Id'}
                            </label>
                            <input
                                type="text"
                                value={formData.clientId}
                                onChange={(e) => setFormData({ ...formData, clientId: e.target.value })}
                                className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-6 py-4 text-sm font-bold text-slate-700 focus:outline-none focus:ring-4 focus:ring-primary/10 focus:border-primary transition-all placeholder:text-slate-300 shadow-inner"
                                placeholder={selectedProvider === 'aml' ? 'Enter API User ID' : 'Enter API Client ID'}
                            />
                        </div>

                        <div>
                            <label className="flex items-center gap-2 text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3 pl-1">
                                <FiLock size={12} className="text-primary" /> {selectedProvider === 'aml' ? 'Password' : 'Client Secret'}
                            </label>
                            <input
                                type="password"
                                value={formData.clientSecret}
                                onChange={(e) => setFormData({ ...formData, clientSecret: e.target.value })}
                                className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-6 py-4 text-sm font-bold text-slate-700 focus:outline-none focus:ring-4 focus:ring-primary/10 focus:border-primary transition-all placeholder:text-slate-300 shadow-inner"
                                placeholder="********************************"
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-6">
                            <div className={selectedProvider === 'aml' ? 'col-span-1' : 'col-span-1'}>
                                <label className="flex items-center gap-2 text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3 pl-1">
                                    <FiTerminal size={12} className="text-primary" /> {selectedProvider === 'aml' ? 'Branch Code' : 'Terminal / POS Code'}
                                </label>
                                <input
                                    type="text"
                                    value={formData.terminalCode}
                                    onChange={(e) => setFormData({ ...formData, terminalCode: e.target.value })}
                                    className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-6 py-4 text-sm font-bold text-slate-700 focus:outline-none focus:ring-4 focus:ring-primary/10 focus:border-primary transition-all shadow-inner"
                                    placeholder={selectedProvider === 'aml' ? 'e.g. 001' : 'e.g. 2418680'}
                                />
                            </div>
                            {selectedProvider !== 'aml' && (
                                <div>
                                    <label className="flex items-center gap-2 text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3 pl-1">
                                        <FiPackage size={12} className="text-primary" /> Merchandise Group Code
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.merchandiseCode}
                                        onChange={(e) => setFormData({ ...formData, merchandiseCode: e.target.value })}
                                        className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-6 py-4 text-sm font-bold text-slate-700 focus:outline-none focus:ring-4 focus:ring-primary/10 focus:border-primary transition-all shadow-inner"
                                        placeholder="e.g. 114"
                                    />
                                </div>
                            )}
                        </div>
                        
                        {selectedProvider === 'aml' && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 animate-in fade-in duration-500">
                                <div className="md:col-span-2">
                                    <label className="flex items-center gap-2 text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3 pl-1">
                                        <FiGlobe size={12} className="text-secondary" /> API URL
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.config?.url || ''}
                                        onChange={(e) => setFormData({ 
                                            ...formData, 
                                            config: { ...formData.config, url: e.target.value } 
                                        })}
                                        className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-6 py-4 text-sm font-bold text-slate-700 focus:outline-none focus:ring-4 focus:ring-secondary/10 focus:border-secondary transition-all shadow-inner"
                                        placeholder="http://51.112.72.239:7894/"
                                    />
                                </div>
                                <div>
                                    <label className="flex items-center gap-2 text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3 pl-1">
                                        <FiActivity size={12} className="text-secondary" /> Company Code
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.config?.companyCode || ''}
                                        onChange={(e) => setFormData({ 
                                            ...formData, 
                                            config: { ...formData.config, companyCode: e.target.value } 
                                        })}
                                        className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-6 py-4 text-sm font-bold text-slate-700 focus:outline-none focus:ring-4 focus:ring-secondary/10 focus:border-secondary transition-all shadow-inner"
                                        placeholder="NishkaJewel"
                                    />
                                </div>
                                <div>
                                    <label className="flex items-center gap-2 text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3 pl-1">
                                        <FiGlobe size={12} className="text-secondary" /> Country Code
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.config?.countryCode || ''}
                                        onChange={(e) => setFormData({ 
                                            ...formData, 
                                            config: { ...formData.config, countryCode: e.target.value } 
                                        })}
                                        className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-6 py-4 text-sm font-bold text-slate-700 focus:outline-none focus:ring-4 focus:ring-secondary/10 focus:border-secondary transition-all shadow-inner"
                                        placeholder="AE"
                                    />
                                </div>
                            </div>
                        )}

                        <div className="flex flex-wrap gap-8 pt-4">
                            <label className="flex items-center gap-3 cursor-pointer group">
                                <div className="relative inline-flex items-center">
                                    <input
                                        type="checkbox"
                                        className="sr-only peer"
                                        checked={formData.isSandbox}
                                        onChange={(e) => setFormData({ ...formData, isSandbox: e.target.checked })}
                                    />
                                    <div className="w-12 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary/20 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all after:shadow-sm peer-checked:bg-primary"></div>
                                </div>
                                <span className="text-sm font-bold text-slate-600 group-hover:text-primary transition-colors">Sandbox</span>
                            </label>

                            <label className="flex items-center gap-3 cursor-pointer group">
                                <div className="relative inline-flex items-center">
                                    <input
                                        type="checkbox"
                                        className="sr-only peer"
                                        checked={formData.isActive}
                                        onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                                    />
                                    <div className="w-12 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary/20 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all after:shadow-sm peer-checked:bg-emerald-500"></div>
                                </div>
                                <span className="text-sm font-bold text-slate-600 group-hover:text-emerald-500 transition-colors">Enabled</span>
                            </label>
                        </div>
                    </div>

                    <div className="pt-8 border-t border-slate-100 mt-auto flex justify-between items-center">
                        <div className="flex items-center gap-2 text-slate-400">
                            <FiInfo size={14} />
                            <span className="text-[10px] font-bold uppercase tracking-widest">Changes take effect immediately</span>
                        </div>
                        <button
                            onClick={handleSave}
                            disabled={saving}
                            className="flex items-center gap-3 px-10 py-4 bg-primary text-white rounded-2xl text-sm font-black uppercase tracking-widest shadow-2xl shadow-primary/30 hover:shadow-primary/50 hover:-translate-y-1 transition-all active:scale-95 disabled:opacity-50"
                        >
                            {saving ? <FiRefreshCw className="animate-spin" /> : <FiSave size={18} />}
                            Save Configuration
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
