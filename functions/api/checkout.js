// Cloudflare Pages Function: answers POST /api/checkout
// Creates a Square payment link and emails the order to the shop.
//
// Cloudflare settings needed (Pages project > Settings > Variables and Secrets):
//   SQUARE_ACCESS_TOKEN, SQUARE_LOCATION_ID, SQUARE_ENV ("production" or "sandbox")
//   RESEND_API_KEY, ORDER_EMAIL (where orders go), FROM_EMAIL (optional)
// Optional (Settings > Bindings): a KV namespace bound as ORDERS, to save each full order.

// ---------------- PRICES (change these numbers any time) ----------------
// Price of a shirt with ONE printed side, by design size
const PRINT = { small: 20, medium: 23, large: 26, oversized: 30 };
// Extra when BOTH front and back are printed, by the back design's size
const BACK_ADD = { small: 5, medium: 5, large: 8, oversized: 8 };
// Used if the page doesn't say how big the design is
const DEFAULT_PRINT = "large";
// Extra for other shirt styles (only the classic tee is in stock right now)
const STYLE_UP = { tee: 0, heavy: 5, longsleeve: 8, hoodie: 22 };
// Extra for bigger sizes
const SIZE_UP = { xs: 0, s: 0, m: 0, l: 0, xl: 0, "2xl": 3, "3xl": 3, "4xl": 5 };
// Bulk discount, counted across EVERY shirt in the cart
function discount(q) {
  if (q >= 50) return 0.25;
  if (q >= 24) return 0.20;
  if (q >= 12) return 0.15;
  if (q >= 6) return 0.10;
  return 0;
}
// -------------------------------------------------------------------------

const PICKUP_PLACE = "2750 S Hamilton Rd, Columbus, OH 43232 (inside Saraga International Grocery)";

function printSize(v) {
  const s = String(v || DEFAULT_PRINT).toLowerCase();
  if (!(s in PRINT)) throw new Error("bad print size");
  return s;
}

function unitPrice(it) {
  const style = STYLE_UP[it.style]; if (style === undefined) throw new Error("bad style");
  const up = SIZE_UP[it.size]; if (up === undefined) throw new Error("bad size");
  let price;
  if (it.front && it.back) price = PRINT[printSize(it.frontSize)] + BACK_ADD[printSize(it.backSize)];
  else if (it.back) price = PRINT[printSize(it.backSize)];
  else price = PRINT[printSize(it.frontSize)];
  return price + style + up;
}

// One design can be ordered in several sizes (group orders). Older carts send just size + qty.
function itemLines(it) {
  const raw = Array.isArray(it.lines) && it.lines.length ? it.lines.slice(0, 20) : [{ size: it.size, qty: it.qty }];
  return raw
    .map(l => ({ size: String(l.size).toLowerCase(), qty: Math.max(0, Math.min(500, parseInt(l.qty) || 0)) }))
    .filter(l => l.qty > 0);
}

const esc = s => String(s ?? "").replace(/[<>&"]/g, c => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" }[c]));

