import { supabase } from '../lib/supabase';
import { Order } from '../context/OrderContext';

export async function insertOrder(order: Order): Promise<boolean> {
  const { error: orderError } = await supabase.from('orders').insert({
    id: order.id,
    date: order.date,
    client_first_name: order.client.firstName,
    client_last_name: order.client.lastName,
    client_email: order.client.email,
    client_address: order.client.address,
    client_city: order.client.city,
    client_phone: order.client.phone,
    status: order.status,
    total: order.total,
    payment_method: order.paymentMethod,
    stripe_session_id: order.stripeSessionId ?? null,
  });
  if (orderError) {
    if (orderError.code === '23505') return false;
    throw orderError;
  }

  const items = order.items.map((item) => ({
    order_id: order.id,
    product_id: item.id,
    name: item.name,
    price: item.price,
    quantity: item.quantity,
    img: item.img,
  }));
  const { error: itemsError } = await supabase.from('order_items').insert(items);
  if (itemsError) throw itemsError;
  return true;
}

export async function fetchOrders(): Promise<Order[]> {
  const { data, error } = await supabase
    .from('orders')
    .select('*, order_items(*)')
    .order('date', { ascending: false });

  if (error) throw error;

  return (data || []).map((row: any) => ({
    id: row.id,
    date: row.date,
    created_at: row.created_at || row.date || '',
    client: {
      firstName: row.client_first_name,
      lastName: row.client_last_name,
      email: row.client_email,
      address: row.client_address,
      city: row.client_city,
      phone: row.client_phone,
    },
    status: normalizeOrderStatus(row.status),
    items: (row.order_items || []).map((item: any) => ({
      id: item.product_id || 0,
      name: item.name,
      price: Number(item.price),
      img: item.img,
      quantity: item.quantity,
    })),
    total: Number(row.total),
    paymentMethod: row.payment_method,
    stripeSessionId: row.stripe_session_id || undefined,
  }));
}

function normalizeOrderStatus(status: string): Order['status'] {
  if (status === 'Pendiente de Pago') return 'Procesando';
  if (status === 'Enviado') return 'Pagado';
  if (status === 'Procesando' || status === 'Pagado' ||
      status === 'Completado' || status === 'Cancelado') {
    return status;
  }
  return 'Procesando';
}

export async function updateOrderStatus(orderId: string, status: Order['status']): Promise<void> {
  const { error } = await supabase.from('orders').update({ status }).eq('id', orderId);
  if (error) throw error;
}
