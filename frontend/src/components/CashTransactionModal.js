import React, { useState, useEffect, useRef } from 'react';
import { FiX, FiCheck, FiPrinter, FiCreditCard, FiSmartphone, FiDollarSign, FiUserPlus, FiCalendar, FiFileText, FiUser, FiDelete } from 'react-icons/fi';
import { motion, AnimatePresence } from 'framer-motion';
import { useTheme } from '@/context/ThemeContext';

export default function CashTransactionModal({ isOpen, onClose, onConfirm, totals, customer }) {
    const { theme } = useTheme();
    const primaryColor = theme?.primaryColor || '#0f172a';
    const secondaryColor = theme?.secondaryColor || '#334155';

    // --- State ---
    const [amounts, setAmounts] = useState({
        cash: 0, card: 0, online: 0, credit: 0, voucher: 0, oldGold: 0, discount: 0, otherCharges: 0
    });

    // Details
    const [paymentDetails, setPaymentDetails] = useState({
        bankName: '', cardNumber: '', transactionId: '', creditType: 'Credit', creditDueDate: '', coCredit: '', otherChargesDesc: ''
    });

    const [activeField, setActiveField] = useState('cash');

    // --- Effects ---
    useEffect(() => {
        if (isOpen) {
            setAmounts(prev => ({ ...prev, cash: totals.grandTotal }));
            setActiveField('cash');
        }
    }, [isOpen, totals.grandTotal]);

    if (!isOpen) return null;

    // --- Calculations ---
    const totalPaid = Object.values(amounts).reduce((a, b) => a + (parseFloat(b) || 0), 0);
    const netPayable = (parseFloat(totals.grandTotal) || 0) + (parseFloat(amounts.otherCharges) || 0) - (parseFloat(amounts.voucher) || 0) - (parseFloat(amounts.oldGold) || 0) - (parseFloat(amounts.discount) || 0);
    const totalPayment = (parseFloat(amounts.cash) || 0) + (parseFloat(amounts.card) || 0) + (parseFloat(amounts.online) || 0) + (parseFloat(amounts.credit) || 0);
    const dueAmount = netPayable - totalPayment;
    const returnAmount = totalPayment - netPayable;

    // --- Handlers ---
    const handleNumPad = (val) => {
        if (!activeField) return;
        setAmounts(prev => {
            let currentVal = prev[activeField]?.toString() || '0';
            if (val === 'backspace') currentVal = currentVal.slice(0, -1) || '';
            else if (val === 'clear') currentVal = '0';
            else if (val === '.') { if (!currentVal.includes('.')) currentVal += '.'; }
            else { if (currentVal === '0' && val !== '.') currentVal = val; else currentVal += val; }
            return { ...prev, [activeField]: currentVal };
        });
    };

    const handleManualChange = (field, value) => {
        // Allow decimals and empty
        if (value === '' || /^[0-9]*\.?[0-9]*$/.test(value)) {
            setAmounts(prev => ({ ...prev, [field]: value }));
        }
    };

    const handleConfirm = () => {
        onConfirm({
            amounts: { ...amounts },
            details: { ...paymentDetails },
            totals: { netPayable, totalPaid, due: dueAmount, return: returnAmount > 0 ? returnAmount : 0 }
        });
    };

    const keys = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '0', '00', '.'];

    return (
        <AnimatePresence>
            <div className="fixed inset-0 z-[150] flex items-center justify-center bg-slate-900/80 backdrop-blur-sm p-4">
                <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: 20 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: 20 }}
                    className="bg-slate-50 w-full max-w-4xl h-[65vh] rounded-xl shadow-2xl overflow-hidden flex flex-col border border-white/20"
                >
                    {/* PROFESSIONAL HEADER - COMPACT */}
                    <div className="bg-white px-5 py-3 border-b border-slate-200 flex justify-between items-center shrink-0 shadow-sm z-10">
                        <div>
                            <h2 className="text-base font-bold text-slate-800 tracking-tight flex items-center gap-2">
                                <span className="w-2 h-6 rounded-full" style={{ backgroundColor: secondaryColor }}></span>
                                Payment & Checkout
                            </h2>
                            <p className="text-[10px] font-medium text-slate-400 mt-0.5 ml-3">Invoice #{totals.invoiceNumber || 'NEW'} • {new Date().toLocaleDateString()}</p>
                        </div>
                        <div className="flex items-center gap-4">
                            <div className="text-right">
                                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Total Payable</p>
                                <p className="text-xl font-black text-slate-800 tracking-tight leading-none">
                                    <span className="text-xs text-slate-400 font-bold mr-1">₹</span>
                                    {parseFloat(totals.grandTotal || 0).toLocaleString()}
                                </p>
                            </div>
                            <div className="h-8 w-px bg-slate-200 mx-1"></div>
                            <button onClick={onClose} className="w-8 h-8 rounded-full bg-slate-100 hover:bg-red-50 text-slate-400 hover:text-red-500 flex items-center justify-center transition-colors">
                                <FiX size={16} />
                            </button>
                        </div>
                    </div>

                    {/* MAIN CONTENT GRID */}
                    <div className="flex flex-1 overflow-hidden">

                        {/* LEFT COLUMN: Summary & Adjustments */}
                        <div className="w-[240px] bg-white border-r border-slate-200 p-3 flex flex-col gap-3 overflow-y-auto custom-scrollbar shadow-[4px_0_24px_-12px_rgba(0,0,0,0.05)] z-0">
                            <div className="space-y-2">
                                <h3 className="text-[9px] font-bold text-slate-400 uppercase tracking-widest pl-1">Summary</h3>

                                <SummaryRow label="Gross Total" value={totals.grandTotal} />
                                <SummaryRow label="Tax Amount" value={totals.tax} />

                                <div className="h-px bg-slate-100 my-1"></div>

                                <InputSummaryRow
                                    label="Voucher / Coupon"
                                    value={amounts.voucher}
                                    isActive={activeField === 'voucher'}
                                    onClick={() => setActiveField('voucher')}
                                    onChange={(val) => handleManualChange('voucher', val)}
                                    activeColor={primaryColor}
                                />
                                <InputSummaryRow
                                    label="Old Gold Exchange"
                                    value={amounts.oldGold}
                                    isActive={activeField === 'oldGold'}
                                    onClick={() => setActiveField('oldGold')}
                                    onChange={(val) => handleManualChange('oldGold', val)}
                                    activeColor={primaryColor}
                                />
                                <InputSummaryRow
                                    label="Discount / Roundoff"
                                    value={amounts.discount}
                                    isActive={activeField === 'discount'}
                                    onClick={() => setActiveField('discount')}
                                    onChange={(val) => handleManualChange('discount', val)}
                                    activeColor={primaryColor}
                                />
                                <InputSummaryRow
                                    label="Other Charges"
                                    value={amounts.otherCharges}
                                    isActive={activeField === 'otherCharges'}
                                    onClick={() => setActiveField('otherCharges')}
                                    onChange={(val) => handleManualChange('otherCharges', val)}
                                    activeColor={primaryColor}
                                />

                                <div className="h-px bg-slate-100 my-1"></div>

                                <div className="bg-slate-50 rounded-lg p-2.5 border border-slate-100">
                                    <p className="text-[9px] font-bold text-slate-500 mb-0.5">Net Payable</p>
                                    <p className="text-lg font-black text-slate-800">₹{netPayable.toFixed(2)}</p>
                                </div>
                            </div>
                        </div>

                        {/* MIDDLE COLUMN: Payment Methods */}
                        <div className="flex-1 p-3 bg-slate-50/50 overflow-y-auto custom-scrollbar">
                            <h3 className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-3 pl-1">Payment Methods</h3>

                            <div className="space-y-2">
                                <PaymentMethodCard
                                    title="Cash Payment"
                                    icon={<FiDollarSign size={14} />}
                                    amount={amounts.cash}
                                    isActive={activeField === 'cash'}
                                    onClick={() => setActiveField('cash')}
                                    onChange={(val) => handleManualChange('cash', val)}
                                    color={primaryColor}
                                >
                                    <div className="mt-1.5 pt-1.5 border-t border-dashed border-slate-200">
                                        <select
                                            className="w-full text-[10px] font-bold text-slate-600 bg-transparent outline-none cursor-pointer hover:text-slate-900 h-6"
                                            value={paymentDetails.bankName}
                                            onChange={e => setPaymentDetails({ ...paymentDetails, bankName: e.target.value })}
                                        >
                                            <option value="">Select Deposit Bank</option>
                                            <option value="HDFC">HDFC Bank</option>
                                            <option value="SBI">State Bank of India</option>
                                            <option value="Counter">Cash Counter</option>
                                        </select>
                                    </div>
                                </PaymentMethodCard>

                                <PaymentMethodCard
                                    title="Card / Cheque"
                                    icon={<FiCreditCard size={14} />}
                                    amount={amounts.card}
                                    isActive={activeField === 'card'}
                                    onClick={() => setActiveField('card')}
                                    onChange={(val) => handleManualChange('card', val)}
                                    color={primaryColor}
                                >
                                    <input
                                        className="w-full mt-1.5 pt-1.5 border-t border-dashed border-slate-200 text-[10px] font-bold text-slate-600 bg-transparent outline-none placeholder-slate-400 h-6"
                                        placeholder="Card Last 4 Digits / Ref No."
                                        value={paymentDetails.cardNumber}
                                        onChange={e => setPaymentDetails({ ...paymentDetails, cardNumber: e.target.value })}
                                    />
                                </PaymentMethodCard>

                                <PaymentMethodCard
                                    title="UPI / Online"
                                    icon={<FiSmartphone size={14} />}
                                    amount={amounts.online}
                                    isActive={activeField === 'online'}
                                    onClick={() => setActiveField('online')}
                                    onChange={(val) => handleManualChange('online', val)}
                                    color={primaryColor}
                                >
                                    <input
                                        className="w-full mt-1.5 pt-1.5 border-t border-dashed border-slate-200 text-[10px] font-bold text-slate-600 bg-transparent outline-none placeholder-slate-400 h-6"
                                        placeholder="UTR / Transaction ID"
                                        value={paymentDetails.transactionId}
                                        onChange={e => setPaymentDetails({ ...paymentDetails, transactionId: e.target.value })}
                                    />
                                </PaymentMethodCard>

                                <PaymentMethodCard
                                    title="Credit"
                                    icon={<FiUserPlus size={14} />}
                                    amount={amounts.credit}
                                    isActive={activeField === 'credit'}
                                    onClick={() => setActiveField('credit')}
                                    onChange={(val) => handleManualChange('credit', val)}
                                    color={primaryColor}
                                >
                                    <div className="mt-1.5 pt-1.5 border-t border-dashed border-slate-200 grid grid-cols-2 gap-2">
                                        <select
                                            className="text-[10px] font-bold text-slate-600 bg-transparent outline-none h-6"
                                            value={paymentDetails.creditType}
                                            onChange={e => setPaymentDetails({ ...paymentDetails, creditType: e.target.value })}
                                        >
                                            <option value="Credit">Credit</option>
                                            <option value="Advance">Advance</option>
                                        </select>
                                        <input
                                            type="date"
                                            className="text-[10px] font-bold text-slate-600 bg-transparent outline-none h-6"
                                            value={paymentDetails.creditDueDate}
                                            onChange={e => setPaymentDetails({ ...paymentDetails, creditDueDate: e.target.value })}
                                        />
                                    </div>
                                </PaymentMethodCard>
                            </div>
                        </div>

                        {/* RIGHT COLUMN: Keypad & Balance */}
                        <div className="w-[280px] bg-white border-l border-slate-200 flex flex-col z-20 shadow-[-10px_0_30px_-15px_rgba(0,0,0,0.05)]">

                            {/* Balance Display */}
                            <div className={`p-4 text-center ${dueAmount > 0.5 ? 'bg-red-50' : 'bg-emerald-50'} transition-colors duration-500`}>
                                <h3 className={`text-[9px] font-bold uppercase tracking-widest mb-0.5 ${dueAmount > 0.5 ? 'text-red-500' : 'text-emerald-600'}`}>Balance Due</h3>
                                <div className={`text-3xl font-black ${dueAmount > 0.5 ? 'text-red-600' : 'text-emerald-600'}`}>
                                    {dueAmount.toFixed(2)}
                                </div>
                                {returnAmount > 0 && <span className="text-[10px] font-bold text-emerald-600 bg-emerald-100 px-2 py-0.5 rounded inline-block mt-1">Return Cash: {returnAmount.toFixed(2)}</span>}
                            </div>

                            {/* Keypad */}
                            <div className="flex-1 p-4 flex flex-col">
                                <div className="grid grid-cols-3 gap-2 mb-3 flex-1">
                                    {keys.map(k => (
                                        <button
                                            key={k}
                                            onClick={() => handleNumPad(k)}
                                            className="rounded-lg bg-slate-50 text-slate-700 text-lg font-bold hover:bg-white hover:shadow-md hover:shadow-slate-200 hover:-translate-y-0.5 border border-slate-100 transition-all active:translate-y-0 active:shadow-none bg-gradient-to-br from-slate-50 to-slate-100"
                                        >
                                            {k}
                                        </button>
                                    ))}
                                    <button onClick={() => handleNumPad('backspace')} className="rounded-lg bg-red-50 text-red-500 hover:bg-red-100 transition-colors flex items-center justify-center"><FiDelete size={18} /></button>
                                </div>

                                <div className="space-y-2 mt-auto">
                                    <button
                                        onClick={() => setAmounts({ ...amounts, [activeField]: 0 })}
                                        className="w-full h-8 bg-slate-100 text-slate-500 font-bold text-[10px] rounded hover:bg-slate-200 transition-colors uppercase tracking-widest mb-2"
                                    >
                                        Clear Field
                                    </button>
                                    <button
                                        onClick={handleConfirm}
                                        style={{ backgroundColor: primaryColor }}
                                        className="w-full h-10 text-white rounded-lg font-bold uppercase tracking-widest shadow-md hover:shadow-lg hover:brightness-110 hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2 text-xs active:translate-y-0"
                                    >
                                        <FiCheck size={16} /> Complete Sale
                                    </button>
                                </div>
                            </div>
                        </div>

                    </div>
                </motion.div>
            </div>
        </AnimatePresence>
    );
}

