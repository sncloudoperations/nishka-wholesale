# Production Repair & Maintenance Scripts

This directory contains standalone scripts used to repair data inconsistencies or perform critical maintenance on the Jewellery ERP production environment.

> [!WARNING]
> Always backup the database before running any of these scripts. These scripts modify database records directly.

## Usage
Run any script using `node`:
```bash
node backend/scripts/production/[script_name].js
```

## Script Documentation

### 1. Account & Posting Repairs
- **`accounting-repair.js`**: Ensures that essential Account Groups (Cash-in-Hand, Bank, etc.), Ledgers (Metal Purchase, Input GST), and Purchase Posting Rules exist. Useful if financial modules show errors.
- **`fixAccounting.js`**: General utility for correcting ledger balance inconsistencies.
- **`fixTransactionPostings.js`**: Corrects invalid or missing transaction posting rules across all modules.
- **`fix_sales_postings_setup.js`**: Specifically recalibrates the posting logic for Sales transactions (Gold/Silver/Diamond sales).

### 2. User & Permission Maintenance
- **`fix_admin_perms.js`**: Resets the `admin` user's permissions. It grants access to all modules, including Dashboard, Purchase, Sales, Accounting, Reports, Users, Settings, Inventory, CRM, HRMS, OMS, Production, and Schemes. Use this if the admin is locked out of specific menu items.

### 3. Data Integrity Fixes
- **`fix_categories.js`**: Ensures all products are linked to a valid `categoryId`. Prevents "Cannot read property 'name' of null" errors during product listing or POS.
- **`fix_purchase_total.js`**: Recalculates the totals of a specific purchase invoice based on its line items. Edit the `invoiceNo` variable inside the script before running.
- **`fix_voucher_branches.js`**: Populates missing `branchId` fields in the `Voucher` table. This is critical for branch-wise financial reporting.

### 4. Legacy Utilities
- **`fix_schema.js`**: A legacy utility for correcting schema-level discrepancies. Primarily kept as a reference for raw data transformations.
