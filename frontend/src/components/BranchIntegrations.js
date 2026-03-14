import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { useTheme } from '@/context/ThemeContext';
import { toast } from 'react-toastify';
import { 
    FiSave, FiRefreshCw, FiSettings, 
    FiCheck, FiInfo, FiActivity, FiGlobe,
    FiLock, FiKey, FiTerminal, FiPackage
} from 'react-icons/fi';

const PROVIDERS = [
    { id: 'rapnet', name: 'RapNet', color: '#B91C1C' },
    { id: 'planetpayment', name: 'PlanetPayment', color: '#4F46E5' },
    { id: 'aml', name: 'Crowe Mak (Cygnus Scan)', color: '#0891B2' },
    { id: 'tally', name: 'Tally', color: '#EA580C' },
    { id: 'quickbook', name: 'QuickBook', color: '#16A34A' },
    { id: 'einvoice', name: 'E-Invoice', color: '#6366F1' },
    { id: 'certification', name: 'Certification', color: '#4338CA' },
];

export default function BranchIntegrations({ branchId }) {
    const { theme } = useTheme();
    const [integrations, setIntegrations] = useState([]);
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
        if (branchId) {
            fetchIntegrations();
        }
    }, [branchId]);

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
        try {
            setLoading(true);
            const res = await api.get(`/external-integrations?branchId=${branchId}`);
            if (res.data.length === 0) {
                // Seed for this branch
                await api.get(`/external-integrations/seed?branchId=${branchId}`);
                const seedRes = await api.get(`/external-integrations?branchId=${branchId}`);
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
                branchId: parseInt(branchId),
                title: activeProvider.name,
                ...formData
            });
            
            setIntegrations(prev => {
                const index = prev.findIndex(i => i.provider === selectedProvider);
                if (index >= 0) {
                    const updated = [...prev];
                    updated[index] = res.data;
                    return updated;
                }
                return [...prev, res.data];
            });

            toast.success(`${activeProvider.name} settings saved!`);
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
            const res = await api.post(`/external-integrations/upload-icon/${selectedProvider}?branchId=${branchId}`, formDataUpload, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            
            setFormData(prev => ({ ...prev, iconUrl: res.data.iconUrl }));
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
                <div className={`${large ? 'w-12 h-12' : 'w-7 h-7'} rounded-full overflow-hidden border border-slate-100 shadow-sm bg-white flex-shrink-0`}>
                    <img src={`http://localhost:5000${integration.iconUrl}`} alt={id} className="w-full h-full object-contain" />
                </div>
            );
        }

        const char = id.charAt(0).toUpperCase();
        const color = PROVIDERS.find(p => p.id === id)?.color || '#94a3b8';
        return (
            <div 
                className={`${large ? 'w-12 h-12 text-lg' : 'w-7 h-7 text-[10px]'} rounded-full flex items-center justify-center text-white font-black shadow-sm flex-shrink-0`}
                style={{ backgroundColor: color }}
            >
                {char}
            </div>
        );
    };

    if (loading) return (
        <div className="flex flex-col items-center justify-center py-20 bg-slate-50/50 rounded-2xl border border-dashed border-slate-200">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 mb-4" style={{ borderBottomColor: theme.primaryColor }}></div>
            <p className="text-slate-500 font-medium tracking-tight">Loading integrations...</p>
        </div>
    );

    return (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Left Col: Provider List */}
            <div className="md:col-span-4 space-y-2">
                <div className="p-2">
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Select Integration</span>
                </div>
                <div className="space-y-1.5">
                    {PROVIDERS.map((provider) => (
                        <div
                            key={provider.id}
                            onClick={() => setSelectedProvider(provider.id)}
                            className={`flex items-center gap-3 p-3 rounded-xl cursor-pointer transition-all 
                                ${selectedProvider === provider.id ? 'bg-white border-2 shadow-sm' : 'hover:bg-slate-50 border-2 border-transparent text-slate-500'}
                            `}
                            style={selectedProvider === provider.id ? { borderColor: theme.primaryColor } : {}}
                        >
                            {getProviderIcon(provider.id)}
                            <div className="flex-1 min-w-0">
                                <p className={`text-[11px] font-black uppercase tracking-tight truncate ${selectedProvider === provider.id ? 'text-slate-800' : ''}`}>
                                    {provider.name}
                                </p>
                            </div>
                            {integrations.find(i => i.provider === provider.id && i.isActive) && (
                                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            )}
                        </div>
                    ))}
                </div>
            </div>

            {/* Right Col: Configuration Form */}
            <div className="md:col-span-8 bg-slate-50/50 rounded-[24px] p-6 border border-slate-100 flex flex-col min-h-[500px]">
                <div className="flex items-center justify-between mb-8">
                    <div className="flex items-center gap-3">
                        {getProviderIcon(selectedProvider, true)}
                        <div>
                            <h3 className="text-sm font-black text-slate-800 uppercase tracking-tighter">{activeProvider.name}</h3>
                            <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest">Branch-specific configuration</p>
                        </div>
                    </div>
                </div>

                <div className="space-y-5 flex-1">
                    <div className="grid grid-cols-1 gap-5">
                        <div className="space-y-1.5">
                            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5 px-1">
                                <FiKey size={10} style={{ color: theme.primaryColor }} /> {selectedProvider === 'aml' ? 'User Id' : 'Client Id'}
                            </label>
                            <input
                                type="text"
                                value={formData.clientId}
                                onChange={(e) => setFormData({ ...formData, clientId: e.target.value })}
                                className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary transition-all shadow-sm"
                                placeholder={`Enter ${selectedProvider === 'aml' ? 'User ID' : 'Client ID'}`}
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5 px-1">
                                <FiLock size={10} style={{ color: theme.primaryColor }} /> {selectedProvider === 'aml' ? 'Password' : 'Client Secret'}
                            </label>
                            <input
                                type="password"
                                value={formData.clientSecret}
                                onChange={(e) => setFormData({ ...formData, clientSecret: e.target.value })}
                                className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary transition-all shadow-sm"
                                placeholder="****************"
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5 px-1">
                                    <FiTerminal size={10} style={{ color: theme.primaryColor }} /> {selectedProvider === 'aml' ? 'Branch Code' : 'Terminal Code'}
                                </label>
                                <input
                                    type="text"
                                    value={formData.terminalCode}
                                    onChange={(e) => setFormData({ ...formData, terminalCode: e.target.value })}
                                    className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-bold text-slate-700 transition-all shadow-sm"
                                    placeholder="Code"
                                />
                            </div>
                            {selectedProvider !== 'aml' && (
                                <div className="space-y-1.5">
                                    <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5 px-1">
                                        <FiPackage size={10} style={{ color: theme.primaryColor }} /> Group Code
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.merchandiseCode}
                                        onChange={(e) => setFormData({ ...formData, merchandiseCode: e.target.value })}
                                        className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-bold text-slate-700 transition-all shadow-sm"
                                        placeholder="Code"
                                    />
                                </div>
                            )}
                        </div>

                        {selectedProvider === 'aml' && (
                            <div className="grid grid-cols-1 gap-4 animate-in fade-in duration-300">
                                <div className="space-y-1.5">
                                    <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5 px-1">
                                        <FiGlobe size={10} className="text-emerald-500" /> API URL
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.config?.url || ''}
                                        onChange={(e) => setFormData({ ...formData, config: { ...formData.config, url: e.target.value } })}
                                        className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-bold text-slate-700 transition-all shadow-sm"
                                        placeholder="http://..."
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-1.5">
                                        <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5 px-1">
                                            <FiActivity size={10} className="text-emerald-500" /> Company
                                        </label>
                                        <input
                                            type="text"
                                            value={formData.config?.companyCode || ''}
                                            onChange={(e) => setFormData({ ...formData, config: { ...formData.config, companyCode: e.target.value } })}
                                            className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-bold text-slate-700 transition-all shadow-sm"
                                            placeholder="Code"
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5 px-1">
                                            <FiGlobe size={10} className="text-emerald-500" /> Country
                                        </label>
                                        <input
                                            type="text"
                                            value={formData.config?.countryCode || ''}
                                            onChange={(e) => setFormData({ ...formData, config: { ...formData.config, countryCode: e.target.value } })}
                                            className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-bold text-slate-700 transition-all shadow-sm"
                                            placeholder="AE"
                                        />
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="flex gap-6 pt-2">
                        <label className="flex items-center gap-2.5 cursor-pointer group">
                            <div className="relative inline-flex items-center">
                                <input type="checkbox" className="sr-only peer" checked={formData.isSandbox} onChange={(e) => setFormData({ ...formData, isSandbox: e.target.checked })} />
                                <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary"></div>
                            </div>
                            <span className="text-[10px] font-black text-slate-500 group-hover:text-primary uppercase tracking-tight">Sandbox</span>
                        </label>
                        <label className="flex items-center gap-2.5 cursor-pointer group">
                            <div className="relative inline-flex items-center">
                                <input type="checkbox" className="sr-only peer" checked={formData.isActive} onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })} />
                                <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-500"></div>
                            </div>
                            <span className="text-[10px] font-black text-slate-500 group-hover:text-emerald-500 uppercase tracking-tight">Enabled</span>
                        </label>
                    </div>
                </div>

                <div className="pt-6 mt-6 border-t border-slate-100 flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-slate-400">
                        <FiInfo size={12} />
                        <span className="text-[9px] font-bold uppercase tracking-widest">Saved per branch</span>
                    </div>
                    <button
                        onClick={handleSave}
                        disabled={saving}
                        className="flex items-center gap-2 px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg hover:-translate-y-0.5 transition-all active:scale-95 disabled:opacity-50 text-white"
                        style={{ backgroundColor: theme.primaryColor, boxShadow: `0 8px 15px -3px ${theme.primaryColor}4d` }}
                    >
                        {saving ? <FiRefreshCw className="animate-spin" /> : <FiSave size={14} />}
                        Save Settings
                    </button>
                </div>
            </div>
        </div>
    );
}
