import { useState, useEffect, useRef } from 'react';
import api from '@/lib/api';
import { useTheme } from '../../context/ThemeContext';
import { toast } from 'react-toastify';
import { FiSave, FiRefreshCw, FiCheckCircle, FiAlertTriangle } from 'react-icons/fi';
import BarcodeReader from 'react-barcode-reader';

export default function TagWeightSettings() {
    const { theme } = useTheme();
    const [pendingProducts, setPendingProducts] = useState([]);
    const [selectedProduct, setSelectedProduct] = useState(null);
    const [tagWeight, setTagWeight] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const weightInputRef = useRef(null);

    useEffect(() => {
        fetchPendingProducts();
    }, []);

    const fetchPendingProducts = async () => {
        setLoading(true);
        try {
            const res = await api.get('/products/tag-weight/pending');
            setPendingProducts(res.data);
        } catch (err) {
            console.error(err);
            toast.error('Failed to load pending products');
        } finally {
            setLoading(false);
        }
    };

    const handleScan = (data) => {
        const product = pendingProducts.find(p => p.barcode === data);
        if (product) {
            handleSelectProduct(product);
        } else {
            toast.warning('Product not found in pending list or barcode mismatch');
        }
    };

    const handleError = (err) => {
        console.error(err);
    };

    const handleSelectProduct = (product) => {
        setSelectedProduct(product);
        setTagWeight('');
        setError('');
        setTimeout(() => weightInputRef.current?.focus(), 100);
    };

    const handleSave = async (e) => {
        e.preventDefault();
        if (!selectedProduct) return;

        const weight = parseFloat(tagWeight);
        if (isNaN(weight) || weight <= 0) {
            setError('Please enter a valid weight');
            return;
        }

        const min = parseFloat(selectedProduct.minTagWeight || 0);
        const max = parseFloat(selectedProduct.maxTagWeight || 0);

        if (min > 0 && max > 0) {
            if (weight < min || weight > max) {
                setError(`Weight must be between ${min} and ${max}`);
                return;
            }
        }

        try {
            await api.put(`/products/${selectedProduct.id}/tag-weight`, { tagWeight: weight });
            toast.success('Tag Weight Updated Successfully');
            setSelectedProduct(null);
            setTagWeight('');
            fetchPendingProducts();
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to update tag weight');
        }
    };

    return (
        <div className="p-6 bg-slate-50 min-h-screen">
            <BarcodeReader onError={handleError} onScan={handleScan} />

            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">Tag Weight Settings</h1>
                    <p className="text-sm text-slate-500">Configure tag weights for barcoded inventory</p>
                </div>
                <button
                    onClick={fetchPendingProducts}
                    className="p-2 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-500 transition-colors"
                >
                    <FiRefreshCw className={loading ? 'animate-spin' : ''} />
                </button>
            </div>

            {/* Main Input Area */}
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 mb-8">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-end">

                    {/* Selected Product Info */}
                    <div className="col-span-2">
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Selected Product (Scan Barcode)</label>
                        {selectedProduct ? (
                            <div className="bg-blue-50 border border-blue-100 rounded-lg p-4 flex gap-4 items-center animate-in fade-in">
                                <div className="w-12 h-12 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center font-bold text-lg">
                                    {(selectedProduct.name || 'P').charAt(0)}
                                </div>
                                <div className="flex-1">
                                    <div className="flex justify-between items-start">
                                        <h3 className="font-bold text-slate-800 text-lg">{selectedProduct.name}</h3>
                                        <span className="text-xs font-mono bg-white px-2 py-1 rounded border border-blue-200 text-blue-700">{selectedProduct.barcode}</span>
                                    </div>
                                    <div className="text-sm text-slate-500 mt-1 flex gap-4">
                                        <span>Category: <b>{selectedProduct.category?.name || '-'}</b></span>
                                        {selectedProduct.minTagWeight > 0 && (
                                            <span className="text-emerald-600 flex items-center gap-1">
                                                <FiCheckCircle /> Range: {selectedProduct.minTagWeight} - {selectedProduct.maxTagWeight} g
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 text-center text-slate-400 border-dashed">
                                Scan or Select a product from the list below
                            </div>
                        )}
                    </div>

                    {/* Weight Input */}
                    <div>
                        <form onSubmit={handleSave}>
                            <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Enter Tag Weight (g)</label>
                            <div className="flex gap-2">
                                <div className="relative flex-1">
                                    <input
                                        ref={weightInputRef}
                                        type="number"
                                        step="0.001"
                                        className={`w-full h-12 px-4 rounded-lg border ${error ? 'border-red-300 focus:ring-red-200' : 'border-slate-300 focus:border-primary'} text-lg font-bold outline-none transition-all`}
                                        placeholder="0.000"
                                        value={tagWeight}
                                        onChange={e => setTagWeight(e.target.value)}
                                        disabled={!selectedProduct}
                                        autoFocus
                                    />
                                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 font-medium">g</span>
                                </div>
                                <button
                                    type="submit"
                                    disabled={!selectedProduct || !tagWeight}
                                    className="h-12 px-6 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg shadow-lg shadow-emerald-200 disabled:opacity-50 disabled:shadow-none transition-all active:scale-95 flex items-center gap-2"
                                >
                                    <FiSave /> Set
                                </button>
                            </div>
                            {error && (
                                <p className="text-red-500 text-xs mt-2 font-medium flex items-center gap-1">
                                    <FiAlertTriangle /> {error}
                                </p>
                            )}
                        </form>
                    </div>
                </div>
            </div>

            {/* Pending List */}
            <h3 className="text-lg font-bold text-slate-700 mb-4 px-1">Pending Configurations ({pendingProducts.length})</h3>
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200 uppercase text-xs tracking-wider">
                        <tr>
                            <th className="px-6 py-4">Product Name</th>
                            <th className="px-6 py-4">Barcode</th>
                            <th className="px-6 py-4">Weight Settings</th>
                            <th className="px-6 py-4 text-right">Action</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {pendingProducts.length === 0 ? (
                            <tr>
                                <td colSpan="4" className="px-6 py-12 text-center text-slate-400 italic">
                                    All catch-up! No pending tag weights.
                                </td>
                            </tr>
                        ) : (
                            pendingProducts.map(p => (
                                <tr key={p.id} className={`hover:bg-slate-50/80 transition-colors ${selectedProduct?.id === p.id ? 'bg-blue-50/50' : ''}`}>
                                    <td className="px-6 py-4 font-medium text-slate-700">{p.name}</td>
                                    <td className="px-6 py-4 font-mono text-slate-500">{p.barcode}</td>
                                    <td className="px-6 py-4">
                                        {p.minTagWeight > 0 ? (
                                            <span className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-100">
                                                Min: {p.minTagWeight}g  •  Max: {p.maxTagWeight}g
                                            </span>
                                        ) : (
                                            <span className="text-slate-400 text-xs">No limits set</span>
                                        )}
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        <button
                                            onClick={() => handleSelectProduct(p)}
                                            className="px-4 py-2 text-sm font-bold text-primary bg-primary/10 hover:bg-primary/20 rounded-lg transition-colors border border-primary/20"
                                        >
                                            Select
                                        </button>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
