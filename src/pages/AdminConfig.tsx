import { useState } from "react";

const CONFIG_KEY = 'boutique-config';

interface BoutiqueConfig {
  storeName: string;
  description: string;
  whatsapp: string;
  bankDetails: string;
  maintenanceMode: boolean;
}

const defaultConfig: BoutiqueConfig = {
  storeName: 'Ysabel Rosher',
  description: 'Esencias y detalles artesanales para armonizar tu hogar y tu piel.',
  whatsapp: '18090000000',
  bankDetails: 'Banco Popular · Ahorros · Ysabel Rosher · 800-123456-7',
  maintenanceMode: false,
};

function loadConfig(): BoutiqueConfig {
  try {
    return { ...defaultConfig, ...JSON.parse(localStorage.getItem(CONFIG_KEY) || '{}') };
  } catch {
    return defaultConfig;
  }
}

export function AdminConfig() {
  const [config, setConfig] = useState<BoutiqueConfig>(loadConfig);
  const [saved, setSaved] = useState(false);

  const saveConfig = () => {
    localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-serif text-stone-900 mb-2">Configuración</h1>
        <p className="text-stone-600">Datos generales y estado de la tienda.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-lg border border-stone-200 shadow-sm">
          <h2 className="text-lg font-medium text-stone-900 mb-1">Datos de la Boutique y Ventas</h2>
          <p className="text-sm text-stone-500 mb-6">Información usada en pedidos y transferencias.</p>
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">Nombre de la tienda</label>
              <input
                value={config.storeName}
                onChange={event => setConfig(prev => ({ ...prev, storeName: event.target.value }))}
                className="w-full border border-stone-300 rounded-md px-3 py-2 focus:outline-none focus:ring-1 focus:ring-stone-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">Descripción corta</label>
              <textarea
                rows={3}
                value={config.description}
                onChange={event => setConfig(prev => ({ ...prev, description: event.target.value }))}
                className="w-full border border-stone-300 rounded-md px-3 py-2 focus:outline-none focus:ring-1 focus:ring-stone-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">Número de WhatsApp de pedidos</label>
              <input
                value={config.whatsapp}
                onChange={event => setConfig(prev => ({ ...prev, whatsapp: event.target.value }))}
                className="w-full border border-stone-300 rounded-md px-3 py-2 focus:outline-none focus:ring-1 focus:ring-stone-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">Datos bancarios para transferencias</label>
              <textarea
                rows={3}
                value={config.bankDetails}
                onChange={event => setConfig(prev => ({ ...prev, bankDetails: event.target.value }))}
                className="w-full border border-stone-300 rounded-md px-3 py-2 focus:outline-none focus:ring-1 focus:ring-stone-500"
              />
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg border border-stone-200 shadow-sm h-fit">
          <h2 className="text-lg font-medium text-stone-900 mb-1">Estado de la Tienda</h2>
          <p className="text-sm text-stone-500 mb-6">Controla el modo mantenimiento.</p>
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-stone-900">Modo Mantenimiento</p>
              <p className="text-xs text-stone-500">
                {config.maintenanceMode ? 'La tienda está marcada en mantenimiento.' : 'La tienda está activa.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setConfig(prev => ({ ...prev, maintenanceMode: !prev.maintenanceMode }))}
              role="switch"
              aria-checked={config.maintenanceMode}
              className={`relative inline-flex h-6 w-11 rounded-full transition-colors ${
                config.maintenanceMode ? 'bg-gold-500' : 'bg-stone-300'
              }`}
            >
              <span className={`inline-block h-5 w-5 mt-0.5 rounded-full bg-white shadow transition-transform ${
                config.maintenanceMode ? 'translate-x-5' : 'translate-x-0.5'
              }`} />
            </button>
          </div>
        </div>
      </div>

      <div className="mt-6 flex items-center gap-3">
        <button
          type="button"
          onClick={saveConfig}
          className="px-5 py-2.5 rounded-md bg-stone-900 text-white text-xs font-medium uppercase tracking-widest hover:bg-gold-500 hover:text-black transition-colors"
        >
          Guardar Configuración
        </button>
        {saved && <span className="text-sm text-emerald-700">Configuración guardada.</span>}
      </div>
    </div>
  );
}
