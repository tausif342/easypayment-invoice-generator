/**
 * Recurring Invoice Example - @easypayment/invoice-generator
 *
 * This example demonstrates how to set up and manage
 * recurring invoices with different frequencies.
 */

import {
  InvoiceGenerator,
  type CreateInvoiceInput,
  type RecurringInvoiceConfig,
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
      businessName: 'CloudHost BD',
      logo: 'https://example.com/cloudhost-logo.png',
      primaryColor: '#2563eb',
      secondaryColor: '#1d4ed8',
      address: '789 Tech Avenue, Banani, Dhaka 1213',
      phone: '+880 1612-345678',
      email: 'billing@cloudhost.com.bd',
      website: 'https://cloudhost.com.bd',
      footerText: 'CloudHost BD - Reliable Cloud Hosting Solutions',
    },
    currency: 'BDT',
    defaultTax: {
      rate: 15,
      label: 'VAT',
      inclusive: false,
    },
    defaultTemplate: 'professional',
    invoicePrefix: 'CH',
  });

  // ─── Monthly Hosting Invoice ──────────────────────────────────────

  const monthlyHostingInput: CreateInvoiceInput = {
    customer: {
      name: 'Tech Solutions Ltd.',
      email: 'accounts@techsolutions.com.bd',
      phone: '+880 1999-888777',
      address: '12 Software Park, Mohakhali',
      city: 'Dhaka',
      postalCode: '1212',
      country: 'Bangladesh',
    },
    items: [
      {
        description: 'Cloud VPS - Standard Plan (4 vCPU, 8GB RAM)',
        quantity: 1,
        unitPrice: 3500,
        taxRate: 15,
      },
      {
        description: 'SSL Certificate - Wildcard',
        quantity: 1,
        unitPrice: 1500,
        taxRate: 15,
      },
      {
        description: 'Managed Support - 24/7',
        quantity: 1,
        unitPrice: 2000,
        taxRate: 15,
      },
      {
        description: 'Daily Backup Service (50GB)',
        quantity: 1,
        unitPrice: 800,
        taxRate: 15,
      },
    ],
    discount: {
      type: 'percentage',
      value: 5,
      label: 'Annual Subscription Discount',
    },
    currency: 'BDT',
    notes: 'This is a recurring monthly invoice for your hosting subscription. Payment is due within 7 days.',
    terms: 'Service will be suspended if payment is not received within 15 days of the due date. Reactivation fee: ৳500.',
    template: 'professional',
    paymentMethod: 'bkash',
  };

  // Schedule monthly recurring invoice
  const monthlyScheduleId = generator.scheduleRecurring(
    monthlyHostingInput,
    {
      frequency: 'monthly',
      startDate: new Date('2024-02-01'),
      maxOccurrences: 12, // 1 year of monthly invoices
      active: true,
    }
  );

  console.log('✅ Monthly recurring invoice scheduled');
  console.log(`   Schedule ID: ${monthlyScheduleId}`);

  // ─── Quarterly Consulting Invoice ─────────────────────────────────

  const quarterlyConsultingInput: CreateInvoiceInput = {
    customer: {
      name: 'Digital Agency Dhaka',
      email: 'finance@digitalagency.com.bd',
      phone: '+880 1555-444333',
      address: '56 Creative Hub, Dhanmondi',
      city: 'Dhaka',
      postalCode: '1205',
      country: 'Bangladesh',
    },
    items: [
      {
        description: 'IT Consulting Retainer - Quarterly',
        quantity: 1,
        unitPrice: 75000,
        taxRate: 15,
      },
      {
        description: 'System Monitoring & Maintenance',
        quantity: 90, // days
        unitPrice: 500,
        taxRate: 15,
      },
    ],
    discount: {
      type: 'fixed',
      value: 5000,
      label: 'Long-term client discount',
    },
    currency: 'BDT',
    notes: 'Quarterly retainer for IT consulting services. Includes priority support and system maintenance.',
    terms: 'This retainer agreement auto-renews unless cancelled 30 days before the next billing period.',
    template: 'professional',
    paymentMethod: 'bank_transfer',
  };

  const quarterlyScheduleId = generator.scheduleRecurring(
    quarterlyConsultingInput,
    {
      frequency: 'quarterly',
      startDate: new Date('2024-04-01'),
      endDate: new Date('2025-03-31'), // 1 year
      active: true,
    }
  );

  console.log('\n✅ Quarterly recurring invoice scheduled');
  console.log(`   Schedule ID: ${quarterlyScheduleId}`);

  // ─── Annual Domain & Email Hosting Invoice (USD) ──────────────────

  const annualInput: CreateInvoiceInput = {
    customer: {
      name: 'Global Startup Inc.',
      email: 'billing@globalstartup.io',
      phone: '+1 (555) 123-4567',
      address: '789 Innovation Blvd',
      city: 'San Francisco',
      state: 'CA',
      postalCode: '94105',
      country: 'United States',
    },
    items: [
      {
        description: 'Domain Registration (.io) - Annual',
        quantity: 1,
        unitPrice: 45,
        taxRate: 0,
      },
      {
        description: 'Business Email Hosting (10 accounts) - Annual',
        quantity: 10,
        unitPrice: 24,
        taxRate: 0,
      },
      {
        description: 'CDN & DDoS Protection - Annual',
        quantity: 1,
        unitPrice: 120,
        taxRate: 0,
      },
    ],
    currency: 'USD',
    notes: 'Annual subscription for domain and email services. Auto-renews unless cancelled.',
    terms: '30-day money-back guarantee for new subscriptions. Renewals are non-refundable.',
    template: 'minimal',
    paymentMethod: 'card',
  };

  const annualScheduleId = generator.scheduleRecurring(
    annualInput,
    {
      frequency: 'annually',
      startDate: new Date('2025-01-01'),
      active: true,
    }
  );

  console.log('\n✅ Annual recurring invoice scheduled (USD)');
  console.log(`   Schedule ID: ${annualScheduleId}`);

  // ─── View Active Schedules ────────────────────────────────────────

  const schedules = generator.getRecurringSchedules();
  console.log('\n📋 Active Recurring Schedules:');
  schedules.forEach((schedule) => {
    console.log(`   ${schedule.id}: ${schedule.frequency} (next: ${schedule.nextDate}, active: ${schedule.active})`);
  });

  // ─── Manual Processing (Testing) ──────────────────────────────────

  console.log('\n🔄 Manually processing the monthly schedule...');
  try {
    const newInvoice = await generator.processRecurring(monthlyScheduleId);
    console.log(`   ✅ Invoice generated: ${newInvoice.number}`);
    console.log(`   Total: ৳${newInvoice.total.toFixed(2)}`);
  } catch (error) {
    console.log('   ❌ Failed to process (expected if API is not accessible)');
  }

  // ─── Cancel a Schedule ────────────────────────────────────────────

  generator.cancelRecurring(quarterlyScheduleId);
  console.log('\n❌ Quarterly schedule cancelled');

  // ─── View Updated Schedules ───────────────────────────────────────

  const updatedSchedules = generator.getRecurringSchedules();
  console.log('\n📋 Updated Recurring Schedules:');
  updatedSchedules.forEach((schedule) => {
    console.log(`   ${schedule.id}: ${schedule.frequency} (active: ${schedule.active})`);
  });

  // ─── Cleanup ──────────────────────────────────────────────────────

  generator.destroy();
  console.log('\n✅ Recurring invoice example completed!');
}

main().catch(console.error);