function SummaryRow({ label, value }) {
    return (
        <div className="flex justify-between items-center text-[11px] py-0.5">
            <span className="font-medium text-slate-500">{label}</span>
            <span className="font-bold text-slate-800">₹{parseFloat(value || 0).toFixed(2)}</span>
        </div>
    )
}

function InputSummaryRow({ label, value, isActive, onClick, onChange, activeColor }) {
    return (
        <div
            onClick={onClick}
            className={`flex justify-between items-center p-2 rounded cursor-pointer transition-all border ${isActive ? 'bg-white shadow-sm scale-105 z-10' : 'bg-transparent border-transparent hover:bg-slate-50'}`}
            style={isActive ? { borderColor: activeColor } : {}}
        >
            <span className={`text-[10px] font-bold uppercase ${isActive ? 'text-slate-800' : 'text-slate-400'}`}>{label}</span>
            {isActive ? (
                <input
                    autoFocus
                    value={value}
                    onChange={(e) => onChange && onChange(e.target.value)}
                    className="text-right font-bold bg-transparent outline-none w-20 text-xs"
                    style={{ color: activeColor }}
                    placeholder="0.00"
                />
            ) : (
                <span className="text-xs font-bold text-slate-500">
                    {parseFloat(value || 0) > 0 ? parseFloat(value).toFixed(2) : '-'}
                </span>
            )}
        </div>
    )
}

