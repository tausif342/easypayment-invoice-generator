# @easypayment/invoice-generator

<p align="center">
  <strong>Production-ready invoice generator for Easy Payment Gateway</strong>
</p>

<p align="center">
  <a href="#installation">Installation</a> •
  <a href="#quick-start">Quick Start</a> •
  <a href="#api-reference">API Reference</a> •
  <a href="#templates">Templates</a> •
  <a href="#recurring-invoices">Recurring</a> •
  <a href="#email-setup">Email</a>
</p>

---

## Features

- 📄 **PDF Generation** — Professional PDF invoices with custom branding (logo, colors, fonts)
- 🎨 **3 Pre-built Templates** — Default, Professional, and Minimal HTML/PDF templates
- 📧 **Email Sending** — Send invoices via SMTP with PDF attachments and payment links
- 🔗 **Payment Links** — Auto-generate payment links from Easy Payment Gateway
- 🔄 **Recurring Invoices** — Schedule weekly, monthly, quarterly, or annual invoices
- 💰 **Multi-Currency** — Support for BDT (৳) and USD ($)
- 🧮 **Tax & Discount** — Flexible tax rates (inclusive/exclusive) and percentage/fixed discounts
- ✅ **Payment Verification** — Verify payments through Easy Payment Gateway API
- 🎯 **TypeScript** — Full TypeScript support with comprehensive type definitions
- 🖨️ **Print-Ready** — All templates include print-optimized CSS

## Installation

```bash
npm install @easypayment/invoice-generator
```

### Peer Dependencies

The package relies on the following dependencies which are installed automatically:

```bash
npm install pdfkit nodemailer ejs
```

## Quick Start

```typescript
import { InvoiceGenerator } from '@easypayment/invoice-generator';

// Initialize
const generator = new InvoiceGenerator({
  payment: {
    baseUrl: 'https://api.easypayment.com',
    apiKey: 'your-api-key',
    merchantSlug: 'your-merchant-slug',
  },
  branding: {
    businessName: 'Your Business Name',
    primaryColor: '#16a34a',
    email: 'billing@yourbusiness.com',
  },
  currency: 'BDT',
  defaultTax: { rate: 15, label: 'VAT', inclusive: false },
});

// Create an invoice
const invoice = await generator.createInvoice({
  customer: {
    name: 'Rahim Ahmed',
    email: 'rahim@example.com',
    phone: '+880 1712-345678',
    address: '456 Client Street, Gulshan, Dhaka',
  },
  items: [
    { description: 'Web Development', quantity: 1, unitPrice: 50000, taxRate: 15 },
    { description: 'UI/UX Design', quantity: 2, unitPrice: 15000, taxRate: 15 },
  ],
  discount: { type: 'percentage', value: 10, label: 'Loyalty Discount' },
  currency: 'BDT',
  dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
  notes: 'Payment is due within 30 days.',
});

console.log(`Invoice #${invoice.number} - ৳${invoice.total}`);
```

## API Reference

### `InvoiceGenerator`

The main class that provides all invoice operations.

#### Constructor

```typescript
new InvoiceGenerator(config: InvoiceGeneratorConfig)
```

| Parameter | Type | Description |
|-----------|------|-------------|
| `config.payment` | `EasyPaymentConfig` | Easy Payment Gateway API configuration |
| `config.branding` | `BrandingConfig` | Business branding for invoices |
| `config.smtp` | `SMTPConfig?` | SMTP configuration for email |
| `config.currency` | `Currency?` | Default currency (`'BDT'` or `'USD'`) |
| `config.defaultTax` | `TaxConfig?` | Default tax configuration |
| `config.defaultTemplate` | `TemplateVariant?` | Default template (`'default'`, `'professional'`, `'minimal'`) |
| `config.invoicePrefix` | `string?` | Invoice number prefix |
| `config.templatesDir` | `string?` | Custom templates directory path |

---

### `createInvoice(input)`

Create a new invoice with line items, tax, and discount.

```typescript
const invoice = await generator.createInvoice({
  customer: {
    name: 'Customer Name',
    email: 'customer@example.com',
    phone: '+880 1712-345678',     // optional
    address: '123 Street',          // optional
    city: 'Dhaka',                  // optional
    state: 'Dhaka Division',        // optional
    postalCode: '1207',             // optional
    country: 'Bangladesh',          // optional
  },
  items: [
    {
      description: 'Service Name',
      quantity: 1,
      unitPrice: 10000,
      taxRate: 15,       // optional, defaults to 0
      discount: 500,     // optional, fixed amount per item
    },
  ],
  tax: {                    // optional, overrides defaultTax
    rate: 15,
    label: 'VAT',
    inclusive: false,
    registrationNumber: 'BIN-123456789',
  },
  discount: {               // optional
    type: 'percentage',     // 'percentage' or 'fixed'
    value: 10,
    label: 'Loyalty Discount',
  },
  currency: 'BDT',          // optional, defaults to config.currency
  dueDate: new Date('2024-12-31'),  // optional, defaults to 30 days
  issueDate: new Date(),    // optional, defaults to now
  invoiceNumber: 'INV-001', // optional, auto-generated if omitted
  notes: 'Payment notes',   // optional
  terms: 'Terms text',      // optional
  template: 'professional', // optional, defaults to config.defaultTemplate
  paymentMethod: 'bkash',   // optional
  metadata: { ref: 'ABC' }, // optional custom metadata
});
```

**Returns:** `Promise<InvoiceData>`

---

### `getInvoice(id)`

Retrieve an invoice by its ID.

```typescript
const invoice = generator.getInvoice('inv_abc123');
```

**Returns:** `InvoiceData | null`

---

### `listInvoices(filter?)`

List invoices with optional filters and pagination.

```typescript
const result = generator.listInvoices({
  status: 'pending',
  customerEmail: 'rahim@example.com',
  dateFrom: '2024-01-01',
  dateTo: '2024-12-31',
  minAmount: 1000,
  maxAmount: 100000,
  currency: 'BDT',
  page: 1,
  limit: 20,
});

