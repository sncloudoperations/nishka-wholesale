import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import api, { getServerUrl } from '@/lib/api';
import {
    FiActivity, FiCheckCircle, FiClock, FiSearch, FiFilter, FiEye, FiX, FiPackage, FiTruck
} from 'react-icons/fi';
import { useTheme } from '@/context/ThemeContext';
import { toast } from 'react-toastify';
import ConfirmationModal from '@/components/ConfirmationModal';

export default function OrderProcessing() {
    const { theme } = useTheme();
    const router = useRouter();
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('ALL');
    const [searchTerm, setSearchTerm] = useState('');

    // Modal State
    const [selectedOrder, setSelectedOrder] = useState(null);
    const [showModal, setShowModal] = useState(false);
    const [processingAction, setProcessingAction] = useState(false);
    const [currentUser, setCurrentUser] = useState(null);
    const [zoomedImage, setZoomedImage] = useState(null);

    // Confirmation Modal State
    const [confirmModal, setConfirmModal] = useState({
        isOpen: false,
        title: '',
        message: '',
        onConfirm: () => { },
        variant: 'info'
    });

    // Fetch user on mount
    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (storedUser) setCurrentUser(JSON.parse(storedUser));
        fetchOrders();
    }, []);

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

    const initiateStatusChange = (orderId, newStatus) => {
        setConfirmModal({
            isOpen: true,
            title: `Change Status to ${newStatus}?`,
            message: `Are you sure you want to update the order status to ${newStatus}? This action will notify the relevant users.`,
            variant: newStatus === 'CANCELLED' ? 'danger' : 'info',
            confirmLabel: 'Yes, Update',
            onConfirm: () => handleStatusChange(orderId, newStatus)
        });
    };

    const handleStatusChange = async (orderId, newStatus) => {
        setConfirmModal(prev => ({ ...prev, isOpen: false })); // Close modal
        setProcessingAction(true);
        try {
            await api.put(`/orders/${orderId}/status`, { status: newStatus });
            toast.success(`Order status updated to ${newStatus}`);
            fetchOrders(); // Refresh list
            setShowModal(false); // Close details modal
        } catch (error) {
            toast.error(error.response?.data?.error || 'Failed to update status');
        } finally {
            setProcessingAction(false);
        }
    };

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

    const filteredOrders = orders.filter(order => {
        const matchesStatus = filter === 'ALL' || order.status === filter;
        const matchesSearch = order.orderNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
            order.branch?.name?.toLowerCase().includes(searchTerm.toLowerCase());
        return matchesStatus && matchesSearch;
    });

    // Permission Helpers
    const isHOUser = currentUser?.role === 'admin' || currentUser?.branchId === null; // Simplified HO check (admin is HO)
    // Note: Ideally we check branch.type from backend, but for now assuming admin or no branch is HO. 
    // If regular users can be HO, we need branch type in local storage or fetch it.
    // Let's assume the user object in local storage might need an update or we rely on role.
    // Better: Check if we are target branch
    const isTargetBranch = (order) => currentUser?.branchId === order.targetBranchId;

    return (
        <div className="p-6 max-w-[1600px] mx-auto">
            <div className="flex justify-between items-center mb-8">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">Order Processing</h1>
                    <p className="text-slate-500 text-sm mt-1">Manage and process incoming orders</p>
                </div>
                <div className="flex gap-3">
                    <button
                        onClick={() => fetchOrders()}
                        className="bg-white border border-slate-200 text-slate-700 px-4 py-2 rounded-lg font-bold text-sm hover:bg-slate-50 transition-all shadow-sm"
                    >
                        Refresh
                    </button>
                </div>
            </div>

            <div className="card shadow-md border border-slate-200 overflow-hidden mb-6">
                <div className="p-4 bg-slate-50 border-b border-slate-100 flex flex-wrap gap-4 justify-between items-center">
                    <div className="flex gap-2 text-xs">
                        {['ALL', 'PENDING', 'CONFIRMED', 'IN_PRODUCTION', 'READY', 'SHIPPED'].map(status => (
                            <button
                                key={status}
                                onClick={() => setFilter(status)}
                                className={`px-3 py-1.5 rounded-lg font-bold transition-all ${filter === status
                                    ? 'bg-slate-800 text-white shadow-md'
                                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                                    }`}
                            >
                                {status.replace('_', ' ')}
                            </button>
                        ))}
                    </div>
                    <div className="relative">
                        <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            placeholder="Search Order #"
                            className="pl-9 pr-4 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                </div>
            </div>

            <div className="card shadow-md border border-slate-200 overflow-hidden">
                {loading ? (
                    <div className="p-12 text-center text-slate-400 font-medium">Loading orders...</div>
                ) : filteredOrders.length === 0 ? (
                    <div className="p-12 text-center text-slate-400">
                        <p>No orders found matching your criteria</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="table-modern">
                            <thead>
                                <tr>
                                    <th>Order #</th>
                                    <th>Date</th>
                                    <th>Source</th>
                                    <th>Destination</th>
                                    <th className="text-center">Items</th>
                                    <th className="text-center">Total Wt</th>
                                    <th className="text-center">Status</th>
                                    <th className="text-center">Action</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredOrders.map(order => (
                                    <tr key={order.id} className="hover:bg-slate-50 transition-colors">
                                        <td className="font-mono font-bold text-slate-700">{order.orderNumber}</td>
                                        <td className="text-slate-500 text-xs">
                                            {new Date(order.orderDate).toLocaleDateString()} <br />
                                            <span className="text-[10px]">{new Date(order.orderDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                        </td>
                                        <td>
                                            <span className="font-bold text-slate-700 flex items-center gap-2">
                                                {order.branch?.name}
                                            </span>
                                        </td>
                                        <td>
                                            <span className="text-slate-600 text-xs">
                                                {order.targetBranch?.name || '-'}
                                            </span>
                                        </td>
                                        <td className="text-center font-bold text-slate-600">{order.totalItems}</td>
                                        <td className="text-center font-bold text-slate-800">
                                            {parseFloat(order.totalWeight).toFixed(3)}g
                                        </td>
                                        <td className="text-center">
                                            <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider ${getStatusColor(order.status)}`}>
                                                {order.status}
                                            </span>
                                        </td>
                                        <td className="text-center">
                                            <button
                                                onClick={() => { setSelectedOrder(order); setShowModal(true); }}
                                                className="p-1.5 hover:bg-slate-200 rounded transition-colors text-slate-500"
                                                title="View Details"
                                            >
                                                <FiEye size={16} />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Order Details Modal */}
            {showModal && selectedOrder && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
                        <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                            <div>
                                <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                                    <FiPackage /> Order #{selectedOrder.orderNumber}
                                </h2>
                                <p className="text-xs text-slate-500 mt-1">
                                    Placed on {new Date(selectedOrder.orderDate).toLocaleDateString()} at {new Date(selectedOrder.orderDate).toLocaleTimeString()}
                                </p>
                            </div>
                            <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600">
                                <FiX size={24} />
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto p-6">
                            {/* Header Info */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                                <div className="card p-4 bg-orange-50 border-orange-100">
                                    <label className="text-[10px] font-bold text-orange-400 uppercase tracking-wider">From (Source)</label>
                                    <p className="font-bold text-slate-800 text-lg">{selectedOrder.branch?.name}</p>
                                </div>
                                <div className="card p-4 bg-blue-50 border-blue-100">
                                    <label className="text-[10px] font-bold text-blue-400 uppercase tracking-wider">To (Destination)</label>
                                    <p className="font-bold text-slate-800 text-lg">{selectedOrder.targetBranch?.name || 'Head Office'}</p>
                                </div>
                            </div>

                            {/* Remarks */}
                            {selectedOrder.remarks && (
                                <div className="mb-6 p-4 bg-slate-50 rounded-xl border border-slate-100">
                                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Remarks</label>
                                    <p className="text-sm text-slate-700 mt-1">{selectedOrder.remarks}</p>
                                </div>
                            )}

                            {/* Items Table */}
                            <h3 className="font-bold text-slate-800 mb-4">Order Items</h3>
                            {/* Items Card Grid */}
                            <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
                                <FiPackage className="text-blue-500" /> Order Items
                                <span className="bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full text-xs">{selectedOrder.totalItems} Items</span>
                            </h3>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {selectedOrder.items?.map((item, idx) => (
                                    <div key={item.id} className="bg-white border border-slate-200 rounded-xl p-3 flex gap-4 hover:shadow-md transition-shadow relative overflow-hidden group">
                                        {/* Product Image */}
                                        <div className="w-24 h-24 bg-slate-100 rounded-lg flex-shrink-0 overflow-hidden border border-slate-100 relative">
                                            {item.model?.imageUrl ? (
                                                <img
                                                    src={`${getServerUrl()}${item.model.imageUrl}`}
                                                    alt={item.model.name}
                                                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                                                />
                                            ) : (
                                                <div className="w-full h-full flex flex-col items-center justify-center text-slate-300">
                                                    <FiPackage size={24} />
                                                    <span className="text-[10px] mt-1">No Image</span>
                                                </div>
                                            )}
                                        </div>

                                        {/* Product Details */}
                                        <div className="flex-1 min-w-0">
                                            <div className="flex justify-between items-start mb-1">
                                                <h4 className="font-bold text-slate-800 truncate pr-2" title={item.model?.name}>
                                                    {item.model?.name}
                                                </h4>
                                                <span className="bg-blue-50 text-blue-600 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                                                    {item.model?.category?.name}
                                                </span>
                                            </div>

                                            <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[10px] text-slate-500 mb-3">
                                                <div className="flex flex-col">
                                                    <span className="uppercase tracking-wider font-bold text-slate-400">Design Code</span>
                                                    <span className="font-mono font-medium text-slate-700">{item.model?.designCode || '-'}</span>
                                                </div>
                                                <div className="flex flex-col">
                                                    <span className="uppercase tracking-wider font-bold text-slate-400">Purity</span>
                                                    <span className="font-medium text-slate-700">
                                                        {item.model?.touchPercent ? `${item.model.touchPercent}%` : '-'}
                                                        {item.model?.touchCode ? ` (${item.model.touchCode})` : ''}
                                                    </span>
                                                </div>
                                                <div className="flex flex-col col-span-2">
                                                    <span className="uppercase tracking-wider font-bold text-slate-400">Prod Wt Range</span>
                                                    <span className="font-medium text-slate-700">
                                                        {item.model?.minTagWeight || 0}g - {item.model?.maxTagWeight || 0}g
                                                    </span>
                                                </div>
                                                <div className="flex flex-col">
                                                    <span className="uppercase tracking-wider font-bold text-slate-400">Size</span>
                                                    <span className="font-medium text-slate-700">{item.model?.size || '-'}</span>
                                                </div>
                                                {item.model?.brandName && (
                                                    <div className="flex flex-col">
                                                        <span className="uppercase tracking-wider font-bold text-slate-400">Brand</span>
                                                        <span className="font-medium text-slate-700">{item.model.brandName}</span>
                                                    </div>
                                                )}
                                            </div>

                                            <div className="flex items-center gap-3 mt-auto pt-2 border-t border-slate-50">
                                                <div className="flex-1 px-2 py-1.5 bg-slate-50 rounded-lg border border-slate-100 text-center">
                                                    <span className="block text-[10px] text-slate-400 uppercase font-bold tracking-wider">Qty</span>
                                                    <span className="block text-sm font-bold text-slate-800">{item.quantity}</span>
                                                </div>
                                                <div className="flex-1 px-2 py-1.5 bg-slate-50 rounded-lg border border-slate-100 text-center">
                                                    <span className="block text-[10px] text-slate-400 uppercase font-bold tracking-wider">Exp. Wt</span>
                                                    <span className="block text-sm font-bold text-slate-800">{parseFloat(item.expectedWeight).toFixed(3)}g</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Totals Summary */}
                            <div className="bg-slate-800 text-white p-4 rounded-xl mt-4 flex justify-between items-center shadow-lg">
                                <div className="text-sm font-medium text-slate-300">Total Calculation</div>
                                <div className="flex gap-6 text-right">
                                    <div>
                                        <span className="block text-[10px] uppercase tracking-wider opacity-70">Total Qty</span>
                                        <span className="text-xl font-bold">{selectedOrder.totalItems}</span>
                                    </div>
                                    <div>
                                        <span className="block text-[10px] uppercase tracking-wider opacity-70">Total Weight</span>
                                        <span className="text-xl font-bold text-yellow-400">{parseFloat(selectedOrder.totalWeight).toFixed(3)}g</span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Action Bar */}
                        <div className="p-6 border-t border-slate-100 bg-slate-50 flex justify-between items-center">
                            <div className="flex items-center gap-2">
                                <span className="text-sm text-slate-500">Current Status:</span>
                                <span className={`px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider ${getStatusColor(selectedOrder.status)}`}>
                                    {selectedOrder.status}
                                </span>
                            </div>

                            <div className="flex gap-3">
                                {/* Button for Target Branch to Receive Order */}
                                {isTargetBranch(selectedOrder) && selectedOrder.status === 'SHIPPED' && (
                                    <button
                                        onClick={() => handleStatusChange(selectedOrder.id, 'DELIVERED')}
                                        disabled={processingAction}
                                        className="btn bg-green-600 hover:bg-green-700 text-white flex items-center gap-2"
                                    >
                                        <FiCheckCircle /> Receive Order
                                    </button>
                                )}

                                {/* Dropdown for Head Office / Admin to Change Status */}
                                {isHOUser && (
                                    <div className="flex items-center gap-2">
                                        <select
                                            className="input py-2 pr-8 text-sm"
                                            value={selectedOrder.status}
                                            onChange={(e) => handleStatusChange(selectedOrder.id, e.target.value)}
                                            disabled={processingAction}
                                        >
                                            <option value="PENDING">Pending</option>
                                            <option value="CONFIRMED">Confirmed</option>
                                            <option value="IN_PRODUCTION">In Production</option>
                                            <option value="READY">Ready</option>
                                            <option value="SHIPPED">Shipped</option>
                                            <option value="DELIVERED">Delivered</option>
                                            <option value="CANCELLED">Cancelled</option>
                                        </select>
                                    </div>
                                )}

                                <button onClick={() => setShowModal(false)} className="btn btn-secondary">
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
            {/* Image Zoom Modal */}
            {zoomedImage && (
                <div
                    className="fixed inset-0 z-[200] flex items-center justify-center bg-black/90 backdrop-blur-sm p-4 animate-in fade-in duration-200"
                    onClick={() => setZoomedImage(null)}
                >
                    <div className="relative max-w-4xl max-h-[90vh] w-full flex items-center justify-center">
                        <button
                            onClick={() => setZoomedImage(null)}
                            className="absolute -top-12 right-0 text-white hover:text-gray-300 transition-colors bg-white/10 hover:bg-white/20 p-2 rounded-full"
                        >
                            <FiX size={24} />
                        </button>
                        <img
                            src={zoomedImage}
                            alt="Zoomed Preview"
                            className="max-w-full max-h-[85vh] object-contain rounded-lg shadow-2xl"
                            onClick={(e) => e.stopPropagation()} // Prevent closing when clicking the image itself
                        />
                    </div>
                </div>
            )}
        </div>
    );
}
