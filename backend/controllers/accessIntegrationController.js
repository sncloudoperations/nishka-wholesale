const { exec } = require('child_process');
const fs = require('fs');

const path = require('path');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const FinancePostingEngine = require('../utils/financePostingEngine');
const VoucherPostingService = require('../services/voucherPostingService');

const pythonPath = path.join(__dirname, '..', 'python_env', 'Scripts', 'python.exe');
const scriptPath = path.join(__dirname, '..', 'scripts', 'integration_helper.py');
const debugLogPath = path.join(__dirname, '..', 'debug_sync.log');

const logDebug = (msg) => {
    try {
        const timestamp = new Date().toISOString();
        fs.appendFileSync(debugLogPath, `[${timestamp}] ${msg}\n`);
    } catch (e) { console.error('Logging failed', e); }
};


const runPythonScript = (args) => {
    return new Promise((resolve, reject) => {
        const command = `"${pythonPath}" "${scriptPath}" ${args.join(' ')}`;
        exec(command, { maxBuffer: 1024 * 1024 * 100 }, (error, stdout, stderr) => { // 100MB buffer
            if (error) {
                console.error(`Error executing script: ${error.message}`);
                return reject({ status: 'error', message: error.message });
            }
            if (stderr) {
                console.warn(`Script stderr: ${stderr}`);
            }
            try {
                const result = JSON.parse(stdout);
                resolve(result);
            } catch (e) {
                reject({ status: 'error', message: 'Failed to parse script output', raw: stdout });
            }
        });
    });
};

// Get Configurations
exports.getConfigs = async (req, res) => {
    try {
        const configs = await prisma.integrationConfig.findMany({
            orderBy: { updatedAt: 'desc' }
        });
        res.json(configs);
    } catch (error) {
        console.error('Get Configs Error:', error);
        res.status(500).json({ error: 'Failed to fetch configurations' });
    }
};

// Save Configuration
exports.saveConfig = async (req, res) => {
    try {
        const { id, name, dbPath, password } = req.body;

        let config;
        if (id) {
            config = await prisma.integrationConfig.update({
                where: { id: parseInt(id) },
                data: { name, dbPath, password }
            });
        } else {
            config = await prisma.integrationConfig.create({
                data: { name, dbPath, password }
            });
        }
        res.json(config);
    } catch (error) {
        console.error('Save Config Error:', error);
        res.status(500).json({ error: 'Failed to save configuration' });
    }
};

exports.deleteConfig = async (req, res) => {
    try {
        const { id } = req.params;
        await prisma.integrationConfig.delete({ where: { id: parseInt(id) } });
        res.json({ message: 'Configuration deleted' });
    } catch (error) {
        console.error('Delete Config Error:', error);
        res.status(500).json({ error: 'Failed to delete configuration' });
    }
};

exports.getHistory = async (req, res) => {
    try {
        const history = await prisma.syncHistory.findMany({
            orderBy: { createdAt: 'desc' },
            take: 50,
            include: { config: { select: { name: true } } }
        });
        res.json(history);
    } catch (error) {
        console.error('Get History Error:', error);
        res.status(500).json({ error: 'Failed to fetch history' });
    }
};


exports.testConnection = async (req, res) => {
    try {
        let { dbPath, password } = req.body;

        // If not provided, try to fetch from DB
        if (!dbPath) {
            const config = await prisma.integrationConfig.findFirst();
            if (config) {
                dbPath = config.dbPath;
                password = config.password;
            }
        }

        if (!dbPath || !password) {
            return res.status(400).json({ status: 'error', message: 'Database path and password are required' });
        }

        const result = await runPythonScript([
            '--path', `"${dbPath}"`,
            '--password', `"${password}"`,
            '--action', 'test'
        ]);

        res.json(result);
    } catch (error) {
        res.status(500).json(error);
    }
};

exports.getPreview = async (req, res) => {
    try {
        const { dbPath, password, table } = req.query;
        if (!dbPath || !password || !table) {
            return res.status(400).json({ status: 'error', message: 'Missing required parameters' });
        }

        const result = await runPythonScript([
            '--path', `"${dbPath}"`,
            '--password', `"${password}"`,
            '--action', 'fetch',
            '--table', `"${table}"`,
            '--limit', '100'
        ]);

        res.json(result);
    } catch (error) {
        res.status(500).json(error);
    }
};

exports.getTables = async (req, res) => {
    try {
        const { dbPath, password } = req.query;
        if (!dbPath || !password) {
            return res.status(400).json({ status: 'error', message: 'Missing required parameters' });
        }

        const result = await runPythonScript([
            '--path', `"${dbPath}"`,
            '--password', `"${password}"`,
            '--action', 'list_tables'
        ]);

        res.json(result);
    } catch (error) {
        res.status(500).json(error);
    }
};



