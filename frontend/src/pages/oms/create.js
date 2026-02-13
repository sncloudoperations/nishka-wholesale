import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import api from '@/lib/api';
import {
    FiShoppingCart, FiTrash2, FiChevronLeft, FiSend,
    FiMapPin, FiInfo, FiLayers, FiCornerUpRight
} from 'react-icons/fi';
import { toast } from 'react-toastify';
import { useCart } from '@/context/CartContext';
import { useTheme } from '@/context/ThemeContext';

export default function CreateOrder() {
    const { theme } = useTheme();
    const router = useRouter();
    const { cartItems, removeFromCart, updateQuantity, clearCart, cartCount } = useCart();
    const [branches, setBranches] = useState([]);
    const [loading, setLoading] = useState(false);
    const [targetBranchId, setTargetBranchId] = useState('');
    const [sourceBranchId, setSourceBranchId] = useState('');
    const [remarks, setRemarks] = useState('');
    const [user, setUser] = useState(null);

    useEffect(() => {
        // Get user from local storage
        if (typeof window !== 'undefined') {
            const storedUser = localStorage.getItem('user');
            if (storedUser) {
                try {
                    setUser(JSON.parse(storedUser));
                } catch (e) {
                    console.error("Failed to parse user", e);
                }
            }
        }

        const fetchBranches = async () => {
            try {
                const { data } = await api.get('/branches');
                // Filter out current branch if needed, but usually branches can order from anyone
                setBranches(data.filter(b => b.isActive));
            } catch (error) {
                toast.error('Failed to fetch branches');
            }
        };
        fetchBranches();
    }, []);

    const handleSubmitOrder = async () => {
        if (cartCount === 0) return toast.error('Cart is empty');
        if (!targetBranchId) return toast.error('Please select a target branch');

        // If user has no branch (Admin), they MUST select a source branch
        if (user && !user.branchId && !sourceBranchId) {
            return toast.error('Please select a source branch (origin)');
        }

        setLoading(true);
        try {
            const orderData = {
                targetBranchId: parseInt(targetBranchId),
                remarks,
                items: cartItems.map(item => ({
                    modelId: item.id,
                    quantity: item.quantity,
                    expectedWeight: item.expectedWeight // Optional, can be null
                }))
            };

            // If Admin, include the source branch
            if (user && !user.branchId && sourceBranchId) {
                orderData.branchId = parseInt(sourceBranchId);
            }

            await api.post('/orders', orderData);
            toast.success('Order created successfully!');
            clearCart();
            router.push('/oms');
        } catch (error) {
            toast.error(error.response?.data?.error || 'Failed to create order');
        } finally {
            setLoading(false);
        }
    };

    const totalEstimatedWeight = cartItems.reduce((acc, item) =>
        acc + (parseFloat(item.minTagWeight || 0) * item.quantity), 0
    );

    return (
        <div className="p-6 max-w-[1200px] mx-auto">
            <div className="flex items-center gap-4 mb-8">
                <button
                    onClick={() => router.back()}
                    className="p-2 hover:bg-slate-100 rounded-full transition-colors"
                >
                    <FiChevronLeft size={24} />
                </button>
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">Confirm Order</h1>
                    <p className="text-slate-500 text-sm mt-1">Review items and select target branch</p>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Cart Items List */}
                <div className="lg:col-span-2 space-y-4">
                    <div className="card overflow-hidden">
                        <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
                            <h3 className="font-bold text-slate-700 text-sm uppercase flex items-center gap-2">
                                <FiLayers /> Selected Models ({cartCount})
                            </h3>
                        </div>

                        {cartItems.length === 0 ? (
                            <div className="p-12 flex flex-col items-center justify-center text-slate-400">
                                <FiShoppingCart size={48} className="mb-4 opacity-20" />
                                <p className="text-sm">Your cart is empty</p>
                                <button
                                    onClick={() => router.push('/master/models')}
                                    className="mt-4 text-xs font-bold uppercase tracking-wider underline"
                                    style={{ color: theme.primaryColor }}
                                >
                                    Browse Models
                                </button>
                            </div>
                        ) : (
                            <div className="divide-y divide-slate-100">
                                {cartItems.map(item => (
                                    <div key={item.id} className="p-4 flex items-center gap-4 hover:bg-slate-50/50 transition-colors">
                                        <div className="w-16 h-16 rounded-lg bg-slate-100 overflow-hidden flex-shrink-0">
                                            {item.imageUrl ? (
                                                <img
                                                    src={`${process.env.NEXT_PUBLIC_API_URL || ''}${item.imageUrl}`}
                                                    alt={item.name}
                                                    className="w-full h-full object-cover"
                                                />
                                            ) : (
                                                <div className="w-full h-full flex items-center justify-center text-slate-300">
                                                    <FiLayers size={24} />
                                                </div>
                                            )}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <h4 className="font-bold text-slate-800 truncate">{item.name}</h4>
                                            <p className="text-xs text-slate-500">{item.designCode || 'No Code'} • {item.category?.name || 'Uncategorized'}</p>
                                            <div className="mt-1 text-xs font-semibold" style={{ color: theme.primaryColor }}>
                                                Est. Wt: {(parseFloat(item.minTagWeight || 0) * item.quantity).toFixed(3)}g
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <div className="flex items-center border border-slate-200 rounded-lg overflow-hidden bg-white">
                                                <button
                                                    onClick={() => updateQuantity(item.id, item.quantity - 1)}
                                                    className="px-2 py-1 hover:bg-slate-50 text-slate-500 font-bold border-r border-slate-200"
                                                >
                                                    -
                                                </button>
                                                <input
                                                    type="number"
                                                    className="w-12 text-center text-xs font-bold focus:outline-none"
                                                    value={item.quantity}
                                                    onChange={(e) => updateQuantity(item.id, parseInt(e.target.value) || 1)}
                                                />
                                                <button
                                                    onClick={() => updateQuantity(item.id, item.quantity + 1)}
                                                    className="px-2 py-1 hover:bg-slate-50 text-slate-500 font-bold border-l border-slate-200"
                                                >
                                                    +
                                                </button>
                                            </div>
                                            <button
                                                onClick={() => removeFromCart(item.id)}
                                                className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                                            >
                                                <FiTrash2 size={18} />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* Order Summary & Settings */}
                <div className="space-y-6">
                    <div className="card p-6">
                        <h3 className="font-bold text-slate-800 text-lg mb-6 flex items-center gap-2">
                            <FiInfo /> Order Details
                        </h3>

                        <div className="space-y-4">
                            {/* Source Branch Selection (Only enabled for Admins/Users with no branch) */}
                            {user && !user.branchId && (
                                <div className="space-y-2">
                                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
                                        <FiCornerUpRight /> Select Source Branch (Origin) *
                                    </label>
                                    <select
                                        className="w-full px-4 py-3 bg-indigo-50 border border-indigo-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all text-indigo-700"
                                        value={sourceBranchId}
                                        onChange={(e) => setSourceBranchId(e.target.value)}
                                    >
                                        <option value="">Choose source branch...</option>
                                        {branches.map(branch => (
                                            <option key={branch.id} value={branch.id}>{branch.name}</option>
                                        ))}
                                    </select>
                                    <p className="text-[10px] text-indigo-400 font-semibold px-1">
                                        * You are placing this order on behalf of this branch.
                                    </p>
                                </div>
                            )}

                            <div className="space-y-2">
                                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
                                    <FiMapPin /> Select Target Branch (Destination) *
                                </label>
                                <select
                                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                                    value={targetBranchId}
                                    onChange={(e) => setTargetBranchId(e.target.value)}
                                >
                                    <option value="">Choose target branch...</option>
                                    {branches.filter(b => b.type === 'HEAD_OFFICE').map(branch => (
                                        <option key={branch.id} value={branch.id}>{branch.name}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="space-y-2">
                                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
                                    Remarks / Instructions
                                </label>
                                <textarea
                                    rows="3"
                                    placeholder="Any specific delivery instructions or notes..."
                                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all resize-none"
                                    value={remarks}
                                    onChange={(e) => setRemarks(e.target.value)}
                                ></textarea>
                            </div>

                            <div className="pt-6 border-t border-slate-100 space-y-3">
                                <div className="flex justify-between text-sm">
                                    <span className="text-slate-500">Total Models:</span>
                                    <span className="font-bold text-slate-800">{cartCount}</span>
                                </div>
                                <div className="flex justify-between text-base">
                                    <span className="text-slate-500">Est. Total Weight:</span>
                                    <span className="font-black" style={{ color: theme.primaryColor }}>
                                        {totalEstimatedWeight.toFixed(3)}g
                                    </span>
                                </div>
                            </div>

                            <button
                                onClick={handleSubmitOrder}
                                disabled={loading || cartCount === 0}
                                className="w-full py-4 rounded-xl text-white font-bold flex items-center justify-center gap-3 shadow-lg hover:opacity-90 transition-all disabled:opacity-50 disabled:cursor-not-allowed mt-4"
                                style={{ backgroundColor: theme.primaryColor }}
                            >
                                {loading ? 'Submitting...' : (
                                    <>
                                        <FiSend /> Place Order
                                    </>
                                )}
                            </button>
                        </div>
                    </div>

                    <div className="bg-orange-50 border border-orange-100 rounded-2xl p-5 flex gap-4 items-start">
                        <div className="p-2 bg-white rounded-lg text-orange-500 shadow-sm">
                            <FiInfo size={20} />
                        </div>
                        <div>
                            <h4 className="text-sm font-bold text-orange-800 mb-1">Estimated Weights</h4>
                            <p className="text-xs text-orange-700/80 leading-relaxed">
                                Total weights are calculated based on model master baselines and are intended for estimation only. Actual weights may vary during production.
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
