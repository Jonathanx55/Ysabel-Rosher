// @ts-nocheck
import Stripe from "npm:stripe@17.7.0";
import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

class HttpError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    const stripeSecretKey = Deno.env.get("STRIPE_SECRET_KEY");
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseKey =
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ||
      Deno.env.get("SUPABASE_ANON_KEY");

    if (!stripeSecretKey) {
      throw new Error("STRIPE_SECRET_KEY no está configurada");
    }
    if (!supabaseUrl || !supabaseKey) {
      throw new Error("Credenciales de Supabase no están configuradas");
    }

    const { items, orderId, originUrl, province } = await request.json();

    if (!Array.isArray(items) || items.length === 0) {
      throw new HttpError("El carrito está vacío");
    }
    if (typeof orderId !== "string" || !orderId.trim()) {
      throw new HttpError("orderId es obligatorio");
    }
    if (typeof originUrl !== "string" || !originUrl.trim()) {
      throw new HttpError("originUrl es obligatorio");
    }
    if (typeof province !== "string" || !province.trim()) {
      throw new HttpError("province es obligatoria");
    }

    const normalizedItems = items.map((item) => {
      const id = Number(item?.id);
      const quantity = Number(item?.quantity);
      if (!Number.isInteger(id) || id < 1) {
        throw new HttpError("Producto inválido");
      }
      if (!Number.isInteger(quantity) || quantity < 1) {
        throw new HttpError(`Cantidad inválida para el producto ${id}`);
      }
      return { id, quantity };
    });

    const supabase = createClient(supabaseUrl, supabaseKey);
    const productIds = [...new Set(normalizedItems.map(item => item.id))];
    const { data: products, error: productsError } = await supabase
      .from("products")
      .select("id,name,price,img,stock")
      .in("id", productIds);

    if (productsError) {
      throw new Error(`No se pudieron consultar los productos: ${productsError.message}`);
    }

    const productsById = new Map(
      (products || []).map(product => [Number(product.id), product]),
    );

    const quantitiesById = new Map<number, number>();
    for (const item of normalizedItems) {
      quantitiesById.set(item.id, (quantitiesById.get(item.id) || 0) + item.quantity);
    }

    const verifiedItems = [];
    for (const [id, quantity] of quantitiesById) {
      const product = productsById.get(id);
      if (!product) {
        throw new HttpError(`El producto ${id} ya no está disponible`);
      }

      const stock = Number(product.stock ?? 0);
      if (!Number.isFinite(stock) || stock < quantity) {
        throw new HttpError(
          `${product.name} se agotó. Stock disponible: ${stock}, requerido: ${quantity}`,
        );
      }

      const price = Number(product.price);
      if (!Number.isFinite(price) || price < 0) {
        throw new Error(`Precio inválido para ${product.name}`);
      }

      verifiedItems.push({
        id,
        name: String(product.name),
        price,
        img: product.img ? String(product.img) : "",
        quantity,
        stock,
      });
    }

    const { data: settings, error: settingsError } = await supabase
      .from("store_settings")
      .select("shipping_sd,shipping_interior,free_shipping_min")
      .eq("id", 1)
      .maybeSingle();

    if (settingsError) {
      throw new Error(`No se pudieron consultar las tarifas: ${settingsError.message}`);
    }

    const shippingSd = Number(settings?.shipping_sd ?? 0);
    const shippingInterior = Number(settings?.shipping_interior ?? 0);
    const freeShippingMin = Number(settings?.free_shipping_min ?? 0);
    const subtotal = verifiedItems.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0,
    );
    const isSantoDomingo =
      province === "Distrito Nacional" || province === "Santo Domingo";
    const shippingCost =
      subtotal >= freeShippingMin
        ? 0
        : isSantoDomingo
          ? shippingSd
          : shippingInterior;

    if (
      !Number.isFinite(shippingSd) ||
      !Number.isFinite(shippingInterior) ||
      !Number.isFinite(freeShippingMin) ||
      shippingSd < 0 ||
      shippingInterior < 0 ||
      freeShippingMin < 0
    ) {
      throw new Error("Tarifa de envío inválida");
    }

    const normalizedOriginUrl = originUrl.replace(/\/+$/, "");
    const stripe = new Stripe(stripeSecretKey);
    const lineItems = verifiedItems.map(item => ({
      price_data: {
        currency: "dop",
        unit_amount: Math.round(item.price * 100),
        product_data: {
          name: item.name,
          ...(item.img ? { images: [item.img] } : {}),
        },
      },
      quantity: item.quantity,
    }));

    if (shippingCost > 0) {
      lineItems.push({
        price_data: {
          currency: "dop",
          unit_amount: Math.round(shippingCost * 100),
          product_data: { name: "Envío" },
        },
        quantity: 1,
      });
    }

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: lineItems,
      client_reference_id: orderId,
      metadata: { order_id: orderId },
      success_url:
        `${normalizedOriginUrl}/checkout?success=true&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url:
        `${normalizedOriginUrl}/checkout?canceled=true&order_id=${encodeURIComponent(orderId)}`,
    });

    if (!session.url) {
      throw new Error("Stripe no devolvió una URL de Checkout");
    }

    return jsonResponse({
      url: session.url,
      total: subtotal + shippingCost,
      items: verifiedItems,
    });
  } catch (error) {
    console.error("Error creando sesión de Checkout:", error);
    const status = error instanceof HttpError ? error.status : 500;
    return jsonResponse(
      {
        error:
          error instanceof Error
            ? error.message
            : "No se pudo crear la sesión de pago",
      },
      status,
    );
  }
});
