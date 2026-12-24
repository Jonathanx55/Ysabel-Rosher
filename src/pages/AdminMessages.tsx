import { useEffect, useState } from 'react';
import { Check, Mail, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface ContactMessage {
  id: string;
  full_name: string;
  email: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

function formatMessageDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Fecha no disponible';
  return new Intl.DateTimeFormat('es-DO', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function AdminMessages() {
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [clearingRead, setClearingRead] = useState(false);

  const loadMessages = async () => {
    setLoading(true);
    setError('');
    try {
      const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
      const { error: cleanupError } = await supabase
        .from('contact_messages')
        .delete()
        .lt('created_at', cutoff);
      if (cleanupError) throw cleanupError;

      const { data, error: fetchError } = await supabase
        .from('contact_messages')
        .select('*')
        .order('created_at', { ascending: false });
      if (fetchError) throw fetchError;
      setMessages((data || []) as ContactMessage[]);
    } catch (loadError) {
      console.error('Error cargando mensajes:', loadError);
      setError('No se pudo cargar la bandeja de mensajes.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMessages();
  }, []);

  const markAsRead = async (id: string) => {
    setPendingId(id);
    setError('');
    try {
      const { error: updateError } = await supabase
        .from('contact_messages')
        .update({ is_read: true })
        .eq('id', id);
      if (updateError) throw updateError;
      setMessages(prev => prev.map(message =>
        message.id === id ? { ...message, is_read: true } : message,
      ));
    } catch (updateError) {
      console.error('Error marcando mensaje como leído:', updateError);
      setError('No se pudo marcar el mensaje como leído.');
    } finally {
      setPendingId(null);
    }
  };

  const deleteMessage = async (id: string) => {
    if (!window.confirm('¿Eliminar este mensaje?')) return;
    setPendingId(id);
    setError('');
    try {
      const { error: deleteError } = await supabase
        .from('contact_messages')
        .delete()
        .eq('id', id);
      if (deleteError) throw deleteError;
      setMessages(prev => prev.filter(message => message.id !== id));
    } catch (deleteError) {
      console.error('Error eliminando mensaje:', deleteError);
      setError('No se pudo eliminar el mensaje.');
    } finally {
      setPendingId(null);
    }
  };

  const clearReadMessages = async () => {
    if (!window.confirm('¿Eliminar todos los mensajes ya leídos?')) return;
    setClearingRead(true);
    setError('');
    try {
      const { error: deleteError } = await supabase
        .from('contact_messages')
        .delete()
        .eq('is_read', true);
      if (deleteError) throw deleteError;
      setMessages(prev => prev.filter(message => !message.is_read));
    } catch (deleteError) {
      console.error('Error vaciando mensajes leídos:', deleteError);
      setError('No se pudieron eliminar los mensajes leídos.');
    } finally {
      setClearingRead(false);
    }
  };

  const unreadCount = messages.filter(message => !message.is_read).length;
  const readCount = messages.length - unreadCount;

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-serif text-stone-900 mb-2">Mensajes</h1>
          <p className="text-stone-600">Consulta y administra los mensajes de contacto.</p>
        </div>
        <button
          type="button"
          onClick={clearReadMessages}
          disabled={clearingRead || readCount === 0}
          className="px-4 py-2 border border-red-200 text-red-700 rounded-md text-xs font-medium hover:bg-red-50 disabled:opacity-40 transition-colors"
        >
          {clearingRead ? 'Vaciando...' : `Vaciar leídos (${readCount})`}
        </button>
      </div>

      {error && (
        <p className="mb-5 p-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-md">{error}</p>
      )}

      {loading ? (
        <div className="space-y-4">
          {[0, 1, 2].map(item => (
            <div key={item} className="h-32 bg-stone-100 rounded-lg animate-pulse" />
          ))}
        </div>
      ) : messages.length === 0 ? (
        <div className="bg-white border border-stone-200 rounded-lg p-8 text-center text-stone-500">
          No hay mensajes en la bandeja.
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-xs text-stone-500 uppercase tracking-widest">
            {unreadCount} sin leer · {messages.length} total
          </p>
          {messages.map(message => (
            <article
              key={message.id}
              className={`bg-white border rounded-lg p-5 sm:p-6 shadow-sm ${message.is_read ? 'border-stone-200' : 'border-gold-400/60'}`}
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <h2 className="font-medium text-stone-900">{message.full_name}</h2>
                    {!message.is_read && (
                      <span className="px-2 py-0.5 rounded-full bg-gold-100 text-gold-700 text-[10px] uppercase tracking-wider">Sin leer</span>
                    )}
                  </div>
                  <a href={`mailto:${message.email}`} className="text-sm text-stone-500 hover:text-gold-600 break-all">
                    {message.email}
                  </a>
                  <p className="text-xs text-stone-400 mt-1">{formatMessageDate(message.created_at)}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {!message.is_read && (
                    <button
                      type="button"
                      onClick={() => markAsRead(message.id)}
                      disabled={pendingId === message.id}
                      className="inline-flex items-center gap-2 px-3 py-2 border border-emerald-200 text-emerald-700 rounded-md text-xs hover:bg-emerald-50 disabled:opacity-50"
                    >
                      <Check size={15} /> Marcar leído
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => deleteMessage(message.id)}
                    disabled={pendingId === message.id}
                    className="inline-flex items-center gap-2 px-3 py-2 border border-red-200 text-red-700 rounded-md text-xs hover:bg-red-50 disabled:opacity-50"
                  >
                    <Trash2 size={15} /> Eliminar
                  </button>
                </div>
              </div>
              <div className="mt-5 p-4 bg-stone-50 border border-stone-100 rounded-md">
                <p className="text-sm text-stone-700 whitespace-pre-wrap break-words">{message.message}</p>
              </div>
              <a
                href={`mailto:${message.email}`}
                className="inline-flex items-center gap-2 mt-4 text-xs text-stone-600 hover:text-gold-600"
              >
                <Mail size={15} /> Responder por correo
              </a>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
