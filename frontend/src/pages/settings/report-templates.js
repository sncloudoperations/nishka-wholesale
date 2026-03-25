import { useState, useRef } from 'react';
import { FiFileText, FiEye, FiX } from 'react-icons/fi';
import { TbReceipt } from 'react-icons/tb';

// Import all print components
import GSTInvoicePrint from '@/components/GSTInvoicePrint';
import EstimatePrint from '@/components/EstimatePrint';
import SalesInvoicePrint from '@/components/SalesInvoicePrint';
import SchemeEMIPrint from '@/components/SchemeEMIPrint';
import DeliveryChallanPrint from '@/components/DeliveryChallanPrint';
import VoucherPrint from '@/components/VoucherPrint';
import TaxInvoicePrint from '@/components/TaxInvoicePrint';
import RetailInvoicePrint from '@/components/RetailInvoicePrint';
import RetailEstimationPrint from '@/components/RetailEstimationPrint';

// ── Shared dummy company ──────────────────────────────────────────────────────
const DUMMY_COMPANY = {
    companyName: 'Alpha Jewellers Pvt Ltd',
    address: '24, MG Road, Thrissur',
    city: 'Thrissur',
    state: 'kerala',
    pincode: '680001',
    phone: '0487-1234567',
    email: 'info@alphajewellers.com',
    registrationNumber: '32AABCA1234B1ZB',
    gstNumber: '32AABCA1234B1ZB',
};

// ── Shared dummy sale ─────────────────────────────────────────────────────────
const DUMMY_SALE = {
    id: 1001,
    invoiceNumber: 'INV-2025-0042',
    saleDate: new Date().toISOString(),
    placeOfSupply: 'kerala',
    totalAmount: 87500,
    subTotal: 74153,
    taxAmount: 13347,
    roundOffAmount: 0,
    paidAmount: 87500,
    balanceAmount: 0,
    discountAmount: 0,
    otherChargeDetails: [],
    customer: {
        name: 'Rajesh Kumar',
        address: '12, Park Avenue',
        city: 'Thrissur',
        state: 'Kerala',
        pincode: '680022',
        gstin: '32ABCDE1234F1Z5',
        phone: '9876543210',
    },
    salesman: { name: 'SURESH KUMAR' },
    items: [
        {
            id: 1,
            product: { name: '22K Gold Ring', hsnCode: '71131910' },
            name: '22K Gold Ring',
            quantity: 1,
            grossWeight: 8.500,
            stoneWeight: 0.000,
            netWeight: 8.500,
            purity: 91.6,
            salesTouch: 91.6,
            pureWeight: 7.786,
            unitPrice: 8725,
            metalRate: 8725,
            total: 87500,
            taxAmount: 13347,
            makingCharge: 500,
            makingChargeType: 'fixed',
            stoneCharges: 0,
            stones: [],
        },
    ],
};

const DUMMY_SETTINGS = {
    bankDetails: 'Bank: SBI\nA/C No: 12345678901\nIFSC: SBIN0001234',
    termsAndConditions: '1. Goods once sold will not be taken back.\n2. All disputes subject to local jurisdiction.',
};

