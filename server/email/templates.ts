/**
 * Branded transactional email templates.
 *
 * Plain, robust HTML (table-free, inline styles) that renders across clients,
 * using the customer-facing Modern Atelier palette. No third-party branding.
 */

const OBSIDIAN = "#222830";
const ALABASTER = "#F3F4F1";
const PARCHMENT = "#FFFFFF";
const SAGE = "#536F62";
const MUTED = "#5D686B";

export interface EmailContent {
  subject: string;
  html: string;
  text: string;
}

function shell(title: string, bodyHtml: string): string {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
	<body style="margin:0;padding:0;background:${ALABASTER};font-family:Arial,Helvetica,sans-serif;color:${OBSIDIAN};">
	  <div style="max-width:600px;margin:0 auto;padding:32px 18px;">
	    <div style="background:${PARCHMENT};border:1px solid #D8DEDE;">
	      <div style="padding:24px 28px 20px;border-bottom:1px solid #D8DEDE;text-align:center;">
        <div role="img" aria-label="Reni Cosmetics" style="color:${OBSIDIAN};font-family:Georgia,'Times New Roman',serif;font-size:25px;letter-spacing:0.15em;font-weight:400;line-height:.8;">RENI</div>
        <div style="color:${MUTED};font-family:'DM Sans',Arial,sans-serif;font-size:6px;letter-spacing:0.34em;font-weight:500;line-height:1;margin-top:8px;">COSMETICS</div>
	      </div>
	      <div style="padding:30px 28px 14px;text-align:center;">
	        <div style="color:${OBSIDIAN};font-size:23px;line-height:1.25;font-weight:400;">${escapeEmailText(title)}</div>
	      </div>
	      <div style="padding:6px 28px 30px;">
	        ${bodyHtml}
	      </div>
	    </div>
	    <div style="padding:18px 14px 0;text-align:center;color:${MUTED};font-size:11px;line-height:1.7;">
	      Reni Cosmetics · Melbourne, Australia · ABN 92 692 713 821<br>
	      All products are for topical cosmetic use only.<br>
	      <a href="https://renicosmetics.com/privacy" style="color:${MUTED};">Privacy</a> &nbsp;·&nbsp; <a href="https://renicosmetics.com/terms" style="color:${MUTED};">Terms of Use</a>
	    </div>
	  </div>
</body></html>`;
}

function button(href: string, label: string): string {
  let safeUrl:URL;try{safeUrl=new URL(href);if(!["https:","http:"].includes(safeUrl.protocol))throw Error();}catch{throw Error("Unsupported email link");}
  href=escapeEmailText(safeUrl.toString());label=escapeEmailText(label);
  return `<a href="${href}" style="display:inline-block;background:${OBSIDIAN};color:#FFFFFF;text-decoration:none;padding:14px 22px;font-size:11px;letter-spacing:1.5px;text-transform:uppercase;font-weight:600;">${label}</a>`;
}

const p = (text: string) =>
  `<p style="font-size:14px;line-height:1.7;color:#3B4648;margin:0 0 16px;">${text}</p>`;

export function welcomeEmail(firstName?: string | null): EmailContent {
  const name = firstName ? ` ${escapeEmailText(firstName)}` : "";
  const body = `${p(`Welcome${name}. Your Reni Cosmetics account is ready.`)}
${p("You can now track orders, manage your details and update your communication preferences anytime.")}
<div style="text-align:center;margin:24px 0;">${button("https://renicosmetics.com/account", "View Your Account")}</div>
${p("Mechanism over marketing. Always.")}`;
  return {
    subject: "Welcome to Reni Cosmetics",
    html: shell("Welcome", body),
    text: `Welcome${name}. Your Reni Cosmetics account is ready. Manage it at https://renicosmetics.com/account`,
  };
}

export function passwordResetEmail(resetUrl: string): EmailContent {
  const body = `${p("We received a request to reset your Reni Cosmetics password.")}
${p("This link expires in 1 hour and can be used once. If you didn't request it, you can safely ignore this email.")}
<div style="text-align:center;margin:24px 0;">${button(resetUrl, "Reset Password")}</div>
<p style="font-size:11px;color:${MUTED};word-break:break-all;">Or paste this link into your browser:<br>${resetUrl}</p>`;
  return {
    subject: "Reset your Reni Cosmetics password",
    html: shell("Password Reset", body),
    text: `Reset your Reni Cosmetics password (expires in 1 hour, single use): ${resetUrl}`,
  };
}

/** A distinct transactional template for the privileged admin recovery flow. */
export function adminPasswordResetEmail(resetUrl: string): EmailContent {
  const body = `${p("We received a request to reset the password for a Reni Cosmetics administration account.")}
${p("This link expires in 1 hour and can be used once. It does not change your password until you choose and submit a new one. If you did not request this, you can safely ignore this email.")}
<div style="text-align:center;margin:24px 0;">${button(resetUrl, "Reset Admin Password")}</div>
<p style="font-size:11px;color:${MUTED};word-break:break-all;">Or paste this link into your browser:<br>${resetUrl}</p>`;
  return {
    subject: "Reset your Reni Cosmetics admin password",
    html: shell("Admin Password Reset", body),
    text: `Reset your Reni Cosmetics admin password (expires in 1 hour, single use): ${resetUrl}`,
  };
}

export function backInStockEmail(productName: string, slug: string): EmailContent {
  const url = `https://renicosmetics.com/products/${slug}`;
  const body = `${p(`Good news - ${escapeEmailText(productName)} is back in stock.`)}
${p("You asked us to let you know. Stock on our clinical serums can move quickly, so we'd grab it while it's available.")}
<div style="text-align:center;margin:24px 0;">${button(url, "Shop Now")}</div>`;
  return {
    subject: `Back in stock: ${escapeEmailText(productName)}`,
    html: shell("Back in Stock", body),
    text: `${escapeEmailText(productName)} is back in stock: ${url}`,
  };
}

