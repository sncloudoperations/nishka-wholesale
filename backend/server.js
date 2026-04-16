const express = require("express");
const cors = require("cors"); // Fully refreshed Prisma Client v2
const dotenv = require("dotenv");
const http = require("http");
const path = require('path');
const { initSocket } = require("./utils/socket");
const { validateEnv } = require('./utils/env');
const authRoutes = require('./routes/authRoutes');
const fs = require('fs');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const compression = require('compression');
const morgan = require('morgan');
const logger = require('./utils/logger');

// 1. Validate Environment on startup
validateEnv();

// Global Exception Handlers to prevent third-party library crashes from killing the server
process.on('uncaughtException', (err) => {
  logger.error('🔥 CRITICAL: Uncaught Exception:', err);
  // In production, we should exit so PM2 can restart the process
  if (process.env.NODE_ENV === 'production') {
    process.exit(1);
  }
});

process.on('unhandledRejection', (reason, promise) => {
  logger.error('🔥 CRITICAL: Unhandled Rejection at promise:', promise, 'reason:', reason);
});

// 2. Ensure Uploads directory and subdirectories exist
const uploadsDir = path.join(__dirname, 'uploads');
const subDirs = ['', 'models', 'chat'];
subDirs.forEach(dir => {
  const fullPath = path.join(uploadsDir, dir);
  if (!fs.existsSync(fullPath)) {
    fs.mkdirSync(fullPath, { recursive: true });
    logger.info(`📁 Created missing directory: ${fullPath}`);
  }
});

const app = express();
const PORT = process.env.PORT || 5000;

// Trust proxy for rate limiter (if behind Nginx/Heroku/etc)
app.set('trust proxy', 1);

// Disable ETags to prevent Axios Network Error on 304 responses with missing CORS headers
app.set('etag', false);

// Standard Security Headers
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" }
}));

// Performance: Compression
app.use(compression());

