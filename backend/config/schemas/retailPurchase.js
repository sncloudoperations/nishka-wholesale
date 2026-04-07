/**
 * Retail Purchase Import Schema
 * Defines the structure, validation, and mapping for Excel imports.
 */

const retailPurchaseSchema = {
    module: "retailPurchase",
    label: "Retail Purchase Entry",
    description: "Multi-item purchase entry from Excel",
    groupingKey: "invoiceNumber", // Multiple rows with same invoiceNumber = 1 Purchase
    
    fields: [
        // Purchase Level Fields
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
            description: "Supplier must already exist and be KYC Verified" 
        },
        { 
            name: "paymentMethod", 
            label: "Payment Method", 
            type: "string", 
            required: false, 
            default: "Cash",
            options: ["Cash", "Credit"], 
            description: "Cash or Credit" 
        },
        { 
            name: "boardRate", 
            label: "Board Rate", 
            type: "number", 
            required: false, 
            description: "Daily rate for metal" 
        },
        { 
            name: "totalOtherCharges", 
            label: "Main Other Charges", 
            type: "number", 
            required: false, 
            default: 0,
            alias: "otherCharges" 
        },

        // Item Level Fields (isItem: true)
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
            required: true, 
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
            name: "stoneAmount", 
            label: "Stone Amount", 
            type: "number", 
            required: false, 
            default: 0, 
            isItem: true 
        },
        { 
            name: "taxPercent", 
            label: "Tax %", 
            type: "number", 
            required: false, 
            default: 3, 
            isItem: true 
        }
    ],

    // Sample data for template generation
    sampleRows: [
        {
            invoiceNumber: "INV-001",
            purchaseDate: "2024-05-10",
            supplierName: "ABC Bullion",
            paymentMethod: "Credit",
            boardRate: 7200,
            sku: "GLD-R-001",
            quantity: 1,
            grossWeight: 10.500,
            stoneWeight: 0.500,
            netWeight: 10.000,
            purity: 91.6,
            makingGram: 450,
            stoneAmount: 1500,
            taxPercent: 3
        },
        {
            invoiceNumber: "INV-001", // Grouping item
            purchaseDate: "2024-05-10",
            sku: "GLD-B-002",
            quantity: 5,
            grossWeight: 20.000,
            stoneWeight: 0,
            netWeight: 20.000,
            purity: 100,
            makingPercentage: 1,
            taxPercent: 3
        }
    ]
};

module.exports = retailPurchaseSchema;
