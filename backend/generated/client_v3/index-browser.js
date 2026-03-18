
Object.defineProperty(exports, "__esModule", { value: true });

const {
  Decimal,
  objectEnumValues,
  makeStrictEnum,
  Public,
  detectRuntime,
} = require('./runtime/index-browser.js')


const Prisma = {}

exports.Prisma = Prisma
exports.$Enums = {}

/**
 * Prisma Client JS version: 5.10.2
 * Query Engine version: 5a9203d0590c951969e85a7d07215503f4672eb9
 */
Prisma.prismaVersion = {
  client: "5.10.2",
  engine: "5a9203d0590c951969e85a7d07215503f4672eb9"
}

Prisma.PrismaClientKnownRequestError = () => {
  throw new Error(`PrismaClientKnownRequestError is unable to be run ${runtimeDescription}.
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)};
Prisma.PrismaClientUnknownRequestError = () => {
  throw new Error(`PrismaClientUnknownRequestError is unable to be run ${runtimeDescription}.
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.PrismaClientRustPanicError = () => {
  throw new Error(`PrismaClientRustPanicError is unable to be run ${runtimeDescription}.
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.PrismaClientInitializationError = () => {
  throw new Error(`PrismaClientInitializationError is unable to be run ${runtimeDescription}.
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.PrismaClientValidationError = () => {
  throw new Error(`PrismaClientValidationError is unable to be run ${runtimeDescription}.
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.NotFoundError = () => {
  throw new Error(`NotFoundError is unable to be run ${runtimeDescription}.
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.Decimal = Decimal

/**
 * Re-export of sql-template-tag
 */
Prisma.sql = () => {
  throw new Error(`sqltag is unable to be run ${runtimeDescription}.
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.empty = () => {
  throw new Error(`empty is unable to be run ${runtimeDescription}.
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.join = () => {
  throw new Error(`join is unable to be run ${runtimeDescription}.
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.raw = () => {
  throw new Error(`raw is unable to be run ${runtimeDescription}.
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.validator = Public.validator

/**
* Extensions
*/
Prisma.getExtensionContext = () => {
  throw new Error(`Extensions.getExtensionContext is unable to be run ${runtimeDescription}.
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.defineExtension = () => {
  throw new Error(`Extensions.defineExtension is unable to be run ${runtimeDescription}.
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}

/**
 * Shorthand utilities for JSON filtering
 */
Prisma.DbNull = objectEnumValues.instances.DbNull
Prisma.JsonNull = objectEnumValues.instances.JsonNull
Prisma.AnyNull = objectEnumValues.instances.AnyNull

Prisma.NullTypes = {
  DbNull: objectEnumValues.classes.DbNull,
  JsonNull: objectEnumValues.classes.JsonNull,
  AnyNull: objectEnumValues.classes.AnyNull
}

/**
 * Enums
 */

exports.Prisma.TransactionIsolationLevel = makeStrictEnum({
  ReadUncommitted: 'ReadUncommitted',
  ReadCommitted: 'ReadCommitted',
  RepeatableRead: 'RepeatableRead',
  Serializable: 'Serializable'
});

exports.Prisma.UserScalarFieldEnum = {
  id: 'id',
  username: 'username',
  password: 'password',
  role: 'role',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
  weekOffDay: 'weekOffDay',
  allowedModules: 'allowedModules',
  name: 'name',
  branchId: 'branchId',
  incentivePercentage: 'incentivePercentage',
  profileImage: 'profileImage',
  isOnline: 'isOnline',
  lastSeen: 'lastSeen',
  lastSessionId: 'lastSessionId',
  themeColor: 'themeColor',
  isActive: 'isActive'
};

exports.Prisma.BranchScalarFieldEnum = {
  id: 'id',
  name: 'name',
  type: 'type',
  address: 'address',
  phone: 'phone',
  email: 'email',
  isActive: 'isActive',
  cashLimit: 'cashLimit',
  refundLimit: 'refundLimit',
  state: 'state',
  country: 'country',
  currencySymbol: 'currencySymbol',
  defaultBankId: 'defaultBankId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
  storeNumber: 'storeNumber',
  gstin: 'gstin',
  currentFinancialYearId: 'currentFinancialYearId',
  invoiceSettings: 'invoiceSettings',
  calculationProfileId: 'calculationProfileId',
  billDate: 'billDate',
  ownGoldCashPercent: 'ownGoldCashPercent',
  otherGoldCashPercent: 'otherGoldCashPercent',
  finessDeductPercent: 'finessDeductPercent',
  insuranceLimit: 'insuranceLimit',
  barcodePrinter: 'barcodePrinter',
  insuranceLogoUrl: 'insuranceLogoUrl',
  planetTaxEnabled: 'planetTaxEnabled',
  oldAutoCalculation: 'oldAutoCalculation',
  settlementApproval: 'settlementApproval'
};

exports.Prisma.CalculationProfileScalarFieldEnum = {
  id: 'id',
  name: 'name',
  description: 'description',
  isActive: 'isActive',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.ModuleFormulaScalarFieldEnum = {
  id: 'id',
  profileId: 'profileId',
  moduleName: 'moduleName',
  formulas: 'formulas',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.OrderScalarFieldEnum = {
  id: 'id',
  orderNumber: 'orderNumber',
  orderDate: 'orderDate',
  branchId: 'branchId',
  targetBranchId: 'targetBranchId',
  status: 'status',
  totalItems: 'totalItems',
  totalWeight: 'totalWeight',
  remarks: 'remarks',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.OrderItemScalarFieldEnum = {
  id: 'id',
  orderId: 'orderId',
  modelId: 'modelId',
  quantity: 'quantity',
  expectedWeight: 'expectedWeight'
};

exports.Prisma.CompanyProfileScalarFieldEnum = {
  id: 'id',
  companyName: 'companyName',
  address: 'address',
  city: 'city',
  state: 'state',
  pincode: 'pincode',
  phone: 'phone',
  email: 'email',
  website: 'website',
  registrationNumber: 'registrationNumber',
  logoUrl: 'logoUrl',
  dashboardImageUrl: 'dashboardImageUrl',
  showOnlyLogoOnDashboard: 'showOnlyLogoOnDashboard',
  currencyCode: 'currencyCode',
  currencySymbol: 'currencySymbol',
  country: 'country',
  taxSystem: 'taxSystem',
  primaryColor: 'primaryColor',
  secondaryColor: 'secondaryColor',
  gradientType: 'gradientType',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
  invoiceSettings: 'invoiceSettings',
  bankId: 'bankId',
  defaultLabelTemplateId: 'defaultLabelTemplateId',
  dailyRate: 'dailyRate',
  defaultConv: 'defaultConv'
};

exports.Prisma.TaxFreeTransactionScalarFieldEnum = {
  id: 'id',
  invoiceId: 'invoiceId',
  touristId: 'touristId',
  totalAmount: 'totalAmount',
  vatAmount: 'vatAmount',
  refundEligibleAmount: 'refundEligibleAmount',
  planetReferenceNumber: 'planetReferenceNumber',
  status: 'status',
  createdAt: 'createdAt'
};

exports.Prisma.PlanetConfigScalarFieldEnum = {
  id: 'id',
  merchantId: 'merchantId',
  terminalId: 'terminalId',
  apiKey: 'apiKey',
  outletId: 'outletId',
  countryCode: 'countryCode',
  vatRate: 'vatRate',
  serviceFee: 'serviceFee',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.StateScalarFieldEnum = {
  id: 'id',
  name: 'name',
  code: 'code',
  country: 'country',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.ProcessTypeScalarFieldEnum = {
  id: 'id',
  name: 'name',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.CustomerScalarFieldEnum = {
  id: 'id',
  name: 'name',
  phone: 'phone',
  email: 'email',
  address: 'address',
  city: 'city',
  state: 'state',
  pincode: 'pincode',
  gstin: 'gstin',
  partyType: 'partyType',
  area: 'area',
  nationality: 'nationality',
  community: 'community',
  language: 'language',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
  branchId: 'branchId',
  priceLevelId: 'priceLevelId'
};

exports.Prisma.TouristCustomerScalarFieldEnum = {
  id: 'id',
  fullName: 'fullName',
  nationality: 'nationality',
  passportNumber: 'passportNumber',
  passportExpiry: 'passportExpiry',
  dateOfBirth: 'dateOfBirth',
  gender: 'gender',
  email: 'email',
  phone: 'phone',
  createdAt: 'createdAt'
};

exports.Prisma.SupplierScalarFieldEnum = {
  id: 'id',
  name: 'name',
  phone: 'phone',
  email: 'email',
  address: 'address',
  state: 'state',
  gstNumber: 'gstNumber',
  contactPerson: 'contactPerson',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
  tdsId: 'tdsId',
  panNumber: 'panNumber'
};

exports.Prisma.CategoryScalarFieldEnum = {
  id: 'id',
  name: 'name',
  unitType: 'unitType',
  labelTemplateId: 'labelTemplateId'
};

exports.Prisma.SubCategoryScalarFieldEnum = {
  id: 'id',
  name: 'name',
  categoryId: 'categoryId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.ProductScalarFieldEnum = {
  id: 'id',
  name: 'name',
  categoryId: 'categoryId',
  categoryName: 'categoryName',
  price: 'price',
  costPrice: 'costPrice',
  taxRate: 'taxRate',
  taxPercent: 'taxPercent',
  taxType: 'taxType',
  isTaxInclusive: 'isTaxInclusive',
  hsnCode: 'hsnCode',
  warranty: 'warranty',
  description: 'description',
  barcode: 'barcode',
  hasBarcode: 'hasBarcode',
  isOldStock: 'isOldStock',
  minStockLevel: 'minStockLevel',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
  maxDiscount: 'maxDiscount',
  minDiscount: 'minDiscount',
  imageUrl: 'imageUrl',
  grossWeight: 'grossWeight',
  netWeight: 'netWeight',
  stoneWeight: 'stoneWeight',
  purity: 'purity',
  karat: 'karat',
  sku: 'sku',
  salePrice: 'salePrice',
  branchId: 'branchId',
  baseTouch: 'baseTouch',
  unitQuantity: 'unitQuantity',
  makingCharge: 'makingCharge',
  makingChargeType: 'makingChargeType',
  stoneCharges: 'stoneCharges',
  huid: 'huid',
  minTagWeight: 'minTagWeight',
  maxTagWeight: 'maxTagWeight',
  tagWeight: 'tagWeight',
  isTagWeightSet: 'isTagWeightSet',
  isTagWeightMandatory: 'isTagWeightMandatory',
  brandId: 'brandId'
};

exports.Prisma.BrandScalarFieldEnum = {
  id: 'id',
  name: 'name',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.ProductStockScalarFieldEnum = {
  id: 'id',
  branchId: 'branchId',
  productId: 'productId',
  quantity: 'quantity'
};

exports.Prisma.PurchaseScalarFieldEnum = {
  id: 'id',
  invoiceNumber: 'invoiceNumber',
  supplierId: 'supplierId',
  purchaseDate: 'purchaseDate',
  subTotal: 'subTotal',
  taxAmount: 'taxAmount',
  totalAmount: 'totalAmount',
  tdsAmount: 'tdsAmount',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
  paymentMethod: 'paymentMethod',
  balanceAmount: 'balanceAmount',
  paidAmount: 'paidAmount',
  roundOffAmount: 'roundOffAmount',
  boardRate: 'boardRate',
  otherCharges: 'otherCharges',
  otherChargeDetails: 'otherChargeDetails',
  branchId: 'branchId',
  purchaseTypeId: 'purchaseTypeId',
  transactionTypeId: 'transactionTypeId'
};

exports.Prisma.PurchaseItemScalarFieldEnum = {
  id: 'id',
  purchaseId: 'purchaseId',
  productId: 'productId',
  quantity: 'quantity',
  grossWeight: 'grossWeight',
  stoneWeight: 'stoneWeight',
  netWeight: 'netWeight',
  platinumWeight: 'platinumWeight',
  purity: 'purity',
  pureWeight: 'pureWeight',
  makingCharges: 'makingCharges',
  stoneValue: 'stoneValue',
  otherCharges: 'otherCharges',
  taxPercent: 'taxPercent',
  taxAmount: 'taxAmount',
  tdsPercent: 'tdsPercent',
  tdsAmount: 'tdsAmount',
  unitCost: 'unitCost',
  boardRate: 'boardRate',
  totalCost: 'totalCost',
  barcodedQty: 'barcodedQty',
  barcodedWeight: 'barcodedWeight',
  barcodedGrossWeight: 'barcodedGrossWeight',
  barcodedStoneWeight: 'barcodedStoneWeight',
  lockedAt: 'lockedAt',
  lockedById: 'lockedById'
};

exports.Prisma.SaleScalarFieldEnum = {
  id: 'id',
  invoiceNumber: 'invoiceNumber',
  customerId: 'customerId',
  saleDate: 'saleDate',
  subTotal: 'subTotal',
  taxAmount: 'taxAmount',
  totalAmount: 'totalAmount',
  roundOffAmount: 'roundOffAmount',
  paymentMethod: 'paymentMethod',
  status: 'status',
  isReturn: 'isReturn',
  returnReason: 'returnReason',
  originalInvoice: 'originalInvoice',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
  balanceAmount: 'balanceAmount',
  paidAmount: 'paidAmount',
  cancelledAt: 'cancelledAt',
  cancelledBy: 'cancelledBy',
  cancelReason: 'cancelReason',
  branchId: 'branchId',
  salesmanId: 'salesmanId',
  incentiveAmount: 'incentiveAmount',
  oldGoldAmount: 'oldGoldAmount',
  redeemedVouchers: 'redeemedVouchers',
  transactionTypeId: 'transactionTypeId',
  taxableAmount: 'taxableAmount',
  cgstAmount: 'cgstAmount',
  sgstAmount: 'sgstAmount',
  igstAmount: 'igstAmount',
  cessAmount: 'cessAmount',
  discountAmount: 'discountAmount',
  discountNarrative: 'discountNarrative',
  otherCharges: 'otherCharges',
  otherChargeDetails: 'otherChargeDetails',
  grossWeight: 'grossWeight',
  netWeight: 'netWeight',
  stoneWeight: 'stoneWeight',
  isB2B: 'isB2B',
  placeOfSupply: 'placeOfSupply',
  ewayBillNumber: 'ewayBillNumber',
  ewayBillDate: 'ewayBillDate',
  transportMode: 'transportMode',
  vehicleNumber: 'vehicleNumber',
  transporterName: 'transporterName',
  transporterId: 'transporterId',
  isTaxInclusive: 'isTaxInclusive',
  terminalId: 'terminalId',
  globalGstRate: 'globalGstRate',
  gstRule: 'gstRule',
  boardRate: 'boardRate',
  useTouchCalculation: 'useTouchCalculation'
};

exports.Prisma.SaleItemScalarFieldEnum = {
  id: 'id',
  saleId: 'saleId',
  productId: 'productId',
  quantity: 'quantity',
  unitPrice: 'unitPrice',
  total: 'total',
  discountAmount: 'discountAmount',
  discountPercent: 'discountPercent',
  taxAmount: 'taxAmount',
  taxRate: 'taxRate',
  grossWeight: 'grossWeight',
  netWeight: 'netWeight',
  stoneWeight: 'stoneWeight',
  purity: 'purity',
  karat: 'karat',
  sku: 'sku',
  makingCharge: 'makingCharge',
  makingChargeType: 'makingChargeType',
  stoneCharges: 'stoneCharges',
  pureWeight: 'pureWeight',
  metalRate: 'metalRate',
  productTouch: 'productTouch',
  salesTouch: 'salesTouch',
  mcPerGramValue: 'mcPerGramValue',
  boardRate: 'boardRate',
  makingChargePercent: 'makingChargePercent',
  makingChargeFixed: 'makingChargeFixed',
  mrpRate: 'mrpRate',
  isMrpTaxInclusive: 'isMrpTaxInclusive',
  useTouchCalculation: 'useTouchCalculation',
  barcodeId: 'barcodeId'
};

exports.Prisma.SaleEditRequestScalarFieldEnum = {
  id: 'id',
  saleId: 'saleId',
  requestedById: 'requestedById',
  adminId: 'adminId',
  status: 'status',
  reason: 'reason',
  adminNote: 'adminNote',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.PosEditRequestScalarFieldEnum = {
  id: 'id',
  barcodeNo: 'barcodeNo',
  requestedById: 'requestedById',
  adminId: 'adminId',
  status: 'status',
  reason: 'reason',
  proposedRate: 'proposedRate',
  proposedMaking: 'proposedMaking',
  branchId: 'branchId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.ExpenseScalarFieldEnum = {
  id: 'id',
  title: 'title',
  amount: 'amount',
  category: 'category',
  description: 'description',
  date: 'date',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
  branchId: 'branchId'
};

exports.Prisma.PaymentScalarFieldEnum = {
  id: 'id',
  type: 'type',
  amount: 'amount',
  mode: 'mode',
  reference: 'reference',
  description: 'description',
  paymentDate: 'paymentDate',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
  customerId: 'customerId',
  saleId: 'saleId',
  supplierId: 'supplierId',
  branchId: 'branchId',
  bankId: 'bankId',
  quotationId: 'quotationId',
  customerAdvanceId: 'customerAdvanceId',
  schemeRegistrationId: 'schemeRegistrationId'
};

exports.Prisma.QuotationScalarFieldEnum = {
  id: 'id',
  quotationNumber: 'quotationNumber',
  customerId: 'customerId',
  quotationDate: 'quotationDate',
  validUntil: 'validUntil',
  subTotal: 'subTotal',
  taxAmount: 'taxAmount',
  totalAmount: 'totalAmount',
  status: 'status',
  notes: 'notes',
  terms: 'terms',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
  branchId: 'branchId',
  isTaxInclusive: 'isTaxInclusive',
  taxType: 'taxType'
};

exports.Prisma.QuotationItemScalarFieldEnum = {
  id: 'id',
  quotationId: 'quotationId',
  productId: 'productId',
  quantity: 'quantity',
  unitPrice: 'unitPrice',
  total: 'total',
  taxAmount: 'taxAmount',
  taxRate: 'taxRate',
  discountAmount: 'discountAmount',
  discountPercent: 'discountPercent'
};

exports.Prisma.StockTransferScalarFieldEnum = {
  id: 'id',
  transferNo: 'transferNo',
  fromBranchId: 'fromBranchId',
  toBranchId: 'toBranchId',
  transferType: 'transferType',
  status: 'status',
  transferDate: 'transferDate',
  remarks: 'remarks',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
  createdById: 'createdById',
  approvedById: 'approvedById',
  approvedAt: 'approvedAt',
  dispatchedAt: 'dispatchedAt',
  receivedById: 'receivedById',
  receivedAt: 'receivedAt',
  totalGrossWt: 'totalGrossWt',
  totalNetWt: 'totalNetWt',
  totalStoneWt: 'totalStoneWt',
  totalValue: 'totalValue'
};

exports.Prisma.StockTransferItemScalarFieldEnum = {
  id: 'id',
  transferId: 'transferId',
  productId: 'productId',
  barcodeId: 'barcodeId',
  barcodeNo: 'barcodeNo',
  quantity: 'quantity',
  unitCost: 'unitCost',
  taxPercent: 'taxPercent',
  taxAmount: 'taxAmount',
  totalCost: 'totalCost',
  grossWeight: 'grossWeight',
  netWeight: 'netWeight',
  stoneWeight: 'stoneWeight',
  metalCost: 'metalCost',
  stoneCost: 'stoneCost',
  makingCost: 'makingCost',
  salePrice: 'salePrice',
  purity: 'purity',
  designCode: 'designCode',
  modelName: 'modelName',
  categoryName: 'categoryName'
};

exports.Prisma.BarcodeSettingScalarFieldEnum = {
  id: 'id',
  branchId: 'branchId',
  nameFontSize: 'nameFontSize',
  priceFontSize: 'priceFontSize',
  barcodeWidth: 'barcodeWidth',
  barcodeHeight: 'barcodeHeight',
  barcodeFontSize: 'barcodeFontSize',
  alignment: 'alignment',
  showName: 'showName',
  showPrice: 'showPrice',
  showBarcodeValue: 'showBarcodeValue',
  paperSize: 'paperSize',
  columns: 'columns',
  margin: 'margin',
  labelWidth: 'labelWidth',
  labelHeight: 'labelHeight',
  paperWidth: 'paperWidth',
  columnGap: 'columnGap',
  rowGap: 'rowGap',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.PosterTemplateScalarFieldEnum = {
  id: 'id',
  name: 'name',
  data: 'data',
  previewUrl: 'previewUrl',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
  isSystem: 'isSystem'
};

exports.Prisma.EmployeeProfileScalarFieldEnum = {
  id: 'id',
  userId: 'userId',
  employeeCode: 'employeeCode',
  designationId: 'designationId',
  departmentId: 'departmentId',
  joiningDate: 'joiningDate',
  basicSalary: 'basicSalary',
  labourRule: 'labourRule',
  nationalId: 'nationalId',
  bankName: 'bankName',
  accountNumber: 'accountNumber',
  ifscCode: 'ifscCode',
  branchName: 'branchName',
  address: 'address',
  email: 'email',
  dob: 'dob',
  weddingDate: 'weddingDate',
  biometricId: 'biometricId',
  familyDetails: 'familyDetails',
  documents: 'documents',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.BiometricMachineScalarFieldEnum = {
  id: 'id',
  name: 'name',
  ip: 'ip',
  port: 'port',
  branchId: 'branchId',
  lastSync: 'lastSync',
  isActive: 'isActive',
  isOnline: 'isOnline',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.BiometricLogScalarFieldEnum = {
  id: 'id',
  biometricId: 'biometricId',
  userId: 'userId',
  timestamp: 'timestamp',
  machineId: 'machineId',
  status: 'status',
  synced: 'synced',
  createdAt: 'createdAt'
};

exports.Prisma.DesignationScalarFieldEnum = {
  id: 'id',
  name: 'name',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.DepartmentScalarFieldEnum = {
  id: 'id',
  name: 'name',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.AttendanceScalarFieldEnum = {
  id: 'id',
  userId: 'userId',
  date: 'date',
  checkIn: 'checkIn',
  checkOut: 'checkOut',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.LeaveRequestScalarFieldEnum = {
  id: 'id',
  userId: 'userId',
  startDate: 'startDate',
  endDate: 'endDate',
  reason: 'reason',
  status: 'status',
  approvedById: 'approvedById',
  leaveTypeId: 'leaveTypeId',
  isHalfDay: 'isHalfDay',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.LeaveTypeScalarFieldEnum = {
  id: 'id',
  name: 'name',
  isPaid: 'isPaid',
  color: 'color',
  monthlyLimit: 'monthlyLimit',
  isActive: 'isActive',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.PayrollScalarFieldEnum = {
  id: 'id',
  userId: 'userId',
  month: 'month',
  year: 'year',
  basicSalary: 'basicSalary',
  allowances: 'allowances',
  deductions: 'deductions',
  netSalary: 'netSalary',
  status: 'status',
  fromDate: 'fromDate',
  toDate: 'toDate',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
  voucherId: 'voucherId'
};

exports.Prisma.LeadScalarFieldEnum = {
  id: 'id',
  name: 'name',
  company: 'company',
  email: 'email',
  phone: 'phone',
  source: 'source',
  status: 'status',
  assignedTo: 'assignedTo',
  notes: 'notes',
  visitedDate: 'visitedDate',
  marriageDate: 'marriageDate',
  weightInGrams: 'weightInGrams',
  religion: 'religion',
  gender: 'gender',
  customerType: 'customerType',
  dateNotFixed: 'dateNotFixed',
  sourceOfAddress: 'sourceOfAddress',
  areaName: 'areaName',
  locationName: 'locationName',
  response: 'response',
  address: 'address',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
  branchId: 'branchId'
};

exports.Prisma.CRMStageScalarFieldEnum = {
  id: 'id',
  name: 'name',
  color: 'color',
  order: 'order',
  isActive: 'isActive',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.DealScalarFieldEnum = {
  id: 'id',
  title: 'title',
  value: 'value',
  stage: 'stage',
  stageId: 'stageId',
  closeDate: 'closeDate',
  probability: 'probability',
  leadId: 'leadId',
  assignedTo: 'assignedTo',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
  branchId: 'branchId'
};

exports.Prisma.CRMTaskScalarFieldEnum = {
  id: 'id',
  title: 'title',
  dueDate: 'dueDate',
  status: 'status',
  priority: 'priority',
  description: 'description',
  leadId: 'leadId',
  dealId: 'dealId',
  assignedTo: 'assignedTo',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
  branchId: 'branchId'
};

exports.Prisma.MissPunchRequestScalarFieldEnum = {
  id: 'id',
  userId: 'userId',
  date: 'date',
  checkInTime: 'checkInTime',
  checkOutTime: 'checkOutTime',
  reason: 'reason',
  status: 'status',
  reviewedBy: 'reviewedBy',
  reviewedAt: 'reviewedAt',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.SalaryAdvanceScalarFieldEnum = {
  id: 'id',
  userId: 'userId',
  amount: 'amount',
  reason: 'reason',
  requestDate: 'requestDate',
  status: 'status',
  approvedBy: 'approvedBy',
  approvedAt: 'approvedAt',
  deductedInPayroll: 'deductedInPayroll',
  payrollId: 'payrollId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
  voucherId: 'voucherId'
};

exports.Prisma.AccountGroupScalarFieldEnum = {
  id: 'id',
  name: 'name',
  groupType: 'groupType',
  parentId: 'parentId',
  isSystem: 'isSystem',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.LedgerScalarFieldEnum = {
  id: 'id',
  name: 'name',
  groupId: 'groupId',
  openingBalance: 'openingBalance',
  balanceType: 'balanceType',
  isActive: 'isActive',
  isSystem: 'isSystem',
  description: 'description',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.BranchLedgerBalanceScalarFieldEnum = {
  id: 'id',
  branchId: 'branchId',
  ledgerId: 'ledgerId',
  openingBalance: 'openingBalance',
  balanceType: 'balanceType'
};

exports.Prisma.TransactionPostingScalarFieldEnum = {
  id: 'id',
  transactionType: 'transactionType',
  label: 'label',
  targetTable: 'targetTable',
  role: 'role',
  ledgerId: 'ledgerId',
  side: 'side',
  postingMethod: 'postingMethod',
  amountField: 'amountField',
  customFormula: 'customFormula',
  condition: 'condition',
  isSystem: 'isSystem',
  categoryId: 'categoryId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.VoucherScalarFieldEnum = {
  id: 'id',
  voucherNumber: 'voucherNumber',
  voucherType: 'voucherType',
  date: 'date',
  narration: 'narration',
  totalAmount: 'totalAmount',
  status: 'status',
  reference: 'reference',
  createdBy: 'createdBy',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
  entryType: 'entryType',
  partyId: 'partyId',
  orgInvoiceNo: 'orgInvoiceNo',
  orgInvoiceDate: 'orgInvoiceDate',
  placeOfSupply: 'placeOfSupply',
  isReverseCharge: 'isReverseCharge',
  taxableAmount: 'taxableAmount',
  taxAmount: 'taxAmount',
  pinCode: 'pinCode',
  partyGstin: 'partyGstin',
  paymentMode: 'paymentMode',
  paymentRef: 'paymentRef',
  isInterstate: 'isInterstate',
  tdsId: 'tdsId',
  tdsRate: 'tdsRate',
  tdsAmount: 'tdsAmount',
  branchId: 'branchId'
};

exports.Prisma.JournalEntryScalarFieldEnum = {
  id: 'id',
  voucherId: 'voucherId',
  debitLedgerId: 'debitLedgerId',
  creditLedgerId: 'creditLedgerId',
  amount: 'amount',
  description: 'description',
  isReconciled: 'isReconciled',
  bankDate: 'bankDate',
  reconRemarks: 'reconRemarks',
  createdAt: 'createdAt'
};

exports.Prisma.FinancialYearScalarFieldEnum = {
  id: 'id',
  name: 'name',
  startDate: 'startDate',
  endDate: 'endDate',
  isClosed: 'isClosed',
  isLocked: 'isLocked',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.GSTSettingsScalarFieldEnum = {
  id: 'id',
  ewayBillUsername: 'ewayBillUsername',
  ewayBillPassword: 'ewayBillPassword',
  ewayBillClientId: 'ewayBillClientId',
  ewayBillClientSecret: 'ewayBillClientSecret',
  ewayBillThreshold: 'ewayBillThreshold',
  autoGenerateEwayBill: 'autoGenerateEwayBill',
  einvoiceUsername: 'einvoiceUsername',
  einvoicePassword: 'einvoicePassword',
  einvoiceClientId: 'einvoiceClientId',
  einvoiceClientSecret: 'einvoiceClientSecret',
  autoGenerateEinvoice: 'autoGenerateEinvoice',
  gspName: 'gspName',
  apiMode: 'apiMode',
  defaultPlaceOfSupply: 'defaultPlaceOfSupply',
  invoicePrefix: 'invoicePrefix',
  challanPrefix: 'challanPrefix',
  termsAndConditions: 'termsAndConditions',
  bankDetails: 'bankDetails',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.DeliveryChallanScalarFieldEnum = {
  id: 'id',
  challanNumber: 'challanNumber',
  customerId: 'customerId',
  challanDate: 'challanDate',
  transportMode: 'transportMode',
  vehicleNumber: 'vehicleNumber',
  transporterName: 'transporterName',
  transporterId: 'transporterId',
  reasonForMovement: 'reasonForMovement',
  placeOfSupply: 'placeOfSupply',
  dispatchFrom: 'dispatchFrom',
  dispatchTo: 'dispatchTo',
  ewayBillNumber: 'ewayBillNumber',
  ewayBillDate: 'ewayBillDate',
  branchId: 'branchId',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.DeliveryChallanItemScalarFieldEnum = {
  id: 'id',
  challanId: 'challanId',
  productId: 'productId',
  quantity: 'quantity',
  hsnCode: 'hsnCode',
  description: 'description'
};

exports.Prisma.BankScalarFieldEnum = {
  id: 'id',
  name: 'name',
  accountNumber: 'accountNumber',
  ifscCode: 'ifscCode',
  branchName: 'branchName',
  address: 'address',
  isActive: 'isActive',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.WhatsAppSettingScalarFieldEnum = {
  id: 'id',
  apiKey: 'apiKey',
  apiUrl: 'apiUrl',
  isActive: 'isActive',
  salesTemplate: 'salesTemplate',
  isSalesActive: 'isSalesActive',
  creditTemplate: 'creditTemplate',
  isCreditActive: 'isCreditActive',
  schemeRegistrationTemplate: 'schemeRegistrationTemplate',
  isSchemeRegistrationActive: 'isSchemeRegistrationActive',
  emiReceiptTemplate: 'emiReceiptTemplate',
  isEmiReceiptActive: 'isEmiReceiptActive',
  schemeCloseOtpTemplate: 'schemeCloseOtpTemplate',
  isSchemeCloseOtpActive: 'isSchemeCloseOtpActive',
  managementPhone: 'managementPhone',
  branchId: 'branchId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.WhatsAppLogScalarFieldEnum = {
  id: 'id',
  mobile: 'mobile',
  message: 'message',
  status: 'status',
  timestamp: 'timestamp'
};

exports.Prisma.TerminalScalarFieldEnum = {
  id: 'id',
  terminalCode: 'terminalCode',
  name: 'name',
  branchId: 'branchId',
  isActive: 'isActive',
  lastUsed: 'lastUsed',
  ipAddress: 'ipAddress',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.SystemSettingScalarFieldEnum = {
  id: 'id',
  key: 'key',
  value: 'value',
  description: 'description',
  category: 'category',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.ChatMessageScalarFieldEnum = {
  id: 'id',
  senderId: 'senderId',
  receiverId: 'receiverId',
  message: 'message',
  attachmentUrl: 'attachmentUrl',
  attachmentType: 'attachmentType',
  attachmentName: 'attachmentName',
  isRead: 'isRead',
  createdAt: 'createdAt'
};

exports.Prisma.NotificationScalarFieldEnum = {
  id: 'id',
  userId: 'userId',
  title: 'title',
  message: 'message',
  type: 'type',
  isRead: 'isRead',
  link: 'link',
  createdAt: 'createdAt'
};

exports.Prisma.MetalPriceScalarFieldEnum = {
  id: 'id',
  metalType: 'metalType',
  purity: 'purity',
  rate: 'rate',
  updatedAt: 'updatedAt'
};

exports.Prisma.ProductModelScalarFieldEnum = {
  id: 'id',
  name: 'name',
  touchPercent: 'touchPercent',
  touchCode: 'touchCode',
  minTagWeight: 'minTagWeight',
  maxTagWeight: 'maxTagWeight',
  imageUrl: 'imageUrl',
  imageUrl2: 'imageUrl2',
  imageUrl3: 'imageUrl3',
  size: 'size',
  designCode: 'designCode',
  makingChargePercent: 'makingChargePercent',
  makingChargePerGram: 'makingChargePerGram',
  makingChargeFixed: 'makingChargeFixed',
  mrpRate: 'mrpRate',
  isMrpTaxInclusive: 'isMrpTaxInclusive',
  isActive: 'isActive',
  useTouchCalculation: 'useTouchCalculation',
  categoryId: 'categoryId',
  branchId: 'branchId',
  brandId: 'brandId',
  subCategoryId: 'subCategoryId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.PurchaseTypeScalarFieldEnum = {
  id: 'id',
  name: 'name',
  documentNumber: 'documentNumber',
  prefix: 'prefix',
  isActive: 'isActive',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.TransactionTypeScalarFieldEnum = {
  id: 'id',
  name: 'name',
  linkedType: 'linkedType',
  isActive: 'isActive',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.OldGoldPurchaseScalarFieldEnum = {
  id: 'id',
  invoiceNumber: 'invoiceNumber',
  customerId: 'customerId',
  purchaseDate: 'purchaseDate',
  totalAmount: 'totalAmount',
  pureWeight: 'pureWeight',
  purityDiff: 'purityDiff',
  remarks: 'remarks',
  status: 'status',
  branchId: 'branchId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.OldGoldItemScalarFieldEnum = {
  id: 'id',
  oldGoldPurchaseId: 'oldGoldPurchaseId',
  description: 'description',
  grossWeight: 'grossWeight',
  stoneWeight: 'stoneWeight',
  netWeight: 'netWeight',
  touch: 'touch',
  pureWeight: 'pureWeight',
  rate: 'rate',
  amount: 'amount',
  categoryId: 'categoryId'
};

exports.Prisma.OldGoldSaleScalarFieldEnum = {
  id: 'id',
  invoiceNumber: 'invoiceNumber',
  customerId: 'customerId',
  supplierId: 'supplierId',
  saleDate: 'saleDate',
  totalAmount: 'totalAmount',
  totalPureWeight: 'totalPureWeight',
  remarks: 'remarks',
  status: 'status',
  branchId: 'branchId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.OldGoldSaleItemScalarFieldEnum = {
  id: 'id',
  oldGoldSaleId: 'oldGoldSaleId',
  barcodeId: 'barcodeId',
  description: 'description',
  grossWeight: 'grossWeight',
  stoneWeight: 'stoneWeight',
  netWeight: 'netWeight',
  touch: 'touch',
  pureWeight: 'pureWeight',
  rate: 'rate',
  amount: 'amount',
  categoryId: 'categoryId'
};

exports.Prisma.StockApprovalScalarFieldEnum = {
  id: 'id',
  approvalNumber: 'approvalNumber',
  customerId: 'customerId',
  supplierId: 'supplierId',
  date: 'date',
  status: 'status',
  remarks: 'remarks',
  totalWeight: 'totalWeight',
  totalPureWeight: 'totalPureWeight',
  branchId: 'branchId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.StockApprovalItemScalarFieldEnum = {
  id: 'id',
  approvalId: 'approvalId',
  productId: 'productId',
  quantity: 'quantity',
  grossWeight: 'grossWeight',
  netWeight: 'netWeight',
  pureWeight: 'pureWeight',
  status: 'status'
};

exports.Prisma.ApprovalVoucherScalarFieldEnum = {
  id: 'id',
  voucherNumber: 'voucherNumber',
  date: 'date',
  type: 'type',
  branchId: 'branchId',
  customerId: 'customerId',
  supplierId: 'supplierId',
  subTotal: 'subTotal',
  taxAmount: 'taxAmount',
  grandTotal: 'grandTotal',
  otherCharges: 'otherCharges',
  roundOffAmount: 'roundOffAmount',
  boardRate: 'boardRate',
  remarks: 'remarks',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.ApprovalVoucherItemScalarFieldEnum = {
  id: 'id',
  voucherId: 'voucherId',
  categoryId: 'categoryId',
  productName: 'productName',
  quantity: 'quantity',
  grossWeight: 'grossWeight',
  stoneWeight: 'stoneWeight',
  netWeight: 'netWeight',
  purity: 'purity',
  metalRate: 'metalRate',
  metalValue: 'metalValue',
  taxPercent: 'taxPercent',
  taxAmount: 'taxAmount',
  otherCharges: 'otherCharges',
  totalAmount: 'totalAmount'
};

exports.Prisma.BarcodeMasterScalarFieldEnum = {
  id: 'id',
  barcodeNo: 'barcodeNo',
  purchaseId: 'purchaseId',
  purchaseItemId: 'purchaseItemId',
  purchaseReturnId: 'purchaseReturnId',
  productId: 'productId',
  designId: 'designId',
  designCode: 'designCode',
  huid: 'huid',
  purity: 'purity',
  grossWeight: 'grossWeight',
  stoneWeight: 'stoneWeight',
  netWeight: 'netWeight',
  platinumWeight: 'platinumWeight',
  purchaseCost: 'purchaseCost',
  touch: 'touch',
  touchCode: 'touchCode',
  stoneCharge: 'stoneCharge',
  metalCost: 'metalCost',
  makingCost: 'makingCost',
  stoneCost: 'stoneCost',
  platinumCost: 'platinumCost',
  otherCost: 'otherCost',
  priceSpec: 'priceSpec',
  mcPercent: 'mcPercent',
  mcPerGram: 'mcPerGram',
  pieceRate: 'pieceRate',
  mrp: 'mrp',
  isMrpTaxInclusive: 'isMrpTaxInclusive',
  tagWeight: 'tagWeight',
  isTagWeightSet: 'isTagWeightSet',
  status: 'status',
  createdById: 'createdById',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
  branchId: 'branchId',
  saleId: 'saleId',
  quantity: 'quantity',
  isLocked: 'isLocked',
  lockedById: 'lockedById',
  lockedAt: 'lockedAt'
};

exports.Prisma.BarcodeReversalScalarFieldEnum = {
  id: 'id',
  barcodeNo: 'barcodeNo',
  purchaseId: 'purchaseId',
  purchaseItemId: 'purchaseItemId',
  productId: 'productId',
  productName: 'productName',
  categoryName: 'categoryName',
  supplierName: 'supplierName',
  grossWeight: 'grossWeight',
  stoneWeight: 'stoneWeight',
  netWeight: 'netWeight',
  quantity: 'quantity',
  reversalDate: 'reversalDate',
  reversalById: 'reversalById',
  reversalType: 'reversalType',
  branchId: 'branchId',
  purchaseInvoice: 'purchaseInvoice',
  designId: 'designId',
  designCode: 'designCode'
};

exports.Prisma.BarcodeHistoryScalarFieldEnum = {
  id: 'id',
  barcodeId: 'barcodeId',
  action: 'action',
  details: 'details',
  userId: 'userId',
  date: 'date'
};

exports.Prisma.BarcodeEditRequestScalarFieldEnum = {
  id: 'id',
  barcodeId: 'barcodeId',
  requestedById: 'requestedById',
  adminId: 'adminId',
  status: 'status',
  reason: 'reason',
  adminNote: 'adminNote',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.StockLedgerScalarFieldEnum = {
  id: 'id',
  barcodeId: 'barcodeId',
  barcodeNo: 'barcodeNo',
  inwardWt: 'inwardWt',
  outwardWt: 'outwardWt',
  balanceWt: 'balanceWt',
  quantity: 'quantity',
  createdAt: 'createdAt'
};

exports.Prisma.LabelTemplateScalarFieldEnum = {
  id: 'id',
  name: 'name',
  widthMm: 'widthMm',
  heightMm: 'heightMm',
  gapMm: 'gapMm',
  printerDpi: 'printerDpi',
  zplCode: 'zplCode',
  isDefault: 'isDefault',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.LabelElementScalarFieldEnum = {
  id: 'id',
  templateId: 'templateId',
  type: 'type',
  fieldName: 'fieldName',
  staticText: 'staticText',
  xPosition: 'xPosition',
  yPosition: 'yPosition',
  width: 'width',
  height: 'height',
  fontSize: 'fontSize',
  isBold: 'isBold',
  fontFamily: 'fontFamily',
  barcodeType: 'barcodeType',
  rotation: 'rotation'
};

exports.Prisma.WeighingScaleSettingScalarFieldEnum = {
  id: 'id',
  branchId: 'branchId',
  baudRate: 'baudRate',
  dataBits: 'dataBits',
  stopBits: 'stopBits',
  parity: 'parity',
  flowControl: 'flowControl',
  lineEnding: 'lineEnding',
  weightRegex: 'weightRegex',
  weightUnit: 'weightUnit',
  decimalPlaces: 'decimalPlaces',
  captureMode: 'captureMode',
  stabilityDelay: 'stabilityDelay',
  autoFillField: 'autoFillField',
  scaleName: 'scaleName',
  scaleModel: 'scaleModel',
  isActive: 'isActive',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.TDSScalarFieldEnum = {
  id: 'id',
  sectionCode: 'sectionCode',
  description: 'description',
  thresholdSingle: 'thresholdSingle',
  thresholdAggregate: 'thresholdAggregate',
  rateWithPan: 'rateWithPan',
  rateWithoutPan: 'rateWithoutPan',
  isActive: 'isActive',
  ledgerId: 'ledgerId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.PurchaseReturnScalarFieldEnum = {
  id: 'id',
  returnNumber: 'returnNumber',
  purchaseId: 'purchaseId',
  supplierId: 'supplierId',
  returnDate: 'returnDate',
  subTotal: 'subTotal',
  taxAmount: 'taxAmount',
  totalAmount: 'totalAmount',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
  paymentMethod: 'paymentMethod',
  balanceAmount: 'balanceAmount',
  paidAmount: 'paidAmount',
  roundOffAmount: 'roundOffAmount',
  branchId: 'branchId',
  purchaseTypeId: 'purchaseTypeId',
  transactionTypeId: 'transactionTypeId'
};

exports.Prisma.PurchaseReturnItemScalarFieldEnum = {
  id: 'id',
  purchaseReturnId: 'purchaseReturnId',
  productId: 'productId',
  quantity: 'quantity',
  grossWeight: 'grossWeight',
  stoneWeight: 'stoneWeight',
  netWeight: 'netWeight',
  purity: 'purity',
  pureWeight: 'pureWeight',
  makingCharges: 'makingCharges',
  stoneValue: 'stoneValue',
  taxPercent: 'taxPercent',
  taxAmount: 'taxAmount',
  unitCost: 'unitCost',
  totalCost: 'totalCost',
  barcodeId: 'barcodeId'
};

exports.Prisma.StoneTypeScalarFieldEnum = {
  id: 'id',
  name: 'name',
  isActive: 'isActive',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.StoneCutScalarFieldEnum = {
  id: 'id',
  name: 'name',
  isActive: 'isActive',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.StoneColorScalarFieldEnum = {
  id: 'id',
  name: 'name',
  isActive: 'isActive',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.StoneClarityScalarFieldEnum = {
  id: 'id',
  name: 'name',
  isActive: 'isActive',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.StoneMasterScalarFieldEnum = {
  id: 'id',
  name: 'name',
  typeId: 'typeId',
  defaultRate: 'defaultRate',
  cutId: 'cutId',
  colorId: 'colorId',
  clarityId: 'clarityId',
  caratRange: 'caratRange',
  description: 'description',
  isActive: 'isActive',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.PurchaseItemStoneScalarFieldEnum = {
  id: 'id',
  purchaseItemId: 'purchaseItemId',
  stoneId: 'stoneId',
  pieces: 'pieces',
  weight: 'weight',
  rate: 'rate',
  amount: 'amount',
  description: 'description',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
  unit: 'unit'
};

exports.Prisma.BarcodeStoneScalarFieldEnum = {
  id: 'id',
  barcodeId: 'barcodeId',
  stoneId: 'stoneId',
  pieces: 'pieces',
  weight: 'weight',
  rate: 'rate',
  amount: 'amount',
  description: 'description',
  unit: 'unit',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.SaleItemStoneScalarFieldEnum = {
  id: 'id',
  saleItemId: 'saleItemId',
  stoneId: 'stoneId',
  pieces: 'pieces',
  weight: 'weight',
  rate: 'rate',
  amount: 'amount',
  description: 'description',
  unit: 'unit',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.PurchaseItemPlatinumScalarFieldEnum = {
  id: 'id',
  purchaseItemId: 'purchaseItemId',
  pieces: 'pieces',
  weight: 'weight',
  rate: 'rate',
  amount: 'amount',
  purity: 'purity',
  description: 'description',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.BarcodePlatinumScalarFieldEnum = {
  id: 'id',
  barcodeId: 'barcodeId',
  pieces: 'pieces',
  weight: 'weight',
  rate: 'rate',
  amount: 'amount',
  purity: 'purity',
  description: 'description',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.OtherChargeScalarFieldEnum = {
  id: 'id',
  name: 'name',
  hsnCode: 'hsnCode',
  gstPercent: 'gstPercent',
  defaultRate: 'defaultRate',
  isActive: 'isActive',
  ledgerId: 'ledgerId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.NoteItemScalarFieldEnum = {
  id: 'id',
  voucherId: 'voucherId',
  description: 'description',
  hsnCode: 'hsnCode',
  quantity: 'quantity',
  rate: 'rate',
  amount: 'amount',
  gstPercent: 'gstPercent',
  gstAmount: 'gstAmount',
  totalAmount: 'totalAmount',
  otherChargeId: 'otherChargeId',
  ledgerId: 'ledgerId',
  tdsId: 'tdsId',
  tdsRate: 'tdsRate',
  tdsAmount: 'tdsAmount',
  createdAt: 'createdAt'
};

exports.Prisma.SqlQueryLogScalarFieldEnum = {
  id: 'id',
  query: 'query',
  userId: 'userId',
  createdAt: 'createdAt',
  status: 'status',
  errorMessage: 'errorMessage'
};

exports.Prisma.IntegrationConfigScalarFieldEnum = {
  id: 'id',
  name: 'name',
  dbPath: 'dbPath',
  password: 'password',
  updatedAt: 'updatedAt'
};

exports.Prisma.SyncHistoryScalarFieldEnum = {
  id: 'id',
  configId: 'configId',
  type: 'type',
  status: 'status',
  message: 'message',
  recordsProcessed: 'recordsProcessed',
  createdAt: 'createdAt'
};

exports.Prisma.StickyNoteScalarFieldEnum = {
  id: 'id',
  content: 'content',
  color: 'color',
  x: 'x',
  y: 'y',
  width: 'width',
  height: 'height',
  userId: 'userId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.VoucherSequenceScalarFieldEnum = {
  id: 'id',
  branchId: 'branchId',
  type: 'type',
  prefix: 'prefix',
  suffix: 'suffix',
  separator: 'separator',
  currentSequence: 'currentSequence',
  padding: 'padding',
  includeFiscalYear: 'includeFiscalYear',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.WholesalePriceLevelScalarFieldEnum = {
  id: 'id',
  name: 'name',
  description: 'description',
  isActive: 'isActive',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.WholesaleRateMasterScalarFieldEnum = {
  id: 'id',
  rateDate: 'rateDate',
  metalType: 'metalType',
  purity: 'purity',
  ratePerGram: 'ratePerGram',
  remarks: 'remarks',
  isActive: 'isActive',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.WholesaleInvoiceScalarFieldEnum = {
  id: 'id',
  invoiceNo: 'invoiceNo',
  financialYear: 'financialYear',
  invoiceDate: 'invoiceDate',
  partyId: 'partyId',
  salesmanId: 'salesmanId',
  priceLevelId: 'priceLevelId',
  rateMasterId: 'rateMasterId',
  creditDays: 'creditDays',
  dueDate: 'dueDate',
  currency: 'currency',
  remarks: 'remarks',
  rate995: 'rate995',
  totalGrossWeight: 'totalGrossWeight',
  totalNetWeight: 'totalNetWeight',
  totalItems: 'totalItems',
  subTotal: 'subTotal',
  billDiscount: 'billDiscount',
  totalTax: 'totalTax',
  roundOff: 'roundOff',
  grandTotal: 'grandTotal',
  oldGoldAmount: 'oldGoldAmount',
  status: 'status',
  branchId: 'branchId',
  createdById: 'createdById',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.WholesaleInvoiceItemScalarFieldEnum = {
  id: 'id',
  invoiceId: 'invoiceId',
  itemId: 'itemId',
  designCode: 'designCode',
  barcode: 'barcode',
  qty: 'qty',
  grossWeight: 'grossWeight',
  stoneWeightPS: 'stoneWeightPS',
  stoneWeightCS: 'stoneWeightCS',
  netWeight: 'netWeight',
  purity: 'purity',
  metalRate: 'metalRate',
  wastagePercent: 'wastagePercent',
  wastageWeight: 'wastageWeight',
  makingChargeType: 'makingChargeType',
  makingChargeRate: 'makingChargeRate',
  makingChargeAmount: 'makingChargeAmount',
  metalValue: 'metalValue',
  discountPercent: 'discountPercent',
  discountAmount: 'discountAmount',
  taxableAmount: 'taxableAmount',
  taxPercent: 'taxPercent',
  taxAmount: 'taxAmount',
  finalAmount: 'finalAmount',
  rate995: 'rate995',
  sku: 'sku',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.PosLegacySaleItemScalarFieldEnum = {
  prisma_id: 'prisma_id',
  ID: 'ID',
  CustomerID: 'CustomerID',
  BARCODE: 'BARCODE',
  Product: 'Product',
  Model: 'Model',
  Quantity: 'Quantity',
  Grossweight: 'Grossweight',
  Stoneweight: 'Stoneweight',
  Netweight: 'Netweight',
  MC: 'MC',
  MCpergram: 'MCpergram',
  Peacerate: 'Peacerate',
  Silverbrate: 'Silverbrate',
  Metalvalue: 'Metalvalue',
  MCvalue: 'MCvalue',
  MCPERGRAMVALUUE: 'MCPERGRAMVALUUE',
  TOTALAMOUNT: 'TOTALAMOUNT',
  PURCHASECCOST: 'PURCHASECCOST',
  STATUS: 'STATUS',
  Supplier: 'Supplier',
  Purchaserate: 'Purchaserate',
  Item: 'Item',
  Purchaseno: 'Purchaseno',
  STID: 'STID',
  TotalMC: 'TotalMC',
  bBalanceqty: 'bBalanceqty',
  bBalancewt: 'bBalancewt',
  Stockmode: 'Stockmode',
  Billreturn: 'Billreturn',
  BID: 'BID',
  Grandtotal: 'Grandtotal',
  TAXBILL: 'TAXBILL',
  Barcodetax: 'Barcodetax',
  Stonecharge: 'Stonecharge',
  HSN: 'HSN',
  MetalGp: 'MetalGp',
  PurchaseMC: 'PurchaseMC',
  Totalmcvalue: 'Totalmcvalue',
  MCGP: 'MCGP',
  STtype: 'STtype',
  Caratweight: 'Caratweight',
  Ctcharge: 'Ctcharge',
  Currentvalue: 'Currentvalue',
  Stockapprove: 'Stockapprove',
  Tagwt: 'Tagwt',
  Cancel: 'Cancel',
  Lessweight: 'Lessweight',
  Oldamount: 'Oldamount',
  Saletype: 'Saletype',
  Oldgrossweight: 'Oldgrossweight',
  Saleweight: 'Saleweight',
  Metalcost: 'Metalcost',
  Customername: 'Customername',
  Ogtype: 'Ogtype',
  SlNo: 'SlNo',
  OGSlno: 'OGSlno',
  Sltype: 'Sltype',
  Returnnetamount: 'Returnnetamount',
  Returndiscount: 'Returndiscount',
  ReturnGST: 'ReturnGST',
  Returntotalamount: 'Returntotalamount',
  Returnweight: 'Returnweight',
  Returnstone: 'Returnstone',
  Returncessamount: 'Returncessamount',
  PRFX: 'PRFX',
  Linenumber: 'Linenumber',
  ReturnID: 'ReturnID',
  Stockupdated: 'Stockupdated',
  Srstockmode: 'Srstockmode',
  SRBID: 'SRBID',
  EntryDatestamp: 'EntryDatestamp',
  Entrytimestamp: 'Entrytimestamp',
  Discountpercentage: 'Discountpercentage',
  Afterdiscmc: 'Afterdiscmc',
  Packagedist: 'Packagedist',
  ActuelMC: 'ActuelMC',
  Discounttype: 'Discounttype',
  HUID: 'HUID',
  GSTreturn: 'GSTreturn',
  GSTpercentage: 'GSTpercentage',
  GSTamount: 'GSTamount',
  Stonecaraterate: 'Stonecaraterate',
  Purity: 'Purity',
  Sellrate: 'Sellrate',
  Totalvalues: 'Totalvalues',
  Includingtax: 'Includingtax',
  Salenetweight: 'Salenetweight',
  Srincludingtax: 'Srincludingtax',
  Estimateproduct: 'Estimateproduct',
  Linediscgram: 'Linediscgram',
  Discount: 'Discount',
  Datasynced: 'Datasynced',
  Billstoneweight: 'Billstoneweight',
  MCPER: 'MCPER',
  VA: 'VA',
  Description: 'Description',
  Afterdiscountmc: 'Afterdiscountmc',
  Afterdiscountbilltotal: 'Afterdiscountbilltotal',
  AfterdiscountGSt: 'AfterdiscountGSt',
  AfterDiscountInvoicetotal: 'AfterDiscountInvoicetotal',
  Syncitem: 'Syncitem',
  Wastage: 'Wastage',
  EstimateMC: 'EstimateMC',
  EstimateTotal: 'EstimateTotal',
  Estimatetotalvalue: 'Estimatetotalvalue',
  TotalPurchasecost: 'TotalPurchasecost',
  BillID: 'BillID',
  Afterdiscpercentage: 'Afterdiscpercentage',
  PromoVA: 'PromoVA',
  MCDiffrence: 'MCDiffrence',
  PVA: 'PVA',
  Transferstatus: 'Transferstatus',
  TCH: 'TCH',
  Linedisamount: 'Linedisamount',
  InvoiceVa: 'InvoiceVa',
  AfterMC: 'AfterMC',
  Masterno: 'Masterno',
  SRGST: 'SRGST',
  SRGAMNT: 'SRGAMNT',
  UN: 'UN',
  Pureweight: 'Pureweight',
  OGPure: 'OGPure',
  Balanceweight: 'Balanceweight',
  CustomerOrder: 'CustomerOrder',
  Notes: 'Notes',
  SKT: 'SKT',
  Conversion: 'Conversion',
  Mccollected: 'Mccollected',
  MC9168: 'MC9168',
  RawRCV: 'RawRCV',
  OgConverstion: 'OgConverstion',
  OldNetweight: 'OldNetweight',
  Oldstoneweight: 'Oldstoneweight',
  Sortingweight: 'Sortingweight',
  Sortingpureweight: 'Sortingpureweight',
  GrandtotalMC: 'GrandtotalMC',
  Afterdiscfinalmc: 'Afterdiscfinalmc',
  BullionBKID: 'BullionBKID',
  ReturnMaking: 'ReturnMaking',
  Returnstonerate: 'Returnstonerate',
  GrossProfit: 'GrossProfit',
  OTHER: 'OTHER',
  Currentrate: 'Currentrate',
  HUIDCHARGE: 'HUIDCHARGE',
  STOCKCODE: 'STOCKCODE',
  InvoiceValue: 'InvoiceValue',
  TaxableValue: 'TaxableValue',
  GSTRate: 'GSTRate',
  Conv: 'Conv',
  GSTLS: 'GSTLS',
  f_995rate: 'f_995rate',
  MCPR: 'MCPR',
  MCPURE: 'MCPURE',
  SGST: 'SGST',
  SRCGST: 'SRCGST',
  GSTSPLIT: 'GSTSPLIT',
  Purity1: 'Purity1',
  TotalHUID: 'TotalHUID'
};

exports.Prisma.PosLegacySaleScalarFieldEnum = {
  prisma_id: 'prisma_id',
  CustomerID: 'CustomerID',
  Customername: 'Customername',
  Mobilenumber: 'Mobilenumber',
  Address: 'Address',
  Address1: 'Address1',
  Address2: 'Address2',
  Billingdate: 'Billingdate',
  Saved: 'Saved',
  DT: 'DT',
  Invoicenumber: 'Invoicenumber',
  Tax: 'Tax',
  Discount: 'Discount',
  Billtype: 'Billtype',
  Billingtype: 'Billingtype',
  Salesman: 'Salesman',
  Cancelled: 'Cancelled',
  TAXBILL: 'TAXBILL',
  First: 'First',
  Documentnumber: 'Documentnumber',
  Posted: 'Posted',
  Finyear: 'Finyear',
  Time: 'Time',
  Taxinvoice: 'Taxinvoice',
  KFC: 'KFC',
  Pannumber: 'Pannumber',
  Salecustomer: 'Salecustomer',
  CUSTNO: 'CUSTNO',
  Canceleduser: 'Canceleduser',
  Canceleddate: 'Canceleddate',
  Billstatus: 'Billstatus',
  Canceltime: 'Canceltime',
  REF: 'REF',
  Masterno: 'Masterno',
  OGBill: 'OGBill',
  Olddocument: 'Olddocument',
  DP: 'DP',
  Oldinvoice: 'Oldinvoice',
  Cash: 'Cash',
  Converted: 'Converted',
  Returndocument: 'Returndocument',
  Saleinvoiceno: 'Saleinvoiceno',
  Saledate: 'Saledate',
  SaleCustomerID: 'SaleCustomerID',
  SRPRFX: 'SRPRFX',
  Returninvoice: 'Returninvoice',
  DTZ: 'DTZ',
  EntryDatestamp: 'EntryDatestamp',
  Entrytimestamp: 'Entrytimestamp',
  Packageapplied: 'Packageapplied',
  Discountapplied: 'Discountapplied',
  Estimated: 'Estimated',
  Invoicelogo: 'Invoicelogo',
  Item: 'Item',
  Companycode: 'Companycode',
  GSTIN: 'GSTIN',
  PAN: 'PAN',
  Billitem: 'Billitem',
  Repost: 'Repost',
  SyncID: 'SyncID',
  Saletype: 'Saletype',
  Deliveryaddress: 'Deliveryaddress',
  Deliveryaddress1: 'Deliveryaddress1',
  Deliveryaddress2: 'Deliveryaddress2',
  State: 'State',
  Statecode: 'Statecode',
  DeviceID: 'DeviceID',
  Employeecode: 'Employeecode',
  Bankname1: 'Bankname1',
  IFSC: 'IFSC',
  BankAccount: 'BankAccount',
  BankBranch: 'BankBranch',
  FaItem: 'FaItem',
  Unittype: 'Unittype',
  Costcenter: 'Costcenter',
  Remarks: 'Remarks',
  MCITEm: 'MCITEm',
  Stoneitem: 'Stoneitem',
  DiscItem: 'DiscItem',
  SRItem: 'SRItem',
  Billmonth: 'Billmonth',
  CStatecode: 'CStatecode',
  Diffstate: 'Diffstate',
  IGST: 'IGST',
  Bankname: 'Bankname',
  Pincode: 'Pincode'
};

exports.Prisma.PosLegacyPaymentScalarFieldEnum = {
  prisma_id: 'prisma_id',
  ID: 'ID',
  CustomerID: 'CustomerID',
  Invoicenumber: 'Invoicenumber',
  Bycash: 'Bycash',
  Bycard: 'Bycard',
  Bycredit: 'Bycredit',
  Bank: 'Bank',
  Cardnumber: 'Cardnumber',
  Creditduedate: 'Creditduedate',
  Billgrossamount: 'Billgrossamount',
  Discount: 'Discount',
  Tax: 'Tax',
  KFC: 'KFC',
  Cessamount: 'Cessamount',
  Silverrate: 'Silverrate',
  Goldrate: 'Goldrate',
  Advance: 'Advance',
  Oldgold: 'Oldgold',
  Roundof: 'Roundof',
  TAXBILL: 'TAXBILL',
  Accounthead: 'Accounthead',
  Accountnumber: 'Accountnumber',
  Approved: 'Approved',
  Expencetype: 'Expencetype',
  Accountpost: 'Accountpost',
  inv: 'inv',
  Fg: 'Fg',
  Totalcredit: 'Totalcredit',
  Customername: 'Customername',
  Mobilenumber: 'Mobilenumber',
  sc: 'sc',
  Type: 'Type',
  Credittype: 'Credittype',
  Settlledamount: 'Settlledamount',
  Balancecredit: 'Balancecredit',
  Salecustomerno: 'Salecustomerno',
  SGST: 'SGST',
  CGST: 'CGST',
  Clear: 'Clear',
  ACC: 'ACC',
  Customerdetails: 'Customerdetails',
  Salesreturn: 'Salesreturn',
  ReturnGST: 'ReturnGST',
  Returncess: 'Returncess',
  Returnnetamount: 'Returnnetamount',
  Manuel: 'Manuel',
  Netamount: 'Netamount',
  Totalvalue: 'Totalvalue',
  Balanceamount: 'Balanceamount',
  Updated: 'Updated',
  UTRnumber: 'UTRnumber',
  RTGSamount: 'RTGSamount',
  Totalcollection: 'Totalcollection',
  Taxablevalue: 'Taxablevalue',
  Billanetpay: 'Billanetpay',
  Totalpayment: 'Totalpayment',
  Ledgername: 'Ledgername',
  Payment: 'Payment',
  Entrytype: 'Entrytype',
  Remarks: 'Remarks',
  Entrydate: 'Entrydate',
  Reciept: 'Reciept',
  Paymentmode: 'Paymentmode',
  PurchaseID: 'PurchaseID',
  Payedamount: 'Payedamount',
  Customerpayed: 'Customerpayed',
  Srpayed: 'Srpayed',
  ReturnGSTsplit: 'ReturnGSTsplit',
  Careofcredit: 'Careofcredit',
  Creditallowed: 'Creditallowed',
  Totalbankpayment: 'Totalbankpayment',
  Accountpostcash: 'Accountpostcash',
  Accountpostbank: 'Accountpostbank',
  Accountpostdiscount: 'Accountpostdiscount',
  Accountpostcredit: 'Accountpostcredit',
  Accountpostnegativebank: 'Accountpostnegativebank',
  Addroundof: 'Addroundof',
  Accpostroundof: 'Accpostroundof',
  AccountpostSR: 'AccountpostSR',
  NetOG: 'NetOG',
  Companystate: 'Companystate',
  Customerstate: 'Customerstate'
};

exports.Prisma.StockVerificationScalarFieldEnum = {
  id: 'id',
  branchId: 'branchId',
  status: 'status',
  startDate: 'startDate',
  endDate: 'endDate',
  verifiedById: 'verifiedById',
  filters: 'filters',
  remarks: 'remarks',
  totalSystemQty: 'totalSystemQty',
  totalSystemWt: 'totalSystemWt',
  totalScannedQty: 'totalScannedQty',
  totalScannedWt: 'totalScannedWt',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.StockVerificationItemScalarFieldEnum = {
  id: 'id',
  verificationId: 'verificationId',
  barcode: 'barcode',
  scannedAt: 'scannedAt',
  status: 'status',
  systemGrossWt: 'systemGrossWt',
  systemNetWt: 'systemNetWt',
  systemStoneWt: 'systemStoneWt',
  scannedGrossWt: 'scannedGrossWt',
  scannedNetWt: 'scannedNetWt',
  scannedStoneWt: 'scannedStoneWt',
  isEdited: 'isEdited',
  productId: 'productId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.AdvancePlanMasterScalarFieldEnum = {
  id: 'id',
  planName: 'planName',
  advanceFrom: 'advanceFrom',
  advanceTo: 'advanceTo',
  days: 'days',
  isActive: 'isActive',
  branchId: 'branchId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.CustomerAdvanceScalarFieldEnum = {
  id: 'id',
  advanceNumber: 'advanceNumber',
  advanceDate: 'advanceDate',
  dueDate: 'dueDate',
  customerId: 'customerId',
  salesmanId: 'salesmanId',
  branchId: 'branchId',
  advancePlanId: 'advancePlanId',
  purity: 'purity',
  goldRate: 'goldRate',
  bookingWeight: 'bookingWeight',
  actualWeight: 'actualWeight',
  bookingPercentage: 'bookingPercentage',
  advanceAmount: 'advanceAmount',
  paidAmount: 'paidAmount',
  balanceAmount: 'balanceAmount',
  paymentMethod: 'paymentMethod',
  remarks: 'remarks',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.JobCardScalarFieldEnum = {
  id: 'id',
  jobCardNumber: 'jobCardNumber',
  date: 'date',
  targetDate: 'targetDate',
  modelId: 'modelId',
  quantity: 'quantity',
  expectedWeight: 'expectedWeight',
  remarks: 'remarks',
  status: 'status',
  branchId: 'branchId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.ProductionIssueScalarFieldEnum = {
  id: 'id',
  issueNumber: 'issueNumber',
  date: 'date',
  jobCardId: 'jobCardId',
  workerId: 'workerId',
  status: 'status',
  remarks: 'remarks',
  branchId: 'branchId',
  processTypeId: 'processTypeId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.ProductionIssueItemScalarFieldEnum = {
  id: 'id',
  issueId: 'issueId',
  productId: 'productId',
  stoneId: 'stoneId',
  quantity: 'quantity',
  weight: 'weight',
  purity: 'purity',
  pureWeight: 'pureWeight'
};

exports.Prisma.ProductionReceiptScalarFieldEnum = {
  id: 'id',
  receiptNumber: 'receiptNumber',
  date: 'date',
  jobCardId: 'jobCardId',
  issueId: 'issueId',
  workerId: 'workerId',
  branchId: 'branchId',
  wastageWeight: 'wastageWeight',
  pureWeight: 'pureWeight',
  remarks: 'remarks',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.ProductionReceiptItemScalarFieldEnum = {
  id: 'id',
  receiptId: 'receiptId',
  productId: 'productId',
  quantity: 'quantity',
  weight: 'weight',
  purity: 'purity',
  pureWeight: 'pureWeight',
  isSemiFinished: 'isSemiFinished'
};

exports.Prisma.MeltingVoucherScalarFieldEnum = {
  id: 'id',
  voucherNumber: 'voucherNumber',
  date: 'date',
  jobCardId: 'jobCardId',
  inputWeight: 'inputWeight',
  outputWeight: 'outputWeight',
  wastage: 'wastage',
  mixMetalWeight: 'mixMetalWeight',
  workerId: 'workerId',
  branchId: 'branchId',
  remarks: 'remarks',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.MeltingVoucherItemScalarFieldEnum = {
  id: 'id',
  meltingId: 'meltingId',
  productId: 'productId',
  weight: 'weight',
  purity: 'purity',
  pureWeight: 'pureWeight'
};

exports.Prisma.StoneSettingVoucherScalarFieldEnum = {
  id: 'id',
  voucherNumber: 'voucherNumber',
  date: 'date',
  jobCardId: 'jobCardId',
  workerId: 'workerId',
  branchId: 'branchId',
  remarks: 'remarks',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.PolishingVoucherScalarFieldEnum = {
  id: 'id',
  voucherNumber: 'voucherNumber',
  date: 'date',
  jobCardId: 'jobCardId',
  workerId: 'workerId',
  branchId: 'branchId',
  remarks: 'remarks',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.SchemeMasterScalarFieldEnum = {
  id: 'id',
  name: 'name',
  description: 'description',
  durationMonths: 'durationMonths',
  emiType: 'emiType',
  emiAmount: 'emiAmount',
  bonusType: 'bonusType',
  bonusValue: 'bonusValue',
  isActive: 'isActive',
  allowGoldWeight: 'allowGoldWeight',
  branchId: 'branchId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
  appNumberPrefix: 'appNumberPrefix',
  appNumberStarting: 'appNumberStarting',
  emiReceiptPrefix: 'emiReceiptPrefix',
  emiReceiptStarting: 'emiReceiptStarting',
  includeFYInAppNumber: 'includeFYInAppNumber',
  includeFYInEMIReceipt: 'includeFYInEMIReceipt'
};

exports.Prisma.SchemeRegistrationScalarFieldEnum = {
  id: 'id',
  accountNumber: 'accountNumber',
  customerId: 'customerId',
  schemeId: 'schemeId',
  startDate: 'startDate',
  status: 'status',
  totalPaidAmount: 'totalPaidAmount',
  totalGoldWeight: 'totalGoldWeight',
  remarks: 'remarks',
  branchId: 'branchId',
  salesmanId: 'salesmanId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
  bankAccountNo: 'bankAccountNo',
  bankBranch: 'bankBranch',
  bankIfsc: 'bankIfsc',
  bankName: 'bankName',
  guardianName: 'guardianName',
  guardianRelation: 'guardianRelation',
  idProofNumber: 'idProofNumber',
  idProofType: 'idProofType',
  idProofUrl: 'idProofUrl',
  isMinor: 'isMinor',
  nomineeName: 'nomineeName',
  nomineePhone: 'nomineePhone',
  nomineeRelation: 'nomineeRelation',
  customerPhotoUrl: 'customerPhotoUrl',
  closeOtp: 'closeOtp',
  closeOtpExpiresAt: 'closeOtpExpiresAt'
};

exports.Prisma.SchemeEMIScalarFieldEnum = {
  id: 'id',
  registrationId: 'registrationId',
  emiNumber: 'emiNumber',
  amount: 'amount',
  goldWeight: 'goldWeight',
  goldRate: 'goldRate',
  paymentDate: 'paymentDate',
  paymentId: 'paymentId',
  remarks: 'remarks',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
  receiptNumber: 'receiptNumber',
  status: 'status'
};

exports.Prisma.SchemeCancellationRequestScalarFieldEnum = {
  id: 'id',
  emiId: 'emiId',
  requestedById: 'requestedById',
  adminId: 'adminId',
  status: 'status',
  reason: 'reason',
  adminNote: 'adminNote',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.CustomerFeedbackScalarFieldEnum = {
  id: 'id',
  customerId: 'customerId',
  saleId: 'saleId',
  userId: 'userId',
  salesmanId: 'salesmanId',
  rating: 'rating',
  experience: 'experience',
  feedback: 'feedback',
  source: 'source',
  collectedAt: 'collectedAt',
  branchId: 'branchId'
};

exports.Prisma.ModuleScalarFieldEnum = {
  id: 'id',
  key: 'key',
  name: 'name',
  group: 'group',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.StockReceiptScalarFieldEnum = {
  id: 'id',
  receiptNo: 'receiptNo',
  receiptDate: 'receiptDate',
  receiptType: 'receiptType',
  supplierId: 'supplierId',
  branchId: 'branchId',
  fromBranchId: 'fromBranchId',
  jobCardId: 'jobCardId',
  invoiceNo: 'invoiceNo',
  invoiceDate: 'invoiceDate',
  receivedById: 'receivedById',
  remarks: 'remarks',
  status: 'status',
  totalGrossWt: 'totalGrossWt',
  totalStoneWt: 'totalStoneWt',
  totalNetWt: 'totalNetWt',
  totalValue: 'totalValue',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.StockReceiptItemScalarFieldEnum = {
  id: 'id',
  receiptId: 'receiptId',
  skuCode: 'skuCode',
  barcodeId: 'barcodeId',
  productId: 'productId',
  modelId: 'modelId',
  modelName: 'modelName',
  categoryName: 'categoryName',
  purity: 'purity',
  grossWeight: 'grossWeight',
  stoneWeight: 'stoneWeight',
  netWeight: 'netWeight',
  makingCharge: 'makingCharge',
  goldRate: 'goldRate',
  goldCost: 'goldCost',
  stoneCost: 'stoneCost',
  makingCost: 'makingCost',
  otherCharges: 'otherCharges',
  totalCost: 'totalCost',
  salePrice: 'salePrice',
  purityVerified: 'purityVerified',
  weightVerified: 'weightVerified',
  stoneVerified: 'stoneVerified',
  hallmarkVerified: 'hallmarkVerified'
};

exports.Prisma.StockReceiptStoneScalarFieldEnum = {
  id: 'id',
  receiptItemId: 'receiptItemId',
  stoneType: 'stoneType',
  pieces: 'pieces',
  weight: 'weight',
  rate: 'rate',
  amount: 'amount'
};

exports.Prisma.OnlineSaleScalarFieldEnum = {
  id: 'id',
  transferNo: 'transferNo',
  fromBranchId: 'fromBranchId',
  toBranchId: 'toBranchId',
  transferType: 'transferType',
  status: 'status',
  transferDate: 'transferDate',
  remarks: 'remarks',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
  createdById: 'createdById',
  approvedById: 'approvedById',
  approvedAt: 'approvedAt',
  dispatchedAt: 'dispatchedAt',
  receivedById: 'receivedById',
  receivedAt: 'receivedAt',
  totalGrossWt: 'totalGrossWt',
  totalNetWt: 'totalNetWt',
  totalStoneWt: 'totalStoneWt',
  totalValue: 'totalValue'
};

exports.Prisma.OnlineSaleItemScalarFieldEnum = {
  id: 'id',
  transferId: 'transferId',
  productId: 'productId',
  barcodeId: 'barcodeId',
  barcodeNo: 'barcodeNo',
  quantity: 'quantity',
  unitCost: 'unitCost',
  taxPercent: 'taxPercent',
  taxAmount: 'taxAmount',
  totalCost: 'totalCost',
  grossWeight: 'grossWeight',
  netWeight: 'netWeight',
  stoneWeight: 'stoneWeight',
  metalCost: 'metalCost',
  stoneCost: 'stoneCost',
  makingCost: 'makingCost',
  salePrice: 'salePrice',
  purity: 'purity',
  designCode: 'designCode',
  modelName: 'modelName',
  categoryName: 'categoryName'
};

exports.Prisma.OnlineSaleReceiveScalarFieldEnum = {
  id: 'id',
  receiptNo: 'receiptNo',
  receiptDate: 'receiptDate',
  receiptType: 'receiptType',
  supplierId: 'supplierId',
  branchId: 'branchId',
  fromBranchId: 'fromBranchId',
  jobCardId: 'jobCardId',
  invoiceNo: 'invoiceNo',
  invoiceDate: 'invoiceDate',
  receivedById: 'receivedById',
  remarks: 'remarks',
  status: 'status',
  totalGrossWt: 'totalGrossWt',
  totalStoneWt: 'totalStoneWt',
  totalNetWt: 'totalNetWt',
  totalValue: 'totalValue',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.OnlineSaleReceiveItemScalarFieldEnum = {
  id: 'id',
  receiptId: 'receiptId',
  skuCode: 'skuCode',
  barcodeId: 'barcodeId',
  productId: 'productId',
  modelId: 'modelId',
  modelName: 'modelName',
  categoryName: 'categoryName',
  purity: 'purity',
  grossWeight: 'grossWeight',
  stoneWeight: 'stoneWeight',
  netWeight: 'netWeight',
  makingCharge: 'makingCharge',
  goldRate: 'goldRate',
  goldCost: 'goldCost',
  stoneCost: 'stoneCost',
  makingCost: 'makingCost',
  otherCharges: 'otherCharges',
  totalCost: 'totalCost',
  salePrice: 'salePrice',
  purityVerified: 'purityVerified',
  weightVerified: 'weightVerified',
  stoneVerified: 'stoneVerified',
  hallmarkVerified: 'hallmarkVerified'
};

exports.Prisma.OnlineSaleReceiveStoneScalarFieldEnum = {
  id: 'id',
  receiptItemId: 'receiptItemId',
  stoneType: 'stoneType',
  pieces: 'pieces',
  weight: 'weight',
  rate: 'rate',
  amount: 'amount'
};

exports.Prisma.CustomerRepairScalarFieldEnum = {
  id: 'id',
  repairNo: 'repairNo',
  customerId: 'customerId',
  branchId: 'branchId',
  receivedById: 'receivedById',
  receivedDate: 'receivedDate',
  expectedDeliveryDate: 'expectedDeliveryDate',
  status: 'status',
  totalEstimatedCost: 'totalEstimatedCost',
  totalFinalCost: 'totalFinalCost',
  advancePaid: 'advancePaid',
  remarks: 'remarks',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.HallmarkIssueScalarFieldEnum = {
  id: 'id',
  issueNo: 'issueNo',
  branchId: 'branchId',
  supplierId: 'supplierId',
  issuedById: 'issuedById',
  issueDate: 'issueDate',
  expectedReturnDate: 'expectedReturnDate',
  status: 'status',
  totalGrossWt: 'totalGrossWt',
  totalNetWt: 'totalNetWt',
  totalPieces: 'totalPieces',
  remarks: 'remarks',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
  categoryId: 'categoryId'
};

exports.Prisma.HallmarkIssueItemScalarFieldEnum = {
  id: 'id',
  hallmarkIssueId: 'hallmarkIssueId',
  itemName: 'itemName',
  purity: 'purity',
  grossWeight: 'grossWeight',
  netWeight: 'netWeight',
  pieces: 'pieces'
};

exports.Prisma.HallmarkReceiptScalarFieldEnum = {
  id: 'id',
  receiptNo: 'receiptNo',
  branchId: 'branchId',
  supplierId: 'supplierId',
  hallmarkIssueId: 'hallmarkIssueId',
  receivedById: 'receivedById',
  receiptDate: 'receiptDate',
  totalHallmarkCharges: 'totalHallmarkCharges',
  remarks: 'remarks',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
  categoryId: 'categoryId'
};

exports.Prisma.HallmarkReceiptItemScalarFieldEnum = {
  id: 'id',
  hallmarkReceiptId: 'hallmarkReceiptId',
  hallmarkIssueItemId: 'hallmarkIssueItemId',
  receivedGrossWt: 'receivedGrossWt',
  receivedNetWt: 'receivedNetWt',
  receivedPieces: 'receivedPieces',
  huid: 'huid',
  hallmarkCharge: 'hallmarkCharge'
};

exports.Prisma.CustomerRepairItemScalarFieldEnum = {
  id: 'id',
  repairId: 'repairId',
  itemName: 'itemName',
  description: 'description',
  repairType: 'repairType',
  grossWeight: 'grossWeight',
  netWeight: 'netWeight',
  purity: 'purity',
  condition: 'condition',
  issues: 'issues',
  estimatedCost: 'estimatedCost',
  finalCost: 'finalCost',
  images: 'images'
};

exports.Prisma.ExternalIntegrationScalarFieldEnum = {
  id: 'id',
  provider: 'provider',
  branchId: 'branchId',
  title: 'title',
  iconUrl: 'iconUrl',
  clientId: 'clientId',
  clientSecret: 'clientSecret',
  terminalCode: 'terminalCode',
  merchandiseCode: 'merchandiseCode',
  isSandbox: 'isSandbox',
  isActive: 'isActive',
  config: 'config',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.CustomerKYCScalarFieldEnum = {
  id: 'id',
  customerId: 'customerId',
  fullName: 'fullName',
  nationality: 'nationality',
  emiratesId: 'emiratesId',
  passportNumber: 'passportNumber',
  dateOfBirth: 'dateOfBirth',
  riskLevel: 'riskLevel',
  pepFlag: 'pepFlag',
  sanctionsStatus: 'sanctionsStatus',
  verified: 'verified',
  verifiedAt: 'verifiedAt',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.AMLTransactionCheckScalarFieldEnum = {
  id: 'id',
  transactionId: 'transactionId',
  transactionType: 'transactionType',
  customerId: 'customerId',
  transactionAmount: 'transactionAmount',
  riskScore: 'riskScore',
  flagged: 'flagged',
  reason: 'reason',
  status: 'status',
  approvedBy: 'approvedBy',
  approvedAt: 'approvedAt',
  createdAt: 'createdAt'
};

exports.Prisma.SuspiciousTransactionReportScalarFieldEnum = {
  id: 'id',
  transactionId: 'transactionId',
  customerId: 'customerId',
  reportReason: 'reportReason',
  reported: 'reported',
  reportedAt: 'reportedAt',
  status: 'status',
  createdAt: 'createdAt'
};

exports.Prisma.AMLAuditLogScalarFieldEnum = {
  id: 'id',
  action: 'action',
  userId: 'userId',
  details: 'details',
  ipAddress: 'ipAddress',
  createdAt: 'createdAt'
};

exports.Prisma.VoucherOtpRequestScalarFieldEnum = {
  id: 'id',
  customerId: 'customerId',
  branchId: 'branchId',
  requestedById: 'requestedById',
  verifiedById: 'verifiedById',
  status: 'status',
  otp: 'otp',
  expiresAt: 'expiresAt',
  amount: 'amount',
  weight: 'weight',
  metalRate: 'metalRate',
  dueDate: 'dueDate',
  planName: 'planName',
  identifiers: 'identifiers',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.SortOrder = {
  asc: 'asc',
  desc: 'desc'
};

exports.Prisma.NullableJsonNullValueInput = {
  DbNull: Prisma.DbNull,
  JsonNull: Prisma.JsonNull
};

exports.Prisma.JsonNullValueInput = {
  JsonNull: Prisma.JsonNull
};

exports.Prisma.QueryMode = {
  default: 'default',
  insensitive: 'insensitive'
};

exports.Prisma.JsonNullValueFilter = {
  DbNull: Prisma.DbNull,
  JsonNull: Prisma.JsonNull,
  AnyNull: Prisma.AnyNull
};

exports.Prisma.NullsOrder = {
  first: 'first',
  last: 'last'
};
exports.SchemeEMIType = exports.$Enums.SchemeEMIType = {
  FIXED: 'FIXED',
  FLEXIBLE: 'FLEXIBLE',
  MULTIPLIER: 'MULTIPLIER'
};

exports.SchemeBonusType = exports.$Enums.SchemeBonusType = {
  PERCENTAGE: 'PERCENTAGE'
};

exports.Prisma.ModelName = {
  User: 'User',
  Branch: 'Branch',
  CalculationProfile: 'CalculationProfile',
  ModuleFormula: 'ModuleFormula',
  Order: 'Order',
  OrderItem: 'OrderItem',
  CompanyProfile: 'CompanyProfile',
  TaxFreeTransaction: 'TaxFreeTransaction',
  PlanetConfig: 'PlanetConfig',
  State: 'State',
  ProcessType: 'ProcessType',
  Customer: 'Customer',
  TouristCustomer: 'TouristCustomer',
  Supplier: 'Supplier',
  Category: 'Category',
  SubCategory: 'SubCategory',
  Product: 'Product',
  Brand: 'Brand',
  ProductStock: 'ProductStock',
  Purchase: 'Purchase',
  PurchaseItem: 'PurchaseItem',
  Sale: 'Sale',
  SaleItem: 'SaleItem',
  SaleEditRequest: 'SaleEditRequest',
  PosEditRequest: 'PosEditRequest',
  Expense: 'Expense',
  Payment: 'Payment',
  Quotation: 'Quotation',
  QuotationItem: 'QuotationItem',
  StockTransfer: 'StockTransfer',
  StockTransferItem: 'StockTransferItem',
  BarcodeSetting: 'BarcodeSetting',
  PosterTemplate: 'PosterTemplate',
  EmployeeProfile: 'EmployeeProfile',
  BiometricMachine: 'BiometricMachine',
  BiometricLog: 'BiometricLog',
  Designation: 'Designation',
  Department: 'Department',
  Attendance: 'Attendance',
  LeaveRequest: 'LeaveRequest',
  LeaveType: 'LeaveType',
  Payroll: 'Payroll',
  Lead: 'Lead',
  CRMStage: 'CRMStage',
  Deal: 'Deal',
  CRMTask: 'CRMTask',
  MissPunchRequest: 'MissPunchRequest',
  SalaryAdvance: 'SalaryAdvance',
  AccountGroup: 'AccountGroup',
  Ledger: 'Ledger',
  BranchLedgerBalance: 'BranchLedgerBalance',
  TransactionPosting: 'TransactionPosting',
  Voucher: 'Voucher',
  JournalEntry: 'JournalEntry',
  FinancialYear: 'FinancialYear',
  GSTSettings: 'GSTSettings',
  DeliveryChallan: 'DeliveryChallan',
  DeliveryChallanItem: 'DeliveryChallanItem',
  Bank: 'Bank',
  WhatsAppSetting: 'WhatsAppSetting',
  WhatsAppLog: 'WhatsAppLog',
  Terminal: 'Terminal',
  SystemSetting: 'SystemSetting',
  ChatMessage: 'ChatMessage',
  Notification: 'Notification',
  MetalPrice: 'MetalPrice',
  ProductModel: 'ProductModel',
  PurchaseType: 'PurchaseType',
  TransactionType: 'TransactionType',
  OldGoldPurchase: 'OldGoldPurchase',
  OldGoldItem: 'OldGoldItem',
  OldGoldSale: 'OldGoldSale',
  OldGoldSaleItem: 'OldGoldSaleItem',
  StockApproval: 'StockApproval',
  StockApprovalItem: 'StockApprovalItem',
  ApprovalVoucher: 'ApprovalVoucher',
  ApprovalVoucherItem: 'ApprovalVoucherItem',
  BarcodeMaster: 'BarcodeMaster',
  BarcodeReversal: 'BarcodeReversal',
  BarcodeHistory: 'BarcodeHistory',
  BarcodeEditRequest: 'BarcodeEditRequest',
  StockLedger: 'StockLedger',
  LabelTemplate: 'LabelTemplate',
  LabelElement: 'LabelElement',
  WeighingScaleSetting: 'WeighingScaleSetting',
  TDS: 'TDS',
  PurchaseReturn: 'PurchaseReturn',
  PurchaseReturnItem: 'PurchaseReturnItem',
  StoneType: 'StoneType',
  StoneCut: 'StoneCut',
  StoneColor: 'StoneColor',
  StoneClarity: 'StoneClarity',
  StoneMaster: 'StoneMaster',
  PurchaseItemStone: 'PurchaseItemStone',
  BarcodeStone: 'BarcodeStone',
  SaleItemStone: 'SaleItemStone',
  PurchaseItemPlatinum: 'PurchaseItemPlatinum',
  BarcodePlatinum: 'BarcodePlatinum',
  OtherCharge: 'OtherCharge',
  NoteItem: 'NoteItem',
  SqlQueryLog: 'SqlQueryLog',
  IntegrationConfig: 'IntegrationConfig',
  SyncHistory: 'SyncHistory',
  StickyNote: 'StickyNote',
  VoucherSequence: 'VoucherSequence',
  WholesalePriceLevel: 'WholesalePriceLevel',
  WholesaleRateMaster: 'WholesaleRateMaster',
  WholesaleInvoice: 'WholesaleInvoice',
  WholesaleInvoiceItem: 'WholesaleInvoiceItem',
  PosLegacySaleItem: 'PosLegacySaleItem',
  PosLegacySale: 'PosLegacySale',
  PosLegacyPayment: 'PosLegacyPayment',
  StockVerification: 'StockVerification',
  StockVerificationItem: 'StockVerificationItem',
  AdvancePlanMaster: 'AdvancePlanMaster',
  CustomerAdvance: 'CustomerAdvance',
  JobCard: 'JobCard',
  ProductionIssue: 'ProductionIssue',
  ProductionIssueItem: 'ProductionIssueItem',
  ProductionReceipt: 'ProductionReceipt',
  ProductionReceiptItem: 'ProductionReceiptItem',
  MeltingVoucher: 'MeltingVoucher',
  MeltingVoucherItem: 'MeltingVoucherItem',
  StoneSettingVoucher: 'StoneSettingVoucher',
  PolishingVoucher: 'PolishingVoucher',
  SchemeMaster: 'SchemeMaster',
  SchemeRegistration: 'SchemeRegistration',
  SchemeEMI: 'SchemeEMI',
  SchemeCancellationRequest: 'SchemeCancellationRequest',
  CustomerFeedback: 'CustomerFeedback',
  Module: 'Module',
  StockReceipt: 'StockReceipt',
  StockReceiptItem: 'StockReceiptItem',
  StockReceiptStone: 'StockReceiptStone',
  OnlineSale: 'OnlineSale',
  OnlineSaleItem: 'OnlineSaleItem',
  OnlineSaleReceive: 'OnlineSaleReceive',
  OnlineSaleReceiveItem: 'OnlineSaleReceiveItem',
  OnlineSaleReceiveStone: 'OnlineSaleReceiveStone',
  CustomerRepair: 'CustomerRepair',
  HallmarkIssue: 'HallmarkIssue',
  HallmarkIssueItem: 'HallmarkIssueItem',
  HallmarkReceipt: 'HallmarkReceipt',
  HallmarkReceiptItem: 'HallmarkReceiptItem',
  CustomerRepairItem: 'CustomerRepairItem',
  ExternalIntegration: 'ExternalIntegration',
  CustomerKYC: 'CustomerKYC',
  AMLTransactionCheck: 'AMLTransactionCheck',
  SuspiciousTransactionReport: 'SuspiciousTransactionReport',
  AMLAuditLog: 'AMLAuditLog',
  VoucherOtpRequest: 'VoucherOtpRequest'
};

/**
 * This is a stub Prisma Client that will error at runtime if called.
 */
class PrismaClient {
  constructor() {
    return new Proxy(this, {
      get(target, prop) {
        const runtime = detectRuntime()
        const edgeRuntimeName = {
          'workerd': 'Cloudflare Workers',
          'deno': 'Deno and Deno Deploy',
          'netlify': 'Netlify Edge Functions',
          'edge-light': 'Vercel Edge Functions or Edge Middleware',
        }[runtime]

        let message = 'PrismaClient is unable to run in '
        if (edgeRuntimeName !== undefined) {
          message += edgeRuntimeName + '. As an alternative, try Accelerate: https://pris.ly/d/accelerate.'
        } else {
          message += 'this browser environment, or has been bundled for the browser (running in `' + runtime + '`).'
        }
        
        message += `
If this is unexpected, please open an issue: https://pris.ly/prisma-prisma-bug-report`

        throw new Error(message)
      }
    })
  }
}

exports.PrismaClient = PrismaClient

Object.assign(exports, Prisma)
