
import {
  FiHome, FiUsers, FiBox, FiShoppingBag, FiTruck, FiBarChart2, FiSettings, FiGrid,
  FiDollarSign, FiBook, FiPackage, FiBriefcase, FiCheckCircle, FiLayers, FiCreditCard, FiClock,
  FiDatabase, FiTarget, FiShoppingCart, FiUsers as FiUserGroup, FiArchive, FiFileText,
  FiPieChart, FiClipboard, FiRefreshCw, FiList, FiActivity, FiCalendar, FiArrowDownLeft, FiArrowUpRight, FiKey, FiDroplet,
  FiLock, FiMessageSquare, FiMonitor, FiSearch, FiPercent, FiHexagon, FiTrendingUp, FiTrendingDown, FiServer,
  FiZap, FiTool, FiGift, FiUserPlus, FiUser, FiGlobe, FiBell, FiMapPin, FiAward
} from 'react-icons/fi';
import { TbBarcode, TbReportAnalytics, TbReceipt, TbHammer, TbChartInfographic, TbDiamond } from 'react-icons/tb';

export const MENU_STRUCTURE = [
  {
    title: 'ACCOUNTING',
    icon: FiFileText,
    subGroups: [
      {
        name: 'Vouchers', icon: FiFileText,
        items: [
          { name: 'Advanced Note Console', icon: FiBook, path: '/accounting/vouchers/advanced-notes' },
          { name: 'Contra Entry', icon: FiRefreshCw, path: '/accounting/vouchers/contra' },
          { name: 'Journal Entry', icon: FiFileText, path: '/accounting/vouchers/journal' },
          { name: 'Payment Voucher', icon: FiArrowUpRight, path: '/accounting/vouchers/payment' },
          { name: 'Receipt Voucher', icon: FiArrowDownLeft, path: '/accounting/vouchers/receipt' },
          { name: 'Vendor Invoicing', icon: TbReceipt, path: '/accounting/vouchers/vendor-invoice' },
        ]
      },
      {
        name: 'Reports', icon: FiPieChart,
        items: [
          { name: 'Balance Sheet', icon: FiClipboard, path: '/accounting/reports/balance-sheet' },
          { name: 'Cash Book', icon: FiBook, path: '/accounting/reports/cash-book' },
          { name: 'Day Book', icon: FiCalendar, path: '/accounting/reports/day-book' },
          { name: 'Ledger Report', icon: FiList, path: '/accounting/reports/ledger' },
          { name: 'MIS Report', icon: FiBarChart2, path: '/accounting/reports/mis-report' },
          { name: 'Payables', icon: FiTrendingDown, path: '/accounting/reports/payables' },
          { name: 'Profit & Loss', icon: FiPieChart, path: '/accounting/reports/profit-loss' },
          { name: 'Receivables', icon: FiTrendingUp, path: '/accounting/reports/receivables' },
          { name: 'Trial Balance', icon: FiActivity, path: '/accounting/reports/trial-balance' },
          { name: 'Cash Balance Report', icon: FiDollarSign, path: '/accounting/reports/cash-balance' },
        ]
      },
      {
        name: 'Transactions', icon: FiActivity,
        items: [
          { name: 'Bank Reconciliation', icon: FiCheckCircle, path: '/accounting/bank-reconciliation' },
          { name: 'Bulk Posting Utility', icon: FiRefreshCw, path: '/accounting/bulk-posting' },
          { name: 'Posted Entries', icon: FiList, path: '/accounting/posted-entries' },
        ]
      },
      {
        name: 'Master', icon: FiDatabase,
        items: [
          { name: 'Chart of Accounts', icon: FiLayers, path: '/accounting/chart-of-accounts' },
          { name: 'Finance Ledger Posting Setup', icon: FiSettings, path: '/accounting/posting-setup' },
          { name: 'Financial Year Settings', icon: FiLock, path: '/accounting/financial-year' },
        ]
      }
    ]
  },
  {
    title: 'CRM',
    icon: FiTarget,
    subGroups: [
      {
        name: 'DASHBOARD', icon: FiGrid,
        items: [
          { name: 'CRM Dashboard', icon: FiBarChart2, path: '/crm' },
        ]
      },
      {
        name: 'SALES PIPELINE', icon: FiTrendingUp,
        items: [
          { name: 'Leads', icon: FiUsers, path: '/crm/leads' },
          { name: 'Deals Pipeline', icon: FiBriefcase, path: '/crm/deals' },
          { name: 'Stage Master', icon: FiSettings, path: '/crm/stages' },
        ]
      },
      {
        name: 'CUSTOMER MANAGEMENT', icon: FiUsers,
        items: [
          { name: 'Customer Intelligence (360)', icon: FiActivity, path: '/crm/customer-360' },
          { name: 'Interaction Logs', icon: FiMessageSquare, path: '/crm/interactions' },
          { name: 'Customer Segmentation', icon: FiTarget, path: '/crm/segmentation' },
        ]
      },
      {
        name: 'ENGAGEMENT', icon: FiZap,
        items: [
          { name: 'Reminder Center', icon: FiBell, path: '/crm/reminders' },
          { name: 'Campaign Manager', icon: FiPackage, path: '/crm/campaigns' },
        ]
      },
      {
        name: 'PERFORMANCE & ANALYTICS', icon: TbChartInfographic,
        items: [
          { name: 'Sales Performance', icon: FiTrendingUp, path: '/crm/performance' },
          { name: 'CRM Analytics', icon: TbChartInfographic, path: '/crm/analytics' },
        ]
      },
      {
        name: 'ACTIVITY', icon: FiActivity,
        items: [
          { name: 'Customer Feed', icon: FiMessageSquare, path: '/crm/feedback' },
          { name: 'Tasks', icon: FiCheckCircle, path: '/crm/tasks' },
        ]
      },
      {
        name: 'VISITS', icon: FiMapPin,
        items: [
          { name: 'Visit Management', icon: FiMapPin, path: '/crm/visits' },
        ]
      }
    ]
  },
  {
    title: 'HRMS',
    icon: FiUserGroup,
    subGroups: [
      {
        name: 'DASHBOARD', icon: FiGrid,
        items: [
          { name: 'HRMS Dashboard', icon: FiGrid, path: '/hrms' },
        ]
      },
      {
        name: 'PROFILE', icon: FiUser,
        items: [
          { name: 'My Profile', icon: FiUser, path: '/hrms/profile' },
        ]
      },
      {
        name: 'TRANSACTIONS', icon: FiActivity,
        items: [
          { name: 'Attendance', icon: FiCheckCircle, path: '/hrms/attendance' },
          { name: 'Leaves', icon: FiCalendar, path: '/hrms/leaves' },
          { name: 'Miss Punch', icon: FiClock, path: '/hrms/miss-punch' },
          { name: 'Salary Processing', icon: FiCreditCard, path: '/hrms/salary-processing' },
        ]
      },
      {
        name: 'REPORTS', icon: FiPieChart,
        items: [
          { name: 'Attendance Sheet', icon: FiList, path: '/hrms/attendance-sheet' },
          { name: 'Bank Statement', icon: FiCreditCard, path: '/hrms/bank-statement' },
          { name: 'Payroll', icon: FiDollarSign, path: '/hrms/payroll' },
          { name: 'Punch History', icon: FiClock, path: '/hrms/punch-history' },
        ]
      },
      {
        name: 'MASTER', icon: FiDatabase,
        items: [
          { name: 'Biometric Machines', icon: FiServer, path: '/hrms/biometric-config' },
          { name: 'Departments', icon: FiLayers, path: '/hrms/departments' },
          { name: 'Designations', icon: FiBriefcase, path: '/hrms/designations' },
          { name: 'Employee Master', icon: FiUsers, path: '/hrms/employees' },
          { name: 'Leave Types', icon: FiSettings, path: '/hrms/leave-types' },
          { name: 'Salary Advance', icon: FiDollarSign, path: '/hrms/salary-advance' },
        ]
      }
    ]
  },
  {
    title: 'INVENTORY',
    icon: FiArchive,
    subGroups: [
      {
        name: 'Transactions', icon: FiActivity,
        items: [
          { name: 'Purchase Order', icon: FiShoppingCart, path: '/inventory/purchase-order' },
          { name: 'PRN Generate', icon: FiLayers, path: '/inventory/prn-generate' },
          { name: 'Wholesale Purchase Entry', icon: FiShoppingBag, path: '/wholesale-purchase' },
          { name: 'Wholesale Purchase Return', icon: FiTruck, path: '/wholesale-purchase-return' },
          { name: 'Retail Purchase Entry', icon: FiShoppingBag, path: '/retail-purchase' },
          { name: 'Retail Purchase Return', icon: FiTruck, path: '/retail-purchase-return' },
          { name: 'Stock Receipt', icon: FiPackage, path: '/stock-receipt' },
          { name: 'Stock Transfer', icon: FiTruck, path: '/stock-transfer' },
          { name: 'Approval Issue', icon: FiArrowUpRight, path: '/inventory/approval-issue' },
          { name: 'Approval Receipt', icon: FiArrowDownLeft, path: '/inventory/approval-receipt' },
          { name: 'Online Sale', icon: FiShoppingBag, path: '/inventory/online-sale' },
          { name: 'Online Sale Receive', icon: FiPackage, path: '/inventory/online-sale-receive' },
          { name: 'Stock Verification', icon: FiCheckCircle, path: '/inventory/stock-verification' },
          { name: 'Old Gold Purchase', icon: FiArrowDownLeft, path: '/inventory/old-gold-purchase' },
          { name: 'Old Gold Sale', icon: FiArrowUpRight, path: '/inventory/old-gold-sale' },
          { name: 'Job Work Issue', icon: TbHammer, path: '/inventory/job-work-issue' },
        ]
      },
      {
        name: 'Master', icon: FiDatabase,
        items: [
          { name: 'Suppliers', icon: FiTruck, path: '/suppliers' },
        ]
      },
      {
        name: 'Tools', icon: FiTool,
        items: [
          { name: 'SKU Enquiry', icon: FiSearch, path: '/sku-enquiry' },
          { name: 'SKU Generation', icon: TbBarcode, path: '/barcode-generation' },
          { name: 'SKU Reverse', icon: FiRefreshCw, path: '/inventory/sku-reverse' },
          { name: 'Tag Weight Settings', icon: FiAward, path: '/inventory/tools/tag-weight-settings' },
        ]
      },
      {
        name: 'Hallmarking', icon: FiCheckCircle,
        items: [
          { name: 'Hallmark Issue', icon: FiTruck, path: '/inventory/hallmark-issue' },
          { name: 'Hallmark Receipt', icon: FiCheckCircle, path: '/inventory/hallmark-receipt' },
          { name: 'Tracking Register', icon: FiActivity, path: '/inventory/hallmark-register' },
        ]
      },
      {
        name: 'Customer Repairs', icon: FiTool,
        items: [
          { name: 'Repair Inward', icon: FiArrowDownLeft, path: '/services/repair-inward' },
          { name: 'Repair Tracking', icon: FiActivity, path: '/services/repair-track' },
          { name: 'Repair Outward', icon: FiArrowUpRight, path: '/services/repair-outward' }
        ]
      }
    ]
  },
  {
    title: 'MASTER',
    icon: FiDatabase,
    subGroups: [
      {
        name: 'Products & Items', icon: FiBox,
        items: [
          { name: 'Product Master', icon: FiBox, path: '/products' },
          { name: 'Model Master', icon: FiLayers, path: '/master/models' },
          { name: 'Category Master', icon: FiGrid, path: '/master/categories' },
          { name: 'Sub-Category Master', icon: FiList, path: '/master/sub-categories' },
          { name: 'Brand Master', icon: FiLayers, path: '/master/brands' },
        ]
      },
      {
        name: 'Stones & Materials', icon: FiHexagon,
        items: [
          { name: 'Stone Master', icon: FiHexagon, path: '/master/stones' },
          { name: 'Stone Attributes', icon: FiLayers, path: '/master/stone-attributes' },
        ]
      },
      {
        name: 'Finance & Rates', icon: FiDollarSign,
        items: [
          { name: 'Metal Rates', icon: FiActivity, path: '/master/metal-rates' },
          { name: 'Bank Master', icon: FiCreditCard, path: '/master/banks' },
          { name: 'TDS Master', icon: FiPercent, path: '/master/tds' },
          { name: 'Advance Plan Master', icon: FiLayers, path: '/master/advance-plan' },
          { name: 'Other Charges Master', icon: FiDollarSign, path: '/master/other-charges' },
        ]
      },
      {
        name: 'Organization', icon: FiUsers,
        items: [
          { name: 'Company Profile', icon: FiSettings, path: '/company' },
          { name: 'Branches', icon: FiHome, path: '/branches' },
          { name: 'Counter Master', icon: FiLayers, path: '/master/counter' },
          { name: 'Margin Master', icon: FiPercent, path: '/master/margin-master' },
          { name: 'Stone Margin Master', icon: FiPercent, path: '/master/stone-margin-master' },
          { name: 'Users', icon: FiUsers, path: '/users' },
          { name: 'State Master', icon: FiArrowUpRight, path: '/master/states' },
        ]
      },
      {
        name: 'System Configuration', icon: FiSettings,
        items: [
          { name: 'Invoice Settings', icon: FiFileText, path: '/master/invoice_settings' },
          { name: 'Label Designer', icon: TbBarcode, path: '/barcode-designer' },
          { name: 'Transaction Type Master', icon: FiClipboard, path: '/master/transaction-type' },
          { name: 'Purchase Type Master', icon: FiFileText, path: '/master/purchase-type' },
          { name: 'Process Type Master', icon: FiActivity, path: '/master/process-types' },
          { name: 'Weighing Scale', icon: FiActivity, path: '/master/weighing-scale' },
        ]
      }
    ]
  },
  {
    title: 'OMS',
    icon: FiZap,
    items: [
      { name: 'OMS Dashboard', icon: FiGrid, path: '/oms' },
      { name: 'Order Processing', icon: FiShoppingCart, path: '/oms/orders' },
      { name: 'Order History', icon: FiClock, path: '/oms/history' },
    ]
  },
  {
    title: 'PRODUCTION',
    icon: TbHammer,
    subGroups: [
      {
        name: 'Vouchers', icon: FiFileText,
        items: [
          { name: 'Material Issue', icon: FiArrowUpRight, path: '/production/material-issue' },
          { name: 'Material Receipt', icon: FiArrowDownLeft, path: '/production/material-receipt' },
          { name: 'Melting Voucher', icon: FiDroplet, path: '/production/melting' },
        ]
      },
      {
        name: 'Reports', icon: FiPieChart,
        items: [
          { name: 'Worker Stock', icon: FiBox, path: '/production/worker-stock' },
          { name: 'Worker Ledger Report', icon: FiList, path: '/production/reports/worker-ledger' },
        ]
      },
      {
        name: 'Transactions', icon: FiActivity,
        items: [
          { name: 'Job Cards', icon: FiFileText, path: '/production/job-cards' },
        ]
      }
    ],
    items: [
      { name: 'Production Dashboard', icon: FiGrid, path: '/production/dashboard' },
    ]
  },
  {
    title: 'REPORTS',
    icon: TbChartInfographic,
    subGroups: [
      {
        name: 'Stock Reports', icon: FiPackage,
        items: [
          { name: 'Current Stock Balance (Simple)', icon: FiPackage, path: '/reports/current-stock' },
          { name: 'Stock Balance Report', icon: FiBox, path: '/reports/stock-balance' },
          { name: 'Stock Movement Register', icon: FiRefreshCw, path: '/reports/stock-movement' },
          { name: 'Stock Summary Report', icon: FiActivity, path: '/reports/stock-summary' },
          { name: 'Category Stock Register', icon: FiHexagon, path: '/reports/stock-register-category' },
          { name: 'Stock Value Report', icon: FiDollarSign, path: '/reports/stock-value' },
        ]
      },
      {
        name: 'Sales Reports', icon: FiTrendingUp,
        items: [
          { name: 'Category Wise Salesman Perf.', icon: FiUserGroup, path: '/reports/category-wise-salesman-performance' },
          { name: 'Sales Performance', icon: FiTrendingUp, path: '/reports/sales-performance' },
          { name: 'Sales Report', icon: FiFileText, path: '/reports/sales' },
          { name: 'Online Sale Report', icon: FiShoppingCart, path: '/reports/online-sale-report' },
        ]
      },
      {
        name: 'Analytics Reports', icon: TbChartInfographic,
        items: [
          { name: 'Diamond Carat-wise', icon: TbDiamond, path: '/reports/diamond-analytics' },
          { name: 'Item/Product Performance', icon: TbReportAnalytics, path: '/reports/product-performance' },
          { name: 'GP Collected Analysis', icon: FiTrendingUp, path: '/reports/gp-analytics' },
        ]
      },
      {
        name: 'Tax Reports', icon: FiPercent,
        items: [
          { name: 'Sales GST Report', icon: FiPercent, path: '/reports/sales-gst' },
          { name: 'Sales Return GST', icon: FiPercent, path: '/reports/sales-return-gst' },
          { name: 'Wholesale Purchase GST', icon: FiPercent, path: '/reports/purchase-gst' },
          { name: 'Wholesale Purchase Return GST', icon: FiPercent, path: '/reports/purchase-return-gst' },
          { name: 'GSTR-1', icon: FiFileText, path: '/reports/gstr-1' },
          { name: 'GSTR-2', icon: FiFileText, path: '/reports/gstr-2' },
          { name: 'GSTR-3B', icon: FiPieChart, path: '/reports/gstr-3b' },
          { name: 'HSN Summary', icon: FiList, path: '/reports/hsn-summary' },
          { name: 'TDS Report', icon: FiPercent, path: '/reports/tds' },
        ]
      }
    ]
  },
  {
    title: 'SALES',
    icon: FiShoppingCart,
    subGroups: [
      {
        name: 'Transactions', icon: FiActivity,
        items: [
          { name: 'Cash Counter', icon: FiDollarSign, path: '/cash-counter' },
          { name: 'Retail POS', icon: FiGrid, path: '/retail-pos' },
          { name: 'Whole Sale Billing', icon: FiGrid, path: '/pos' },
          { name: 'Sale (Estimates)', icon: FiFileText, path: '/sales' },
          { name: 'Sales Return Approval', icon: FiCheckCircle, path: '/return-approval' },
        ]
      },
      {
        name: 'Reports', icon: FiPieChart,
        items: [
          { name: 'Sales History', icon: FiClock, path: '/sales/history' },
        ]
      },
      {
        name: 'Master', icon: FiDatabase,
        items: [
          { name: 'Credit Management', icon: FiLayers, path: '/credit' },
          { name: 'Customer Advance', icon: FiDollarSign, path: '/sales/customer-advance' },
          { name: 'Customers', icon: FiUsers, path: '/customers' },
        ]
      }
    ],
    items: [
      { name: 'Sales Dashboard', icon: FiPieChart, path: '/sales/dashboard' },
    ]
  },
  {
    title: 'SCHEMES',
    icon: FiGift,
    subGroups: [
      {
        name: 'Transactions', icon: FiActivity,
        items: [
          { name: 'Scheme Dashboard', icon: FiActivity, path: '/schemes/dashboard' },
          { name: 'New Enrollment', icon: FiUserPlus, path: '/schemes/enrollment' },
          { name: 'EMI Receipt', icon: TbReceipt, path: '/schemes/receipt' },
          { name: 'Scheme Management', icon: FiCheckCircle, path: '/schemes/closing' },
        ]
      },
      {
        name: 'Master', icon: FiDatabase,
        items: [
          { name: 'Scheme Master', icon: FiLayers, path: '/schemes/master' },
          { name: 'Scheme Agreement', icon: FiFileText, path: '/schemes/agreement' },
          { name: 'Advance Booking', icon: FiCalendar, path: '/schemes/advance-booking' },
        ]
      },
      {
        name: 'Reports', icon: FiPieChart,
        items: [
          { name: 'Payment Due', icon: FiCalendar, path: '/schemes/payment-due' },
          { name: 'Collection History', icon: FiClock, path: '/schemes/history' },
        ]
      }
    ]
  },
  {
    title: 'SETTINGS',
    icon: FiSettings,
    subGroups: [
      {
        name: 'Reports', icon: FiPieChart,
        items: [
          { name: 'Approval History', icon: FiCheckCircle, path: '/settings/approval-history' },
          { name: 'Report Templates', icon: FiFileText, path: '/settings/report-templates' },
          { name: 'WhatsApp History', icon: FiClock, path: '/settings/whatsapp-history' },
        ]
      },
      {
        name: 'Transactions', icon: FiActivity,
        items: [
          { name: 'Day Closing', icon: FiCalendar, path: '/settings/day-closing' },
        ]
      },
      {
        name: 'Master', icon: FiDatabase,
        items: [
          { name: 'Change Password', icon: FiKey, path: '/settings/change-password' },
          { name: 'External Integrations', icon: FiGlobe, path: '/settings/external-integrations' },
          { name: 'GST Settings', icon: FiPercent, path: '/settings/gst-settings' },
          { name: 'Poster Designer', icon: FiBox, path: '/settings/poster-designer' },
          { name: 'Screen Layout', icon: FiMonitor, path: '/settings/screen-layout' },
          { name: 'SQL Editor', icon: FiDatabase, path: '/settings/sql-editor' },
          { name: 'Terminal Master', icon: FiMonitor, path: '/settings/terminal-master' },
          { name: 'Theme Settings', icon: FiDroplet, path: '/settings/theme' },
          { name: 'WhatsApp Integration', icon: FiMessageSquare, path: '/settings/whatsapp' },
        ]
      },
      {
        name: 'AML Compliance', icon: FiActivity,
        items: [
          { name: 'AML Dashboard', icon: FiActivity, path: '/aml/dashboard' },
          { name: 'Flagged Transactions', icon: FiActivity, path: '/aml/flagged' },
          { name: 'Customer KYC', icon: FiUsers, path: '/aml/kyc' },
          { name: 'STR Reporting', icon: FiFileText, path: '/aml/str' },
          { name: 'Audit Logs', icon: FiList, path: '/aml/audit' },
          { name: 'Planet Tax Free', icon: FiGlobe, path: '/aml/tax-free-dashboard' },
          { name: 'Tax Free Report', icon: FiFileText, path: '/aml/tax-free-report' },
        ]
      }
    ],
    items: [
      { name: 'Notifications', icon: FiBell, path: '/notifications' },
    ]
  }
];
