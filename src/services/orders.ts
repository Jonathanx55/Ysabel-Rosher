import { supabase } from '../lib/supabase';
import { Order } from '../context/OrderContext';

export async function insertOrder(order: Order): Promise<void> {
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
  });
  if (orderError) throw orderError;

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
}