// 2. CORS Configuration - Apply early to handle all preflight and cached requests
const corsOptions = {
  origin: (origin, callback) => {
    const allowedOrigins = [
      'http://localhost:3000',
      'http://127.0.0.1:3000',
      'http://localhost:3001',
      'http://127.0.0.1:3001',
      'http://localhost:5173', // Vite default
      'http://127.0.0.1:5173',
      process.env.FRONTEND_URL
    ].filter(Boolean);

    if (!origin || allowedOrigins.indexOf(origin) !== -1 || !process.env.FRONTEND_URL || process.env.NODE_ENV !== 'production') {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  optionsSuccessStatus: 200,
  credentials: true,
  exposedHeaders: ["set-cookie"]
};
app.use(cors(corsOptions));

// Logging - Standardize with winston
const stream = {
  write: (message) => logger.info(message.trim()),
};
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev', { stream }));

// Rate Limiting
const limiter = rateLimit({
  windowMs: 5 * 60 * 1000, // 5 minutes
  max: 5000,
  message: {
    success: false,
    message: 'Too many requests from this IP, please try again after 5 minutes',
    retryAfter: '5m'
  },
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
});
app.use('/api/', limiter);

app.use(express.json());

// 3. Portable Uploads Path (ensure it's serving from the right place)
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

const server = http.createServer(app);

// Prevent Node.js from silently dropping idle React/Proxy HTTP connections
server.keepAliveTimeout = 120000; // 120 seconds
server.headersTimeout = 121000; // slightly higher than keepAliveTimeout

initSocket(server);

// Routes
app.get("/", (req, res) => {
  res.send("Standard Wholesale Jewellery ERP API is active.");
});

// 4. Health Check Endpoint
app.get("/api/health", async (req, res) => {
  try {
    const prisma = require('./utils/prismaClient');
    const start = Date.now();
    await prisma.$queryRaw`SELECT 1`;
    const dbLatency = Date.now() - start;

    res.json({
      success: true,
      status: 'healthy',
      timestamp: new Date().toISOString(),
      database: {
        status: 'connected',
        latency: `${dbLatency}ms`
      },
      system: {
        uptime: `${Math.floor(process.uptime())}s`,
        memoryUsage: process.memoryUsage(),
        platform: process.platform
      }
    });
  } catch (error) {
    logger.error('Health check failed:', error);
    res.status(503).json({
      success: false,
      status: 'unhealthy',
      database: 'disconnected',
      error: error.message
    });
  }
});

// Optional: Request logging for Debug Mode
if (process.env.DEBUG === 'true') {
  app.use((req, res, next) => {
    logger.debug(`[DEBUG] ${req.method} ${req.url}`, {
      headers: req.headers,
      query: req.query,
      body: req.method !== 'GET' ? req.body : undefined
    });
    next();
  });
}

app.get('/api/ping', (req, res) => res.json({ message: 'pong', time: new Date() }));

app.use('/api/auth', authRoutes);
app.use('/api/company', require('./routes/companyRoutes'));
app.use('/api/products', require('./routes/productRoutes'));
app.use('/api/purchases', require('./routes/purchaseRoutes'));
app.use('/api/wholesale/purchase-entry', require('./routes/wholesalePurchaseRoutes'));
app.use('/api/wholesale/purchase-return', require('./routes/wholesalePurchaseReturnRoutes'));
app.use('/api/retail/purchase-entry', require('./routes/retailPurchaseRoutes'));
app.use('/api/retail/purchase-return', require('./routes/retailPurchaseReturnRoutes'));
app.use('/api/sales', require('./routes/salesRoutes'));
app.use('/api/sales-returns', require('./routes/salesReturnRoutes'));
app.use('/api/new-pos', require('./routes/newPosRoutes'));
app.use('/api/reports', require('./routes/reportsRoutes'));
app.use('/api/dashboard', require('./routes/dashboardRoutes'));
app.use('/api/users', require('./routes/userRoutes'));
app.use('/api/customers', require('./routes/customerRoutes'));
app.use('/api/suppliers', require('./routes/supplierRoutes'));
app.use('/api/purchase-orders', require('./routes/purchaseOrderRoutes'));
app.use('/api/prns', require('./routes/prnRoutes'));
app.use('/api/accounts', require('./routes/accountsRoutes'));
app.use('/api/branches', require('./routes/branchRoutes'));
app.use('/api/calculation-profiles', require('./routes/calculationProfileRoutes'));
app.use('/api/transfers', require('./routes/stockTransferRoutes'));
app.use('/api/hrms/biometric', require('./routes/biometricRoutes'));
app.use('/api/hrms', require('./routes/hrmsRoutes'));
app.use('/api/crm', require('./routes/crmRoutes'));
app.use('/api/credits', require('./routes/creditRoutes'));
app.use('/api/accounting', require('./routes/accountingRoutes'));
app.use('/api/states', require('./routes/stateRoutes'));
app.use('/api/gst-settings', require('./routes/gstSettingsRoutes'));
app.use('/api/gst', require('./routes/gstRoutes'));
app.use('/api/b2b', require('./routes/b2bRoutes'));
const deliveryChallanRoutes = require('./routes/deliveryChallanRoutes');
const voucherSequenceRoutes = require('./routes/voucherSequenceRoutes');

app.use('/api/delivery-challans', deliveryChallanRoutes);
app.use('/api/voucher-sequences', voucherSequenceRoutes);
app.use('/api/categories', require('./routes/categoryRoutes'));
app.use('/api/banks', require('./routes/bankRoutes'));
app.use('/api/financial-years', require('./routes/financialYearRoutes'));
app.use('/api/quotations', require('./routes/quotationRoutes'));
app.use('/api/reports/gst', require('./routes/gstReportRoutes'));
app.use('/api/whatsapp', require('./routes/whatsappRoutes'));
app.use('/api/terminals', require('./routes/terminalRoutes'));
app.use('/api/accounting/reconciliation', require('./routes/bankReconciliationRoutes'));
app.use('/api/chat', require('./routes/chatRoutes'));
app.use('/api/notifications', require('./routes/notificationRoutes'));
app.use('/api/alerts', require('./routes/notificationRoutes'));
app.use('/api/metal-prices', require('./routes/metalPriceRoutes'));
app.use('/api/model-masters', require('./routes/productModelRoutes'));
app.use('/api/purchase-types', require('./routes/purchaseTypeRoutes'));
app.use('/api/transaction-types', require('./routes/transactionTypeRoutes'));
app.use('/api/old-gold', require('./routes/oldGoldRoutes'));
app.use('/api/old-gold-sale', require('./routes/oldGoldSaleRoutes'));
app.use('/api/stock-approvals', require('./routes/stockApprovalRoutes'));
app.use('/api/approvals', require('./routes/approvalRoutes'));
app.use('/api/barcodes', require('./routes/barcodeRoutes'));
app.use('/api/barcodes', require('./routes/barcodeTagWeightRoutes'));
app.use('/api/label-templates', require('./routes/labelTemplateRoutes'));
app.use('/api/weighing-scale-settings', require('./routes/weighingScaleSettingRoutes'));
app.use('/api/tds', require('./routes/tdsRoutes'));
app.use('/api/brands', require('./routes/brandRoutes'));
app.use('/api/orders', require('./routes/orderRoutes'));
app.use('/api/sub-categories', require('./routes/subCategoryRoutes'));
app.use('/api/stones', require('./routes/stoneRoutes'));
app.use('/api/stone-attributes', require('./routes/stoneAttributeRoutes'));
app.use('/api/other-charges', require('./routes/otherChargeRoutes'));
app.use('/api/access-integration', require('./routes/accessIntegrationRoutes'));
app.use('/api/data', require('./routes/dataRoutes'));
app.use('/api/templates', require('./routes/templateRoutes'));
app.use('/api/notes', require('./routes/noteRoutes'));
app.use('/api/wholesale', require('./routes/wholesaleRoutes'));
app.use('/api/inventory', require('./routes/inventoryRoutes'));
app.use('/api/stock-verification', require('./routes/stockVerificationRoutes'));
app.use('/api/advance-plans', require('./routes/advancePlanRoutes'));
app.use('/api/customer-advances', require('./routes/customerAdvanceRoutes'));
app.use('/api/production', require('./routes/productionRoutes'));
app.use('/api/job-work', require('./routes/jobWorkRoutes'));
app.use('/api/process-types', require('./routes/processTypeRoutes'));
app.use('/api/schemes/master', require('./routes/schemeMasterRoutes'));
app.use('/api/schemes/agreements', require('./routes/schemeAgreementRoutes'));
app.use('/api/schemes/advance-booking', require('./routes/schemeAdvanceBookingRoutes'));
app.use('/api/stock-receipts', require('./routes/stockReceiptRoutes'));
app.use('/api/online-sales', require('./routes/onlineSaleRoutes'));
app.use('/api/online-sale-receive', require('./routes/onlineSaleReceiveRoutes'));
app.use('/api/margin-master', require('./routes/marginMasterRoutes'));
app.use('/api/stone-margin-master', require('./routes/stoneMarginMasterRoutes'));
const customerRepairRoutes = require('./routes/customerRepairRoutes');
app.use('/api/repairs', customerRepairRoutes);
app.use('/api/schemes/registrations', require('./routes/schemeRegistrationRoutes'));
app.use('/api/hallmark', require('./routes/hallmarkRoutes'));
app.use('/api/external-integrations', require('./routes/externalIntegrationRoutes'));
app.use('/api/aml', require('./routes/amlRoutes'));
app.use('/api/ai', require('./routes/aiRoutes'));
app.use('/api/planet', require('./routes/planetRoutes'));
app.use('/api/counters', require('./routes/counterRoutes'));
app.use('/api/import', require('./routes/importRoutes'));

// 5. Global API Error Handler (DevOps Parity Enforced)
app.use((err, req, res, next) => {
  logger.error(`❌ Standard Error Handler: ${req.method} ${req.url}`, err);

  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal Server Error';

  // Specific Error Formatting (Prisma, JWT, etc.)
  if (err.name === 'PrismaClientKnownRequestError') {
    statusCode = 400; // Bad Request for Prisma constraints
    message = 'Database operation failed due to a constraint violation.';
  } else if (err.name === 'TokenExpiredError' || err.name === 'JsonWebTokenError') {
    statusCode = 401; // Unauthorized
    message = 'Invalid or expired authentication token.';
  } else if (statusCode === 500 && process.env.NODE_ENV === 'production') {
    message = 'An unexpected internal error occurred.'; 
  }

  // Always return clean JSON, never HTML stack traces
  res.status(statusCode).json({
    success: false,
    message: message,
    // Only leak stack traces in pure local development
    error: process.env.NODE_ENV === 'development' ? err.message : undefined,
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined
  });
});

// 6. Startup Sequence
async function startServer() {
  try {
    const prisma = require('./utils/prismaClient');
    logger.info("⏳ Validating Database connection...");
    await prisma.$connect();
    logger.info("✅ Database connected successfully.");

    // Biometric Auto-Sync (Every 10 minutes)
    const biometricController = require('./controllers/biometricController');
    setInterval(async () => {
      try {
        console.log('⏰ [Biometric] Starting Auto-Sync...');
        const machines = await prisma.biometricMachine.findMany({
          where: { isActive: true }
        });

        if (machines.length === 0) {
          console.log('ℹ️ [Biometric] No active machines found for sync.');
          return;
        }

        for (const machine of machines) {
          try {
            console.log(`🔄 [Biometric] Syncing logs for ${machine.name} (${machine.ip})...`);
            // Simulate req/res for the controller
            await biometricController.syncLogsFromMachine(
              { params: { id: machine.id } },
              { json: () => { }, status: () => ({ json: () => { } }) }
            );
          } catch (mErr) {
            console.error(`❌ [Biometric] Sync failed for machine ${machine.name}:`, mErr.message);
            // syncLogsFromMachine already updates isOnline: false on connection error
          }
        }
        console.log('✅ [Biometric] Auto-Sync cycle completed.');
      } catch (error) {
        console.error('❌ [Biometric] Auto-Sync Global Error:', error);
      }
    }, 10 * 60 * 1000); // Corrected to 10 minutes for production stability

    server.listen(PORT, '0.0.0.0', () => {
      logger.info(`🚀 Server running on port ${PORT}`);
      logger.info(`📡 Environment: ${process.env.NODE_ENV || 'development'}`);
    });
  } catch (error) {
    logger.error("❌ Critical: Could not connect to the database. Server shutting down.", error);
    process.exit(1);
  }
}

startServer();
