import { createContext, useContext, useState, ReactNode, useEffect, useRef } from 'react';
import { fetchProducts } from '../services/products';

export interface CartItem {
  id: number;
  name: string;
  price: number;
  img: string;
  quantity: number;
  stock: number;
}

interface CartContextType {
  items: CartItem[];
  addToCart: (item: Omit<CartItem, 'quantity'>) => void;
  removeFromCart: (id: number) => void;
  updateQuantity: (id: number, quantity: number) => void;
  clearCart: () => void;
  isCartOpen: boolean;
  setIsCartOpen: (isOpen: boolean) => void;
  totalItems: number;
  totalPrice: number;
  stockLimitReachedId: number | null;
  syncCartStock: () => Promise<void>;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(() => {
    const saved = localStorage.getItem('cart');
    return saved ? JSON.parse(saved) : [];
  });
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [stockLimitReachedId, setStockLimitReachedId] = useState<number | null>(null);
  const stockLimitTimer = useRef<number | null>(null);

  useEffect(() => {
    localStorage.setItem('cart', JSON.stringify(items));
  }, [items]);

  const syncCartStock = async () => {
    try {
      const products = await fetchProducts();
      const stockById = new Map(products.map(product => [product.id, product.stock ?? 0]));
      setItems(prev => prev.map(item => ({
        ...item,
        stock: stockById.get(item.id) ?? 0,
      })));
    } catch (error) {
      console.error('Error cargando stock del carrito:', error);
      throw error;
    }
  };

  useEffect(() => {
    syncCartStock().catch(() => {});

    return () => {
      if (stockLimitTimer.current !== null) window.clearTimeout(stockLimitTimer.current);
    };
  }, []);

  const showStockLimitWarning = (id: number) => {
    setStockLimitReachedId(id);
    if (stockLimitTimer.current !== null) window.clearTimeout(stockLimitTimer.current);
    stockLimitTimer.current = window.setTimeout(() => setStockLimitReachedId(null), 2000);
  };

  const addToCart = (item: Omit<CartItem, 'quantity'>) => {
    setItems(prev => {
      const existing = prev.find(i => i.id === item.id);
      if (existing) {
        if (existing.quantity >= existing.stock) {
          showStockLimitWarning(item.id);
          return prev;
        }
        return prev.map(i => i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i);
      }
      if (item.stock <= 0) {
        showStockLimitWarning(item.id);
        return prev;
      }
      return [...prev, { ...item, quantity: 1 }];
    });
    setIsCartOpen(true);
  };

  const removeFromCart = (id: number) => {
    setItems(prev => prev.filter(i => i.id !== id));
  };

  const updateQuantity = (id: number, quantity: number) => {
    if (quantity < 1) return;
    setItems(prev => prev.map(item => {
      if (item.id !== id) return item;
      if (quantity > item.stock) {
        showStockLimitWarning(id);
        return item;
      }
      return { ...item, quantity };
    }));
  };

  const clearCart = () => {
    setItems([]);
  };

  const totalItems = items.reduce((acc, item) => acc + item.quantity, 0);
  const totalPrice = items.reduce((acc, item) => acc + item.price * item.quantity, 0);

  return (
    <CartContext.Provider value={{ items, addToCart, removeFromCart, updateQuantity, clearCart, isCartOpen, setIsCartOpen, totalItems, totalPrice, stockLimitReachedId, syncCartStock }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}
