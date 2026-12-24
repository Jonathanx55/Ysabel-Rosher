import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { getStoreSettings, StoreSettings } from '../services/settings';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_NAME_LENGTH = 60;
const MAX_EMAIL_LENGTH = 254;
const MAX_MESSAGE_LENGTH = 600;
const CONTACT_COOLDOWN_SECONDS = 60;
const CONTACT_COOLDOWN_KEY = 'contact-last-submit';

interface ContactForm {
  fullName: string;
  email: string;
  message: string;
}

const EMPTY_FORM: ContactForm = {
  fullName: '',
  email: '',
  message: '',
};

function getCooldownSeconds(): number {
  let lastSubmit = 0;
  try {
    lastSubmit = Number(localStorage.getItem(CONTACT_COOLDOWN_KEY) || 0);
  } catch (error) {
    console.error('No se pudo leer el cooldown de contacto:', error);
  }
  if (!Number.isFinite(lastSubmit) || lastSubmit <= 0) return 0;
  return Math.max(
    0,
    Math.ceil((lastSubmit + CONTACT_COOLDOWN_SECONDS * 1000 - Date.now()) / 1000),
  );
}

function isRateLimitError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const candidate = error as {
    code?: string | number;
    status?: number;
    message?: string;
  };
  return (
    candidate.code === '429' ||
    candidate.status === 429 ||
    (typeof candidate.message === 'string' &&
      /rate limit|too many|frecuencia|límite/i.test(candidate.message))
  );
}