console.log(`Found ${result.total} invoices`);
result.data.forEach(inv => console.log(inv.number, inv.total));
```

**Returns:** `PaginatedResult<InvoiceData>`

---

### `markAsPaid(id, transactionId)`

Mark an invoice as paid. Verifies the payment through Easy Payment Gateway.

```typescript
const paidInvoice = await generator.markAsPaid('inv_abc123', 'TRX-789xyz');
```

**Returns:** `Promise<InvoiceData | null>`

---

### `generatePDF(id, options?)`

Generate a PDF buffer for an invoice.

```typescript
const pdfBuffer = await generator.generatePDF('inv_abc123', {
  pageSize: 'A4',
  margins: { top: 50, bottom: 50, left: 50, right: 50 },
  pageNumbers: true,
});

// Save to file
fs.writeFileSync('invoice.pdf', pdfBuffer);
```

**Returns:** `Promise<Buffer>`

---

### `sendInvoice(id, options?)`

Send an invoice via email with optional PDF attachment.

```typescript
const result = await generator.sendInvoice('inv_abc123', {
  to: 'customer@example.com',         // optional, uses customer email
  cc: ['manager@company.com'],        // optional
  bcc: ['archive@company.com'],       // optional
  subject: 'Your Invoice #INV-001',   // optional, auto-generated
  body: '<p>Custom HTML body</p>',    // optional, auto-generated
  attachPDF: true,                     // default: true
  includePaymentLink: true,            // default: true
});
```

**Returns:** `Promise<{ messageId: string; accepted: string[]; rejected: string[] }>`

---

### `renderHTML(id, template?)`

Render an invoice as HTML using a template.

```typescript
const html = await generator.renderHTML('inv_abc123', 'professional');
// Use in web view or email
```

**Returns:** `Promise<string>`

---

### `generatePaymentLink(id, method?)`

Generate a payment link for an existing invoice.

```typescript
const result = await generator.generatePaymentLink('inv_abc123', 'bkash');
console.log(result.paymentUrl);
```

**Returns:** `Promise<{ transactionId: string; paymentUrl: string; success: boolean }>`

---

### `verifyPayment(id)`

Verify the payment status of an invoice through Easy Payment Gateway.

```typescript
const verification = await generator.verifyPayment('inv_abc123');
if (verification?.status === 'successful') {
  console.log('Payment confirmed!');
}
```

**Returns:** `Promise<PaymentVerificationResult | null>`

---

## Templates

Three pre-built templates are included:

### Default Template
A colorful, modern invoice with a full-color header, alternating row backgrounds, and prominent payment buttons. Great for most businesses.

```typescript
template: 'default'  // primaryColor: '#16a34a'
```

### Professional Template
A corporate-style invoice with accent lines, serif typography, and a clean two-column layout. Ideal for consulting firms and agencies.

```typescript
template: 'professional'  // primaryColor: '#1e40af'
```

### Minimal Template
A clean, whitespace-heavy invoice with subtle borders and right-aligned totals. Perfect for freelancers and startups.

```typescript
template: 'minimal'  // primaryColor: '#333333'
```

### Custom Templates

Create your own templates using EJS:

```typescript
const generator = new InvoiceGenerator({
  // ... config
  templatesDir: './my-templates',
});
```

Place template files as `default.html`, `professional.html`, or `minimal.html` in your directory.

**Available EJS variables:**
- `invoice` — Full invoice data object
- `branding` — Branding configuration
- `formatCurrency(amount, currency)` — Format currency
- `formatDate(date, format)` — Format dates (`'short'`, `'long'`, `'iso'`)

**Example template:**
```html
<h1><%= branding.businessName %></h1>
<p>Invoice #<%= invoice.number %></p>
<p>Total: <%= formatCurrency(invoice.total, invoice.currency) %></p>
<% invoice.items.forEach(function(item) { %>
  <div><%= item.description %> - <%= formatCurrency(item.total, invoice.currency) %></div>
<% }); %>
```

---

## Email Setup

### Gmail

```typescript
smtp: {
  host: 'smtp.gmail.com',
  port: 587,
  secure: false,
  auth: {
    user: 'your-email@gmail.com',
    pass: 'your-app-password',  // Use App Password, not your real password
  },
  from: 'billing@yourbusiness.com',
  fromName: 'Your Business',
}
```

### SendGrid

```typescript
smtp: {
  host: 'smtp.sendgrid.net',
  port: 587,
  secure: false,
  auth: {
    user: 'apikey',
    pass: 'your-sendgrid-api-key',
  },
  from: 'billing@yourbusiness.com',
}
```

### Mailgun

```typescript
smtp: {
  host: 'smtp.mailgun.org',
  port: 587,
  secure: false,
  auth: {
    user: 'postmaster@your-domain.mailgun.org',
    pass: 'your-mailgun-password',
  },
}
```

### Custom SMTP

```typescript
smtp: {
  host: 'mail.yourbusiness.com',
  port: 465,
  secure: true,
  auth: {
    user: 'invoices@yourbusiness.com',
    pass: 'your-password',
  },
  from: 'invoices@yourbusiness.com',
  fromName: 'Your Business Billing',
}
```

### Verify SMTP Connection

```typescript
const isValid = await generator.verifySMTP();
console.log(isValid ? 'SMTP connected!' : 'SMTP connection failed');
```

---

## Recurring Invoices

Schedule invoices to be generated automatically at specified intervals.

### Supported Frequencies

| Frequency | Description |
|-----------|-------------|
| `weekly` | Every week |
| `monthly` | Every month |
| `quarterly` | Every 3 months |
| `semi_annually` | Every 6 months |
| `annually` | Every year |

### Create a Recurring Schedule

```typescript
const scheduleId = generator.scheduleRecurring(
  {
    customer: { name: 'Client Corp', email: 'billing@client.com' },
    items: [
      { description: 'Monthly Hosting', quantity: 1, unitPrice: 3500 },
      { description: 'Support Retainer', quantity: 1, unitPrice: 2000 },
    ],
    currency: 'BDT',
    template: 'professional',
  },
  {
    frequency: 'monthly',
    startDate: new Date('2024-02-01'),
    maxOccurrences: 12,  // Optional: stop after 12 invoices
    active: true,
  }
);
```

### With End Date

```typescript
const scheduleId = generator.scheduleRecurring(input, {
  frequency: 'quarterly',
  startDate: new Date('2024-01-01'),
  endDate: new Date('2024-12-31'),
  active: true,
});
```

### View Active Schedules

```typescript
const schedules = generator.getRecurringSchedules();
schedules.forEach(s => {
  console.log(`${s.id}: ${s.frequency}, next: ${s.nextDate}, completed: ${s.occurrencesCompleted}`);
});
```

### Cancel a Schedule

```typescript
generator.cancelRecurring(scheduleId);
```

### Manual Processing (Testing)

```typescript
const invoice = await generator.processRecurring(scheduleId);
console.log(`Generated: ${invoice.number}`);
```

---

## Currency Support

### BDT (Bangladeshi Taka)

```typescript
const invoice = await generator.createInvoice({
  currency: 'BDT',
  items: [{ description: 'Service', quantity: 1, unitPrice: 5000 }],
  // ... other options
});
// Formatted: ৳5,000.00
```

### USD (US Dollar)

```typescript
const invoice = await generator.createInvoice({
  currency: 'USD',
  items: [{ description: 'Service', quantity: 1, unitPrice: 50 }],
  // ... other options
});
// Formatted: $50.00
```

### Currency Formatting Utility

```typescript
import { formatCurrency } from '@easypayment/invoice-generator';

