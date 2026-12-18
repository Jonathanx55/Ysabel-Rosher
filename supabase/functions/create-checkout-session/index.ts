// @ts-nocheck
import Stripe from "npm:stripe@17.7.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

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
    if (!stripeSecretKey) {
      throw new Error("STRIPE_SECRET_KEY no está configurada");
    }

    const { items, orderId, originUrl } = await request.json();

    if (!Array.isArray(items) || items.length === 0) {
      throw new Error("El carrito está vacío");
    }
    if (typeof orderId !== "string" || !orderId.trim()) {
      throw new Error("orderId es obligatorio");
    }
    if (typeof originUrl !== "string" || !originUrl.trim()) {
      throw new Error("originUrl es obligatorio");
    }

    const normalizedOriginUrl = originUrl.replace(/\/+$/, "");
    const stripe = new Stripe(stripeSecretKey);

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: items.map((item) => {
        const unitAmount = Math.round(Number(item.price) * 100);
        const quantity = Number(item.quantity);

        if (!Number.isFinite(unitAmount) || unitAmount < 0) {
          throw new Error(`Precio inválido para ${item.name}`);
        }
        if (!Number.isInteger(quantity) || quantity < 1) {
          throw new Error(`Cantidad inválida para ${item.name}`);
        }

        return {
          price_data: {
            currency: "dop",
            unit_amount: unitAmount,
            product_data: {
              name: String(item.name),
              ...(item.img ? { images: [String(item.img)] } : {}),
            },
          },
          quantity,
        };
      }),
      success_url:
        `${normalizedOriginUrl}/checkout?success=true&order_id=${encodeURIComponent(orderId)}`,
      cancel_url:
        `${normalizedOriginUrl}/checkout?canceled=true&order_id=${encodeURIComponent(orderId)}`,
    });

    if (!session.url) {
      throw new Error("Stripe no devolvió una URL de Checkout");
    }

    return jsonResponse({ url: session.url });
  } catch (error) {
    console.error("Error creando sesión de Checkout:", error);
    return jsonResponse(
      {
        error:
          error instanceof Error
            ? error.message
            : "No se pudo crear la sesión de pago",
      },
      500,
    );
  }
});
