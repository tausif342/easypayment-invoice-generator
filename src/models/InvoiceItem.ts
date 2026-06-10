/**
 * @easypayment/invoice-generator - InvoiceItem model
 */

import type { InvoiceItemInput, InvoiceItemOutput } from '../types';
import { generateId } from '../utils';

/**
 * InvoiceItem represents a single line item on an invoice.
 * It processes raw input data and computes subtotals, tax, and totals.
 */
export class InvoiceItem {
  /** Unique item identifier */
  public readonly id: string;

  /** Item description */
  public description: string;

  /** Quantity of items */
  public quantity: number;

  /** Unit price per item */
  public unitPrice: number;

  /** Tax rate as percentage */
  public taxRate: number;

  /** Discount amount on this item */
  public discount: number;

  /** Computed subtotal (quantity × unitPrice) */
  public subtotal: number;

  /** Computed tax amount */
  public taxAmount: number;

  /** Computed total for this line item */
  public total: number;

  constructor(input: InvoiceItemInput) {
    this.id = generateId('item');
    this.description = input.description;
    this.quantity = input.quantity;
    this.unitPrice = input.unitPrice;
    this.taxRate = input.taxRate ?? 0;
    this.discount = input.discount ? Math.min(input.discount, this.quantity * this.unitPrice) : 0;

    this.subtotal = this.quantity * this.unitPrice;
    const afterDiscount = this.subtotal - this.discount;
    this.taxAmount = afterDiscount * (this.taxRate / 100);
    this.total = afterDiscount + this.taxAmount;
  }

  /**
   * Convert to plain object for serialization
   */
  toJSON(): InvoiceItemOutput {
    return {
      id: this.id,
      description: this.description,
      quantity: this.quantity,
      unitPrice: this.unitPrice,
      taxRate: this.taxRate,
      discount: this.discount,
      subtotal: this.subtotal,
      taxAmount: this.taxAmount,
      total: this.total,
    };
  }

  /**
   * Create an InvoiceItem from a plain object
   */
  static fromJSON(data: InvoiceItemOutput): InvoiceItem {
    const item = Object.create(InvoiceItem.prototype) as InvoiceItem;
    item.id = data.id;
    item.description = data.description;
    item.quantity = data.quantity;
    item.unitPrice = data.unitPrice;
    item.taxRate = data.taxRate;
    item.discount = data.discount;
    item.subtotal = data.subtotal;
    item.taxAmount = data.taxAmount;
    item.total = data.total;
    return item;
  }
}
