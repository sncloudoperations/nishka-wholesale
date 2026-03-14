import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { useTheme } from '@/context/ThemeContext';
import { toast } from 'react-toastify';
import { FiSave, FiMessageSquare, FiInfo, FiCopy, FiCheckCircle, FiClock, FiChevronDown, FiChevronUp } from 'react-icons/fi';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';

const PlaceholderBadge = ({ text, toast }) => (
    <span
        className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-bold uppercase tracking-wider cursor-pointer hover:bg-slate-200 transition-colors"
        onClick={(e) => {
            e.stopPropagation();
            navigator.clipboard.writeText(`[[${text}]]`);
            if (toast) toast.info(`Copied [[${text}]]`);
        }}
    >
        <FiCopy className="w-2.5 h-2.5" />
        {text}
    </span>
);

const TemplateToggle = ({ isActive, onChange }) => (
    <label className="relative inline-flex items-center cursor-pointer scale-90" onClick={e => e.stopPropagation()}>
        <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => onChange(e.target.checked)}
            className="sr-only peer"
        />
        <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-green-500"></div>
        <span className="ml-2 text-[10px] font-bold text-slate-500 uppercase tracking-widest">{isActive ? 'Active' : 'Off'}</span>
    </label>
);

const TemplateSection = ({ title, isActive, templateValue, onChange, onActiveChange, placeholder, id, expandedTemplate, setExpandedTemplate, toast }) => {
    const isExpanded = expandedTemplate === id;
    return (
        <div className={`rounded-2xl border transition-all duration-300 ${isExpanded ? 'border-primary/20 bg-primary/5 shadow-sm' : 'border-slate-100 bg-slate-50/30'}`}>
            <div
                className="flex items-center justify-between p-4 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-primary/20 rounded-t-2xl"
                onClick={() => setExpandedTemplate(isExpanded ? null : id)}
                onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setExpandedTemplate(isExpanded ? null : id);
                    }
                }}
                tabIndex={0}
                role="button"
                aria-expanded={isExpanded}
            >
                <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${isExpanded ? 'bg-primary text-white' : 'bg-slate-200 text-slate-500'}`}>
                        {isExpanded ? <FiChevronUp /> : <FiChevronDown />}
                    </div>
                    <span className="text-sm font-bold text-slate-700 uppercase tracking-wider select-none">{title}</span>
                </div>
                <TemplateToggle
                    isActive={isActive}
                    onChange={onActiveChange}
                />
            </div>

            <AnimatePresence>
                {isExpanded && (
                    <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.3, ease: 'easeInOut' }}
                        className="overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                        onKeyDown={(e) => e.stopPropagation()}
                    >
                        <div className="px-4 pb-4 space-y-3">
                            <textarea
                                value={templateValue || ''}
                                onChange={(e) => onChange(e.target.value)}
                                className="w-full bg-white border border-slate-100 shadow-sm rounded-xl px-5 py-4 text-sm font-semibold leading-relaxed focus:ring-2 focus:ring-primary/20 transition-all min-h-[100px]"
                                placeholder={placeholder}
                                onKeyDown={(e) => e.stopPropagation()}
                            />
                            <div className="flex flex-wrap gap-2 pt-1" onKeyDown={(e) => e.stopPropagation()}>
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mr-2 py-1">Placeholders:</span>
                                {['sales', 'scheme', 'emi', 'credit', 'schemeCloseOtp'].includes(id) && (
                                    <>
                                        <PlaceholderBadge text="customer_name" toast={toast} />
                                        {id === 'sales' && <PlaceholderBadge text="bill_no" toast={toast} />}
                                        {(id === 'scheme' || id === 'emi' || id === 'schemeCloseOtp') && <PlaceholderBadge text="account_number" toast={toast} />}
                                        {id === 'emi' && <PlaceholderBadge text="receipt_no" toast={toast} />}
                                        {['sales', 'credit'].includes(id) && <PlaceholderBadge text="total_amount" toast={toast} />}
                                        {['emi', 'scheme'].includes(id) && <PlaceholderBadge text="amount" toast={toast} />}
                                        {id === 'scheme' && <PlaceholderBadge text="scheme_name" toast={toast} />}
                                        {id === 'emi' && <PlaceholderBadge text="emi_no" toast={toast} />}
                                        {id === 'schemeCloseOtp' && <PlaceholderBadge text="otp" toast={toast} />}
                                        <PlaceholderBadge text="company_name" toast={toast} />
                                    </>
                                )}
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default function WhatsAppSettings() {
    const { theme } = useTheme();
    const primaryColor = theme?.primaryColor || '#10b981';
    const [loading, setLoading] = useState(false);
    const [expandedTemplate, setExpandedTemplate] = useState('sales');
    const [settings, setSettings] = useState({
        apiKey: '',
        apiUrl: 'http://whatsappapi.fastsmsindia.com/wapp/api/send',
        isActive: true,
        salesTemplate: 'Hello [[customer_name]], thank you for your purchase! Your Bill No: [[bill_no]] for amount [[total_amount]] is ready. View here: [[link]]',
        isSalesActive: true,
        creditTemplate: 'Hello [[customer_name]], this is a reminder regarding your outstanding balance of [[total_amount]]. Please settle the payment at your earliest convenience. Thank you.',
        isCreditActive: true,
        schemeRegistrationTemplate: 'Hi [[customer_name]], your registration for [[scheme_name]] is successful. Account No: [[account_number]]. EMI amount [[emi_amount]]. Start Date: [[start_date]].',
        isSchemeRegistrationActive: true,
        emiReceiptTemplate: 'Hi [[customer_name]], your Installment of Rs.[[amount]] for A/C [[account_number]]/[[emi_no]] has been deposited successfully. Receipt No: [[receipt_no]]. Thank you.',
        isEmiReceiptActive: true,
        schemeCloseOtpTemplate: 'Hello [[customer_name]], your OTP to close account [[account_number]] is [[otp]]. Do not share this with anyone.',
        isSchemeCloseOtpActive: true,
        managementPhone: '',
        branchId: ''
    });

    const [branches, setBranches] = useState([]);

    useEffect(() => {
        fetchBranches();
    }, []);

    useEffect(() => {
        fetchSettings(settings.branchId);
    }, [settings.branchId]);

    const fetchBranches = async () => {
        try {
            const { data } = await api.get('/branches');
            setBranches(data);
            if (data.length > 0 && !settings.branchId) {
                setSettings(prev => ({ ...prev, branchId: data[0].id }));
            }
        } catch (err) {
            console.error('Failed to load branches:', err);
        }
    };

    const fetchSettings = async (branchId) => {
        try {
            const endpoint = branchId ? `/whatsapp/settings?branchId=${branchId}` : '/whatsapp/settings';
            const { data } = await api.get(endpoint);
            if (data) {
                setSettings(prev => ({ ...prev, ...data, branchId: branchId || data.branchId || '' }));
            } else {
                // If no settings returned (e.g., new branch), reset fields but keep branchId
                setSettings(prev => ({
                    apiKey: '',
                    apiUrl: 'http://whatsappapi.fastsmsindia.com/wapp/api/send',
                    isActive: true,
                    salesTemplate: 'Hello [[customer_name]], thank you for your purchase! Your Bill No: [[bill_no]] for amount [[total_amount]] is ready. View here: [[link]]',
                    isSalesActive: true,
                    creditTemplate: 'Hello [[customer_name]], this is a reminder regarding your outstanding balance of [[total_amount]]. Please settle the payment at your earliest convenience. Thank you.',
                    isCreditActive: true,
                    schemeRegistrationTemplate: 'Hi [[customer_name]], your registration for [[scheme_name]] is successful. Account No: [[account_number]]. EMI amount [[emi_amount]]. Start Date: [[start_date]].',
                    isSchemeRegistrationActive: true,
                    emiReceiptTemplate: 'Hi [[customer_name]], your Installment of Rs.[[amount]] for A/C [[account_number]]/[[emi_no]] has been deposited successfully. Receipt No: [[receipt_no]]. Thank you.',
                    isEmiReceiptActive: true,
                    schemeCloseOtpTemplate: 'Hello [[customer_name]], your OTP to close account [[account_number]] is [[otp]]. Do not share this with anyone.',
                    isSchemeCloseOtpActive: true,
                    managementPhone: '',
                    branchId: branchId
                }));
            }
        } catch (err) {
            console.error('Failed to load WhatsApp settings:', err);
        }
    };

    const handleSave = async () => {
        setLoading(true);
        try {
            await api.post('/whatsapp/settings', settings);
            toast.success('WhatsApp settings updated successfully!');
        } catch (err) {
            console.error(err);
            toast.error('Failed to save settings');
        } finally {
            setLoading(false);
        }
    };

    return (
        <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-5xl mx-auto space-y-8 pb-12"
        >
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900 tracking-tight">WhatsApp Integration</h1>
                    <p className="text-slate-500 text-sm">Configure your fastsmsindia API credentials and design message templates.</p>
                </div>
                <div className="flex gap-2">
                    <Link href="/settings/whatsapp-history">
                        <button className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-600 font-bold text-sm hover:shadow-sm transition-all">
                            <FiClock /> View History
                        </button>
                    </Link>
                    <button
                        onClick={handleSave}
                        disabled={loading}
                        className="flex items-center gap-2 px-6 py-2.5 rounded-xl text-white font-bold text-sm shadow-lg shadow-primary/20 hover:shadow-primary/30 transition-all disabled:opacity-50"
                        style={{ backgroundColor: primaryColor }}
                    >
                        <FiSave />
                        {loading ? 'Saving...' : 'Save Configuration'}
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

                {/* API Settings */}
                <div className="lg:col-span-1 space-y-6">
                    <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-6">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-green-50 text-green-600 flex items-center justify-center">
                                <FiMessageSquare className="w-5 h-5" />
                            </div>
                            <h2 className="font-bold text-slate-800">Connection Settings</h2>
                        </div>

                        <div className="space-y-4">
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-1">Configure For Branch</label>
                                <select
                                    value={settings.branchId || ''}
                                    onChange={(e) => setSettings({ ...settings, branchId: e.target.value })}
                                    className="w-full bg-slate-50 border-none rounded-xl px-4 py-3 text-sm font-semibold focus:ring-2 focus:ring-primary/20 transition-all text-slate-700"
                                >
                                    <option value="">Global / Default Settings</option>
                                    {branches.map(b => (
                                        <option key={b.id} value={b.id}>{b.name}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-1">API Endpoint</label>
                                <input
                                    type="text"
                                    value={settings.apiUrl}
                                    onChange={(e) => setSettings({ ...settings, apiUrl: e.target.value })}
                                    className="w-full bg-slate-50 border-none rounded-xl px-4 py-3 text-sm font-semibold focus:ring-2 focus:ring-primary/20 transition-all"
                                    placeholder="Enter API URL"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-1">API Key</label>
                                <input
                                    type="password"
                                    value={settings.apiKey || ''}
                                    onChange={(e) => setSettings({ ...settings, apiKey: e.target.value })}
                                    className="w-full bg-slate-50 border-none rounded-xl px-4 py-3 text-sm font-semibold focus:ring-2 focus:ring-primary/20 transition-all"
                                    placeholder="••••••••••••••••"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-1">Management Phone</label>
                                <input
                                    type="text"
                                    value={settings.managementPhone || ''}
                                    onChange={(e) => setSettings({ ...settings, managementPhone: e.target.value })}
                                    className="w-full bg-slate-50 border-none rounded-xl px-4 py-3 text-sm font-semibold focus:ring-2 focus:ring-primary/20 transition-all"
                                    placeholder="For receiving OTPs (e.g., +919000000000)"
                                />
                            </div>

                            <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl">
                                <div className="flex flex-col">
                                    <span className="text-xs font-bold text-slate-700">Global Integration</span>
                                    <span className="text-[10px] text-slate-400">Master switch for all messages</span>
                                </div>
                                <label className="relative inline-flex items-center cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={settings.isActive}
                                        onChange={(e) => setSettings({ ...settings, isActive: e.target.checked })}
                                        className="sr-only peer"
                                    />
                                    <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-green-500"></div>
                                </label>
                            </div>
                        </div>

                        <div className="p-4 bg-blue-50 rounded-xl flex gap-3 border border-blue-100">
                            <FiInfo className="text-blue-500 mt-1 flex-shrink-0" />
                            <p className="text-[11px] text-blue-700 leading-relaxed font-medium">
                                Template-specific toggles will only work if the Global Integration is ON.
                            </p>
                        </div>
                    </div>
                </div>

                {/* Template Designer */}
                <div className="lg:col-span-2 space-y-6">
                    <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-4">
                        <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center">
                                    <FiCheckCircle className="w-5 h-5" />
                                </div>
                                <h2 className="font-bold text-slate-800">Custom Message Templates</h2>
                            </div>
                        </div>

                        <div className="space-y-3">
                            <TemplateSection
                                id="sales"
                                title="POS Sales Invoice"
                                isActive={settings.isSalesActive}
                                templateValue={settings.salesTemplate}
                                onActiveChange={(val) => setSettings({ ...settings, isSalesActive: val })}
                                onChange={(val) => setSettings({ ...settings, salesTemplate: val })}
                                placeholder="Example: Hello [[customer_name]], thank you for your purchase!"
                                expandedTemplate={expandedTemplate}
                                setExpandedTemplate={setExpandedTemplate}
                                toast={toast}
                            />

                            <TemplateSection
                                id="scheme"
                                title="Scheme Registration"
                                isActive={settings.isSchemeRegistrationActive}
                                templateValue={settings.schemeRegistrationTemplate}
                                onActiveChange={(val) => setSettings({ ...settings, isSchemeRegistrationActive: val })}
                                onChange={(val) => setSettings({ ...settings, schemeRegistrationTemplate: val })}
                                placeholder="Example: Hi [[customer_name]], welcome to [[scheme_name]]..."
                                expandedTemplate={expandedTemplate}
                                setExpandedTemplate={setExpandedTemplate}
                                toast={toast}
                            />

                            <TemplateSection
                                id="emi"
                                title="EMI Payment Receipt"
                                isActive={settings.isEmiReceiptActive}
                                templateValue={settings.emiReceiptTemplate}
                                onActiveChange={(val) => setSettings({ ...settings, isEmiReceiptActive: val })}
                                onChange={(val) => setSettings({ ...settings, emiReceiptTemplate: val })}
                                placeholder="Example: Hi [[customer_name]], your installment of [[amount]] received..."
                                expandedTemplate={expandedTemplate}
                                setExpandedTemplate={setExpandedTemplate}
                                toast={toast}
                            />

                            <TemplateSection
                                id="credit"
                                title="Credit / Debt Reminder"
                                isActive={settings.isCreditActive}
                                templateValue={settings.creditTemplate}
                                onActiveChange={(val) => setSettings({ ...settings, isCreditActive: val })}
                                onChange={(val) => setSettings({ ...settings, creditTemplate: val })}
                                placeholder="Example: Hello [[customer_name]], your outstanding balance is..."
                                expandedTemplate={expandedTemplate}
                                setExpandedTemplate={setExpandedTemplate}
                                toast={toast}
                            />

                            <TemplateSection
                                id="schemeCloseOtp"
                                title="Scheme Closure OTP"
                                isActive={settings.isSchemeCloseOtpActive}
                                templateValue={settings.schemeCloseOtpTemplate}
                                onActiveChange={(val) => setSettings({ ...settings, isSchemeCloseOtpActive: val })}
                                onChange={(val) => setSettings({ ...settings, schemeCloseOtpTemplate: val })}
                                placeholder="Example: Hello [[customer_name]], your OTP to close account [[account_number]] is [[otp]]."
                                expandedTemplate={expandedTemplate}
                                setExpandedTemplate={setExpandedTemplate}
                                toast={toast}
                            />
                        </div>
                    </div>
                </div>
            </div>
        </motion.div>
    );
}
