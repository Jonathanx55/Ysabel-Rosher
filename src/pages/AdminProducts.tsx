import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Trash2, Search, ArrowLeft } from "lucide-react";
import {
  fetchProducts,
  insertProduct,
  updateProduct,
  deleteProduct,
  uploadProductImage,
  getNextProductId,
  updateStock,
} from "../services/products";
import { formatDOP } from "../utils/currency";

const CATEGORIES = ["Jabones", "Perfumes", "Velas", "Esencias", "Cuidado Personal", "Ambiente"];
const ITEMS_PER_PAGE = 8;

interface ProductForm {
  id: number;
  name: string;
  price: string;
  stock: string;
  category: string;
  img: string;
  desc: string;
}

export function AdminProducts() {
  const navigate = useNavigate();
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [form, setForm] = useState<ProductForm>({
    id: 0,
    name: "",
    price: "",
    stock: "0",
    category: "Jabones",
    img: "",
    desc: "",
  });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const fileInputRef = React.createRef<HTMLInputElement>();

  useEffect(() => {
    loadProducts();
  }, []);

  const loadProducts = async () => {
    setLoading(true);
    try {
      const data = await fetchProducts();
      setProducts(data);
    } catch (err: any) {
      setError("No se pudieron cargar los productos: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const filteredProducts = products.filter((p: any) =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.category.toLowerCase().includes(search.toLowerCase())
  );

  const totalPages = Math.ceil(filteredProducts.length / ITEMS_PER_PAGE) || 1;
  const paginatedProducts = filteredProducts.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Solo se permiten imágenes");
      return;
    }
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
    setError("");
  };

  const triggerFileInput = () => {
    setError("");
    fileInputRef.current?.click();
  };

  const handleFormChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { id, name, value } = e.target;
    setForm(prev => ({ ...prev, [id || name]: value }));
    setError("");
  };

  const resetForm = () => {
    setEditingId(null);
    setForm({ id: 0, name: "", price: "", stock: "0", category: "Jabones", img: "", desc: "" });
    setImageFile(null);
    setImagePreview(null);
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setError("");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!form.name.trim()) {
      setError("El nombre es obligatorio");
      return;
    }
    const priceNum = Number(form.price);
    if (!priceNum || priceNum <= 0) {
      setError("El precio debe ser mayor a 0");
      return;
    }
    const stockNum = Number(form.stock);
    if (stockNum < 0) {
      setError("El stock no puede ser negativo");
      return;
    }
    if (!form.category.trim()) {
      setError("La categoría es obligatoria");
      return;
    }
    if (!form.desc.trim()) {
      setError("La descripción es obligatoria");
      return;
    }

    setLoading(true);

    try {
      let finalImg = form.img;
      if (imageFile) {
        setUploadingImage(true);
        finalImg = await uploadProductImage(imageFile);
        setUploadingImage(false);
      }

      if (editingId) {
        await updateProduct(editingId, {
          name: form.name.trim(),
          price: priceNum,
          stock: stockNum,
          category: form.category.trim(),
          img: finalImg,
          desc: form.desc.trim(),
        });
      } else {
        const nextId = await getNextProductId();
        await insertProduct({
          id: nextId,
          name: form.name.trim(),
          price: priceNum,
          stock: stockNum,
          category: form.category.trim(),
          img: finalImg,
          desc: form.desc.trim(),
        });
      }

      resetForm();
      await loadProducts();
    } catch (err: any) {
      setError("Error guardando producto: " + err.message);
      setLoading(false);
      setUploadingImage(false);
    }
  };

  const handleEdit = (product: any) => {
    setEditingId(product.id);
    setForm({
      id: product.id,
      name: product.name,
      price: String(product.price),
      stock: String(product.stock ?? 0),
      category: product.category,
      img: product.img,
      desc: product.desc,
    });
    setImagePreview(product.img || null);
    setError("");
  };

  const handleDelete = async (id: number) => {
    if (!confirm("¿Estás seguro de eliminar este producto?")) return;
    setLoading(true);
    try {
      await deleteProduct(id);
      await loadProducts();
    } catch (err: any) {
      setError("Error eliminando producto: " + err.message);
      setLoading(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto overflow-x-hidden">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-8 gap-4">
        <div>
          <h1 className="text-2xl font-serif text-stone-900 mb-2">Gestión de Productos</h1>
          <p className="text-stone-600">Agrega, edita y elimina productos de la tienda.</p>
        </div>
        <Link to="/admin/control" className="text-sm font-medium text-black/70 hover:text-gold-500 transition-colors uppercase tracking-widest flex items-center gap-2">
          <ArrowLeft size={14} /> Volver al Panel
        </Link>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded text-xs text-red-700 bg-red-50 border border-red-200">{error}</div>
      )}

      {/* Form Panel */}
      <div className="bg-white rounded-lg border border-stone-200 shadow-sm p-6 sm:p-8 mb-8">
        <h2 className="text-lg font-medium text-stone-900 mb-4">
          {editingId ? "Editar Producto" : "Nuevo Producto"}
        </h2>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">Nombre del producto</label>
              <input
                type="text"
                id="name"
                value={form.name}
                onChange={handleFormChange}
                required
                className="w-full border border-stone-300 rounded-md px-3 py-2 focus:ring-1 focus:ring-stone-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">Categoría</label>
              <select
                id="category"
                value={form.category}
                onChange={handleFormChange}
                className="w-full border border-stone-300 rounded-md px-3 py-2 focus:ring-1 focus:ring-stone-500 focus:outline-none"
              >
                {CATEGORIES.map(cat => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">Precio (RD$)</label>
              <input
                type="number"
                id="price"
                min="0.01"
                step="0.01"
                value={form.price}
                onChange={handleFormChange}
                required
                className="w-full border border-stone-300 rounded-md px-3 py-2 focus:ring-1 focus:ring-stone-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">Stock</label>
              <input
                type="number"
                id="stock"
                min="0"
                step="1"
                value={form.stock}
                onChange={handleFormChange}
                required
                className="w-full border border-stone-300 rounded-md px-3 py-2 focus:ring-1 focus:ring-stone-500 focus:outline-none"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">Imagen del producto</label>
              <div className="relative">
                <input
                  type="file"
                  id="image-file"
                  accept="image/*"
                  ref={fileInputRef}
                  onChange={handleImageChange}
                  className="sr-only"
                />
                <label
                  htmlFor="image-file"
                  onClick={() => { setError(""); fileInputRef.current?.click(); }}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded border border-stone-300 bg-black text-white text-xs font-medium uppercase tracking-widest hover:bg-gold-500 hover:text-black transition-colors cursor-pointer"
                >
                  Subir imagen
                </label>
              </div>
              {uploadingImage && <p className="text-xs text-stone-500 mt-1">Subiendo imagen...</p>}
              {imagePreview && (
                <img src={imagePreview} alt="Vista previa" className="mt-3 w-32 h-32 object-cover rounded border border-stone-200" />
              )}
            </div>
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-stone-700 mb-1">Descripción</label>
            <textarea
              id="desc"
              rows={3}
              value={form.desc}
              onChange={handleFormChange}
              required
              className="w-full border border-stone-300 rounded-md px-3 py-2 focus:ring-1 focus:ring-stone-500 focus:outline-none"
            />
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <button
              type="submit"
              disabled={loading || uploadingImage}
              className={`w-full sm:w-auto px-4 py-2 rounded text-xs font-medium transition-colors ${loading || uploadingImage ? 'bg-stone-400 cursor-not-allowed' : 'bg-black text-white hover:bg-gold-500 hover:text-black'}`}
            >
              {loading || uploadingImage ? "Guardando..." : editingId ? "Actualizar Producto" : "Agregar Producto"}
            </button>
            {!editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="w-full sm:w-auto px-4 py-2 rounded text-xs font-medium border border-stone-300 text-stone-700 hover:bg-stone-50 transition-colors"
              >
                Cancelar
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Products Table */}
      <div className="bg-white rounded-lg border border-stone-200 shadow-sm overflow-hidden">
        <div className="relative p-4 border-b border-stone-200 bg-stone-50">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-stone-400" />
          <input
            type="text"
            placeholder="Buscar productos..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-10 pr-4 py-2 border border-stone-300 rounded-md text-sm w-full md:w-64 focus:outline-none focus:ring-1 focus:ring-stone-500 bg-white"
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-max">
            <thead>
              <tr className="bg-stone-50 border-b border-stone-200 text-sm text-stone-500">
                <th className="py-3 px-4 font-medium align-middle">Imagen</th>
                <th className="py-3 px-4 font-medium align-middle">Nombre</th>
                <th className="py-3 px-4 font-medium align-middle">Categoría</th>
                <th className="py-3 px-4 font-medium align-middle text-right">Precio</th>
                <th className="py-3 px-4 font-medium align-middle text-right">Stock</th>
                <th className="py-3 px-4 font-medium align-middle text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="text-sm">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-stone-500 align-middle">Cargando productos...</td>
                </tr>
              ) : filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-stone-500 align-middle">No se encontraron productos.</td>
                </tr>
              ) : (
                paginatedProducts.map((product: any) => (
                  <tr key={product.id} className="border-b border-stone-100 last:border-0 hover:bg-stone-50">
                    <td className="py-4 px-4 align-middle">
                      <img src={product.img} alt={product.name} className="w-16 h-20 object-cover rounded border border-stone-200" />
                    </td>
                    <td className="py-4 px-4 align-middle text-stone-900 font-medium line-clamp-1">{product.name}</td>
                    <td className="py-4 px-4 align-middle text-stone-600 capitalize">{product.category}</td>
                    <td className="py-4 px-4 align-middle text-stone-900 font-medium text-right">{formatDOP(Number(product.price))}</td>
                    <td className="py-4 px-4 align-middle text-right">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-medium uppercase tracking-wider ${
                        (product.stock ?? 0) <= 0
                          ? 'bg-red-50 text-red-700 border border-red-200'
                          : 'bg-stone-100 text-stone-700 border border-stone-200'
                      }`}>
                        {(product.stock ?? 0) <= 0 ? 'Agotado' : product.stock}
                      </span>
                    </td>
                    <td className="py-4 px-4 align-middle text-right whitespace-nowrap">
                      <button
                        onClick={() => handleEdit(product)}
                        className="px-3 py-1.5 rounded-md text-xs font-medium text-white bg-stone-800 hover:bg-stone-700 transition-colors whitespace-nowrap mr-2"
                        title="Editar"
                      >
                        Editar
                      </button>
                      <button
                        onClick={() => handleDelete(product.id)}
                        className="px-3 py-1.5 rounded-md text-xs font-medium text-white bg-red-600 hover:bg-red-700 transition-colors whitespace-nowrap"
                        title="Eliminar"
                      >
                        Eliminar
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="p-4 border-t border-stone-200 flex items-center justify-between gap-4">
            <div className="text-xs text-stone-600">
              Mostrando {((currentPage - 1) * ITEMS_PER_PAGE) + 1} a {Math.min(currentPage * ITEMS_PER_PAGE, filteredProducts.length)} de {filteredProducts.length}
            </div>
            <div className="flex items-center gap-1">
                <button
                  onClick={() => setCurrentPage(p => Math.max(p - 1, 1))}
                  disabled={currentPage === 1}
                  className={`px-3 py-1.5 rounded text-xs transition-colors ${currentPage === 1 ? 'bg-stone-100 text-stone-400 cursor-not-allowed' : 'bg-white text-stone-700 border border-stone-200 hover:bg-stone-50'}`}
                >
                  {'<'}
                </button>
              {Array.from({ length: totalPages }).map((_, i) => {
                const pageNum = i + 1;
                const showPage = pageNum === 1 || pageNum === totalPages || (pageNum >= currentPage - 1 && pageNum <= currentPage + 1);
                if (!showPage) return null;
                if (pageNum === currentPage - 2 || pageNum === currentPage + 2) {
                  return <span key={pageNum} className="px-2 py-1.5 text-xs text-stone-400">...</span>;
                }
                return (
                  <button
                    key={pageNum}
                    onClick={() => setCurrentPage(pageNum)}
                    className={`w-8 h-8 rounded text-xs transition-colors ${currentPage === pageNum ? 'bg-black text-gold-400 border-black' : 'bg-white text-stone-700 border border-stone-200 hover:bg-stone-50'}`}
                  >
                    {pageNum}
                  </button>
                );
              })}
                <button
                  onClick={() => setCurrentPage(p => Math.min(p + 1, totalPages))}
                  disabled={currentPage === totalPages}
                  className={`px-3 py-1.5 rounded text-xs transition-colors ${currentPage === totalPages ? 'bg-stone-100 text-stone-400 cursor-not-allowed' : 'bg-white text-stone-700 border border-stone-200 hover:bg-stone-50'}`}
                >
                  {'>'}
                </button>
            </div>
          </div>
        )}
      </div>

      <Link to="/admin/control" className="mt-6 inline-block text-sm font-medium text-black/70 hover:text-gold-500 uppercase tracking-widest transition-colors">
        ← Volver al Panel de Control
      </Link>
    </div>
  );
}