export interface DigestAlert { severity: string; title: string; recommendedAction: string }

/**
 * 3-stage abandoned cart sequence.
 * stage 1 (1h)  — gentle reminder
 * stage 2 (24h) — value reinforcement
 * stage 3 (72h) — final nudge with urgency
 */
export function abandonedCartEmail(o: { customerName?: string; items: Array<{ name: string; qty: number }>; recoverUrl: string; stage?: 1 | 2 | 3 }): EmailContent {
  const stage = o.stage ?? 1;
  const name = o.customerName ? ` ${escapeEmailText(o.customerName)}` : "";
  const items = o.items.length
    ? `<ul style="font-size:13px;color:${OBSIDIAN};padding-left:18px;margin:0 0 16px;">${o.items.map(i => `<li>${i.qty}\u00d7 ${escapeEmailText(i.name)}</li>`).join("")}</ul>`
    : "";

  if (stage === 2) {
    const body = `${p(`${name ? `Hi${name}.` : ""} Your protocol is still waiting.`)}
${p("Clinical-grade actives at working concentrations. No filler. No compromise. That's the Reni difference.")}
${items}
${p("Most customers notice a difference within the first two weeks. Your skin's biology is ready when you are.")}
<div style="text-align:center;margin:24px 0;">${button(o.recoverUrl, "Continue to Checkout")}</div>
<p style="font-size:11px;color:${MUTED};">You're receiving this because you opted in at checkout. <a href="https://renicosmetics.com/account" style="color:${MUTED};">Manage preferences</a> or reply to unsubscribe.</p>`;
    return {
      subject: "The science behind your cart - Reni Cosmetics",
      html: shell("Why Reni Works", body),
      text: `Your Reni Cosmetics cart is still saved. Complete your order: ${o.recoverUrl}`,
    };
  }

  if (stage === 3) {
    const body = `${p(`${name ? `Hi${name}.` : ""} This is our final reminder about your cart.`)}
${p("We batch our clinical serums in small runs to maintain potency. Stock on the items below can be limited.")}
${items}
${p("If you have any questions about the formulations, ingredients, or protocol, reply to this email and we'll respond personally.")}
<div style="text-align:center;margin:24px 0;">${button(o.recoverUrl, "Complete Your Order")}</div>
<p style="font-size:11px;color:${MUTED};">You're receiving this because you opted in at checkout. <a href="https://renicosmetics.com/account" style="color:${MUTED};">Manage preferences</a> or reply to unsubscribe.</p>`;
    return {
      subject: "Last chance - your Reni cart expires soon",
      html: shell("Final Reminder", body),
      text: `Final reminder: your Reni Cosmetics cart is still saved. Complete your order: ${o.recoverUrl}`,
    };
  }

  // stage 1 (default)
  const body1 = `${p(`Hi${name ? name : ""}, you left something behind.`)}
${p("Your selections are still waiting. Mechanism over marketing - every active disclosed at its working concentration.")}
${items}
<div style="text-align:center;margin:24px 0;">${button(o.recoverUrl, "Complete Your Order")}</div>
<p style="font-size:11px;color:${MUTED};">You're receiving this because you opted in at checkout. <a href="https://renicosmetics.com/account" style="color:${MUTED};">Manage preferences</a> or reply to unsubscribe.</p>`;
  return {
    subject: "You left something behind - Reni Cosmetics",
    html: shell("Still Thinking It Over?", body1),
    text: `You left items in your cart. Complete your order: ${o.recoverUrl}`,
  };
}

export function digestEmail(args: {
  subject: string;
  periodLabel: string;
  metrics: Array<{ label: string; value: string }>;
  alerts: DigestAlert[];
}): EmailContent {
  const metricRows = args.metrics
    .map(m => `<tr><td style="padding:6px 0;font-size:13px;color:${MUTED};">${m.label}</td><td style="padding:6px 0;font-size:13px;text-align:right;color:${OBSIDIAN};font-weight:600;">${m.value}</td></tr>`)
    .join("");
  const alertItems = args.alerts.length
    ? args.alerts
        .map(
          a =>
            `<div style="border-left:3px solid ${a.severity === "critical" ? "#b3261e" : a.severity === "high" ? "#b58900" : "#6B7A3E"};padding:8px 12px;margin:0 0 8px;background:#f5f5f0;">
              <div style="font-size:12px;font-weight:700;color:${OBSIDIAN};">${a.title} <span style="font-weight:400;color:${MUTED};">(${a.severity})</span></div>
              <div style="font-size:12px;color:${MUTED};">${a.recommendedAction}</div>
            </div>`,
        )
        .join("")
    : `${p("No alerts - nothing needs attention.")}`;

  const body = `${p(`Here is your ${args.periodLabel} business summary.`)}
<table style="width:100%;border-collapse:collapse;margin-bottom:18px;">${metricRows}</table>
<p style="font-size:11px;letter-spacing:1px;text-transform:uppercase;color:${MUTED};margin:0 0 8px;">Alerts</p>
${alertItems}
<div style="text-align:center;margin:22px 0;">${button("https://renicosmetics.com/admin/intelligence", "Open Intelligence")}</div>`;

  const text =
    `${args.periodLabel} summary\n` +
    args.metrics.map(m => `${m.label}: ${m.value}`).join("\n") +
    `\n\nAlerts:\n` +
    (args.alerts.length ? args.alerts.map(a => `- [${a.severity}] ${a.title} - ${a.recommendedAction}`).join("\n") : "None");

  return { subject: args.subject, html: shell("Business Digest", body), text };
}

