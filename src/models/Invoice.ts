/**
 * @easypayment/invoice-generator - Invoice model
 */

import type {
  Currency,
  CustomerInfo,
  DiscountConfig,
  InvoiceData,
  InvoiceItemOutput,
  InvoiceStatus,
  PaymentMethod,
  TaxConfig,
  TemplateVariant,
  BrandingConfig,
  InvoiceItemInput,
} from '../types';

import { InvoiceItem } from './InvoiceItem';
import {
  calculateTax,
  calculateDiscount,
  generateId,
  generateInvoiceNumber,
  processInvoiceItems,
  isOverdue,
} from '../utils';

/**
 * Invoice represents a complete invoice with all computed fields,
 * customer info, items, tax, discount, totals, and payment data.
 */
export class Invoice {
  /** Unique invoice identifier */
  public readonly id: string;

  /** Human-readable invoice number */
  public number: string;

  /** Customer information */
  public customer: CustomerInfo;

  /** Processed line items */
  public items: InvoiceItem[];

  /** Subtotal before tax and discount */
  public subtotal: number;

  /** Tax configuration */
  public tax: TaxConfig;

  /** Computed tax amount */
  public taxAmount: number;

  /** Discount configuration (null if no discount) */
  public discount: DiscountConfig | null;

  /** Computed discount amount */
  public discountAmount: number;

  /** Final total amount */
  public total: number;

  /** Currency */
  public currency: Currency;

  /** Invoice status */
  public status: InvoiceStatus;

  /** Issue date ISO string */
  public issueDate: string;

  /** Due date ISO string */
  public dueDate: string;

  /** Payment link from Easy Payment Gateway */
  public paymentLink: string | null;

  /** Preferred payment method */
  public paymentMethod: PaymentMethod | null;

  /** Transaction ID after payment */
  public transactionId: string | null;

  /** Notes displayed on invoice */
  public notes: string | null;

  /** Terms and conditions */
  public terms: string | null;

  /** Branding configuration */
  public branding: BrandingConfig;

  /** Template variant */
  public template: TemplateVariant;

  /** Custom metadata */
  public metadata: Record<string, unknown>;

  /** Creation timestamp */
  public createdAt: string;

  /** Last update timestamp */
  public updatedAt: string;

  constructor(
    customer: CustomerInfo,
    items: InvoiceItemInput[],
    branding: BrandingConfig,
    options: {
      tax?: TaxConfig;
      discount?: DiscountConfig;
      currency?: Currency;
      dueDate?: Date | string;
      issueDate?: Date | string;
      invoiceNumber?: string;
      notes?: string;
      terms?: string;
      template?: TemplateVariant;
      paymentMethod?: PaymentMethod;
      metadata?: Record<string, unknown>;
      invoicePrefix?: string;
    } = {}
  ) {
    this.id = generateId('inv');
    this.number = options.invoiceNumber || generateInvoiceNumber(options.invoicePrefix || 'INV');
    this.customer = customer;
    this.branding = branding;

    // Process items
    this.items = items.map((item) => new InvoiceItem(item));
    this.items.forEach((item) => {
      Object.defineProperty(item, 'id', { writable: false });
    });

    // Calculate totals
    this.subtotal = this.items.reduce((sum, item) => sum + item.subtotal, 0);
    const itemDiscountTotal = this.items.reduce((sum, item) => sum + item.discount, 0);
    const subtotalAfterItemDiscounts = this.subtotal - itemDiscountTotal;

    // Tax
    this.tax = options.tax ?? { rate: 0, label: 'Tax', inclusive: false };
    this.taxAmount = calculateTax(subtotalAfterItemDiscounts, this.tax);

    // Discount
    this.discount = options.discount ?? null;
    this.discountAmount = this.discount
      ? calculateDiscount(subtotalAfterItemDiscounts, this.discount) + itemDiscountTotal
      : itemDiscountTotal;

    // Total
    this.total = Math.max(0, subtotalAfterItemDiscounts + this.taxAmount - (this.discountAmount - itemDiscountTotal));

    // Currency
    this.currency = options.currency ?? 'BDT';

    // Status
    this.status = 'pending';

    // Dates
    const now = new Date();
    this.issueDate = options.issueDate
      ? new Date(options.issueDate).toISOString()
      : now.toISOString();
    this.dueDate = options.dueDate
      ? new Date(options.dueDate).toISOString()
      : new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString();

    // Payment
    this.paymentLink = null;
    this.paymentMethod = options.paymentMethod ?? null;
    this.transactionId = null;

    // Extras
    this.notes = options.notes ?? null;
    this.terms = options.terms ?? null;
    this.template = options.template ?? 'default';
    this.metadata = options.metadata ?? {};

    // Timestamps
    this.createdAt = now.toISOString();
    this.updatedAt = now.toISOString();
  }

