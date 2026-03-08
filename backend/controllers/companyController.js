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

  // Extract fields - undefined if not present in JSON/FormData
  const {
    companyName, address, city, state, pincode, phone, email, website, registrationNumber,
    currencyCode, currencySymbol, country, taxSystem, bankId,
    primaryColor, secondaryColor, gradientType, defaultLabelTemplateId,
    dailyRate, defaultConv, removeLogo, removeDashboardImage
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
    // 1. Ensure we only have ONE company profile
    const profiles = await prisma.companyProfile.findMany({
      orderBy: { id: 'asc' }
    });

    let mainProfile = profiles[0];

    // If duplicates exist, clean them up (safeguard)
    if (profiles.length > 1) {
      const idsToDelete = profiles.slice(1).map(p => p.id);
      await prisma.companyProfile.deleteMany({
        where: { id: { in: idsToDelete } }
      });
      console.log(`Cleaned up ${idsToDelete.length} duplicate company profiles.`);
    }

    // Dynamically build data object to allow partial updates
    const data = {};

    // String fields - directly assign if defined and not null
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
      data.bankId = (bankId && bankId !== 'null') ? parseInt(bankId) : null;
    }
    if (defaultLabelTemplateId !== undefined) {
      data.defaultLabelTemplateId = (defaultLabelTemplateId && defaultLabelTemplateId !== 'null') ? parseInt(defaultLabelTemplateId) : null;
    }
    if (dailyRate !== undefined) data.dailyRate = parseFloat(dailyRate) || 0;
    if (defaultConv !== undefined) data.defaultConv = parseFloat(defaultConv) || 99.5;

    // Images - ONLY update if value is provided (prevents accidental nulling)
    if (logoUrl) data.logoUrl = logoUrl;
    if (dashboardImageUrl) data.dashboardImageUrl = dashboardImageUrl;

    // Explicit removal flags - The only way to clear an image
    if (removeLogo === 'true' || removeLogo === true) {
      data.logoUrl = null;
    }
    if (removeDashboardImage === 'true' || removeDashboardImage === true) {
      data.dashboardImageUrl = null;
    }

    let result;
    if (mainProfile) {
      result = await prisma.companyProfile.update({
        where: { id: mainProfile.id },
        data,
      });
    } else {
      // Create path if none exists
      if (!data.companyName) data.companyName = 'Jewellery Store';
      result = await prisma.companyProfile.create({
        data,
      });
    }

    // Update Cache
    cachedCompany = result;
    lastCompanyFetch = Date.now();
    res.json(result);
  } catch (error) {
    console.error("Company profile update failed:", error);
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
