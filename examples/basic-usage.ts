/**
 * Basic Usage Example - @easypayment/invoice-generator
 *
 * This example demonstrates how to create an invoice,
 * generate a PDF, render HTML, and send it via email.
 */

import {
  InvoiceGenerator,
  type InvoiceData,
  type CreateInvoiceInput,
} from '../src/index';

async function main(): Promise<void> {
  // ─── Initialize InvoiceGenerator ──────────────────────────────────

  const generator = new InvoiceGenerator({
    payment: {
      baseUrl: 'https://api.easypayment.com',
      apiKey: 'your-api-key-here',
      merchantSlug: 'your-merchant-slug',
    },
    branding: {
      businessName: 'Acme Corporation',
      logo: 'https://example.com/logo.png',
      primaryColor: '#16a34a',
      secondaryColor: '#15803d',
      address: '123 Business Road, Dhaka 1207, Bangladesh',
      phone: '+880 1712-345678',
      email: 'billing@acme.com.bd',
      website: 'https://acme.com.bd',
      taxId: 'BIN-123456789',
      footerText: 'Thank you for choosing Acme Corporation.',
    },
    currency: 'BDT',
    defaultTax: {
      rate: 15,
      label: 'VAT',
      inclusive: false,
      registrationNumber: 'BIN-123456789',
    },
    defaultTemplate: 'default',
    invoicePrefix: 'ACM',
    smtp: {
      host: 'smtp.gmail.com',
      port: 587,
      secure: false,
      auth: {
        user: 'your-email@gmail.com',
        pass: 'your-app-password',
      },
      from: 'billing@acme.com.bd',
      fromName: 'Acme Billing',
    },
  });

  // ─── Create an Invoice ────────────────────────────────────────────

  const invoiceInput: CreateInvoiceInput = {
    customer: {
      name: 'Rahim Ahmed',
      email: 'rahim@example.com',
      phone: '+880 1897-654321',
      address: '456 Client Street, Gulshan',
      city: 'Dhaka',
      state: 'Dhaka Division',
      postalCode: '1212',
      country: 'Bangladesh',
    },
    items: [
      {
        description: 'Web Development Services - Q1 2024',
        quantity: 1,
        unitPrice: 50000,
        taxRate: 15,
      },
      {
        description: 'UI/UX Design Package',
        quantity: 2,
        unitPrice: 15000,
        taxRate: 15,
      },
      {
        description: 'Server Hosting (Monthly)',
        quantity: 3,
        unitPrice: 5000,
        taxRate: 15,
      },
    ],
    discount: {
      type: 'percentage',
      value: 10,
      label: 'Loyalty Discount',
    },
    currency: 'BDT',
    dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days from now
    notes: 'Payment is due within 30 days. Late payments may incur a 2% monthly fee.',
    terms: 'All services are subject to the terms outlined in our service agreement dated January 1, 2024.',
    template: 'default',
    paymentMethod: 'sslcommerz',
  };

  const invoice = await generator.createInvoice(invoiceInput);

  console.log('✅ Invoice Created:');
  console.log(`   Number: ${invoice.number}`);
  console.log(`   Customer: ${invoice.customer.name}`);
  console.log(`   Total: ৳${invoice.total.toFixed(2)}`);
  console.log(`   Status: ${invoice.status}`);
  console.log(`   Payment Link: ${invoice.paymentLink || 'N/A'}`);

  // ─── Generate PDF ─────────────────────────────────────────────────

  const pdfBuffer = await generator.generatePDF(invoice.id);
  console.log(`\n📄 PDF Generated: ${pdfBuffer.length} bytes`);

  // Save to file (in production, you'd save to storage)
  // const fs = require('fs');
  // fs.writeFileSync(`invoice-${invoice.number}.pdf`, pdfBuffer);

  // ─── Render HTML ──────────────────────────────────────────────────

  const htmlDefault = await generator.renderHTML(invoice.id, 'default');
  console.log(`\n🌐 HTML (Default): ${htmlDefault.length} chars`);

  const htmlProfessional = await generator.renderHTML(invoice.id, 'professional');
  console.log(`🌐 HTML (Professional): ${htmlProfessional.length} chars`);

  const htmlMinimal = await generator.renderHTML(invoice.id, 'minimal');
  console.log(`🌐 HTML (Minimal): ${htmlMinimal.length} chars`);

  // ─── Send Invoice Email ───────────────────────────────────────────

  try {
    const emailResult = await generator.sendInvoice(invoice.id, {
      subject: `Invoice #${invoice.number} from Acme Corporation`,
      includePaymentLink: true,
      attachPDF: true,
    });
    console.log(`\n📧 Email Sent: ${emailResult.messageId}`);
    console.log(`   Accepted: ${emailResult.accepted.join(', ')}`);
  } catch (error) {
    console.log('\n📧 Email sending skipped (SMTP not configured in this example)');
  }

  // ─── List Invoices ────────────────────────────────────────────────

  const allInvoices = generator.listInvoices({ limit: 10 });
  console.log(`\n📋 Total Invoices: ${allInvoices.total}`);

  const pendingInvoices = generator.listInvoices({ status: 'pending' });
  console.log(`📋 Pending Invoices: ${pendingInvoices.total}`);

  // ─── Verify Payment ───────────────────────────────────────────────

  // After customer pays, verify the payment
  // const verification = await generator.verifyPayment(invoice.id);
  // if (verification) {
  //   console.log(`Payment Status: ${verification.status}`);
  //   if (verification.status === 'successful') {
  //     await generator.markAsPaid(invoice.id, verification.transactionId);
  //   }
  // }

  // ─── Mark as Paid (Manual) ────────────────────────────────────────

  // const paidInvoice = await generator.markAsPaid(invoice.id, 'TRX-12345');
  // if (paidInvoice) {
  //   console.log(`Invoice marked as paid: ${paidInvoice.status}`);
  // }

  // ─── Cleanup ──────────────────────────────────────────────────────

  generator.destroy();
  console.log('\n✅ Example completed successfully!');
}

main().catch(console.error);