formatCurrency(5000, 'BDT');         // ৳5,000.00
formatCurrency(5000, 'USD');         // $5,000.00
formatCurrency(5000, 'BDT', true);   // ৳5,000.00 BDT
```

---

## Tax & Discount

### Tax Configuration

```typescript
// Exclusive tax (added on top of subtotal)
tax: { rate: 15, label: 'VAT', inclusive: false }

// Inclusive tax (already included in prices)
tax: { rate: 15, label: 'GST', inclusive: true }

// With registration number
tax: { rate: 15, label: 'VAT', inclusive: false, registrationNumber: 'BIN-123456789' }

// Per-item tax rate
items: [
  { description: 'Service A', quantity: 1, unitPrice: 1000, taxRate: 15 },
  { description: 'Service B', quantity: 1, unitPrice: 800, taxRate: 0 },  // Tax exempt
]
```

### Discount Configuration

```typescript
// Percentage discount
discount: { type: 'percentage', value: 10, label: 'Loyalty Discount' }

// Fixed amount discount
discount: { type: 'fixed', value: 500, label: 'Early Bird Discount' }

// Per-item discount
items: [
  { description: 'Service', quantity: 1, unitPrice: 1000, discount: 100 },
]
```

---

## Payment Methods

The following payment methods are supported through Easy Payment Gateway:

| Method | Value | Description |
|--------|-------|-------------|
| bKash | `bkash` | bKash mobile banking |
| Nagad | `nagad` | Nagad mobile financial service |
| Rocket | `rocket` | Dutch Bangla Rocket |
| Card | `card` | Credit/Debit card |
| Bank Transfer | `bank_transfer` | Direct bank transfer |
| SSLCommerz | `sslcommerz` | SSLCommerz payment gateway |

---

## Easy Payment API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/pay/create` | POST | Create a payment |
| `/api/pay/verify/{trxId}` | GET | Verify a payment |
| `/api/merchant/transactions` | POST | Get merchant transactions |

