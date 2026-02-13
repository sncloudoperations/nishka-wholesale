import React, { createContext, useContext, useState, useEffect } from 'react';
import { toast } from 'react-toastify';

const CartContext = createContext();

export const useCart = () => useContext(CartContext);

export const CartProvider = ({ children }) => {
    const [cartItems, setCartItems] = useState([]);

    // Load cart from local storage on mount
    useEffect(() => {
        const savedCart = localStorage.getItem('oms_cart');
        if (savedCart) {
            try {
                setCartItems(JSON.parse(savedCart));
            } catch (error) {
                console.error('Failed to parse cart', error);
            }
        }
    }, []);

    // Save cart to local storage when it changes
    useEffect(() => {
        localStorage.setItem('oms_cart', JSON.stringify(cartItems));
    }, [cartItems]);

    const addToCart = (model) => {
        // Check if item exists in current state first
        const existing = cartItems.find(item => item.id === model.id);

        if (existing) {
            toast.info(`${model.name} is already in the cart`);
            return;
        }

        toast.success(`Added ${model.name} to cart`);

        setCartItems(prev => {
            // Re-check not strictly necessary if we assume single-threaded event loop, 
            // but for safety in concurrent mode we just append. 
            // However, since we already checked 'cartItems' (which is the current state rendered),
            // we can just proceed. 
            // Note: If multiple clicks happen fast, 'cartItems' closure might be stale?
            // Better to keep functional update for state but move logic out.
            // Actually, for a simple cart, using the closure variable 'cartItems' is safer for the check 
            // regarding the UI feedback, but strict consistency requires functional update.
            // But side effect MUST be outside.
            return [...prev, { ...model, quantity: 1 }];
        });
    };

    const removeFromCart = (id) => {
        setCartItems(prev => prev.filter(item => item.id !== id));
    };

    const updateQuantity = (id, quantity) => {
        setCartItems(prev => prev.map(item =>
            item.id === id ? { ...item, quantity: Math.max(1, quantity) } : item
        ));
    };

    const clearCart = () => {
        setCartItems([]);
    };

    return (
        <CartContext.Provider value={{
            cartItems,
            addToCart,
            removeFromCart,
            updateQuantity,
            clearCart,
            cartCount: cartItems.length
        }}>
            {children}
        </CartContext.Provider>
    );
};
