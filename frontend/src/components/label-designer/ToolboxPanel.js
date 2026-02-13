import React from 'react';
import { FiType, FiMaximize, FiColumns, FiSquare } from 'react-icons/fi';
import { IoBarcodeOutline } from "react-icons/io5";

const ToolboxPanel = ({ onAddElement }) => {

    const tools = [
        { type: 'TEXT', icon: FiType, label: 'Text Field', defaultProps: { staticText: 'New Text', fontSize: 12, width: 25, height: 6 } },
        { type: 'BARCODE', icon: IoBarcodeOutline, label: 'Barcode', defaultProps: { fieldName: 'barcode', width: 30, height: 10, barcodeType: 'CODE128' } },
        { type: 'LINE', icon: FiMaximize, label: 'Line', defaultProps: { width: 30, height: 0.5 } },
        { type: 'RECTANGLE', icon: FiSquare, label: 'Box', defaultProps: { width: 30, height: 10 } },
    ];

    const fields = [
        { name: 'productName', label: 'Product Name' },
        { name: 'barcode', label: 'Barcode No' },
        { name: 'grossWeight', label: 'Gross Weight' },
        { name: 'netWeight', label: 'Net Weight' },
        { name: 'stoneWeight', label: 'Stone Weight' },
        { name: 'purity', label: 'Purity' },
        { name: 'huid', label: 'HUID' },
        { name: 'touch', label: 'Touch %' },
        { name: 'touchCode', label: 'Touch Code' },
        { name: 'price', label: 'Sales Price' },
        { name: 'purchaseCost', label: 'Purchase Cost' },
        { name: 'makingCharge', label: 'Making Charge' },
        { name: 'stoneCharges', label: 'Stone Charges (Ref)' }, // Renamed to avoid alias conflict if any
        { name: 'stoneCharge', label: 'Stone Charge' }, // New Field
        { name: 'category', label: 'Category' },
        { name: 'supplier', label: 'Supplier Name' },
    ];

    return (
        <div className="w-64 bg-white border-r border-slate-200 flex flex-col h-full overflow-y-auto">
            <div className="p-4 border-b border-slate-100">
                <h3 className="text-xs font-black uppercase text-slate-400 tracking-wider">Tools</h3>
                <div className="grid grid-cols-2 gap-2 mt-3">
                    {tools.map(tool => (
                        <button key={tool.type}
                            onClick={() => onAddElement({ type: tool.type, ...tool.defaultProps })}
                            className="flex flex-col items-center justify-center p-3 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl transition-all"
                        >
                            <tool.icon size={20} className="text-slate-600 mb-2" />
                            <span className="text-xs font-bold text-slate-700">{tool.label}</span>
                        </button>
                    ))}
                </div>
            </div>

            <div className="p-4">
                <h3 className="text-xs font-black uppercase text-slate-400 tracking-wider mb-3">Data Fields</h3>
                <div className="space-y-2">
                    {fields.map(field => (
                        <button key={field.name}
                            onClick={() => onAddElement({ type: 'TEXT', fieldName: field.name, staticText: null, fontSize: 10, width: 25, height: 5 })}
                            className="w-full flex items-center px-3 py-2 bg-white border border-slate-200 hover:border-primary/50 hover:bg-primary/5 rounded-lg text-sm font-medium text-slate-700 transition-all text-left group"
                        >
                            <FiColumns className="mr-2 text-slate-400 group-hover:text-primary" />
                            {field.label}
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );
};

export default ToolboxPanel;