exports.syncData = async (req, res) => {
    let historyId = null;
    const { dbPath, password, branchId, parentTable, childTable, configId } = req.body;

    try {
        const user = req.user;

        if (!dbPath || !password || !branchId) {
            return res.status(400).json({ message: 'Missing required parameters' });
        }

        // Create initial history entry
        const historyEntry = await prisma.syncHistory.create({
            data: {
                configId: configId ? parseInt(configId) : null,
                type: 'PURCHASE',
                status: 'IN_PROGRESS',
                message: 'Starting synchronization...',
                recordsProcessed: 0
            }
        });
        historyId = historyEntry.id;

        const bId = parseInt(branchId);
        const pTable = parentTable || 'Purchases';
        const cTables = Array.isArray(childTable) ? childTable : [childTable || 'Purchasedetails'];

        // Resolve Default Master IDs
        const defTrans = await prisma.transactionType.findFirst({ where: { name: { contains: 'Purchase' } } });
        const defPurc = await prisma.purchaseType.findFirst({ where: { name: { contains: 'Purchase' } } });

        // Fetch Data from Access
        const purchasesResult = await runPythonScript([
            '--path', `"${dbPath}"`,
            '--password', `"${password}"`,
            '--action', 'fetch',
            '--table', `"${pTable}"`,
            '--limit', '500'
        ]);

        if (purchasesResult.status === 'error') throw new Error(purchasesResult.message);

        const childDataMap = {};
        for (const tName of cTables) {
            if (!tName) continue;
            const res = await runPythonScript([
                '--path', `"${dbPath}"`,
                '--password', `"${password}"`,
                '--action', 'fetch',
                '--table', `"${tName}"`,
                '--limit', '5000'
            ]);
            if (res.status === 'error') throw new Error(`Failed to fetch ${tName}: ${res.message}`);
            childDataMap[tName] = res.data;
        }

        const accessPurchases = purchasesResult.data;

        // Aggregate all child records into a single list for easier lookup
        const accessDetails = [];
        for (const tName of cTables) {
            if (childDataMap[tName]) {
                accessDetails.push(...childDataMap[tName]);
            }
        }

        // --- DELETE EXISTING DATA START ---
        logDebug(`[Sync-Purchase] Starting deletion for branch ${bId}`);
        try {
            await prisma.$transaction(async (tx) => {
                // 0. Unlink Barcodes from Purchases to prevent FK errors (if restrict)
                await tx.barcodeMaster.updateMany({
                    where: { purchase: { branchId: bId } },
                    data: { purchaseId: null }
                });

                // 1. Delete Vouchers associated with Purchases for this branch
                // Method: Find existing purchases for this branch, get their invoice numbers, and delete vouchers with those references.
                const existingPurchases = await tx.purchase.findMany({
                    where: { branchId: bId },
                    select: { id: true, invoiceNumber: true }
                });

                const purchaseRefs = existingPurchases.flatMap(p => {
                    const refs = [];
                    if (p.invoiceNumber) refs.push(p.invoiceNumber);
                    // Also include the fallback reference format used in creation
                    refs.push(`PUR-ACC-${p.id}`);
                    return refs;
                });

                if (purchaseRefs.length > 0) {
                    await tx.voucher.deleteMany({
                        where: {
                            voucherType: 'PURCHASE',
                            reference: { in: purchaseRefs }
                        }
                    });
                }

                // 2. Delete PurchaseItems for this branch
                await tx.purchaseItem.deleteMany({
                    where: { purchase: { branchId: bId } }
                });

                // 3. Delete Purchases for this branch
                await tx.purchase.deleteMany({
                    where: { branchId: bId }
                });
            }, { timeout: 20000 }); // Increased timeout
            logDebug(`[Sync-Purchase] Deletion successful`);
        } catch (delErr) {
            logDebug(`[Sync-Purchase] Deletion failed: ${delErr.message}`);
            logDebug(delErr.stack);
            throw new Error(`Failed to clear existing data: ${delErr.message}`);
        }
        // --- DELETE EXISTING DATA END ---


        let syncCount = 0;

        for (const ap of accessPurchases) {
            if (!ap.Invoicenumber) continue;

            const existingPurchase = await prisma.purchase.findFirst({
                where: { invoiceNumber: ap.Invoicenumber, branchId: bId }
            });
            if (existingPurchase) continue;

            await prisma.$transaction(async (tx) => {
                // 1. Resolve Supplier
                let supplier = await tx.supplier.findFirst({ where: { name: ap.Suppliername } });
                if (!supplier) {
                    supplier = await tx.supplier.create({
                        data: {
                            name: ap.Suppliername,
                            phone: ap.Phonenumber,
                            address: `${ap.Address || ''} ${ap.Address1 || ''} ${ap.Address2 || ''}`.trim(),
                            gstNumber: ap.GSTNUMBER,
                            state: ap.Companystate || 'KERALA'
                        }
                    });
                }

                // 2. Resolve Totals for Accounting
                let totals = { taxable: 0, tax: 0, grand: 0, metal: 0, making: 0, stone: 0, roundOff: 0 };
                const myDetails = accessDetails.filter(d => d.Purchaseno === ap.Purchaseno);

                const itemsToCreate = [];
                for (const ad of myDetails) {
                    if (!ad.Product) continue;

                    let product = await tx.product.findFirst({
                        where: { name: ad.Product, branchId: bId }
                    });
                    if (!product) {
                        product = await tx.product.create({
                            data: {
                                name: ad.Product,
                                price: parseFloat(ad.Rate || 0),
                                taxRate: parseFloat(ad.Gstpercentage || 0.03) * 100,
                                hsnCode: ad.HSNcode,
                                purity: ad.Touch?.toString(),
                                branchId: bId
                            }
                        });
                    }

                    const qty = parseInt(ad.Quantity || 0);
                    const taxAmt = parseFloat(ad.GSTAmount || 0);
                    const taxable = parseFloat(ad.Taxableamount || ad.Amount || 0);
                    const lineGrand = taxable + taxAmt;
                    const lineRoundoff = parseFloat(ad.Roundoff || 0);

                    totals.taxable += taxable;
                    totals.tax += taxAmt;
                    totals.grand += lineGrand;
                    totals.roundOff += lineRoundoff;

                    const lineMaking = parseFloat(ad.Makingcharge || 0);
                    const lineStone = parseFloat(ad.Stonecharge || 0);
                    const lineMetal = taxable - lineMaking - lineStone;

                    totals.metal += lineMetal;
                    totals.making += lineMaking;
                    totals.stone += lineStone;

                    itemsToCreate.push({
                        productId: product.id,
                        quantity: qty,
                        grossWeight: parseFloat(ad.Grossweight || 0),
                        netWeight: parseFloat(ad.Netweight || 0),
                        stoneWeight: parseFloat(ad.Stoneweight || 0),
                        purity: ad.Touch?.toString(),
                        makingCharges: lineMaking,
                        stoneValue: lineStone,
                        taxPercent: parseFloat(ad.Gstpercentage || 0.03) * 100,
                        taxAmount: taxAmt,
                        unitCost: parseFloat(ad.Rate || 0),
                        totalCost: lineGrand, // Correctly include tax in line total
                        boardRate: parseFloat(ap.Boardrate || 0)
                    });

                    // 3. Update Inventory
                    await tx.productStock.upsert({
                        where: { branchId_productId: { branchId: bId, productId: product.id } },
                        update: { quantity: { increment: qty } },
                        create: { branchId: bId, productId: product.id, quantity: qty }
                    });

                    await tx.product.update({
                        where: { id: product.id },
                        data: { costPrice: parseFloat(ad.Rate || 0) }
                    });
                }

                const finalGrandTotal = parseFloat(totals.grand.toFixed(2));
                const finalSubTotal = parseFloat(totals.taxable.toFixed(2));
                const finalTaxAmount = parseFloat(totals.tax.toFixed(2));

                // 4. Create Purchase
                const purchase = await tx.purchase.create({
                    data: {
                        invoiceNumber: ap.Invoicenumber,
                        supplierId: supplier.id,
                        purchaseDate: ap.Purchasedate ? new Date(ap.Purchasedate) : new Date(),
                        branchId: bId,
                        subTotal: finalSubTotal,
                        taxAmount: finalTaxAmount,
                        totalAmount: finalGrandTotal,
                        paidAmount: 0,
                        balanceAmount: finalGrandTotal,
                        roundOffAmount: totals.roundOff,
                        boardRate: parseFloat(ap.Boardrate || 0),
                        paymentMethod: 'Credit',
                        status: 'completed',
                        purchaseTypeId: defPurc?.id,
                        transactionTypeId: defTrans?.id,
                        items: { create: itemsToCreate }
                    }
                });

                // 5. Financial Posting
                const entries = [];
                const ref = purchase.invoiceNumber || `PUR-ACC-${purchase.id}`;

                const postingRoles = [
                    { role: 'METAL_PURCHASE', amount: totals.metal },
                    { role: 'MAKING_CHARGE', amount: totals.making },
                    { role: 'STONE_PURCHASE', amount: totals.stone }
                ];

                if (finalTaxAmount > 0) {
                    const halfTax = parseFloat((finalTaxAmount / 2).toFixed(2));
                    postingRoles.push({ role: 'TAX_CGST_INPUT', amount: halfTax });
                    postingRoles.push({ role: 'TAX_SGST_INPUT', amount: parseFloat((finalTaxAmount - halfTax).toFixed(2)) });
                }

                // Calculate Current Totals
                const currentDebit = postingRoles.reduce((sum, r) => sum + (r.amount || 0), 0);
                const currentCredit = finalGrandTotal; // Supplier is credited

                const diff = parseFloat((currentCredit - currentDebit).toFixed(2));

                if (diff !== 0) {
                    // Adjust Round Off or Add new Round Off
                    const roIndex = postingRoles.findIndex(r => r.role === 'ROUND_OFF');
                    if (roIndex >= 0) {
                        postingRoles[roIndex].amount += diff;
                    } else {
                        postingRoles.push({ role: 'ROUND_OFF', amount: diff });
                    }
                }

                for (const r of postingRoles) {
                    if (r.amount !== 0) {
                        const side = r.amount > 0 ? 'DEBIT' : 'CREDIT';
                        const absAmount = Math.abs(r.amount);
                        const l = await FinancePostingEngine.resolveLedger(tx, 'PURCHASE', r.role);
                        entries.push({ ledgerId: l.id, side, amount: absAmount, description: `Access Import: ${r.role}` });
                    }
                }

                const supplierLedger = await FinancePostingEngine.resolvePartyLedger(tx, supplier.name, 'Sundry Creditors');
                entries.push({ ledgerId: supplierLedger.id, side: 'CREDIT', amount: finalGrandTotal, description: `Access Import Invoice #${ref}` });

                await VoucherPostingService.postVoucher(tx, {
                    type: 'PURCHASE', date: purchase.purchaseDate, reference: ref, branchId: bId, userId: user?.id || 1
                }, entries);

                syncCount++;
            });
        }

        // Update history on success
        if (historyId) {
            await prisma.syncHistory.update({
                where: { id: historyId },
                data: {
                    status: 'SUCCESS',
                    message: `Imported ${syncCount} purchases successfully.`,
                    recordsProcessed: syncCount
                }
            });
        }

        res.json({ status: 'success', message: `Imported ${syncCount} purchases with comprehensive mapping and parent-child linking.`, count: syncCount });

    } catch (error) {
        console.error('Finalize Sync Error:', error);

        // Update history on error
        if (historyId) {
            await prisma.syncHistory.update({
                where: { id: historyId },
                data: {
                    status: 'ERROR',
                    message: error.message
                }
            });
        }

        res.status(500).json({ status: 'error', message: error.message });
    }
};

