/**
 * @easypayment/invoice-generator - Utility functions
 */

import type { Currency, DiscountConfig, InvoiceItemInput, InvoiceItemOutput, TaxConfig } from './types';

/** Currency symbols and formatting */
const CURRENCY_CONFIG: Record<Currency, { symbol: string; code: string; decimalPlaces: number; thousandSeparator: string; decimalSeparator: string }> = {
  BDT: { symbol: '৳', code: 'BDT', decimalPlaces: 2, thousandSeparator: ',', decimalSeparator: '.' },
  USD: { symbol: '$', code: 'USD', decimalPlaces: 2, thousandSeparator: ',', decimalSeparator: '.' },
};

/**
 * Format a number as currency string
 * @param amount - The amount to format
 * @param currency - Currency code (BDT or USD)
 * @param showCode - Whether to include the currency code
 * @returns Formatted currency string
 */
export function formatCurrency(amount: number, currency: Currency = 'BDT', showCode = false): string {
  const config = CURRENCY_CONFIG[currency];

  const isNegative = amount < 0;
  const absoluteAmount = Math.abs(amount);

  const fixedAmount = absoluteAmount.toFixed(config.decimalPlaces);
  const [integerPart, decimalPart] = fixedAmount.split('.');

  const formattedInteger = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, config.thousandSeparator);
  const formatted = `${formattedInteger}${config.decimalSeparator}${decimalPart}`;

  const result = `${config.symbol}${formatted}`;
  const withCode = showCode ? `${result} ${config.code}` : result;

  return isNegative ? `-${withCode}` : withCode;
}

/**
 * Generate a unique invoice number
 * @param prefix - Invoice number prefix (default: "INV")
 * @param sequence - Optional sequence number
 * @returns Generated invoice number string
 */
export function generateInvoiceNumber(prefix = 'INV', sequence?: number): string {
  const now = new Date();
  const year = now.getFullYear().toString().slice(-2);
  const month = (now.getMonth() + 1).toString().padStart(2, '0');
  const datePart = `${year}${month}`;

  const random = sequence !== undefined
    ? sequence.toString().padStart(4, '0')
    : Math.floor(Math.random() * 10000).toString().padStart(4, '0');

  return `${prefix}-${datePart}-${random}`;
}

/**
 * Generate a unique ID
 * @param prefix - ID prefix
 * @returns Generated ID string
 */
export function generateId(prefix = 'inv'): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 8);
  return `${prefix}_${timestamp}${random}`;
}

/**
 * Calculate tax amount
 * @param subtotal - Subtotal amount
 * @param taxConfig - Tax configuration
 * @returns Tax amount
 */
export function calculateTax(subtotal: number, taxConfig: TaxConfig): number {
  if (taxConfig.inclusive) {
    return subtotal - (subtotal / (1 + taxConfig.rate / 100));
  }
  return subtotal * (taxConfig.rate / 100);
}

/**
 * Calculate discount amount
 * @param subtotal - Subtotal amount
 * @param discountConfig - Discount configuration
 * @returns Discount amount
 */
export function calculateDiscount(subtotal: number, discountConfig: DiscountConfig): number {
  if (discountConfig.type === 'percentage') {
    return subtotal * (discountConfig.value / 100);
  }
  return Math.min(discountConfig.value, subtotal);
}

/**
 * Process invoice items: compute subtotals, tax, and totals per item
 * @param items - Raw invoice item inputs
 * @returns Processed invoice items with computed fields
 */
export function processInvoiceItems(items: InvoiceItemInput[]): InvoiceItemOutput[] {
  return items.map((item, index) => {
    const subtotal = item.quantity * item.unitPrice;
    const discount = item.discount ? Math.min(item.discount, subtotal) : 0;
    const afterDiscount = subtotal - discount;
    const taxRate = item.taxRate ?? 0;
    const taxAmount = afterDiscount * (taxRate / 100);
    const total = afterDiscount + taxAmount;

    return {
      id: generateId('item'),
      description: item.description,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      taxRate,
      discount,
      subtotal,
      taxAmount,
      total,
    };
  });
}

/**
 * Calculate invoice totals from processed items
 * @param items - Processed invoice items
 * @param taxConfig - Tax configuration for invoice-level tax
 * @param discountConfig - Optional discount configuration
 * @returns Object with subtotal, taxAmount, discountAmount, and total
 */
export function calculateInvoiceTotals(
  items: InvoiceItemOutput[],
  taxConfig: TaxConfig,
  discountConfig: DiscountConfig | null
): { subtotal: number; taxAmount: number; discountAmount: number; total: number } {
  const subtotal = items.reduce((sum, item) => sum + item.subtotal, 0);
  const itemDiscountTotal = items.reduce((sum, item) => sum + item.discount, 0);

  const subtotalAfterItemDiscounts = subtotal - itemDiscountTotal;

  const taxAmount = calculateTax(subtotalAfterItemDiscounts, taxConfig);
  const discountAmount = discountConfig ? calculateDiscount(subtotalAfterItemDiscounts, discountConfig) : 0;

  const total = subtotalAfterItemDiscounts + taxAmount - discountAmount;

  return {
    subtotal,
    taxAmount,
    discountAmount: discountAmount + itemDiscountTotal,
    total: Math.max(0, total),
  };
}

/**
 * Format a date for display
 * @param date - Date to format
 * @param format - Format style
 * @returns Formatted date string
 */
export function formatDate(date: Date | string, format: 'short' | 'long' | 'iso' = 'long'): string {
  const d = typeof date === 'string' ? new Date(date) : date;

  switch (format) {
    case 'iso':
      return d.toISOString();
    case 'short':
      return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
    case 'long':
    default:
      return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  }
}

/**
 * Check if a date is overdue
 * @param dueDate - Due date to check
 * @returns True if the date is in the past
 */
export function isOverdue(dueDate: Date | string): boolean {
  const d = typeof dueDate === 'string' ? new Date(dueDate) : dueDate;
  return d < new Date();
}

/**
 * Calculate next recurring date based on frequency
 * @param currentDate - Current date
 * @param frequency - Recurring frequency
 * @returns Next occurrence date
 */
export function getNextRecurringDate(currentDate: Date, frequency: string): Date {
  const next = new Date(currentDate);

  switch (frequency) {
    case 'weekly':
      next.setDate(next.getDate() + 7);
      break;
    case 'monthly':
      next.setMonth(next.getMonth() + 1);
      break;
    case 'quarterly':
      next.setMonth(next.getMonth() + 3);
      break;
    case 'semi_annually':
      next.setMonth(next.getMonth() + 6);
      break;
    case 'annually':
      next.setFullYear(next.getFullYear() + 1);
      break;
    default:
      next.setMonth(next.getMonth() + 1);
  }

  return next;
}

/**
 * Validate email address format
 * @param email - Email address to validate
 * @returns True if the email is valid
 */
export function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Sanitize string for safe usage
 * @param str - String to sanitize
 * @returns Sanitized string
 */
export function sanitizeString(str: string): string {
  return str.replace(/[<>'"&]/g, (char) => {
    const entities: Record<string, string> = {
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;',
      '&': '&amp;',
    };
    return entities[char] || char;
  });
}
