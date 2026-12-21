import { useMemo, useState } from "react";
import { ShoppingBag, Users, TrendingUp } from "lucide-react";
import { useOrders } from "../context/OrderContext";
import { formatDOP } from "../utils/currency";

type DateRange = 'Hoy' | '7 días' | '30 días' | 'Todo';

function getRangeStart(range: DateRange): Date | null {
  const now = new Date();
  if (range === 'Todo') return null;
  const start = new Date(now);
  if (range === 'Hoy') {
    start.setHours(0, 0, 0, 0);
  } else {
    start.setDate(start.getDate() - (range === '7 días' ? 6 : 29));
    start.setHours(0, 0, 0, 0);
  }
  return start;
}

export function AdminDashboard() {
  const { orders } = useOrders();
  const [range, setRange] = useState<DateRange>('Todo');
  const ranges: DateRange[] = ['Hoy', '7 días', '30 días', 'Todo'];

  const filteredOrders = useMemo(() => {
    const start = getRangeStart(range);
    return orders.filter(order => !start || new Date(order.date) >= start);
  }, [orders, range]);

  const confirmedOrders = filteredOrders.filter(order =>
    order.status === 'Pagado' || order.status === 'Completado'
  );
  const income = confirmedOrders.reduce((sum, order) => sum + order.total, 0);
  const uniqueClients = new Set(
    filteredOrders
      .map(order => order.client.phone.replace(/\D/g, ''))
      .filter(Boolean),
  ).size;

  const chartData = useMemo(() => {
    const days = range === 'Hoy' ? 1 : range === '7 días' ? 7 : range === '30 días' ? 30 : 7;
    const today = new Date();
    const points = Array.from({ length: days }, (_, index) => {
      const date = new Date(today);
      date.setDate(today.getDate() - (days - index - 1));
      date.setHours(0, 0, 0, 0);
      return {
        key: date.toISOString().slice(0, 10),
        label: date.toLocaleDateString('es-DO', { day: '2-digit', month: 'short' }),
        value: 0,
      };
    });

    confirmedOrders.forEach(order => {
      const key = new Date(order.date).toISOString().slice(0, 10);
      const point = points.find(item => item.key === key);
      if (point) point.value += order.total;
    });

    return points;
  }, [confirmedOrders, range]);

  const maxChartValue = Math.max(...chartData.map(point => point.value), 1);

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between sm:items-end gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-serif text-stone-900 mb-2">Dashboard</h1>
          <p className="text-stone-600">Resumen de ventas y actividad.</p>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {ranges.map(option => (
            <button
              key={option}
              onClick={() => setRange(option)}
              className={`shrink-0 px-4 py-2 rounded-full text-xs font-medium border transition-colors ${
                range === option
                  ? 'bg-stone-900 text-white border-stone-900'
                  : 'bg-white text-stone-600 border-stone-300 hover:bg-stone-50'
              }`}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="bg-white p-6 rounded-lg border border-stone-200 shadow-sm">
          <div className="p-3 bg-stone-100 rounded-md text-stone-700 w-fit mb-5">
            <TrendingUp size={20} />
          </div>
          <h3 className="text-stone-500 text-sm font-medium mb-2">Ingresos Totales</h3>
          <p className="text-3xl font-semibold text-stone-900">{formatDOP(income)}</p>
        </div>

        <div className="bg-white p-6 rounded-lg border border-stone-200 shadow-sm">
          <div className="p-3 bg-stone-100 rounded-md text-stone-700 w-fit mb-5">
            <ShoppingBag size={20} />
          </div>
          <h3 className="text-stone-500 text-sm font-medium mb-2">Pedidos Realizados</h3>
          <p className="text-3xl font-semibold text-stone-900">{filteredOrders.length}</p>
        </div>

        <div className="bg-white p-6 rounded-lg border border-stone-200 shadow-sm">
          <div className="p-3 bg-stone-100 rounded-md text-stone-700 w-fit mb-5">
            <Users size={20} />
          </div>
          <h3 className="text-stone-500 text-sm font-medium mb-2">Clientes Únicos</h3>
          <p className="text-3xl font-semibold text-stone-900">{uniqueClients}</p>
        </div>
      </div>

      <div className="bg-white p-6 rounded-lg border border-stone-200 shadow-sm">
        <div className="mb-6">
          <h2 className="text-lg font-medium text-stone-900">Rendimiento de Ventas</h2>
          <p className="text-sm text-stone-500">Ingresos confirmados por día.</p>
        </div>
        <div className="h-64 flex items-end gap-2 sm:gap-4 overflow-x-auto pb-2">
          {chartData.map(point => (
            <div key={point.key} className="min-w-8 flex-1 flex flex-col items-center justify-end gap-2">
              <span className="text-[10px] text-stone-500">{formatDOP(point.value)}</span>
              <div
                className="w-full max-w-12 rounded-t bg-gold-400 transition-all"
                style={{ height: `${Math.max((point.value / maxChartValue) * 180, point.value > 0 ? 8 : 2)}px` }}
              />
              <span className="text-[10px] text-stone-400 whitespace-nowrap">{point.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
