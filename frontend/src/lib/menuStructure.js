
import {
  FiHome, FiUsers, FiBox, FiShoppingBag, FiTruck, FiBarChart2, FiSettings, FiGrid,
  FiDollarSign, FiBook, FiPackage, FiBriefcase, FiCheckCircle, FiLayers, FiCreditCard, FiClock,
  FiDatabase, FiTarget, FiShoppingCart, FiUsers as FiUserGroup, FiArchive, FiFileText,
  FiPieChart, FiClipboard, FiRefreshCw, FiList, FiActivity, FiCalendar, FiArrowDownLeft, FiArrowUpRight, FiKey, FiDroplet,
  FiLock, FiMessageSquare, FiMonitor, FiSearch, FiPercent, FiHexagon, FiTrendingUp, FiTrendingDown
} from 'react-icons/fi';
import { TbBarcode, TbReportAnalytics, TbReceipt } from 'react-icons/tb';

export const MENU_STRUCTURE = [
  {
    title: 'ACCOUNTING',
    icon: FiFileText,
    items: [
      { name: 'Balance Sheet', icon: FiClipboard, path: '/accounting/reports/balance-sheet' },
      { name: 'Bank Reconciliation', icon: FiCheckCircle, path: '/accounting/bank-reconciliation' },
      { name: 'Bulk Posting Utility', icon: FiRefreshCw, path: '/accounting/bulk-posting' },
      { name: 'Cash Book', icon: FiBook, path: '/accounting/reports/cash-book' },
      { name: 'Chart of Accounts', icon: FiLayers, path: '/accounting/chart-of-accounts' },
      { name: 'Contra Entry', icon: FiRefreshCw, path: '/accounting/vouchers/contra' },
      { name: 'Advanced Note Console', icon: FiBook, path: '/accounting/vouchers/advanced-notes' },
      { name: 'Vendor Invoicing', icon: TbReceipt, path: '/accounting/vouchers/vendor-invoice' },
      { name: 'Finance Ledger Posting Setup', icon: FiSettings, path: '/accounting/posting-setup' },
      { name: 'Financial Year Settings', icon: FiLock, path: '/accounting/financial-year' },
      { name: 'Journal Entry', icon: FiFileText, path: '/accounting/vouchers/journal' },
      { name: 'Ledger Report', icon: FiList, path: '/accounting/reports/ledger' },
      { name: 'Posted Entries', icon: FiList, path: '/accounting/posted-entries' },
      { name: 'Payment Voucher', icon: FiArrowUpRight, path: '/accounting/vouchers/payment' },
      { name: 'Profit & Loss', icon: FiPieChart, path: '/accounting/reports/profit-loss' },
      { name: 'Receipt Voucher', icon: FiArrowDownLeft, path: '/accounting/vouchers/receipt' },
      { name: 'Trial Balance', icon: FiActivity, path: '/accounting/reports/trial-balance' },
      { name: 'Receivables', icon: FiTrendingUp, path: '/accounting/reports/receivables' },
      { name: 'Payables', icon: FiTrendingDown, path: '/accounting/reports/payables' },
      { name: 'MIS Report', icon: FiBarChart2, path: '/accounting/reports/mis-report' },
    ]
  },
  {
    title: 'CRM',
    icon: FiTarget,
    items: [
      { name: 'Dashboard', icon: FiBarChart2, path: '/crm' },
      { name: 'Deals Pipeline', icon: FiBriefcase, path: '/crm/deals' },
      { name: 'Leads', icon: FiUsers, path: '/crm/leads' },
      { name: 'Tasks', icon: FiCheckCircle, path: '/crm/tasks' },
    ]
  },
  {
    title: 'HRMS',
    icon: FiUserGroup,
    items: [
      { name: 'Attendance', icon: FiCheckCircle, path: '/hrms/attendance' },
      { name: 'Attendance Sheet', icon: FiList, path: '/hrms/attendance-sheet' },
      { name: 'Bank Statement', icon: FiCreditCard, path: '/hrms/bank-statement' },
      { name: 'Dashboard', icon: FiGrid, path: '/hrms' },
      { name: 'Departments', icon: FiLayers, path: '/hrms/departments' },
      { name: 'Designations', icon: FiBriefcase, path: '/hrms/designations' },
      { name: 'Leave Types', icon: FiSettings, path: '/hrms/leave-types' },
      { name: 'Leaves', icon: FiCalendar, path: '/hrms/leaves' },
      { name: 'Miss Punch', icon: FiClock, path: '/hrms/miss-punch' },
      { name: 'Payroll', icon: FiDollarSign, path: '/hrms/payroll' },
      { name: 'Salary Advance', icon: FiDollarSign, path: '/hrms/salary-advance' },
      { name: 'Salary Processing', icon: FiCreditCard, path: '/hrms/salary-processing' },
    ]
  },
  {
    title: 'INVENTORY',
    icon: FiArchive,
    items: [
      { name: 'Barcode Generator', icon: TbBarcode, path: '/barcode' },
      { name: 'Purchase Entry', icon: FiShoppingBag, path: '/purchase' },
      { name: 'Purchase Return', icon: FiTruck, path: '/purchase-return' },
      { name: 'Stock Receipt', icon: FiPackage, path: '/stock-receipt' },
      { name: 'Stock Transfer', icon: FiTruck, path: '/stock-transfer' },
      { name: 'Stock Verification', icon: FiCheckCircle, path: '/inventory/stock-verification' },
      { name: 'SKU Generation', icon: TbBarcode, path: '/barcode-generation' },
      { name: 'SKU Enquiry', icon: FiSearch, path: '/sku-enquiry' },
      { name: 'Suppliers', icon: FiTruck, path: '/suppliers' },
    ]
  },
  {
    title: 'MASTER',
    icon: FiDatabase,
    items: [
      { name: 'Bank Master', icon: FiCreditCard, path: '/master/banks' },
      { name: 'Advance Plan Master', icon: FiLayers, path: '/master/advance-plan' },
      { name: 'Brand Master', icon: FiLayers, path: '/master/brands' },
      { name: 'Branches', icon: FiHome, path: '/branches' },
      { name: 'Category Master', icon: FiGrid, path: '/master/categories' },
      { name: 'Company Profile', icon: FiSettings, path: '/company' },
      { name: 'Invoice Settings', icon: FiFileText, path: '/master/invoice_settings' },
      { name: 'Other Charges Master', icon: FiDollarSign, path: '/master/other-charges' },
      { name: 'Label Designer', icon: TbBarcode, path: '/barcode-designer' },
      { name: 'Metal Rates', icon: FiActivity, path: '/master/metal-rates' },
      { name: 'Model Master', icon: FiLayers, path: '/master/models' },
      { name: 'Products', icon: FiBox, path: '/products' },
      { name: 'Purchase Type Master', icon: FiFileText, path: '/master/purchase-type' },
      { name: 'Transaction Type Master', icon: FiClipboard, path: '/master/transaction-type' },
      { name: 'State Master', icon: FiArrowUpRight, path: '/master/states' },
      { name: 'Stone Master', icon: FiHexagon, path: '/master/stones' },
      { name: 'Stone Attributes', icon: FiLayers, path: '/master/stone-attributes' },
      { name: 'Sub-Category Master', icon: FiList, path: '/master/sub-categories' },
      { name: 'TDS Master', icon: FiPercent, path: '/master/tds' },
      { name: 'Users', icon: FiUsers, path: '/users' },
      { name: 'Weighing Scale', icon: FiActivity, path: '/master/weighing-scale' },
    ]
  },
  {
    title: 'SALES',
    icon: FiShoppingCart,
    items: [
      { name: 'Sale (Estimates)', icon: FiFileText, path: '/sales' },
      { name: 'New POS Sale', icon: FiGrid, path: '/pos' },
      { name: 'Customer Advance', icon: FiDollarSign, path: '/sales/customer-advance' },
      { name: 'Sales Dashboard', icon: FiPieChart, path: '/sales/dashboard' },
      { name: 'B2B Invoice', icon: FiFileText, path: '/sales/b2b-invoice' },
      { name: 'Credit Management', icon: FiDollarSign, path: '/credit' },
      { name: 'Customers', icon: FiUsers, path: '/customers' },
      { name: 'Delivery Challan', icon: FiTruck, path: '/sales/delivery-challan' },
      { name: 'Cash Counter', icon: FiDollarSign, path: '/cash-counter' },
      { name: 'Quotations', icon: FiFileText, path: '/sales/quotations' },
      { name: 'Sales Return', icon: FiBox, path: '/sales-return' },
      { name: 'Sales History', icon: FiList, path: '/sales/history' },
      { name: 'Wholesale Billing', icon: FiBriefcase, path: '/wholesale' },
    ]
  },
  {
    title: 'OMS',
    icon: FiActivity,
    items: [
      { name: 'Dashboard', icon: FiGrid, path: '/oms' },
      { name: 'Order Processing', icon: FiShoppingCart, path: '/oms/orders' },
      { name: 'Order History', icon: FiClock, path: '/oms/history' },
    ]
  },
  {
    title: 'REPORTS',
    icon: TbReportAnalytics,
    items: [
      { name: 'Sales Report', icon: FiFileText, path: '/reports/sales' },
      { name: 'Sales Performance', icon: FiActivity, path: '/reports/sales-performance' },
      { name: 'Stock Movement Register', icon: FiActivity, path: '/reports/stock-movement' },
      { name: 'Stock Summary Report', icon: FiActivity, path: '/reports/stock-summary' },
      { name: 'Stock Balance Report', icon: FiBox, path: '/reports/stock-balance' },
      { name: 'Stock Value Report', icon: FiDollarSign, path: '/reports/stock-value' },
      { name: 'Current Stock Balance (Simple)', icon: FiBox, path: '/reports/current-stock' },
      { name: 'HSN Summary', icon: FiList, path: '/reports/hsn-summary' },
      { name: 'GSTR-1', icon: FiFileText, path: '/reports/gstr-1' },
      { name: 'GSTR-2', icon: FiFileText, path: '/reports/gstr-2' },
      { name: 'GSTR-3B', icon: FiPieChart, path: '/reports/gstr-3b' },
    ]
  },
  {
    title: 'SETTINGS',
    icon: FiSettings,
    items: [
      { name: 'Approval History', icon: FiCheckCircle, path: '/settings/approval-history' },
      { name: 'Change Password', icon: FiKey, path: '/settings/change-password' },
      { name: 'Day Closing', icon: FiCalendar, path: '/settings/day-closing' },
      { name: 'GST Settings', icon: FiFileText, path: '/settings/gst-settings' },
      { name: 'Screen Layout', icon: FiGrid, path: '/settings/screen-layout' },
      { name: 'Terminal Master', icon: FiMonitor, path: '/settings/terminal-master' },
      { name: 'Theme Settings', icon: FiDroplet, path: '/settings/theme' },
      { name: 'WhatsApp History', icon: FiClock, path: '/settings/whatsapp-history' },
      { name: 'WhatsApp Integration', icon: FiMessageSquare, path: '/settings/whatsapp' },
      { name: 'Database Integration', icon: FiDatabase, path: '/settings/database-integration' },
      { name: 'SQL Editor', icon: FiDatabase, path: '/settings/sql-editor' },
      { name: 'Poster Designer', icon: FiGrid, path: '/settings/poster-designer' },
    ]
  }
];

