import { useEffect, useState } from 'react';
import { CheckCircle2, ChevronDown, Plus, Trash2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BankAccount,
  getStoreSettings,
  StoreSettings,
  updateStoreSettings,
} from '../services/settings';

const DEFAULT_SETTINGS: StoreSettings = {
  id: 1,
  store_name: 'Ysabel Rosher',
  short_description: 'Esencias y detalles artesanales para armonizar tu hogar y tu piel.',
  whatsapp_number: '18090000000',
  contact_email: '',
  contact_phone: '',
  contact_address: '',
  bank_accounts: [],
  shipping_sd: 200,
  shipping_interior: 350,
  free_shipping_min: 3500,
  announcement_text: '',
  announcement_active: false,
  maintenance_mode: false,
};

const inputClassName =
  'w-full border border-stone-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gold-400/50 focus:border-gold-400';

export function AdminConfig() {
  const [config, setConfig] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [openSection, setOpenSection] = useState<number | null>(0);

  useEffect(() => {
    getStoreSettings()
      .then(setConfig)
      .catch(error => {
        console.error('Error cargando la configuración:', error);
        setLoadError('No se pudo cargar la configuración. Intenta nuevamente.');
      })
      .finally(() => setLoading(false));
  }, []);

  const updateBankAccount = (index: number, field: keyof BankAccount, value: string) => {
    setConfig(prev => ({
      ...prev,
      bank_accounts: prev.bank_accounts.map((account, accountIndex) =>
        accountIndex === index ? { ...account, [field]: value } : account,
      ),
    }));
  };

  const addBankAccount = () => {
    setConfig(prev => ({
      ...prev,
      bank_accounts: [
        ...prev.bank_accounts,
        { bank: '', accountType: '', holder: '', accountNumber: '' },
      ],
    }));
  };

  const removeBankAccount = (index: number) => {
    setConfig(prev => ({
      ...prev,
      bank_accounts: prev.bank_accounts.filter((_, accountIndex) => accountIndex !== index),
    }));
  };

  const saveConfig = async () => {
    setSaving(true);
    setSaved(false);
    setSaveError('');
    try {
      const { id, ...settings } = config;
      void id;
      await updateStoreSettings(settings);
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2500);
    } catch (error) {
      console.error('Error guardando la configuración:', error);
      setSaveError('No se pudieron guardar los cambios.');
    } finally {
      setSaving(false);
    }
  };

  const toggleSection = (section: number) => {
    setOpenSection(current => current === section ? null : section);
  };

  const accordionHeader = (section: number, title: string, description: string) => (
    <button
      type="button"
      onClick={() => toggleSection(section)}
      aria-expanded={openSection === section}
      className="w-full flex items-center justify-between gap-4 p-5 sm:p-6 text-left hover:bg-stone-50 transition-colors"
    >
      <div>
        <h2 className="text-base sm:text-lg font-medium text-stone-900">{title}</h2>
        <p className="text-xs sm:text-sm text-stone-500 mt-1">{description}</p>
      </div>
      <ChevronDown
        size={20}
        className={`shrink-0 text-stone-400 transition-transform duration-300 ${openSection === section ? 'rotate-180' : ''}`}
      />
    </button>
  );

  const accordionContent = (section: number, content: React.ReactNode) => (
    <AnimatePresence initial={false}>
      {openSection === section && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.25, ease: 'easeInOut' }}
          className="overflow-hidden"
        >
          <div className="px-5 sm:px-6 pb-5 sm:pb-6 border-t border-stone-100 pt-5">
            {content}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  if (loading) {
    return (
      <div className="p-8 max-w-5xl mx-auto">
        <div className="h-8 w-64 bg-stone-200 rounded animate-pulse mb-3" />
        <div className="h-4 w-96 max-w-full bg-stone-100 rounded animate-pulse" />
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-serif text-stone-900 mb-2">Configuración</h1>
        <p className="text-stone-600">Personaliza la identidad, pagos, envíos y estado de la tienda.</p>
      </div>

      {loadError && (
        <p className="mb-6 p-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-md">
          {loadError}
        </p>
      )}

      <div className="space-y-4">
        <section className="bg-white rounded-lg border border-stone-200 shadow-sm overflow-hidden">
          {accordionHeader(0, 'Identidad y Contacto', 'Información pública usada en la tienda y pedidos.')}
          {accordionContent(0, (
            <div className="space-y-4">
              <div>
                <label htmlFor="store-name" className="block text-xs font-medium text-stone-700 mb-1">Nombre de la boutique</label>
                <input id="store-name" value={config.store_name} onChange={event => setConfig(prev => ({ ...prev, store_name: event.target.value }))} className={inputClassName} />
              </div>
              <div>
                <label htmlFor="short-description" className="block text-xs font-medium text-stone-700 mb-1">Descripción corta</label>
                <textarea id="short-description" rows={3} value={config.short_description} onChange={event => setConfig(prev => ({ ...prev, short_description: event.target.value }))} className={inputClassName} />
              </div>
              <div>
                <label htmlFor="whatsapp-number" className="block text-xs font-medium text-stone-700 mb-1">Número de WhatsApp de pedidos</label>
                <input id="whatsapp-number" value={config.whatsapp_number} onChange={event => setConfig(prev => ({ ...prev, whatsapp_number: event.target.value }))} className={inputClassName} placeholder="18090000000" />
              </div>
              <div>
                <label htmlFor="contact-email" className="block text-xs font-medium text-stone-700 mb-1">Correo de contacto</label>
                <input id="contact-email" type="email" value={config.contact_email} onChange={event => setConfig(prev => ({ ...prev, contact_email: event.target.value }))} className={inputClassName} placeholder="contacto@ysabelrosher.com" />
              </div>
              <div>
                <label htmlFor="contact-phone" className="block text-xs font-medium text-stone-700 mb-1">Teléfono de contacto</label>
                <input id="contact-phone" value={config.contact_phone} onChange={event => setConfig(prev => ({ ...prev, contact_phone: event.target.value }))} className={inputClassName} placeholder="+1 (809) 000-0000" />
              </div>
              <div>
                <label htmlFor="contact-address" className="block text-xs font-medium text-stone-700 mb-1">Dirección de contacto</label>
                <input id="contact-address" value={config.contact_address} onChange={event => setConfig(prev => ({ ...prev, contact_address: event.target.value }))} className={inputClassName} placeholder="Santo Domingo, República Dominicana" />
              </div>
            </div>
          ))}
        </section>

        <section className="bg-white rounded-lg border border-stone-200 shadow-sm overflow-hidden">
          {accordionHeader(1, 'Cuentas Bancarias', 'Opciones disponibles para pagos por transferencia.')}
          {accordionContent(1, (
            <>
              <div className="flex justify-end mb-4">
                <button type="button" onClick={addBankAccount} className="flex items-center gap-2 px-3 py-2 border border-stone-300 rounded-md text-xs font-medium uppercase tracking-wider hover:border-gold-500 hover:bg-gold-400/10 transition-colors">
                  <Plus size={15} /> Agregar Banco
                </button>
              </div>
              <div className="space-y-4">
                {config.bank_accounts.map((account, index) => (
                  <div key={index} className="p-4 border border-stone-200 rounded-lg bg-stone-50/60">
                    <div className="flex items-center justify-between mb-4">
                      <p className="text-xs font-medium uppercase tracking-widest text-stone-500">Cuenta {index + 1}</p>
                      <button type="button" onClick={() => removeBankAccount(index)} aria-label={`Eliminar cuenta ${index + 1}`} className="p-2 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors">
                        <Trash2 size={16} />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div><label className="block text-xs font-medium text-stone-700 mb-1">Banco</label><input value={account.bank} onChange={event => updateBankAccount(index, 'bank', event.target.value)} className={inputClassName} /></div>
                      <div><label className="block text-xs font-medium text-stone-700 mb-1">Tipo de cuenta</label><input value={account.accountType} onChange={event => updateBankAccount(index, 'accountType', event.target.value)} className={inputClassName} /></div>
                      <div><label className="block text-xs font-medium text-stone-700 mb-1">Titular</label><input value={account.holder} onChange={event => updateBankAccount(index, 'holder', event.target.value)} className={inputClassName} /></div>
                      <div><label className="block text-xs font-medium text-stone-700 mb-1">Número de cuenta</label><input value={account.accountNumber} onChange={event => updateBankAccount(index, 'accountNumber', event.target.value)} className={inputClassName} /></div>
                    </div>
                  </div>
                ))}
                {config.bank_accounts.length === 0 && (
                  <p className="text-sm text-stone-500 bg-stone-50 p-4 rounded-md">No hay cuentas bancarias. Usa “Agregar Banco” para crear una.</p>
                )}
              </div>
            </>
          ))}
        </section>

        <section className="bg-white rounded-lg border border-stone-200 shadow-sm overflow-hidden">
          {accordionHeader(2, 'Tarifas de Envío', 'Valores usados automáticamente en el checkout.')}
          {accordionContent(2, (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div><label htmlFor="shipping-sd" className="block text-xs font-medium text-stone-700 mb-1">Santo Domingo / DN</label><input id="shipping-sd" type="number" min="0" value={config.shipping_sd} onChange={event => setConfig(prev => ({ ...prev, shipping_sd: Number(event.target.value) }))} className={inputClassName} /></div>
              <div><label htmlFor="shipping-interior" className="block text-xs font-medium text-stone-700 mb-1">Interior</label><input id="shipping-interior" type="number" min="0" value={config.shipping_interior} onChange={event => setConfig(prev => ({ ...prev, shipping_interior: Number(event.target.value) }))} className={inputClassName} /></div>
              <div><label htmlFor="free-shipping-min" className="block text-xs font-medium text-stone-700 mb-1">Mínimo Envío Gratis</label><input id="free-shipping-min" type="number" min="0" value={config.free_shipping_min} onChange={event => setConfig(prev => ({ ...prev, free_shipping_min: Number(event.target.value) }))} className={inputClassName} /></div>
            </div>
          ))}
        </section>

        <section className="bg-white rounded-lg border border-stone-200 shadow-sm overflow-hidden">
          {accordionHeader(3, 'Cintillo de Anuncio y Mantenimiento', 'Banner superior y disponibilidad de la tienda.')}
          {accordionContent(3, (
            <div className="space-y-6">
              <div>
                <div className="flex items-center justify-between gap-4 mb-4">
                  <div><p className="text-sm font-medium text-stone-900">Anuncio activo</p><p className="text-xs text-stone-500">Mostrar el cintillo en la tienda.</p></div>
                  <button type="button" role="switch" aria-checked={config.announcement_active} onClick={() => setConfig(prev => ({ ...prev, announcement_active: !prev.announcement_active }))} className={`relative inline-flex h-6 w-11 rounded-full transition-colors ${config.announcement_active ? 'bg-gold-500' : 'bg-stone-300'}`}>
                    <span className={`inline-block h-5 w-5 mt-0.5 rounded-full bg-white shadow transition-transform ${config.announcement_active ? 'translate-x-5' : 'translate-x-0.5'}`} />
                  </button>
                </div>
                <label htmlFor="announcement-text" className="block text-xs font-medium text-stone-700 mb-1">Texto del anuncio</label>
                <input id="announcement-text" value={config.announcement_text} onChange={event => setConfig(prev => ({ ...prev, announcement_text: event.target.value }))} className={inputClassName} placeholder="Envíos gratis..." />
                <div className="mt-4">
                  <p className="text-xs font-medium text-stone-500 uppercase tracking-widest mb-2">Vista previa</p>
                  <div className={`text-center px-4 py-2 text-xs font-medium uppercase tracking-widest transition-colors ${config.announcement_active ? 'bg-gold-500 text-black' : 'bg-stone-100 text-stone-400'}`}>{config.announcement_text || 'Tu anuncio aparecerá aquí'}</div>
                </div>
              </div>
              <div className="pt-5 border-t border-stone-200 flex items-center justify-between gap-4">
                <div><p className="text-sm font-medium text-stone-900">Modo Mantenimiento</p><p className="text-xs text-stone-500">{config.maintenance_mode ? 'Las rutas públicas muestran mantenimiento.' : 'La tienda pública está disponible.'}</p></div>
                <button type="button" role="switch" aria-checked={config.maintenance_mode} onClick={() => setConfig(prev => ({ ...prev, maintenance_mode: !prev.maintenance_mode }))} className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors ${config.maintenance_mode ? 'bg-gold-500' : 'bg-stone-300'}`}>
                  <span className={`inline-block h-5 w-5 mt-0.5 rounded-full bg-white shadow transition-transform ${config.maintenance_mode ? 'translate-x-5' : 'translate-x-0.5'}`} />
                </button>
              </div>
            </div>
          ))}
        </section>
      </div>

      <div className="mt-6 bg-white p-5 sm:p-6 rounded-lg border border-stone-200 shadow-sm">
        <button type="button" onClick={saveConfig} disabled={saving} className="w-full py-3 rounded-md bg-stone-900 text-white text-xs font-medium uppercase tracking-widest hover:bg-gold-500 hover:text-black disabled:opacity-60 transition-colors">
          {saving ? 'Guardando...' : 'Guardar Cambios'}
        </button>
        {saved && <p className="mt-4 flex items-center justify-center gap-2 text-sm text-emerald-700"><CheckCircle2 size={18} /> Cambios guardados correctamente.</p>}
        {saveError && <p className="mt-4 text-sm text-red-700 text-center">{saveError}</p>}
      </div>
    </div>
  );
}