exports.syncBarcodeStock = async (req, res) => {
    let historyId = null;
    const { dbPath, password, branchId, parentTable, childTable, configId } = req.body;

    try {
        const user = req.user;

        if (!dbPath || !password || !branchId) {
            return res.status(400).json({ message: 'Missing required parameters' });
        }

        const bId = parseInt(branchId);

        // Create initial history entry
        const historyEntry = await prisma.syncHistory.create({
            data: {
                configId: configId ? parseInt(configId) : null,
                type: 'SKU_STOCK',
                status: 'IN_PROGRESS',
                message: 'Starting SKU stock synchronization...',
                recordsProcessed: 0
            }
        });
        historyId = historyEntry.id;

        const pTable = parentTable || 'Barcodestock';
        const cTables = Array.isArray(childTable) ? childTable : [childTable || 'Barcodestonedetails'];

        // Fetch Barcodestock
        const barcodeStockResult = await runPythonScript([
            '--path', `"${dbPath}"`,
            '--password', `"${password}"`,
            '--action', 'fetch',
            '--table', `"${pTable}"`,
            '--limit', '5000'
        ]);

        if (barcodeStockResult.status === 'error') throw new Error(barcodeStockResult.message);

        const childDataMap = {};
        for (const tName of cTables) {
            if (!tName) continue;
            const res = await runPythonScript([
                '--path', `"${dbPath}"`,
                '--password', `"${password}"`,
                '--action', 'fetch',
                '--table', `"${tName}"`,
                '--limit', '5000'
            ]);
            if (res.status === 'error') throw new Error(`Failed to fetch ${tName}: ${res.message}`);
            childDataMap[tName] = res.data;
        }

        const accessBarcodes = barcodeStockResult.data;

        // Aggregate all stone/supporting records

        const accessStones = [];
        for (const tName of cTables) {
            if (childDataMap[tName]) {
                accessStones.push(...childDataMap[tName]);
            }
        }

        // --- DELETE EXISTING DATA START ---
        logDebug(`[Sync-Barcode] Starting deletion for branch ${bId}`);
        try {
            await prisma.$transaction(async (tx) => {
                // Find barcodes to get IDs first (needed for StockLedger if no direct link, but StockLedger has barcodeNo)
                // But StockLedger does NOT have branchId. It links to BarcodeMaster.
                // BarcodeMaster does NOT have branchId directly, it links to Product or Purchase.
                // We must find barcodes via Product link to branch.

                const barcodesToDelete = await tx.barcodeMaster.findMany({
                    where: { product: { branchId: bId } },
                    select: { id: true, barcodeNo: true }
                });

                if (barcodesToDelete.length > 0) {
                    const ids = barcodesToDelete.map(b => b.id);
                    const nos = barcodesToDelete.map(b => b.barcodeNo);

                    // 1. Delete StockLedger
                    await tx.stockLedger.deleteMany({
                        where: { barcodeNo: { in: nos } }
                    });

                    // 2. Delete BarcodeStones (Cascade should handle this but explicit is safer if no cascade)
                    await tx.barcodeStone.deleteMany({
                        where: { barcodeId: { in: ids } }
                    });

                    // 3. Delete BarcodeMaster
                    await tx.barcodeMaster.deleteMany({
                        where: { id: { in: ids } }
                    });
                }
            }, { timeout: 20000 });
            logDebug(`[Sync-Barcode] Deletion successful`);
        } catch (delErr) {
            logDebug(`[Sync-Barcode] Deletion failed: ${delErr.message}`);
            logDebug(delErr.stack);
            throw new Error(`Failed to clear existing stock: ${delErr.message}`);
        }
        // --- DELETE EXISTING DATA END ---


        let syncCount = 0;
        let failCount = 0;

        for (const ab of accessBarcodes) {
            if (!ab.BARCODE) continue;

            try {
                const existingBarcode = await prisma.barcodeMaster.findUnique({
                    where: { barcodeNo: ab.BARCODE }
                });

                if (existingBarcode) continue;

                await prisma.$transaction(async (tx) => {
                    // Resolve Product
                    let product = await tx.product.findFirst({
                        where: { name: ab.Product, branchId: bId }
                    });

                    if (!product) {
                        product = await tx.product.create({
                            data: {
                                name: ab.Product,
                                price: parseFloat(ab.RATE || 0),
                                taxRate: parseFloat(ab.Gstpercentage || 0.03) * 100,
                                hsnCode: ab.HSNcode,
                                purity: ab.Purity?.toString(),
                                branchId: bId
                            }
                        });
                    }

                    let purchaseId = null;
                    if (ab.Purchasenumber) {
                        const purchase = await tx.purchase.findFirst({
                            where: { invoiceNumber: ab.Purchasenumber, branchId: bId }
                        });
                        purchaseId = purchase?.id;
                    }

                    // Resolve Category if present in Access data
                    let categoryId = product.categoryId;
                    const catName = ab.Categoryname || ab.Subcategory || ab.Group;
                    if (catName) {
                        let category = await tx.category.findFirst({
                            where: { name: { equals: catName, mode: 'insensitive' } }
                        });
                        if (!category) {
                            category = await tx.category.create({ data: { name: catName } });
                        }
                        categoryId = category.id;

                        // Update product with category if not already set
                        if (product.categoryId !== categoryId) {
                            await tx.product.update({
                                where: { id: product.id },
                                data: { categoryId: categoryId }
                            });
                        }
                    }

                    const barcode = await tx.barcodeMaster.create({
                        data: {
                            barcodeNo: ab.BARCODE,
                            productId: product.id,
                            purchaseId: purchaseId,
                            grossWeight: parseFloat(ab.Grossweight || 0),
                            netWeight: parseFloat(ab.Netweight || 0),
                            stoneWeight: parseFloat(ab.Stoneweight || 0),
                            touch: parseFloat(ab.Purchasetouch || ab.Touch || 0) || null,
                            purity: ab.Purity?.toString() || ab.Puritycode?.toString(),
                            huid: ab.Huid || ab.HUID,
                            designCode: ab.Designid || ab.DESIGNID || ab.Designcode || ab.Designno,
                            touchCode: ab.Touchcode,
                            purchaseCost: parseFloat(ab.PURCHASECOST || 0) || null,
                            stoneCharge: parseFloat(ab.Stonecharge || 0),
                            status: ab.Sold === 'Y' ? 'Sold' : 'Approved',
                            createdById: user?.id || 1,
                            branchId: bId // Scoped to Branch
                        }
                    });

                    // Create BarcodeStones
                    const myStones = accessStones.filter(s => s.Barcode === ab.BARCODE);
                    for (const s of myStones) {
                        if (!s.Stonetype) continue;

                        let stoneMaster = await tx.stoneMaster.findFirst({
                            where: { name: s.Stonetype }
                        });

                        if (!stoneMaster) {
                            stoneMaster = await tx.stoneMaster.create({
                                data: { name: s.Stonetype }
                            });
                        }

                        const sw = parseFloat(s.Stonecaratweight || 0);
                        const sr = parseFloat(s.Stonecaratrate || 0);

                        await tx.barcodeStone.create({
                            data: {
                                barcodeId: barcode.id,
                                stoneId: stoneMaster.id,
                                pieces: parseInt(s.Stoneqty || 0),
                                weight: sw,
                                rate: sr,
                                amount: sw * sr
                            }
                        });
                    }

                    // Create StockLedger entry
                    await tx.stockLedger.create({
                        data: {
                            barcodeId: barcode.id, // Use ID relation
                            inwardWt: barcode.netWeight,
                            outwardWt: 0,
                            balanceWt: barcode.netWeight
                        }
                    });

                    // Update ProductStock (Inventory)
                    await tx.productStock.upsert({
                        where: { branchId_productId: { branchId: bId, productId: product.id } },
                        update: { quantity: { increment: 1 } },
                        create: { branchId: bId, productId: product.id, quantity: 1 }
                    });
                });
                syncCount++;
            } catch (err) {
                console.error(`Failed to sync barcode ${ab.BARCODE}:`, err.message);
                failCount++;
            }
        }

        // Update history on success
        if (historyId) {
            await prisma.syncHistory.update({
                where: { id: historyId },
                data: {
                    status: 'SUCCESS',
                    message: `Processed SKU sync. Success: ${syncCount}, Failed: ${failCount}`,
                    recordsProcessed: syncCount
                }
            });
        }

        res.json({ status: 'success', message: `Processed SKU stock. Success: ${syncCount}, Failed: ${failCount}`, count: syncCount, failures: failCount });

    } catch (error) {
        console.error('SKU Stock Sync Error:', error);

        // Update history on error
        if (historyId) {
            await prisma.syncHistory.update({
                where: { id: historyId },
                data: {
                    status: 'ERROR',
                    message: error.message
                }
            });
        }

        res.status(500).json({ status: 'error', message: error.message });
    }
};




