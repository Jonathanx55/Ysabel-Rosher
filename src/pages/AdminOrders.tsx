import { Link } from "react-router-dom";
import { useRef, useState } from "react";
import { Search, Filter, Eye } from "lucide-react";
import { useOrders } from "../context/OrderContext";
import { formatDOP } from "../utils/currency";
import { fetchProducts, updateStock } from "../services/products";

export function AdminOrders() {
  const { orders, updateOrderStatus } = useOrders();
  const processingOrderIds = useRef(new Set<string>());
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  const formatDate = (isoString: string) => {
    const date = new Date(isoString);
    return date.toLocaleDateString('es-DO', { 
      day: '2-digit', month: 'short', year: 'numeric', 
      hour: '2-digit', minute: '2-digit' 
    });
  };

  const handleMarkCompleted = async (id: string) => {
    if (processingOrderIds.current.has(id)) return;
    processingOrderIds.current.add(id);
    setUpdatingOrderId(id);

    const order = orders.find(currentOrder => currentOrder.id === id);
    try {
      if (!order) throw new Error('Pedido no encontrado');

      await updateOrderStatus(id, 'Completado');

      if (order.status === 'Procesando' && order.paymentMethod === 'transfer') {
        const allProducts = await fetchProducts();
        for (const item of order.items) {
          const product = allProducts.find(currentProduct => currentProduct.id === item.id);
          if (product) {
            const newStock = Math.max(0, (product.stock ?? 0) - item.quantity);
            await updateStock(item.id, newStock);
          }
        }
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

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-8 gap-4">
        <div>
          <h1 className="text-2xl font-serif text-stone-900 mb-2">Gestión de Pedidos</h1>
          <p className="text-stone-600">Revisa, procesa y administra todas las órdenes de la tienda.</p>
        </div>
        <div className="flex gap-2">
          <button className="flex items-center gap-2 px-4 py-2 border border-stone-300 rounded-md text-sm bg-white hover:bg-stone-50 text-stone-700 transition-colors">
            <Filter size={16} /> Filtrar
          </button>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search size={16} className="text-stone-400" />
            </div>
            <input type="text" placeholder="Buscar pedido..." className="pl-10 pr-4 py-2 border border-stone-300 rounded-md text-sm w-full md:w-64 focus:outline-none focus:ring-1 focus:ring-stone-500 bg-white" />
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg border border-stone-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-max">
            <thead>
              <tr className="bg-stone-50 border-b border-stone-200 text-sm text-stone-500">
                <th className="py-3 px-6 font-medium">Pedido</th>
                <th className="py-3 px-6 font-medium">Fecha</th>
                <th className="py-3 px-6 font-medium">Cliente</th>
                <th className="py-3 px-6 font-medium">Estado</th>
                <th className="py-3 px-6 font-medium">Artículos</th>
                <th className="py-3 px-6 font-medium">Total</th>
                <th className="py-3 px-6 font-medium text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="text-sm">
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-stone-500">No hay pedidos registrados.</td>
                </tr>
              ) : (
                orders.map((order, i) => (
                  <tr key={order.id} className="border-b border-stone-100 last:border-0 hover:bg-stone-50">
                    <td className="py-4 px-6 text-stone-900 font-medium">{order.id}</td>
                    <td className="py-4 px-6 text-stone-500">{formatDate(order.date)}</td>
                    <td className="py-4 px-6 text-stone-600">
                      <div>{order.client.firstName} {order.client.lastName}</div>
                      <div className="text-xs text-stone-400">{order.client.phone}</div>
                    </td>
                    <td className="py-4 px-6">
                      <span
                        className={`px-2 py-1 rounded-full text-xs font-medium ${
                          order.status === 'Completado' ? 'bg-emerald-100 text-emerald-700' :
                          order.status === 'Procesando' ? 'bg-amber-100 text-amber-700' :
                          order.status === 'Pagado' ? 'bg-emerald-100 text-emerald-700' :
                          'bg-red-100 text-red-700'
                        }`}
                      >
                        {order.status}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-stone-600">{order.items.reduce((acc, item) => acc + item.quantity, 0)}</td>
                    <td className="py-4 px-6 text-stone-900 font-medium">{formatDOP(order.total)}</td>
                    <td className="py-4 px-6 text-right">
                      {(order.status === 'Pagado' || order.status === 'Procesando') && (
                        <div className="flex items-center justify-end gap-3">
                          <button
                            onClick={() => handleMarkCompleted(order.id)}
                            disabled={updatingOrderId === order.id}
                            className="px-3 py-2 bg-stone-900 text-white rounded-md text-xs font-medium hover:bg-gold-500 hover:text-stone-900 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                          >
                            Marcar Completado
                          </button>
                          <button
                            onClick={() => handleCancel(order.id)}
                            className="text-xs text-stone-500 hover:text-red-600 transition-colors"
                          >
                            Cancelar
                          </button>
                        </div>
                      )}
                      <button className="text-stone-600 hover:text-gold-500 transition-colors" title="Ver Detalles">
                        <Eye size={18} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {orders.length > 0 && (
          <div className="p-4 border-t border-stone-200 text-sm text-stone-500 flex justify-between items-center">
            <span>Mostrando 1 a {orders.length} de {orders.length} pedidos</span>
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