export function Contact() {
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [form, setForm] = useState<ContactForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof ContactForm, string>>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [website, setWebsite] = useState('');
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  useEffect(() => {
    getStoreSettings()
      .then(setSettings)
      .catch(error => {
        console.error('Error cargando datos de contacto:', error);
      });
  }, []);

  useEffect(() => {
    const updateCooldown = () => setCooldownSeconds(getCooldownSeconds());
    updateCooldown();
    const interval = window.setInterval(updateCooldown, 1000);
    return () => window.clearInterval(interval);
  }, []);

  const validate = () => {
    const nextErrors: Partial<Record<keyof ContactForm, string>> = {};
    const fullName = form.fullName.trim();
    const email = form.email.trim();
    const message = form.message.trim();

    if (!fullName) nextErrors.fullName = 'El nombre es obligatorio';
    else if (fullName.length > MAX_NAME_LENGTH) nextErrors.fullName = `Máximo ${MAX_NAME_LENGTH} caracteres`;

    if (!email) nextErrors.email = 'El correo es obligatorio';
    else if (!EMAIL_REGEX.test(email)) nextErrors.email = 'Ingresa un correo válido';
    else if (email.length > MAX_EMAIL_LENGTH) nextErrors.email = `Máximo ${MAX_EMAIL_LENGTH} caracteres`;

    if (!message) nextErrors.message = 'El mensaje es obligatorio';
    else if (message.length > MAX_MESSAGE_LENGTH) nextErrors.message = `Máximo ${MAX_MESSAGE_LENGTH} caracteres`;

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(false);
    setSubmitError('');

    if (website.trim()) {
      setForm(EMPTY_FORM);
      setWebsite('');
      setSubmitted(true);
      return;
    }

    const currentCooldown = getCooldownSeconds();
    if (currentCooldown > 0) {
      setCooldownSeconds(currentCooldown);
      return;
    }

    if (!validate()) return;

    setSubmitting(true);
    try {
      const { error } = await supabase.from('contact_messages').insert({
        full_name: form.fullName.trim(),
        email: form.email.trim(),
        message: form.message.trim(),
      });
      if (error) throw error;
      try {
        localStorage.setItem(CONTACT_COOLDOWN_KEY, String(Date.now()));
      } catch (error) {
        console.error('No se pudo guardar el cooldown de contacto:', error);
      }
      setCooldownSeconds(CONTACT_COOLDOWN_SECONDS);
      setForm(EMPTY_FORM);
      setSubmitted(true);
    } catch (error) {
      console.error('Error enviando mensaje:', error);
      setSubmitError(
        isRateLimitError(error)
          ? 'Has enviado demasiados mensajes. Espera un par de minutos e intenta nuevamente.'
          : 'No pudimos enviar tu mensaje. Intenta nuevamente.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const updateField = (field: keyof ContactForm, value: string) => {
    const normalizedValue =
      field === 'fullName'
        ? value.replace(/[^\p{L} ]/gu, '').slice(0, MAX_NAME_LENGTH)
        : field === 'message'
          ? value.slice(0, MAX_MESSAGE_LENGTH)
          : value;
    setForm(prev => ({ ...prev, [field]: normalizedValue }));
    setErrors(prev => ({ ...prev, [field]: undefined }));
    setSubmitted(false);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 flex flex-col md:flex-row gap-12 lg:gap-16">
      <div className="w-full md:w-1/2">
        <h1 className="text-4xl font-serif text-black mb-6 uppercase tracking-widest">Contacto</h1>
        <div className="w-16 h-px bg-gold-400 mb-6" />
        <p className="text-lg text-black/70 mb-8 font-light">
          ¿Tienes alguna pregunta o comentario? Estamos aquí para ayudarte.
          Llena el formulario y nos pondremos en contacto contigo lo antes posible.
        </p>
        <div className="space-y-6 text-black/70 font-light">
          <p><strong className="font-medium text-black uppercase tracking-wider text-xs block mb-1">Email:</strong>{settings?.contact_email || 'No disponible'}</p>
          <p><strong className="font-medium text-black uppercase tracking-wider text-xs block mb-1">Teléfono:</strong>{settings?.contact_phone || 'No disponible'}</p>
          <p><strong className="font-medium text-black uppercase tracking-wider text-xs block mb-1">Dirección:</strong>{settings?.contact_address || 'No disponible'}</p>
        </div>

        <div className="mt-8 pt-8 border-t border-black/10">
          <h3 className="text-xl font-serif text-black mb-4 uppercase tracking-widest">Preguntas Frecuentes</h3>
          <p className="text-black/70 mb-4 font-light">
            Quizás tu duda ya esté resuelta en nuestra sección de preguntas frecuentes.
          </p>
          <Link to="/faq" className="inline-block border-b border-black text-black pb-1 text-xs uppercase tracking-widest hover:text-gold-500 hover:border-gold-500 transition-colors duration-300">Ver FAQ</Link>
        </div>
      </div>

      <div className="w-full md:w-1/2">
        <form className="bg-white p-6 sm:p-8 border border-black/10 shadow-xl flex flex-col gap-6" onSubmit={handleSubmit}>
          <div
            aria-hidden="true"
            className="absolute -left-[9999px] w-px h-px overflow-hidden"
          >
            <label htmlFor="website">Sitio web</label>
            <input
              id="website"
              name="website"
              type="text"
              value={website}
              onChange={event => setWebsite(event.target.value)}
              tabIndex={-1}
              autoComplete="off"
            />
          </div>
          <div>
            <label htmlFor="fullName" className="block text-xs font-medium text-black uppercase tracking-widest mb-2">Nombre Completo</label>
            <input
              type="text"
              id="fullName"
              value={form.fullName}
              maxLength={MAX_NAME_LENGTH}
              onChange={event => updateField('fullName', event.target.value)}
              className={`w-full border bg-white rounded-none px-4 py-3 focus:outline-none focus:ring-1 focus:ring-gold-400 focus:border-gold-400 transition-colors ${errors.fullName ? 'border-red-500' : 'border-black/10'}`}
            />
            {errors.fullName && <p className="text-xs text-red-600 mt-1">{errors.fullName}</p>}
          </div>
          <div>
            <label htmlFor="email" className="block text-xs font-medium text-black uppercase tracking-widest mb-2">Correo Electrónico</label>
            <input
              type="email"
              id="email"
              value={form.email}
              maxLength={MAX_EMAIL_LENGTH}
              onChange={event => updateField('email', event.target.value)}
              className={`w-full border bg-white rounded-none px-4 py-3 focus:outline-none focus:ring-1 focus:ring-gold-400 focus:border-gold-400 transition-colors ${errors.email ? 'border-red-500' : 'border-black/10'}`}
            />
            {errors.email && <p className="text-xs text-red-600 mt-1">{errors.email}</p>}
          </div>
          <div>
            <label htmlFor="message" className="block text-xs font-medium text-black uppercase tracking-widest mb-2">Mensaje</label>
            <textarea
              id="message"
              rows={5}
              value={form.message}
              maxLength={MAX_MESSAGE_LENGTH}
              onChange={event => updateField('message', event.target.value)}
              className={`w-full border bg-white rounded-none px-4 py-3 focus:outline-none focus:ring-1 focus:ring-gold-400 focus:border-gold-400 transition-colors ${errors.message ? 'border-red-500' : 'border-black/10'}`}
            />
            <div className="flex justify-between gap-3 mt-1">
              {errors.message ? <p className="text-xs text-red-600">{errors.message}</p> : <span />}
              <span className="text-xs text-black/40">{form.message.length}/{MAX_MESSAGE_LENGTH}</span>
            </div>
          </div>

          {submitted && (
            <p className="flex items-center gap-2 p-3 text-sm text-emerald-700 bg-emerald-50 border border-emerald-200">
              <CheckCircle2 size={18} /> Tu mensaje fue enviado correctamente.
            </p>
          )}
          {submitError && (
            <p className="p-3 text-sm text-red-700 bg-red-50 border border-red-200">{submitError}</p>
          )}

          <button
            type="submit"
            disabled={submitting || cooldownSeconds > 0}
            className="bg-black text-white w-full py-4 text-xs uppercase tracking-widest hover:bg-gold-500 hover:text-black disabled:opacity-60 transition-colors duration-300"
          >
            {submitting
              ? 'Enviando...'
              : cooldownSeconds > 0
                ? `Espera ${cooldownSeconds}s para enviar otro mensaje`
                : 'Enviar Mensaje'}
          </button>
        </form>
      </div>
    </div>
  );
}
