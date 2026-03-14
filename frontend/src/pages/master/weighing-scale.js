import { useState, useEffect, useRef } from 'react';
import api from '@/lib/api';
import { useTheme } from '@/context/ThemeContext';
import { FiSave, FiSettings, FiActivity, FiWifi, FiTerminal, FiCpu, FiZap, FiSliders, FiInfo, FiCheckCircle, FiAlertTriangle, FiMaximize2, FiMinimize2 } from 'react-icons/fi';
import { toast } from 'react-toastify';
import useWeighingScale from '@/hooks/useWeighingScale';
import { useFullScreen } from '@/hooks/useFullScreen';
import Head from 'next/head';

const BAUD_RATES = [2400, 4800, 9600, 19200, 38400, 57600, 115200];
const DATA_BITS = [7, 8];
const STOP_BITS = [1, 2];
const PARITY_OPTIONS = ['none', 'even', 'odd'];
const FLOW_CONTROL_OPTIONS = ['none', 'hardware'];
const LINE_ENDINGS = [
    { value: '\\r\\n', label: 'CR+LF (\\r\\n)' },
    { value: '\\r', label: 'CR (\\r)' },
    { value: '\\n', label: 'LF (\\n)' },
];
const WEIGHT_UNITS = [
    { value: 'g', label: 'Grams (g)' },
    { value: 'kg', label: 'Kilograms (kg)' },
    { value: 'ct', label: 'Carats (ct)' },
];
const CAPTURE_MODES = [
    { value: 'auto', label: 'Auto (Live Feed)', desc: 'Weight updates in real-time as the scale reads' },
    { value: 'button', label: 'Manual Capture', desc: 'Click a button to lock the current reading' },
];

