import { Link } from 'react-router-dom';

export function NotFound() {
  return (
    <main className="min-h-screen bg-white text-black flex items-center justify-center px-6 py-16 text-center">
      <div className="max-w-lg">
        <p className="text-gold-500 text-xs uppercase tracking-[0.35em] mb-4">Error 404</p>
        <h1 className="font-serif text-4xl sm:text-5xl mb-4">Página no encontrada</h1>
        <p className="text-black/60 font-light mb-8">
          La dirección que buscas no existe o fue movida.
        </p>
        <Link
          to="/"
          className="inline-flex px-6 py-3 bg-black text-white text-xs uppercase tracking-widest hover:bg-gold-500 hover:text-black transition-colors"
        >
          Volver al inicio
        </Link>
      </div>
    </main>
  );
}
