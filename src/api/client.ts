/**
 * @easypayment/invoice-generator - Easy Payment Gateway API Client
 */

import type {
  Currency,
  EasyPaymentConfig,
  PaymentMethod,
  PaymentVerificationResult,
} from '../types';

/** API response wrapper */
interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}

/** Create payment request body */
interface CreatePaymentBody {
  slug: string;
  amount: number;
  method: PaymentMethod;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
}

/** Create payment response data */
interface CreatePaymentData {
  trxId: string;
  paymentUrl: string;
  amount: number;
  currency: string;
  status: string;
}

/** Transaction data from merchant transactions endpoint */
interface TransactionData {
  trxId: string;
  amount: number;
  currency: string;
  method: PaymentMethod;
  status: string;
  customerName: string;
  customerEmail: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * EasyPaymentClient handles all communication with the Easy Payment Gateway API.
 *
 * API Endpoints:
 * - POST /api/pay/create - Create payment
 * - GET  /api/pay/verify/{trxId} - Verify payment
 * - POST /api/merchant/transactions - Get transactions
 */
export class EasyPaymentClient {
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly merchantSlug: string;
  private readonly defaultHeaders: Record<string, string>;

  constructor(config: EasyPaymentConfig) {
    this.baseUrl = config.baseUrl.replace(/\/+$/, '');
    this.apiKey = config.apiKey;
    this.merchantSlug = config.merchantSlug;

    this.defaultHeaders = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${this.apiKey}`,
      'Accept': 'application/json',
    };
  }

  /**
   * Create a payment on the Easy Payment Gateway
   * @param amount - Payment amount
   * @param method - Payment method
   * @param customerName - Customer name
   * @param customerEmail - Customer email
   * @param customerPhone - Customer phone (optional)
   * @param currency - Currency code
   * @returns Payment creation result with transaction ID and payment URL
   */
  async createPayment(
    amount: number,
    method: PaymentMethod,
    customerName: string,
    customerEmail: string,
    customerPhone?: string,
    currency: Currency = 'BDT'
  ): Promise<{ trxId: string; paymentUrl: string }> {
    const body: CreatePaymentBody = {
      slug: this.merchantSlug,
      amount,
      method,
      customerName,
      customerEmail,
      ...(customerPhone && { customerPhone }),
    };

    const response = await this.request<ApiResponse<CreatePaymentData>>(
      'POST',
      '/api/pay/create',
      body
    );

    if (!response.success || !response.data) {
      throw new EasyPaymentError(
        `Failed to create payment: ${response.error || response.message || 'Unknown error'}`,
        'PAYMENT_CREATE_FAILED'
      );
    }

    return {
      trxId: response.data.trxId,
      paymentUrl: response.data.paymentUrl,
    };
  }

  /**
   * Verify a payment by transaction ID
   * @param trxId - Transaction ID to verify
   * @returns Payment verification result
   */
  async verifyPayment(trxId: string): Promise<PaymentVerificationResult> {
    const response = await this.request<ApiResponse<PaymentVerificationResult>>(
      'GET',
      `/api/pay/verify/${trxId}`
    );

    if (!response.success || !response.data) {
      throw new EasyPaymentError(
        `Failed to verify payment: ${response.error || response.message || 'Unknown error'}`,
        'PAYMENT_VERIFY_FAILED'
      );
    }

    return response.data;
  }

  /**
   * Get merchant transactions
   * @param filters - Optional filters for transactions
   * @returns Array of transaction data
   */
  async getTransactions(filters?: {
    page?: number;
    limit?: number;
    status?: string;
    dateFrom?: string;
    dateTo?: string;
  }): Promise<{ transactions: TransactionData[]; total: number }> {
    const response = await this.request<
      ApiResponse<{ transactions: TransactionData[]; total: number }>
    >('POST', '/api/merchant/transactions', filters || {});

    if (!response.success || !response.data) {
      throw new EasyPaymentError(
        `Failed to fetch transactions: ${response.error || response.message || 'Unknown error'}`,
        'TRANSACTIONS_FETCH_FAILED'
      );
    }

    return response.data;
  }

  /**
   * Make an HTTP request to the Easy Payment API
   * @param method - HTTP method
   * @param path - API endpoint path
   * @param body - Request body (optional)
   * @returns Parsed JSON response
   */
  private async request<T>(
    method: string,
    path: string,
    body?: unknown
  ): Promise<T> {
    const url = `${this.baseUrl}${path}`;

    const options: RequestInit = {
      method,
      headers: { ...this.defaultHeaders },
    };

    if (body && method !== 'GET') {
      options.body = JSON.stringify(body);
    }

    const response = await fetch(url, options);

    if (!response.ok) {
      const errorText = await response.text().catch(() => 'Unknown error');
      throw new EasyPaymentError(
        `API request failed with status ${response.status}: ${errorText}`,
        'API_REQUEST_FAILED'
      );
    }

    return response.json() as Promise<T>;
  }
}

/**
 * Custom error class for Easy Payment API errors
 */
export class EasyPaymentError extends Error {
  public readonly code: string;

  constructor(message: string, code: string) {
    super(message);
    this.name = 'EasyPaymentError';
    this.code = code;
  }
}
