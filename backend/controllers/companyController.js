const prisma = require('../utils/prismaClient');

// Get Company Profile
exports.getCompanyProfile = async (req, res) => {
  try {
    let company = await prisma.companyProfile.findFirst({
      include: { bank: true }
    });

    // If no company profile exists, create a default one
    if (!company) {
      console.log('No company profile found, creating default...');
      company = await prisma.companyProfile.create({
        data: {
          companyName: 'Pillow Spot',
          address: '',
          city: '',
          state: '',
          pincode: '',
          phone: '',
          email: '',
          website: '',
          registrationNumber: '',
          logoUrl: '',
          currencyCode: 'INR',
          currencySymbol: '₹',
          country: 'India',
          taxSystem: 'GST',
          showOnlyLogoOnDashboard: true,
        }
      });
      console.log('Default company profile created.');
    }

    res.json(company);
  } catch (error) {
    console.error('Company profile fetch error:', error);
    // console.error(error.stack); // Optional: log stack trace
    res.status(500).json({ error: error.message });
  }
};

// Update Company Profile
exports.updateCompanyProfile = async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Only administrators can update company profile' });
  }
  console.log('Update Body:', req.body);

  // Extract fields - undefined if not present in JSON/FormData
  const {
    companyName, address, city, state, pincode, phone, email, website, registrationNumber,
    currencyCode, currencySymbol, country, taxSystem, bankId,
    primaryColor, secondaryColor, gradientType, billDate, defaultLabelTemplateId,
    dailyRate, defaultConv
  } = req.body;

  let logoUrl = req.body.logoUrl;
  let dashboardImageUrl = req.body.dashboardImageUrl;

  if (req.files) {
    if (req.files['logo']) {
      logoUrl = `/uploads/${req.files['logo'][0].filename}`;
    }
    if (req.files['dashboardImage']) {
      dashboardImageUrl = `/uploads/${req.files['dashboardImage'][0].filename}`;
    }
  }

  try {
    const company = await prisma.companyProfile.findFirst();

    // Dynamically build data object to allow partial updates
    const data = {};

    // String fields - directly assign if defined
    if (companyName !== undefined) data.companyName = companyName;
    if (address !== undefined) data.address = address;
    if (city !== undefined) data.city = city;
    if (state !== undefined) data.state = state;
    if (pincode !== undefined) data.pincode = pincode;
    if (phone !== undefined) data.phone = phone;
    if (email !== undefined) data.email = email;
    if (website !== undefined) data.website = website;
    if (registrationNumber !== undefined) data.registrationNumber = registrationNumber;

    // Theme & Settings
    if (primaryColor) data.primaryColor = primaryColor;
    if (secondaryColor) data.secondaryColor = secondaryColor;
    if (gradientType) data.gradientType = gradientType;
    if (currencyCode !== undefined) data.currencyCode = currencyCode;
    if (currencySymbol !== undefined) data.currencySymbol = currencySymbol;
    if (country !== undefined) data.country = country;
    if (taxSystem !== undefined) data.taxSystem = taxSystem;

    // Date Fields
    if (billDate !== undefined) {
      data.billDate = new Date(billDate);
    }

    // Computed / Boolean fields
    if (req.body.showOnlyLogoOnDashboard !== undefined) {
      data.showOnlyLogoOnDashboard = req.body.showOnlyLogoOnDashboard === 'true' || req.body.showOnlyLogoOnDashboard === true;
    }

    if (bankId !== undefined) {
      data.bankId = bankId ? parseInt(bankId) : null;
    }
    if (defaultLabelTemplateId !== undefined) {
      data.defaultLabelTemplateId = defaultLabelTemplateId ? parseInt(defaultLabelTemplateId) : null;
    }
    if (dailyRate !== undefined) data.dailyRate = parseFloat(dailyRate) || 0;
    if (defaultConv !== undefined) data.defaultConv = parseFloat(defaultConv) || 99.5;

    // Images
    if (logoUrl !== undefined) data.logoUrl = logoUrl;
    if (dashboardImageUrl !== undefined) data.dashboardImageUrl = dashboardImageUrl;

    // Explicit removal flags
    if (req.body.removeDashboardImage === 'true' || req.body.removeDashboardImage === true) {
      data.dashboardImageUrl = null;
    }

    if (company) {
      const updated = await prisma.companyProfile.update({
        where: { id: company.id },
        data,
      });
      res.json(updated);
    } else {
      // Create - requires minimum fields, or defaults will take over if we didn't populate data
      // For safety, if creating, we might need to rely on schema defaults or ensure we have companyName.
      // But getCompanyProfile ensures creation, so we are 99% in 'update'.
      // If we did fell through to create, we might fail validation if companyName missing.
      // Let's assume update path.
      if (!data.companyName) data.companyName = 'New Company'; // Fallback

      const newCompany = await prisma.companyProfile.create({
        data,
      });
      res.json(newCompany);
    }
  } catch (error) {
    console.error("Update failed:", error);
    res.status(500).json({ error: error.message });
  }
};

