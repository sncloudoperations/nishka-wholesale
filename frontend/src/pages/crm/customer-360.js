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
        <div className="p-8 w-full max-w-[1920px] mx-auto min-h-screen bg-[#f8fafc]">
            <header className="mb-12">
                <div className="flex items-center gap-3 mb-2">
                    <div className="w-10 h-10 rounded-2xl bg-primary/10 flex items-center justify-center text-primary">
                        <FiActivity className="text-xl" />
                    </div>
                    <span className="text-[10px] font-black text-primary uppercase tracking-[0.4em]">Intelligence Hub</span>
                </div>
                <h1 className="text-5xl font-black text-slate-900 tracking-tightest mb-4">
                    Customer <span className="text-primary italic font-light" style={{ color: theme.primaryColor }}>360</span>
                </h1>
                <p className="text-slate-400 font-bold text-xs uppercase tracking-widest max-w-2xl">
                    Unified Sales Intelligence platform providing a deep-dive into customer relationships, lifecycle value, and predictive engagement metrics.
                </p>
            </header>

            {/* Search Section */}
            <div className="relative mb-12 max-w-2xl">
                <FiSearch className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-400 text-xl" />
                <input 
                    type="text"
                    placeholder="Search by name, phone or membership ID..."
                    className="w-full pl-16 pr-8 py-6 bg-white border border-slate-100 rounded-[2rem] shadow-2xl shadow-slate-200/50 focus:outline-none focus:ring-4 focus:ring-primary/10 transition-all font-bold text-lg text-slate-700 placeholder:text-slate-300"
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
                            className="bg-white rounded-[2.5rem] p-8 border border-slate-100 shadow-xl shadow-slate-200/40 relative overflow-hidden group cursor-pointer"
                            onClick={() => router.push(`/crm/customer-360/${customer.id}`)}
                        >
                            <div className={`absolute top-0 right-0 w-32 h-32 ${customer.tier === 'Platinum' ? 'bg-amber-500/5' : 'bg-primary/5'} rounded-full -mr-16 -mt-16 blur-2xl group-hover:scale-110 transition-transform`}></div>
                            
                            <div className="flex items-center gap-5 mb-8">
                                <div className={`w-16 h-16 rounded-[1.5rem] ${customer.tier === 'Platinum' ? 'bg-amber-500' : 'bg-slate-900'} flex items-center justify-center text-xl font-black text-white shadow-lg group-hover:scale-105 transition-all duration-500`}>
                                    {customer.name[0]}
                                </div>
                                <div>
                                    <h3 className="font-black text-slate-900 text-xl tracking-tight leading-tight">{customer.name}</h3>
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1 tracking-tighter italic">{customer.tier} Member</p>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4 mb-8">
                                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 shadow-inner">
                                    <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">LT Value</p>
                                    <p className="text-sm font-black text-slate-900 tracking-tighter">₹{customer.ltv.toLocaleString()}</p>
                                </div>
                                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 shadow-inner">
                                    <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">Index %</p>
                                    <p className="text-sm font-black text-primary" style={{ color: theme.primaryColor }}>{customer.engagement}%</p>
                                </div>
                            </div>

                            <div className="flex items-center justify-between pt-6 border-t border-slate-50">
                                <div className="flex items-center gap-2">
                                    <FiMapPin className="text-slate-300" />
                                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Store Visit: {customer.lastVisit}</span>
                                </div>
                                <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center text-slate-400 group-hover:bg-primary group-hover:text-white transition-all shadow-inner">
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
