import { useRouter } from 'next/router';
import { useEffect, useState } from 'react';
import api from '@/lib/api';
import PurchaseInvoice from '@/components/PurchaseInvoice';
import { FiLoader, FiAlertCircle } from 'react-icons/fi';

export default function ViewPurchase() {
    const router = useRouter();
    const { id } = router.query;
    const [purchase, setPurchase] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        if (id) {
            fetchPurchase();
        }
    }, [id]);

    const fetchPurchase = async () => {
        try {
            setLoading(true);
            const res = await api.get(`/purchases/${id}`);
            setPurchase(res.data);
            setError(null);
        } catch (err) {
            console.error('Error fetching purchase:', err);
            setError(err.response?.data?.error || 'Failed to load purchase details');
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50">
                <FiLoader className="w-10 h-10 text-primary animate-spin mb-4" />
                <p className="text-slate-500 font-semibold uppercase tracking-widest text-xs">Loading Invoice...</p>
            </div>
        );
    }

    if (error || !purchase) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 p-6 text-center">
                <FiAlertCircle className="w-12 h-12 text-red-500 mb-4" />
                <h2 className="text-xl font-black text-slate-800 uppercase tracking-tighter mb-2">Invoice Not Found</h2>
                <p className="text-slate-500 max-w-md mx-auto mb-6">{error || 'The requested purchase invoice could not be retrieved.'}</p>
                <button
                    onClick={() => router.push('/purchase')}
                    className="px-6 py-2 bg-slate-900 text-white rounded-xl font-bold uppercase text-[11px] tracking-widest hover:bg-slate-800 transition-all shadow-lg"
                >
                    Back to Purchase
                </button>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-100 py-10 px-4">
            <div className="max-w-[210mm] mx-auto bg-white shadow-2xl rounded-2xl overflow-hidden no-scrollbar print:m-0 print:rounded-none shadow-slate-300">
                <div className="p-4 bg-slate-900 flex justify-between items-center print:hidden">
                    <span className="text-white font-black uppercase tracking-widest text-[11px]">Tax Purchase Invoice Preview</span>
                    <button
                        onClick={() => window.print()}
                        className="px-4 py-1.5 bg-white text-slate-900 rounded-lg font-black uppercase text-[10px] tracking-wider hover:bg-slate-100 transition-all"
                    >
                        Print Invoice
                    </button>
                </div>
                <PurchaseInvoice
                    purchase={purchase}
                    supplier={purchase.supplier || {}}
                    branch={purchase.branch || {}}
                    company={{}} // Will be fetched inside component from branch/local context if needed
                />
            </div>
        </div>
    );
}
