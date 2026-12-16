import express, { type Express, type Request, type Response } from "express";
import type Stripe from "stripe";
import { getStripe } from "./_core/stripe";
import { releaseCheckout, settleCheckout } from "./commerce/checkout";
import { drainCommerceOutbox } from "./commerce/worker";
import { recordProviderRefundFailure } from "./commerce/refunds";

export async function processStripeEvent(event:Stripe.Event) {
  const session=event.data.object as Stripe.Checkout.Session;
  switch(event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
      await settleCheckout(session,event.id); break;
    case "checkout.session.expired":
    case "checkout.session.async_payment_failed":
      await releaseCheckout(session); break;
    // A refund can fail after it succeeded; staff must be told (subscribe these events on the Stripe endpoint).
    case "refund.failed":
    case "refund.updated":
    case "charge.refund.updated":
      await recordProviderRefundFailure(event.data.object as Stripe.Refund); break;
  }
}
export function registerStripeWebhook(app:Express) {
  app.post("/api/stripe/webhook",express.raw({type:"application/json"}),async(req:Request,res:Response)=>{
    const secret=process.env.STRIPE_WEBHOOK_SECRET, signature=req.headers["stripe-signature"];
    if(!secret)return res.status(503).json({error:"Webhook not configured"});
    if(!signature)return res.status(400).json({error:"Missing signature"});
    let event:Stripe.Event;
    try {event=getStripe().webhooks.constructEvent(req.body,signature,secret);}
    catch {return res.status(400).json({error:"Invalid signature"});}
    try {await processStripeEvent(event);}
    catch(error){console.error("[Stripe webhook] Retryable processing failure",error);return res.status(503).json({error:"Processing failed; retry required"});}
    // The outbox survives failures/restarts; delivery must not roll back a paid order.
    void drainCommerceOutbox().catch(error=>console.error("[Commerce outbox] Delivery pending",error));
    return res.json({received:true});
  });
}
