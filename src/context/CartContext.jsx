import React, { createContext, useState, useContext, useEffect } from 'react';
import { getMenuItems } from '../services/db';
import { useSessionState } from '../hooks/useSessionState';
import { calculateExtrasTotal } from '../utils/orderUtils';

const CartContext = createContext();

export const useCart = () => useContext(CartContext);

export const CartProvider = ({ children }) => {
  const [cartItems, setCartItems] = useState([]);
  const [isCartOpen, setIsCartOpen] = useSessionState('antana_isCartOpen', false);
  const [selectedNeighborhood, setSelectedNeighborhood] = useSessionState('antana_selectedNeighborhood', null);

  // Cargar y sincronizar precios desde la base de datos real (platos base y adicionales)
  useEffect(() => {
    const syncCart = async () => {
      const saved = localStorage.getItem('antana_cart');
      if (!saved) return;
      try {
        let parsedCart = JSON.parse(saved);
        if (Array.isArray(parsedCart) && parsedCart.length > 0) {
          const dbItems = await getMenuItems();
          parsedCart = parsedCart.map(cartItem => {
            const dbItem = dbItems.find(i => i.id === cartItem.id);
            // Actualizar precio base y adicionales con los datos oficiales de menu_items. Si está agotado, lo quitamos.
            if (dbItem && !dbItem.isOutofStock) {
              const syncedExtras = (Array.isArray(cartItem.extras) ? cartItem.extras : [])
                .map(ext => {
                  if (ext?.id === 'default_sin_hielo') {
                    return { ...ext, name: 'Sin hielo', category: 'Extras - Opciones Bebidas', price: 0 };
                  }
                  const dbExt = dbItems.find(i => i.id === ext?.id);
                  return dbExt && !dbExt.isOutofStock
                    ? { ...ext, name: dbExt.name, category: dbExt.category, price: dbExt.price }
                    : null;
                })
                .filter(Boolean);
              const extrasTotal = calculateExtrasTotal(syncedExtras);
              return {
                ...cartItem,
                name: dbItem.name,
                category: dbItem.category,
                extras: syncedExtras,
                price: dbItem.price + extrasTotal
              };
            }
            return null; // El producto ya no existe o está agotado
          }).filter(item => item !== null);
          setCartItems(parsedCart);
        }
      } catch {
        localStorage.removeItem('antana_cart');
      }
    };
    syncCart();
  }, []);

  useEffect(() => {
    localStorage.setItem('antana_cart', JSON.stringify(cartItems));
  }, [cartItems]);

  const addToCart = (item, quantity = 1, extras = [], comment = '') => {
    // Generar un ID único para esta línea del carrito
    const cartItemId = Date.now().toString() + Math.random().toString(36).substr(2, 5);
    
    // Calcular el precio total con extras
    const extrasTotal = calculateExtrasTotal(extras);
    const finalPrice = item.price + extrasTotal;

    setCartItems(prev => [
      ...prev, 
      { ...item, cartItemId, quantity, extras, comment, price: finalPrice }
    ]);
  };

  const removeFromCart = (cartItemId) => {
    setCartItems(prev => prev.filter(i => i.cartItemId !== cartItemId));
  };

  const updateCartItemFull = (cartItemId, quantity, extras, comment, basePrice) => {
    setCartItems(prev => prev.map(item => {
      if (item.cartItemId === cartItemId) {
        const extrasTotal = calculateExtrasTotal(extras);
        const finalPrice = basePrice + extrasTotal;
        return { ...item, quantity, extras, comment, price: finalPrice };
      }
      return item;
    }));
  };

  const updateQuantity = (cartItemId, change) => {
    setCartItems(prev => prev.map(item => {
      if (item.cartItemId === cartItemId) {
        const newQuantity = item.quantity + change;
        return newQuantity > 0 ? { ...item, quantity: newQuantity } : item;
      }
      return item;
    }).filter(item => item.quantity > 0)); 
  };

  const updateComment = (cartItemId, comment) => {
    setCartItems(prev => prev.map(item => item.cartItemId === cartItemId ? { ...item, comment } : item));
  };

  const clearCart = () => {
    setCartItems([]);
    setSelectedNeighborhood(null);
  };

  const toggleCart = () => {
    setIsCartOpen(!isCartOpen);
  };

  const subTotal = cartItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const deliveryFee = selectedNeighborhood ? selectedNeighborhood.price : 0;
  const cartTotal = subTotal + deliveryFee;
  
  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <CartContext.Provider value={{
      cartItems,
      addToCart,
      removeFromCart,
      updateCartItemFull,
      updateQuantity,
      updateComment,
      clearCart,
      isCartOpen,
      setIsCartOpen,
      toggleCart,
      cartTotal,
      subTotal,
      deliveryFee,
      cartCount,
      selectedNeighborhood,
      setSelectedNeighborhood
    }}>
      {children}
    </CartContext.Provider>
  );
};