export function refundEmail(o: { orderNumber: string; customerName?: string; amount?: number; currency?: string }): EmailContent {
  const amt = o.amount !== undefined ? `$${o.amount.toFixed(2)}${o.currency ? ` ${o.currency}` : ""}` : "your payment";
  const body = `${p(`Hi${o.customerName ? ` ${escapeEmailText(o.customerName)}` : ""}, we've processed a refund of ${amt} for order ${escapeEmailText(o.orderNumber)}.`)}
${p("Refunds usually take 5 to 10 business days to appear on your statement, depending on your bank. If you have any questions, just reply to this email or contact hello@renicosmetics.com.")}`;
  return {
    subject: `Refund processed - ${escapeEmailText(o.orderNumber)}`,
    html: shell("Refund Processed", body),
    text: `We've refunded ${amt} for order ${escapeEmailText(o.orderNumber)}. Allow 5-10 business days.`,
  };
}

export function shipmentEmail(o: { orderNumber: string; customerName?: string; trackingNumber?: string; trackingUrl?: string }): EmailContent {
  const tracking = o.trackingNumber
    ? `<p style="font-size:13px;color:${MUTED};margin:0 0 16px;">Tracking: <b style="color:${OBSIDIAN};">${escapeEmailText(o.trackingNumber)}</b></p>`
    : "";
  const cta = o.trackingUrl ? `<div style="text-align:center;margin:24px 0;">${button(o.trackingUrl, "Track Your Order")}</div>` : "";
  const body = `${p(`Good news${o.customerName ? `, ${escapeEmailText(o.customerName)}` : ""} - your order ${escapeEmailText(o.orderNumber)} is on its way.`)}
${tracking}${cta}
${p("Standard delivery is typically 2 to 3 business days within Australia.")}`;
  return {
    subject: `Your order has shipped - ${escapeEmailText(o.orderNumber)}`,
    html: shell("On Its Way", body),
    text: `Your order ${escapeEmailText(o.orderNumber)} has shipped.${o.trackingNumber ? ` Tracking: ${escapeEmailText(o.trackingNumber)}.` : ""}${o.trackingUrl ? ` ${o.trackingUrl}` : ""}`,
  };
}

export interface OrderEmailData {
  orderNumber: string;
  customerName?: string;
  items: Array<{ name: string; quantity: number; lineTotal: number }>;
  subtotal: number;
  bundleDiscount?: number;
  shippingCost: number;
  total: number;
  currency: string;
}

export function orderConfirmationEmail(o: OrderEmailData): EmailContent {
  const rows = o.items
    .map(
      it =>
        `<tr><td style="padding:8px 0;border-bottom:1px solid rgba(45,44,44,0.08);font-size:13px;">${it.quantity}× ${escapeEmailText(it.name)}</td><td style="padding:8px 0;border-bottom:1px solid rgba(45,44,44,0.08);font-size:13px;text-align:right;">$${it.lineTotal.toFixed(2)}</td></tr>`,
    )
    .join("");
  const body = `${p(`Thank you${o.customerName ? `, ${escapeEmailText(o.customerName)}` : ""}. We've received your order and it's being prepared for dispatch.`)}
<p style="font-size:12px;letter-spacing:1px;text-transform:uppercase;color:${MUTED};margin:0 0 8px;">Order ${escapeEmailText(o.orderNumber)}</p>
<table style="width:100%;border-collapse:collapse;margin-bottom:16px;">
	  ${rows}
	  ${o.bundleDiscount && o.bundleDiscount > 0 ? `<tr><td style="padding:4px 0;font-size:13px;color:${SAGE};">Complete Protocol bundle saving</td><td style="padding:4px 0;font-size:13px;text-align:right;color:${SAGE};">−$${o.bundleDiscount.toFixed(2)}</td></tr>` : ""}
	  <tr><td style="padding:8px 0;font-size:13px;color:${MUTED};">Subtotal</td><td style="padding:8px 0;font-size:13px;text-align:right;">$${o.subtotal.toFixed(2)}</td></tr>
  <tr><td style="padding:4px 0;font-size:13px;color:${MUTED};">Shipping</td><td style="padding:4px 0;font-size:13px;text-align:right;">${o.shippingCost === 0 ? "Free" : `$${o.shippingCost.toFixed(2)}`}</td></tr>
  <tr><td style="padding:8px 0;font-size:14px;font-weight:600;">Total (${o.currency})</td><td style="padding:8px 0;font-size:14px;font-weight:600;text-align:right;">$${o.total.toFixed(2)}</td></tr>
</table>
${p("We'll email you tracking details as soon as your order ships, usually within 1 business day.")}
<div style="text-align:center;margin:24px 0;">${button("https://renicosmetics.com/account", "View Order")}</div>`;
  return {
    subject: `Order confirmed - ${escapeEmailText(o.orderNumber)}`,
    html: shell("Order Confirmed", body),
    text: `Thank you for your order ${escapeEmailText(o.orderNumber)}. Total $${o.total.toFixed(2)} ${o.currency}. View it at https://renicosmetics.com/account`,
  };
}

// ─── Review Prompt (21-day post-dispatch) ────────────────────────────────────
export interface ReviewPromptEmailData {
  customerName?: string;
  /** The first product name from the order, used in the subject line. */
  productName: string;
  orderNumber: string;
  /** Deep-link to the review form on the product page. */
  reviewUrl: string;
}