exports.syncSales = async (req, res) => {
    let historyId = null;
    const { dbPath, password, branchId, parentTable, childTable, configId } = req.body;

    try {
        const user = req.user;

        if (!dbPath || !password || !branchId) {
            return res.status(400).json({ message: 'Missing required parameters' });
        }

        const bId = parseInt(branchId);

        // Create initial history entry
        const historyEntry = await prisma.syncHistory.create({
            data: {
                configId: configId ? parseInt(configId) : null,
                type: 'SALES',
                status: 'IN_PROGRESS',
                message: 'Starting Sales synchronization...',
                recordsProcessed: 0
            }
        });
        historyId = historyEntry.id;

        const pTable = parentTable || 'Sales';
        const cTables = Array.isArray(childTable) ? childTable : [childTable || 'Saledetails'];

        logDebug(`[Sync-Sales] Fetching data from Access...`);
        const salesResult = await runPythonScript([
            '--path', `"${dbPath}"`,
            '--password', `"${password}"`,
            '--action', 'fetch',
            '--table', `"${pTable}"`,
            '--limit', '1000'
        ]);

        if (salesResult.status === 'error') throw new Error(salesResult.message);

        const childDataMap = {};
        for (const tName of cTables) {
            if (!tName) continue;
            const res = await runPythonScript([
                '--path', `"${dbPath}"`,
                '--password', `"${password}"`,
                '--action', 'fetch',
                '--table', `"${tName}"`,
                '--limit', '5000'
            ]);
            if (res.status === 'error') throw new Error(`Failed to fetch ${tName}: ${res.message}`);
            childDataMap[tName] = res.data;
        }

        const accessSales = salesResult.data;

        const accessDetails = [];
        for (const tName of cTables) {
            if (childDataMap[tName]) accessDetails.push(...childDataMap[tName]);
        }

        // --- DELETE EXISTING DATA START ---
        logDebug(`[Sync-Sales] Starting deletion for branch ${bId}`);
        try {
            await prisma.$transaction(async (tx) => {
                // Determine Sales to delete
                const invoiceNumbers = accessSales.map(s => s.Invoicenumber).filter(Boolean);

                // Find IDs of sales to be deleted for this branch (can also just delete all for branch if that's the policy)
                // Policy: Delete ALL sales for this branch to ensure clean slate, as per request

                // 1. Delete Payments linked to Sales of this branch
                await tx.payment.deleteMany({
                    where: { sale: { branchId: bId } }
                });

                // 2. Delete SaleItems
                await tx.saleItem.deleteMany({
                    where: { sale: { branchId: bId } }
                });

                // 3. Delete Sales
                await tx.sale.deleteMany({
                    where: { branchId: bId }
                });
            }, { timeout: 20000 });
            logDebug(`[Sync-Sales] Deletion successful`);
        } catch (delErr) {
            logDebug(`[Sync-Sales] Deletion failed: ${delErr.message}`);
            throw new Error(`Failed to clear existing sales: ${delErr.message}`);
        }
        // --- DELETE EXISTING DATA END ---


        let syncCount = 0;
        for (const as of accessSales) {
            if (!as.Invoicenumber) continue;

            try {
                await prisma.$transaction(async (tx) => {
                    // 1. Resolve Customer (Professional Handling)
                    let customer = await tx.customer.findFirst({ where: { name: as.Customername } });
                    const custData = {
                        name: as.Customername,
                        phone: as.Phonenumber,
                        address: `${as.Address1 || ''} ${as.Address2 || ''}`.trim(),
                        city: as.City,
                        state: as.State || 'KERALA',
                        gstin: as.Gstno || as.GSTNO,
                        pincode: as.Pincode,
                        branchId: bId
                    };

                    if (!customer) {
                        customer = await tx.customer.create({ data: custData });
                    } else {
                        // Optional: Update existing customer details if changed?
                        // For now we trust existing, or could update:
                        // await tx.customer.update({ where: { id: customer.id }, data: custData });
                    }

                    // 2. Process Line Items
                    const myDetails = accessDetails.filter(d => d.Salesno === as.Salesno);
                    const itemsToCreate = [];

                    let totals = {
                        taxable: 0,
                        cgst: 0,
                        sgst: 0,
                        igst: 0,
                        cess: 0,
                        grossWt: 0,
                        netWt: 0,
                        stoneWt: 0,
                        otherCharges: 0,
                        discount: 0
                    };

                    for (const ad of myDetails) {
                        let product = await tx.product.findFirst({
                            where: { name: ad.Product, branchId: bId }
                        });

                        // If product doesn't exist, create it (fallback)
                        if (!product) {
                            product = await tx.product.create({
                                data: {
                                    name: ad.Product,
                                    price: parseFloat(ad.Rate || 0),
                                    taxRate: parseFloat(ad.Gstpercentage || 3), // Store as percentage e.g. 3
                                    branchId: bId
                                }
                            });
                        }

                        const qty = parseInt(ad.Quantity || 0);
                        const rate = parseFloat(ad.Rate || 0);
                        const taxable = parseFloat(ad.Amount || 0);

                        // Parse Tax
                        // Assuming Access gives total tax amount, we need to split if not provided
                        const taxAmt = parseFloat(ad.Gstamount || 0);
                        const gstPercent = parseFloat(ad.Gstpercentage || 3); // e.g. 3 or 0.03? usually 3 in source

                        let cgst = 0, sgst = 0, igst = 0;
                        const isInterState = (as.State && as.State.toUpperCase() !== 'KERALA');

                        if (isInterState) {
                            igst = taxAmt;
                        } else {
                            cgst = taxAmt / 2;
                            sgst = taxAmt / 2;
                        }

                        // Weights
                        const gw = parseFloat(ad.Grossweight || 0);
                        const nw = parseFloat(ad.Netweight || 0);
                        const sw = parseFloat(ad.Stoneweight || 0); // Assuming column name

                        // Accumulate Totals
                        totals.taxable += taxable;
                        totals.cgst += cgst;
                        totals.sgst += sgst;
                        totals.igst += igst;
                        totals.grossWt += gw;
                        totals.netWt += nw;
                        totals.stoneWt += sw;

                        itemsToCreate.push({
                            productId: product.id,
                            quantity: qty,
                            unitPrice: rate,
                            total: taxable + taxAmt,
                            taxAmount: taxAmt,
                            taxRate: gstPercent,
                            grossWeight: gw,
                            netWeight: nw,
                            stoneWeight: sw,
                            purity: product.purity // Copy purity from product
                        });

                        // Update Stock
                        await tx.productStock.upsert({
                            where: { branchId_productId: { branchId: bId, productId: product.id } },
                            update: { quantity: { decrement: qty } },
                            create: { branchId: bId, productId: product.id, quantity: -qty }
                        });
                    }

                    // 3. Calculate Bill Header Totals
                    const subTotal = parseFloat(totals.taxable.toFixed(2));
                    const totalTax = parseFloat((totals.cgst + totals.sgst + totals.igst).toFixed(2));

                    // Handle Round Off and Grand Total
                    // If Access provides GrandTotal, use it and calculate roundoff
                    const accessGrandTotal = parseFloat(as.Grandtotal || as.Billamount || 0);
                    const calculatedTotal = subTotal + totalTax;

                    let roundOff = 0;
                    let finalGrand = calculatedTotal;

                    if (accessGrandTotal > 0) {
                        finalGrand = accessGrandTotal;
                        roundOff = parseFloat((accessGrandTotal - calculatedTotal).toFixed(2));
                    }

                    // 4. Create Sale Record
                    const newSale = await tx.sale.create({
                        data: {
                            invoiceNumber: as.Invoicenumber,
                            customerId: customer.id,
                            saleDate: as.Saledate ? new Date(as.Saledate) : new Date(),
                            branchId: bId,

                            // Financials
                            subTotal: subTotal,
                            taxAmount: totalTax, // Total Tax

                            // Detailed Breakdown
                            taxableAmount: subTotal,
                            cgstAmount: parseFloat(totals.cgst.toFixed(2)),
                            sgstAmount: parseFloat(totals.sgst.toFixed(2)),
                            igstAmount: parseFloat(totals.igst.toFixed(2)),

                            grossWeight: parseFloat(totals.grossWt.toFixed(3)),
                            netWeight: parseFloat(totals.netWt.toFixed(3)),
                            stoneWeight: parseFloat(totals.stoneWt.toFixed(3)),

                            roundOffAmount: roundOff,
                            totalAmount: finalGrand,

                            status: 'completed',
                            paidAmount: finalGrand, // Assuming full payment for migrated data
                            balanceAmount: 0,
                            items: { create: itemsToCreate }
                        }
                    });

                    // 5. Create Payments (Split Logic)
                    // Check if Access has specific columns for payment modes
                    const cashAmt = parseFloat(as.Cashamount || 0);
                    const cardAmt = parseFloat(as.Cardamount || 0);
                    const upiAmt = parseFloat(as.Upiamount || 0);
                    const bankAmt = parseFloat(as.Bankamount || 0) + cardAmt + upiAmt; // Grouping bank types if needed

                    // If no breakdown, assume Cash (or determine from total)
                    if (cashAmt === 0 && cardAmt === 0 && upiAmt === 0) {
                        // Default to Cash
                        await tx.payment.create({
                            data: {
                                type: 'INCOME',
                                amount: finalGrand,
                                mode: 'CASH',
                                paymentDate: newSale.saleDate,
                                saleId: newSale.id,
                                customerId: customer.id,
                                description: 'Synced Payment'
                            }
                        });
                    } else {
                        // Split Payments
                        if (cashAmt > 0) {
                            await tx.payment.create({
                                data: {
                                    type: 'INCOME', amount: cashAmt, mode: 'CASH',
                                    paymentDate: newSale.saleDate, saleId: newSale.id, customerId: customer.id
                                }
                            });
                        }
                        if (cardAmt > 0) {
                            await tx.payment.create({
                                data: {
                                    type: 'INCOME', amount: cardAmt, mode: 'CARD',
                                    paymentDate: newSale.saleDate, saleId: newSale.id, customerId: customer.id
                                }
                            });
                        }
                        if (upiAmt > 0) {
                            await tx.payment.create({
                                data: {
                                    type: 'INCOME', amount: upiAmt, mode: 'UPI',
                                    paymentDate: newSale.saleDate, saleId: newSale.id, customerId: customer.id
                                }
                            });
                        }
                    }

                    // 6. Financial Posting (Professional Engine)
                    const entries = [];
                    const ref = as.Invoicenumber || `SAL-${as.Salesno}`;
                    const desc = `Sale Invoice #${ref}`;

                    // CREDIT Sales, Output Taxes, Round Off (if positive)

                    // Sales Account (Taxable Value)
                    const salesLedger = await FinancePostingEngine.resolveLedger(tx, 'SALES', 'SALES_ACCOUNT');
                    entries.push({ ledgerId: salesLedger.id, side: 'CREDIT', amount: subTotal, description: desc });

                    // Output Taxes
                    if (totals.cgst > 0) {
                        const l = await FinancePostingEngine.resolveLedger(tx, 'SALES', 'OUTPUT_CGST');
                        entries.push({ ledgerId: l.id, side: 'CREDIT', amount: parseFloat(totals.cgst.toFixed(2)), description: 'Output CGST' });
                    }
                    if (totals.sgst > 0) {
                        const l = await FinancePostingEngine.resolveLedger(tx, 'SALES', 'OUTPUT_SGST');
                        entries.push({ ledgerId: l.id, side: 'CREDIT', amount: parseFloat(totals.sgst.toFixed(2)), description: 'Output SGST' });
                    }
                    if (totals.igst > 0) {
                        const l = await FinancePostingEngine.resolveLedger(tx, 'SALES', 'OUTPUT_IGST');
                        entries.push({ ledgerId: l.id, side: 'CREDIT', amount: parseFloat(totals.igst.toFixed(2)), description: 'Output IGST' });
                    }

                    // Round Off (Credit if Gain, Debit if Loss)
                    if (roundOff !== 0) {
                        const l = await FinancePostingEngine.resolveLedger(tx, 'SALES', 'ROUND_OFF');
                        if (roundOff > 0) {
                            entries.push({ ledgerId: l.id, side: 'CREDIT', amount: roundOff, description: 'Round Off Gain' });
                        } else {
                            entries.push({ ledgerId: l.id, side: 'DEBIT', amount: Math.abs(roundOff), description: 'Round Off Loss' });
                        }
                    }

                    // DEBIT Cash/Bank/Party
                    // If fully paid, debit Cash/Bank directly? 
                    // ERP Standard: Debit Party (Debtors) -> Credit Sales. Then Credit Party -> Debit Cash.
                    // This maintains Customer Ledger Balance history.

                    // 6a. Invoice Posting (Party -> Sales)
                    const customerLedger = await FinancePostingEngine.resolvePartyLedger(tx, customer.name, 'Sundry Debtors');
                    entries.push({ ledgerId: customerLedger.id, side: 'DEBIT', amount: finalGrand, description: desc });

                    await VoucherPostingService.postVoucher(tx, {
                        type: 'SALES', date: newSale.saleDate, reference: ref, branchId: bId, userId: user?.id || 1
                    }, entries);

                    // 6b. Receipt Posting (Cash -> Party)
                    // If paid, create Receipt Voucher
                    if (cashAmt > 0) {
                        const cashLedger = await FinancePostingEngine.resolveLedger(tx, 'RECEIPT', 'CASH_IN_HAND');
                        await VoucherPostingService.postVoucher(tx, {
                            type: 'RECEIPT', date: newSale.saleDate, reference: `${ref}-RCPT-CASH`, branchId: bId, userId: user?.id || 1
                        }, [
                            { ledgerId: cashLedger.id, side: 'DEBIT', amount: cashAmt, description: `Receipt from ${customer.name}` },
                            { ledgerId: customerLedger.id, side: 'CREDIT', amount: cashAmt, description: 'Cash Payment' }
                        ]);
                    }
                    if (cardAmt > 0) {
                        const bankLedger = await FinancePostingEngine.resolveLedger(tx, 'RECEIPT', 'BANK_ACCOUNT');
                        await VoucherPostingService.postVoucher(tx, {
                            type: 'RECEIPT', date: newSale.saleDate, reference: `${ref}-RCPT-CARD`, branchId: bId, userId: user?.id || 1
                        }, [
                            { ledgerId: bankLedger.id, side: 'DEBIT', amount: cardAmt, description: `Card Receipt from ${customer.name}` },
                            { ledgerId: customerLedger.id, side: 'CREDIT', amount: cardAmt, description: 'Card Payment' }
                        ]);
                    }
                    // If mixed/no breakdown but paid, map remainder to Cash? 
                    // Logic above handles specific columns. If fallback to "total", we did default Cash.

                    if (cashAmt === 0 && cardAmt === 0 && upiAmt === 0) {
                        const cashLedger = await FinancePostingEngine.resolveLedger(tx, 'RECEIPT', 'CASH_IN_HAND');
                        await VoucherPostingService.postVoucher(tx, {
                            type: 'RECEIPT', date: newSale.saleDate, reference: `${ref}-RCPT`, branchId: bId, userId: user?.id || 1
                        }, [
                            { ledgerId: cashLedger.id, side: 'DEBIT', amount: finalGrand, description: `Receipt from ${customer.name}` },
                            { ledgerId: customerLedger.id, side: 'CREDIT', amount: finalGrand, description: 'Full Payment' }
                        ]);
                    }

                    syncCount++;
                });
            } catch (err) {
                console.error(`Sale Sync Error [${as.Invoicenumber}]:`, err.message);
            }
        }

        res.json({ status: 'success', message: `Imported ${syncCount} sales invoices.`, count: syncCount });
    } catch (error) {
        res.status(500).json({ status: 'error', message: error.message });
    }
};

