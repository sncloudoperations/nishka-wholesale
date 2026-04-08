/**
 * Retail Purchase Import Schema
 * Defines the structure, validation, and mapping for Excel imports.
 */

const retailPurchaseSchema = {
    module: "retailPurchase",
    label: "Retail Purchase Entry",
    description: "Multi-item purchase entry from Excel",
    groupingKey: "invoiceNumber", // Multiple rows with same invoiceNumber = 1 Purchase
    
    // Optional preprocess hook to auto-calculate fields per row.
    // NOTE: row keys are Excel column LABELS (e.g. "Net Weight"), not field names.
    preprocess: (row) => {
        // Auto-calculate Net Weight if missing or blank
        const gw = parseFloat(row["Gross Weight"]);
        const sw = parseFloat(row["Stone Weight"]) || 0;
        if ((row["Net Weight"] === undefined || row["Net Weight"] === null || row["Net Weight"] === "") && !isNaN(gw)) {
            row["Net Weight"] = gw - sw;
        }

        // Normalize boolean fields from Yes/No strings
        ["Touchwise", "Tax Free"].forEach(label => {
            const raw = row[label];
            if (raw !== undefined && raw !== null) {
                const val = String(raw).toLowerCase().trim();
                row[label] = (val === 'yes' || val === 'true' || val === '1' || val === 'y');
            } else {
                row[label] = false;
            }
        });

        return row;
    },

    fields: [
        // --- Purchase Level Fields ---
        { 
            name: "invoiceNumber", 
            label: "Invoice Number", 
            type: "string", 
            required: true, 
            description: "Supplier's invoice number" 
        },
        { 
            name: "purchaseDate", 
            label: "Purchase Date", 
            type: "date", 
            required: true, 
            description: "YYYY-MM-DD format" 
        },
        { 
            name: "supplierName", 
            label: "Supplier Name", 
            type: "string", 
            required: true, 
            lookup: { table: "supplier", field: "name", result: "id", alias: "supplierId" },
            description: "Supplier must exist and be KYC Verified" 
        },
        { 
            name: "paymentMethod", 
            label: "Payment Method", 
            type: "string", 
            required: false, 
            default: "Cash",
            options: ["Cash", "Credit", "Bank Transfer", "UPI"], 
            description: "Default is Cash" 
        },
        { 
            name: "boardRate", 
            label: "Board Rate", 
            type: "number", 
            required: false, 
            description: "Daily valid rate for metal (overall)" 
        },
        { 
            name: "totalOtherCharges", 
            label: "Main Other Charges", 
            type: "number", 
            required: false, 
            default: 0,
            alias: "otherCharges",
            description: "Overall purchase other charges"
        },
        { 
            name: "roundOffAmount", 
            label: "Round Off Amount", 
            type: "number", 
            required: false, 
            default: 0,
            description: "Adjustment amount for rounding"
        },
        { 
            name: "touchwise", 
            label: "Touchwise", 
            type: "string", 
            required: false, 
            default: "No",
            description: "Yes/No. If yes, values are calculated based on touch."
        },
        { 
            name: "taxFree", 
            label: "Tax Free", 
            type: "string", 
            required: false, 
            default: "No",
            description: "Yes/No. If yes, GST is not calculated."
        },

        // --- Item Level Fields (isItem: true) ---
        { 
            name: "sku", 
            label: "Product SKU", 
            type: "string", 
            required: true, 
            isItem: true, 
            lookup: { table: "product", field: "sku", result: "id", alias: "productId" },
            description: "Unique SKU of the product" 
        },
        { 
            name: "quantity", 
            label: "Quantity", 
            type: "number", 
            required: true, 
            isItem: true, 
            min: 1 
        },
        { 
            name: "grossWeight", 
            label: "Gross Weight", 
            type: "number", 
            required: true, 
            isItem: true 
        },
        { 
            name: "stoneWeight", 
            label: "Stone Weight", 
            type: "number", 
            required: false, 
            default: 0, 
            isItem: true 
        },
        { 
            name: "netWeight", 
            label: "Net Weight", 
            type: "number", 
            required: true, // We auto-calculate if missing via preprocess
            isItem: true 
        },
        { 
            name: "purity", 
            label: "Purity (Touch)", 
            type: "number", 
            required: true, 
            isItem: true,
            description: "e.g., 91.6, 75.0" 
        },
        { 
            name: "baseTouch", 
            label: "Base Touch", 
            type: "number", 
            required: false, 
            default: 0,
            isItem: true,
            description: "Base touch adjustment" 
        },
        { 
            name: "makingPercentage", 
            label: "Making %", 
            type: "number", 
            required: false, 
            isItem: true 
        },
        { 
            name: "makingGram", 
            label: "Making / Gram", 
            type: "number", 
            required: false, 
            isItem: true 
        },
        { 
            name: "pieceRate", 
            label: "Piece Rate", 
            type: "number", 
            required: false, 
            isItem: true 
        },
        { 
            name: "stoneAmount", 
            label: "Stone Amount", 
            type: "number", 
            required: false, 
            default: 0, 
            isItem: true 
        },
        {
            name: "itemOtherCharges",
            label: "Item Other Charges",
            type: "number",
            required: false,
            default: 0,
            isItem: true,
            alias: "otherOtherCharges",
            description: "Additional charges per item"
        },
        { 
            name: "taxPercent", 
            label: "Tax %", 
            type: "number", 
            required: false, 
            default: 3, 
            isItem: true 
        },
        { 
            name: "mrpRateType", 
            label: "MRP Rate Type", 
            type: "string", 
            required: false, 
            isItem: true,
            description: "INCLUSIVE or EXCLUSIVE" 
        },
        { 
            name: "hsn", 
            label: "HSN Code", 
            type: "string", 
            required: false, 
            isItem: true
        }
    ],

    // Sample data for template generation — keys are field names (not labels).
    // The template generator reads row[f.name] to build rows.
    sampleRows: [
        {
            invoiceNumber: "INV-001",
            purchaseDate: "2024-05-10",
            supplierName: "ABC Bullion",
            paymentMethod: "Credit",
            boardRate: 7200,
            totalOtherCharges: 150,
            roundOffAmount: -0.5,
            touchwise: "No",
            taxFree: "No",
            sku: "GLD-R-001",
            quantity: 1,
            grossWeight: 10.500,
            stoneWeight: 0.500,
            netWeight: 10.000,
            purity: 91.6,
            baseTouch: 0,
            makingGram: 450,
            stoneAmount: 1500,
            itemOtherCharges: 200,
            taxPercent: 3,
            mrpRateType: "EXCLUSIVE",
            hsn: "7113"
        },
        {
            invoiceNumber: "INV-001",
            purchaseDate: "2024-05-10",
            supplierName: "ABC Bullion",
            paymentMethod: "Credit",
            boardRate: 7200,
            totalOtherCharges: 150,
            roundOffAmount: -0.5,
            touchwise: "No",
            taxFree: "No",
            sku: "GLD-B-002",
            quantity: 5,
            grossWeight: 20.000,
            stoneWeight: 0,
            netWeight: 20.000,
            purity: 100,
            baseTouch: 100,
            makingPercentage: 1,
            stoneAmount: 0,
            itemOtherCharges: 0,
            taxPercent: 3,
            mrpRateType: "EXCLUSIVE",
            hsn: "7113"
        }
    ]
};

module.exports = retailPurchaseSchema;
