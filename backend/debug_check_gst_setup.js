const prisma = require('./utils/prismaClient');

async function check() {
    console.log('--- LEDGERS (GST/TAX) ---');
    const ledgers = await prisma.ledger.findMany({
        where: {
            OR: [
                { name: { contains: 'GST' } },
                { name: { contains: 'Tax' } },
                { name: { contains: 'Duties' } },
                { group: { name: { contains: 'Duties' } } }
            ]
        },
        include: { group: true }
    });
    console.table(ledgers.map(l => ({ id: l.id, name: l.name, group: l.group.name })));

    console.log('\n--- POSTING RULES ---');
    const rules = await prisma.transactionPosting.findMany({
        include: { ledger: true }
    });
    console.table(rules.map(r => ({
        type: r.transactionType,
        role: r.role,
        ledger: r.ledger?.name
    })));

    console.log('\n--- RECENT PURCHASES (Last 3) ---');
    const purchases = await prisma.purchase.findMany({
        take: 3,
        orderBy: { createdAt: 'desc' },
        include: { supplier: true }
    });

    for (const p of purchases) {
        console.log(`\nPurchase #${p.id} | Supplier: ${p.supplier.name} (${p.supplier.state}) | Tax: ${p.taxAmount}`);
        const ref = p.invoiceNumber || `PUR-${p.id}`;
        const voucher = await prisma.voucher.findFirst({
            where: { reference: ref },
            include: { entries: { include: { debitLedger: true, creditLedger: true } } }
        });

        if (voucher) {
            console.log(`Voucher #${voucher.id} (Ref: ${voucher.reference})`);
            voucher.entries.forEach(e => {
                const dName = e.debitLedger ? e.debitLedger.name : 'null';
                const cName = e.creditLedger ? e.creditLedger.name : 'null';
                console.log(`  - Entry #${e.id}: ${dName} (Dr) / ${cName} (Cr) | Amount: ${e.amount} | Desc: ${e.description}`);
            });
        } else {
            console.log('  No Voucher Found');
        }
    }
}

check().catch(console.error).finally(() => prisma.$disconnect());