exports.syncCustomers = async (req, res) => {
    try {
        const { dbPath, password, branchId, parentTable } = req.body;
        if (!dbPath || !password || !branchId) return res.status(400).json({ message: 'Missing params' });

        const result = await runPythonScript([
            '--path', `"${dbPath}"`, '--password', `"${password}"`,
            '--action', 'fetch', '--table', `"${parentTable || 'Customer'}"`, '--limit', '2000'
        ]);


        if (result.status === 'error') throw new Error(result.message);

        // --- DELETE EXISTING DATA START ---
        // Note: Deleting Customers might fail if they are linked to other records not cleared (e.g. Orders, Quotations).
        logDebug(`[Sync-Customer] Clearing existing Customers for branch ${branchId}...`);
        try {
            await prisma.customer.deleteMany({
                where: { branchId: parseInt(branchId) }
            });
            logDebug(`[Sync-Customer] Cleared existing Customers.`);
        } catch (e) {
            logDebug(`[Sync-Customer] Warning: Could not clear customers. Proceeding with upsert/check. Error: ${e.message}`);
        }
        // --- DELETE EXISTING DATA END ---


        let count = 0;
        for (const c of result.data) {
            if (!c.Customername) continue;
            const existing = await prisma.customer.findFirst({ where: { name: c.Customername } });
            if (existing) continue;

            await prisma.customer.create({
                data: {
                    name: c.Customername,
                    phone: c.Phonenumber,
                    address: c.Address,
                    city: c.City,
                    branchId: parseInt(branchId)
                }
            });
            count++;
        }
        res.json({ status: 'success', message: `Imported ${count} customers.`, count });
    } catch (error) {
        res.status(500).json({ status: 'error', message: error.message });
    }
};