export async function onRequestPost({ request, env }) {
  try {
    const { items, customer } = await request.json();
    if (!Array.isArray(items) || !items.length || items.length > 20) throw new Error("empty cart");
    if (!customer?.name || !customer?.email) throw new Error("missing details");
    const ship = customer.delivery === "ship";
    customer.delivery = ship ? "ship" : "pickup";
    if (ship && (!customer.address || !/^\d{5}/.test(String(customer.zip || "").trim())))
      throw new Error("please enter your shipping address and ZIP code");
    if (!ship && !customer.phone)
      throw new Error("please add a phone number so we can tell you when your order is ready");

    const site = new URL(request.url).origin;
    const orderId = "CT73-" + Date.now().toString(36).toUpperCase();

    // Count every shirt in the cart first, so the bulk discount covers the whole order
    let totalShirts = 0;
    for (const it of items) {
      const n = itemLines(it).reduce((s, l) => s + l.qty, 0);
      if (!n) throw new Error("no sizes picked");
      if (n > 500) throw new Error("too many shirts in one item");
      totalShirts += n;
    }
    const d = discount(totalShirts);

    const lineItems = items.flatMap(it =>
      itemLines(it).map(l => ({
        name: `${it.styleName} - ${it.colorName} - ${l.size.toUpperCase()}`.slice(0, 500),
        quantity: String(l.qty),
        note: (it.summary || "").slice(0, 400),
        base_price_money: { amount: Math.round(unitPrice({ ...it, size: l.size }) * (1 - d) * 100), currency: "USD" }
      }))
    );

    // Shipping: get the price again from USPS here, so the customer can't change it
    let shipping = null;
    if (ship) {
      const r = await fetch(site + "/api/shipping", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ zip: String(customer.zip).trim().slice(0, 5), qty: totalShirts })
      });
      const sd = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(sd.error || "could not get the shipping price");
      shipping = (sd.rates || []).find(x => x.id === customer.shipService);
      if (!shipping) throw new Error("please pick a shipping option");
      lineItems.push({
        name: "Shipping - " + shipping.name, quantity: "1",
        base_price_money: { amount: Math.round(shipping.price * 100), currency: "USD" }
      });
    }

    // Save the full order (with print files) in Cloudflare KV, if it's set up
    if (env.ORDERS) {
      await env.ORDERS.put(orderId, JSON.stringify({
        orderId, created: new Date().toISOString(), customer, items, discount: d,
        delivery: ship ? { method: "ship", service: shipping.name, price: shipping.price } : { method: "pickup", place: PICKUP_PLACE },
        status: "awaiting payment"
      }));
    }

    // Square payment link
    const host = env.SQUARE_ENV === "sandbox" ? "https://connect.squareupsandbox.com" : "https://connect.squareup.com";
    const sq = await fetch(host + "/v2/online-checkout/payment-links", {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + env.SQUARE_ACCESS_TOKEN,
        "Content-Type": "application/json", "Square-Version": "2024-10-17"
      },
      body: JSON.stringify({
        idempotency_key: orderId,
        order: { location_id: env.SQUARE_LOCATION_ID, reference_id: orderId, line_items: lineItems },
        checkout_options: { redirect_url: site + "/thanks.html?order=" + orderId, ask_for_shipping_address: false },
        pre_populated_data: { buyer_email: customer.email },
        payment_note: "Online order " + orderId + (ship ? " (ship " + shipping.name + ")" : " (store pickup)")
      })
    });
    const sqData = await sq.json();
    if (!sq.ok) { console.error(JSON.stringify(sqData)); throw new Error("Square checkout failed"); }

    // Email the shop with the order + print files attached
    if (env.RESEND_API_KEY && env.ORDER_EMAIL) {
      const attachments = [];
      items.forEach((it, i) => {
        for (const side of ["front", "back"]) {
          const f = it.files?.[side];
          if (f && f.startsWith("data:image/png;base64,"))
            attachments.push({ filename: `${orderId}-item${i + 1}-${side}-print.png`, content: f.split(",")[1] });
          const m = it.mockups?.[side];
          if (m && m.startsWith("data:image/png;base64,"))
            attachments.push({ filename: `${orderId}-item${i + 1}-${side}-mockup.png`, content: m.split(",")[1] });
        }
      });
      const rows = items.map((it, i) =>
        `<p>Item ${i + 1}: ${esc(it.styleName)}, ${esc(it.colorName)}, ` +
        `print ${esc(it.front ? "front " + printSize(it.frontSize) : "")}${it.front && it.back ? " + " : ""}${esc(it.back ? "back " + printSize(it.backSize) : "")}, ` +
        `sizes ${itemLines(it).map(l => esc(l.size).toUpperCase() + " x " + l.qty).join(", ")} ${esc(it.summary)}</p>`
      ).join("");
      const deliveryHtml = ship
        ? `<p><b>SHIP</b> by ${esc(shipping.name)} ($${shipping.price.toFixed(2)}, ${totalShirts} shirts) to:<br>
           ${esc(customer.address)}, ${esc(customer.city)} ${esc(customer.state)} ${esc(customer.zip)}</p>`
        : `<p><b>STORE PICKUP</b> - call or text the customer when it's ready.</p>`;
      await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { "Authorization": "Bearer " + env.RESEND_API_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: env.FROM_EMAIL || "Orders <onboarding@resend.dev>",
          to: [env.ORDER_EMAIL],
          reply_to: customer.email,
          subject: `New order ${orderId} (awaiting payment) - ${ship ? "SHIP" : "PICKUP"} - ${customer.name}`,
          html: `<p><b>Order ${orderId}</b> Check Square to confirm it was paid before printing.</p>
                 <p>${esc(customer.name)}<br>${esc(customer.email)}<br>${esc(customer.phone)}</p>
                 ${deliveryHtml}
                 <p>${totalShirts} shirts, bulk discount ${Math.round(d * 100)}%</p>
                 <p>Notes: ${esc(customer.notes)}</p>${rows}`,
          attachments
        })
      }).catch(e => console.error("email failed", e));
    }

    return Response.json({ orderId, url: sqData.payment_link.url });
  } catch (e) {
    console.error(e);
    return Response.json({ error: e.message }, { status: 400 });
  }
}