/**
 * Sent 21 days after dispatch to invite the customer to leave a verified review.
 * Tone: warm, direct, no pressure. One CTA only.
 */
export function reviewPromptEmail(o: ReviewPromptEmailData): EmailContent {
  const name = o.customerName ? `, ${escapeEmailText(o.customerName)}` : "";
  const body = `${p(`It has been three weeks since your ${escapeEmailText(o.productName)} was dispatched${name}.`)}
${p("If you have had a chance to work it into your routine, we would genuinely value your thoughts. Honest reviews help other customers make informed decisions, and they help us improve.")}
${p("It takes about two minutes.")}
<div style="text-align:center;margin:28px 0;">${button(o.reviewUrl, "Leave a Review")}</div>
${p("If you have any questions about the product or your order, reply to this email and we will get back to you.")}
<p style="font-size:11px;color:${MUTED};margin:0;">Order reference: ${escapeEmailText(o.orderNumber)}</p>`;
  return {
    subject: `How is your ${escapeEmailText(o.productName)} going?`,
    html: shell("Your Review", body),
    text: `Hi${name}. It has been three weeks since your ${escapeEmailText(o.productName)} was dispatched. We would love to hear how it is going. Leave a review here: ${o.reviewUrl}`,
  };
}

// --- Quiz Protocol Recommendation Email ----------------------------------

export interface QuizProtocolProduct {
  name: string;
  slug: string;
  reason: string;
}

export interface QuizProtocolEmailData {
  products: QuizProtocolProduct[];
  origin?: string;
}

/**
 * Sent immediately after the quiz email capture step.
 * Delivers the personalised protocol recommendation with product names,
 * clinical rationale, and direct product links.
 */
function escapeEmailText(value:string):string{return value.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;", "'":"&#39;"}[c]!));}
export function quizProtocolEmail(o: QuizProtocolEmailData): EmailContent {
  const base = (o.origin ?? "https://renicosmetics.com").replace(/\/$/, "");

  const productRows = o.products
    .map(
      (prod, i) => `
<div style="border-left:2px solid ${SAGE};padding:12px 0 12px 16px;margin-bottom:16px;">
  <div style="font-size:10px;letter-spacing:2px;text-transform:uppercase;color:${MUTED};margin-bottom:4px;">Step ${i + 1}</div>
  <div style="font-size:14px;font-weight:600;color:${OBSIDIAN};margin-bottom:4px;">${escapeEmailText(prod.name)}</div>
  <div style="font-size:13px;color:rgba(45,44,44,0.7);line-height:1.5;margin-bottom:8px;">${escapeEmailText(prod.reason)}</div>
  <a href="${base}/products/${encodeURIComponent(prod.slug)}" style="font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:${SAGE};text-decoration:none;font-weight:600;">View Product</a>
</div>`,
    )
    .join("");

  const body = `
${p("Based on your diagnostic, here is the protocol we recommend.")}
${productRows}
${p("Apply in the order listed. Each product targets a distinct biological mechanism, so sequence matters.")}
<div style="text-align:center;margin:28px 0;">${button(`${base}/system`, "View the Full System")}</div>
${p("Questions about any of these products or how to layer them? Reply to this email.")}`;

  const textLines = o.products
    .map((prod, i) => `Step ${i + 1}: ${prod.name}\n${prod.reason}\n${base}/products/${prod.slug}`)
    .join("\n\n");

  return {
    subject: "Your Reni Protocol",
    html: shell("Your Protocol", body),
    text: `Your recommended Reni protocol:\n\n${textLines}\n\nApply in the order listed. Questions? Reply to this email.`,
  };
}

// ─── Email Verification ───────────────────────────────────────────────────────
export function emailVerificationEmail(verifyUrl: string, firstName?: string | null): EmailContent {
  const name = firstName ? ` ${escapeEmailText(firstName)}` : "";
  const body = `${p(`Hi${name}, please verify your email address to complete your Reni Cosmetics account setup.`)}
${p("This link expires in 24 hours. If you didn't create an account with us, you can safely ignore this email.")}
<div style="text-align:center;margin:24px 0;">${button(verifyUrl, "Verify Email Address")}</div>
<p style="font-size:11px;color:${MUTED};word-break:break-all;">Or paste this link into your browser:<br>${verifyUrl}</p>`;
  return {
    subject: "Verify your Reni Cosmetics email",
    html: shell("Email Verification", body),
    text: `Verify your Reni Cosmetics email address (expires in 24 hours): ${verifyUrl}`,
  };
}

// ─── Win-Back Email ──────────────────────────────────────────────────────────
export function winBackEmail(o: { firstName?: string | null; daysSinceOrder: number; shopUrl: string }): EmailContent {
  const name = o.firstName ? `, ${escapeEmailText(o.firstName)}` : "";
  const body = `${p(`It has been ${o.daysSinceOrder} days${name}.`)}
${p("Your skin's biological pathways don't pause — and neither does the science behind Reni. Whether you've run out, are ready to try the next phase, or simply want to revisit your protocol, we're here.")}
<div style="text-align:center;margin:24px 0;">${button(o.shopUrl, "Shop the Collection")}</div>
<p style="font-size:11px;color:${MUTED};margin:0;">You're receiving this because you previously purchased from Reni Cosmetics and consented to marketing communications. <a href="https://renicosmetics.com/account" style="color:${MUTED};">Manage preferences</a></p>`;
  return {
    subject: "We miss you — your skin might too",
    html: shell("We Miss You", body),
    text: `It has been ${o.daysSinceOrder} days${name}. Your skin's biological pathways don't pause. Shop the collection: ${o.shopUrl}`,
  };
}

// ─── Reorder Reminder Email ──────────────────────────────────────────────────
export function reorderReminderEmail(o: { firstName?: string | null; productName: string; productSlug: string; daysSincePurchase: number }): EmailContent {
  const name = o.firstName ? `, ${escapeEmailText(o.firstName)}` : "";
  const productUrl = `https://renicosmetics.com/products/${o.productSlug}`;
  const body = `${p(`Running low${name}?`)}
${p(`It has been ${o.daysSincePurchase} days since you ordered <strong>${escapeEmailText(o.productName)}</strong>. Most customers find their bottle lasts around 60–90 days with daily use.`)}
${p("Consistency is the most important variable in any skincare protocol. Don't let a gap interrupt your results.")}
<div style="text-align:center;margin:24px 0;">${button(productUrl, `Reorder ${escapeEmailText(o.productName)}`)}</div>
<p style="font-size:11px;color:${MUTED};margin:0;">You're receiving this because you purchased from Reni Cosmetics and consented to marketing communications. <a href="https://renicosmetics.com/account" style="color:${MUTED};">Manage preferences</a></p>`;
  return {
    subject: `Time to reorder your ${escapeEmailText(o.productName)}?`,
    html: shell("Running Low?", body),
    text: `Running low on ${escapeEmailText(o.productName)}? It has been ${o.daysSincePurchase} days. Reorder here: ${productUrl}`,
  };
}

// ─── Order Cancellation Email ────────────────────────────────────────────────
export function orderCancellationEmail(o: { orderNumber: string; customerName?: string | null; reason?: string }): EmailContent {
  const name = o.customerName ? `, ${escapeEmailText(o.customerName)}` : "";
  const body = `${p(`Hi${name}, your order <strong>#${escapeEmailText(o.orderNumber)}</strong> has been cancelled.`)}
${o.reason ? `${p(`<strong>Reason:</strong> ${escapeEmailText(o.reason)}`)}` : ""}
${p("If you were charged for this order, we will confirm your refund in a separate email once it has been processed.")}
${p("If you have any questions, please contact us at <a href=\"mailto:hello@renicosmetics.com\" style=\"color:#2D2C2C;\">hello@renicosmetics.com</a>.")}
<div style="text-align:center;margin:24px 0;">${button("https://renicosmetics.com/shop", "Continue Shopping")}</div>`;
  return {
    subject: `Your order #${escapeEmailText(o.orderNumber)} has been cancelled`,
    html: shell("Order Cancelled", body),
    text: `Hi${name}, your order #${escapeEmailText(o.orderNumber)} has been cancelled.${o.reason ? ` Reason: ${escapeEmailText(o.reason)}.` : ""} If you were charged for this order, we will confirm your refund in a separate email once it has been processed.`,
  };
}

