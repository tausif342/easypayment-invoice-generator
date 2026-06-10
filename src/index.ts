/**
 * @easypayment/invoice-generator - Main Entry Point
 *
 * A production-ready invoice generator for Easy Payment Gateway
 * with PDF generation, email sending, recurring invoices, and multiple templates.
 *
 * @packageDocumentation
 */

// Main class
export { InvoiceGenerator, InvoiceGeneratorError } from './InvoiceGenerator';

// Models
export { Invoice } from './models/Invoice';
export { InvoiceItem } from './models/InvoiceItem';

// Services
export { PDFService, type PDFOptions } from './services/PDFService';
export { EmailService, EmailError } from './services/EmailService';
export { PaymentLinkService, type PaymentLinkResult } from './services/PaymentLinkService';

// API Client
export { EasyPaymentClient, EasyPaymentError } from './api/client';

// Utility functions
export {
  formatCurrency,
  generateInvoiceNumber,
  generateId,
  calculateTax,
  calculateDiscount,
  processInvoiceItems,
  calculateInvoiceTotals,
  formatDate,
  isOverdue,
  getNextRecurringDate,
  isValidEmail,
  sanitizeString,
} from './utils';

// Types
export type {
  Currency,
  InvoiceStatus,
  PaymentMethod,
  TemplateVariant,
  RecurringFrequency,
  CustomerInfo,
  InvoiceItemInput,
  InvoiceItemOutput,
  TaxConfig,
  DiscountConfig,
  BrandingConfig,
  SMTPConfig,
  EasyPaymentConfig,
  InvoiceGeneratorConfig,
  CreateInvoiceInput,
  RecurringInvoiceConfig,
  SendInvoiceOptions,
  PaymentVerificationResult,
  InvoiceData,
  ListInvoicesFilter,
  PaginatedResult,
} from './types';