// ── Template Registry ─────────────────────────────────────────────────────────
const TEMPLATES = [
    {
        key: 'gst_invoice',
        name: 'GST Invoice Page',
        description: 'Detailed GST invoice with horizontal layout and HSN breakdown',
        icon: FiFileText,
        color: 'from-blue-500 to-blue-600',
        Component: GSTInvoicePrint,
        getProps: () => ({ data: { sale: DUMMY_SALE, company: DUMMY_COMPANY, settings: DUMMY_SETTINGS, taxType: 'INTRA', hsnSummary: [] } }),
    },
    {
        key: 'tax_invoice',
        name: 'Tax Invoice (Standard)',
        description: 'Standard A4 Tax Invoice with detailed item and tax summary',
        icon: FiFileText,
        color: 'from-slate-700 to-slate-800',
        Component: TaxInvoicePrint,
        getProps: () => ({ data: { sale: DUMMY_SALE, company: DUMMY_COMPANY, settings: DUMMY_SETTINGS } }),
        isForwardRef: true,
    },
    {
        key: 'retail_invoice',
        name: 'Retail Invoice',
        description: 'Detailed retail invoice with tax breakdown and billing summary',
        icon: FiFileText,
        color: 'from-blue-500 to-blue-600',
        Component: RetailInvoicePrint,
        getProps: () => ({ data: { sale: DUMMY_SALE, company: DUMMY_COMPANY, settings: DUMMY_SETTINGS } }),
        isForwardRef: true,
    },
    {
        key: 'sales_invoice',
        name: 'Sales Invoice (Premium)',
        description: 'Premium Sales Invoice with barcode and detailed breakdown',
        icon: FiFileText,
        color: 'from-violet-500 to-violet-600',
        Component: SalesInvoicePrint,
        getProps: () => ({ data: { sale: DUMMY_SALE, company: DUMMY_COMPANY, settings: DUMMY_SETTINGS } }),
        isForwardRef: true,
    },
    {
        key: 'estimate',
        name: 'Sales Estimate',
        description: 'Quotation / Estimate format for pre-sale enquiries',
        icon: TbReceipt,
        color: 'from-amber-500 to-amber-600',
        Component: EstimatePrint,
        getProps: () => ({ estimate: DUMMY_SALE, company: DUMMY_COMPANY }),
        isForwardRef: true,
    },
    {
        key: 'scheme_emi',
        name: 'Scheme EMI Receipt',
        description: 'Special receipt format for jewellery scheme collections',
        icon: TbReceipt,
        color: 'from-pink-500 to-pink-600',
        Component: SchemeEMIPrint,
        getProps: () => ({
            data: {
                emi: { receiptNumber: 'EMI-1042', amount: 5000, emiNumber: 5, createdAt: new Date().toISOString() },
                updatedReg: { customer: DUMMY_SALE.customer, accountNumber: 'ACC-8892', scheme: { name: 'GOLD SAVINGS PLAN' } },
                payments: [{ mode: 'CASH', amount: 5000 }]
            },
            company: DUMMY_COMPANY,
            autoPrint: false,
            standalone: false
        }),
    },
    {
        key: 'delivery_challan',
        name: 'Delivery Challan',
        description: 'Internal document for goods movement without invoice',
        icon: FiFileText,
        color: 'from-green-500 to-green-600',
        Component: DeliveryChallanPrint,
        getProps: () => ({
            data: {
                challan: { ...DUMMY_SALE, challanNumber: 'DC-881', challanDate: new Date().toISOString(), reasonForMovement: 'Showroom Transfer' },
                company: DUMMY_COMPANY
            }
        }),
    },
    {
        key: 'voucher',
        name: 'Voucher Print',
        description: 'Standard format for Payment, Receipt and Journal vouchers',
        icon: FiFileText,
        color: 'from-slate-500 to-slate-600',
        Component: VoucherPrint,
        getProps: () => ({
            voucher: {
                voucherNumber: 'PV-882',
                date: new Date().toISOString(),
                partyName: 'ABC SUPPLIERS',
                totalAmount: 15000,
                taxAmount: 0,
                taxableAmount: 15000,
                tdsAmount: 0,
                noteItems: [{ description: 'Purchase Payment', amount: 15000, totalAmount: 15000 }]
            },
            company: DUMMY_COMPANY,
            autoPrint: false,
            standalone: false
        }),
    },
    {
        key: 'retail_estimation',
        name: 'Retail Estimation (Thermal)',
        description: 'Thermal printer optimized estimate format (80mm)',
        icon: TbReceipt,
        color: 'from-emerald-500 to-emerald-600',
        Component: RetailEstimationPrint,
        getProps: () => ({ estimate: DUMMY_SALE, company: DUMMY_COMPANY }),
        isForwardRef: true,
    },
];

