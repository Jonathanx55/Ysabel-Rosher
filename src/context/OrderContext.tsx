import { createContext, useContext, useState, ReactNode, useEffect } from 'react';
import { CartItem } from './CartContext';
import { insertOrder, fetchOrders, updateOrderStatus } from '../services/orders';
import { supabase } from '../lib/supabase';

export interface Order {
  id: string;
  date: string;
  created_at: string;
  client: {
    firstName: string;
    lastName: string;
    email: string;
    address: string;
    city: string;
    phone: string;
  };
  status: 'Procesando' | 'Pagado' | 'Completado' | 'Cancelado';
  items: CartItem[];
  total: number;
  paymentMethod: string;
  stripeSessionId?: string;
}

interface OrderContextType {
  orders: Order[];
  addOrder: (
    order: Omit<Order, 'date' | 'created_at'>,
  ) => Promise<{ order: Order; inserted: boolean }>;
  updateOrderStatus: (id: string, status: Order['status']) => Promise<void>;
}

const OrderContext = createContext<OrderContextType | undefined>(undefined);

export function OrderProvider({ children }: { children: ReactNode }) {
  const [orders, setOrders] = useState<Order[]>([]);

  useEffect(() => {
    let isMounted = true;

    const reloadOrders = async () => {
      try {
        const latestOrders = await fetchOrders();
        if (isMounted) setOrders(latestOrders);
      } catch (error) {
        console.error('Error cargando pedidos:', error);
      }
    };

    reloadOrders();

    const channel = supabase
      .channel('orders-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders' },
        reloadOrders,
      )
      .subscribe();

    return () => {
      isMounted = false;
      supabase.removeChannel(channel);
    };
  }, []);

  const addOrder = async (
    orderData: Omit<Order, 'date' | 'created_at'>,
  ) => {
    const now = new Date().toISOString();
    const newOrder: Order = {
      ...orderData,
      date: now,
      created_at: now,
    };
    const inserted = await insertOrder(newOrder);
    if (inserted) {
      setOrders(prev => [newOrder, ...prev]);
    }
    return { order: newOrder, inserted };
  };

  const handleUpdateOrderStatus = async (id: string, status: Order['status']) => {
    await updateOrderStatus(id, status);
    setOrders(prev => prev.map(o => o.id === id ? { ...o, status } : o));
  };

  return (
    <OrderContext.Provider value={{ orders, addOrder, updateOrderStatus: handleUpdateOrderStatus }}>
      {children}
    </OrderContext.Provider>
  );
}

export function useOrders() {
  const context = useContext(OrderContext);
  if (context === undefined) {
    throw new Error('useOrders must be used within an OrderProvider');
  }
  return context;
}
