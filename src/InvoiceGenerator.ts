/**
 * @easypayment/invoice-generator - Main InvoiceGenerator Class
 *
 * The primary entry point for creating, managing, and sending invoices
 * through the Easy Payment Gateway ecosystem.
 */

import path from 'path';
import fs from 'fs';
import ejs from 'ejs';

import type {
  CreateInvoiceInput,
  Currency,
  InvoiceData,
  InvoiceGeneratorConfig,
  InvoiceStatus,
  ListInvoicesFilter,
  PaginatedResult,
  PaymentMethod,
  RecurringInvoiceConfig,
  SendInvoiceOptions,
  TemplateVariant,
} from './types';

import { Invoice } from './models/Invoice';
import { EasyPaymentClient } from './api/client';
import { PDFService, type PDFOptions } from './services/PDFService';
import { EmailService } from './services/EmailService';
import { PaymentLinkService } from './services/PaymentLinkService';
import {
  formatCurrency,
  formatDate,
  isOverdue,
  getNextRecurringDate,
  isValidEmail,
} from './utils';

/** Recurring invoice schedule entry */
interface RecurringSchedule {
  invoiceId: string;
  config: RecurringInvoiceConfig;
  input: CreateInvoiceInput;
  nextDate: Date;
  lastGeneratedAt: string | null;
}

/**
 * InvoiceGenerator is the main class for creating, managing, and sending
 * invoices through the Easy Payment Gateway.
 *
 * Features:
 * - Create invoices with line items, tax, and discounts
 * - Generate PDF invoices with custom branding
 * - Send invoices via email with PDF attachments
 * - Auto-generate payment links from Easy Payment Gateway
 * - Track invoice status and verify payments
 * - Schedule recurring invoices
 * - Three pre-built HTML/PDF templates
 * - Support for BDT and USD currencies
 */
export class InvoiceGenerator {
  private readonly config: InvoiceGeneratorConfig;
  private readonly apiClient: EasyPaymentClient;
  private readonly pdfService: PDFService;
  private readonly emailService: EmailService;
  private readonly paymentService: PaymentLinkService;

  /** In-memory invoice store */
  private invoices: Map<string, Invoice> = new Map();

  /** Recurring invoice schedules */
  private recurringSchedules: Map<string, RecurringSchedule> = new Map();

  /** Recurring invoice timers */
  private recurringTimers: Map<string, NodeJS.Timeout> = new Map();

  constructor(config: InvoiceGeneratorConfig) {
    this.config = config;

    // Initialize API client
    this.apiClient = new EasyPaymentClient(config.payment);

    // Initialize services
    this.pdfService = new PDFService();
    this.emailService = new EmailService();
    this.paymentService = new PaymentLinkService(this.apiClient);

    // Configure SMTP if provided
    if (config.smtp) {
      this.emailService.configure(config.smtp);
    }
  }

  // ─── Invoice CRUD ─────────────────────────────────────────────────────

  /**
   * Create a new invoice
   * @param input - Invoice creation input
   * @returns Created invoice data
   */
  async createInvoice(input: CreateInvoiceInput): Promise<InvoiceData> {
    // Validate input
    this.validateCreateInput(input);

    // Create invoice instance
    const invoice = new Invoice(
      input.customer,
      input.items,
      this.config.branding,
      {
        tax: input.tax ?? this.config.defaultTax,
        discount: input.discount,
        currency: input.currency ?? this.config.currency,
        dueDate: input.dueDate,
        issueDate: input.issueDate,
        invoiceNumber: input.invoiceNumber,
        notes: input.notes,
        terms: input.terms,
        template: input.template ?? this.config.defaultTemplate,
        paymentMethod: input.paymentMethod,
        metadata: input.metadata,
        invoicePrefix: this.config.invoicePrefix,
      }
    );

    // Generate payment link
    try {
      const paymentResult = await this.paymentService.generatePaymentLink(
        invoice.toJSON(),
        input.paymentMethod
      );
      if (paymentResult.success) {
        invoice.setPaymentLink(paymentResult.paymentUrl);
      }
    } catch {
      // Payment link generation is optional - continue without it
    }

    // Store invoice
    this.invoices.set(invoice.id, invoice);

    return invoice.toJSON();
  }

