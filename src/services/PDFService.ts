/**
 * @easypayment/invoice-generator - PDF Generation Service
 *
 * Generates professional PDF invoices using pdfkit with custom branding,
 * colors, fonts, and layout options.
 */

import PDFDocument from 'pdfkit';
import type { InvoiceData, BrandingConfig } from '../types';
import { formatCurrency, formatDate } from '../utils';

/** PDF generation options */
export interface PDFOptions {
  /** Page size (default: 'A4') */
  pageSize?: 'A4' | 'Letter' | 'Legal';
  /** Page margins in points */
  margins?: { top: number; bottom: number; left: number; right: number };
  /** Whether to include page numbers */
  pageNumbers?: boolean;
  /** Custom font files to register */
  fonts?: { name: string; path: string }[];
}

/** Default PDF options */
const DEFAULT_PDF_OPTIONS: Required<PDFOptions> = {
  pageSize: 'A4',
  margins: { top: 50, bottom: 50, left: 50, right: 50 },
  pageNumbers: true,
  fonts: [],
};

/**
 * PDFService handles the generation of PDF invoices using pdfkit.
 * It supports custom branding, colors, fonts, and multiple templates.
 */
export class PDFService {
  private options: Required<PDFOptions>;

  constructor(options: PDFOptions = {}) {
    this.options = { ...DEFAULT_PDF_OPTIONS, ...options };
  }