exports.syncCategories = async (req, res) => {
    try {
        const { dbPath, password, parentTable } = req.body;
        const result = await runPythonScript([
            '--path', `"${dbPath}"`, '--password', `"${password}"`,
            '--action', 'fetch', '--table', `"${parentTable || 'Itemmaster'}"`, '--limit', '500'
        ]);

        if (result.status === 'error') throw new Error(result.message);

        let count = 0;
        for (const c of result.data) {
            // Try common field names for category name
            const categoryName = c.Categoryname || c.Itemname || c.Name || c.Item;

            if (!categoryName) continue;

            const existing = await prisma.category.findFirst({
                where: { name: { equals: categoryName, mode: 'insensitive' } }
            });
            if (existing) continue;

            await prisma.category.create({
                data: { name: categoryName }
            });
            count++;
        }
        res.json({ status: 'success', message: `Imported ${count} categories.`, count });
    } catch (error) {
        res.status(500).json({ status: 'error', message: error.message });
    }
};

exports.syncSuppliers = async (req, res) => {
    try {
        const { dbPath, password, parentTable } = req.body;
        const result = await runPythonScript([
            '--path', `"${dbPath}"`, '--password', `"${password}"`,
            '--action', 'fetch', '--table', `"${parentTable || 'Suppliers'}"`, '--limit', '500'
        ]);
        if (result.status === 'error') throw new Error(result.message);

        let count = 0;
        for (const s of result.data) {
            if (!s.Suppliername) continue;
            const existing = await prisma.supplier.findFirst({ where: { name: s.Suppliername } });
            if (existing) continue;

            await prisma.supplier.create({
                data: {
                    name: s.Suppliername,
                    phone: s.Phonenumber,
                    address: s.Address,
                    gstNumber: s.GSTNUMBER
                }
            });
            count++;
        }
        res.json({ status: 'success', message: `Synced ${count} suppliers.`, count });
    } catch (error) {
        res.status(500).json({ status: 'error', message: error.message });
    }
};

