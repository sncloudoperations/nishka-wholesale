import React from 'react';
import RetailPurchaseInvoice from './RetailPurchaseInvoice';
import WholesalePurchaseInvoice from './WholesalePurchaseInvoice';

/**
 * PurchaseInvoice Dispatcher
 * Dispatches to RetailPurchaseInvoice or WholesalePurchaseInvoice based on purchaseType
 */
const PurchaseInvoice = ({ purchase, ...props }) => {
    if (!purchase) return null;

    // The purchaseType is injected by our unified /api/purchases/:id endpoint
    if (purchase.purchaseType === 'retail') {
        return <RetailPurchaseInvoice purchase={purchase} {...props} />;
    }

    // Default to wholesale or specifically check
    return <WholesalePurchaseInvoice purchase={purchase} {...props} />;
};

export default PurchaseInvoice;
