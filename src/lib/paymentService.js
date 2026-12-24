// Payment service — client-side calls to Supabase Edge Functions
// via the base44 compatibility layer (base44.functions.invoke).
import { base44 } from "@/api/base44Client";

// Create a Razorpay order (or just check gateway availability with check_only).
export async function createPaymentOrder(workspaceId, pricingId, checkOnly = false) {
  const res = await base44.functions.invoke("createPaymentOrder", {
    workspace_id: workspaceId,
    pricing_id: pricingId,
    check_only: checkOnly
  });
  return res?.data || res;
}

// Verify a Razorpay payment after checkout modal closes.
export async function verifyPayment(razorpayOrderId, razorpayPaymentId, razorpaySignature) {
  const res = await base44.functions.invoke("verifyPayment", {
    razorpay_order_id: razorpayOrderId,
    razorpay_payment_id: razorpayPaymentId,
    razorpay_signature: razorpaySignature
  });
  return res?.data || res;
}

// Check if the payment gateway is configured (honest status).
export async function checkGatewayAvailability(workspaceId, pricingId) {
  try {
    const res = await createPaymentOrder(workspaceId, pricingId, true);
    return res?.configured === true;
  } catch (e) {
    return false;
  }
}

// Load Razorpay checkout script dynamically.
function loadRazorpayScript() {
  return new Promise((resolve, reject) => {
    if (window.Razorpay) {
      resolve();
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    // A hung download would leave the button on "Preparing…" for ever: give up after 15 s (nothing is charged).
    const fail = () => {
      clearTimeout(timer);
      script.remove();
      reject(new Error("Failed to load Razorpay checkout. Please check your internet connection."));
    };
    const timer = setTimeout(fail, 15000);
    script.onload = () => { clearTimeout(timer); resolve(); };
    script.onerror = fail;
    document.body.appendChild(script);
  });
}

// Open Razorpay checkout modal and return payment response.
// The checkout always shows Kramasha (who is being paid) with the Kramasha logo, never the customer's business name.
export async function openRazorpayCheckout({ orderId, keyId, amount, currency, description, prefill }) {
  await loadRazorpayScript();
  // While the checkout is open (also while the user is away in a UPI app), a quiet critical update must not reload
  // the page (usePWA.js reads this count). Released once the payment succeeds or the checkout is closed.
  window.__kramashaUnsaved = (window.__kramashaUnsaved || 0) + 1;
  let held = true;
  const release = () => { if (held) { held = false; window.__kramashaUnsaved = Math.max(0, (window.__kramashaUnsaved || 1) - 1); } };
  return new Promise((resolve, reject) => {
    const options = {
      key: keyId,
      amount: Math.round(amount * 100), // paise
      currency: currency || "INR",
      name: "Kramasha",
      description: description || "Kramasha Pro",
      image: `${window.location.origin}/kramasha_logo_512x512.png`,
      order_id: orderId,
      handler: (response) => {
        release();
        resolve(response);
      },
      modal: {
        ondismiss: () => {
          release();
          reject(new Error("Payment cancelled"));
        }
      },
      theme: {
        color: "#1e3a5f"
      }
    };
    if (prefill) {
      options.prefill = prefill;
    }
    try {
      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (err) {
      release();
      reject(err);
    }
  });
}