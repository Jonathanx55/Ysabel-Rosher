import { Link, Outlet, useLocation } from "react-router-dom";
import { Menu, X, ShoppingCart } from "lucide-react";
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useCart } from "../context/CartContext";
import { CartDrawer } from "../components/CartDrawer";
import { getStoreSettings, StoreSettings } from "../services/settings";

export function UserLayout() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [storeSettings, setStoreSettings] = useState<StoreSettings | null>(null);
  const [loadingSettings, setLoadingSettings] = useState(true);
  const [policyModal, setPolicyModal] = useState<'privacy' | 'shipping' | null>(null);
  const location = useLocation();
  const { totalItems, setIsCartOpen } = useCart();

  useEffect(() => {
    getStoreSettings()
      .then(setStoreSettings)
      .catch(error => {
        console.error('Error cargando la configuración de la tienda:', error);
      })
      .finally(() => setLoadingSettings(false));
  }, []);

  const toggleMenu = () => setIsMobileMenuOpen(!isMobileMenuOpen);

  if (loadingSettings) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-gold-400 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (storeSettings?.maintenance_mode) {
    return (
      <div className="min-h-screen bg-stone-950 text-white flex items-center justify-center px-6 text-center">
        <div className="max-w-lg">
          <div translate="no" className="w-16 h-16 border border-gold-400 flex items-center justify-center mx-auto mb-8 text-gold-400 font-serif text-2xl">
            YR
          </div>
          <p className="text-gold-400 text-xs uppercase tracking-[0.35em] mb-4">Ysabel Rosher</p>
          <h1 className="font-serif text-3xl sm:text-4xl mb-4">Estamos preparando algo especial</h1>
          <p className="text-white/65 font-light leading-relaxed">
            Nuestra tienda está en mantenimiento temporal. Volveremos muy pronto.
          </p>
        </div>
      </div>
    );
  }

  const storeName = storeSettings?.store_name || 'Ysabel Rosher';

  return (
    <div className="min-h-screen flex flex-col bg-white">
      {storeSettings?.announcement_active && storeSettings.announcement_text && (
        <div className="bg-gold-500 text-black text-center px-4 py-2 text-xs sm:text-sm font-medium uppercase tracking-widest">
          {storeSettings.announcement_text}
        </div>
      )}
      <header className="sticky top-0 z-50 bg-white/90 backdrop-blur-md border-b border-black/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-4 group">
            {/* 
              Logo image placeholder. User should upload their image as 'logo.png' to 'src/assets/images/'
              and import it here to replace the text if they want.
            */}
            <div translate="no" className="w-12 h-12 border border-gold-400 flex items-center justify-center rounded-none bg-black text-gold-400 font-serif text-xl group-hover:bg-gold-500 group-hover:text-black group-hover:border-black transition-colors duration-300">
              YR
            </div>
            <span className="text-xl font-serif text-black tracking-widest uppercase hidden sm:block">
              {storeName}
            </span>
          </Link>
          
          <nav className="hidden md:flex gap-8 items-center">
            <Link to="/catalog" className="text-sm font-medium text-black/70 hover:text-gold-500 uppercase tracking-widest transition-colors">Catálogo</Link>
            <Link to="/about" className="text-sm font-medium text-black/70 hover:text-gold-500 uppercase tracking-widest transition-colors">Nosotros</Link>
            <Link to="/contact" className="text-sm font-medium text-black/70 hover:text-gold-500 uppercase tracking-widest transition-colors">Contacto</Link>
            <button onClick={() => setIsCartOpen(true)} className="relative text-black/70 hover:text-gold-500 transition-colors">
              <ShoppingCart size={20} />
              {totalItems > 0 && (
                <span className="absolute -top-1.5 -right-2 bg-red-500 text-white text-[10px] w-4 h-4 flex items-center justify-center rounded-full font-bold">
                  {totalItems}
                </span>
              )}
            </button>
          </nav>

          <div className="md:hidden flex items-center gap-6">
            <button onClick={() => setIsCartOpen(true)} className="relative text-black/70 hover:text-gold-500 transition-colors">
              <ShoppingCart size={24} />
              {totalItems > 0 && (
                <span className="absolute -top-1.5 -right-2 bg-red-500 text-white text-[10px] w-4 h-4 flex items-center justify-center rounded-full font-bold">
                  {totalItems}
                </span>
              )}
            </button>
            <button onClick={toggleMenu} className="text-black hover:text-gold-500 transition-colors">
              {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation */}
        <AnimatePresence>
          {isMobileMenuOpen && (
            <motion.nav 
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="md:hidden bg-white border-b border-black/10 overflow-hidden"
            >
              <div className="px-4 py-6 flex flex-col gap-6 text-center">
                <Link to="/catalog" onClick={() => setIsMobileMenuOpen(false)} className="text-sm font-medium text-black/70 hover:text-gold-500 uppercase tracking-widest transition-colors">Catálogo</Link>
                <Link to="/about" onClick={() => setIsMobileMenuOpen(false)} className="text-sm font-medium text-black/70 hover:text-gold-500 uppercase tracking-widest transition-colors">Nosotros</Link>
                <Link to="/contact" onClick={() => setIsMobileMenuOpen(false)} className="text-sm font-medium text-black/70 hover:text-gold-500 uppercase tracking-widest transition-colors">Contacto</Link>
              </div>
            </motion.nav>
          )}
        </AnimatePresence>
      </header>

      <main className="flex-1 relative">
        <motion.div
          key={location.pathname}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="w-full h-full"
        >
          <Outlet />
        </motion.div>
      </main>

      <footer className="bg-black text-white py-16 text-center border-t border-gold-400/20">
        <div className="mx-4 mb-8 px-4 py-2 border border-gold-400/30 bg-gold-400/5 text-gold-300 text-[10px] sm:text-xs uppercase tracking-widest">
          Entorno de Demostración / Modo Prueba — Sin cobros reales
        </div>
        <div className="w-12 h-px bg-gold-400 mx-auto mb-8"></div>
        <p className="font-serif tracking-widest text-lg mb-4 text-gold-400">{storeName}</p>
        <p className="font-light text-white/60 text-sm tracking-wide">
          {storeSettings?.short_description || 'Esencias y Cuidados Artesanales.'}
        </p>
        {(storeSettings?.contact_email || storeSettings?.contact_phone || storeSettings?.contact_address) && (
          <div className="mt-5 flex flex-col sm:flex-row justify-center gap-2 sm:gap-6 text-xs text-white/60">
            {storeSettings.contact_email && (
              <a href={`mailto:${storeSettings.contact_email}`} className="hover:text-gold-400 transition-colors">
                {storeSettings.contact_email}
              </a>
            )}
            {storeSettings.contact_phone && (
              <a href={`tel:${storeSettings.contact_phone.replace(/\D/g, '')}`} className="hover:text-gold-400 transition-colors">
                {storeSettings.contact_phone}
              </a>
            )}
            {storeSettings.contact_address && <span>{storeSettings.contact_address}</span>}
          </div>
        )}
        <div className="mt-8 flex justify-center gap-8 text-xs uppercase tracking-widest flex-wrap px-4">
          <Link to="/faq" className="text-white/60 hover:text-gold-400 transition-colors">Preguntas Frecuentes</Link>
          <Link to="/contact" className="text-white/60 hover:text-gold-400 transition-colors">Contacto</Link>
          <Link to="/about" className="text-white/60 hover:text-gold-400 transition-colors">Historia</Link>
          <button type="button" onClick={() => setPolicyModal('privacy')} className="text-white/60 hover:text-gold-400 transition-colors">Política de Privacidad</button>
          <button type="button" onClick={() => setPolicyModal('shipping')} className="text-white/60 hover:text-gold-400 transition-colors">Envíos y Devoluciones</button>
        </div>
      </footer>
      <AnimatePresence>
        {policyModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black/60 px-4 py-8 flex items-center justify-center"
            onClick={() => setPolicyModal(null)}
          >
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              role="dialog"
              aria-modal="true"
              aria-labelledby="policy-title"
              onClick={event => event.stopPropagation()}
              className="w-full max-w-lg max-h-[85vh] overflow-y-auto bg-white text-black p-6 sm:p-8 rounded-lg shadow-xl"
            >
              <div className="flex items-start justify-between gap-4 mb-5">
                <h2 id="policy-title" className="font-serif text-xl sm:text-2xl uppercase tracking-widest">
                  {policyModal === 'privacy'
                    ? 'Política de Privacidad'
                    : 'Términos de Envío y Devoluciones'}
                </h2>
                <button type="button" onClick={() => setPolicyModal(null)} aria-label="Cerrar" className="p-1 text-black/50 hover:text-black">
                  <X size={20} />
                </button>
              </div>
              {policyModal === 'privacy' ? (
                <div className="space-y-4 text-sm text-black/70 font-light leading-relaxed">
                  <p>Usamos únicamente el nombre, teléfono y dirección proporcionados para coordinar el envío de tu pedido.</p>
                  <p>Estos datos se utilizan para contactar contigo por WhatsApp y confirmar disponibilidad, entrega y detalles del pedido.</p>
                  <p>No vendemos ni compartimos tus datos con terceros para fines publicitarios. Puedes solicitar la eliminación de tus datos contactándonos por WhatsApp.</p>
                </div>
              ) : (
                <div className="space-y-4 text-sm text-black/70 font-light leading-relaxed">
                  <p>Los envíos se coordinan por WhatsApp después de confirmar el pedido y la dirección de entrega.</p>
                  <p>Las tarifas y tiempos pueden variar según la provincia. El costo final se confirma antes de completar el pedido.</p>
                  <p>Para solicitudes de devolución, contáctanos con el número de pedido. Cada caso se revisará según el estado del producto y el motivo de la solicitud.</p>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <CartDrawer />
    </div>
  );
}
