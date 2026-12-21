import { useState } from "react";
import { Search } from "lucide-react";
import { useOrders } from "../context/OrderContext";
import { formatDOP } from "../utils/currency";

export function AdminClients() {
  const { orders } = useOrders();
  const [search, setSearch] = useState('');

  const clientsMap = new Map<string, {
    phone: string;
    name: string;
    province: string;
    orders: number;
    totalSpent: number;
  }>();

  orders.forEach(order => {
    const phone = order.client.phone.replace(/\D/g, '');
    if (!phone) return;
    const existing = clientsMap.get(phone);
    if (existing) {
      existing.orders += 1;
      existing.totalSpent += order.total;
    } else {
      clientsMap.set(phone, {
        phone,
        name: `${order.client.firstName} ${order.client.lastName}`,
        province: order.client.city,
        orders: 1,
        totalSpent: order.total,
      });
    }
  });

  const clients = Array.from(clientsMap.values()).filter(client =>
    client.name.toLowerCase().includes(search.toLowerCase()) ||
    client.phone.includes(search.replace(/\D/g, ''))
  );

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto">
      <div className="flex flex-col md:flex-row justify-between md:items-end gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-serif text-stone-900 mb-2">Directorio de Clientes</h1>
          <p className="text-stone-600">Clientes agrupados por número de teléfono.</p>
        </div>
        <div className="relative w-full md:w-64">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            value={search}
            onChange={event => setSearch(event.target.value)}
            placeholder="Buscar cliente..."
            className="w-full pl-10 pr-4 py-2 border border-stone-300 rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-stone-500"
          />
        </div>
      </div>

      <div className="bg-white rounded-lg border border-stone-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-max">
            <thead>
              <tr className="bg-stone-50 border-b border-stone-200 text-sm text-stone-500">
                <th className="py-3 px-6 font-medium">Cliente</th>
                <th className="py-3 px-6 font-medium">Teléfono</th>
                <th className="py-3 px-6 font-medium">Provincia</th>
                <th className="py-3 px-6 font-medium">Pedidos</th>
                <th className="py-3 px-6 font-medium">Total Comprado</th>
              </tr>
            </thead>
            <tbody className="text-sm">
              {clients.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-stone-500">No hay clientes.</td>
                </tr>
              ) : clients.map(client => (
                <tr key={client.phone} className="border-b border-stone-100 last:border-0 hover:bg-stone-50">
                  <td className="py-4 px-6 text-stone-900 font-medium">{client.name}</td>
                  <td className="py-4 px-6 text-stone-600">{client.phone}</td>
                  <td className="py-4 px-6 text-stone-600">{client.province}</td>
                  <td className="py-4 px-6 text-stone-600">{client.orders}</td>
                  <td className="py-4 px-6 text-stone-900 font-medium">{formatDOP(client.totalSpent)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
