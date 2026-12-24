import { supabase } from '../lib/supabase';

export interface BankAccount {
  bank: string;
  accountType: string;
  holder: string;
  accountNumber: string;
}

export interface StoreSettings {
  id: number;
  store_name: string;
  short_description: string;
  whatsapp_number: string;
  contact_email: string;
  contact_phone: string;
  contact_address: string;
  bank_accounts: BankAccount[];
  shipping_sd: number;
  shipping_interior: number;
  free_shipping_min: number;
  announcement_text: string;
  announcement_active: boolean;
  maintenance_mode: boolean;
}

export async function getStoreSettings(): Promise<StoreSettings> {
  const { data, error } = await supabase
    .from('store_settings')
    .select('*')
    .eq('id', 1)
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error('No se encontró la configuración de la tienda');

  return {
    ...data,
    bank_accounts: Array.isArray(data.bank_accounts) ? data.bank_accounts : [],
    shipping_sd: Number(data.shipping_sd ?? 0),
    shipping_interior: Number(data.shipping_interior ?? 0),
    free_shipping_min: Number(data.free_shipping_min ?? 0),
    announcement_active: Boolean(data.announcement_active),
    maintenance_mode: Boolean(data.maintenance_mode),
  } as StoreSettings;
}

export async function updateStoreSettings(
  data: Partial<Omit<StoreSettings, 'id'>>,
): Promise<void> {
  const { error } = await supabase
    .from('store_settings')
    .update(data)
    .eq('id', 1);

  if (error) throw error;
}
