const fs = require('fs');
const path = require('path');

const schemaPath = path.join(__dirname, '../prisma/schema.prisma');
const rawContent = fs.readFileSync(schemaPath, 'utf8');

// Find the start of corruption
// The view_file output showed "m o d e l   P o s L e g a c y S a l e I t e m"
// We will look for that pattern or just the last closing brace of the valid part.
// The valid part ends with line 1716: "}"
// We can assume the file is valid up to the first occurrence of "m o d e l" if it exists, 
// or split by the known end of the previous model.

// Safe check: split by lines and filter out lines that look like wide chars or specific corrupted line.
const lines = rawContent.split('\n');
const cleanLines = [];
let foundCorruption = false;

for (const line of lines) {
    // Check for wide char pattern "m o d e l"
    if (line.includes('m o d e l') || line.includes('\u0000')) {
        foundCorruption = true;
        break;
    }
    cleanLines.push(line);
}

// Remove trailing empty lines
while (cleanLines.length > 0 && cleanLines[cleanLines.length - 1].trim() === '') {
    cleanLines.pop();
}

const cleanContent = cleanLines.join('\n');

const newModels = `
model PosLegacySaleItem {
  prisma_id String @id @default(uuid())
  ID Int?
  CustomerID Int?
  BARCODE String?
  Product String?
  Model String?
  Quantity String?
  Grossweight Decimal? @db.Decimal(15, 2)
  Stoneweight Decimal? @db.Decimal(15, 2)
  Netweight Decimal? @db.Decimal(15, 2)
  MC Decimal? @db.Decimal(15, 2)
  MCpergram Decimal? @db.Decimal(15, 2)
  Peacerate Decimal? @db.Decimal(15, 2)
  Silverbrate Decimal? @db.Decimal(15, 2)
  Metalvalue Decimal? @db.Decimal(15, 2)
  MCvalue Decimal? @db.Decimal(15, 2)
  MCPERGRAMVALUUE Float?
  TOTALAMOUNT Decimal? @db.Decimal(15, 2)
  PURCHASECCOST Decimal? @db.Decimal(15, 2)
  STATUS String?
  Supplier String?
  Purchaserate Decimal? @db.Decimal(15, 2)
  Item String?
  Purchaseno String?
  STID Int?
  TotalMC Float?
  bBalanceqty String?
  bBalancewt String?
  Stockmode String?
  Billreturn String?
  BID Int?
  Grandtotal Decimal? @db.Decimal(15, 2)
  TAXBILL Boolean?
  Barcodetax String?
  Stonecharge Decimal? @db.Decimal(15, 2)
  HSN String?
  MetalGp Decimal? @db.Decimal(15, 2)
  PurchaseMC Decimal? @db.Decimal(15, 2)
  Totalmcvalue Float?
  MCGP Decimal? @db.Decimal(15, 2)
  STtype String?
  Caratweight Decimal? @db.Decimal(15, 2)
  Ctcharge Decimal? @db.Decimal(15, 2)
  Currentvalue Decimal? @db.Decimal(15, 2)
  Stockapprove String?
  Tagwt String?
  Cancel String?
  Lessweight Decimal? @db.Decimal(15, 2)
  Oldamount Decimal? @db.Decimal(15, 2)
  Saletype String?
  Oldgrossweight Decimal? @db.Decimal(15, 2)
  Saleweight Decimal? @db.Decimal(15, 2)
  Metalcost Decimal? @db.Decimal(15, 2)
  Customername String?
  Ogtype String?
  SlNo String?
  OGSlno String?
  Sltype String?
  Returnnetamount Decimal? @db.Decimal(15, 2)
  Returndiscount Decimal? @db.Decimal(15, 2)
  ReturnGST Decimal? @db.Decimal(15, 2)
  Returntotalamount Decimal? @db.Decimal(15, 2)
  Returnweight Decimal? @db.Decimal(15, 2)
  Returnstone Decimal? @db.Decimal(15, 2)
  Returncessamount Decimal? @db.Decimal(15, 2)
  PRFX String?
  Linenumber Int?
  ReturnID String?
  Stockupdated String?
  Srstockmode String?
  SRBID Int?
  EntryDatestamp DateTime?
  Entrytimestamp DateTime?
  Discountpercentage Decimal? @db.Decimal(15, 2)
  Afterdiscmc Decimal? @db.Decimal(15, 2)
  Packagedist Decimal? @db.Decimal(15, 2)
  ActuelMC Decimal? @db.Decimal(15, 2)
  Discounttype String?
  HUID String?
  GSTreturn Decimal? @db.Decimal(15, 2)
  GSTpercentage Decimal? @db.Decimal(15, 2)
  GSTamount Decimal? @db.Decimal(15, 2)
  Stonecaraterate Decimal? @db.Decimal(15, 2)
  Purity Decimal? @db.Decimal(15, 2)
  Sellrate Decimal? @db.Decimal(15, 2)
  Totalvalues Decimal? @db.Decimal(15, 2)
  Includingtax Decimal? @db.Decimal(15, 2)
  Salenetweight Decimal? @db.Decimal(15, 2)
  Srincludingtax Decimal? @db.Decimal(15, 2)
  Estimateproduct String?
  Linediscgram Decimal? @db.Decimal(15, 2)
  Discount Decimal? @db.Decimal(15, 2)
  Datasynced String?
  Billstoneweight Decimal? @db.Decimal(15, 2)
  MCPER String?
  VA String?
  Description String?
  Afterdiscountmc Float?
  Afterdiscountbilltotal Decimal? @db.Decimal(15, 2)
  AfterdiscountGSt Decimal? @db.Decimal(15, 2)
  AfterDiscountInvoicetotal Decimal? @db.Decimal(15, 2)
  Syncitem String?
  Wastage Decimal? @db.Decimal(15, 2)
  EstimateMC Decimal? @db.Decimal(15, 2)
  EstimateTotal Decimal? @db.Decimal(15, 2)
  Estimatetotalvalue Decimal? @db.Decimal(15, 2)
  TotalPurchasecost Decimal? @db.Decimal(15, 2)
  BillID String?
  Afterdiscpercentage Int?
  PromoVA Decimal? @db.Decimal(15, 2)
  MCDiffrence Decimal? @db.Decimal(15, 2)
  PVA Boolean?
  Transferstatus String?
  TCH Decimal? @db.Decimal(15, 2)
  Linedisamount Decimal? @db.Decimal(15, 2)
  InvoiceVa String?
  AfterMC String?
  Masterno String?
  SRGST Decimal? @db.Decimal(15, 2)
  SRGAMNT Decimal? @db.Decimal(15, 2)
  UN String?
  Pureweight Decimal? @db.Decimal(15, 2)
  OGPure Decimal? @db.Decimal(15, 2)
  Balanceweight Decimal? @db.Decimal(15, 2)
  CustomerOrder Boolean?
  Notes String?
  SKT Decimal? @db.Decimal(15, 2)
  Conversion Decimal? @db.Decimal(15, 2)
  Mccollected Float?
  MC9168 Decimal? @db.Decimal(15, 2)
  RawRCV String?
  OgConverstion Decimal? @db.Decimal(15, 2)
  OldNetweight Decimal? @db.Decimal(15, 2)
  Oldstoneweight Decimal? @db.Decimal(15, 2)
  Sortingweight Decimal? @db.Decimal(15, 2)
  Sortingpureweight Decimal? @db.Decimal(15, 2)
  GrandtotalMC Decimal? @db.Decimal(15, 2)
  Afterdiscfinalmc Decimal? @db.Decimal(15, 2)
  BullionBKID Int?
  ReturnMaking Decimal? @db.Decimal(15, 2)
  Returnstonerate Decimal? @db.Decimal(15, 2)
  GrossProfit Decimal? @db.Decimal(15, 2)
  OTHER Decimal? @db.Decimal(15, 2)
  Currentrate Decimal? @db.Decimal(15, 2)
  HUIDCHARGE Decimal? @db.Decimal(15, 2)
  STOCKCODE String?
  InvoiceValue Decimal? @db.Decimal(15, 2)
  TaxableValue Decimal? @db.Decimal(15, 2)
  GSTRate Decimal? @db.Decimal(15, 2)
  Conv Decimal? @db.Decimal(15, 2)
  GSTLS Float?
  f_995rate Float?
  MCPR Decimal? @db.Decimal(15, 2)
  MCPURE Decimal? @db.Decimal(15, 2)
  SGST Float?
  SRCGST Float?
  GSTSPLIT String?
  Purity1 String?
  TotalHUID Decimal? @db.Decimal(15, 2)
}

model PosLegacySale {
  prisma_id String @id @default(uuid())
  CustomerID Int?
  Customername String?
  Mobilenumber String?
  Address String?
  Address1 String?
  Address2 String?
  Billingdate DateTime?
  Saved String?
  DT String?
  Invoicenumber String?
  Tax Decimal? @db.Decimal(15, 2)
  Discount String?
  Billtype String?
  Billingtype String?
  Salesman String?
  Cancelled String?
  TAXBILL Boolean?
  First String?
  Documentnumber Int?
  Posted String?
  Finyear String?
  Time DateTime?
  Taxinvoice String?
  KFC Decimal? @db.Decimal(15, 2)
  Pannumber String?
  Salecustomer String?
  CUSTNO String?
  Canceleduser String?
  Canceleddate DateTime?
  Billstatus String?
  Canceltime DateTime?
  REF String?
  Masterno String?
  OGBill String?
  Olddocument Int?
  DP String?
  Oldinvoice String?
  Cash Boolean?
  Converted String?
  Returndocument Int?
  Saleinvoiceno String?
  Saledate DateTime?
  SaleCustomerID String?
  SRPRFX String?
  Returninvoice String?
  DTZ String?
  EntryDatestamp DateTime?
  Entrytimestamp DateTime?
  Packageapplied String?
  Discountapplied String?
  Estimated String?
  Invoicelogo String?
  Item String?
  Companycode String?
  GSTIN String?
  PAN String?
  Billitem String?
  Repost String?
  SyncID String?
  Saletype String?
  Deliveryaddress String?
  Deliveryaddress1 String?
  Deliveryaddress2 String?
  State String?
  Statecode String?
  DeviceID String?
  Employeecode String?
  Bankname1 Int?
  IFSC String?
  BankAccount String?
  BankBranch String?
  FaItem String?
  Unittype String?
  Costcenter String?
  Remarks String?
  MCITEm String?
  Stoneitem String?
  DiscItem String?
  SRItem String?
  Billmonth String?
  CStatecode String?
  Diffstate String?
  IGST Boolean?
  Bankname String?
  Pincode String?
}

model PosLegacyPayment {
  prisma_id String @id @default(uuid())
  ID Int?
  CustomerID Int?
  Invoicenumber String?
  Bycash Decimal? @db.Decimal(15, 2)
  Bycard Decimal? @db.Decimal(15, 2)
  Bycredit Decimal? @db.Decimal(15, 2)
  Bank String?
  Cardnumber String?
  Creditduedate DateTime?
  Billgrossamount Decimal? @db.Decimal(15, 2)
  Discount Decimal? @db.Decimal(15, 2)
  Tax Decimal? @db.Decimal(15, 2)
  KFC Decimal? @db.Decimal(15, 2)
  Cessamount Decimal? @db.Decimal(15, 2)
  Silverrate String?
  Goldrate String?
  Advance String?
  Oldgold Decimal? @db.Decimal(15, 2)
  Roundof Decimal? @db.Decimal(15, 2)
  TAXBILL Boolean?
  Accounthead String?
  Accountnumber String?
  Approved String?
  Expencetype String?
  Accountpost String?
  inv String?
  Fg String?
  Totalcredit Decimal? @db.Decimal(15, 2)
  Customername String?
  Mobilenumber String?
  sc String?
  Type String?
  Credittype String?
  Settlledamount Decimal? @db.Decimal(15, 2)
  Balancecredit Decimal? @db.Decimal(15, 2)
  Salecustomerno String?
  SGST Float?
  CGST Float?
  Clear Boolean?
  ACC String?
  Customerdetails String?
  Salesreturn Decimal? @db.Decimal(15, 2)
  ReturnGST Decimal? @db.Decimal(15, 2)
  Returncess Decimal? @db.Decimal(15, 2)
  Returnnetamount Decimal? @db.Decimal(15, 2)
  Manuel String?
  Netamount Decimal? @db.Decimal(15, 2)
  Totalvalue Decimal? @db.Decimal(15, 2)
  Balanceamount Decimal? @db.Decimal(15, 2)
  Updated String?
  UTRnumber String?
  RTGSamount Decimal? @db.Decimal(15, 2)
  Totalcollection Decimal? @db.Decimal(15, 2)
  Taxablevalue Decimal? @db.Decimal(15, 2)
  Billanetpay Decimal? @db.Decimal(15, 2)
  Totalpayment Decimal? @db.Decimal(15, 2)
  Ledgername String?
  Payment Decimal? @db.Decimal(15, 2)
  Entrytype String?
  Remarks String?
  Entrydate DateTime?
  Reciept Decimal? @db.Decimal(15, 2)
  Paymentmode String?
  PurchaseID Int?
  Payedamount Decimal? @db.Decimal(15, 2)
  Customerpayed Decimal? @db.Decimal(15, 2)
  Srpayed Decimal? @db.Decimal(15, 2)
  ReturnGSTsplit Float?
  Careofcredit String?
  Creditallowed String?
  Totalbankpayment Decimal? @db.Decimal(15, 2)
  Accountpostcash Float?
  Accountpostbank Float?
  Accountpostdiscount Float?
  Accountpostcredit Float?
  Accountpostnegativebank Decimal? @db.Decimal(15, 2)
  Addroundof Decimal? @db.Decimal(15, 2)
  Accpostroundof Float?
  AccountpostSR Decimal? @db.Decimal(15, 2)
  NetOG Decimal? @db.Decimal(15, 2)
  Companystate String?
  Customerstate String?
}
`;

fs.writeFileSync(schemaPath, cleanContent + '\n' + newModels, 'utf8');
console.log('Schema fixed and updated successfully.');