exports.syncProducts = async (req, res) => {
    try {
        const { dbPath, password, branchId, parentTable } = req.body;
        const bId = parseInt(branchId);
        const result = await runPythonScript([
            '--path', `"${dbPath}"`, '--password', `"${password}"`,
            '--action', 'fetch', '--table', `"${parentTable || 'Productmaster'}"`, '--limit', '2000'
        ]);

        if (result.status === 'error') throw new Error(result.message);

        // --- DELETE EXISTING DATA START ---
        // Note: Deleting Products might fail if linked to existing transactions.
        logDebug(`[Sync-Product] Clearing existing Products for branch ${bId}...`);
        try {
            // We try to delete only products that don't have constraints? 
            // deleteMany will fail for all if one fails usually? 
            // Actually Prisma deleteMany might fail on FK constraint. 
            // But since we wiped Purchase/Sales/Barcodes above, it might succeed if run in correct order.
            await prisma.product.deleteMany({
                where: { branchId: bId }
            });
            logDebug(`[Sync-Product] Cleared existing Products.`);
        } catch (e) {
            logDebug(`[Sync-Product] Warning: Could not clear products. Check for dependencies. Error: ${e.message}`);
        }
        // --- DELETE EXISTING DATA END ---


        let count = 0;
        for (const p of result.data) {
            if (!p.Productname) continue;
            const existing = await prisma.product.findFirst({ where: { name: p.Productname, branchId: bId } });

            // Resolve Model ID if present
            let productModelId = null;
            if (p.ModelID || p.Model) {
                // Access seems to have ModelID like "NC0000159" but Model column might be empty based on sample data
                // Sample showed: Model: null, ModelID: "NC0000159"
                // However, user asked to link "Model Master" which usually matches 'Modelname' in Modelmaster table.
                // Let's check if there's a match in ProductModel using ModelID or Model name.
                // In Access Modelmaster: ID, Modelname, MC, etc.
                // In Access Productmaster: ModelID, Model, Productname...

                // Strategy: Try to find a ProductModel where name matches p.Model 
                // OR if p.Model is null, maybe try ModelID? 
                // But ModelID "NC0000159" looks like a unique ID for the product row itself, not the Model Master.
                // Let's assume 'Model' column in Productmaster refers to Modelmaster.Modelname.

                const modelName = p.Model;
                if (modelName) {
                    const pModel = await prisma.productModel.findFirst({
                        where: { name: { equals: modelName, mode: 'insensitive' } }
                    });
                    if (pModel) productModelId = pModel.id;
                }
            }

            const productData = {
                name: p.Productname,
                price: parseFloat(p.Rate || 0),
                hsnCode: p.HSNcode,
                branchId: bId,
                productModelId: productModelId
            };

            if (existing) {
                // Optional: Update existing product?
                // await prisma.product.update({ where: { id: existing.id }, data: productData });
            } else {
                await prisma.product.create({
                    data: productData
                });
            }
            count++;
        }
        res.json({ status: 'success', message: `Synced ${count} products.`, count });
    } catch (error) {
        res.status(500).json({ status: 'error', message: error.message });
    }
};

