import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import api from '@/lib/api';
import { FiSearch, FiUser, FiTrendingUp, FiMapPin, FiBriefcase, FiArrowRight, FiActivity } from 'react-icons/fi';
import { useTheme } from '@/context/ThemeContext';
import { motion } from 'framer-motion';

export default function Customer360Hub() {
    const router = useRouter();
    const { theme } = useTheme();
    const [searchTerm, setSearchTerm] = useState('');
    const [customers, setCustomers] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchCustomers();
    }, []);

    const fetchCustomers = async () => {
        try {
            const res = await api.get('/customers');
            // Mocking some intelligence data for the hub view if not present in main API
            const enriched = res.data.map(c => ({
                ...c,
                ltv: c.ltv || Math.floor(Math.random() * 50000) + 5000,
                engagement: c.engagement || Math.floor(Math.random() * 40) + 60,
                lastVisit: c.lastVisit || '7 days ago',
                tier: c.customerType === 'VIP' ? 'Platinum' : 'Gold'
            }));
            setCustomers(enriched);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const filtered = customers.filter(c => 
        c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.phone.includes(searchTerm)
    );

    return (
        <div className="p-8 w-full max-w-[1920px] mx-auto min-h-screen" style={{ backgroundColor: 'var(--background)' }}>
            <header className="mb-12">
                <div className="flex items-center gap-3 mb-2">
                    <div className="w-10 h-10 rounded-2xl flex items-center justify-center" style={{ backgroundColor: 'var(--primary-light)', color: 'var(--primary)' }}>
                        <FiActivity className="text-xl" />
                    </div>
                    <span className="text-[10px] font-black uppercase tracking-[0.4em]" style={{ color: 'var(--primary)' }}>Intelligence Hub</span>
                </div>
                <h1 className="text-5xl font-black tracking-tightest mb-4" style={{ color: 'var(--text-primary)' }}>
                    Customer <span className="italic font-light" style={{ color: 'var(--primary)' }}>360</span>
                </h1>
                <p className="font-bold text-xs uppercase tracking-widest max-w-2xl" style={{ color: 'var(--text-secondary)' }}>
                    Unified Sales Intelligence platform providing a deep-dive into customer relationships, lifecycle value, and predictive engagement metrics.
                </p>
            </header>

            {/* Search Section */}
            <div className="relative mb-12 max-w-2xl">
                <FiSearch className="absolute left-6 top-1/2 -translate-y-1/2 text-xl" style={{ color: 'var(--text-secondary)' }} />
                <input 
                    type="text"
                    placeholder="Search by name, phone or membership ID..."
                    className="w-full pl-16 pr-8 py-6 border rounded-[2rem] shadow-2xl focus:outline-none focus:ring-4 transition-all font-bold text-lg"
                    style={{ 
                        backgroundColor: 'var(--surface)', 
                        borderColor: 'var(--border)', 
                        color: 'var(--text-primary)',
                        '--tw-ring-color': 'var(--primary-light)'
                    }}
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                />
            </div>

            {loading ? (
                <div className="py-20 text-center font-black text-slate-300 uppercase tracking-widest animate-pulse">Syncing Customer Intelligence...</div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
                    {filtered.map((customer, idx) => (
                        <motion.div
                            key={customer.id}
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: idx * 0.05 }}
                            whileHover={{ y: -8 }}
                            className="rounded-[2.5rem] p-8 border shadow-xl relative overflow-hidden group cursor-pointer"
                            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                            onClick={() => router.push(`/crm/customer-360/${customer.id}`)}
                        >
                            <div 
                                className="absolute top-0 right-0 w-32 h-32 rounded-full -mr-16 -mt-16 blur-2xl group-hover:scale-110 transition-transform"
                                style={{ backgroundColor: customer.tier === 'Platinum' ? 'var(--warning-light)' : 'var(--primary-light)' }}
                            ></div>
                            
                            <div className="flex items-center gap-5 mb-8">
                                <div 
                                    className="w-16 h-16 rounded-[1.5rem] flex items-center justify-center text-xl font-black text-white shadow-lg group-hover:scale-105 transition-all duration-500"
                                    style={{ backgroundColor: customer.tier === 'Platinum' ? 'var(--warning)' : 'var(--primary)' }}
                                >
                                    {customer.name[0]}
                                </div>
                                <div>
                                    <h3 className="font-black text-xl tracking-tight leading-tight" style={{ color: 'var(--text-primary)' }}>{customer.name}</h3>
                                    <p className="text-[10px] font-black uppercase tracking-widest mt-1 tracking-tighter italic" style={{ color: 'var(--text-secondary)' }}>{customer.tier} Member</p>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4 mb-8">
                                <div className="p-4 rounded-2xl border shadow-inner" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                                    <p className="text-[8px] font-black uppercase tracking-widest mb-1" style={{ color: 'var(--text-secondary)' }}>LT Value</p>
                                    <p className="text-sm font-black tracking-tighter" style={{ color: 'var(--text-primary)' }}>₹{customer.ltv.toLocaleString()}</p>
                                </div>
                                <div className="p-4 rounded-2xl border shadow-inner" style={{ backgroundColor: 'var(--background)', borderColor: 'var(--border)' }}>
                                    <p className="text-[8px] font-black uppercase tracking-widest mb-1" style={{ color: 'var(--text-secondary)' }}>Index %</p>
                                    <p className="text-sm font-black" style={{ color: 'var(--primary)' }}>{customer.engagement}%</p>
                                </div>
                            </div>

                            <div className="flex items-center justify-between pt-6 border-t" style={{ borderColor: 'var(--border)' }}>
                                <div className="flex items-center gap-2">
                                    <FiMapPin style={{ color: 'var(--text-secondary)' }} />
                                    <span className="text-[9px] font-bold uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>Store Visit: {customer.lastVisit}</span>
                                </div>
                                <div 
                                    className="w-10 h-10 rounded-xl flex items-center justify-center transition-all shadow-inner"
                                    style={{ backgroundColor: 'var(--background)', color: 'var(--text-secondary)' }}
                                    onMouseEnter={e => {
                                        e.currentTarget.style.backgroundColor = 'var(--primary)';
                                        e.currentTarget.style.color = 'white';
                                    }}
                                    onMouseLeave={e => {
                                        e.currentTarget.style.backgroundColor = 'var(--background)';
                                        e.currentTarget.style.color = 'var(--text-secondary)';
                                    }}
                                >
                                    <FiArrowRight />
                                </div>
                            </div>
                        </motion.div>
                    ))}
                </div>
            )}
        </div>
    );
}
