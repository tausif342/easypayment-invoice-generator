/**
 * @easypayment/invoice-generator - TypeScript type definitions
 */

/** Supported currencies */
export type Currency = 'BDT' | 'USD';

/** Invoice status */
export type InvoiceStatus = 'draft' | 'pending' | 'paid' | 'overdue' | 'cancelled' | 'refunded';

/** Payment methods supported by Easy Payment Gateway */
export type PaymentMethod = 'bkash' | 'nagad' | 'rocket' | 'card' | 'bank_transfer' | 'sslcommerz';

/** Template variants */
export type TemplateVariant = 'default' | 'professional' | 'minimal';

/** Recurring frequency */
export type RecurringFrequency = 'weekly' | 'monthly' | 'quarterly' | 'semi_annually' | 'annually';

/** Customer information */
export interface CustomerInfo {
  name: string;
  email: string;
  phone?: string;
  address?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
}

/** Invoice line item */
export interface InvoiceItemInput {
  description: string;
  quantity: number;
  unitPrice: number;
  taxRate?: number;
  discount?: number;
}

/** Invoice line item with computed fields */
export interface InvoiceItemOutput {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
  discount: number;
  subtotal: number;
  taxAmount: number;
  total: number;
}

/** Tax configuration */
export interface TaxConfig {
  /** Tax rate as percentage (e.g., 15 for 15%) */
  rate: number;
  /** Tax label (e.g., "VAT", "GST", "Sales Tax") */
  label?: string;
  /** Tax registration number to display on invoice */
  registrationNumber?: string;
  /** Whether tax is inclusive in item prices */
  inclusive?: boolean;
}

/** Discount configuration */
export interface DiscountConfig {
  /** Discount type: percentage or fixed amount */
  type: 'percentage' | 'fixed';
  /** Discount value (percentage number or fixed amount) */
  value: number;
  /** Reason/label for the discount */
  label?: string;
}

/** Branding configuration for PDF and HTML */
export interface BrandingConfig {
  /** Company/business name */
  businessName: string;
  /** Logo URL or base64 data URI */
  logo?: string;
  /** Primary brand color (hex, e.g., "#2563eb") */
  primaryColor?: string;
  /** Secondary/accent color (hex) */
  secondaryColor?: string;
  /** Font family for PDF */
  fontFamily?: string;
  /** Business address */
  address?: string;
  /** Business phone */
  phone?: string;
  /** Business email */
  email?: string;
  /** Business website */
  website?: string;
  /** Tax/VAT registration number */
  taxId?: string;
  /** Custom footer text */
  footerText?: string;
}

/** SMTP configuration for email sending */
export interface SMTPConfig {
  host: string;
  port: number;
  secure?: boolean;
  auth: {
    user: string;
    pass: string;
  };
  /** Default from address */
  from?: string;
  /** Default from name */
  fromName?: string;
}

/** Easy Payment Gateway configuration */
export interface EasyPaymentConfig {
  /** API base URL */
  baseUrl: string;
  /** API key / secret */
  apiKey: string;
  /** Merchant slug */
  merchantSlug: string;
}

/** Invoice generator configuration */
export interface InvoiceGeneratorConfig {
  /** Easy Payment Gateway configuration */
  payment: EasyPaymentConfig;
  /** SMTP configuration for sending invoices */
  smtp?: SMTPConfig;
  /** Branding configuration */
  branding: BrandingConfig;
  /** Default currency */
  currency?: Currency;
  /** Default tax configuration */
  defaultTax?: TaxConfig;
  /** Default template variant */
  defaultTemplate?: TemplateVariant;
  /** Timezone for date handling */
  timezone?: string;
  /** Invoice number prefix */
  invoicePrefix?: string;
  /** Path to custom templates directory */
  templatesDir?: string;
}

/** Create invoice input */
export interface CreateInvoiceInput {
  /** Customer information */
  customer: CustomerInfo;
  /** Invoice line items */
  items: InvoiceItemInput[];
  /** Tax configuration (overrides default) */
  tax?: TaxConfig;
  /** Discount configuration */
  discount?: DiscountConfig;
  /** Invoice currency */
  currency?: Currency;
  /** Invoice due date */
  dueDate?: Date | string;
  /** Invoice issue date (defaults to now) */
  issueDate?: Date | string;
  /** Custom invoice number (auto-generated if omitted) */
  invoiceNumber?: string;
  /** Notes to display on the invoice */
  notes?: string;
  /** Terms and conditions */
  terms?: string;
  /** Template variant to use */
  template?: TemplateVariant;
  /** Payment method preference */
  paymentMethod?: PaymentMethod;
  /** Custom metadata */
  metadata?: Record<string, unknown>;
}

/** Recurring invoice configuration */
export interface RecurringInvoiceConfig {
  /** Frequency of recurring invoices */
  frequency: RecurringFrequency;
  /** Start date for the first invoice */
  startDate: Date | string;
  /** End date for recurring schedule (optional = infinite) */
  endDate?: Date | string;
  /** Maximum number of invoices to generate */
  maxOccurrences?: number;
  /** Number of occurrences completed */
  occurrencesCompleted?: number;
  /** Whether the recurring schedule is active */
  active?: boolean;
}

/** Send invoice email options */
export interface SendInvoiceOptions {
  /** Recipient email (overrides customer email) */
  to?: string;
  /** CC recipients */
  cc?: string[];
  /** BCC recipients */
  bcc?: string[];
  /** Email subject (uses default if omitted) */
  subject?: string;
  /** Custom email body */
  body?: string;
  /** Whether to attach PDF */
  attachPDF?: boolean;
  /** Whether to include payment link */
  includePaymentLink?: boolean;
}

/** Payment verification result */
export interface PaymentVerificationResult {
  transactionId: string;
  status: 'successful' | 'pending' | 'failed' | 'cancelled';
  amount: number;
  currency: Currency;
  method: PaymentMethod;
  paidAt?: Date;
  customerName: string;
  customerEmail: string;
}

/** Invoice data structure */
export interface InvoiceData {
  id: string;
  number: string;
  customer: CustomerInfo;
  items: InvoiceItemOutput[];
  subtotal: number;
  tax: TaxConfig;
  taxAmount: number;
  discount: DiscountConfig | null;
  discountAmount: number;
  total: number;
  currency: Currency;
  status: InvoiceStatus;
  issueDate: string;
  dueDate: string;
  paymentLink: string | null;
  paymentMethod: PaymentMethod | null;
  transactionId: string | null;
  notes: string | null;
  terms: string | null;
  branding: BrandingConfig;
  template: TemplateVariant;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

/** List invoices filter options */
export interface ListInvoicesFilter {
  status?: InvoiceStatus;
  customerEmail?: string;
  customerName?: string;
  dateFrom?: string;
  dateTo?: string;
  minAmount?: number;
  maxAmount?: number;
  currency?: Currency;
  page?: number;
  limit?: number;
}

/** Paginated list result */
export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
