const prisma = require('../utils/prismaClient');

/**
 * Planet Tax Free Service
 * Handles tourist VAT refund logic and Planet API integration.
 */
class PlanetService {
    /**
     * Calculate VAT and Refund amount
     * @param {number} totalAmount - Invoice total amount
     * @param {number} vatRate - VAT percentage (e.g., 5)
     * @param {number} serviceFee - Planet service fee to deduct from VAT
     */
    calculateRefund(totalAmount, vatRate = 5, serviceFee = 0) {
        const vatAmount = (totalAmount * vatRate) / 100;
        const refundEligibleAmount = Math.max(0, vatAmount - serviceFee);
        
        return {
            vatAmount: parseFloat(vatAmount.toFixed(2)),
            refundEligibleAmount: parseFloat(refundEligibleAmount.toFixed(2))
        };
    }

    /**
     * Get Planet Configuration for a branch
     * @param {number} branchId 
     */
    async getConfig(branchId) {
        if (!branchId) throw new Error('branchId is required for Planet config');
        const integration = await prisma.externalIntegration.findUnique({
            where: { 
                provider_branchId: { 
                    provider: 'planetpayment', 
                    branchId: parseInt(branchId) 
                } 
            }
        });

        if (!integration || !integration.isActive) {
            throw new Error('Planet Tax Free integrated is not configured or active for this branch.');
        }

        return {
            merchantId: integration.clientId, // Map clientId to merchantId
            outletId: integration.merchandiseCode, // Map merchandiseCode to outletId
            terminalId: integration.terminalCode,
            vatRate: integration.config?.vatRate || 5,
            serviceFee: integration.config?.serviceFee || 0,
            isSandbox: integration.isSandbox
        };
    }

    /**
     * Create a Tax Free Transaction record
     */
    async createTaxFreeTransaction({ invoiceId, touristId, totalAmount, branchId }) {
        const config = await this.getConfig(branchId);
        const { vatAmount, refundEligibleAmount } = this.calculateRefund(
            totalAmount, 
            parseFloat(config.vatRate), 
            parseFloat(config.serviceFee || 0)
        );

        return await prisma.taxFreeTransaction.create({
            data: {
                invoiceId,
                touristId,
                totalAmount,
                vatAmount,
                refundEligibleAmount,
                status: 'CREATED'
            },
            include: {
                tourist: true,
                sale: true
            }
        });
    }

    /**
     * Generate Planet Submission Payload (JSON Export Format)
     */
    async generatePayload(transactionId) {
        const transaction = await prisma.taxFreeTransaction.findUnique({
            where: { id: transactionId },
            include: {
                tourist: true,
                sale: {
                    include: {
                        items: {
                            include: {
                                product: true
                            }
                        }
                    }
                }
            }
        });

        if (!transaction) throw new Error('Transaction not found');

        const config = await this.getConfig(transaction.sale.branchId);

        return {
            merchantId: config.merchantId,
            outletId: config.outletId,
            terminalId: config.terminalId,
            invoiceNumber: transaction.sale.invoiceNumber,
            purchaseDate: transaction.sale.saleDate.toISOString(),
            purchaseAmount: parseFloat(transaction.totalAmount),
            vatAmount: parseFloat(transaction.vatAmount),
            refundAmount: parseFloat(transaction.refundEligibleAmount),
            currency: 'AED',
            touristDetails: {
                fullName: transaction.tourist.fullName,
                nationality: transaction.tourist.nationality,
                passportNumber: transaction.tourist.passportNumber,
                passportExpiry: transaction.tourist.passportExpiry?.toISOString(),
                dateOfBirth: transaction.tourist.dateOfBirth?.toISOString(),
                gender: transaction.tourist.gender,
                phone: transaction.tourist.phone,
                email: transaction.tourist.email
            },
            items: transaction.sale.items.map(item => ({
                description: item.product?.name || item.sku,
                quantity: item.quantity,
                unitPrice: parseFloat(item.unitPrice),
                totalPrice: parseFloat(item.total)
            }))
        };
    }

    /**
     * Submit Transaction to Planet API
     */
    async submitToPlanet(transactionId) {
        const payload = await this.generatePayload(transactionId);
        
        try {
            // Mock API Call for now
            console.log('Submitting to Planet:', JSON.stringify(payload, null, 2));
            
            // Generate a random reference for the mock
            const mockReference = 'PLN-' + Math.random().toString(36).substring(2, 10).toUpperCase();

            await prisma.taxFreeTransaction.update({
                where: { id: transactionId },
                data: {
                    status: 'PLANET_SUBMITTED',
                    planetReferenceNumber: mockReference
                }
            });

            return { success: true, reference: mockReference };
        } catch (error) {
            console.error('Planet Submission Error:', error);
            throw new Error('Failed to submit to Planet Tax Free system.');
        }
    }

    /**
     * Get Refund Status
     */
    async getRefundStatus(transactionId) {
        const transaction = await prisma.taxFreeTransaction.findUnique({
            where: { id: transactionId }
        });
        
        // In a real implementation, this would call the Planet API with the reference number
        return transaction?.status || 'UNKNOWN';
    }
}

module.exports = new PlanetService();