// ─── Birthday Email ───────────────────────────────────────────────────────────
export function birthdayEmail(o: { firstName?: string | null; discountCode?: string }): EmailContent {
  const name = o.firstName ? `, ${escapeEmailText(o.firstName)}` : "";
  const shopUrl = "https://renicosmetics.com/shop";
  const discountBlock = o.discountCode
    ? `<div style="text-align:center;margin:28px 0;padding:20px;background:#EAEADF;"><div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:rgba(45,44,44,0.5);margin-bottom:8px;">Your Birthday Discount</div><div style="font-size:28px;font-weight:700;letter-spacing:4px;color:#2D2C2C;">${o.discountCode}</div><div style="font-size:11px;color:rgba(45,44,44,0.5);margin-top:8px;">15% off your next order · Valid for 7 days</div></div>`
    : "";
  const body = `<p style="font-size:14px;line-height:1.6;color:rgba(45,44,44,0.8);margin:0 0 16px;">Happy Birthday${name} 🎂</p><p style="font-size:14px;line-height:1.6;color:rgba(45,44,44,0.8);margin:0 0 16px;">${o.discountCode ? "To celebrate your special day, we have a little gift for you." : "Wishing you a wonderful day from everyone at Reni Cosmetics."}</p>${discountBlock}<p style="font-size:14px;line-height:1.6;color:rgba(45,44,44,0.8);margin:0 0 16px;">Treat yourself to something that works as hard as you do.</p><div style="text-align:center;margin:24px 0;"><a href="${shopUrl}" style="display:inline-block;background:#2D2C2C;color:#FAFAF7;text-decoration:none;padding:13px 28px;font-size:11px;letter-spacing:2px;text-transform:uppercase;font-weight:600;border-radius:4px;">Shop the Collection</a></div><p style="font-size:11px;color:#6b6a68;margin:0;">You're receiving this because you shared your birthday with Reni Cosmetics. <a href="https://renicosmetics.com/account" style="color:#6b6a68;">Manage preferences</a></p>`;
  const htmlWrap = (content: string) => `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0;padding:0;background:#FAFAF7;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#2D2C2C;"><div style="max-width:560px;margin:0 auto;padding:32px 24px;"><div style="background:#222830;padding:28px 24px;border-radius:8px 8px 0 0;text-align:center;"><div style="color:#F3F4F1;font-size:11px;letter-spacing:3px;text-transform:uppercase;font-weight:600;">Reni Cosmetics</div><div style="color:#F3F4F1;font-size:20px;margin-top:6px;font-weight:300;">Happy Birthday</div></div><div style="background:#ffffff;border:1px solid rgba(45,44,44,0.1);border-top:none;padding:28px 24px;border-radius:0 0 8px 8px;">${content}</div></div></body></html>`;
  return {
    subject: `Happy Birthday${o.firstName ? ` ${escapeEmailText(o.firstName)}` : ""} — from Reni`,
    html: htmlWrap(body),
    text: `Happy Birthday${name}! ${o.discountCode ? `Use code ${o.discountCode} for 15% off your next order (valid 7 days). ` : ""}Shop here: ${shopUrl}`,
  };
}