function PaymentMethodCard({ title, icon, amount, isActive, onClick, onChange, children, color }) {
    const inputRef = useRef(null);

    useEffect(() => {
        if (isActive && inputRef.current) {
            inputRef.current.focus();
        }
    }, [isActive]);

    return (
        <div
            onClick={onClick}
            className={`relative p-3 rounded-lg border-2 transition-all cursor-pointer overflow-hidden group ${isActive ? 'bg-white shadow-md translate-x-1' : 'bg-white border-transparent shadow-sm hover:border-slate-200'}`}
            style={isActive ? { borderColor: color } : {}}
        >
            <div className="flex justify-between items-start">
                <div className="flex items-center gap-2">
                    <div
                        className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors ${isActive ? 'text-white' : 'bg-slate-100 text-slate-400 group-hover:bg-slate-200'}`}
                        style={isActive ? { backgroundColor: color } : {}}
                    >
                        {icon}
                    </div>
                    <div>
                        <p className={`text-[10px] font-bold uppercase tracking-wide transition-colors ${isActive ? 'text-slate-800' : 'text-slate-500'}`}>{title}</p>
                        {isActive && <motion.span layoutId="active-dot" className="text-[9px] font-bold text-emerald-500">Typing...</motion.span>}
                    </div>
                </div>
                <div className="text-right">
                    {isActive ? (
                        <input
                            ref={inputRef}
                            value={amount}
                            onChange={(e) => onChange && onChange(e.target.value)}
                            className="text-lg font-black text-right bg-transparent outline-none w-28"
                            style={{ color: color }}
                            placeholder="0.00"
                        />
                    ) : (
                        <p className="text-lg font-black text-slate-300">
                            {parseFloat(amount || 0).toFixed(2)}
                        </p>
                    )}
                </div>
            </div>
            {isActive && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}>
                    {children}
                </motion.div>
            )}
        </div>
    )
}
