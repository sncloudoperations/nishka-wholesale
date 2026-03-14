-- CreateTable
CREATE TABLE "TaxFreeTransaction" (
    "id" SERIAL NOT NULL,
    "invoiceId" INTEGER NOT NULL,
    "touristId" INTEGER NOT NULL,
    "totalAmount" DECIMAL(15,2) NOT NULL,
    "vatAmount" DECIMAL(15,2) NOT NULL,
    "refundEligibleAmount" DECIMAL(15,2) NOT NULL,
    "planetReferenceNumber" TEXT,
    "status" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TaxFreeTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlanetConfig" (
    "id" SERIAL NOT NULL,
    "merchantId" TEXT NOT NULL,
    "terminalId" TEXT NOT NULL,
    "apiKey" TEXT NOT NULL,
    "outletId" TEXT NOT NULL,
    "countryCode" TEXT NOT NULL,
    "vatRate" DECIMAL(5,2) NOT NULL,
    "serviceFee" DECIMAL(10,2),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlanetConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TouristCustomer" (
    "id" SERIAL NOT NULL,
    "fullName" TEXT NOT NULL,
    "nationality" TEXT NOT NULL,
    "passportNumber" TEXT NOT NULL,
    "passportExpiry" TIMESTAMP(3),
    "dateOfBirth" TIMESTAMP(3),
    "gender" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TouristCustomer_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "TaxFreeTransaction" ADD CONSTRAINT "TaxFreeTransaction_touristId_fkey" FOREIGN KEY ("touristId") REFERENCES "TouristCustomer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaxFreeTransaction" ADD CONSTRAINT "TaxFreeTransaction_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Sale"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
