// Razorpay type declarations (no official @types package)
declare module 'razorpay' {
  export interface RazorpayOptions {
    key_id: string;
    key_secret: string;
  }

  export interface OrderOptions {
    amount: number; // in paise
    currency: string;
    receipt?: string;
    notes?: Record<string, string>;
  }

  export interface Order {
    id: string;
    entity: string;
    amount: number;
    amount_paid: number;
    amount_due: number;
    currency: string;
    receipt: string | null;
    offer_id: string | null;
    status: string;
    attempts: number;
    notes: Record<string, string>;
    created_at: number;
  }

  export interface Payment {
    id: string;
    entity: string;
    amount: number;
    currency: string;
    status: string;
    order_id: string;
    invoice_id: string | null;
    international: boolean;
    method: string;
    description: string | null;
    bank: string | null;
    wallet: string | null;
    vpa: string | null;
    email: string | null;
    contact: string | null;
    notes: Record<string, string>;
    created_at: number;
  }

  export interface SubscriptionOptions {
    plan_id: string;
    customer_notify: boolean;
    total_count: number;
    start_at?: number;
    expire_by?: number;
    notes?: Record<string, string>;
  }

  export interface Subscription {
    id: string;
    entity: string;
    plan_id: string;
    customer_id: string;
    status: string;
    current_start: number;
    current_end: number;
    end_at: number | null;
    trial_end: number | null;
    sequence: number;
    total_count: number;
    remaining_count: number;
    notes: Record<string, string>;
    created_at: number;
  }

  export default class Razorpay {
    constructor(options: RazorpayOptions);
    orders: {
      create(options: OrderOptions): Promise<Order>;
      fetch(orderId: string): Promise<Order>;
    };
    payments: {
      fetch(paymentId: string): Promise<Payment>;
      all(options?: any): Promise<any>;
    };
    subscriptions: {
      create(options: SubscriptionOptions): Promise<Subscription>;
      fetch(subscriptionId: string): Promise<Subscription>;
      cancel(subscriptionId: string): Promise<Subscription>;
      all(options?: any): Promise<any>;
    };
    utility: {
      validateWebhookSignature(body: string | object, signature: string, secret: string): boolean;
    };
    invoices: {
      all(options?: any): Promise<any>;
      fetch(invoiceId: string): Promise<any>;
    };
  }
}
