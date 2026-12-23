import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search } from "lucide-react";
import {
  deleteProduct,
  fetchProducts,
  removeProductImage,
  updateStock,
} from "../services/products";

type StockFilter = 'Todos' | 'Stock Bajo' | 'Agotados';

export function AdminInventory() {
  const navigate = useNavigate();
  const [products, setProducts] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<StockFilter>('Todos');
  const [pendingStock, setPendingStock] = useState<Record<number, number>>({});
  const [updatingStockId, setUpdatingStockId] = useState<number | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchProducts().then(setProducts).catch((err: Error) => {
      setError(err.message);
    });
  }, []);

  const filteredProducts = products.filter(product => {
    const stock = product.stock ?? 0;
    const matchesSearch = product.name.toLowerCase().includes(search.toLowerCase());
    const matchesFilter =
      filter === 'Todos' ||
      (filter === 'Stock Bajo' && stock > 0 && stock <= 3) ||
      (filter === 'Agotados' && stock === 0);
    return matchesSearch && matchesFilter;
  });

  const changeStock = (id: number, change: 1 | -1) => {
    const product = products.find(current => current.id === id);
    if (!product) return;
    const current = pendingStock[id] ?? product.stock ?? 0;
    setPendingStock(prev => ({ ...prev, [id]: Math.max(0, current + change) }));
  };

  const handleStockInput = (id: number, value: string) => {
    const product = products.find(current => current.id === id);
    if (!product) return;

    const digitsOnly = value.replace(/\D/g, '');
    const normalizedValue = digitsOnly === '' ? '' : String(Number(digitsOnly));
    const numericValue = normalizedValue === '' ? 0 : Number(normalizedValue);
    const limitedValue = Math.min(numericValue, 9999);
    const originalStock = product.stock ?? 0;

    if (limitedValue === originalStock) {
      setPendingStock(prev => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      return;
    }

    setPendingStock(prev => ({ ...prev, [id]: limitedValue }));
  };

  const confirmStock = async (id: number) => {
    const stock = pendingStock[id];
    if (stock === undefined) return;
    setUpdatingStockId(id);
    try {
      await updateStock(id, stock);
      setProducts(prev => prev.map(product =>
        product.id === id ? { ...product, stock } : product
      ));
      setPendingStock(prev => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    } catch (err: any) {
      setError(err.message);
    } finally {
      setUpdatingStockId(null);
    }
  };

  const cancelStock = (id: number) => {
    setPendingStock(prev => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('¿Eliminar este producto del catálogo?')) return;
    const product = products.find(current => current.id === id);
    try {
      await deleteProduct(id);
      setProducts(prev => prev.filter(product => product.id !== id));
      try {
        await removeProductImage(product?.img);
      } catch (storageError) {
        console.error('No se pudo eliminar la imagen del producto:', storageError);
        setError('El producto fue eliminado, pero no se pudo limpiar su imagen.');
      }
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between sm:items-end gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-serif text-stone-900 mb-2">Inventario</h1>
          <p className="text-stone-600">Consulta y ajusta el stock disponible.</p>
        </div>
        <button
          onClick={() => navigate('/admin/products')}
          className="px-5 py-2.5 rounded-md bg-stone-900 text-white text-xs font-medium uppercase tracking-widest hover:bg-gold-500 hover:text-black"
        >
          + Agregar Producto
        </button>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded text-xs text-red-700 bg-red-50 border border-red-200">{error}</div>
      )}

      <div className="flex flex-col md:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            value={search}
            onChange={event => setSearch(event.target.value)}
            placeholder="Buscar producto..."
            className="w-full pl-10 pr-4 py-2 border border-stone-300 rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-stone-500"
          />
        </div>
        <div className="flex gap-2 overflow-x-auto">
          {(['Todos', 'Stock Bajo', 'Agotados'] as StockFilter[]).map(option => (
            <button
              key={option}
              onClick={() => setFilter(option)}
              className={`shrink-0 px-4 py-2 rounded-full text-xs font-medium border ${
                filter === option
                  ? 'bg-stone-900 text-white border-stone-900'
                  : 'bg-white text-stone-600 border-stone-300'
              }`}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-lg border border-stone-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-max">
            <thead>
              <tr className="bg-stone-50 border-b border-stone-200 text-sm text-stone-500">
                <th className="py-3 px-4 font-medium">Producto</th>
                <th className="py-3 px-4 font-medium">Estado</th>
                <th className="py-3 px-4 font-medium text-right">Stock / Acciones</th>
              </tr>
            </thead>
            <tbody className="text-sm">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-8 text-center text-stone-500">No hay productos.</td>
                </tr>
              ) : filteredProducts.map(product => {
                const stock = pendingStock[product.id] ?? product.stock ?? 0;
                const pending = pendingStock[product.id] !== undefined;
                return (
                  <tr key={product.id} className="border-b border-stone-100 last:border-0">
                    <td className="py-4 px-4">
                      <div className="flex items-center gap-3">
                        <img src={product.img} alt="" className="w-12 h-14 object-cover rounded" />
                        <span className="font-medium text-stone-900">{product.name}</span>
                      </div>
                    </td>
                    <td className="py-4 px-4">
                      <span className={`text-xs font-medium ${stock === 0 ? 'text-red-600' : stock <= 3 ? 'text-amber-700' : 'text-emerald-700'}`}>
                        {stock === 0 ? 'Agotado' : stock <= 3 ? 'Stock bajo' : 'Disponible'}
                      </span>
                    </td>
                    <td className="py-4 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => changeStock(product.id, -1)}
                          disabled={updatingStockId === product.id || stock <= 0}
                          className="w-7 h-7 border border-stone-300 rounded disabled:opacity-40"
                        >
                          -
                        </button>
                        <input
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          value={stock}
                          onChange={event => handleStockInput(product.id, event.target.value)}
                          disabled={updatingStockId === product.id}
                          aria-label={`Stock de ${product.name}`}
                          className="w-14 h-7 rounded border border-stone-300 text-center font-medium focus:outline-none focus:ring-1 focus:ring-stone-500 disabled:opacity-60"
                        />
                        <button
                          onClick={() => changeStock(product.id, 1)}
                          disabled={updatingStockId === product.id}
                          className="w-7 h-7 border border-stone-300 rounded disabled:opacity-40"
                        >
                          +
                        </button>
                        {pending && (
                          <>
                            <button
                              onClick={() => confirmStock(product.id)}
                              disabled={updatingStockId === product.id}
                              className="w-7 h-7 rounded bg-emerald-600 text-white disabled:opacity-40"
                              aria-label="Confirmar stock"
                            >
                              ✓
                            </button>
                            <button
                              onClick={() => cancelStock(product.id)}
                              disabled={updatingStockId === product.id}
                              className="w-7 h-7 rounded bg-stone-200 disabled:opacity-40"
                              aria-label="Cancelar cambio"
                            >
                              ✕
                            </button>
                          </>
                        )}
                        <button
                          onClick={() => navigate(`/admin/products?edit=${product.id}`)}
                          className="ml-2 px-2 py-1 rounded border border-stone-300 text-xs hover:bg-stone-100"
                        >
                          Editar
                        </button>
                        <button
                          onClick={() => handleDelete(product.id)}
                          className="px-2 py-1 rounded border border-red-200 text-xs text-red-600 hover:bg-red-50"
                        >
                          Eliminar
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
