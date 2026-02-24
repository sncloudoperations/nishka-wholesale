import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import api from '@/lib/api';
import { FaPlus, FaEye, FaPrint } from 'react-icons/fa';

export default function WholesaleInvoicesList() {
    const router = useRouter();
    const [invoices, setInvoices] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchInvoices();
    }, []);

    const fetchInvoices = async () => {
        try {
            const res = await api.get('/wholesale/invoices');
            setInvoices(res.data);
        } catch (error) {
            console.error("Failed to fetch invoices", error);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="p-6 bg-gray-50 min-h-screen">
            <div className="max-w-7xl mx-auto">
                <div className="flex justify-between items-center mb-6">
                    <h1 className="text-2xl font-bold text-gray-800">Wholesale Invoices</h1>
                    <button
                        onClick={() => router.push('/wholesale/create')}
                        className="bg-blue-600 text-white px-4 py-2 rounded shadow hover:bg-blue-700 flex items-center gap-2"
                    >
                        <FaPlus /> New Invoice
                    </button>
                </div>

                <div className="bg-white rounded shadow text-sm">
                    {loading ? (
                        <div className="p-4 text-center">Loading...</div>
                    ) : invoices.length === 0 ? (
                        <div className="p-8 text-center text-gray-500">No invoices found. Create one to get started.</div>
                    ) : (
                        <table className="w-full text-left border-collapse">
                            <thead className="bg-gray-100">
                                <tr>
                                    <th className="p-3 border-b font-medium">Date</th>
                                    <th className="p-3 border-b font-medium">Invoice No</th>
                                    <th className="p-3 border-b font-medium">Party</th>
                                    <th className="p-3 border-b font-medium text-right">Total Wt</th>
                                    <th className="p-3 border-b font-medium text-right">Amount</th>
                                    <th className="p-3 border-b font-medium text-center">Status</th>
                                    <th className="p-3 border-b font-medium text-center">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {invoices.map((inv) => (
                                    <tr key={inv.id} className="hover:bg-gray-50">
                                        <td className="p-3 border-b">{new Date(inv.invoiceDate).toLocaleDateString()}</td>
                                        <td className="p-3 border-b font-medium text-blue-600">{inv.invoiceNo}</td>
                                        <td className="p-3 border-b">{inv.party?.name || 'N/A'}</td>
                                        <td className="p-3 border-b text-right">{parseFloat(inv.totalGrossWeight).toFixed(3)} g</td>
                                        <td className="p-3 border-b text-right font-bold">
                                            {parseFloat(inv.grandTotal).toLocaleString('en-IN', { style: 'currency', currency: 'INR' })}
                                        </td>
                                        <td className="p-3 border-b text-center">
                                            <span className="px-2 py-1 bg-green-100 text-green-700 rounded-full text-xs">
                                                {inv.status}
                                            </span>
                                        </td>
                                        <td className="p-3 border-b text-center">
                                            <button className="text-gray-500 hover:text-blue-600 mx-1">
                                                <FaEye />
                                            </button>
                                            <button className="text-gray-500 hover:text-blue-600 mx-1">
                                                <FaPrint />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>
        </div>
    );
}