  /**
   * Get an invoice by ID
   * @param id - Invoice ID
   * @returns Invoice data or null
   */
  getInvoice(id: string): InvoiceData | null {
    const invoice = this.invoices.get(id);
    if (!invoice) return null;

    // Auto-detect overdue status
    if (invoice.isOverdue && invoice.status !== 'paid') {
      invoice.markAsOverdue();
    }

    return invoice.toJSON();
  }

  /**
   * List invoices with optional filters
   * @param filter - Filter options
   * @returns Paginated list of invoices
   */
  listInvoices(filter: ListInvoicesFilter = {}): PaginatedResult<InvoiceData> {
    let results = Array.from(this.invoices.values());

    // Apply filters
    if (filter.status) {
      results = results.filter((inv) => inv.status === filter.status);
    }
    if (filter.customerEmail) {
      results = results.filter((inv) => inv.customer.email === filter.customerEmail);
    }
    if (filter.customerName) {
      results = results.filter((inv) =>
        inv.customer.name.toLowerCase().includes(filter.customerName!.toLowerCase())
      );
    }
    if (filter.dateFrom) {
      const from = new Date(filter.dateFrom);
      results = results.filter((inv) => new Date(inv.issueDate) >= from);
    }
    if (filter.dateTo) {
      const to = new Date(filter.dateTo);
      results = results.filter((inv) => new Date(inv.issueDate) <= to);
    }
    if (filter.minAmount !== undefined) {
      results = results.filter((inv) => inv.total >= filter.minAmount!);
    }
    if (filter.maxAmount !== undefined) {
      results = results.filter((inv) => inv.total <= filter.maxAmount!);
    }
    if (filter.currency) {
      results = results.filter((inv) => inv.currency === filter.currency);
    }

    // Sort by creation date (newest first)
    results.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    // Pagination
    const page = filter.page ?? 1;
    const limit = filter.limit ?? 20;
    const total = results.length;
    const totalPages = Math.ceil(total / limit);
    const start = (page - 1) * limit;
    const paginatedResults = results.slice(start, start + limit);

    return {
      data: paginatedResults.map((inv) => {
        if (inv.isOverdue && inv.status !== 'paid') {
          inv.markAsOverdue();
        }
        return inv.toJSON();
      }),
      total,
      page,
      limit,
      totalPages,
    };
  }

  /**
   * Mark an invoice as paid
   * @param id - Invoice ID
   * @param transactionId - Payment transaction ID
   * @returns Updated invoice data or null
   */
  async markAsPaid(id: string, transactionId: string): Promise<InvoiceData | null> {
    const invoice = this.invoices.get(id);
    if (!invoice) return null;

    // Verify payment with Easy Payment
    try {
      const verification = await this.paymentService.verifyPayment(transactionId);
      if (verification && verification.status === 'successful') {
        invoice.markAsPaid(transactionId);
        return invoice.toJSON();
      }
    } catch {
      // If verification fails, still mark as paid with the provided transaction ID
      // This allows manual payment recording
      invoice.markAsPaid(transactionId);
      return invoice.toJSON();
    }

    return null;
  }

  // ─── PDF Generation ───────────────────────────────────────────────────

  /**
   * Generate a PDF for an invoice
   * @param id - Invoice ID
   * @param options - PDF generation options
   * @returns PDF buffer
   */
  async generatePDF(id: string, options?: PDFOptions): Promise<Buffer> {
    const invoice = this.invoices.get(id);
    if (!invoice) {
      throw new InvoiceGeneratorError('Invoice not found', 'INVOICE_NOT_FOUND');
    }

    if (options) {
      // Create a new PDFService with the provided options
      const pdfService = new PDFService(options);
      return pdfService.generatePDF(invoice.toJSON());
    }

    return this.pdfService.generatePDF(invoice.toJSON());
  }