exports.syncProductModels = async (req, res) => {
    let historyId = null;
    const { dbPath, password, branchId, parentTable, childTable, configId } = req.body;

    try {
        if (!dbPath || !password) {
            return res.status(400).json({ message: 'Missing required parameters' });
        }

        // Create initial history entry
        const historyEntry = await prisma.syncHistory.create({
            data: {
                configId: configId ? parseInt(configId) : null,
                type: 'MODEL',
                status: 'IN_PROGRESS',
                message: 'Starting Model synchronization...',
                recordsProcessed: 0
            }
        });
        historyId = historyEntry.id;

        const pTable = parentTable || 'Modelmaster';

        // Fetch Modelmaster
        const modelResult = await runPythonScript([
            '--path', `"${dbPath}"`,
            '--password', `"${password}"`,
            '--action', 'fetch',
            '--table', `"${pTable}"`,
            '--limit', '5000'
        ]);

        if (modelResult.status === 'error') throw new Error(modelResult.message);
        const accessModels = modelResult.data;

        let syncCount = 0;
        let failCount = 0;

        for (const am of accessModels) {
            if (!am.Modelname) continue;

            try {
                await prisma.$transaction(async (tx) => {
                    // Resolve Category
                    let categoryId = null;
                    // Access 'Item' field maps to Category (e.g. GOLD, DIAMOND)
                    const catName = am.Item || 'Uncategorized';
                    if (catName) {
                        let category = await tx.category.findFirst({
                            where: { name: { equals: catName, mode: 'insensitive' } }
                        });
                        if (!category) {
                            category = await tx.category.create({ data: { name: catName } });
                        }
                        categoryId = category.id;
                    }

                    // Upsert ProductModel
                    // Using Modelname + Category as unique constraint logic since Name is not unique in schema
                    const existingModel = await tx.productModel.findFirst({
                        where: {
                            name: am.Modelname,
                            categoryId: categoryId
                        }
                    });

                    const modelData = {
                        name: am.Modelname,
                        touchPercent: parseFloat(am.MC || 0),
                        touchCode: am.Touchcode,
                        categoryId: categoryId,
                        isActive: am.Active !== false
                    };

                    if (existingModel) {
                        await tx.productModel.update({
                            where: { id: existingModel.id },
                            data: modelData
                        });
                    } else {
                        await tx.productModel.create({
                            data: modelData
                        });
                    }
                });
                syncCount++;
            } catch (err) {
                console.error(`Failed to sync model ${am.Modelname}:`, err.message);
                failCount++;
            }
        }

        // Update history on success
        if (historyId) {
            await prisma.syncHistory.update({
                where: { id: historyId },
                data: {
                    status: 'SUCCESS',
                    message: `Processed Model sync. Success: ${syncCount}, Failed: ${failCount}`,
                    recordsProcessed: syncCount
                }
            });
        }

        res.json({ status: 'success', message: `Processed Models. Success: ${syncCount}, Failed: ${failCount}`, count: syncCount, failures: failCount });

    } catch (error) {
        console.error('Model Sync Error:', error);

        // Update history on error
        if (historyId) {
            await prisma.syncHistory.update({
                where: { id: historyId },
                data: {
                    status: 'ERROR',
                    message: error.message
                }
            });
        }

        res.status(500).json({ status: 'error', message: error.message });
    }
};