export default function WeighingScaleSettings() {
    const { theme } = useTheme();
    const primaryColor = theme.primaryColor;
    const moduleRef = useRef(null);
    const { isModuleFullscreen, toggleFullScreen } = useFullScreen();
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [settings, setSettings] = useState({
        baudRate: 9600,
        dataBits: 8,
        stopBits: 1,
        parity: 'none',
        flowControl: 'none',
        lineEnding: '\\r\\n',
        weightRegex: '([\\d.]+)',
        weightUnit: 'g',
        decimalPlaces: 3,
        captureMode: 'auto',
        stabilityDelay: 500,
        autoFillField: 'grossWeight',
        scaleName: '',
        scaleModel: '',
        isActive: true,
    });

    // Test connection hook
    const scale = useWeighingScale(settings);

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) {
            const u = JSON.parse(storedUser);
            setUser(u);
            fetchSettings(u.branchId);
        } else {
            setLoading(false);
        }
    }, []);

    const fetchSettings = async (branchId) => {
        if (!branchId) {
            setLoading(false);
            return;
        }
        setLoading(true);
        try {
            const { data } = await api.get(`/weighing-scale-settings/${branchId}`);
            if (data) {
                setSettings({
                    baudRate: data.baudRate ?? 9600,
                    dataBits: data.dataBits ?? 8,
                    stopBits: data.stopBits ?? 1,
                    parity: data.parity ?? 'none',
                    flowControl: data.flowControl ?? 'none',
                    lineEnding: data.lineEnding ?? '\\r\\n',
                    weightRegex: data.weightRegex ?? '([\\d.]+)',
                    weightUnit: data.weightUnit ?? 'g',
                    decimalPlaces: data.decimalPlaces ?? 3,
                    captureMode: data.captureMode ?? 'auto',
                    stabilityDelay: data.stabilityDelay ?? 500,
                    autoFillField: data.autoFillField ?? 'grossWeight',
                    scaleName: data.scaleName ?? '',
                    scaleModel: data.scaleModel ?? '',
                    isActive: data.isActive ?? true,
                });
            }
        } catch (err) {
            console.error('Error fetching weighing scale settings:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async () => {
        if (!user?.branchId) return;
        setSaving(true);
        try {
            await api.put(`/weighing-scale-settings/${user.branchId}`, settings);
            toast.success('Weighing scale settings saved successfully');
        } catch (err) {
            toast.error('Failed to save settings');
            console.error(err);
        } finally {
            setSaving(false);
        }
    };

    const handleTestConnection = async () => {
        if (scale.isConnected) {
            await scale.disconnect();
        } else {
            const success = await scale.connect();
            if (success) {
                toast.success('Scale connected! Try placing an item on the scale.');
            }
        }
    };

    const updateSetting = (key, value) => {
        setSettings(prev => ({ ...prev, [key]: value }));
    };

    // Reusable Select Component
    const SelectField = ({ label, value, options, onChange, hint }) => (
        <div className="space-y-1.5">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block pl-1">{label}</label>
            <select
                value={value}
                onChange={e => onChange(e.target.value)}
                className="w-full h-10 px-3 border border-slate-200 rounded-xl text-sm font-bold text-slate-800 focus:ring-2 focus:ring-primary/10 focus:border-primary outline-none shadow-sm appearance-none bg-white"
            >
                {options.map(opt => (
                    <option key={typeof opt === 'object' ? opt.value : opt} value={typeof opt === 'object' ? opt.value : opt}>
                        {typeof opt === 'object' ? opt.label : opt}
                    </option>
                ))}
            </select>
            {hint && <p className="text-[10px] text-slate-400 pl-1">{hint}</p>}
        </div>
    );

    // Reusable Input Component
    const InputField = ({ label, value, onChange, type = 'text', placeholder, hint }) => (
        <div className="space-y-1.5">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block pl-1">{label}</label>
            <input
                type={type}
                value={value}
                onChange={e => onChange(type === 'number' ? parseInt(e.target.value) || 0 : e.target.value)}
                placeholder={placeholder}
                className="w-full h-10 px-3 border border-slate-200 rounded-xl text-sm font-bold text-slate-800 focus:ring-2 focus:ring-primary/10 focus:border-primary outline-none shadow-sm"
            />
            {hint && <p className="text-[10px] text-slate-400 pl-1">{hint}</p>}
        </div>
    );

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-[400px]">
                <div className="w-8 h-8 border-4 border-primary border-t-transparent animate-spin rounded-full" />
            </div>
        );
    }

    return (
        <div ref={moduleRef} className={`flex flex-col bg-slate-50 overflow-hidden ${isModuleFullscreen ? 'h-screen p-6 overflow-auto' : 'h-[calc(100vh-245px)] p-4 sm:p-6 rounded-lg shadow-sm border border-gray-200'}`}>
            <Head>
                <title>Weighing Scale | Jewellery ERP</title>
            </Head>
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                        <FiActivity className="text-primary" style={{ color: primaryColor }} /> Weighing Scale Settings
                    </h1>
                    <p className="text-slate-500 text-sm">Configure serial port connection and weight capture behavior for your branch.</p>
                </div>
                <div className="flex items-center gap-3">
                    <button
                        onClick={() => toggleFullScreen(moduleRef.current)}
                        className="p-2.5 bg-white border border-slate-200 text-slate-500 hover:text-primary hover:border-primary/30 rounded-xl transition-all shadow-sm group h-[42px] flex items-center"
                        title={isModuleFullscreen ? "Exit Module View" : "Module Focus View"}
                    >
                        {isModuleFullscreen ? <FiMinimize2 size={20} /> : <FiMaximize2 size={20} />}
                    </button>
                    <button
                        onClick={handleSave}
                        disabled={saving}
                        className="flex items-center gap-2 px-6 py-2.5 bg-primary text-white rounded-xl font-bold text-xs uppercase tracking-widest hover:shadow-lg hover:shadow-primary/20 transition-all active:scale-95 disabled:opacity-50 h-[42px]"
                        style={{ backgroundColor: primaryColor }}
                    >
                        {saving ? <div className="w-4 h-4 border-2 border-white border-t-transparent animate-spin rounded-full" /> : <FiSave />}
                        Save Settings
                    </button>
                </div>
            </div>

            <div className="max-w-5xl mx-auto w-full flex-1 overflow-auto custom-scrollbar pb-10">

            {/* Enable/Disable Toggle */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 mb-6">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${settings.isActive ? 'bg-emerald-50 text-emerald-500' : 'bg-slate-100 text-slate-400'}`}>
                            <FiZap size={20} />
                        </div>
                        <div>
                            <h3 className="font-bold text-slate-800 text-sm">Weighing Scale Integration</h3>
                            <p className="text-xs text-slate-500">{settings.isActive ? 'Active — Scale button will appear in SKU Generation' : 'Disabled — Manual weight entry only'}</p>
                        </div>
                    </div>
                    <button
                        onClick={() => updateSetting('isActive', !settings.isActive)}
                        className={`w-12 h-6 rounded-full relative transition-colors ${settings.isActive ? 'bg-emerald-500' : 'bg-slate-200'}`}
                    >
                        <div className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow-sm transition-all ${settings.isActive ? 'left-7' : 'left-1'}`} />
                    </button>
                </div>
            </div>

            <div className={`space-y-6 ${!settings.isActive ? 'opacity-50 pointer-events-none' : ''}`}>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

                    {/* Connection Settings */}
                    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                        <div className="p-5 border-b border-slate-100 flex items-center gap-2">
                            <FiWifi className="text-primary" style={{ color: primaryColor }} />
                            <h3 className="font-bold text-slate-800 text-sm uppercase tracking-wider">Serial Port Connection</h3>
                        </div>
                        <div className="p-5 space-y-4">
                            <SelectField
                                label="Baud Rate"
                                value={settings.baudRate}
                                options={BAUD_RATES}
                                onChange={v => updateSetting('baudRate', parseInt(v))}
                                hint="Must match your scale's configured baud rate (usually 9600)"
                            />
                            <div className="grid grid-cols-2 gap-4">
                                <SelectField
                                    label="Data Bits"
                                    value={settings.dataBits}
                                    options={DATA_BITS}
                                    onChange={v => updateSetting('dataBits', parseInt(v))}
                                />
                                <SelectField
                                    label="Stop Bits"
                                    value={settings.stopBits}
                                    options={STOP_BITS}
                                    onChange={v => updateSetting('stopBits', parseInt(v))}
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <SelectField
                                    label="Parity"
                                    value={settings.parity}
                                    options={PARITY_OPTIONS}
                                    onChange={v => updateSetting('parity', v)}
                                />
                                <SelectField
                                    label="Flow Control"
                                    value={settings.flowControl}
                                    options={FLOW_CONTROL_OPTIONS}
                                    onChange={v => updateSetting('flowControl', v)}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Data Parsing Settings */}
                    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                        <div className="p-5 border-b border-slate-100 flex items-center gap-2">
                            <FiTerminal className="text-primary" style={{ color: primaryColor }} />
                            <h3 className="font-bold text-slate-800 text-sm uppercase tracking-wider">Data Parsing</h3>
                        </div>
                        <div className="p-5 space-y-4">
                            <SelectField
                                label="Line Ending"
                                value={settings.lineEnding}
                                options={LINE_ENDINGS}
                                onChange={v => updateSetting('lineEnding', v)}
                                hint="How the scale terminates each data line"
                            />
                            <InputField
                                label="Weight Regex Pattern"
                                value={settings.weightRegex}
                                onChange={v => updateSetting('weightRegex', v)}
                                placeholder="([\\d.]+)"
                                hint='Regex to extract weight number. Group 1 captures the value. Default: ([\\d.]+)'
                            />
                            <div className="grid grid-cols-2 gap-4">
                                <SelectField
                                    label="Weight Unit"
                                    value={settings.weightUnit}
                                    options={WEIGHT_UNITS}
                                    onChange={v => updateSetting('weightUnit', v)}
                                />
                                <SelectField
                                    label="Decimal Places"
                                    value={settings.decimalPlaces}
                                    options={[1, 2, 3, 4]}
                                    onChange={v => updateSetting('decimalPlaces', parseInt(v))}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Behavior Settings */}
                    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                        <div className="p-5 border-b border-slate-100 flex items-center gap-2">
                            <FiSliders className="text-primary" style={{ color: primaryColor }} />
                            <h3 className="font-bold text-slate-800 text-sm uppercase tracking-wider">Capture Behavior</h3>
                        </div>
                        <div className="p-5 space-y-4">
                            <div className="space-y-2">
                                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block pl-1">Capture Mode</label>
                                <div className="space-y-2">
                                    {CAPTURE_MODES.map(mode => (
                                        <label
                                            key={mode.value}
                                            className={`flex items-center gap-3 p-3 rounded-xl border-2 cursor-pointer transition-all ${settings.captureMode === mode.value ? 'border-primary bg-primary/5' : 'border-slate-100 hover:border-slate-200'}`}
                                            style={{ borderColor: settings.captureMode === mode.value ? primaryColor : '' }}
                                        >
                                            <input
                                                type="radio"
                                                name="captureMode"
                                                value={mode.value}
                                                checked={settings.captureMode === mode.value}
                                                onChange={() => updateSetting('captureMode', mode.value)}
                                                className="accent-primary"
                                                style={{ accentColor: primaryColor }}
                                            />
                                            <div>
                                                <span className="text-sm font-bold text-slate-800">{mode.label}</span>
                                                <p className="text-[10px] text-slate-400">{mode.desc}</p>
                                            </div>
                                        </label>
                                    ))}
                                </div>
                            </div>
                            <div className="space-y-2">
                                <div className="flex justify-between items-center">
                                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1">Stability Delay</label>
                                    <span className="text-xs font-mono font-bold bg-slate-100 px-2 py-0.5 rounded text-slate-600">{settings.stabilityDelay}ms</span>
                                </div>
                                <input
                                    type="range"
                                    min="200"
                                    max="3000"
                                    step="100"
                                    value={settings.stabilityDelay}
                                    onChange={e => updateSetting('stabilityDelay', parseInt(e.target.value))}
                                    className="w-full accent-primary h-1.5 bg-slate-100 rounded-lg cursor-pointer"
                                    style={{ accentColor: primaryColor }}
                                />
                                <p className="text-[10px] text-slate-400 pl-1">Time to wait before marking weight as stable</p>
                            </div>
                            <SelectField
                                label="Auto-Fill Field"
                                value={settings.autoFillField}
                                options={[
                                    { value: 'grossWeight', label: 'Gross Weight' },
                                    { value: 'stoneWeight', label: 'Stone Weight' },
                                ]}
                                onChange={v => updateSetting('autoFillField', v)}
                                hint="Which field on SKU Generation should receive the scale weight"
                            />
                        </div>
                    </div>

                    {/* Scale Info & Test */}
                    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                        <div className="p-5 border-b border-slate-100 flex items-center gap-2">
                            <FiCpu className="text-primary" style={{ color: primaryColor }} />
                            <h3 className="font-bold text-slate-800 text-sm uppercase tracking-wider">Scale Identification</h3>
                        </div>
                        <div className="p-5 space-y-4">
                            <InputField
                                label="Scale Name"
                                value={settings.scaleName}
                                onChange={v => updateSetting('scaleName', v)}
                                placeholder="e.g. CAS SW-1S, Essae DS-852"
                                hint="Friendly name for your scale"
                            />
                            <InputField
                                label="Model / Serial Number"
                                value={settings.scaleModel}
                                onChange={v => updateSetting('scaleModel', v)}
                                placeholder="e.g. Model SW-1S / Serial A12345"
                            />

                            {/* Test Connection Section */}
                            <div className="mt-4 p-4 bg-slate-50 rounded-xl border border-slate-100 space-y-3">
                                <div className="flex items-center justify-between">
                                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Live Test</span>
                                    <div className="flex items-center gap-1.5">
                                        <div className={`w-2 h-2 rounded-full ${scale.isConnected ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'}`} />
                                        <span className={`text-[10px] font-bold ${scale.isConnected ? 'text-emerald-600' : 'text-slate-400'}`}>
                                            {scale.isConnected ? 'CONNECTED' : 'DISCONNECTED'}
                                        </span>
                                    </div>
                                </div>

                                {scale.isConnected && (
                                    <div className="text-center py-4">
                                        <div className="text-4xl font-black text-slate-900 tracking-tight tabular-nums">
                                            {scale.currentWeight.toFixed(settings.decimalPlaces)}
                                            <span className="text-lg text-slate-400 ml-1">{settings.weightUnit}</span>
                                        </div>
                                        <div className="flex items-center justify-center gap-1.5 mt-2">
                                            {scale.isStable ? (
                                                <>
                                                    <FiCheckCircle className="text-emerald-500" size={12} />
                                                    <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-widest">Stable</span>
                                                </>
                                            ) : (
                                                <>
                                                    <div className="w-3 h-3 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
                                                    <span className="text-[10px] font-bold text-amber-600 uppercase tracking-widest">Measuring...</span>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {scale.error && (
                                    <div className="flex items-start gap-2 p-2 bg-rose-50 rounded-lg border border-rose-100">
                                        <FiAlertTriangle className="text-rose-500 mt-0.5 shrink-0" size={12} />
                                        <span className="text-[10px] font-bold text-rose-600">{scale.error}</span>
                                    </div>
                                )}

                                {!scale.isSupported && (
                                    <div className="flex items-start gap-2 p-2 bg-amber-50 rounded-lg border border-amber-100">
                                        <FiInfo className="text-amber-500 mt-0.5 shrink-0" size={12} />
                                        <span className="text-[10px] font-bold text-amber-600">Web Serial API is not supported. Use Chrome or Edge browser.</span>
                                    </div>
                                )}

                                <button
                                    onClick={handleTestConnection}
                                    disabled={!scale.isSupported}
                                    className={`w-full py-3 rounded-xl font-bold text-xs uppercase tracking-widest transition-all active:scale-95 ${scale.isConnected
                                        ? 'bg-rose-50 text-rose-600 border border-rose-200 hover:bg-rose-100'
                                        : 'bg-primary text-white hover:shadow-lg hover:shadow-primary/20'
                                        } disabled:opacity-50 disabled:cursor-not-allowed`}
                                >
                                    {scale.isConnected ? 'Disconnect Scale' : 'Test Connection'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Info Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                        <h4 className="font-bold text-slate-800 flex items-center gap-2 mb-2">
                            <FiInfo className="text-primary" style={{ color: primaryColor }} /> Supported Scales
                        </h4>
                        <ul className="text-xs text-slate-500 space-y-1.5 list-disc pl-4">
                            <li>Any scale with a <strong>USB serial</strong> or <strong>RS-232 COM port</strong> output</li>
                            <li>Common brands: CAS, Essae, Contech, Shimadzu, Ohaus, Sartorius</li>
                            <li>Ensure the scale is set to <strong>continuous output mode</strong> for live reading</li>
                            <li>Use a USB-to-Serial adapter if your scale has only RS-232</li>
                        </ul>
                    </div>
                    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                        <h4 className="font-bold text-slate-800 flex items-center gap-2 mb-2">
                            <FiSettings className="text-primary" style={{ color: primaryColor }} /> Quick Setup Guide
                        </h4>
                        <ol className="text-xs text-slate-500 space-y-1.5 list-decimal pl-4">
                            <li>Connect your weighing scale via USB or COM port</li>
                            <li>Set the <strong>baud rate</strong> to match your scale (check manual)</li>
                            <li>Click <strong>Test Connection</strong> and select the correct port</li>
                            <li>Place a known weight on the scale to verify readings</li>
                            <li>Adjust the <strong>regex pattern</strong> if needed for your scale's data format</li>
                            <li>Click <strong>Save Settings</strong> to apply</li>
                        </ol>
                    </div>
                </div>
                </div>
            </div>
        </div>
    );
}