// ─── Post-Quiz Follow-Up Day 3 ───────────────────────────────────────────────
export function postQuizDay3Email(o: { firstName?: string | null; products: Array<{ name: string; slug: string; reason: string }> }): EmailContent {
  const name = o.firstName ? `, ${escapeEmailText(o.firstName)}` : "";
  const base = "https://renicosmetics.com";
  const productRows = o.products.slice(0, 2).map((prod) =>
    `<div style="border-left:2px solid #6B7A3E;padding:10px 0 10px 14px;margin-bottom:12px;"><div style="font-size:13px;font-weight:600;color:#2D2C2C;margin-bottom:4px;">${prod.name}</div><div style="font-size:12px;color:rgba(45,44,44,0.65);line-height:1.5;margin-bottom:6px;">${prod.reason}</div><a href="${base}/products/${prod.slug}" style="font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:#6B7A3E;text-decoration:none;font-weight:600;">View Product</a></div>`
  ).join("");
  const body = `<p style="font-size:14px;line-height:1.6;color:rgba(45,44,44,0.8);margin:0 0 16px;">Hi${name}, just checking in.</p><p style="font-size:14px;line-height:1.6;color:rgba(45,44,44,0.8);margin:0 0 16px;">Three days ago you completed your Reni skin diagnostic. Here is a quick reminder of the top products we recommended for your protocol:</p>${productRows}<p style="font-size:14px;line-height:1.6;color:rgba(45,44,44,0.8);margin:0 0 16px;">The most common reason protocols don't work is inconsistency — not the wrong products. Starting is the hardest part.</p><div style="text-align:center;margin:24px 0;"><a href="${base}/system" style="display:inline-block;background:#2D2C2C;color:#FAFAF7;text-decoration:none;padding:13px 28px;font-size:11px;letter-spacing:2px;text-transform:uppercase;font-weight:600;border-radius:4px;">View Your Full Protocol</a></div><p style="font-size:11px;color:#6b6a68;margin:0;">You're receiving this because you completed the Reni skin quiz. <a href="${base}/account" style="color:#6b6a68;">Manage preferences</a></p>`;
  const htmlWrap = (content: string) => `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0;padding:0;background:#FAFAF7;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#2D2C2C;"><div style="max-width:560px;margin:0 auto;padding:32px 24px;"><div style="background:#222830;padding:28px 24px;border-radius:8px 8px 0 0;text-align:center;"><div style="color:#F3F4F1;font-size:11px;letter-spacing:3px;text-transform:uppercase;font-weight:600;">Reni Cosmetics</div><div style="color:#F3F4F1;font-size:20px;margin-top:6px;font-weight:300;">Your Protocol</div></div><div style="background:#ffffff;border:1px solid rgba(45,44,44,0.1);border-top:none;padding:28px 24px;border-radius:0 0 8px 8px;">${content}</div></div></body></html>`;
  return {
    subject: "Your Reni protocol — still waiting for you",
    html: htmlWrap(body),
    text: `Hi${name}, three days ago you completed the Reni skin quiz. Your recommended products are still waiting. View your protocol: ${base}/system`,
  };
}

// ─── Post-Quiz Follow-Up Day 7 ───────────────────────────────────────────────
export function postQuizDay7Email(o: { firstName?: string | null; products: Array<{ name: string; slug: string }> }): EmailContent {
  const name = o.firstName ? `, ${escapeEmailText(o.firstName)}` : "";
  const base = "https://renicosmetics.com";
  const topProduct = o.products[0];
  const ctaBlock = topProduct
    ? `<p style="font-size:14px;line-height:1.6;color:rgba(45,44,44,0.8);margin:0 0 16px;">Your top recommended product — <strong>${topProduct.name}</strong> — is still available and ready to ship within 1–2 business days.</p><div style="text-align:center;margin:24px 0;"><a href="${base}/products/${topProduct.slug}" style="display:inline-block;background:#2D2C2C;color:#FAFAF7;text-decoration:none;padding:13px 28px;font-size:11px;letter-spacing:2px;text-transform:uppercase;font-weight:600;border-radius:4px;">Start with ${topProduct.name}</a></div>`
    : `<div style="text-align:center;margin:24px 0;"><a href="${base}/shop" style="display:inline-block;background:#2D2C2C;color:#FAFAF7;text-decoration:none;padding:13px 28px;font-size:11px;letter-spacing:2px;text-transform:uppercase;font-weight:600;border-radius:4px;">Shop the Collection</a></div>`;
  const body = `<p style="font-size:14px;line-height:1.6;color:rgba(45,44,44,0.8);margin:0 0 16px;">Hi${name}, one week ago you discovered your Reni protocol.</p><p style="font-size:14px;line-height:1.6;color:rgba(45,44,44,0.8);margin:0 0 16px;">We know life gets busy. But your skin doesn't pause — and neither do the biological mechanisms behind premature ageing.</p>${ctaBlock}<p style="font-size:14px;line-height:1.6;color:rgba(45,44,44,0.8);margin:0 0 16px;">Questions? Reply to this email — we read every one.</p><p style="font-size:11px;color:#6b6a68;margin:0;">You're receiving this because you completed the Reni skin quiz. <a href="${base}/account" style="color:#6b6a68;">Manage preferences</a></p>`;
  const htmlWrap = (content: string) => `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0;padding:0;background:#FAFAF7;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#2D2C2C;"><div style="max-width:560px;margin:0 auto;padding:32px 24px;"><div style="background:#222830;padding:28px 24px;border-radius:8px 8px 0 0;text-align:center;"><div style="color:#F3F4F1;font-size:11px;letter-spacing:3px;text-transform:uppercase;font-weight:600;">Reni Cosmetics</div><div style="color:#F3F4F1;font-size:20px;margin-top:6px;font-weight:300;">Your Protocol</div></div><div style="background:#ffffff;border:1px solid rgba(45,44,44,0.1);border-top:none;padding:28px 24px;border-radius:0 0 8px 8px;">${content}</div></div></body></html>`;
  return {
    subject: "One week since your Reni diagnostic — ready to start?",
    html: htmlWrap(body),
    text: `Hi${name}, it has been one week since your Reni skin quiz. ${topProduct ? `Start with ${topProduct.name}: ${base}/products/${topProduct.slug}` : `Shop here: ${base}/shop`}`,
  };
}