  /**
   * Check if this invoice is overdue
   */
  get isOverdue(): boolean {
    return this.status !== 'paid' && isOverdue(this.dueDate);
  }

  /**
   * Check if this invoice is paid
   */
  get isPaid(): boolean {
    return this.status === 'paid';
  }

  /**
   * Get the number of days until due (negative if overdue)
   */
  get daysUntilDue(): number {
    const due = new Date(this.dueDate);
    const now = new Date();
    const diff = due.getTime() - now.getTime();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  }

  /**
   * Mark the invoice as paid
   * @param transactionId - Payment transaction ID
   */
  markAsPaid(transactionId: string): void {
    this.status = 'paid';
    this.transactionId = transactionId;
    this.updatedAt = new Date().toISOString();
  }

  /**
   * Mark the invoice as overdue
   */
  markAsOverdue(): void {
    if (this.status !== 'paid' && this.status !== 'cancelled') {
      this.status = 'overdue';
      this.updatedAt = new Date().toISOString();
    }
  }

  /**
   * Cancel the invoice
   */
  cancel(): void {
    this.status = 'cancelled';
    this.updatedAt = new Date().toISOString();
  }

  /**
   * Set the payment link
   * @param link - Payment URL
   */
  setPaymentLink(link: string): void {
    this.paymentLink = link;
    this.updatedAt = new Date().toISOString();
  }

  /**
   * Convert to plain object for serialization
   */
  toJSON(): InvoiceData {
    return {
      id: this.id,
      number: this.number,
      customer: { ...this.customer },
      items: this.items.map((item) => item.toJSON()),
      subtotal: this.subtotal,
      tax: { ...this.tax },
      taxAmount: this.taxAmount,
      discount: this.discount ? { ...this.discount } : null,
      discountAmount: this.discountAmount,
      total: this.total,
      currency: this.currency,
      status: this.status,
      issueDate: this.issueDate,
      dueDate: this.dueDate,
      paymentLink: this.paymentLink,
      paymentMethod: this.paymentMethod,
      transactionId: this.transactionId,
      notes: this.notes,
      terms: this.terms,
      branding: { ...this.branding },
      template: this.template,
      metadata: { ...this.metadata },
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }

  /**
   * Create an Invoice from a plain object (InvoiceData)
   */
  static fromJSON(data: InvoiceData): Invoice {
    const invoice = Object.create(Invoice.prototype) as Invoice;

    invoice.id = data.id;
    invoice.number = data.number;
    invoice.customer = data.customer;
    invoice.items = data.items.map((item) => InvoiceItem.fromJSON(item));
    invoice.subtotal = data.subtotal;
    invoice.tax = data.tax;
    invoice.taxAmount = data.taxAmount;
    invoice.discount = data.discount;
    invoice.discountAmount = data.discountAmount;
    invoice.total = data.total;
    invoice.currency = data.currency;
    invoice.status = data.status;
    invoice.issueDate = data.issueDate;
    invoice.dueDate = data.dueDate;
    invoice.paymentLink = data.paymentLink;
    invoice.paymentMethod = data.paymentMethod;
    invoice.transactionId = data.transactionId;
    invoice.notes = data.notes;
    invoice.terms = data.terms;
    invoice.branding = data.branding;
    invoice.template = data.template;
    invoice.metadata = data.metadata;
    invoice.createdAt = data.createdAt;
    invoice.updatedAt = data.updatedAt;

    return invoice;
  }
}
