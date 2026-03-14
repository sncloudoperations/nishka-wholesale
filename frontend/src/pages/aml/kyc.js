import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { useTheme } from '@/context/ThemeContext';
import { 
    FiUsers, FiShield, FiCheckCircle, FiXCircle, 
    FiSearch, FiFilter, FiSave, FiAlertCircle, FiGlobe, FiRefreshCw
} from 'react-icons/fi';
import Head from 'next/head';
import { toast } from 'react-toastify';

export default function KYCManagement() {
    const { theme } = useTheme();
    const [customers, setCustomers] = useState([]);
    const [selectedCustomer, setSelectedCustomer] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [kycData, setKycData] = useState({
        fullName: '',
        nationality: '',
        emiratesId: '',
        passportNumber: '',
        dateOfBirth: '',
        riskLevel: 'LOW',
        pepFlag: false,
        sanctionsStatus: 'CLEAN',
        verified: false
    });

    useEffect(() => {
        fetchCustomers();
    }, []);

    const fetchCustomers = async () => {
        try {
            setLoading(true);
            const res = await api.get('/customers');
            setCustomers(res.data);
        } catch (error) {
            console.error('Fetch Customers Error:', error);
            toast.error('Failed to load customers');
        } finally {
            setLoading(false);
        }
    };

    const handleCustomerSelect = async (customer) => {
        setSelectedCustomer(customer);
        try {
            const res = await api.get(`/aml/kyc/${customer.id}`);
            if (res.data) {
                setKycData({
                    fullName: res.data.fullName || customer.name,
                    nationality: res.data.nationality || '',
                    emiratesId: res.data.emiratesId || '',
                    passportNumber: res.data.passportNumber || '',
                    dateOfBirth: res.data.dateOfBirth ? new Date(res.data.dateOfBirth).toISOString().split('T')[0] : '',
                    riskLevel: res.data.riskLevel || 'LOW',
                    pepFlag: res.data.pepFlag || false,
                    sanctionsStatus: res.data.sanctionsStatus || 'CLEAN',
                    verified: res.data.verified || false
                });
            } else {
                setKycData({
                    fullName: customer.name,
                    nationality: '',
                    emiratesId: '',
                    passportNumber: '',
                    dateOfBirth: '',
                    riskLevel: 'LOW',
                    pepFlag: false,
                    sanctionsStatus: 'CLEAN',
                    verified: false
                });
            }
        } catch (error) {
            console.error('Fetch KYC Error:', error);
        }
    };

    const handleSaveKYC = async () => {
        if (!selectedCustomer) return;
        try {
            setSaving(true);
            await api.post('/aml/kyc', {
                customerId: selectedCustomer.id,
                ...kycData
            });
            toast.success(`KYC updated for ${kycData.fullName}`);
        } catch (error) {
            console.error('Save KYC Error:', error);
            toast.error('Failed to save KYC details');
        } finally {
            setSaving(false);
        }
    };

    const filteredCustomers = customers.filter(c => 
        c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (c.phone && c.phone.includes(searchQuery))
    );

    return (
        <div className="max-w-7xl mx-auto space-y-8 pb-12">
            <Head>
                <title>Customer KYC | {theme.companyProfile?.companyName || 'Jewellery ERP'}</title>
            </Head>

            <div className="flex justify-between items-end">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800 tracking-tight flex items-center gap-3">
                        <FiShield className="text-primary" /> Customer KYC Management
                    </h1>
                    <p className="text-slate-500 text-sm">Regulatory compliance and Enhanced Due Diligence (EDD).</p>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 bg-white border border-slate-200 rounded-[32px] overflow-hidden shadow-sm min-h-[700px]">
                
                {/* Customer Sidebar */}
                <div className="lg:col-span-4 border-r border-slate-100 bg-slate-50/30 flex flex-col">
                    <div className="p-6 border-b border-slate-100 bg-white">
                        <div className="relative group">
                            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-primary transition-colors" />
                            <input
                                type="text"
                                placeholder="Search customers..."
                                className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:bg-white focus:border-primary transition-all text-sm"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                        </div>
                    </div>
                    <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
                        {filteredCustomers.map((customer) => (
                            <div
                                key={customer.id}
                                onClick={() => handleCustomerSelect(customer)}
                                className={`p-5 cursor-pointer transition-all hover:bg-white
                                    ${selectedCustomer?.id === customer.id ? 'bg-white border-l-4 border-primary shadow-sm' : ''}
                                `}
                            >
                                <div className="flex justify-between items-start mb-1">
                                    <span className={`text-sm font-bold ${selectedCustomer?.id === customer.id ? 'text-primary' : 'text-slate-700'}`}>
                                        {customer.name}
                                    </span>
                                    {customer.partyType === 'B2B' && (
                                        <span className="text-[8px] bg-blue-100 text-blue-600 px-1.5 py-0.5 rounded font-black">B2B</span>
                                    )}
                                </div>
                                <div className="text-[10px] text-slate-400 font-bold uppercase tracking-tight">{customer.phone || 'NO PHONE'}</div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* KYC Form */}
                <div className="lg:col-span-8 p-10 animate-in fade-in slide-in-from-right-4 duration-300">
                    {selectedCustomer ? (
                        <div className="space-y-10">
                            <div className="flex items-center justify-between border-b border-slate-100 pb-6">
                                <div className="flex items-center gap-4">
                                    <div className="w-14 h-14 bg-primary/10 text-primary rounded-2xl flex items-center justify-center text-xl font-black shadow-sm">
                                        {kycData.fullName.charAt(0)}
                                    </div>
                                    <div>
                                        <h3 className="text-xl font-black text-primary tracking-tight">{kycData.fullName}</h3>
                                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest flex items-center gap-1">
                                            Account ID: {selectedCustomer.id} • Registered {new Date().toLocaleDateString()}
                                        </p>
                                    </div>
                                </div>
                                <div className={`flex items-center gap-2 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest
                                    ${kycData.verified ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' : 'bg-slate-50 text-slate-400 border border-slate-100'}
                                `}>
                                    {kycData.verified ? <FiCheckCircle /> : <FiAlertCircle />}
                                    {kycData.verified ? 'Verified' : 'Unverified'}
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-8">
                                <div className="space-y-6">
                                    <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] flex items-center gap-2">
                                        <FiUsers className="text-primary" /> Identity Information
                                    </h4>
                                    
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2 pl-1">Full Legal Name</label>
                                        <input
                                            type="text"
                                            value={kycData.fullName}
                                            onChange={(e) => setKycData({ ...kycData, fullName: e.target.value })}
                                            className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-5 py-4 text-sm font-bold text-slate-700 outline-none focus:ring-4 focus:ring-primary/10 transition-all shadow-inner"
                                        />
                                    </div>

                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2 pl-1">Nationality</label>
                                            <input
                                                type="text"
                                                value={kycData.nationality}
                                                onChange={(e) => setKycData({ ...kycData, nationality: e.target.value })}
                                                className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-5 py-4 text-sm font-bold text-slate-700 outline-none shadow-inner"
                                                placeholder="e.g. United Arab Emirates"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2 pl-1">Date of Birth</label>
                                            <input
                                                type="date"
                                                value={kycData.dateOfBirth}
                                                onChange={(e) => setKycData({ ...kycData, dateOfBirth: e.target.value })}
                                                className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-5 py-4 text-sm font-bold text-slate-700 outline-none shadow-inner"
                                            />
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2 pl-1">Emirates ID</label>
                                            <input
                                                type="text"
                                                value={kycData.emiratesId}
                                                onChange={(e) => setKycData({ ...kycData, emiratesId: e.target.value })}
                                                className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-5 py-4 text-sm font-bold text-slate-700 outline-none shadow-inner"
                                                placeholder="784-XXXX-XXXXXXX-X"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2 pl-1">Passport Number</label>
                                            <input
                                                type="text"
                                                value={kycData.passportNumber}
                                                onChange={(e) => setKycData({ ...kycData, passportNumber: e.target.value })}
                                                className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-5 py-4 text-sm font-bold text-slate-700 outline-none shadow-inner"
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div className="space-y-6">
                                    <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] flex items-center gap-2">
                                        <FiShield className="text-primary" /> Compliance & Risk Level
                                    </h4>

                                    <div className="p-6 bg-slate-50 border border-slate-100 rounded-3xl space-y-6">
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-bold text-slate-600">Risk Assessment</span>
                                            <div className="flex bg-white p-1 rounded-xl shadow-inner border border-slate-100">
                                                {['LOW', 'MEDIUM', 'HIGH'].map(lvl => (
                                                    <button
                                                        key={lvl}
                                                        onClick={() => setKycData({ ...kycData, riskLevel: lvl })}
                                                        className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase transition-all
                                                            ${kycData.riskLevel === lvl 
                                                                ? lvl === 'HIGH' ? 'bg-rose-500 text-white shadow-lg shadow-rose-200' : 'bg-primary text-white shadow-lg shadow-primary/30'
                                                                : 'text-slate-400 hover:text-slate-600'
                                                            }
                                                        `}
                                                    >
                                                        {lvl}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>

                                        <label className="flex items-center justify-between cursor-pointer group">
                                            <div>
                                                <span className="text-xs font-bold text-slate-600 block">Politically Exposed Person (PEP)</span>
                                                <span className="text-[10px] text-slate-400 font-bold uppercase">Public office or government ties</span>
                                            </div>
                                            <div className="relative inline-flex items-center">
                                                <input
                                                    type="checkbox"
                                                    className="sr-only peer"
                                                    checked={kycData.pepFlag}
                                                    onChange={(e) => setKycData({ ...kycData, pepFlag: e.target.checked })}
                                                />
                                                <div className="w-12 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary/20 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all after:shadow-sm peer-checked:bg-primary"></div>
                                            </div>
                                        </label>

                                        <label className="flex items-center justify-between cursor-pointer group">
                                            <div>
                                                <span className="text-xs font-bold text-slate-600 block">KYC Verification Status</span>
                                                <span className="text-[10px] text-slate-400 font-bold uppercase">Documents confirmed manually</span>
                                            </div>
                                            <div className="relative inline-flex items-center">
                                                <input
                                                    type="checkbox"
                                                    className="sr-only peer"
                                                    checked={kycData.verified}
                                                    onChange={(e) => setKycData({ ...kycData, verified: e.target.checked })}
                                                />
                                                <div className="w-12 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary/20 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all after:shadow-sm peer-checked:bg-emerald-500"></div>
                                            </div>
                                        </label>

                                        <div className="pt-2 border-t border-slate-200">
                                            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2">Sanctions Screening</label>
                                            <select 
                                                className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-xs font-bold text-slate-700 focus:ring-4 focus:ring-primary/10 transition-all"
                                                value={kycData.sanctionsStatus}
                                                onChange={(e) => setKycData({ ...kycData, sanctionsStatus: e.target.value })}
                                            >
                                                <option value="CLEAN">Clean / No Matches</option>
                                                <option value="HIT">Potential Hit (Check Required)</option>
                                                <option value="BLOCKED">Sanctioned / Blocked</option>
                                            </select>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="pt-10 border-t border-slate-100 flex justify-end items-center gap-6">
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                                    <FiGlobe /> Data will be stored in compliance with local regulations
                                </p>
                                <button
                                    onClick={handleSaveKYC}
                                    disabled={saving}
                                    className="flex items-center gap-3 px-12 py-4 bg-primary text-white rounded-2xl text-sm font-black uppercase tracking-widest shadow-2xl shadow-primary/30 hover:shadow-primary/50 hover:-translate-y-1 transition-all active:scale-95 disabled:opacity-50"
                                >
                                    {saving ? <FiRefreshCw className="animate-spin" /> : <FiSave size={18} />}
                                    Save KYC Profile
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center h-full text-slate-300">
                            <FiUsers size={80} className="mb-4 opacity-20" />
                            <h3 className="text-lg font-bold">Select a Customer</h3>
                            <p className="text-sm">Choose a customer from the left sidebar to manage KYC.</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