  // ─── Email Sending ────────────────────────────────────────────────────

  /**
   * Send an invoice via email
   * @param id - Invoice ID
   * @param options - Email sending options
   * @returns Email sending result
   */
  async sendInvoice(id: string, options: SendInvoiceOptions = {}): Promise<{
    messageId: string;
    accepted: string[];
    rejected: string[];
  }> {
    const invoice = this.invoices.get(id);
    if (!invoice) {
      throw new InvoiceGeneratorError('Invoice not found', 'INVOICE_NOT_FOUND');
    }

    if (!this.emailService.isConfigured) {
      throw new InvoiceGeneratorError(
        'SMTP is not configured. Provide smtp config in constructor or call configureSMTP().',
        'SMTP_NOT_CONFIGURED'
      );
    }

    const invoiceData = invoice.toJSON();

    // Generate PDF for attachment
    let pdfBuffer: Buffer | undefined;
    if (options.attachPDF !== false) {
      pdfBuffer = await this.pdfService.generatePDF(invoiceData);
    }

    return this.emailService.sendInvoice(invoiceData, options, pdfBuffer);
  }

  // ─── HTML Rendering ───────────────────────────────────────────────────

  /**
   * Render an invoice as HTML using a template
   * @param id - Invoice ID
   * @param template - Template variant (overrides invoice template)
   * @returns Rendered HTML string
   */
  async renderHTML(id: string, template?: TemplateVariant): Promise<string> {
    const invoice = this.invoices.get(id);
    if (!invoice) {
      throw new InvoiceGeneratorError('Invoice not found', 'INVOICE_NOT_FOUND');
    }

    const invoiceData = invoice.toJSON();
    const templateVariant = template || invoiceData.template;

    return this.renderTemplate(invoiceData, templateVariant);
  }

  // ─── Payment Links ────────────────────────────────────────────────────

  /**
   * Generate a payment link for an existing invoice
   * @param id - Invoice ID
   * @param method - Payment method
   * @returns Payment link result
   */
  async generatePaymentLink(id: string, method?: PaymentMethod): Promise<{
    transactionId: string;
    paymentUrl: string;
    success: boolean;
  }> {
    const invoice = this.invoices.get(id);
    if (!invoice) {
      throw new InvoiceGeneratorError('Invoice not found', 'INVOICE_NOT_FOUND');
    }

    const result = await this.paymentService.generatePaymentLink(
      invoice.toJSON(),
      method
    );

    if (result.success) {
      invoice.setPaymentLink(result.paymentUrl);
    }

    return result;
  }

  /**
   * Verify payment for an invoice
   * @param id - Invoice ID
   * @returns Payment verification result or null
   */
  async verifyPayment(id: string): Promise<{
    transactionId: string;
    status: string;
    amount: number;
    currency: string;
    method: string;
  } | null> {
    const invoice = this.invoices.get(id);
    if (!invoice) {
      throw new InvoiceGeneratorError('Invoice not found', 'INVOICE_NOT_FOUND');
    }

    if (!invoice.transactionId) {
      return null;
    }

    const verification = await this.paymentService.verifyPayment(invoice.transactionId);

    // Auto-update status if payment is successful
    if (verification && verification.status === 'successful' && invoice.status !== 'paid') {
      invoice.markAsPaid(verification.transactionId);
    }

    return verification ? {
      transactionId: verification.transactionId,
      status: verification.status,
      amount: verification.amount,
      currency: verification.currency,
      method: verification.method,
    } : null;
  }

  // ─── Recurring Invoices ───────────────────────────────────────────────

