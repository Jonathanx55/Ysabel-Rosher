import { Fragment, useRef, useState } from "react";
import { Search, Eye, MessageCircle, ChevronDown } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useOrders } from "../context/OrderContext";
import { formatDOP } from "../utils/currency";
import { fetchProducts, updateStock } from "../services/products";

export function AdminOrders() {
  const { orders, updateOrderStatus } = useOrders();
  const processingOrderIds = useRef(new Set<string>());
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Todos' | 'Procesando' | 'Pagado' | 'Completado' | 'Cancelado'>('Todos');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);

  const handleMarkCompleted = async (id: string) => {
    if (processingOrderIds.current.has(id)) return;
    processingOrderIds.current.add(id);
    setUpdatingOrderId(id);

    const order = orders.find(currentOrder => currentOrder.id === id);
    try {
      if (!order) throw new Error('Pedido no encontrado');

      if (order.status === 'Procesando' && order.paymentMethod === 'transfer') {
        const allProducts = await fetchProducts();
        const unavailableItem = order.items.find(item => {
          const product = allProducts.find(currentProduct => currentProduct.id === item.id);
          return !product || (product.stock ?? 0) < item.quantity;
        });

        if (unavailableItem) {
          const product = allProducts.find(currentProduct => currentProduct.id === unavailableItem.id);
          const availableStock = product?.stock ?? 0;
          window.alert(
            `No hay stock suficiente para completar este pedido. ${unavailableItem.name}: disponible ${availableStock}, requerido ${unavailableItem.quantity}.`,
          );
          return;
        }

        await updateOrderStatus(id, 'Completado');

        for (const item of order.items) {
          const product = allProducts.find(currentProduct => currentProduct.id === item.id);
          if (product) {
            const newStock = (product.stock ?? 0) - item.quantity;
            await updateStock(item.id, newStock);
          }
        }
      } else {
        await updateOrderStatus(id, 'Completado');
      }
    } catch (error) {
      console.error('Error completando el pedido:', error);
    } finally {
      processingOrderIds.current.delete(id);
      setUpdatingOrderId(null);
    }
  };

  const handleCancel = (id: string) => {
    updateOrderStatus(id, 'Cancelado');
  };

  const normalizedSearch = searchTerm.trim().toLowerCase().replace(/^#/, '');
  const normalizedPhoneSearch = searchTerm.replace(/\D/g, '');
  const filteredOrders = orders.filter(order => {
    const matchesStatus = statusFilter === 'Todos' || order.status === statusFilter;
    const ticket = order.id.replace(/^#/, '').toLowerCase();
    const clientName = `${order.client.firstName} ${order.client.lastName}`.toLowerCase();
    const phone = order.client.phone.replace(/\D/g, '');
    const matchesSearch =
      !normalizedSearch ||
      ticket.includes(normalizedSearch) ||
      clientName.includes(normalizedSearch) ||
      (normalizedPhoneSearch.length > 0 && phone.includes(normalizedPhoneSearch));

    return matchesStatus && matchesSearch;
  });
  const sortedOrders = [...filteredOrders].sort((first, second) => {
    const firstTimestamp = new Date(first.created_at || 0).getTime();
    const secondTimestamp = new Date(second.created_at || 0).getTime();
    return sortOrder === 'newest'
      ? secondTimestamp - firstTimestamp
      : firstTimestamp - secondTimestamp;
  });

  const getWhatsAppUrl = (order: (typeof orders)[number]) => {
    const phoneDigits = order.client.phone.replace(/\D/g, '');
    const whatsappPhone = phoneDigits.length === 10 ? `1${phoneDigits}` : phoneDigits;
    const message = `Hola ${order.client.firstName}, te contactamos por tu pedido ${order.id}. ¿Cómo podemos ayudarte?`;
    return `https://wa.me/${whatsappPhone}?text=${encodeURIComponent(message)}`;
  };

  const getShippingWhatsAppUrl = (order: (typeof orders)[number]) => {
    const phoneDigits = order.client.phone.replace(/\D/g, '');
    const whatsappPhone = phoneDigits.length === 10 ? `1${phoneDigits}` : phoneDigits;
    const message =
      `Hola ${order.client.firstName}, ¿podrías confirmarme si estarás disponible hoy en ${order.client.address}, ${order.client.city} para recibir tu pedido ${order.id}?`;
    return `https://wa.me/${whatsappPhone}?text=${encodeURIComponent(message)}`;
  };

  const formatOrderDate = (order: (typeof orders)[number]) => {
    const date = new Date(order.created_at || 0);
    if (Number.isNaN(date.getTime())) return 'Fecha no disponible';
    return new Intl.DateTimeFormat('es-DO', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    }).format(date);
  };

  const getPaymentMethodLabel = (paymentMethod: string) => {
    if (paymentMethod === 'stripe') return 'Tarjeta (Stripe)';
    if (paymentMethod === 'cash') return 'Efectivo';
    return 'Transferencia';
  };

  const statusFilters = ['Todos', 'Procesando', 'Pagado', 'Completado', 'Cancelado'] as const;

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-8 gap-4">
        <div>
          <h1 className="text-2xl font-serif text-stone-900 mb-2">Gestión de Pedidos</h1>
          <p className="text-stone-600">Revisa, procesa y administra todas las órdenes de la tienda.</p>
        </div>
        <div className="relative w-full md:w-64">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <Search size={16} className="text-stone-400" />
          </div>
          <input
            type="text"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Buscar pedido, cliente o teléfono..."
            className="pl-10 pr-4 py-2 border border-stone-300 rounded-md text-sm w-full focus:outline-none focus:ring-1 focus:ring-stone-500 bg-white"
          />
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 mb-4">
        <div className="flex gap-2 overflow-x-auto">
          {statusFilters.map(status => (
            <button
              key={status}
              onClick={() => setStatusFilter(status)}
              className={`shrink-0 px-4 py-2 rounded-full text-xs font-medium border transition-colors ${
                statusFilter === status
                  ? 'bg-stone-900 text-white border-stone-900'
                  : 'bg-white text-stone-600 border-stone-300 hover:bg-stone-50'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
        <select
          aria-label="Ordenar pedidos"
          value={sortOrder}
          onChange={event => setSortOrder(event.target.value as 'newest' | 'oldest')}
          className="shrink-0 px-3 py-2 border border-stone-300 rounded-md text-xs font-medium bg-white text-stone-600 focus:outline-none focus:ring-1 focus:ring-stone-500"
        >
          <option value="newest">Más recientes</option>
          <option value="oldest">Más antiguos</option>
        </select>
      </div>

      <div className="bg-white rounded-lg border border-stone-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-max">
            <thead>
              <tr className="bg-stone-50 border-b border-stone-200 text-sm text-stone-500">
                <th className="py-3 px-6 font-medium">#Ticket</th>
                <th className="py-3 px-6 font-medium">Cliente</th>
                <th className="py-3 px-6 font-medium">Provincia</th>
                <th className="py-3 px-6 font-medium">Método de Pago</th>
                <th className="py-3 px-6 font-medium">Total</th>
                <th className="py-3 px-6 font-medium">Estado</th>
                <th className="py-3 px-6 font-medium text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="text-sm">
              {sortedOrders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-stone-500">No hay pedidos que coincidan.</td>
                </tr>
              ) : (
                sortedOrders.map(order => (
                  <Fragment key={order.id}>
                    <tr
                      onClick={() => setExpandedOrderId(expandedOrderId === order.id ? null : order.id)}
                      className="border-b border-stone-100 hover:bg-stone-50 cursor-pointer"
                    >
                      <td className="py-4 px-6 text-stone-900 font-medium">{order.id}</td>
                      <td className="py-4 px-6 text-stone-600">{order.client.firstName} {order.client.lastName}</td>
                      <td className="py-4 px-6 text-stone-600">{order.client.city}</td>
                      <td className="py-4 px-6">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                          order.paymentMethod === 'stripe'
                            ? 'bg-violet-100 text-violet-700'
                            : order.paymentMethod === 'cash'
                              ? 'bg-blue-100 text-blue-700'
                              : 'bg-amber-100 text-amber-700'
                        }`}>
                          {getPaymentMethodLabel(order.paymentMethod)}
                        </span>
                      </td>
                      <td className="py-4 px-6 text-stone-900 font-medium">{formatDOP(order.total)}</td>
                      <td className="py-4 px-6">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                          order.status === 'Completado' || order.status === 'Pagado'
                            ? 'bg-emerald-100 text-emerald-700'
                            : order.status === 'Procesando'
                              ? 'bg-amber-100 text-amber-700'
                              : 'bg-red-100 text-red-700'
                        }`}>
                          {order.status}
                        </span>
                      </td>
                      <td className="py-4 px-6 text-right">
                        {(order.status === 'Pagado' || order.status === 'Procesando') && (
                          <div className="flex items-center justify-end gap-3">
                            <button
                              onClick={(event) => {
                                event.stopPropagation();
                                handleMarkCompleted(order.id);
                              }}
                              disabled={updatingOrderId === order.id}
                              className="px-3 py-2 bg-stone-900 text-white rounded-md text-xs font-medium hover:bg-gold-500 hover:text-stone-900 transition-colors disabled:opacity-60"
                            >
                              Marcar Completado
                            </button>
                            <button
                              onClick={(event) => {
                                event.stopPropagation();
                                handleCancel(order.id);
                              }}
                              className="text-xs text-stone-500 hover:text-red-600"
                            >
                              Cancelar
                            </button>
                          </div>
                        )}
                        <button
                          onClick={(event) => {
                            event.stopPropagation();
                            setExpandedOrderId(expandedOrderId === order.id ? null : order.id);
                          }}
                          className="text-stone-600 hover:text-gold-500 transition-colors"
                          title="Ver detalles"
                        >
                          {expandedOrderId === order.id ? <ChevronDown size={18} /> : <Eye size={18} />}
                        </button>
                      </td>
                    </tr>
                    <AnimatePresence initial={false}>
                      {expandedOrderId === order.id && (
                        <motion.tr
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          className="border-b border-stone-200"
                        >
                          <td colSpan={7} className="p-0">
                            <div className="p-4 sm:p-6 bg-stone-50 grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 text-sm">
                              <div className="bg-white border border-stone-200 rounded-lg p-4 sm:p-5">
                                <p className="font-medium text-stone-900 mb-4">Productos</p>
                                <div className="space-y-3">
                                  {order.items.map(item => (
                                    <div key={item.id} className="flex justify-between gap-4 py-2 border-b border-stone-100 last:border-0 text-stone-600">
                                      <span>{item.quantity} × {item.name}</span>
                                      <span>{formatDOP(item.price * item.quantity)}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                              <div className="bg-white border border-stone-200 rounded-lg p-4 sm:p-5">
                                <p className="font-medium text-stone-900 mb-4">Datos de Entrega y Fecha/Hora</p>
                                <div className="space-y-3 text-stone-600">
                                  <p><span className="font-medium text-stone-900">Teléfono:</span> {order.client.phone}</p>
                                  <p><span className="font-medium text-stone-900">Dirección:</span> {order.client.address}, {order.client.city}</p>
                                  <p><span className="font-medium text-stone-900">Fecha y hora:</span> {formatOrderDate(order)}</p>
                                </div>
                                <div className="flex flex-wrap gap-3 mt-4">
                                  <a
                                    href={getWhatsAppUrl(order)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-green-50 text-green-800 border border-green-200 rounded-md hover:bg-green-100 transition-colors"
                                  >
                                    <MessageCircle size={16} /> Contactar cliente
                                  </a>
                                  {(order.status === 'Pagado' || order.status === 'Procesando') && (
                                    <a
                                      href={getShippingWhatsAppUrl(order)}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-600 text-white rounded-md hover:bg-emerald-700 transition-colors"
                                    >
                                      <MessageCircle size={16} /> Avisar envío por WhatsApp
                                    </a>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>
                        </motion.tr>
                      )}
                    </AnimatePresence>
                  </Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>
        {sortedOrders.length > 0 && (
          <div className="p-4 border-t border-stone-200 text-sm text-stone-500 flex justify-between items-center">
            <span>Mostrando 1 a {sortedOrders.length} de {sortedOrders.length} pedidos</span>
            <div className="flex gap-2">
              <button className="px-3 py-1 border border-stone-300 rounded hover:bg-stone-50" disabled>Anterior</button>
              <button className="px-3 py-1 border border-stone-300 rounded hover:bg-stone-50 bg-white" disabled>Siguiente</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
