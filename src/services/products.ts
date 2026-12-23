import { supabase } from '../lib/supabase';

export interface Product {
  id: number;
  name: string;
  price: number;
  category: string;
  img: string;
  desc: string;
  media?: any[];
  stock?: number;
}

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
    stock: row.stock ?? 0,
  }));
}

export async function getNextProductId(): Promise<number> {
  const { data, error } = await supabase
    .from('products')
    .select('id')
    .order('id', { ascending: false })
    .limit(1);

  if (error) throw error;
  if (!data || data.length === 0) return 1;
  return Number(data[0].id) + 1;
}

export async function uploadProductImage(file: File): Promise<string> {
  const fileExt = file.name.split('.').pop();
  const fileName = `${Date.now()}.${fileExt}`;
  const filePath = `productos/${fileName}`;

  const { error: uploadError } = await supabase.storage
    .from('productos')
    .upload(filePath, file);

  if (uploadError) throw uploadError;

  const { data: urlData } = supabase.storage
    .from('productos')
    .getPublicUrl(filePath);

  return urlData.publicUrl;
}

export async function insertProduct(product: Omit<Product, 'id'> & { id: number }): Promise<void> {
  const { error } = await supabase.from('products').insert({
    id: product.id,
    name: product.name,
    price: Number(product.price),
    category: product.category,
    img: product.img,
    desc: product.desc,
    media: product.media || null,
    stock: product.stock ?? 0,
  });
  if (error) throw error;
}

export async function updateProduct(id: number, updates: Partial<Product>): Promise<void> {
  const { error } = await supabase
    .from('products')
    .update({
      name: updates.name,
      price: updates.price,
      category: updates.category,
      img: updates.img,
      desc: updates.desc,
      media: updates.media || null,
      stock: updates.stock ?? 0,
    })
    .eq('id', id);
  if (error) throw error;
}

export async function deleteProduct(id: number): Promise<void> {
  const { error } = await supabase.from('products').delete().eq('id', id);
  if (error) throw error;
}

export async function updateStock(id: number, stock: number): Promise<void> {
  const { error } = await supabase
    .from('products')
    .update({ stock })
    .eq('id', id);
  if (error) throw error;
}

export async function removeProductImage(imageUrl?: string): Promise<void> {
  if (!imageUrl) return;

  try {
    const url = new URL(imageUrl);
    const marker = '/storage/v1/object/public/productos/';
    const markerIndex = url.pathname.indexOf(marker);
    if (markerIndex === -1) return;

    const fileName = decodeURIComponent(
      url.pathname.slice(markerIndex + marker.length),
    );
    if (!fileName) return;

    const { error } = await supabase.storage
      .from('productos')
      .remove([fileName]);
    if (error) throw error;
  } catch (error) {
    if (error instanceof TypeError) return;
    throw error;
  }
}

export async function decrementStock(productId: number, qty: number): Promise<void> {
  const { error } = await supabase.rpc('decrement_stock', {
    product_id: productId,
    qty,
  });
  if (error) throw error;
}
