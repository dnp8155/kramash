import { withCors } from "../_shared/cors.ts";
// verifyPayment — Verify Razorpay payment signature + activate Pro.
import { supabaseAdmin, getUserFromRequest } from "../_shared/supabaseClient.ts";
import { verifyWorkspaceMembership } from "../_shared/planEngine.ts";
import { verifyRazorpaySignature, verifyRazorpayPayment, activateProFromPayment, markPaymentFailed, testPaymentsAllowed, paymentIdAlreadyUsed } from "../_shared/paymentEngine.ts";
import { capturedMatches } from "../_shared/billingRules.ts";

Deno.serve(withCors(async (req) => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) return Response.json({ error: "Authentication required" }, { status: 401 });

    const body = await req.json();
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = body;
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return Response.json({ error: "razorpay_order_id, razorpay_payment_id, and razorpay_signature are required." }, { status: 400 });
    }

    const keyId = Deno.env.get("RAZORPAY_KEY_ID");
    const keySecret = Deno.env.get("RAZORPAY_KEY_SECRET");
    if (!keyId || !keySecret) return Response.json({ error: "Payment gateway is not configured." }, { status: 503 });

    try {
      await verifyRazorpaySignature(razorpay_order_id, razorpay_payment_id, razorpay_signature, keySecret);
    } catch {
      return Response.json({ ok: false, failed: true, error: "This payment could not be verified. Please contact us with the payment ID below." }, { status: 400 });
    }

    const { data: payments } = await supabaseAdmin.from("subscription_payments").select("*").eq("gateway_order_id", razorpay_order_id);
    const payment = (payments && payments[0]) || null;
    if (!payment) return Response.json({ error: "Payment record not found for this order." }, { status: 404 });

    // Independent checks run side by side (each answer is still checked in the same order as before).
    const [isMember, testOk] = await Promise.all([
      verifyWorkspaceMembership(user.id, payment.workspace_id),
      testPaymentsAllowed(keyId, payment.workspace_id, user.id),
    ]);
    if (!isMember) return Response.json({ error: "Not a member of this workspace." }, { status: 403 });
    if (!testOk) return Response.json({ error: "Online payment is not yet available." }, { status: 503 });

    if (payment.status === "SUCCESS") {
      return Response.json({ ok: true, alreadyVerified: true, subscription_id: payment.subscription_id });
    }

    // Ask Razorpay about the payment and, at the same time, read what activation needs (all read-only), so the
    // person isn't kept waiting for one after the other.
    const configP = Promise.all([
      supabaseAdmin.from("plan_pricings").select("*").eq("id", payment.pricing_id).single(),
      supabaseAdmin.from("plans").select("*").eq("code", "PRO"),
    ]);
    const usedP = paymentIdAlreadyUsed(razorpay_payment_id, payment.id);
    configP.catch(() => {}); usedP.catch(() => {});
    const razorpayPayment = await verifyRazorpayPayment(razorpay_payment_id, keyId, keySecret);
    // "authorized" = the bank approved it and Razorpay is about to capture it (usually seconds). That is not a failure:
    // the payment.captured webhook switches Pro on, so the app is told to wait (pending), and the row stays open.
    if (razorpayPayment.status === "authorized" || razorpayPayment.status === "created") {
      return Response.json({ ok: false, pending: true, status: razorpayPayment.status }, { status: 202 });
    }
    if (razorpayPayment.status !== "captured") {
      await markPaymentFailed(payment.id, `Razorpay status: ${razorpayPayment.status}`);
      return Response.json({ ok: false, failed: true, error: "Razorpay or your bank declined this payment.", status: razorpayPayment.status }, { status: 400 });
    }

    // What was captured must be exactly the plan's fixed price (saved on the row by createPaymentOrder from plan_pricings)
    // in its currency, for this order; and a payment id pays for one row only.
    const mismatch = capturedMatches(razorpayPayment, { orderId: razorpay_order_id, amount: payment.amount, currency: payment.currency });
    if (mismatch) {
      await markPaymentFailed(payment.id, mismatch);
      return Response.json({ ok: false, failed: true, error: "This payment does not match the plan. Please contact us with the payment ID below." }, { status: 400 });
    }
    if (await usedP) {
      return Response.json({ ok: false, failed: true, error: "This payment was already used for another order. Please contact us with the payment ID below." }, { status: 409 });
    }

    const [{ data: pricing }, { data: proPlans }] = await configP;
    const proPlan = (proPlans && proPlans[0]) || null;

    // The money was captured, so never call this a failure: the row stays open and the app keeps "activating"
    // (the webhook retries, or support finishes it). A passing database hiccup must not lose a paid payment.
    if (!pricing || !proPlan) {
      console.error("verifyPayment: pricing or PRO plan missing for captured payment", payment.id);
      return Response.json({ ok: false, pending: true, detail: "Plan configuration error." }, { status: 202 });
    }

    await supabaseAdmin.from("subscription_payments").update({ gateway_payment_id: razorpay_payment_id }).eq("id", payment.id);

    const result = await activateProFromPayment({ ...payment, gateway_payment_id: razorpay_payment_id }, pricing, proPlan);
    return Response.json({ ok: true, activated: true, ...result });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}));