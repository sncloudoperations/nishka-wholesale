const prisma = require('../utils/prismaClient');
const { ensureLedger } = require('../utils/accountingHelper');

// Get all customers
exports.getCustomers = async (req, res) => {
  const isAdmin = req.user.role === 'admin';
  const { branchId, global } = req.query;
  const isGlobal = global === 'true';
  const effectiveBranchId = isAdmin ? branchId : req.user.branchId;

  try {
    // For non-admins, show their branch customers + global customers (branchId: null)
    let where = {};
    if (!isAdmin) {
      where = {
        OR: [
          { branchId: req.user.branchId },
          { branchId: null }
        ]
      };
    } else if (isGlobal) {
      where = {};
    } else if (effectiveBranchId) {
      where = { branchId: parseInt(effectiveBranchId) };
    }

    const customers = await prisma.customer.findMany({
      where,
      orderBy: { name: 'asc' },
      include: {
        branch: {
          select: { name: true }
        },
        accountManager: {
          select: { name: true }
        },
        _count: {
          select: { sales: true, crmVisits: true }
        }
      }
    });
    res.json(customers);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Create customer
exports.createCustomer = async (req, res) => {
  const { name, phone, email, address, branchId, city, state, pincode, gstin, partyType, nationality, community, language, panNumber, birthday, weddingDate, alternatePhone, whatsappNumber, customerType, preferredCategory, PanLink, notes } = req.body;
  try {
    // panNumber is now optional

    const customer = await prisma.customer.create({
      data: {
        name,
        phone,
        email,
        address,
        city,
        state,
        pincode,
        gstin,
        panNumber,
        birthday: birthday ? new Date(birthday) : null,
        weddingDate: weddingDate ? new Date(weddingDate) : null,
        partyType: partyType || 'B2C',
        nationality,
        community,
        language,
        alternatePhone,
        whatsappNumber,
        customerType: customerType || 'regular',
        preferredCategory,
        notes,
        accountManagerId: req.body.accountManagerId ? parseInt(req.body.accountManagerId) : null,
        PanLink,
        branchId: branchId ? parseInt(branchId) : (req.user.branchId || null)
      }
    });

    // --- ACCOUNTING INTEGRATION ---
    try {
      await ensureLedger(prisma, name, 'Sundry Debtors');
    } catch (accErr) {
      console.error("Failed to create customer ledger:", accErr);
    }

    res.status(201).json(customer);
  } catch (err) {
    console.error("Create Customer Error:", err);

    if (err.code === 'P2002') {
      const field = err.meta?.target || '';
      if (field.includes('phone')) {
        return res.status(400).json({ error: "A customer with this phone number already exists." });
      }
      if (field.includes('email')) {
        return res.status(400).json({ error: "A customer with this email already exists." });
      }
      return res.status(400).json({ error: "A customer with these details already exists." });
    }

    res.status(500).json({ error: err.message });
  }
};

// Update customer
exports.updateCustomer = async (req, res) => {
  const { id } = req.params;
  const { name, phone, email, address, branchId, city, state, pincode, gstin, partyType, nationality, community, language, panNumber, birthday, weddingDate, alternatePhone, whatsappNumber, customerType, preferredCategory, PanLink, notes } = req.body;
  try {
    // panNumber is now optional

    const customer = await prisma.customer.update({
      where: { id: parseInt(id) },
      data: {
        name,
        phone,
        email,
        address,
        city,
        state,
        pincode,
        gstin,
        panNumber,
        birthday: birthday ? new Date(birthday) : null,
        weddingDate: weddingDate ? new Date(weddingDate) : null,
        partyType: partyType || 'B2C',
        nationality,
        community,
        language,
        alternatePhone,
        whatsappNumber,
        customerType,
        preferredCategory,
        notes,
        accountManagerId: req.body.accountManagerId ? parseInt(req.body.accountManagerId) : null,
        PanLink,
        branchId: branchId ? parseInt(branchId) : null
      }
    });
    res.json(customer);
  } catch (err) {
    console.error("Update Customer Error:", err);

    if (err.code === 'P2002') {
      const field = err.meta?.target || '';
      if (field.includes('phone')) {
        return res.status(400).json({ error: "A customer with this phone number already exists." });
      }
      if (field.includes('email')) {
        return res.status(400).json({ error: "A customer with this email already exists." });
      }
      return res.status(400).json({ error: "A customer with these details already exists." });
    }

    res.status(500).json({ error: err.message });
  }
};

// Delete customer
exports.deleteCustomer = async (req, res) => {
  const { id } = req.params;
  try {
    await prisma.customer.delete({ where: { id: parseInt(id) } });
    res.json({ message: 'Customer deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Get Customer Balance
exports.getCustomerBalance = async (req, res) => {
  const { id } = req.params;
  const { branchId } = req.query;
  try {
    const where = { customerId: parseInt(id) };
    if (branchId) where.branchId = parseInt(branchId);

    const sales = await prisma.sale.findMany({
      where
    });

    // Net Balance = (Sum of Sales Balance) - (Sum of Return Values)
    const totalBalance = sales.reduce((sum, s) => {
      if (s.isReturn) {
        // Returns reduce the balance (Credit to customer)
        return sum - parseFloat(s.totalAmount || 0);
      } else {
        // Outstanding balance from regular sales
        return sum + parseFloat(s.balanceAmount || 0);
      }
    }, 0);

    res.json({ balance: totalBalance });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Get Customer Transaction History
exports.getCustomerTransactions = async (req, res) => {
  const { id } = req.params;
  const customerId = parseInt(id);

  try {
    const [sales, payments, oldGold, advances, schemes] = await Promise.all([
      prisma.sale.findMany({
        where: { customerId },
        orderBy: { saleDate: 'desc' },
        include: { branch: { select: { name: true } } }
      }),
      prisma.payment.findMany({
        where: { customerId },
        orderBy: { paymentDate: 'desc' },
        include: { branch: { select: { name: true } } }
      }),
      prisma.oldGoldPurchase.findMany({
        where: { customerId },
        orderBy: { purchaseDate: 'desc' },
        include: { branch: { select: { name: true } } }
      }),
      prisma.customerAdvance.findMany({
        where: { customerId },
        orderBy: { advanceDate: 'desc' },
        include: { branch: { select: { name: true } } }
      }),
      prisma.schemeRegistration.findMany({
        where: { customerId },
        include: {
          scheme: { select: { name: true } },
          emis: {
            include: { payment: true }
          }
        }
      })
    ]);

    // Normalize transactions
    const transactions = [
      ...sales.map(s => ({
        id: `sale-${s.id}`,
        date: s.saleDate,
        type: s.isReturn ? 'Sales Return' : 'Sale',
        reference: s.invoiceNumber,
        amount: parseFloat(s.totalAmount),
        status: s.status,
        description: s.isReturn ? `Return for ${s.originalInvoice}` : 'Direct Sale',
        branch: s.branch?.name,
        color: s.isReturn ? 'text-red-600' : 'text-slate-900'
      })),
      ...payments.map(p => ({
        id: `pay-${p.id}`,
        date: p.paymentDate,
        type: 'Payment',
        reference: p.reference || `PAY-${p.id}`,
        amount: parseFloat(p.amount),
        status: 'Completed',
        description: `${p.type === 'receipt' ? 'Receipt' : 'Payment'} via ${p.mode}${p.description ? ' - ' + p.description : ''}`,
        branch: p.branch?.name,
        color: 'text-green-600'
      })),
      ...oldGold.map(og => ({
        id: `og-${og.id}`,
        date: og.purchaseDate,
        type: 'Old Gold',
        reference: og.invoiceNumber,
        amount: parseFloat(og.totalAmount),
        status: og.status,
        description: `Old Gold Purchase (${parseFloat(og.pureWeight)}g Pure)`,
        branch: og.branch?.name,
        color: 'text-amber-600'
      })),
      ...advances.map(adv => ({
        id: `adv-${adv.id}`,
        date: adv.advanceDate,
        type: 'Advance Booking',
        reference: adv.advanceNumber,
        amount: parseFloat(adv.advanceAmount),
        status: adv.status,
        description: `Booking for ${parseFloat(adv.bookingWeight)}g`,
        branch: adv.branch?.name,
        color: 'text-blue-600'
      }))
    ];

    // Add Scheme EMIs if they have payments but weren't captured in global payments
    // Actually, payments usually have customerId. But EMIs are specific.
    // Let's just flatten EMIs that might be relevant if they are not already in payments
    schemes.forEach(reg => {
      reg.emis.forEach(emi => {
        if (emi.status === 'PAID' && emi.payment && !payments.find(p => p.id === emi.paymentId)) {
          transactions.push({
            id: `emi-${emi.id}`,
            date: emi.paymentDate,
            type: 'Scheme EMI',
            reference: emi.receiptNumber || `EMI-${emi.emiNumber}`,
            amount: parseFloat(emi.amount),
            status: 'Paid',
            description: `Scheme: ${reg.scheme.name} (Ac: ${reg.accountNumber})`,
            branch: reg.branch?.name,
            color: 'text-purple-600'
          });
        }
      });
    });

    // Sort by date descending
    transactions.sort((a, b) => new Date(b.date) - new Date(a.date));

    res.json(transactions);
  } catch (err) {
    console.error("Get Customer Transactions Error:", err);
    res.status(500).json({ error: err.message });
  }
};