// Perform Day Closing
exports.performDayClosing = async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Only administrators can perform day closing' });
  }
  try {
    const company = await prisma.companyProfile.findFirst();
    if (!company) {
      return res.status(404).json({ error: 'Company profile not found' });
    }

    const currentBillDate = new Date(company.billDate);
    // Normalize to start of day for comparison
    const startOfDay = new Date(currentBillDate);
    startOfDay.setHours(0, 0, 0, 0);

    // Normalize to end of day
    const endOfDay = new Date(currentBillDate);
    endOfDay.setHours(23, 59, 59, 999);

    console.log(`Checking Day Closing for: ${startOfDay.toISOString()} to ${endOfDay.toISOString()}`);

    // 1. Check for Pending Sales
    const pendingSales = await prisma.sale.count({
      where: {
        saleDate: {
          gte: startOfDay,
          lte: endOfDay
        },
        status: { not: 'completed' }
      }
    });

    if (pendingSales > 0) {
      return res.status(400).json({
        error: 'Day Closing Failed',
        reason: `There are ${pendingSales} pending sales for ${currentBillDate.toDateString()}. Please complete or cancel them.`
      });
    }

    // 2. Check for Pending Purchases
    const pendingPurchases = await prisma.purchase.count({
      where: {
        purchaseDate: {
          gte: startOfDay,
          lte: endOfDay
        },
        status: { not: 'completed' }
      }
    });

    if (pendingPurchases > 0) {
      return res.status(400).json({
        error: 'Day Closing Failed',
        reason: `There are ${pendingPurchases} pending purchases. Please complete them.`
      });
    }

    // 3. Check for Pending Stock Transfers
    const pendingTransfers = await prisma.stockTransfer.count({
      where: {
        transferDate: {
          gte: startOfDay,
          lte: endOfDay
        },
        status: 'PENDING'
      }
    });

    if (pendingTransfers > 0) {
      return res.status(400).json({
        error: 'Day Closing Failed',
        reason: `There are ${pendingTransfers} pending stock transfers given today.`
      });
    }

    // 4. Expire any APPROVED edit requests that were never consumed
    //    (user got approval but didn't complete the edit before day close)
    const expiredCount = await prisma.saleEditRequest.updateMany({
      where: { status: 'APPROVED' },
      data: { status: 'EXPIRED' }
    });
    if (expiredCount.count > 0) {
      console.log(`Day closing: expired ${expiredCount.count} open edit request(s).`);
    }

    // If all checks pass, advance the date
    const nextDate = new Date(currentBillDate);
    nextDate.setDate(nextDate.getDate() + 1);

    await prisma.companyProfile.update({
      where: { id: company.id },
      data: { billDate: nextDate }
    });

    res.json({
      success: true,
      message: 'Day Closed Successfully',
      newDate: nextDate,
      previousDate: currentBillDate,
      expiredEditRequests: expiredCount.count
    });

  } catch (error) {
    console.error("Day closing error:", error);
    res.status(500).json({ error: error.message });
  }
};
