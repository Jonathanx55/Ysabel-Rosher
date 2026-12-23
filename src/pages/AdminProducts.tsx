import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import {
  fetchProducts,
  insertProduct,
  updateProduct,
  uploadProductImage,
  getNextProductId,
  removeProductImage,
} from "../services/products";

const CATEGORIES = ["Jabones", "Perfumes", "Velas", "Esencias", "Cuidado Personal", "Ambiente"];

interface ProductForm {
  name: string;
  price: string;
  stock: string;
  category: string;
  img: string;
  desc: string;
}

const EMPTY_FORM: ProductForm = {
  name: "",
  price: "",
  stock: "0",
  category: "Jabones",
  img: "",
  desc: "",
};

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGE_SIZE = 3 * 1024 * 1024;

export function AdminProducts() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const editId = searchParams.get('edit');
  const [form, setForm] = useState<ProductForm>(EMPTY_FORM);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!editId) {
      setForm(EMPTY_FORM);
      setImagePreview(null);
      return;
    }

    setLoading(true);
    fetchProducts()
      .then(products => {
        const product = products.find(current => current.id === Number(editId));
        if (!product) throw new Error("Producto no encontrado");
        setForm({
          name: product.name,
          price: String(product.price),
          stock: String(product.stock ?? 0),
          category: product.category,
          img: product.img,
          desc: product.desc,
        });
        setImagePreview(product.img || null);
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [editId]);

  const handleChange = (
    event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) => {
    const { id, value } = event.target;
    setForm(prev => ({ ...prev, [id]: value }));
    setError("");
  };

  const handleImageChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setError("Solo se permiten imágenes JPG, PNG o WEBP");
      event.target.value = "";
      setImageFile(null);
      return;
    }
    if (file.size > MAX_IMAGE_SIZE) {
      setError("La imagen debe pesar máximo 3 MB");
      event.target.value = "";
      setImageFile(null);
      return;
    }
    setError("");
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    setError("");

    const price = Number(form.price);
    const stock = Number(form.stock);
    if (!form.name.trim() || !form.desc.trim() || !form.category.trim()) {
      setError("Completa todos los campos");
      return;
    }
    if (price <= 0 || stock < 0) {
      setError("El precio debe ser mayor a 0 y el stock no puede ser negativo");
      return;
    }

    setLoading(true);
    try {
      let img = form.img;
      if (imageFile) img = await uploadProductImage(imageFile);

      if (editId) {
        await updateProduct(Number(editId), {
          name: form.name.trim(),
          price,
          stock,
          category: form.category,
          img,
          desc: form.desc.trim(),
        });
        if (imageFile && form.img && form.img !== img) {
          await removeProductImage(form.img);
        }
      } else {
        const id = await getNextProductId();
        await insertProduct({
          id,
          name: form.name.trim(),
          price,
          stock,
          category: form.category,
          img,
          desc: form.desc.trim(),
        });
      }
      navigate('/admin/inventory');
    } catch (err: any) {
      setError(err.message);
      setLoading(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-3xl mx-auto">
      <button
        type="button"
        onClick={() => navigate('/admin/inventory')}
        className="mb-8 flex items-center gap-2 text-xs uppercase tracking-widest text-stone-500 hover:text-gold-500"
      >
        <ArrowLeft size={14} /> Volver a Inventario
      </button>

      <div className="bg-white rounded-lg border border-stone-200 shadow-sm p-6 sm:p-8">
        <div className="mb-6">
          <h1 className="text-2xl font-serif text-stone-900 mb-2">
            {editId ? 'Editar Producto' : 'Agregar Nuevo Producto'}
          </h1>
          <p className="text-sm text-stone-500">
            {editId ? 'Actualiza la información del producto.' : 'Crea un producto para el catálogo.'}
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded text-xs text-red-700 bg-red-50 border border-red-200">{error}</div>
        )}

        <form onSubmit={handleSave} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label htmlFor="name" className="block text-xs font-medium text-stone-700 mb-1">Nombre</label>
              <input id="name" value={form.name} onChange={handleChange} required className="w-full border border-stone-300 rounded-md px-3 py-2 focus:outline-none focus:ring-1 focus:ring-stone-500" />
            </div>
            <div>
              <label htmlFor="category" className="block text-xs font-medium text-stone-700 mb-1">Categoría</label>
              <select id="category" value={form.category} onChange={handleChange} className="w-full border border-stone-300 rounded-md px-3 py-2 focus:outline-none focus:ring-1 focus:ring-stone-500">
                {CATEGORIES.map(category => <option key={category} value={category}>{category}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="price" className="block text-xs font-medium text-stone-700 mb-1">Precio (RD$)</label>
              <input id="price" type="number" min="0.01" step="0.01" value={form.price} onChange={handleChange} required className="w-full border border-stone-300 rounded-md px-3 py-2 focus:outline-none focus:ring-1 focus:ring-stone-500" />
            </div>
            <div>
              <label htmlFor="stock" className="block text-xs font-medium text-stone-700 mb-1">Stock</label>
              <input id="stock" type="number" min="0" step="1" value={form.stock} onChange={handleChange} required className="w-full border border-stone-300 rounded-md px-3 py-2 focus:outline-none focus:ring-1 focus:ring-stone-500" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-700 mb-1">Foto del producto</label>
            <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={handleImageChange} className="sr-only" />
            <button type="button" onClick={() => fileInputRef.current?.click()} className="w-full sm:w-auto px-4 py-2.5 rounded border border-stone-300 bg-black text-white text-xs uppercase tracking-widest hover:bg-gold-500 hover:text-black">
              {imagePreview ? 'Cambiar foto' : 'Subir foto'}
            </button>
            {imagePreview && <img src={imagePreview} alt="Vista previa" className="mt-3 w-32 h-32 object-cover rounded border border-stone-200" />}
          </div>

          <div>
            <label htmlFor="desc" className="block text-xs font-medium text-stone-700 mb-1">Descripción</label>
            <textarea id="desc" rows={4} value={form.desc} onChange={handleChange} required className="w-full border border-stone-300 rounded-md px-3 py-2 focus:outline-none focus:ring-1 focus:ring-stone-500" />
          </div>

          <div className="flex flex-col sm:flex-row gap-2 pt-2">
            <button type="submit" disabled={loading} className="px-5 py-2.5 rounded bg-stone-900 text-white text-xs font-medium uppercase tracking-widest hover:bg-gold-500 hover:text-black disabled:opacity-60">
              {loading ? 'Guardando...' : editId ? 'Guardar Cambios' : 'Agregar Producto'}
            </button>
            <button type="button" onClick={() => navigate('/admin/inventory')} className="px-5 py-2.5 rounded border border-stone-300 text-stone-700 text-xs font-medium uppercase tracking-widest hover:bg-stone-50">
              Cancelar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