export default function ReportTemplates() {
    const [active, setActive] = useState(null);
    const previewRef = useRef(null);

    const renderActiveComponent = () => {
        if (!active) return null;
        const { Component, getProps, isForwardRef } = active;
        const props = getProps();

        if (isForwardRef) {
            return <Component {...props} ref={previewRef} />;
        }
        return <Component {...props} />;
    };

    return (
        <>
            <div className="space-y-6">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">Report Templates</h1>
                    <p className="text-sm text-slate-500 mt-1">View and preview all available print formats in the system</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                    {TEMPLATES.map((tpl) => (
                        <div key={tpl.key} className="bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-all duration-200 overflow-hidden">
                            <div className={`bg-gradient-to-r ${tpl.color} h-32 flex items-center justify-center`}>
                                <tpl.icon className="text-white text-5xl" />
                            </div>
                            <div className="p-4 space-y-3">
                                <div>
                                    <h2 className="text-sm font-bold text-slate-800">{tpl.name}</h2>
                                    <p className="text-xs text-slate-500 mt-0.5 leading-relaxed line-clamp-2 h-8">{tpl.description}</p>
                                </div>
                                <button
                                    onClick={() => setActive(tpl)}
                                    className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-primary/5 hover:bg-primary/10 text-primary text-xs font-bold transition-all border border-primary/10"
                                >
                                    <FiEye size={14} /> Preview Template
                                </button>
                            </div>
                        </div>
                    ))}
                </div>

                <div className="bg-blue-50 border border-blue-100 rounded-2xl p-4 flex gap-3 text-blue-700">
                    <div className="text-lg">ℹ️</div>
                    <p className="text-xs leading-relaxed">
                        These previews use sample data to demonstrate the layout. The actual prints will use your real transaction data.
                        Header details like logo, address, and bank info are pulled from <strong>Company Profile</strong> and <strong>Invoice Settings</strong>.
                    </p>
                </div>
            </div>

            {/* Preview Modal */}
            {active && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in duration-300">
                    <div className="bg-white rounded-3xl shadow-2xl w-full max-w-5xl max-h-[95vh] flex flex-col overflow-hidden">
                        {/* Modal Header */}
                        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-white/80 backdrop-blur-md sticky top-0 z-10">
                            <div className="flex items-center gap-4">
                                <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${active.color} flex items-center justify-center text-white shadow-lg`}>
                                    <active.icon size={20} />
                                </div>
                                <div>
                                    <h3 className="text-md font-bold text-slate-800 leading-none">{active.name}</h3>
                                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">Template Format Preview</p>
                                </div>
                            </div>
                            <button
                                onClick={() => setActive(null)}
                                className="p-2.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-full transition-all"
                            >
                                <FiX size={20} />
                            </button>
                        </div>

                        {/* Print Content Area */}
                        <div className="flex-1 overflow-auto bg-slate-200/50 p-4 sm:p-8 flex flex-col items-center custom-scrollbar">
                            <div className="print-preview-container shadow-[0_20px_50px_rgba(0,0,0,0.1)] rounded-sm bg-white origin-top flex-shrink-0"
                                style={{
                                    width: '210mm',
                                    minHeight: '148mm',
                                    transform: 'scale(var(--preview-scale, 1))',
                                }}>
                                {renderActiveComponent()}
                            </div>
                        </div>

                        {/* Modal Footer */}
                        <div className="px-6 py-4 border-t border-gray-100 bg-slate-50 flex justify-between items-center">
                            <p className="text-[10px] text-slate-400 font-medium">Layout: A4 Portrait | 210mm x 297mm</p>
                            <button
                                onClick={() => setActive(null)}
                                className="px-6 py-2.5 text-sm font-bold text-slate-700 hover:bg-white bg-slate-200 border border-slate-300 rounded-xl transition-all shadow-sm active:scale-95"
                            >
                                Close Preview
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <style jsx global>{`
        .custom-scrollbar::-webkit-scrollbar { width: 8px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #94a3b8; }
        
        @keyframes fade-in {
            from { opacity: 0; transform: translateY(10px); }
            to { opacity: 1; transform: translateY(0); }
        }

        @media (max-width: 1200px) { :root { --preview-scale: 0.9; } }
        @media (max-width: 1000px) { :root { --preview-scale: 0.8; } }
        @media (max-width: 800px) { :root { --preview-scale: 0.7; } }
        @media (max-width: 640px) { :root { --preview-scale: 0.55; } }
      `}</style>
        </>
    );
}

