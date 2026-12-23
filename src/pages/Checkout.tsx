import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useOrders } from '../context/OrderContext';
import { formatDOP } from '../utils/currency';
import { CheckCircle2, ArrowLeft, CreditCard, Wallet } from 'lucide-react';
import { motion } from 'motion/react';
import { decrementStock, fetchProducts } from '../services/products';
import { getStoreSettings, StoreSettings } from '../services/settings';
import { supabase } from '../lib/supabase';

const PHONE_REGEX = /^(809|829|849)[0-9]{7}$/;
const MAX_TEXT_LENGTH = 100;
const STRIPE_CHECKOUT_DATA_KEY = 'stripeCheckoutData';
const NAME_CHARACTERS_REGEX = /[^\p{L} ]/gu;
const DOMINICAN_PROVINCES = [
  'Azua',
  'Bahoruco',
  'Barahona',
  'Dajabón',
  'Distrito Nacional',
  'Duarte',
  'El Seibo',
  'Elías Piña',
  'Espaillat',
  'Hato Mayor',
  'Hermanas Mirabal',
  'Independencia',
  'La Altagracia',
  'La Romana',
  'La Vega',
  'María Trinidad Sánchez',
  'Monseñor Nouel',
  'Monte Cristi',
  'Monte Plata',
  'Pedernales',
  'Peravia',
  'Puerto Plata',
  'Samaná',
  'San Cristóbal',
  'San José de Ocoa',
  'San Juan',
  'San Pedro de Macorís',
  'Sánchez Ramírez',
  'Santiago',
  'Santiago Rodríguez',
  'Santo Domingo',
  'Valverde',
];

function formatPhoneNumber(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 10);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
  return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
}

interface StripeCheckoutData {
  orderId: string;
  formData: {
    firstName: string;
    lastName: string;
    address: string;
    city: string;
    phone: string;
    paymentMethod: string;
  };
  items: Array<{
    id: number;
    name: string;
    price: number;
    img: string;
    quantity: number;
    stock: number;
  }>;
  total: number;
}

