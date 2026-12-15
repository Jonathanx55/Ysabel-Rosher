import { supabase } from '../lib/supabase';
import { Product } from '../data/products';

export async function fetchProducts(): Promise<Product[]> {
  const { data, error } = await supabase.from('products').select('*');
  if (error) throw error;
  return (data || []).map((row: any) => ({
    id: row.id,
    name: row.name,
    price: Number(row.price),
    category: row.category,
    img: row.img,
    desc: row.desc,
    media: row.media || undefined,
  }));
}
