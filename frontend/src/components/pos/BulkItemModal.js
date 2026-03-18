import React from 'react';
import { FiX, FiPlus } from 'react-icons/fi';
import { FaExclamationTriangle } from 'react-icons/fa';
import { useTheme } from '@/context/ThemeContext';
import SearchableSelect from '@/components/SearchableSelect';
import TableSearchableSelect from '@/components/TableSearchableSelect';

const Field = ({ label, children }) => (
    <div className="flex flex-col gap-1">
        <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</label>
        {children}
    </div>
);

const inputCls = "w-full h-10 border border-slate-200 rounded-lg px-3 text-right text-sm font-semibold outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 bg-white transition-all";

const BulkItemModal = ({
    isOpen,
    onClose,
    onAdd,
    currentItem,
    setCurrentItem,
    handleCurrentItemChange,
    liveItem,
    stockShortage,
    productOptions,
    aggregatedStock,
    headerData,
    metalPrices, // Added metalPrices prop
}) => {
    const { theme } = useTheme();
    const primary = theme?.primaryColor || '#2563eb';

    const [autoRateEnabled, setAutoRateEnabled] = React.useState(true);

    if (!isOpen) return null;

    const findMetalRate = (purity) => {
        if (!purity || !metalPrices || metalPrices.length === 0) return null;
        const match = metalPrices.find(mp => 
            mp.purity?.toString().toLowerCase() === purity.toString().toLowerCase()
        );
        return match ? match.rate : null;
    };

    React.useEffect(() => {
        if (autoRateEnabled && currentItem.purity) {
            const rate = findMetalRate(currentItem.purity);
            if (rate) {
                setCurrentItem(prev => ({ ...prev, specificMetalRate: rate }));
            }
        }
    }, [autoRateEnabled]);

    const inStockInfo = currentItem.productName
        ? aggregatedStock?.find(s => s.productName === currentItem.productName)
        : null;

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl border border-slate-100 overflow-hidden flex flex-col"
                style={{ maxHeight: '92vh' }}>

                {/* Header */}
                <div className="px-5 py-4 flex items-center justify-between border-b shrink-0"
                    style={{ backgroundColor: `${primary}10`, borderColor: `${primary}20` }}>
                    <h3 className="font-bold text-base flex items-center gap-2" style={{ color: primary }}>
                        <FiPlus /> Add New Item
                    </h3>
                    <div className="flex items-center gap-4">
                        <div className="flex items-center gap-2 bg-white/50 px-3 py-1 rounded-full border border-slate-200">
                           <span className="text-[10px] font-bold text-slate-500 uppercase tracking-tight">Auto Rate Master</span>
                           <button 
                                onClick={() => setAutoRateEnabled(!autoRateEnabled)}
                                className={`w-8 h-4 rounded-full relative transition-all duration-300 ${autoRateEnabled ? 'bg-primary' : 'bg-slate-300'}`}
                           >
                               <div className={`absolute top-0.5 w-3 h-3 bg-white rounded-full transition-all duration-300 ${autoRateEnabled ? 'left-4.5' : 'left-0.5'}`}
                                    style={{ left: autoRateEnabled ? '18px' : '2px' }}
                               ></div>
                           </button>
                        </div>
                        <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-full transition-colors text-slate-400">
                            <FiX size={18} />
                        </button>
                    </div>
                </div>

                {/* Body */}
                <div className="flex-1 overflow-y-auto p-4 space-y-4">

                    {/* Product Search */}
                    <Field label="Product / Stock">
                        <TableSearchableSelect
                            fixed={true}
                            variant="default"
                            options={productOptions}
                            value={currentItem.productName}
                            labelField="productName"
                            valueField="productName"
                            columns={[
                                { label: 'Product Name', key: 'productName', width: '1.5fr' },
                                { label: 'Category', key: 'category', width: '1fr' },
                                { label: 'Model', key: 'model', width: '1fr' },
                                { label: 'Available', key: 'stock', width: '1.2fr' }
                            ]}
                            dropdownWidth="550px"
                            onChange={(val, opt) => {
                                if (!opt) {
                                    setCurrentItem(prev => ({ ...prev, productName: val }));
                                    return;
                                }
                                
                                if (opt.type === 'stock') {
                                    const s = opt.data || {};
                                    const purity = s.purity || '';
                                    const autoRate = autoRateEnabled ? findMetalRate(purity) : null;

                                    setCurrentItem(prev => ({
                                        ...prev,
                                        productId: s.productId || '', 
                                        productName: s.productName || val,
                                        barcodeNo: s.hasBarcode ? s.barcodeNo : '',
                                        categoryName: s.categoryName || '', 
                                        modelName: s.modelName || '',
                                        gstRate: s.gstRate || 0, 
                                        productImageUrl: s.productImageUrl || '', 
                                        modelImageUrl: s.modelImageUrl || '',
                                        grossWeight: s.hasBarcode ? (s.grossWeight || '') : '', 
                                        netWeight: s.hasBarcode ? (s.netWeight || '') : '',
                                        stoneWeight: s.hasBarcode ? (s.stoneWeight || '') : '', 
                                        productTouch: s.baseTouch || s.touch || '',
                                        salesTouch: s.touch || '', 
                                        stoneCharge: s.hasBarcode ? (s.stoneCharge || '') : '',
                                        makingCharge: s.makingCharge || s.productModels?.[0]?.makingChargePerGram || '',
                                        quantity: 1,
                                        makingChargePercent: s.makingChargePercent || s.productModels?.[0]?.makingChargePercent || '',
                                        makingChargePerGram: s.makingChargePerGram || s.productModels?.[0]?.makingChargePerGram || '',
                                        makingChargeFixed: s.makingChargeFixed || s.productModels?.[0]?.makingChargeFixed || '',
                                        mrpRate: s.mrpRate || s.productModels?.[0]?.mrpRate || '',
                                        isMrpTaxInclusive: s.productModels?.[0]?.isMrpTaxInclusive ?? true,
                                        useTouchCalculation: false, // Default to Manual per user request
                                        purity: purity,
                                        specificMetalRate: autoRate || prev.specificMetalRate || ''
                                    }));
                                } else {
                                    const prod = opt.data || {};
                                    const purity = prod?.purity || '';
                                    const autoRate = autoRateEnabled ? findMetalRate(purity) : null;

                                    setCurrentItem(prev => ({
                                        ...prev,
                                        productId: prod?.id || '', 
                                        productName: val || prod?.name || '', 
                                        barcodeNo: '',
                                        categoryName: prod?.category?.name || prod?.categoryName || '',
                                        modelName: prod?.productModels?.[0]?.name || '',
                                        gstRate: prod?.taxRate || prod?.taxPercent || 0,
                                        productImageUrl: prod?.imageUrl || '', 
                                        modelImageUrl: prod?.productModels?.[0]?.imageUrl || '',
                                        grossWeight: '', netWeight: '', stoneWeight: '',
                                        makingCharge: prod?.productModels?.[0]?.makingChargePerGram || '',
                                        quantity: 1,
                                        makingChargePercent: prod?.productModels?.[0]?.makingChargePercent || '',
                                        makingChargePerGram: prod?.productModels?.[0]?.makingChargePerGram || '',
                                        makingChargeFixed: prod?.productModels?.[0]?.makingChargeFixed || '',
                                        mrpRate: prod?.productModels?.[0]?.mrpRate || '',
                                        isMrpTaxInclusive: prod?.productModels?.[0]?.isMrpTaxInclusive ?? true,
                                        useTouchCalculation: false, // Default to Manual per user request
                                        purity: purity,
                                        specificMetalRate: autoRate || prev.specificMetalRate || ''
                                    }));
                                }
                            }}
                            placeholder="Search Product or Stock..."
                        />
                        {/* Tags + Stock */}
                        <div className="flex flex-wrap items-center gap-2 mt-2">
                            {currentItem.categoryName && (
                                <span className="bg-slate-100 text-slate-600 px-2 py-0.5 rounded text-xs font-bold uppercase border border-slate-200">
                                    {currentItem.categoryName}
                                </span>
                            )}
                            {currentItem.modelName && (
                                <span className="px-2 py-0.5 rounded text-xs font-bold uppercase border"
                                    style={{ backgroundColor: `${primary}10`, color: primary, borderColor: `${primary}25` }}>
                                    {currentItem.modelName}
                                </span>
                            )}
                            {inStockInfo ? (
                                <span className="flex items-center gap-1.5 bg-blue-50 px-2 py-1 rounded border border-blue-100 text-xs font-bold text-blue-700 ml-auto leading-none h-6">
                                    In Stock: {inStockInfo.quantity} Pcs | Gross: {inStockInfo.grossWeight?.toFixed(3)}g | Stone: {inStockInfo.stoneWeight?.toFixed(3)}g
                                </span>
                            ) : currentItem.productName ? (
                                <span className="text-xs text-red-500 font-bold italic ml-auto">No stock in branch</span>
                            ) : null}
                        </div>
                    </Field>

                    {/* Row 1: Qty | Gross Wt | Stone Wt | Net Wt */}
                    <div className="grid grid-cols-4 gap-3">
                        <Field label="Quantity">
                            <input
                                name="quantity" type="number" value={currentItem.quantity}
                                onChange={handleCurrentItemChange}
                                className="w-full h-10 border border-slate-200 rounded-lg px-3 text-center text-sm font-bold outline-none transition-all"
                                style={{ '--tw-ring-color': primary }}
                                onFocus={e => { e.target.style.borderColor = primary; e.target.style.boxShadow = `0 0 0 2px ${primary}20`; }}
                                onBlur={e => { e.target.style.borderColor = '#e2e8f0'; e.target.style.boxShadow = 'none'; }}
                            />
                        </Field>
                        <Field label="Gross Weight">
                            <input name="grossWeight" value={currentItem.grossWeight} onChange={handleCurrentItemChange}
                                className={inputCls} placeholder="0.000"
                                onFocus={e => { e.target.style.borderColor = primary; e.target.style.boxShadow = `0 0 0 2px ${primary}20`; }}
                                onBlur={e => { e.target.style.borderColor = '#e2e8f0'; e.target.style.boxShadow = 'none'; }}
                            />
                        </Field>
                        <Field label="Stone Weight">
                            <input name="stoneWeight" value={currentItem.stoneWeight} onChange={handleCurrentItemChange}
                                className={inputCls} placeholder="0.000"
                                onFocus={e => { e.target.style.borderColor = primary; e.target.style.boxShadow = `0 0 0 2px ${primary}20`; }}
                                onBlur={e => { e.target.style.borderColor = '#e2e8f0'; e.target.style.boxShadow = 'none'; }}
                            />
                        </Field>
                        <Field label="Net Weight">
                            <div className="w-full h-10 flex items-center justify-end px-3 rounded-lg border border-dashed text-sm font-bold"
                                style={{ borderColor: `${primary}40`, color: primary, backgroundColor: `${primary}06` }}>
                                {liveItem?.netWeight ? Number(liveItem.netWeight).toFixed(3) : '0.000'}
                            </div>
                        </Field>
                    </div>

                    {/* Row 2: Base Touch | Sales Touch (with toggle) | Stone Amt | Board Rate */}
                    <div className="grid grid-cols-3 gap-3">
                        <Field label="Price Specification">
                            <input name="productTouch" value={currentItem.productTouch} onChange={handleCurrentItemChange}
                                className={inputCls} placeholder="Price Spec"
                                onFocus={e => { e.target.style.borderColor = primary; e.target.style.boxShadow = `0 0 0 2px ${primary}20`; }}
                                onBlur={e => { e.target.style.borderColor = '#e2e8f0'; e.target.style.boxShadow = 'none'; }}
                            />
                        </Field>
                        <Field label={
                            <span className="flex items-center gap-1">
                                Sales Touch
                                <button
                                    type="button"
                                    onClick={() => setCurrentItem(prev => ({ ...prev, useTouchCalculation: !prev.useTouchCalculation }))}
                                    className="px-2 py-0.5 rounded text-[10px] font-bold uppercase transition-all"
                                    style={currentItem.useTouchCalculation
                                        ? { backgroundColor: primary, color: 'white' }
                                        : { backgroundColor: '#e2e8f0', color: '#64748b' }}
                                >
                                    {currentItem.useTouchCalculation ? 'Touch' : 'Manual'}
                                </button>
                            </span>
                        }>
                            <input
                                name="salesTouch" value={currentItem.salesTouch} onChange={handleCurrentItemChange}
                                disabled={!currentItem.useTouchCalculation}
                                className={`${inputCls} ${!currentItem.useTouchCalculation ? 'opacity-30 cursor-not-allowed bg-slate-50' : ''}`}
                                placeholder={currentItem.useTouchCalculation ? 'SKU' : 'N/A'}
                                onFocus={e => { if (currentItem.useTouchCalculation) { e.target.style.borderColor = primary; e.target.style.boxShadow = `0 0 0 2px ${primary}20`; } }}
                                onBlur={e => { e.target.style.borderColor = '#e2e8f0'; e.target.style.boxShadow = 'none'; }}
                            />
                        </Field>
                        <Field label="Stone Charges">
                            <input name="stoneCharge" value={currentItem.stoneCharge} onChange={handleCurrentItemChange}
                                className={inputCls} placeholder="0"
                                onFocus={e => { e.target.style.borderColor = primary; e.target.style.boxShadow = `0 0 0 2px ${primary}20`; }}
                                onBlur={e => { e.target.style.borderColor = '#e2e8f0'; e.target.style.boxShadow = 'none'; }}
                            />
                        </Field>
                        <Field label="Specific Rate">
                            <input name="specificMetalRate" value={currentItem.specificMetalRate} onChange={handleCurrentItemChange}
                                className={inputCls} placeholder="Auto/Override"
                                onFocus={e => { e.target.style.borderColor = primary; e.target.style.boxShadow = `0 0 0 2px ${primary}20`; }}
                                onBlur={e => { e.target.style.borderColor = '#e2e8f0'; e.target.style.boxShadow = 'none'; }}
                            />
                        </Field>
                    </div>

                    {/* Row 3: Making Charges */}
                    <div className="rounded-xl border p-4" style={{ borderColor: '#e2e8f0', backgroundColor: !currentItem.useTouchCalculation ? `${primary}04` : '#f8fafc' }}>
                        <p className="text-xs font-bold uppercase tracking-wider mb-3"
                            style={{ color: !currentItem.useTouchCalculation ? primary : '#94a3b8' }}>
                            Making Charges {currentItem.useTouchCalculation ? '(Touch mode — disabled)' : ''}
                        </p>
                        <div className="grid grid-cols-4 gap-3">
                            <Field label="MC / Gram">
                                <input name="makingCharge" value={currentItem.makingCharge} onChange={handleCurrentItemChange}
                                    disabled={currentItem.useTouchCalculation}
                                    className={`${inputCls} ${currentItem.useTouchCalculation ? 'opacity-30 cursor-not-allowed' : ''}`}
                                    placeholder="0"
                                    onFocus={e => { if (!currentItem.useTouchCalculation) { e.target.style.borderColor = primary; e.target.style.boxShadow = `0 0 0 2px ${primary}20`; } }}
                                    onBlur={e => { e.target.style.borderColor = '#e2e8f0'; e.target.style.boxShadow = 'none'; }}
                                />
                            </Field>
                            <Field label="MC %">
                                <input name="makingChargePercent" value={currentItem.makingChargePercent} onChange={handleCurrentItemChange}
                                    disabled={currentItem.useTouchCalculation}
                                    className={`${inputCls} ${currentItem.useTouchCalculation ? 'opacity-30 cursor-not-allowed' : ''}`}
                                    placeholder="0%"
                                    onFocus={e => { if (!currentItem.useTouchCalculation) { e.target.style.borderColor = primary; e.target.style.boxShadow = `0 0 0 2px ${primary}20`; } }}
                                    onBlur={e => { e.target.style.borderColor = '#e2e8f0'; e.target.style.boxShadow = 'none'; }}
                                />
                            </Field>
                            <Field label="Piece Fixed">
                                <input name="makingChargeFixed" value={currentItem.makingChargeFixed} onChange={handleCurrentItemChange}
                                    disabled={currentItem.useTouchCalculation}
                                    className={`${inputCls} ${currentItem.useTouchCalculation ? 'opacity-30 cursor-not-allowed' : ''}`}
                                    placeholder="Fixed"
                                    onFocus={e => { if (!currentItem.useTouchCalculation) { e.target.style.borderColor = primary; e.target.style.boxShadow = `0 0 0 2px ${primary}20`; } }}
                                    onBlur={e => { e.target.style.borderColor = '#e2e8f0'; e.target.style.boxShadow = 'none'; }}
                                />
                            </Field>
                            <Field label={
                                <span className="flex items-center gap-1">
                                    MRP
                                    <button
                                        type="button"
                                        disabled={currentItem.useTouchCalculation}
                                        onClick={() => setCurrentItem(prev => ({ ...prev, isMrpTaxInclusive: !prev.isMrpTaxInclusive }))}
                                        className="px-2 py-0.5 rounded text-[10px] font-bold uppercase transition-all"
                                        style={currentItem.isMrpTaxInclusive
                                            ? { backgroundColor: primary, color: 'white' }
                                            : { backgroundColor: '#e2e8f0', color: '#64748b' }}
                                    >
                                        {currentItem.isMrpTaxInclusive ? 'Incl' : 'Excl'}
                                    </button>
                                </span>
                            }>
                                <input name="mrpRate" value={currentItem.mrpRate} onChange={handleCurrentItemChange}
                                    disabled={currentItem.useTouchCalculation}
                                    className={`${inputCls} ${currentItem.useTouchCalculation ? 'opacity-30 cursor-not-allowed' : ''}`}
                                    placeholder="0.00"
                                    onFocus={e => { if (!currentItem.useTouchCalculation) { e.target.style.borderColor = primary; e.target.style.boxShadow = `0 0 0 2px ${primary}20`; } }}
                                    onBlur={e => { e.target.style.borderColor = '#e2e8f0'; e.target.style.boxShadow = 'none'; }}
                                />
                            </Field>
                        </div>
                    </div>

                    {/* Row 4: Live Calc */}
                    <div className="grid grid-cols-6 gap-3 rounded-xl p-3 border"
                        style={{ borderColor: `${primary}20`, backgroundColor: `${primary}06` }}>
                        {[
                            { label: 'Applied Rate', value: liveItem?.metalRate },
                            { label: 'Metal Value', value: liveItem?.metalValue, highlight: true },
                            { label: 'Making Charge', value: liveItem?.makingChargeAmount },
                            { label: 'Taxable', value: liveItem?.finalAmount },
                            { label: 'GST', value: liveItem?.gstAmount },
                            { label: 'Total', value: liveItem?.grandTotal, highlight: true },
                        ].map(({ label, value, highlight }) => (
                            <div key={label}>
                                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">{label}</div>
                                <div className="text-sm font-bold" style={highlight ? { color: primary } : { color: '#1e293b' }}>
                                    {value ? Number(value).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0.00'}
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* Stock Warning */}
                    {stockShortage && (
                        <div className={`flex items-center gap-3 px-4 py-3 rounded-xl border text-sm ${stockShortage.type.includes('WT') || stockShortage.type === 'ST' ? 'bg-red-50 border-red-200 text-red-700' : 'bg-orange-50 border-orange-200 text-orange-700'}`}>
                            <FaExclamationTriangle className="flex-shrink-0" />
                            <div>
                                <div className="font-bold text-xs uppercase">
                                    {stockShortage.type === 'WT' ? 'Gross Weight Limit Exceeded' : 
                                     stockShortage.type === 'NET_WT' ? 'Net Weight Limit Exceeded' : 
                                     stockShortage.type === 'ST' ? 'Stone Weight Limit Exceeded' : 
                                     'Insufficient Quantity'}
                                </div>
                                <div className="text-sm">Available: {Number(stockShortage.available).toFixed(stockShortage.type === 'QTY' ? 0 : 3)} {stockShortage.unit}</div>
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="px-4 py-3 border-t flex justify-between items-center gap-3 shrink-0"
                    style={{ backgroundColor: `${primary}07`, borderColor: `${primary}15` }}>
                    {liveItem?.grandTotal ? (
                        <div className="flex items-center gap-3">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Total Amount</span>
                            <span className="text-xl font-bold" style={{ color: primary }}>
                                ₹{Number(liveItem.grandTotal).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                            </span>
                        </div>
                    ) : <div />}
                    <div className="flex gap-2">
                        <button onClick={onClose}
                            className="px-5 py-2.5 border border-slate-300 rounded-xl text-slate-700 font-bold text-xs uppercase tracking-wider hover:bg-white hover:border-slate-400 transition-all">
                            Cancel
                        </button>
                        <button
                            onClick={onAdd}
                            disabled={!!stockShortage && (stockShortage.type.includes('WT') || stockShortage.type === 'ST')}
                            className="px-8 py-2.5 rounded-xl text-white font-bold text-xs uppercase tracking-wider shadow-md transition-all flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
                            style={{ backgroundColor: primary }}
                        >
                            <FiPlus /> Add to Bill
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default React.memo(BulkItemModal);