  /**
   * Schedule a recurring invoice
   * @param input - Invoice creation input (template for recurring invoices)
   * @param recurringConfig - Recurring schedule configuration
   * @returns Schedule ID
   */
  scheduleRecurring(
    input: CreateInvoiceInput,
    recurringConfig: RecurringInvoiceConfig
  ): string {
    const scheduleId = `recur_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

    const startDate = typeof recurringConfig.startDate === 'string'
      ? new Date(recurringConfig.startDate)
      : recurringConfig.startDate;

    const schedule: RecurringSchedule = {
      invoiceId: scheduleId,
      config: {
        ...recurringConfig,
        occurrencesCompleted: 0,
        active: true,
      },
      input,
      nextDate: startDate,
      lastGeneratedAt: null,
    };

    this.recurringSchedules.set(scheduleId, schedule);

    // Set up the recurring timer
    this.setupRecurringTimer(scheduleId);

    return scheduleId;
  }

  /**
   * Cancel a recurring invoice schedule
   * @param scheduleId - Schedule ID to cancel
   */
  cancelRecurring(scheduleId: string): void {
    const schedule = this.recurringSchedules.get(scheduleId);
    if (schedule) {
      schedule.config.active = false;
    }

    const timer = this.recurringTimers.get(scheduleId);
    if (timer) {
      clearInterval(timer);
      this.recurringTimers.delete(scheduleId);
    }
  }

  /**
   * Get all active recurring schedules
   * @returns Array of recurring schedule info
   */
  getRecurringSchedules(): Array<{
    id: string;
    frequency: string;
    nextDate: string;
    occurrencesCompleted: number;
    active: boolean;
  }> {
    return Array.from(this.recurringSchedules.entries()).map(([id, schedule]) => ({
      id,
      frequency: schedule.config.frequency,
      nextDate: schedule.nextDate.toISOString(),
      occurrencesCompleted: schedule.config.occurrencesCompleted ?? 0,
      active: schedule.config.active ?? false,
    }));
  }

  /**
   * Process a recurring invoice immediately (for testing/manual trigger)
   * @param scheduleId - Schedule ID to process
   * @returns Created invoice data
   */
  async processRecurring(scheduleId: string): Promise<InvoiceData> {
    const schedule = this.recurringSchedules.get(scheduleId);
    if (!schedule) {
      throw new InvoiceGeneratorError('Recurring schedule not found', 'SCHEDULE_NOT_FOUND');
    }

    const invoice = await this.createInvoice(schedule.input);

    schedule.config.occurrencesCompleted = (schedule.config.occurrencesCompleted ?? 0) + 1;
    schedule.lastGeneratedAt = new Date().toISOString();
    schedule.nextDate = getNextRecurringDate(schedule.nextDate, schedule.config.frequency);

    // Check max occurrences
    if (schedule.config.maxOccurrences && schedule.config.occurrencesCompleted >= schedule.config.maxOccurrences) {
      schedule.config.active = false;
    }

    // Check end date
    if (schedule.config.endDate && schedule.nextDate > new Date(schedule.config.endDate)) {
      schedule.config.active = false;
    }

    return invoice;
  }

  // ─── SMTP Configuration ───────────────────────────────────────────────

  /**
   * Configure or update SMTP settings
   * @param config - SMTP configuration
   */
  configureSMTP(config: import('./types').SMTPConfig): void {
    this.emailService.configure(config);
  }

  /**
   * Verify SMTP connection
   * @returns True if connection is successful
   */
  async verifySMTP(): Promise<boolean> {
    return this.emailService.verify();
  }

  // ─── Utility Accessors ────────────────────────────────────────────────

  /**
   * Get the total count of invoices
   */
  get invoiceCount(): number {
    return this.invoices.size;
  }

  /**
   * Get invoices by status
   */
  getInvoicesByStatus(status: InvoiceStatus): InvoiceData[] {
    return Array.from(this.invoices.values())
      .filter((inv) => inv.status === status)
      .map((inv) => inv.toJSON());
  }

  /**
   * Get the Easy Payment API client for direct API access
   */
  get api(): EasyPaymentClient {
    return this.apiClient;
  }

  // ─── Private Methods ──────────────────────────────────────────────────

  /**
   * Validate invoice creation input
   */
  private validateCreateInput(input: CreateInvoiceInput): void {
    if (!input.customer) {
      throw new InvoiceGeneratorError('Customer information is required', 'MISSING_CUSTOMER');
    }
    if (!input.customer.name || input.customer.name.trim().length === 0) {
      throw new InvoiceGeneratorError('Customer name is required', 'MISSING_CUSTOMER_NAME');
    }
    if (!input.customer.email || !isValidEmail(input.customer.email)) {
      throw new InvoiceGeneratorError('Valid customer email is required', 'INVALID_CUSTOMER_EMAIL');
    }
    if (!input.items || input.items.length === 0) {
      throw new InvoiceGeneratorError('At least one invoice item is required', 'MISSING_ITEMS');
    }
    for (const item of input.items) {
      if (!item.description || item.description.trim().length === 0) {
        throw new InvoiceGeneratorError('Item description is required', 'MISSING_ITEM_DESCRIPTION');
      }
      if (item.quantity <= 0) {
        throw new InvoiceGeneratorError('Item quantity must be positive', 'INVALID_ITEM_QUANTITY');
      }
      if (item.unitPrice < 0) {
        throw new InvoiceGeneratorError('Item unit price cannot be negative', 'INVALID_ITEM_PRICE');
      }
    }
  }

  /**
   * Render an invoice template using EJS
   */
  private async renderTemplate(invoice: InvoiceData, variant: TemplateVariant): Promise<string> {
    // Check custom templates directory first
    if (this.config.templatesDir) {
      const customPath = path.join(this.config.templatesDir, `${variant}.html`);
      if (fs.existsSync(customPath)) {
        const templateString = fs.readFileSync(customPath, 'utf-8');
        return ejs.render(templateString, {
          invoice,
          branding: invoice.branding,
          formatCurrency,
          formatDate,
        });
      }
    }

    // Fall back to built-in templates
    const templatePath = path.join(__dirname, 'templates', `${variant}.html`);

    if (!fs.existsSync(templatePath)) {
      // If the template file doesn't exist (e.g., in dev before build),
      // fall back to default template
      const defaultPath = path.join(__dirname, 'templates', 'default.html');
      if (fs.existsSync(defaultPath)) {
        const templateString = fs.readFileSync(defaultPath, 'utf-8');
        return ejs.render(templateString, {
          invoice,
          branding: invoice.branding,
          formatCurrency,
          formatDate,
        });
      }

      throw new InvoiceGeneratorError(
        `Template '${variant}' not found`,
        'TEMPLATE_NOT_FOUND'
      );
    }

    const templateString = fs.readFileSync(templatePath, 'utf-8');
    return ejs.render(templateString, {
      invoice,
      branding: invoice.branding,
      formatCurrency,
      formatDate,
    });
  }

  /**
   * Set up a timer for recurring invoice generation
   */
  private setupRecurringTimer(scheduleId: string): void {
    const schedule = this.recurringSchedules.get(scheduleId);
    if (!schedule || !schedule.config.active) return;

    // Check every hour if it's time to generate
    const timer = setInterval(async () => {
      const sched = this.recurringSchedules.get(scheduleId);
      if (!sched || !sched.config.active) {
        clearInterval(timer);
        this.recurringTimers.delete(scheduleId);
        return;
      }

      const now = new Date();
      if (now >= sched.nextDate) {
        try {
          await this.processRecurring(scheduleId);
        } catch {
          // Log error but don't stop the schedule
        }
      }
    }, 60 * 60 * 1000); // Check every hour

    this.recurringTimers.set(scheduleId, timer);
  }

  /**
   * Clean up all recurring timers
   */
  destroy(): void {
    for (const timer of this.recurringTimers.values()) {
      clearInterval(timer);
    }
    this.recurringTimers.clear();
    this.recurringSchedules.clear();
  }
}

/**
 * Custom error class for InvoiceGenerator errors
 */
export class InvoiceGeneratorError extends Error {
  public readonly code: string;

  constructor(message: string, code: string) {
    super(message);
    this.name = 'InvoiceGeneratorError';
    this.code = code;
  }
}