// ─── Daily Fulfilment Summary Email ──────────────────────────────────────────
export interface FulfilmentSummaryData {
  date: string;
  pendingOrders: number;
  processingOrders: number;
  totalRevenue24h: number;
  currency: string;
  lowStockProducts: Array<{ name: string; stockQty: number; threshold: number }>;
  recentOrders: Array<{ orderNumber: string; customerName?: string | null; total: string; status: string }>;
  operationalAlerts?: Array<{ severity: "critical" | "high" | "medium" | "low"; title: string; recommendedAction: string }>;
}

/**
 * Sent at 7am each day to the owner with a summary of pending/processing orders,
 * 24-hour revenue, and any low-stock alerts requiring attention before dispatch.
 */
export function dailyFulfilmentSummaryEmail(o: FulfilmentSummaryData): EmailContent {
  const orderRows = o.recentOrders.slice(0, 10).map(ord =>
    `<tr><td style="padding:8px 12px;font-size:12px;color:#2D2C2C;border-bottom:1px solid #EAEADF;">#${ord.orderNumber}</td><td style="padding:8px 12px;font-size:12px;color:rgba(45,44,44,0.65);border-bottom:1px solid #EAEADF;">${escapeEmailText(ord.customerName ?? "Guest")}</td><td style="padding:8px 12px;font-size:12px;color:#2D2C2C;border-bottom:1px solid #EAEADF;">$${ord.total}</td><td style="padding:8px 12px;font-size:11px;font-weight:600;letter-spacing:1px;text-transform:uppercase;border-bottom:1px solid #EAEADF;color:${ord.status === "processing" ? "#6B7A3E" : "#2D2C2C"};">${ord.status}</td></tr>`
  ).join("");

  const lowStockRows = o.lowStockProducts.length > 0
    ? `<div style="margin-top:20px;padding:16px;background:#FFF8E7;border-left:3px solid #E8A020;">
<div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#E8A020;font-weight:600;margin-bottom:8px;">Low Stock Alert</div>
${o.lowStockProducts.map(p => `<div style="font-size:13px;color:#2D2C2C;margin-bottom:4px;"><strong>${p.name}</strong> — ${p.stockQty} units remaining (threshold: ${p.threshold})</div>`).join("")}
</div>`
    : "";

  const priorityAlerts = (o.operationalAlerts ?? []).filter(alert => alert.severity === "critical" || alert.severity === "high");
  const priorityAlertRows = priorityAlerts.length > 0
    ? `<div style="margin-top:20px;padding:16px;background:#FFF3F1;border-left:3px solid #C95A4B;">
<div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#B64C3E;font-weight:600;margin-bottom:8px;">Needs attention</div>
${priorityAlerts.map(alert => `<div style="font-size:13px;color:#2D2C2C;margin-bottom:10px;"><strong>${alert.title}</strong><br><span style="color:rgba(45,44,44,0.65);">${alert.recommendedAction}</span></div>`).join("")}
</div>`
    : "";

  const body = `
<div style="display:flex;gap:16px;margin-bottom:20px;">
  <div style="flex:1;padding:16px;background:#EAEADF;text-align:center;">
    <div style="font-size:28px;font-weight:700;color:#2D2C2C;">${o.pendingOrders + o.processingOrders}</div>
    <div style="font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:rgba(45,44,44,0.55);margin-top:4px;">Orders to Dispatch</div>
  </div>
  <div style="flex:1;padding:16px;background:#EAEADF;text-align:center;">
    <div style="font-size:28px;font-weight:700;color:#2D2C2C;">$${o.totalRevenue24h.toFixed(2)}</div>
    <div style="font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:rgba(45,44,44,0.55);margin-top:4px;">Revenue (24h)</div>
  </div>
  <div style="flex:1;padding:16px;background:#EAEADF;text-align:center;">
    <div style="font-size:28px;font-weight:700;color:${o.lowStockProducts.length > 0 ? "#E8A020" : "#6B7A3E"};">${o.lowStockProducts.length}</div>
    <div style="font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:rgba(45,44,44,0.55);margin-top:4px;">Low Stock Items</div>
  </div>
</div>
${o.recentOrders.length > 0 ? `
<div style="margin-bottom:16px;">
  <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:rgba(45,44,44,0.5);margin-bottom:8px;">Recent Orders</div>
  <table style="width:100%;border-collapse:collapse;font-family:inherit;">
    <thead><tr style="background:#EAEADF;">
      <th style="padding:8px 12px;font-size:10px;letter-spacing:1px;text-transform:uppercase;color:rgba(45,44,44,0.5);text-align:left;font-weight:600;">Order</th>
      <th style="padding:8px 12px;font-size:10px;letter-spacing:1px;text-transform:uppercase;color:rgba(45,44,44,0.5);text-align:left;font-weight:600;">Customer</th>
      <th style="padding:8px 12px;font-size:10px;letter-spacing:1px;text-transform:uppercase;color:rgba(45,44,44,0.5);text-align:left;font-weight:600;">Total</th>
      <th style="padding:8px 12px;font-size:10px;letter-spacing:1px;text-transform:uppercase;color:rgba(45,44,44,0.5);text-align:left;font-weight:600;">Status</th>
    </tr></thead>
    <tbody>${orderRows}</tbody>
  </table>
</div>` : `<p style="font-size:14px;color:rgba(45,44,44,0.55);">No orders in the last 24 hours.</p>`}
${lowStockRows}
${priorityAlertRows}
<div style="margin-top:20px;text-align:center;">${button("https://renicosmetics.com/admin/operations", "Open Operations")}</div>`;

  const textLines = [
    `Daily Operations Brief — ${o.date}`,
    `Orders to dispatch: ${o.pendingOrders + o.processingOrders}`,
    `Revenue (24h): $${o.totalRevenue24h.toFixed(2)} ${o.currency}`,
    o.lowStockProducts.length > 0 ? `Low stock: ${o.lowStockProducts.map(p => `${p.name} (${p.stockQty} left)`).join(", ")}` : "No low stock alerts.",
    ...(priorityAlerts.length > 0 ? ["", "Needs attention:", ...priorityAlerts.map(alert => `- ${alert.title}: ${alert.recommendedAction}`)] : []),
    "",
    "Open operations: https://renicosmetics.com/admin/operations",
  ].join("\n");

  return {
    subject: `Reni Cosmetics — Daily Operations Brief (${o.date})`,
    html: shell("Daily Operations Brief", body),
    text: textLines,
  };
}