---

## Utility Functions

```typescript
import {
  formatCurrency,
  generateInvoiceNumber,
  calculateTax,
  calculateDiscount,
  formatDate,
  isOverdue,
  getNextRecurringDate,
  isValidEmail,
} from '@easypayment/invoice-generator';

// Currency formatting
formatCurrency(5000.5, 'BDT');  // ৳5,000.50

// Invoice number generation
generateInvoiceNumber('INV');   // INV-2401-3847

// Tax calculation
calculateTax(10000, { rate: 15, inclusive: false });  // 1500
calculateTax(11500, { rate: 15, inclusive: true });    // 1500

// Discount calculation
calculateDiscount(10000, { type: 'percentage', value: 10 });  // 1000
calculateDiscount(10000, { type: 'fixed', value: 500 });      // 500

// Date formatting
formatDate(new Date(), 'short');  // Jan 15, 2024
formatDate(new Date(), 'long');   // January 15, 2024

// Overdue check
isOverdue('2024-01-01');  // true (if past date)

// Next recurring date
getNextRecurringDate(new Date('2024-01-15'), 'monthly');  // 2024-02-15

// Email validation
isValidEmail('test@example.com');  // true
```

---

## TypeScript Types

All types are exported for use in your project:

```typescript
import type {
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
} from '@easypayment/invoice-generator';
```

---

## Examples

See the `examples/` directory for complete examples:

- **[basic-usage.ts](./examples/basic-usage.ts)** — Create invoice, generate PDF, render HTML, send email
- **[recurring-invoice.ts](./examples/recurring-invoice.ts)** — Schedule and manage recurring invoices

---

## License

MIT © [Easy Payment](https://github.com/easypayment)
