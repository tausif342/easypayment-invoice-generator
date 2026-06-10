/**
 * @easypayment/invoice-generator - Payment Link Service
 *
 * Generates Easy Payment Gateway payment links from invoice amounts,
 * creates payments, and verifies payment status.
 */

import type { Currency, InvoiceData, PaymentMethod, PaymentVerificationResult } from '../types';
import { EasyPaymentClient } from '../api/client';

/** Payment link result */
export interface PaymentLinkResult {
  /** Transaction ID from Easy Payment */
  transactionId: string;
  /** Payment URL for the customer */
  paymentUrl: string;
  /** Whether the payment link was created successfully */
  success: boolean;
}

/**
 * PaymentLinkService handles creating payment links through the
 * Easy Payment Gateway API. It integrates with the API client
 * to create payments from invoice amounts.
 */
export class PaymentLinkService {
  private client: EasyPaymentClient;

  constructor(client: EasyPaymentClient) {
    this.client = client;
  }

  /**
   * Generate a payment link for an invoice
   * @param invoice - Invoice data to create payment for
   * @param method - Preferred payment method
   * @returns Payment link result with transaction ID and URL
   */
  async generatePaymentLink(
    invoice: InvoiceData,
    method?: PaymentMethod
  ): Promise<PaymentLinkResult> {
    const paymentMethod = method || invoice.paymentMethod || 'sslcommerz';

    try {
      const result = await this.client.createPayment(
        invoice.total,
        paymentMethod,
        invoice.customer.name,
        invoice.customer.email,
        invoice.customer.phone,
        invoice.currency
      );

      return {
        transactionId: result.trxId,
        paymentUrl: result.paymentUrl,
        success: true,
      };
    } catch (error) {
      return {
        transactionId: '',
        paymentUrl: '',
        success: false,
      };
    }
  }

  /**
   * Verify a payment for an invoice
   * @param transactionId - Transaction ID to verify
   * @returns Payment verification result
   */
  async verifyPayment(transactionId: string): Promise<PaymentVerificationResult | null> {
    try {
      return await this.client.verifyPayment(transactionId);
    } catch {
      return null;
    }
  }

  /**
   * Check and update invoice payment status
   * @param invoice - Invoice to check
   * @returns Updated verification result or null
   */
  async checkPaymentStatus(invoice: InvoiceData): Promise<PaymentVerificationResult | null> {
    if (!invoice.transactionId) {
      return null;
    }

    return this.verifyPayment(invoice.transactionId);
  }
}