export function Checkout() {
  const { items, totalPrice, clearCart, removeFromCart, updateQuantity, syncCartStock } = useCart();
  const { addOrder } = useOrders();
  const navigate = useNavigate();
  const [isSuccess, setIsSuccess] = useState(false);
  const [successfulPaymentMethod, setSuccessfulPaymentMethod] = useState('');
  const [orderNumber, setOrderNumber] = useState<string>('');
  const [whatsappLink, setWhatsappLink] = useState<string>('');
  const [paymentCanceled, setPaymentCanceled] = useState(false);
  const [paymentError, setPaymentError] = useState('');
  const [accountCopied, setAccountCopied] = useState(false);
  const [stockError, setStockError] = useState('');
  const [settingsError, setSettingsError] = useState('');
  const [storeSettings, setStoreSettings] = useState<StoreSettings | null>(null);
  const [selectedAccountIndex, setSelectedAccountIndex] = useState(0);
  const handledStripeReturn = useRef(false);
  const settingsRef = useRef<StoreSettings | null>(null);

  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    address: '',
    city: '',
    phone: '',
    paymentMethod: 'transfer',
  });

  const [errors, setErrors] = useState({
    firstName: '',
    lastName: '',
    address: '',
    city: '',
    phone: '',
  });

  const [submitting, setSubmitting] = useState(false);
  const shippingCost = totalPrice >= (storeSettings?.free_shipping_min ?? 3500)
    ? 0
    : formData.city === 'Distrito Nacional' || formData.city === 'Santo Domingo'
      ? storeSettings?.shipping_sd ?? 200
      : formData.city
        ? storeSettings?.shipping_interior ?? 350
        : 0;
  const finalTotal = totalPrice + shippingCost;
  const hasUnavailableStock = items.some(item => item.stock <= 0 || item.quantity > item.stock);
  const bankAccounts = storeSettings?.bank_accounts ?? [];
  const selectedAccount = bankAccounts[selectedAccountIndex];
  const whatsappNumber = storeSettings?.whatsapp_number || import.meta.env.VITE_WHATSAPP_NUMBER || '18090000000';

  const handleCopyAccount = async () => {
    if (!selectedAccount) return;
    try {
      await navigator.clipboard.writeText(selectedAccount.accountNumber);
      setAccountCopied(true);
      window.setTimeout(() => setAccountCopied(false), 2000);
    } catch (error) {
      console.error('No se pudo copiar el número de cuenta:', error);
    }
  };

  useEffect(() => {
    getStoreSettings()
      .then(settings => {
        settingsRef.current = settings;
        setStoreSettings(settings);
        if (settings.bank_accounts.length === 0) {
          setFormData(prev => (
            prev.paymentMethod === 'transfer'
              ? { ...prev, paymentMethod: 'stripe' }
              : prev
          ));
        }
      })
      .catch(error => {
        console.error('Error cargando la configuración de la tienda:', error);
        setSettingsError('No pudimos cargar la configuración actual de pagos y envíos.');
        setFormData(prev => (
          prev.paymentMethod === 'transfer'
            ? { ...prev, paymentMethod: 'stripe' }
            : prev
        ));
      });
  }, []);

  useEffect(() => {
    syncCartStock().catch(() => {});

    const params = new URLSearchParams(window.location.search);
    const returnedSessionId = params.get('session_id');

    if (params.get('success') === 'true' && returnedSessionId) {
      if (handledStripeReturn.current) return;
      handledStripeReturn.current = true;

      const completeStripePayment = async () => {
        let paymentConfirmed = false;
        let shouldDecrementStock = false;
        let paidItems: StripeCheckoutData['items'] = [];
        try {
          const savedCheckoutData = sessionStorage.getItem(STRIPE_CHECKOUT_DATA_KEY);
          if (!savedCheckoutData) {
            throw new Error('No se encontraron los datos temporales del pago');
          }

          const checkoutData = JSON.parse(savedCheckoutData) as StripeCheckoutData;
          paidItems = checkoutData.items;

          sessionStorage.removeItem(STRIPE_CHECKOUT_DATA_KEY);

          const insertResult = await addOrder({
            id: checkoutData.orderId,
            client: {
              firstName: checkoutData.formData.firstName,
              lastName: checkoutData.formData.lastName,
              email: 'sin-correo@ysabelrosher.local',
              address: checkoutData.formData.address,
              city: checkoutData.formData.city,
              phone: checkoutData.formData.phone,
            },
            items: checkoutData.items,
            total: checkoutData.total,
            paymentMethod: checkoutData.formData.paymentMethod,
            status: 'Pagado',
            stripeSessionId: returnedSessionId,
          });
          paymentConfirmed = true;
          shouldDecrementStock = insertResult.inserted;

          let phone = settingsRef.current?.whatsapp_number;
          if (!phone) {
            try {
              const settings = await getStoreSettings();
              settingsRef.current = settings;
              phone = settings.whatsapp_number;
            } catch (error) {
              console.error('No se pudo cargar el WhatsApp configurado:', error);
            }
          }
          phone ||= import.meta.env.VITE_WHATSAPP_NUMBER || '18090000000';
          const message = `¡Hola! Quiero enviar el comprobante de pago de la orden ${checkoutData.orderId}.`;
          setWhatsappLink(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`);
          setOrderNumber(checkoutData.orderId.replace(/^#/, ''));
          setSuccessfulPaymentMethod('stripe');
          setIsSuccess(true);
          clearCart();
          window.history.replaceState({}, '', '/checkout');
        } catch (error) {
          console.error('Error completando el pago:', error);
          setPaymentError('No pudimos confirmar el pago. Contacta con nosotros por WhatsApp.');
        }

        if (paymentConfirmed && shouldDecrementStock) {
          try {
            for (const item of paidItems) {
              await decrementStock(item.id, item.quantity);
            }
          } catch (error) {
            console.error('Error actualizando el stock:', error);
          }
        }
      };

      completeStripePayment();
    } else if (params.get('canceled') === 'true') {
      if (handledStripeReturn.current) return;
      handledStripeReturn.current = true;
      setPaymentCanceled(true);
      sessionStorage.removeItem(STRIPE_CHECKOUT_DATA_KEY);
      window.history.replaceState({}, '', '/checkout');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { id, name, value } = e.target;
    const field = id || name;
    const nextValue = field === 'phone'
      ? formatPhoneNumber(value)
      : field === 'firstName' || field === 'lastName'
        ? value.replace(NAME_CHARACTERS_REGEX, '')
        : value;

    setFormData(prev => ({
      ...prev,
      [field]: nextValue
    }));
    if (errors[field as keyof typeof errors]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};
    let hasError = false;

    if (!formData.firstName.trim()) {
      newErrors.firstName = 'El nombre es obligatorio';
      hasError = true;
    } else if (formData.firstName.trim().length > MAX_TEXT_LENGTH) {
      newErrors.firstName = `Máximo ${MAX_TEXT_LENGTH} caracteres`;
      hasError = true;
    }

    if (!formData.lastName.trim()) {
      newErrors.lastName = 'Los apellidos son obligatorios';
      hasError = true;
    } else if (formData.lastName.trim().length > MAX_TEXT_LENGTH) {
      newErrors.lastName = `Máximo ${MAX_TEXT_LENGTH} caracteres`;
      hasError = true;
    }

    if (!formData.address.trim()) {
      newErrors.address = 'La dirección es obligatoria';
      hasError = true;
    } else if (formData.address.trim().length > MAX_TEXT_LENGTH) {
      newErrors.address = `Máximo ${MAX_TEXT_LENGTH} caracteres`;
      hasError = true;
    }

    if (!formData.city.trim()) {
      newErrors.city = 'La ciudad es obligatoria';
      hasError = true;
    } else if (formData.city.trim().length > MAX_TEXT_LENGTH) {
      newErrors.city = `Máximo ${MAX_TEXT_LENGTH} caracteres`;
      hasError = true;
    }

    if (!formData.phone.trim()) {
      newErrors.phone = 'El teléfono es obligatorio';
      hasError = true;
    } else if (!PHONE_REGEX.test(formData.phone.replace(/\D/g, ''))) {
      newErrors.phone = 'Teléfono inválido (ej: 809-555-1234)';
      hasError = true;
    }

    setErrors(newErrors as { firstName: string; lastName: string; address: string; city: string; phone: string });
    return !hasError;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) return;
    setSubmitting(true);
    setStockError('');

    const generatedOrder = Math.floor(10000 + Math.random() * 90000).toString();
    setOrderNumber(generatedOrder);

    try {
      if (formData.paymentMethod === 'transfer') {
        let latestSettings: StoreSettings;
        try {
          latestSettings = await getStoreSettings();
        } catch (error) {
          console.error('No se pudo verificar la configuración bancaria:', error);
          setStockError('No pudimos verificar las cuentas bancarias. Intenta nuevamente.');
          return;
        }
        if (latestSettings.bank_accounts.length === 0) {
          setStockError('La transferencia bancaria no está disponible porque no hay cuentas configuradas.');
          setFormData(prev => ({ ...prev, paymentMethod: 'stripe' }));
          return;
        }
        settingsRef.current = latestSettings;
        setStoreSettings(latestSettings);
      }

      if (formData.paymentMethod !== 'cash') {
        const allProducts = await fetchProducts();
        const unavailableItem = items.find(item => {
          const product = allProducts.find(currentProduct => currentProduct.id === item.id);
          return !product || product.stock === undefined || product.stock < item.quantity;
        });

        if (unavailableItem) {
          const product = allProducts.find(currentProduct => currentProduct.id === unavailableItem.id);
          const availableStock = product?.stock ?? 0;
          setStockError(
            availableStock <= 0
              ? `${unavailableItem.name} se acaba de agotar. Elimínalo para continuar.`
              : `${unavailableItem.name} solo tiene ${availableStock} disponibles. Ajusta la cantidad.`,
          );
          await syncCartStock();
          return;
        }
      }

      if (formData.paymentMethod === 'stripe') {
        const orderId = `#${generatedOrder}`;
        const { data, error } = await supabase.functions.invoke<{
          url: string;
          total: number;
          items: StripeCheckoutData['items'];
        }>(
          'create-checkout-session',
          {
            body: {
              items: items.map(item => ({
                id: item.id,
                quantity: item.quantity,
              })),
              orderId,
              originUrl: window.location.origin,
              province: formData.city,
            },
          },
        );

        if (error) throw error;
        if (!data?.url) throw new Error('Stripe no devolvió una URL de pago');
        if (!Array.isArray(data.items) || !Number.isFinite(data.total)) {
          throw new Error('Stripe no devolvió datos verificados del pedido');
        }

        sessionStorage.setItem(STRIPE_CHECKOUT_DATA_KEY, JSON.stringify({
          orderId,
          formData: {
            ...formData,
            firstName: formData.firstName.trim(),
            lastName: formData.lastName.trim(),
            address: formData.address.trim(),
            city: formData.city.trim(),
            phone: formData.phone.trim(),
          },
          items: data.items,
          total: data.total,
        }));

        window.location.assign(data.url);
        return;
      }

      const isCashPayment = formData.paymentMethod === 'cash';
      let message = isCashPayment
        ? '¡Hola! Quiero coordinar un pedido con pago contra entrega:\n\n'
        : `¡Hola! Me gustaría realizar un pedido (Orden #${generatedOrder}):\n\n`;
      items.forEach(item => {
        message += `- ${item.quantity}x ${item.name} (${formatDOP(item.price * item.quantity)})\n`;
      });
      message += `\n*Subtotal:* ${formatDOP(totalPrice)}`;
      message += `\n*Envío:* ${formatDOP(shippingCost)}`;
      message += `\n*Total a pagar:* ${formatDOP(finalTotal)}\n\n`;
      message += `*Datos de Envío:*\n`;
      message += `Nombre: ${formData.firstName.trim()} ${formData.lastName.trim()}\n`;
      message += `Teléfono: ${formData.phone.trim()}\n`;
      message += `Dirección: ${formData.address.trim()}, ${formData.city.trim()}\n`;
      message += `Método de pago: ${isCashPayment ? 'Efectivo a contraentrega' : 'Transferencia Bancaria'}`;

      const phone = whatsappNumber;
      const whatsappUrl = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
      setWhatsappLink(whatsappUrl);

      if (isCashPayment) {
        setSuccessfulPaymentMethod('cash');
        setIsSuccess(true);
        clearCart();
        window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
        return;
      }

      await addOrder({
        id: `#${generatedOrder}`,
        client: {
          firstName: formData.firstName.trim(),
          lastName: formData.lastName.trim(),
          email: 'sin-correo@ysabelrosher.local',
          address: formData.address.trim(),
          city: formData.city.trim(),
          phone: formData.phone.trim(),
        },
        items,
        total: finalTotal,
        paymentMethod: formData.paymentMethod,
        status: 'Procesando',
      });

      setSuccessfulPaymentMethod(formData.paymentMethod);
      setIsSuccess(true);
      clearCart();
    } catch (err) {
      console.error('Error procesando pedido:', err);
    } finally {
      setSubmitting(false);
    }
  };

  if (isSuccess) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-32 text-center">
        <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.5 }} className="flex flex-col items-center">
          <CheckCircle2 size={64} className="text-gold-500 mb-6" />
          <h1 className="text-3xl font-serif text-black uppercase tracking-widest mb-4">
            {successfulPaymentMethod === 'cash'
              ? 'Coordina tu pedido por WhatsApp'
              : '¡Gracias por tu pedido!'}
          </h1>
          {successfulPaymentMethod !== 'cash' && (
            <p className="text-black text-lg font-medium mb-2">Orden #{orderNumber}</p>
          )}
          <p className="text-black/70 font-light mb-8">
            {successfulPaymentMethod === 'cash'
              ? 'Tu pedido aún no está confirmado. Envía los detalles por WhatsApp para coordinar el pago contra entrega.'
              : successfulPaymentMethod === 'stripe'
                ? 'Tu pago ha sido confirmado. Haz clic en el siguiente botón para enviar tu comprobante por WhatsApp.'
                : 'Tu pedido ha sido registrado. Haz clic en el siguiente botón para enviar el comprobante de transferencia por WhatsApp.'}
          </p>
          <div className="flex flex-col gap-4 sm:flex-row justify-center w-full max-w-sm">
            <a href={whatsappLink} target="_blank" rel="noopener noreferrer" className="w-full bg-green-500 text-white px-8 py-4 rounded-none text-xs uppercase tracking-widest hover:bg-green-600 transition-colors duration-300 text-center font-bold">
              Enviar a WhatsApp
            </a>
            <Link to="/catalog" className="w-full bg-black text-white px-8 py-4 rounded-none text-xs uppercase tracking-widest hover:bg-gold-500 hover:text-black transition-colors duration-300 text-center">
              Volver al Catálogo
            </Link>
          </div>
        </motion.div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-32 text-center">
        <h1 className="text-2xl font-serif text-black uppercase tracking-widest mb-4">Tu carrito está vacío</h1>
        <p className="text-black/70 font-light mb-8">No puedes proceder al pago sin productos en el carrito.</p>
        <Link to="/catalog" className="inline-block bg-black text-white px-8 py-4 rounded-none text-xs uppercase tracking-widest hover:bg-gold-500 hover:text-black transition-colors duration-300">
          Ver Catálogo
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 overflow-x-hidden">
      <div className="mb-10">
        <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-xs uppercase tracking-widest text-black/60 hover:text-gold-500 transition-colors">
          <ArrowLeft size={16} /> Volver
        </button>
      </div>

      {paymentCanceled && (
        <p className="mb-8 text-sm text-amber-700 bg-amber-50 border border-amber-200 p-4">
          El pago fue cancelado. Tus productos siguen en el carrito; puedes volver a intentarlo.
        </p>
      )}
      
      <div className="flex flex-col lg:flex-row gap-16">
        <div className="flex-1">
          <h1 className="text-3xl font-serif text-black uppercase tracking-widest mb-2">Finalizar Compra</h1>
          <div className="w-16 h-px bg-gold-400 mb-10"></div>
          
          <form onSubmit={handleSubmit} className="space-y-8">
            <div className="bg-white p-8 border border-black/10 shadow-sm space-y-6">
              <h2 className="text-sm font-medium text-black uppercase tracking-widest border-b border-black/10 pb-4">Información de Contacto</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label htmlFor="firstName" className="block text-xs font-medium text-black uppercase tracking-widest mb-2">Nombre</label>
                  <input
                    required
                    type="text"
                    id="firstName"
                    maxLength={MAX_TEXT_LENGTH}
                    value={formData.firstName}
                    onChange={handleChange}
                    className={`w-full border border-black/10 bg-black/5 rounded-none px-4 py-3 focus:outline-none focus:bg-white focus:ring-1 focus:ring-gold-400 transition-colors ${errors.firstName ? 'border-red-500' : ''}`}
                  />
                  {errors.firstName && (
                    <p className="text-xs text-red-600 mt-1">{errors.firstName}</p>
                  )}
                </div>
                <div>
                  <label htmlFor="lastName" className="block text-xs font-medium text-black uppercase tracking-widest mb-2">Apellidos</label>
                  <input
                    required
                    type="text"
                    id="lastName"
                    maxLength={MAX_TEXT_LENGTH}
                    value={formData.lastName}
                    onChange={handleChange}
                    className={`w-full border border-black/10 bg-black/5 rounded-none px-4 py-3 focus:outline-none focus:bg-white focus:ring-1 focus:ring-gold-400 transition-colors ${errors.lastName ? 'border-red-500' : ''}`}
                  />
                  {errors.lastName && (
                    <p className="text-xs text-red-600 mt-1">{errors.lastName}</p>
                  )}
                </div>
              </div>
            </div>

            <div className="bg-white p-8 border border-black/10 shadow-sm space-y-6">
              <h2 className="text-sm font-medium text-black uppercase tracking-widest border-b border-black/10 pb-4">Dirección de Envío</h2>
              <div className="grid grid-cols-1 gap-6">
                <div>
                  <label htmlFor="address" className="block text-xs font-medium text-black uppercase tracking-widest mb-2">Dirección</label>
                  <input
                    required
                    type="text"
                    id="address"
                    maxLength={MAX_TEXT_LENGTH}
                    value={formData.address}
                    onChange={handleChange}
                    className={`w-full border border-black/10 bg-black/5 rounded-none px-4 py-3 focus:outline-none focus:bg-white focus:ring-1 focus:ring-gold-400 transition-colors ${errors.address ? 'border-red-500' : ''}`}
                  />
                  {errors.address && (
                    <p className="text-xs text-red-600 mt-1">{errors.address}</p>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-6">
                  <div>
                    <label htmlFor="city" className="block text-xs font-medium text-black uppercase tracking-widest mb-2">Provincia</label>
                    <select
                      required
                      id="city"
                      value={formData.city}
                      onChange={handleChange}
                      className={`w-full border border-black/10 bg-black/5 rounded-none px-4 py-3 focus:outline-none focus:bg-white focus:ring-1 focus:ring-gold-400 transition-colors ${errors.city ? 'border-red-500' : ''}`}
                    >
                      <option value="">Selecciona una provincia</option>
                      {DOMINICAN_PROVINCES.map(province => (
                        <option key={province} value={province}>{province}</option>
                      ))}
                    </select>
                    {errors.city && (
                      <p className="text-xs text-red-600 mt-1">{errors.city}</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="phone" className="block text-xs font-medium text-black uppercase tracking-widest mb-2">Teléfono</label>
                    <input
                      required
                      type="tel"
                      id="phone"
                      maxLength={12}
                      value={formData.phone}
                      onChange={handleChange}
                      className={`w-full border border-black/10 bg-black/5 rounded-none px-4 py-3 focus:outline-none focus:bg-white focus:ring-1 focus:ring-gold-400 transition-colors ${errors.phone ? 'border-red-500' : ''}`}
                    />
                    {errors.phone && (
                      <p className="text-xs text-red-600 mt-1">{errors.phone}</p>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white p-8 border border-black/10 shadow-sm space-y-6">
              <h2 className="text-sm font-medium text-black uppercase tracking-widest border-b border-black/10 pb-4">Método de Pago</h2>
              <div className="grid grid-cols-1 gap-4">
                {bankAccounts.length > 0 && (
                  <label className={`flex items-center p-4 border cursor-pointer transition-colors ${formData.paymentMethod === 'transfer' ? 'border-gold-400 bg-gold-400/5' : 'border-black/10 hover:bg-black/5'}`}>
                    <input type="radio" name="paymentMethod" value="transfer" checked={formData.paymentMethod === 'transfer'} onChange={handleChange} className="sr-only" />
                    <CreditCard className={`mr-4 ${formData.paymentMethod === 'transfer' ? 'text-gold-500' : 'text-black/40'}`} />
                    <div>
                      <p className="text-sm font-medium text-black uppercase tracking-widest">Transferencia Bancaria</p>
                      <p className="text-xs text-black/60 font-light mt-1">Envíanos el comprobante por WhatsApp</p>
                    </div>
                  </label>
                )}

                {formData.paymentMethod === 'transfer' && (
                  <div className="border border-black/10 bg-black/[0.02] p-5 space-y-3">
                    <p className="text-xs font-medium text-black uppercase tracking-widest">
                      Datos bancarios
                    </p>
                    {bankAccounts.length > 0 ? (
                      <>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {bankAccounts.map((account, index) => (
                            <button
                              key={`${account.bank}-${account.accountNumber}-${index}`}
                              type="button"
                              onClick={() => {
                                setSelectedAccountIndex(index);
                                setAccountCopied(false);
                              }}
                              className={`text-left p-3 border transition-colors ${selectedAccountIndex === index ? 'border-gold-400 bg-gold-400/10' : 'border-black/10 hover:border-black/30'}`}
                            >
                              <span className="block text-sm font-medium text-black">{account.bank}</span>
                              <span className="block text-xs text-black/60">{account.accountType}</span>
                            </button>
                          ))}
                        </div>
                        {selectedAccount && (
                          <div className="border-t border-black/10 pt-3 grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm text-black/70">
                            <p><span className="font-medium text-black">Banco:</span> {selectedAccount.bank}</p>
                            <p><span className="font-medium text-black">Tipo:</span> {selectedAccount.accountType}</p>
                            <p><span className="font-medium text-black">Titular:</span> {selectedAccount.holder}</p>
                            <p><span className="font-medium text-black">Cuenta:</span> {selectedAccount.accountNumber}</p>
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={handleCopyAccount}
                          className="w-full sm:w-auto px-5 py-2 bg-black text-white text-xs uppercase tracking-widest hover:bg-gold-500 hover:text-black transition-colors"
                        >
                          {accountCopied ? '¡Copiado!' : 'Copiar cuenta'}
                        </button>
                      </>
                    ) : (
                      <p className="text-sm text-black/60">No hay cuentas bancarias configuradas.</p>
                    )}
                  </div>
                )}

                <label className={`flex items-center p-4 border cursor-pointer transition-colors ${formData.paymentMethod === 'stripe' ? 'border-gold-400 bg-gold-400/5' : 'border-black/10 hover:bg-black/5'}`}>
                  <input type="radio" name="paymentMethod" value="stripe" checked={formData.paymentMethod === 'stripe'} onChange={handleChange} className="sr-only" />
                  <CreditCard className={`mr-4 ${formData.paymentMethod === 'stripe' ? 'text-gold-500' : 'text-black/40'}`} />
                  <div>
                    <p className="text-sm font-medium text-black uppercase tracking-widest">Tarjeta (Stripe)</p>
                    <p className="text-xs text-black/60 font-light mt-1">Pago seguro con tarjeta en modo prueba</p>
                  </div>
                </label>

                <label className={`flex items-center p-4 border cursor-pointer transition-colors ${formData.paymentMethod === 'cash' ? 'border-gold-400 bg-gold-400/5' : 'border-black/10 hover:bg-black/5'}`}>
                  <input type="radio" name="paymentMethod" value="cash" checked={formData.paymentMethod === 'cash'} onChange={handleChange} className="sr-only" />
                  <Wallet className={`mr-4 ${formData.paymentMethod === 'cash' ? 'text-gold-500' : 'text-black/40'}`} />
                  <div>
                    <p className="text-sm font-medium text-black uppercase tracking-widest">Efectivo al recibir</p>
                    <p className="text-xs text-black/60 font-light mt-1">Paga en efectivo cuando recibas tu pedido</p>
                  </div>
                </label>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || hasUnavailableStock}
              className={`w-full py-4 text-xs uppercase tracking-widest transition-colors duration-300 ${submitting ? 'bg-stone-400 cursor-not-allowed' : 'bg-black text-white hover:bg-gold-500 hover:text-black'}`}
            >
              {submitting
                ? 'Procesando...'
                : formData.paymentMethod === 'stripe'
                  ? `Pagar con Tarjeta (${formatDOP(finalTotal)})`
                  : `Confirmar Pedido vía WhatsApp (${formatDOP(finalTotal)})`}
            </button>

            {paymentError && (
              <p className="text-sm text-red-700 bg-red-50 border border-red-200 p-4">
                {paymentError}
              </p>
            )}
            {stockError && (
              <p className="text-sm text-red-700 bg-red-50 border border-red-200 p-4">
                {stockError}
              </p>
            )}
            {settingsError && (
              <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 p-4">
                {settingsError}
              </p>
            )}
          </form>
        </div>
        
        <div className="w-full lg:w-96">
          <div className="bg-black/5 p-8 border border-black/10 sticky top-24">
            <h2 className="text-sm font-medium text-black uppercase tracking-widest border-b border-black/10 pb-4 mb-6">Resumen del Pedido</h2>
            <div className="space-y-4 mb-6 max-h-[400px] overflow-y-auto pr-2">
              {items.map(item => (
                <div key={item.id} className={`flex gap-4 p-2 ${item.stock <= 0 || item.quantity > item.stock ? 'bg-red-50 border border-red-200' : ''}`}>
                  <div className="w-16 h-20 bg-white shrink-0">
                    <img src={item.img} alt={item.name} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-1 flex flex-col justify-center">
                    <h3 className="text-xs font-medium text-black uppercase tracking-widest mb-1 line-clamp-1">{item.name}</h3>
                    <p className="text-black/60 font-light text-xs mb-1">Cant: {item.quantity}</p>
                    <p className="text-gold-500 font-light text-sm">{formatDOP(item.price * item.quantity)}</p>
                    {(item.stock <= 0 || item.quantity > item.stock) && (
                      <p className="text-xs text-red-700 mt-1">
                        {item.stock <= 0
                          ? 'Producto agotado'
                          : `Solo quedan ${item.stock} disponibles`}
                      </p>
                    )}
                    <div className="flex items-center gap-2 mt-2">
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.id, item.quantity - 1)}
                        disabled={item.quantity <= 1}
                        className="w-7 h-7 border border-black/20 disabled:opacity-40"
                      >
                        -
                      </button>
                      <span className="text-xs">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.id, item.quantity + 1)}
                        disabled={item.quantity >= item.stock}
                        className="w-7 h-7 border border-black/20 disabled:opacity-40"
                      >
                        +
                      </button>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.id)}
                        className="text-xs text-red-600 ml-2"
                      >
                        Eliminar
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="border-t border-black/10 pt-4 space-y-4">
              <div className="flex justify-between text-black/70 text-sm font-light">
                <span>Subtotal</span>
                <span>{formatDOP(totalPrice)}</span>
              </div>
              <div className="flex justify-between text-black/70 text-sm font-light">
                <span>Envío</span>
                <span>
                  {totalPrice >= (storeSettings?.free_shipping_min ?? 3500)
                    ? 'Gratis (RD$0)'
                    : formData.city
                      ? formatDOP(shippingCost)
                      : 'Selecciona provincia'}
                </span>
              </div>
              <div className="border-t border-black/10 pt-4 flex justify-between text-black text-lg font-medium">
                <span className="uppercase text-sm tracking-widest flex items-center">Total Final</span>
                <span>{formatDOP(finalTotal)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
