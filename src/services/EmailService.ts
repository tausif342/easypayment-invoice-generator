/**
 * @easypayment/invoice-generator - Email Service
 *
 * Sends invoice emails with PDF attachments and payment links
 * using nodemailer with configurable SMTP.
 */

import nodemailer from 'nodemailer';
import type { InvoiceData, SMTPConfig, SendInvoiceOptions } from '../types';
import { formatCurrency, formatDate } from '../utils';

/** Email sending result */
export interface EmailResult {
  messageId: string;
  accepted: string[];
  rejected: string[];
}

/**
 * EmailService handles sending invoice emails with PDF attachments
 * via SMTP using nodemailer.
 */
export class EmailService {
  private transporter: nodemailer.Transporter | null = null;
  private smtpConfig: SMTPConfig | null = null;

  /**
   * Configure the SMTP transport
   * @param config - SMTP configuration
   */
  configure(config: SMTPConfig): void {
    this.smtpConfig = config;
    this.transporter = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure ?? config.port === 465,
      auth: {
        user: config.auth.user,
        pass: config.auth.pass,
      },
    });
  }

  /**
   * Check if SMTP is configured
   */
  get isConfigured(): boolean {
    return this.transporter !== null;
  }

  /**
   * Verify SMTP connection
   * @returns True if connection is successful
   */
  async verify(): Promise<boolean> {
    if (!this.transporter) {
      throw new EmailError('SMTP is not configured. Call configure() first.', 'SMTP_NOT_CONFIGURED');
    }
    try {
      await this.transporter.verify();
      return true;
    } catch (error) {
      throw new EmailError(
        `SMTP verification failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'SMTP_VERIFY_FAILED'
      );
    }
  }

  /**
   * Send an invoice email
   * @param invoice - Invoice data
   * @param options - Email sending options
   * @param pdfBuffer - Optional PDF buffer to attach
   * @returns Email sending result
   */
  async sendInvoice(
    invoice: InvoiceData,
    options: SendInvoiceOptions = {},
    pdfBuffer?: Buffer
  ): Promise<EmailResult> {
    if (!this.transporter || !this.smtpConfig) {
      throw new EmailError('SMTP is not configured. Call configure() first.', 'SMTP_NOT_CONFIGURED');
    }

    const recipientEmail = options.to || invoice.customer.email;
    if (!recipientEmail) {
      throw new EmailError('No recipient email address provided.', 'NO_RECIPIENT');
    }

    const fromAddress = this.smtpConfig.from || this.smtpConfig.auth.user;
    const fromName = this.smtpConfig.fromName || invoice.branding.businessName;

    // Build email
    const subject = options.subject || this.getDefaultSubject(invoice);
    const html = options.body || this.generateEmailHTML(invoice, options.includePaymentLink !== false);

    const mailOptions: nodemailer.SendMailOptions = {
      from: `"${fromName}" <${fromAddress}>`,
      to: recipientEmail,
      subject,
      html,
      cc: options.cc,
      bcc: options.bcc,
    };

    // Attach PDF if provided
    if (pdfBuffer && options.attachPDF !== false) {
      mailOptions.attachments = [
        {
          filename: `invoice-${invoice.number}.pdf`,
          content: pdfBuffer,
          contentType: 'application/pdf',
        },
      ];
    }

    try {
      const result = await this.transporter.sendMail(mailOptions);
      return {
        messageId: result.messageId,
        accepted: result.accepted as string[],
        rejected: result.rejected as string[],
      };
    } catch (error) {
      throw new EmailError(
        `Failed to send email: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'EMAIL_SEND_FAILED'
      );
    }
  }

  /**
   * Generate the default email subject line
   */
  private getDefaultSubject(invoice: InvoiceData): string {
    return `Invoice #${invoice.number} from ${invoice.branding.businessName} - ${formatCurrency(invoice.total, invoice.currency)}`;
  }

  /**
   * Generate HTML email body for the invoice
   */
  private generateEmailHTML(invoice: InvoiceData, includePaymentLink: boolean): string {
    const branding = invoice.branding;
    const primaryColor = branding.primaryColor || '#16a34a';

    const paymentLinkSection = includePaymentLink && invoice.paymentLink
      ? `
      <div style="text-align: center; margin: 30px 0;">
        <a href="${invoice.paymentLink}" style="background-color: ${primaryColor}; color: #ffffff; padding: 14px 32px; text-decoration: none; border-radius: 6px; font-size: 16px; font-weight: bold; display: inline-block;">
          Pay Now - ${formatCurrency(invoice.total, invoice.currency)}
        </a>
      </div>
      <p style="color: #666666; text-align: center; font-size: 13px;">
        Or copy this link to your browser:<br>
        <a href="${invoice.paymentLink}" style="color: ${primaryColor}; word-break: break-all;">${invoice.paymentLink}</a>
      </p>
      `
      : '';

    const statusColors: Record<string, string> = {
      paid: '#16a34a',
      pending: '#f59e0b',
      overdue: '#dc2626',
      draft: '#6b7280',
      cancelled: '#9ca3af',
    };
    const statusColor = statusColors[invoice.status] || '#6b7280';

    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin: 0; padding: 0; background-color: #f5f5f5; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #f5f5f5; padding: 20px 0;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="background-color: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
          
          <!-- Header -->
          <tr>
            <td style="background-color: ${primaryColor}; padding: 30px 40px;">
              <h1 style="margin: 0; color: #ffffff; font-size: 22px; font-weight: 600;">
                ${branding.businessName}
              </h1>
              <p style="margin: 8px 0 0 0; color: rgba(255,255,255,0.85); font-size: 14px;">
                Invoice #${invoice.number}
              </p>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding: 30px 40px;">
              <p style="margin: 0 0 20px 0; font-size: 16px; color: #333333;">
                Hello <strong>${invoice.customer.name}</strong>,
              </p>
              <p style="margin: 0 0 20px 0; font-size: 14px; color: #555555; line-height: 1.6;">
                Please find your invoice below. The payment of 
                <strong style="color: #1a1a1a; font-size: 18px;">${formatCurrency(invoice.total, invoice.currency)}</strong> 
                is due by <strong>${formatDate(invoice.dueDate, 'long')}</strong>.
              </p>

              <!-- Invoice Summary Card -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #f9fafb; border-radius: 8px; margin: 20px 0;">
                <tr>
                  <td style="padding: 20px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                      <tr>
                        <td style="padding: 6px 0; font-size: 13px; color: #888888;">Invoice Number</td>
                        <td style="padding: 6px 0; font-size: 13px; color: #333333; text-align: right; font-weight: 600;">#${invoice.number}</td>
                      </tr>
                      <tr>
                        <td style="padding: 6px 0; font-size: 13px; color: #888888;">Issue Date</td>
                        <td style="padding: 6px 0; font-size: 13px; color: #333333; text-align: right;">${formatDate(invoice.issueDate, 'short')}</td>
                      </tr>
                      <tr>
                        <td style="padding: 6px 0; font-size: 13px; color: #888888;">Due Date</td>
                        <td style="padding: 6px 0; font-size: 13px; color: #333333; text-align: right;">${formatDate(invoice.dueDate, 'short')}</td>
                      </tr>
                      <tr>
                        <td style="padding: 6px 0; font-size: 13px; color: #888888;">Status</td>
                        <td style="padding: 6px 0; text-align: right;">
                          <span style="background-color: ${statusColor}20; color: ${statusColor}; padding: 3px 10px; border-radius: 12px; font-size: 12px; font-weight: 600;">
                            ${invoice.status.toUpperCase()}
                          </span>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              ${paymentLinkSection}

              ${invoice.notes ? `
              <div style="margin-top: 20px; padding-top: 20px; border-top: 1px solid #eeeeee;">
                <p style="margin: 0 0 8px 0; font-size: 13px; color: #888888; font-weight: 600;">Notes</p>
                <p style="margin: 0; font-size: 13px; color: #555555; line-height: 1.5;">${invoice.notes}</p>
              </div>
              ` : ''}
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding: 20px 40px; background-color: #f9fafb; border-top: 1px solid #eeeeee;">
              <p style="margin: 0; font-size: 12px; color: #999999; text-align: center;">
                ${branding.footerText || `This invoice was generated by ${branding.businessName}.`}
              </p>
              ${branding.email ? `<p style="margin: 6px 0 0 0; font-size: 12px; color: #999999; text-align: center;">Contact: ${branding.email}</p>` : ''}
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
  }
}

/**
 * Custom error class for email-related errors
 */
export class EmailError extends Error {
  public readonly code: string;

  constructor(message: string, code: string) {
    super(message);
    this.name = 'EmailError';
    this.code = code;
  }
}