// ─── Delivery Confirmation ────────────────────────────────────────────────────
export interface DeliveryConfirmationData {
  orderNumber: string;
  customerName?: string;
}

/**
 * Sent when an order status transitions to 'delivered'.
 * Confirms receipt, invites a review, and surfaces the returns portal.
 */
export function deliveryConfirmationEmail(o: DeliveryConfirmationData): EmailContent {
  const name = o.customerName ? `, ${escapeEmailText(o.customerName)}` : "";
  const body = `${p(`Great news${name} — your order ${escapeEmailText(o.orderNumber)} has been delivered.`)}
${p("We hope you love it. If you have a moment, leaving a review helps other customers discover the right products for their skin.")}
<div style="text-align:center;margin:24px 0;">${button("https://renicosmetics.com/account", "View Your Order")}</div>
${p("If anything isn't right with your order, our returns portal makes it easy to get sorted.")}
<div style="text-align:center;margin:16px 0;">${button("https://renicosmetics.com/returns", "Start a Return")}</div>
<p style="font-size:11px;color:${MUTED};margin:0;">Order reference: ${escapeEmailText(o.orderNumber)}</p>`;
  return {
    subject: `Your order has arrived — ${escapeEmailText(o.orderNumber)}`,
    html: shell("Order Delivered", body),
    text: `Hi${name}. Your order ${escapeEmailText(o.orderNumber)} has been delivered. View it at https://renicosmetics.com/account or start a return at https://renicosmetics.com/returns`,
  };
}

// ─── AUD-43: Newsletter Campaign Email ───────────────────────────────────────
export interface CampaignEmailData {
  previewText: string;
  headline: string;
  body: string;
  ctaLabel?: string;
  ctaUrl?: string;
  firstName?: string;
}

export function campaignEmail(o: CampaignEmailData): string {
  const greeting = o.firstName ? `<p style="font-size:15px;color:${MUTED};margin:0 0 16px;">Hi ${escapeEmailText(o.firstName)},</p>` : "";
  const cta = o.ctaLabel && o.ctaUrl
    ? `<div style="text-align:center;margin:28px 0;">${button(o.ctaUrl, o.ctaLabel)}</div>`
    : "";
  const unsubNote = `<p style="font-size:11px;color:${MUTED};margin:24px 0 0;text-align:center;">You're receiving this because you subscribed to Reni Cosmetics updates. <a href="https://renicosmetics.com/unsubscribe" style="color:${MUTED};">Unsubscribe</a></p>`;
  const bodyHtml = `${greeting}${p(o.headline.replace(/\n/g, "<br/>"))}${p(o.body.replace(/\n/g, "<br/>"))}${cta}${unsubNote}`;
  return shell(o.headline, bodyHtml);
}

// ─── Enquiry acknowledgement (admin-controlled; off until approved) ─────────
/**
 * Confirms only that the enquiry was saved and gives its reference. It must not
 * imply that a person has read or reviewed the enquiry.
 */
export function enquiryAcknowledgementEmail(o: { reference: string; name?: string | null }): EmailContent {
  const name = o.name ? ` ${escapeEmailText(o.name)}` : "";
  const ref = escapeEmailText(o.reference);
  const body = `${p(`Hi${name}, this is an automated confirmation that your enquiry has been received and saved.`)}
${p(`Your reference is <strong>${ref}</strong>. Please quote it if you contact us about this enquiry.`)}
${p("This message is sent automatically and does not mean your enquiry has been reviewed yet. Please do not send your enquiry again.")}`;
  return {
    subject: `Enquiry received - ${ref}`,
    html: shell("Enquiry Received", body),
    text: `Hi${name}, this is an automated confirmation that your enquiry has been received and saved. Your reference is ${ref}. This message is sent automatically and does not mean your enquiry has been reviewed yet. Please do not send your enquiry again.`,
  };
}
