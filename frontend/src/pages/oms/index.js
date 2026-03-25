import { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import api from '@/lib/api';
import {
    FiActivity, FiShoppingCart, FiClock, FiCheckCircle,
    FiPlus, FiLayers, FiAlertCircle
} from 'react-icons/fi';
import { useTheme } from '@/context/ThemeContext';
import { useCart } from '@/context/CartContext';
import { toast } from 'react-toastify';

export default function OMSDashboard() {
    const { theme } = useTheme();
    const { cartCount } = useCart();
    const router = useRouter();
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);

    const fetchOrders = async () => {
        try {
            const { data } = await api.get('/orders');
            setOrders(data);
        } catch (error) {
            toast.error('Failed to fetch orders');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchOrders();
    }, []);

    const getStatusColor = (status) => {
        switch (status) {
            case 'PENDING': return 'bg-orange-100 text-orange-600';
            case 'CONFIRMED': return 'bg-blue-100 text-blue-600';
            case 'IN_PRODUCTION': return 'bg-purple-100 text-purple-600';
            case 'READY': return 'bg-indigo-100 text-indigo-600';
            case 'SHIPPED': return 'bg-cyan-100 text-cyan-600';
            case 'DELIVERED': return 'bg-green-100 text-green-600';
            case 'CANCELLED': return 'bg-red-100 text-red-600';
            default: return 'bg-slate-100 text-slate-600';
        }
    };

    const stats = [
        {
            label: 'Pending Orders',
            value: orders.filter(o => o.status === 'PENDING').length,
            icon: FiClock,
            color: 'text-orange-500',
            bg: 'bg-orange-50'
        },
        {
            label: 'Confirmed',
            value: orders.filter(o => o.status === 'CONFIRMED').length,
            icon: FiCheckCircle,
            color: 'text-blue-500',
            bg: 'bg-blue-50'
        },
        {
            label: 'All Orders',
            value: orders.length,
            icon: FiLayers,
            color: 'text-green-500',
            bg: 'bg-green-50'
        },
        {
            label: 'Items in Cart',
            value: cartCount,
            icon: FiShoppingCart,
            color: 'text-purple-500',
            bg: 'bg-purple-50'
        },
    ];

    return (
        <div className="px-6 py-5 w-full space-y-6">
            <Head>
                <title>OMS Dashboard | {theme.companyProfile?.companyName || 'Jewellery ERP'}</title>
            </Head>
            <div className="flex justify-between items-center mb-8">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">Order Management</h1>
                    <p className="text-slate-500 text-sm mt-1">Status of your sent and received orders</p>
                </div>
                <div className="flex gap-3">
                    {cartCount > 0 && (
                        <button
                            onClick={() => router.push('/oms/create')}
                            className="text-white px-5 py-2.5 rounded-xl font-bold text-sm flex items-center gap-2 hover:opacity-90 transition-all shadow-lg shadow-primary/20"
                            style={{ backgroundColor: theme.primaryColor }}
                        >
                            <FiShoppingCart size={18} /> Finalize Cart ({cartCount})
                        </button>
                    )}
                    <button
                        onClick={() => router.push('/master/models')}
                        className="bg-white border border-slate-200 text-slate-700 px-5 py-2.5 rounded-xl font-bold text-sm flex items-center gap-2 hover:bg-slate-50 transition-all shadow-sm"
                    >
                        <FiPlus size={18} /> New Order
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                {stats.map((stat, idx) => (
                    <div key={idx} className="card p-5 flex items-center gap-4 hover:shadow-lg transition-shadow cursor-default">
                        <div className={`p-3 rounded-xl ${stat.bg} ${stat.color}`}>
                            <stat.icon className="text-2xl" />
                        </div>
                        <div>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none mb-1">{stat.label}</p>
                            <h3 className="text-2xl font-black text-slate-800 leading-none">{stat.value}</h3>
                        </div>
                    </div>
                ))}
            </div>

            <div className="card shadow-md border border-slate-200 overflow-hidden">
                <div className="p-5 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
                    <h3 className="font-bold text-slate-700 text-xs uppercase tracking-widest">Recent Orders</h3>
                    <div className="flex gap-4 text-[11px] font-bold">
                        <span className="flex items-center gap-1.5 text-slate-500"><div className="w-2 h-2 rounded-full bg-orange-500"></div> Sent</span>
                        <span className="flex items-center gap-1.5 text-slate-500"><div className="w-2 h-2 rounded-full bg-blue-500"></div> Received</span>
                    </div>
                </div>

                {loading ? (
                    <div className="p-12 text-center text-slate-400 font-medium">Loading orders...</div>
                ) : orders.length === 0 ? (
                    <div className="p-12 flex flex-col items-center justify-center text-slate-400">
                        <FiAlertCircle className="text-4xl mb-4 opacity-20" />
                        <p className="text-sm">No orders found</p>
                        <p className="text-[11px] mt-1">Start by adding models from the Model Master</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="table-modern w-full">
                            <thead>
                                <tr>
                                    <th>Order #</th>
                                    <th>Date</th>
                                    <th>From Branch</th>
                                    <th>To Branch</th>
                                    <th className="text-center">Items</th>
                                    <th className="text-center">Est. Weight</th>
                                    <th className="text-center">Status</th>
                                    <th className="text-center">Action</th>
                                </tr>
                            </thead>
                            <tbody>
                                {orders.map(order => (
                                    <tr key={order.id} className="hover:bg-slate-50 transition-colors">
                                        <td className="font-mono font-bold text-slate-700">{order.orderNumber}</td>
                                        <td className="text-slate-500 text-xs">
                                            {new Date(order.orderDate).toLocaleDateString('en-IN')}
                                        </td>
                                        <td>
                                            <span className="px-2.5 py-1 bg-orange-50 text-orange-700 rounded-lg text-[10px] font-bold border border-orange-100">
                                                {order.branch?.name}
                                            </span>
                                        </td>
                                        <td>
                                            <span className="px-2.5 py-1 bg-blue-50 text-blue-700 rounded-lg text-[10px] font-bold border border-blue-100">
                                                {order.targetBranch?.name || '-'}
                                            </span>
                                        </td>
                                        <td className="text-center font-bold text-slate-600">{order.totalItems}</td>
                                        <td className="text-center font-bold" style={{ color: theme.primaryColor }}>
                                            {parseFloat(order.totalWeight).toFixed(3)}g
                                        </td>
                                        <td className="text-center">
                                            <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider ${getStatusColor(order.status)}`}>
                                                {order.status}
                                            </span>
                                        </td>
                                        <td className="text-center">
                                            <button
                                                className="p-1.5 hover:bg-slate-200 rounded transition-colors text-slate-500"
                                                title="View Details"
                                            >
                                                <FiActivity size={16} />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
}
