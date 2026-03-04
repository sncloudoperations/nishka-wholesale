const prisma = require('../utils/prismaClient');

// In-Memory Cache for company profile
let cachedCompany = null;
let lastCompanyFetch = 0;
const CACHE_TTL = 2 * 60 * 1000; // 2 minutes

// Get Company Profile
exports.getCompanyProfile = async (req, res) => {
  try {
    const now = Date.now();
    if (cachedCompany && (now - lastCompanyFetch < CACHE_TTL)) {
      return res.json(cachedCompany);
    }

    let company = await prisma.companyProfile.findFirst({
      include: { bank: true }
    });

    // If no company profile exists, create a default one
    if (!company) {
      console.log('No company profile found, creating default...');
      company = await prisma.companyProfile.create({
        data: {
          companyName: 'Jewellery Store',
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

    cachedCompany = company;
    lastCompanyFetch = now;
    res.json(company);
  } catch (error) {
    console.error('Company profile fetch error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Update Company Profile
exports.updateCompanyProfile = async (req, res) => {
  const hasSettingsPermission = req.user.role === 'admin' ||
    req.user.allowedModules?.some(m => m.toUpperCase() === 'SETTINGS');

  if (!hasSettingsPermission) {
    return res.status(403).json({ error: 'Only administrators or users with Settings permission can update company profile' });
  }
  console.log('Update Body:', req.body);

  // Extract fields - undefined if not present in JSON/FormData
  const {
    companyName, address, city, state, pincode, phone, email, website, registrationNumber,
    currencyCode, currencySymbol, country, taxSystem, bankId,
    primaryColor, secondaryColor, gradientType, defaultLabelTemplateId,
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
      // Invalidate cache
      cachedCompany = updated;
      lastCompanyFetch = Date.now();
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
      // Invalidate cache
      cachedCompany = newCompany;
      lastCompanyFetch = Date.now();
      res.json(newCompany);
    }
  } catch (error) {
    console.error("Update failed:", error);
    res.status(500).json({ error: error.message });
  }
};

// Get Company Invoice Settings
exports.getInvoiceSettings = async (req, res) => {
  try {
    const company = await prisma.companyProfile.findFirst({
      select: { invoiceSettings: true }
    });
    res.json(company?.invoiceSettings || {});
  } catch (error) {
    console.error('Invoice settings fetch error:', error);
    res.status(500).json({ error: error.message });
  }
};

// exports.performDayClosing has been moved to branchController.js as branch-specific day closing.
