import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import api from '@/lib/api';
import { 
    FiUser, FiPhone, FiMail, FiMapPin, FiCalendar, FiBriefcase, 
    FiTrendingUp, FiClock, FiMessageSquare, FiExternalLink,
    FiShoppingBag, FiDollarSign, FiTool, FiCheckCircle, FiPieChart,
    FiArrowUpRight, FiArrowDownLeft, FiActivity, FiLayers
} from 'react-icons/fi';
import { useTheme } from '@/context/ThemeContext';
import { motion, AnimatePresence } from 'framer-motion';

export default function Customer360() {
    const router = useRouter();
    const { id } = router.query;
    const { theme } = useTheme();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState('overview');
    const [showInteractionModal, setShowInteractionModal] = useState(false);
    const [staff, setStaff] = useState([]);
    const [interactionForm, setInteractionForm] = useState({
        type: 'CALL',
        notes: '',
        staffId: ''
    });

    useEffect(() => {
        if (id) {
            fetchCustomerData();
            fetchStaff();
        }
    }, [id]);

    const fetchStaff = async () => {
        try {
            const res = await api.get('/users');
            setStaff(res.data);
        } catch (err) { console.error(err); }
    };

    const fetchCustomerData = async () => {
        try {
            const res = await api.get(`/crm/customer-360/${id}`);
            setData(res.data);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const handleLogInteraction = async (e) => {
        e.preventDefault();
        try {
            await api.post('/crm/interactions', {
                ...interactionForm,
                customerId: parseInt(id),
                staffId: parseInt(interactionForm.staffId)
            });
            import('react-toastify').then(({ toast }) => toast.success('Interaction logged'));
            setShowInteractionModal(false);
            setInteractionForm({ type: 'CALL', notes: '', staffId: '' });
            fetchCustomerData();
        } catch (err) {
            import('react-toastify').then(({ toast }) => toast.error('Failed to log interaction'));
        }
    };

    if (loading) return (
        <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: 'var(--background)' }}>
            <div className="flex flex-col items-center gap-4">
                <div className="w-16 h-16 border-4 border-t-transparent animate-spin rounded-full" style={{ borderColor: 'var(--primary)', borderTopColor: 'transparent' }}></div>
                <p className="font-black text-xs uppercase tracking-[0.3em]" style={{ color: 'var(--text-secondary)' }}>Assembling Intelligence...</p>
            </div>
        </div>
    );

    if (!data) return <div className="p-20 text-center font-bold text-rose-400">Customer profile not found.</div>;

    const { 
        customer, leads, deals, tasks, visits, interactions, reminders, 
        campaigns, segments, sales, payments, schemes, repairs, oldGold, 
        approvals, financialStats 
    } = data;

    const tabs = [
        { id: 'overview', label: 'Overview', icon: <FiActivity /> },
        { id: 'business', label: 'Invoices & Ledger', icon: <FiShoppingBag /> },
        { id: 'services', label: 'Schemes & Repairs', icon: <FiLayers /> },
        { id: 'interactions', label: 'Engagement CRM', icon: <FiMessageSquare /> }
    ];

    return (
        <div className="p-6 md:p-8 w-full max-w-[1600px] mx-auto min-h-screen" style={{ backgroundColor: 'var(--background)' }}>
            
            {/* Header / Premium Profile Card */}
            <div className="rounded-[3rem] p-8 md:p-12 shadow-2xl border mb-8 overflow-hidden relative" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                {/* Decorative blob */}
                <div className="absolute top-0 right-0 w-96 h-96 rounded-full -mr-48 -mt-48 blur-3xl opacity-20 pointer-events-none" style={{ backgroundColor: 'var(--primary)' }}></div>
                <div className="absolute bottom-0 left-0 w-64 h-64 rounded-full -ml-32 -mb-32 blur-3xl opacity-10 pointer-events-none" style={{ backgroundColor: 'var(--info)' }}></div>

                <div className="relative flex flex-col md:flex-row gap-10 items-center">
                    {/* Avatar with Ring */}
                    <div className="relative">
                        <div className="w-36 h-36 rounded-[3rem] flex items-center justify-center text-5xl font-black text-white shadow-2xl relative z-10" style={{ backgroundColor: 'var(--primary)' }}>
                            {customer.name?.[0]}
                        </div>
                        <div className="absolute inset-0 scale-110 border-2 rounded-[3.2rem] opacity-20 animate-pulse" style={{ borderColor: 'var(--primary)' }}></div>
                    </div>

                    <div className="flex-1 text-center md:text-left">
                        <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 mb-4">
                            <h1 className="text-4xl md:text-5xl font-black tracking-tighter" style={{ color: 'var(--text-primary)' }}>{customer.name}</h1>
                            <div className="px-5 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border flex items-center gap-2" 
                                 style={{ backgroundColor: 'var(--background)', color: 'var(--primary)', borderColor: 'var(--primary-border)' }}>
                                <span className="w-2 h-2 rounded-full animate-ping" style={{ backgroundColor: 'var(--primary)' }}></span>
                                {customer.customerType || 'REGULAR'}
                            </div>
                        </div>

                        <div className="flex flex-wrap justify-center md:justify-start gap-8 font-bold text-sm">
                            <div className="flex items-center gap-3" style={{ color: 'var(--text-secondary)' }}>
                                <div className="p-2 rounded-xl bg-[var(--background)] shadow-sm"><FiPhone style={{ color: 'var(--primary)' }} /></div>
                                {customer.phone}
                            </div>
                            {customer.email && (
                                <div className="flex items-center gap-3" style={{ color: 'var(--text-secondary)' }}>
                                    <div className="p-2 rounded-xl bg-[var(--background)] shadow-sm"><FiMail style={{ color: 'var(--primary)' }} /></div>
                                    {customer.email}
                                </div>
                            )}
                            <div className="flex items-center gap-3 px-4 py-2 rounded-2xl border bg-[var(--primary-light)] text-[var(--primary)] shadow-sm" style={{ borderColor: 'var(--primary-border)' }}>
                                <FiUser /> RM: {customer.accountManager?.name || 'Unassigned'}
                            </div>
                        </div>
                    </div>

                    {/* Quick Stats Grid */}
                    <div className="grid grid-cols-2 gap-4 w-full md:w-auto">
                        <div className="p-6 rounded-[2rem] border text-center shadow-inner relative overflow-hidden" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                            <div className="absolute top-0 right-0 p-2 opacity-5"><FiTrendingUp size={40} /></div>
                            <p className="text-[10px] font-black uppercase tracking-[0.2em] mb-1" style={{ color: 'var(--text-secondary)' }}>Purchases</p>
                            <p className="text-2xl font-black tracking-tight" style={{ color: 'var(--text-primary)' }}>₹{financialStats.totalPurchases?.toLocaleString()}</p>
                        </div>
                        <div className="p-6 rounded-[2rem] border text-center shadow-inner relative overflow-hidden" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                            <div className="absolute top-0 right-0 p-2 opacity-5"><FiDollarSign size={40} /></div>
                            <p className="text-[10px] font-black uppercase tracking-[0.2em] mb-1" style={{ color: 'var(--text-secondary)' }}>Balance</p>
                            <p className="text-2xl font-black tracking-tight" style={{ color: financialStats.balance > 0 ? 'var(--danger)' : 'var(--success)' }}>
                                ₹{Math.abs(financialStats.balance)?.toLocaleString()}
                                {financialStats.balance > 0 && <span className="text-[10px] ml-1 block opacity-60">DUE</span>}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Tab Navigation */}
                <div className="mt-12 flex flex-wrap gap-4 border-t pt-8" style={{ borderColor: 'var(--border)' }}>
                    {tabs.map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={`px-8 py-3 rounded-2xl font-black uppercase text-[10px] tracking-widest transition-all flex items-center gap-3 active:scale-95 ${
                                activeTab === tab.id ? 'text-white shadow-xl' : ''
                            }`}
                            style={{ 
                                backgroundColor: activeTab === tab.id ? 'var(--primary)' : 'transparent',
                                color: activeTab === tab.id ? '#fff' : 'var(--text-secondary)',
                                border: activeTab === tab.id ? 'none' : '1px solid var(--border)'
                            }}
                        >
                            {tab.icon} {tab.label}
                        </button>
                    ))}
                    <div className="flex-1"></div>
                    <button 
                        onClick={() => setShowInteractionModal(true)}
                        className="px-8 py-3 bg-[var(--primary)] text-white rounded-2xl font-black uppercase text-[10px] tracking-widest shadow-lg hover:shadow-primary/20 transition-all flex items-center gap-3"
                    >
                        <FiMessageSquare /> Log Interaction
                    </button>
                </div>
            </div>

            {/* Dynamic Content Area */}
            <AnimatePresence mode="wait">
                <motion.div
                    key={activeTab}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                    transition={{ duration: 0.3 }}
                >
                    {activeTab === 'overview' && (
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                            {/* Key Performance Indicators */}
                            <div className="lg:col-span-2 space-y-8">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                    {/* Behavioral Card */}
                                    <div className="rounded-[2.5rem] p-8 shadow-xl border flex flex-col justify-between overflow-hidden relative" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                                        <div className="absolute top-0 right-0 w-32 h-32 rounded-full -mr-16 -mt-16 opacity-5 pointer-events-none" style={{ backgroundColor: 'var(--primary)' }}></div>
                                        <div>
                                            <h3 className="text-xl font-black mb-6 tracking-tight flex items-center gap-3" style={{ color: 'var(--text-primary)' }}>
                                                <FiActivity style={{ color: 'var(--primary)' }} /> Behavioral Index
                                            </h3>
                                            <div className="space-y-4">
                                                <div className="p-5 rounded-3xl bg-[var(--background)] border" style={{ borderColor: 'var(--border)' }}>
                                                    <p className="text-[10px] font-black uppercase tracking-widest text-[var(--text-secondary)] mb-1">Preferred Style</p>
                                                    <p className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>{customer.preferredCategory || 'Unclassified'}</p>
                                                </div>
                                                <div className="p-5 rounded-3xl bg-[var(--background)] border" style={{ borderColor: 'var(--border)' }}>
                                                    <p className="text-[10px] font-black uppercase tracking-widest text-[var(--text-secondary)] mb-1">Store Loyalty</p>
                                                    <div className="flex items-center gap-4">
                                                        <div className="flex-1 h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                                                            <div className="h-full rounded-full" style={{ width: '75%', backgroundColor: 'var(--success)' }}></div>
                                                        </div>
                                                        <span className="font-black text-sm" style={{ color: 'var(--success)' }}>HIGH</span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Last Purchase Card */}
                                    <div className="rounded-[2.5rem] p-8 shadow-xl border overflow-hidden relative" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                                        <h3 className="text-xl font-black mb-6 tracking-tight flex items-center gap-3" style={{ color: 'var(--text-primary)' }}>
                                            <FiShoppingBag style={{ color: 'var(--info)' }} /> Recent Activity
                                        </h3>
                                        {sales && sales[0] ? (
                                            <div className="space-y-4">
                                                <div className="flex justify-between items-center">
                                                    <div>
                                                        <p className="text-2xl font-black" style={{ color: 'var(--text-primary)' }}>₹{parseFloat(sales[0].totalAmount).toLocaleString()}</p>
                                                        <p className="text-[10px] font-bold text-[var(--text-secondary)] uppercase">Inv: {sales[0].invoiceNumber}</p>
                                                    </div>
                                                    <div className="p-3 rounded-2xl bg-[var(--info-light)] text-[var(--info)] border shadow-sm" style={{ borderColor: 'var(--info-border)' }}>
                                                        <FiArrowUpRight size={24} />
                                                    </div>
                                                </div>
                                                <div className="pt-4 border-t" style={{ borderColor: 'var(--border)' }}>
                                                    <p className="text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>Items Picked:</p>
                                                    <p className="text-xs font-black truncate" style={{ color: 'var(--text-primary)' }}>
                                                        {sales[0].items?.map(it => it.product?.name).join(', ') || 'Various Items'}
                                                    </p>
                                                </div>
                                            </div>
                                        ) : (
                                            <p className="text-center py-10 italic text-[var(--text-secondary)]">No retail history yet.</p>
                                        )}
                                    </div>
                                </div>

                                {/* Next Action List */}
                                <div className="rounded-[3rem] p-10 shadow-xl border" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                                    <h3 className="text-xl font-black mb-8 flex items-center gap-3 uppercase tracking-tighter" style={{ color: 'var(--text-primary)' }}>
                                        <FiCheckCircle style={{ color: 'var(--primary)' }} /> Planned Tasks & Actions
                                    </h3>
                                    <div className="space-y-4">
                                        {tasks && tasks.filter(t => t.status === 'PENDING').slice(0, 3).map(task => (
                                            <div key={task.id} className="p-6 rounded-[2rem] bg-[var(--background)] border flex items-center justify-between" style={{ borderColor: 'var(--border)' }}>
                                                <div className="flex items-center gap-5">
                                                    <div className={`p-4 rounded-2xl ${
                                                        task.priority === 'HIGH' ? 'bg-rose-500/10 text-rose-500' : 
                                                        task.priority === 'MEDIUM' ? 'bg-amber-500/10 text-amber-500' : 'bg-blue-500/10 text-blue-500'
                                                    }`}>
                                                        <FiCalendar size={20} />
                                                    </div>
                                                    <div>
                                                        <h4 className="font-black text-lg" style={{ color: 'var(--text-primary)' }}>{task.title}</h4>
                                                        <p className="text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>Due: {new Date(task.dueDate).toLocaleDateString()}</p>
                                                    </div>
                                                </div>
                                                <button className="px-5 py-2 rounded-xl text-[10px] font-black uppercase text-white shadow-md active:scale-95" style={{ backgroundColor: 'var(--primary)' }}>OPEN</button>
                                            </div>
                                        ))}
                                        {(!tasks || tasks.filter(t => t.status === 'PENDING').length === 0) && (
                                            <div className="text-center py-10 italic border-2 border-dashed rounded-[3rem]" style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
                                                No pending tasks for this user.
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Right Sidebar: Quick Visuals */}
                            <div className="space-y-8">
                                <div className="rounded-[2.5rem] p-8 bg-[var(--primary-dark)] text-white shadow-2xl relative overflow-hidden">
                                     <div className="absolute top-0 right-0 w-32 h-32 rounded-full -mr-16 -mt-16 opacity-10 pointer-events-none" style={{ backgroundColor: '#fff' }}></div>
                                     <h3 className="text-lg font-black italic uppercase tracking-widest mb-6 flex items-center gap-3"><FiPieChart /> Sales Mix</h3>
                                     <div className="space-y-6">
                                         <div>
                                             <div className="flex justify-between mb-2 text-[10px] font-black uppercase"><span>Gold</span><span>65%</span></div>
                                             <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                                                 <div className="h-full bg-amber-400" style={{ width: '65%' }}></div>
                                             </div>
                                         </div>
                                         <div>
                                             <div className="flex justify-between mb-2 text-[10px] font-black uppercase"><span>Diamond</span><span>25%</span></div>
                                             <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                                                 <div className="h-full bg-cyan-400" style={{ width: '25%' }}></div>
                                             </div>
                                         </div>
                                         <div>
                                             <div className="flex justify-between mb-2 text-[10px] font-black uppercase"><span>Silver</span><span>10%</span></div>
                                             <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                                                 <div className="h-full bg-slate-300" style={{ width: '10%' }}></div>
                                             </div>
                                         </div>
                                     </div>
                                </div>

                                <div className="rounded-[2.5rem] p-8 border shadow-xl flex flex-col items-center text-center" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                                    <div className="w-20 h-20 rounded-full flex items-center justify-center text-4xl mb-4 bg-emerald-500/10 text-emerald-500">
                                        <FiActivity />
                                    </div>
                                    <h3 className="text-lg font-black uppercase mb-2" style={{ color: 'var(--text-primary)' }}>Visit Frequency</h3>
                                    <p className="text-3xl font-black text-[var(--primary)]">{visits ? visits.length : 0}</p>
                                    <p className="text-[10px] font-bold uppercase mt-2" style={{ color: 'var(--text-secondary)' }}>Recorded store visits</p>
                                </div>
                            </div>
                        </div>
                    )}

                    {activeTab === 'business' && (
                        <div className="space-y-8">
                            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                                {[
                                    { label: 'Purchases', val: financialStats?.totalPurchases || 0, color: 'var(--primary)', icon: <FiShoppingBag /> },
                                    { label: 'Payments', val: financialStats?.totalPaid || 0, color: 'var(--success)', icon: <FiArrowDownLeft /> },
                                    { label: 'Old Gold', val: financialStats?.totalOldGold || 0, color: 'var(--warning)', icon: <FiTrendingUp /> },
                                    { label: 'Balance', val: financialStats?.balance || 0, color: 'var(--danger)', icon: <FiDollarSign /> }
                                ].map((stat, i) => (
                                    <div key={i} className="p-6 rounded-3xl border shadow-sm flex flex-col" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                                        <div className="flex justify-between items-center mb-4">
                                            <div className="p-3 rounded-2xl bg-[var(--background)] shadow-sm" style={{ color: stat.color }}>{stat.icon}</div>
                                            <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>LFT Metric</span>
                                        </div>
                                        <p className="text-2xl font-black" style={{ color: 'var(--text-primary)' }}>₹{stat.val.toLocaleString()}</p>
                                        <p className="text-[10px] font-bold uppercase tracking-widest mt-1" style={{ color: 'var(--text-secondary)' }}>{stat.label}</p>
                                    </div>
                                ))}
                            </div>

                            <div className="rounded-[3rem] p-10 border shadow-xl relative overflow-hidden" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                                <h3 className="text-2xl font-black mb-10 tracking-tighter" style={{ color: 'var(--text-primary)' }}>Ledger Timeline</h3>
                                <div className="space-y-2">
                                    <div className="grid grid-cols-12 px-6 py-4 uppercase text-[10px] font-black tracking-widest bg-[var(--background)] rounded-2xl mb-4" style={{ color: 'var(--text-secondary)' }}>
                                        <div className="col-span-2">Date</div>
                                        <div className="col-span-2">Ref No</div>
                                        <div className="col-span-4">Particulars</div>
                                        <div className="col-span-2 text-right">Debit</div>
                                        <div className="col-span-2 text-right">Credit</div>
                                    </div>
                                    
                                    {/* Merge Sales and Payments into a ledger view */}
                                    {[
                                        ...(sales || []).map(s => ({ ...s, ltype: 'SALE', amt: parseFloat(s.totalAmount), date: new Date(s.saleDate) })),
                                        ...(payments || []).map(p => ({ ...p, ltype: 'PAYMENT', amt: parseFloat(p.amount), date: new Date(p.paymentDate) })),
                                        ...(oldGold || []).map(og => ({ ...og, ltype: 'OLDGOLD', amt: parseFloat(og.totalAmount), date: new Date(og.purchaseDate) }))
                                    ].sort((a,b) => b.date - a.date).map((entry, idx) => (
                                        <div key={idx} className="grid grid-cols-12 px-6 py-5 rounded-3xl border-b last:border-0 hover:bg-[var(--background)] transition-colors" style={{ borderColor: 'var(--border)' }}>
                                            <div className="col-span-2 text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>{entry.date.toLocaleDateString()}</div>
                                            <div className="col-span-2 text-xs font-black tracking-tight" style={{ color: 'var(--text-primary)' }}>{entry.invoiceNumber || entry.invoiceNo || entry.reference || 'N/A'}</div>
                                            <div className="col-span-4 flex items-center gap-3">
                                                <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase ${
                                                    entry.ltype === 'SALE' ? 'bg-blue-500/10 text-blue-500' : 
                                                    entry.ltype === 'PAYMENT' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-amber-500/10 text-amber-500'
                                                }`}>{entry.ltype}</span>
                                                <span className="text-xs font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                                                    {entry.ltype === 'SALE' ? 'Invoice Issued' : entry.ltype === 'PAYMENT' ? `Payment Recv (${entry.mode})` : 'Old Gold Purchase'}
                                                </span>
                                            </div>
                                            <div className="col-span-2 text-right font-black text-xs" style={{ color: 'var(--text-primary)' }}>
                                                {entry.ltype === 'SALE' ? `₹${entry.amt.toLocaleString()}` : '-'}
                                            </div>
                                            <div className="col-span-2 text-right font-black text-xs" style={{ color: 'var(--text-primary)' }}>
                                                {entry.ltype !== 'SALE' ? `₹${entry.amt.toLocaleString()}` : '-'}
                                            </div>
                                        </div>
                                    ))}
                                    {(!sales && !payments && !oldGold) && <p className="text-center py-10 italic text-[var(--text-secondary)]">No financial transactions.</p>}
                                </div>
                            </div>
                        </div>
                    )}

                    {activeTab === 'services' && (
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                            <div className="rounded-[3rem] p-8 md:p-10 border shadow-xl" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                                <h3 className="text-xl font-black mb-8 flex items-center gap-3 uppercase tracking-tighter" style={{ color: 'var(--text-primary)' }}>
                                    <FiPieChart style={{ color: 'var(--primary)' }} /> Gold Schemes
                                </h3>
                                <div className="space-y-4">
                                    {schemes && schemes.map(reg => (
                                        <div key={reg.id} className="p-6 rounded-[2rem] bg-[var(--background)] border flex items-center justify-between" style={{ borderColor: 'var(--border)' }}>
                                            <div>
                                                <h4 className="font-black" style={{ color: 'var(--text-primary)' }}>{reg.scheme?.name}</h4>
                                                <p className="text-[10px] font-bold text-[var(--text-secondary)] uppercase">Acc: {reg.accountNumber}</p>
                                                <div className="flex gap-4 mt-2">
                                                    <span className="text-[10px] font-black uppercase" style={{ color: 'var(--primary)' }}>Paid: ₹{parseFloat(reg.totalPaidAmount).toLocaleString()}</span>
                                                    <span className="text-[10px] font-black uppercase" style={{ color: 'var(--text-secondary)' }}>Status: {reg.status}</span>
                                                </div>
                                            </div>
                                            <div className="w-16 h-16 rounded-2xl flex items-center justify-center text-white font-black text-xs shadow-lg" style={{ backgroundColor: 'var(--primary)' }}>
                                                {Math.round((parseFloat(reg.totalPaidAmount) / 10000) * 100)}%
                                            </div>
                                        </div>
                                    ))}
                                    {(!schemes || schemes.length === 0) && <p className="text-center py-10 italic text-[var(--text-secondary)]">Zero scheme enrollments.</p>}
                                </div>
                            </div>

                            <div className="rounded-[3rem] p-8 md:p-10 border shadow-xl" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                                <h3 className="text-xl font-black mb-8 flex items-center gap-3 uppercase tracking-tighter" style={{ color: 'var(--text-primary)' }}>
                                    <FiTool style={{ color: 'var(--info)' }} /> Service & Repairs
                                </h3>
                                <div className="space-y-4">
                                    {repairs && repairs.map(rep => (
                                        <div key={rep.id} className="p-6 rounded-[2rem] bg-[var(--background)] border" style={{ borderColor: 'var(--border)' }}>
                                            <div className="flex justify-between items-start mb-4">
                                                <div>
                                                    <h4 className="font-black" style={{ color: 'var(--text-primary)' }}>ID: {rep.repairNo}</h4>
                                                    <p className="text-[10px] font-bold text-[var(--text-secondary)] uppercase">Recv: {new Date(rep.receivedDate).toLocaleDateString()}</p>
                                                </div>
                                                <span className={`px-2 py-1 rounded-full text-[8px] font-black uppercase ${
                                                    rep.status === 'READY' ? 'bg-emerald-500/10 text-emerald-500' : 
                                                    rep.status === 'IN_PROGRESS' ? 'bg-blue-500/10 text-blue-500' : 'bg-slate-500/10 text-slate-500'
                                                }`}>{rep.status}</span>
                                            </div>
                                            <div className="space-y-1">
                                                {rep.items?.map(item => (
                                                    <div key={item.id} className="flex justify-between text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                                                        <span>{item.itemName}</span>
                                                        <span style={{ color: 'var(--text-secondary)' }}>₹{parseFloat(item.finalCost || 0).toLocaleString()}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    ))}
                                    {(!repairs || repairs.length === 0) && <p className="text-center py-10 italic text-[var(--text-secondary)]">No service records found.</p>}
                                </div>
                            </div>
                        </div>
                    )}

                    {activeTab === 'interactions' && (
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                             <div className="lg:col-span-8 space-y-8">
                                <div className="rounded-[2.5rem] p-8 shadow-xl border relative" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                                    <h2 className="text-xl font-black mb-8 flex items-center gap-3 uppercase tracking-tighter" style={{ color: 'var(--text-primary)' }}>
                                        <FiClock style={{ color: 'var(--primary)' }} /> Timeline History
                                    </h2>
                                    <div className="space-y-8 relative before:absolute before:left-[17px] before:top-2 before:bottom-2 before:w-0.5 relative" style={{ '--tw-before-bg': 'var(--border)' }}>
                                        <div className="absolute left-[17px] top-2 bottom-2 w-0.5" style={{ backgroundColor: 'var(--border)' }}></div>
                                        {interactions && interactions.map((ix) => (
                                            <div key={ix.id} className="relative pl-12 group">
                                                <div className="absolute left-0 top-1 w-9 h-9 rounded-full border-4 shadow-sm flex items-center justify-center z-10 bg-white dark:bg-slate-800 transition-all group-hover:scale-110" style={{ borderColor: 'var(--primary)' }}>
                                                    <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: 'var(--primary)' }}></div>
                                                </div>
                                                <div className="p-6 rounded-[2rem] border transition-all hover:shadow-lg bg-[var(--background)]" style={{ borderColor: 'var(--border)' }}>
                                                    <div className="flex justify-between items-start mb-3">
                                                        <span className="px-3 py-1 rounded-full text-[10px] font-black border uppercase tracking-widest bg-[var(--surface)] text-[var(--primary)]" style={{ borderColor: 'var(--primary-border)' }}>
                                                            {ix.type}
                                                        </span>
                                                        <span className="text-[10px] font-bold text-[var(--text-secondary)]">{new Date(ix.createdAt).toLocaleString()}</span>
                                                    </div>
                                                    <p className="font-bold mb-3 text-sm" style={{ color: 'var(--text-primary)' }}>{ix.notes || 'Routine check-in logged.'}</p>
                                                    <div className="flex items-center gap-2 text-[10px] font-bold opacity-60 uppercase" style={{ color: 'var(--text-secondary)' }}>
                                                        <FiUser size={12} /> RM: {ix.staff?.name || 'System Analyst'}
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                        {(!interactions || interactions.length === 0) && (
                                            <div className="text-center py-20 italic text-[var(--text-secondary)]">Profile timeline is currently empty.</div>
                                        )}
                                    </div>
                                </div>
                             </div>

                             <div className="lg:col-span-4 space-y-8">
                                <div className="rounded-[2.5rem] p-8 shadow-xl border" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
                                    <h3 className="text-xl font-black mb-8 flex items-center gap-3 uppercase" style={{ color: 'var(--text-primary)' }}><FiMessageSquare /> Campaigns</h3>
                                    <div className="space-y-4">
                                        {campaigns?.map(camp => (
                                            <div key={camp.id} className="p-5 rounded-3xl bg-[var(--background)] border" style={{ borderColor: 'var(--border)' }}>
                                                <span className="text-[8px] font-black px-2 py-0.5 rounded border uppercase tracking-widest mb-3 inline-block bg-[var(--surface)] text-[var(--danger)]">{camp.type}</span>
                                                <h4 className="font-black text-sm mb-1" style={{ color: 'var(--text-primary)' }}>{camp.name}</h4>
                                                <p className="text-[10px] font-bold opacity-60" style={{ color: 'var(--text-secondary)' }}>Status: {camp.status}</p>
                                            </div>
                                        ))}
                                        {(!campaigns || campaigns?.length === 0) && <p className="text-xs italic text-[var(--text-secondary)]">Zero campaign interactions recorded.</p>}
                                    </div>
                                </div>
                                <div className="rounded-[2.5rem] p-8 shadow-xl border bg-amber-500/5" style={{ borderColor: 'var(--warning-border)' }}>
                                    <h3 className="text-xl font-black mb-6 uppercase flex items-center gap-3" style={{ color: 'var(--warning)' }}><FiClock /> Next Steps</h3>
                                    <div className="space-y-4">
                                        {reminders && reminders.filter(r => r.status === 'PENDING').map(rem => (
                                            <div key={rem.id} className="p-4 rounded-2xl bg-[var(--surface)] border shadow-sm" style={{ borderColor: 'var(--warning-border)' }}>
                                                <h4 className="font-bold text-sm mb-1" style={{ color: 'var(--text-primary)' }}>{rem.title}</h4>
                                                <p className="text-[10px] font-black uppercase text-[var(--warning)]">{new Date(rem.dueDate).toLocaleDateString()}</p>
                                            </div>
                                        ))}
                                        {(!reminders || reminders.filter(r => r.status === 'PENDING').length === 0) && <p className="text-xs italic text-[var(--text-secondary)]">All caught up! No pending reminders.</p>}
                                    </div>
                                </div>
                             </div>
                        </div>
                    )}
                </motion.div>
            </AnimatePresence>

            {/* Interaction Modal */}
            {showInteractionModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-md">
                    <motion.div 
                        initial={{ opacity: 0, scale: 0.9, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        className="rounded-[3rem] shadow-2xl w-full max-w-lg overflow-hidden border"
                        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                    >
                        <div className="p-10 border-b flex justify-between items-center bg-[var(--background)]" style={{ borderColor: 'var(--border)' }}>
                            <div>
                                <h2 className="text-3xl font-black tracking-tighter" style={{ color: 'var(--text-primary)' }}>Log Touchpoint</h2>
                                <p className="text-[10px] font-black uppercase tracking-[0.3em] mt-2 opacity-60" style={{ color: 'var(--text-secondary)' }}>Customer Relationship Tracking</p>
                            </div>
                            <button onClick={() => setShowInteractionModal(false)} className="w-12 h-12 rounded-full flex items-center justify-center font-black bg-[var(--surface)] shadow-md text-[var(--text-secondary)]">X</button>
                        </div>
                        
                        <form onSubmit={handleLogInteraction} className="p-10 space-y-8">
                            <div className="grid grid-cols-2 gap-6">
                                <div>
                                    <label className="text-[10px] font-black uppercase tracking-[0.2em] mb-3 block opacity-60" style={{ color: 'var(--text-secondary)' }}>Channel</label>
                                    <select 
                                        required 
                                        className="w-full border-2 rounded-2xl p-4 font-black text-sm appearance-none outline-none focus:border-[var(--primary)] transition-all bg-[var(--background)]"
                                        style={{ borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                                        value={interactionForm.type}
                                        onChange={e => setInteractionForm({ ...interactionForm, type: e.target.value })}
                                    >
                                        <option value="CALL">Call</option>
                                        <option value="EMAIL">Email</option>
                                        <option value="WHATSAPP">WhatsApp</option>
                                        <option value="VISIT">Store Visit</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="text-[10px] font-black uppercase tracking-[0.2em] mb-3 block opacity-60" style={{ color: 'var(--text-secondary)' }}>Staff Member</label>
                                    <select 
                                        required 
                                        className="w-full border-2 rounded-2xl p-4 font-black text-sm appearance-none outline-none focus:border-[var(--primary)] transition-all bg-[var(--background)]"
                                        style={{ borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                                        value={interactionForm.staffId}
                                        onChange={e => setInteractionForm({ ...interactionForm, staffId: e.target.value })}
                                    >
                                        <option value="">Select Staff</option>
                                        {staff.map(s => (
                                            <option key={s.id} value={s.id}>{s.name || s.username}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className="text-[10px] font-black uppercase tracking-[0.2em] mb-3 block opacity-60" style={{ color: 'var(--text-secondary)' }}>Detailed Notes</label>
                                <textarea 
                                    required 
                                    placeholder="Briefly describe the outcome of this interaction..."
                                    className="w-full border-2 rounded-[2rem] p-6 font-bold text-sm h-40 outline-none focus:border-[var(--primary)] transition-all bg-[var(--background)] shadow-inner"
                                    style={{ borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                                    value={interactionForm.notes}
                                    onChange={e => setInteractionForm({ ...interactionForm, notes: e.target.value })}
                                ></textarea>
                            </div>

                            <button 
                                type="submit" 
                                className="w-full py-6 text-white rounded-[2rem] font-black uppercase text-xs tracking-[0.4em] transition-all shadow-xl active:scale-95 bg-[var(--primary)]"
                                style={{ boxShadow: `0 20px 30px -10px var(--primary-light)` }}
                            >
                                Secure Log Entry
                            </button>
                        </form>
                    </motion.div>
                </div>
            )}
        </div>
    );
}