  /**
   * Generate a PDF buffer for the given invoice
   * @param invoice - Invoice data
   * @returns Buffer containing the PDF data
   */
  async generatePDF(invoice: InvoiceData): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      try {
        const doc = new PDFDocument({
          size: this.options.pageSize,
          margins: this.options.margins as PDFKit.Margins,
          info: {
            Title: `Invoice ${invoice.number}`,
            Author: invoice.branding.businessName,
            Subject: `Invoice for ${invoice.customer.name}`,
            Creator: '@easypayment/invoice-generator',
          },
        });

        const chunks: Buffer[] = [];
        doc.on('data', (chunk: Buffer) => chunks.push(chunk));
        doc.on('end', () => resolve(Buffer.concat(chunks)));
        doc.on('error', (err: Error) => reject(err));

        // Register custom fonts if provided
        this.options.fonts.forEach((font) => {
          doc.registerFont(font.name, font.path);
        });

        // Draw invoice based on template variant
        switch (invoice.template) {
          case 'professional':
            this.drawProfessionalInvoice(doc, invoice);
            break;
          case 'minimal':
            this.drawMinimalInvoice(doc, invoice);
            break;
          default:
            this.drawDefaultInvoice(doc, invoice);
        }

        // Add page numbers
        if (this.options.pageNumbers) {
          const pages = doc.bufferedPageRange();
          for (let i = 0; i < pages.count; i++) {
            doc.switchToPage(i);
            doc.fontSize(8).fillColor('#999999')
              .text(
                `Page ${i + 1} of ${pages.count}`,
                0,
                doc.page.height - 30,
                { align: 'center', width: doc.page.width }
              );
          }
        }

        doc.end();
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Draw the default template invoice
   */
  private drawDefaultInvoice(doc: PDFKit.PDFDocument, invoice: InvoiceData): void {
    const branding = invoice.branding;
    const primaryColor = branding.primaryColor || '#16a34a';
    const { left, right } = this.options.margins;
    const pageWidth = doc.page.width - left - right;

    // Header background
    doc.rect(0, 0, doc.page.width, 120).fill(primaryColor);

    // Business name
    doc.fillColor('#ffffff').fontSize(24).font('Helvetica-Bold')
      .text(branding.businessName, left, 35, { width: pageWidth });

    // Invoice label
    doc.fontSize(12).font('Helvetica')
      .text(`Invoice #${invoice.number}`, left, 70, { width: pageWidth });

    // Branding details on right
    if (branding.email || branding.phone) {
      const contactY = 40;
      doc.fontSize(9).fillColor('#ffffff').font('Helvetica');
      if (branding.email) {
        doc.text(branding.email, left, contactY, { width: pageWidth, align: 'right' });
      }
      if (branding.phone) {
        doc.text(branding.phone, left, contactY + 14, { width: pageWidth, align: 'right' });
      }
      if (branding.website) {
        doc.text(branding.website, left, contactY + 28, { width: pageWidth, align: 'right' });
      }
    }

    // Logo
    if (branding.logo) {
      try {
        doc.image(branding.logo, doc.page.width - right - 80, 25, { width: 70 });
      } catch {
        // Skip logo if file not found
      }
    }

    let y = 145;

    // Invoice details section
    doc.fillColor('#333333').fontSize(10).font('Helvetica-Bold')
      .text('Bill To:', left, y);
    doc.font('Helvetica').fontSize(10).fillColor('#555555')
      .text(invoice.customer.name, left, y + 16)
      .text(invoice.customer.email, left, y + 30);
    if (invoice.customer.address) {
      doc.text(invoice.customer.address, left, y + 44);
    }
    if (invoice.customer.phone) {
      doc.text(invoice.customer.phone, left, y + 58);
    }

    // Invoice meta on the right
    doc.font('Helvetica-Bold').fontSize(10).fillColor('#333333')
      .text('Invoice Details', left + pageWidth / 2, y);
    doc.font('Helvetica').fontSize(9).fillColor('#555555')
      .text(`Issue Date: ${formatDate(invoice.issueDate, 'short')}`, left + pageWidth / 2, y + 18)
      .text(`Due Date: ${formatDate(invoice.dueDate, 'short')}`, left + pageWidth / 2, y + 33)
      .text(`Status: ${invoice.status.toUpperCase()}`, left + pageWidth / 2, y + 48)
      .text(`Currency: ${invoice.currency}`, left + pageWidth / 2, y + 63);

    y += 95;

    // Status badge
    const statusColors: Record<string, string> = {
      paid: '#16a34a',
      pending: '#f59e0b',
      overdue: '#dc2626',
      draft: '#6b7280',
      cancelled: '#9ca3af',
      refunded: '#8b5cf6',
    };
    const badgeColor = statusColors[invoice.status] || '#6b7280';
    doc.roundedRect(left + pageWidth / 2, y - 2, 70, 18, 4).fill(badgeColor);
    doc.fillColor('#ffffff').fontSize(8).font('Helvetica-Bold')
      .text(invoice.status.toUpperCase(), left + pageWidth / 2 + 4, y + 3, { width: 62, align: 'center' });

    y += 35;

    // Items table
    this.drawItemsTable(doc, invoice, y, primaryColor);

    // Totals
    y = doc.y + 20;
    this.drawTotals(doc, invoice, y);

    // Notes and terms
    y = doc.y + 20;
    if (invoice.notes) {
      doc.font('Helvetica-Bold').fontSize(10).fillColor('#333333')
        .text('Notes:', left, y);
      doc.font('Helvetica').fontSize(9).fillColor('#555555')
        .text(invoice.notes, left, y + 16, { width: pageWidth });
      y = doc.y + 12;
    }
    if (invoice.terms) {
      doc.font('Helvetica-Bold').fontSize(10).fillColor('#333333')
        .text('Terms & Conditions:', left, y);
      doc.font('Helvetica').fontSize(9).fillColor('#555555')
        .text(invoice.terms, left, y + 16, { width: pageWidth });
    }

    // Footer
    if (branding.footerText) {
      doc.fontSize(8).fillColor('#999999').font('Helvetica')
        .text(branding.footerText, left, doc.page.height - 60, { width: pageWidth, align: 'center' });
    }
  }

  /**
   * Draw the professional template invoice
   */
  private drawProfessionalInvoice(doc: PDFKit.PDFDocument, invoice: InvoiceData): void {
    const branding = invoice.branding;
    const primaryColor = branding.primaryColor || '#1e40af';
    const { left, right } = this.options.margins;
    const pageWidth = doc.page.width - left - right;

    // Top accent line
    doc.rect(0, 0, doc.page.width, 4).fill(primaryColor);

    let y = 30;

    // Logo and business name
    if (branding.logo) {
      try {
        doc.image(branding.logo, left, y, { height: 50 });
        doc.fillColor('#1a1a1a').fontSize(20).font('Helvetica-Bold')
          .text(branding.businessName, left + 65, y + 10, { width: pageWidth - 65 });
      } catch {
        doc.fillColor('#1a1a1a').fontSize(20).font('Helvetica-Bold')
          .text(branding.businessName, left, y, { width: pageWidth });
      }
    } else {
      doc.fillColor('#1a1a1a').fontSize(20).font('Helvetica-Bold')
        .text(branding.businessName, left, y, { width: pageWidth });
    }

    y += 55;

    // Separator line
    doc.moveTo(left, y).lineTo(left + pageWidth, y).strokeColor(primaryColor).lineWidth(1).stroke();
    y += 15;

    // Two column layout: Invoice details | Customer details
    const colWidth = pageWidth / 2 - 10;

    // Left column: Invoice info
    doc.fillColor(primaryColor).fontSize(9).font('Helvetica-Bold')
      .text('INVOICE', left, y);
    doc.fillColor('#333333').fontSize(18).font('Helvetica-Bold')
      .text(`#${invoice.number}`, left, y + 14);

    doc.fontSize(9).font('Helvetica').fillColor('#555555')
      .text(`Issued: ${formatDate(invoice.issueDate, 'short')}`, left, y + 40)
      .text(`Due: ${formatDate(invoice.dueDate, 'short')}`, left, y + 55)
      .text(`Status: ${invoice.status.toUpperCase()}`, left, y + 70);

    // Right column: Customer info
    const rightCol = left + colWidth + 20;
    doc.fillColor(primaryColor).fontSize(9).font('Helvetica-Bold')
      .text('BILL TO', rightCol, y);
    doc.fillColor('#333333').fontSize(11).font('Helvetica-Bold')
      .text(invoice.customer.name, rightCol, y + 14);
    doc.fontSize(9).font('Helvetica').fillColor('#555555');
    let customerY = y + 30;
    if (invoice.customer.address) {
      doc.text(invoice.customer.address, rightCol, customerY);
      customerY += 14;
    }
    if (invoice.customer.city) {
      const cityLine = [invoice.customer.city, invoice.customer.state, invoice.customer.postalCode]
        .filter(Boolean).join(', ');
      doc.text(cityLine, rightCol, customerY);
      customerY += 14;
    }
    if (invoice.customer.email) {
      doc.text(invoice.customer.email, rightCol, customerY);
      customerY += 14;
    }
    if (invoice.customer.phone) {
      doc.text(invoice.customer.phone, rightCol, customerY);
    }

    y += 100;

    // Business contact info
    doc.fontSize(8).fillColor('#888888').font('Helvetica');
    const contactParts: string[] = [];
    if (branding.address) contactParts.push(branding.address);
    if (branding.phone) contactParts.push(branding.phone);
    if (branding.email) contactParts.push(branding.email);
    if (branding.website) contactParts.push(branding.website);
    if (contactParts.length > 0) {
      doc.text(contactParts.join(' | '), left, y, { width: pageWidth, align: 'right' });
    }

    y += 25;

    // Items table
    this.drawItemsTable(doc, invoice, y, primaryColor);

    // Totals
    y = doc.y + 20;
    this.drawTotals(doc, invoice, y);

    // Notes
    y = doc.y + 20;
    if (invoice.notes) {
      doc.font('Helvetica-Bold').fontSize(9).fillColor(primaryColor)
        .text('NOTES', left, y);
      doc.font('Helvetica').fontSize(9).fillColor('#555555')
        .text(invoice.notes, left, y + 14, { width: pageWidth });
    }

    if (invoice.terms) {
      y = doc.y + 12;
      doc.font('Helvetica-Bold').fontSize(9).fillColor(primaryColor)
        .text('TERMS & CONDITIONS', left, y);
      doc.font('Helvetica').fontSize(9).fillColor('#555555')
        .text(invoice.terms, left, y + 14, { width: pageWidth });
    }

    // Payment link
    if (invoice.paymentLink) {
      y = doc.y + 12;
      doc.font('Helvetica-Bold').fontSize(9).fillColor(primaryColor)
        .text('PAY ONLINE', left, y);
      doc.font('Helvetica').fontSize(9).fillColor(primaryColor)
        .text(invoice.paymentLink, left, y + 14, { width: pageWidth, link: invoice.paymentLink });
    }

    // Bottom accent line
    doc.rect(0, doc.page.height - 4, doc.page.width, 4).fill(primaryColor);

    // Footer
    if (branding.footerText) {
      doc.fontSize(8).fillColor('#999999').font('Helvetica')
        .text(branding.footerText, left, doc.page.height - 55, { width: pageWidth, align: 'center' });
    }
  }

  /**
   * Draw the minimal template invoice
   */
  private drawMinimalInvoice(doc: PDFKit.PDFDocument, invoice: InvoiceData): void {
    const branding = invoice.branding;
    const primaryColor = branding.primaryColor || '#333333';
    const { left, right } = this.options.margins;
    const pageWidth = doc.page.width - left - right;

    let y = 50;

    // Simple header
    doc.fillColor('#1a1a1a').fontSize(28).font('Helvetica-Bold')
      .text('INVOICE', left, y);
    doc.fillColor('#888888').fontSize(11).font('Helvetica')
      .text(branding.businessName, left, y + 35);

    // Invoice number on right
    doc.fillColor('#1a1a1a').fontSize(11).font('Helvetica')
      .text(`#${invoice.number}`, left, y + 5, { width: pageWidth, align: 'right' });

    y += 65;

    // Thin line
    doc.moveTo(left, y).lineTo(left + pageWidth, y).strokeColor('#e5e5e5').lineWidth(0.5).stroke();
    y += 15;

    // Details in a clean grid
    const colWidth = pageWidth / 3;
    doc.fontSize(8).fillColor('#999999').font('Helvetica-Bold')
      .text('ISSUED', left, y)
      .text('DUE', left + colWidth, y)
      .text('STATUS', left + colWidth * 2, y);

    doc.fontSize(10).fillColor('#333333').font('Helvetica')
      .text(formatDate(invoice.issueDate, 'short'), left, y + 14)
      .text(formatDate(invoice.dueDate, 'short'), left + colWidth, y + 14)
      .text(invoice.status.toUpperCase(), left + colWidth * 2, y + 14);

    y += 40;

    // Customer
    doc.fontSize(8).fillColor('#999999').font('Helvetica-Bold')
      .text('BILL TO', left, y);
    doc.fontSize(10).fillColor('#333333').font('Helvetica')
      .text(invoice.customer.name, left, y + 14);
    let cY = y + 28;
    if (invoice.customer.email) {
      doc.text(invoice.customer.email, left, cY); cY += 14;
    }
    if (invoice.customer.address) {
      doc.text(invoice.customer.address, left, cY); cY += 14;
    }

    y = Math.max(cY + 10, y + 60);

    // Line
    doc.moveTo(left, y).lineTo(left + pageWidth, y).strokeColor('#e5e5e5').lineWidth(0.5).stroke();
    y += 15;

    // Items - simplified table
    doc.fontSize(8).fillColor('#999999').font('Helvetica-Bold')
      .text('DESCRIPTION', left, y)
      .text('QTY', left + pageWidth * 0.55, y, { width: 50, align: 'center' })
      .text('PRICE', left + pageWidth * 0.7, y, { width: 80, align: 'right' })
      .text('AMOUNT', left + pageWidth * 0.85, y, { width: pageWidth * 0.15, align: 'right' });

    y += 18;

    invoice.items.forEach((item) => {
      doc.fontSize(10).fillColor('#333333').font('Helvetica')
        .text(item.description, left, y, { width: pageWidth * 0.5 })
        .text(item.quantity.toString(), left + pageWidth * 0.55, y, { width: 50, align: 'center' })
        .text(formatCurrency(item.unitPrice, invoice.currency), left + pageWidth * 0.7, y, { width: 80, align: 'right' })
        .text(formatCurrency(item.total, invoice.currency), left + pageWidth * 0.85, y, { width: pageWidth * 0.15, align: 'right' });
      y += 20;
    });

    // Line
    doc.moveTo(left, y).lineTo(left + pageWidth, y).strokeColor('#e5e5e5').lineWidth(0.5).stroke();
    y += 15;

    // Totals - right aligned
    doc.fontSize(10).fillColor('#555555').font('Helvetica')
      .text('Subtotal', left + pageWidth * 0.6, y, { width: pageWidth * 0.15, align: 'right' })
      .text(formatCurrency(invoice.subtotal, invoice.currency), left + pageWidth * 0.75, y, { width: pageWidth * 0.25, align: 'right' });

    if (invoice.discountAmount > 0) {
      y += 18;
      doc.text('Discount', left + pageWidth * 0.6, y, { width: pageWidth * 0.15, align: 'right' })
        .text(`-${formatCurrency(invoice.discountAmount, invoice.currency)}`, left + pageWidth * 0.75, y, { width: pageWidth * 0.25, align: 'right' });
    }

    if (invoice.taxAmount > 0) {
      y += 18;
      doc.text(invoice.tax.label || 'Tax', left + pageWidth * 0.6, y, { width: pageWidth * 0.15, align: 'right' })
        .text(formatCurrency(invoice.taxAmount, invoice.currency), left + pageWidth * 0.75, y, { width: pageWidth * 0.25, align: 'right' });
    }

    y += 22;

    // Total line
    doc.moveTo(left + pageWidth * 0.6, y).lineTo(left + pageWidth, y).strokeColor('#333333').lineWidth(1).stroke();
    y += 8;
    doc.font('Helvetica-Bold').fontSize(12).fillColor('#1a1a1a')
      .text('Total', left + pageWidth * 0.6, y, { width: pageWidth * 0.15, align: 'right' })
      .text(formatCurrency(invoice.total, invoice.currency), left + pageWidth * 0.75, y, { width: pageWidth * 0.25, align: 'right' });

    y += 30;

    // Payment link
    if (invoice.paymentLink) {
      doc.font('Helvetica').fontSize(9).fillColor('#16a34a')
        .text(`Pay Online: ${invoice.paymentLink}`, left, y, { width: pageWidth, link: invoice.paymentLink });
      y += 18;
    }

    // Notes
    if (invoice.notes) {
      doc.font('Helvetica').fontSize(9).fillColor('#999999')
        .text(invoice.notes, left, y, { width: pageWidth });
    }

    // Footer
    if (branding.footerText) {
      doc.fontSize(8).fillColor('#cccccc').font('Helvetica')
        .text(branding.footerText, left, doc.page.height - 50, { width: pageWidth, align: 'center' });
    }
  }

  /**
   * Draw the items table used by default and professional templates
   */
  private drawItemsTable(doc: PDFKit.PDFDocument, invoice: InvoiceData, y: number, primaryColor: string): void {
    const { left, right } = this.options.margins;
    const pageWidth = doc.page.width - left - right;

    // Table header
    doc.rect(left, y, pageWidth, 24).fill(primaryColor);
    doc.fillColor('#ffffff').fontSize(9).font('Helvetica-Bold');
    doc.text('Description', left + 10, y + 7, { width: pageWidth * 0.4 });
    doc.text('Qty', left + pageWidth * 0.45, y + 7, { width: 50, align: 'center' });
    doc.text('Unit Price', left + pageWidth * 0.55, y + 7, { width: 80, align: 'right' });
    doc.text('Tax', left + pageWidth * 0.7, y + 7, { width: 60, align: 'right' });
    doc.text('Amount', left + pageWidth * 0.82, y + 7, { width: pageWidth * 0.18, align: 'right' });

    y += 24;

    // Table rows
    invoice.items.forEach((item, index) => {
      const rowY = y + index * 28;

      // Alternate row background
      if (index % 2 === 0) {
        doc.rect(left, rowY, pageWidth, 28).fill('#f9fafb');
      }

      doc.fillColor('#333333').fontSize(9).font('Helvetica')
        .text(item.description, left + 10, rowY + 8, { width: pageWidth * 0.4 })
        .text(item.quantity.toString(), left + pageWidth * 0.45, rowY + 8, { width: 50, align: 'center' })
        .text(formatCurrency(item.unitPrice, invoice.currency), left + pageWidth * 0.55, rowY + 8, { width: 80, align: 'right' })
        .text(item.taxRate > 0 ? `${item.taxRate}%` : '-', left + pageWidth * 0.7, rowY + 8, { width: 60, align: 'right' })
        .text(formatCurrency(item.total, invoice.currency), left + pageWidth * 0.82, rowY + 8, { width: pageWidth * 0.18, align: 'right' });
    });

    y += invoice.items.length * 28;

    // Table bottom border
    doc.moveTo(left, y).lineTo(left + pageWidth, y).strokeColor('#e5e7eb').lineWidth(0.5).stroke();

    doc.y = y;
  }

  /**
   * Draw the totals section used by default and professional templates
   */
  private drawTotals(doc: PDFKit.PDFDocument, invoice: InvoiceData, y: number): void {
    const { left, right } = this.options.margins;
    const pageWidth = doc.page.width - left - right;

    const totalsX = left + pageWidth * 0.55;
    const valuesX = left + pageWidth * 0.75;
    const valuesWidth = pageWidth * 0.25;

    doc.fontSize(10).font('Helvetica').fillColor('#555555');

    // Subtotal
    doc.text('Subtotal', totalsX, y, { width: valuesX - totalsX, align: 'right' })
      .text(formatCurrency(invoice.subtotal, invoice.currency), valuesX, y, { width: valuesWidth, align: 'right' });

    y += 18;

    // Discount
    if (invoice.discountAmount > 0) {
      const discountLabel = invoice.discount?.type === 'percentage'
        ? `Discount (${invoice.discount.value}%)`
        : 'Discount';
      doc.text(discountLabel, totalsX, y, { width: valuesX - totalsX, align: 'right' })
        .text(`-${formatCurrency(invoice.discountAmount, invoice.currency)}`, valuesX, y, { width: valuesWidth, align: 'right' });
      y += 18;
    }

    // Tax
    if (invoice.taxAmount > 0) {
      const taxLabel = invoice.tax.label
        ? `${invoice.tax.label} (${invoice.tax.rate}%)`
        : `Tax (${invoice.tax.rate}%)`;
      doc.text(taxLabel, totalsX, y, { width: valuesX - totalsX, align: 'right' })
        .text(formatCurrency(invoice.taxAmount, invoice.currency), valuesX, y, { width: valuesWidth, align: 'right' });
      y += 18;
    }

    // Total line
    doc.moveTo(totalsX - 5, y).lineTo(left + pageWidth, y).strokeColor('#333333').lineWidth(1).stroke();
    y += 8;

    doc.font('Helvetica-Bold').fontSize(14).fillColor('#1a1a1a')
      .text('Total', totalsX, y, { width: valuesX - totalsX, align: 'right' })
      .text(formatCurrency(invoice.total, invoice.currency), valuesX, y, { width: valuesWidth, align: 'right' });

    doc.y = y + 10;
  }
}
