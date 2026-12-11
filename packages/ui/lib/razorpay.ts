export type RazorpayPayment = {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
};

type CheckoutOptions = {
  keyId: string;
  orderId: string;
  /** Amount in paise, as returned by the API. */
  amount: number;
  currency: string;
  name: string;
  description: string;
  prefill?: { name?: string; contact?: string };
};

type RazorpayInstance = {
  open: () => void;
  on: (event: string, handler: (response: any) => void) => void;
};

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

const SCRIPT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';
let scriptPromise: Promise<boolean> | null = null;

function loadCheckoutScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = SCRIPT_SRC;
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => {
      scriptPromise = null;
      resolve(false);
    };
    document.body.appendChild(script);
  });

  return scriptPromise;
}

/**
 * Opens Razorpay Checkout for an order created by the API.
 * Resolves with the payment details, or null when the customer closes the
 * checkout without paying.
 */
export async function openRazorpayCheckout(
  options: CheckoutOptions,
): Promise<RazorpayPayment | null> {
  const loaded = await loadCheckoutScript();
  if (!loaded || !window.Razorpay) {
    throw new Error(
      'Could not load the payment window. Check your connection and try again.',
    );
  }

  const Razorpay = window.Razorpay;

  return new Promise<RazorpayPayment | null>((resolve, reject) => {
    const checkout = new Razorpay({
      key: options.keyId,
      order_id: options.orderId,
      amount: options.amount,
      currency: options.currency,
      name: options.name,
      description: options.description,
      prefill: options.prefill,
      theme: { color: '#4f46e5' },
      handler: (response: RazorpayPayment) => resolve(response),
      modal: { ondismiss: () => resolve(null) },
    });

    checkout.on('payment.failed', (response) => {
      reject(
        new Error(
          response?.error?.description ||
            'The payment failed. Please try again.',
        ),
      );
    });

    checkout.open();
  });
}
