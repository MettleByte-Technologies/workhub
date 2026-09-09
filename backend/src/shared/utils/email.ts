import nodemailer from 'nodemailer';
import config from '../../config/index';

let transporter: nodemailer.Transporter | null = null;

// Initialize transporter if host, user and pass are provided
if (config.mail.host && config.mail.user && config.mail.pass) {
  transporter = nodemailer.createTransport({
    host: config.mail.host,
    port: config.mail.port,
    secure: config.mail.port === 465, // true for 465, false for other ports
    auth: {
      user: config.mail.user,
      pass: config.mail.pass,
    },
  });
}

/**
 * Sends an invitation email to a newly invited employee.
 * Uses SMTP if configured; otherwise logs a mock email to the console.
 */
export async function sendInvitationEmail(
  toEmail: string,
  temporaryPassword: string,
  companyName: string
): Promise<void> {
  const loginUrl = `${config.frontendUrl}/login`;
  const subject = `Welcome to ${companyName} on WorkHub!`;

  const htmlContent = `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; rounded-lg">
      <h2 style="color: #4f46e5; margin-bottom: 20px;">You've been invited to WorkHub!</h2>
      <p>Hello,</p>
      <p>Your administrator has invited you to join <strong>${companyName}</strong> on WorkHub.</p>
      
      <div style="background-color: #f8fafc; padding: 15px; border-radius: 6px; margin: 20px 0; border: 1px dashed #cbd5e1;">
        <p style="margin: 0 0 10px 0;"><strong>Your Login Credentials:</strong></p>
        <p style="margin: 5px 0;">Email: <code style="background-color: #e2e8f0; padding: 2px 4px; border-radius: 4px;">${toEmail}</code></p>
        <p style="margin: 5px 0;">Temporary Password: <code style="background-color: #e2e8f0; padding: 2px 4px; border-radius: 4px;">${temporaryPassword}</code></p>
      </div>

      <p>Please log in to complete your onboarding profile and set a new password.</p>
      
      <a href="${loginUrl}" style="display: inline-block; background-color: #4f46e5; color: white; padding: 10px 20px; text-decoration: none; border-radius: 6px; font-weight: bold; margin-top: 10px;">
        Log In to WorkHub
      </a>

      <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 30px 0;" />
      <p style="font-size: 12px; color: #64748b;">This is an automated invitation. If you were not expecting this invite, please contact your company administrator.</p>
    </div>
  `;

  const textContent = `
    Welcome to ${companyName} on WorkHub!

    Your administrator has invited you to join their workspace.

    Your Login Credentials:
    Email: ${toEmail}
    Temporary Password: ${temporaryPassword}

    Log in at: ${loginUrl}
  `;

  if (transporter) {
    try {
      await transporter.sendMail({
        from: config.mail.from,
        to: toEmail,
        subject: subject,
        text: textContent,
        html: htmlContent,
      });
      console.log(`✉️ Invitation email sent successfully to: ${toEmail}`);
    } catch (error) {
      console.error('❌ Failed to send invitation email via SMTP:', error);
      logMockEmail(toEmail, subject, textContent);
    }
  } else {
    logMockEmail(toEmail, subject, textContent);
  }
}

function logMockEmail(to: string, subject: string, text: string) {
  console.log('\n======================================================');
  console.log('📬  MOCK EMAIL SENT (SMTP not configured)');
  console.log(`To:      ${to}`);
  console.log(`From:    ${config.mail.from}`);
  console.log(`Subject: ${subject}`);
  console.log('------------------------------------------------------');
  console.log(text.trim());
  console.log('======================================================\n');
}

/**
 * Sends an email with one or more attachments.
 * Uses SMTP if configured; otherwise logs a mock email representation to the console.
 */
export async function sendEmailWithAttachment(
  toEmail: string,
  subject: string,
  htmlContent: string,
  textContent: string,
  attachments: Array<{ filename: string; content: Buffer; contentType: string }>
): Promise<void> {
  if (transporter) {
    try {
      await transporter.sendMail({
        from: config.mail.from,
        to: toEmail,
        subject: subject,
        text: textContent,
        html: htmlContent,
        attachments: attachments.map((att) => ({
          filename: att.filename,
          content: att.content,
          contentType: att.contentType,
        })),
      });
      console.log(`✉️ Email with attachment sent successfully to: ${toEmail}`);
    } catch (error) {
      console.error('❌ Failed to send email via SMTP:', error);
      logMockEmailWithAttachment(toEmail, subject, textContent, attachments);
    }
  } else {
    logMockEmailWithAttachment(toEmail, subject, textContent, attachments);
  }
}

function logMockEmailWithAttachment(
  to: string,
  subject: string,
  text: string,
  attachments: Array<{ filename: string }>
) {
  console.log('\n======================================================');
  console.log('📬  MOCK EMAIL SENT WITH ATTACHMENT (SMTP not configured)');
  console.log(`To:          ${to}`);
  console.log(`From:        ${config.mail.from}`);
  console.log(`Subject:     ${subject}`);
  console.log(`Attachments: ${attachments.map((a) => a.filename).join(', ')}`);
  console.log('------------------------------------------------------');
  console.log(text.trim());
  console.log('======================================================\n');
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export interface TaskAssignmentEmailData {
  toEmail: string;
  employeeName: string;
  projectName: string;
  taskName: string;
  dueDate: string | null;
  description: string | null;
}

/**
 * Sends a notification email to an employee when they are assigned to a task.
 * Uses SMTP if configured; otherwise logs a mock email representation to the console.
 */
export async function sendTaskAssignmentEmail(
  data: TaskAssignmentEmailData
): Promise<void> {
  const taskLink = `${config.frontendUrl}/tasks`;
  const subject = `New Task Assigned - ${data.taskName}`;
  const dueDateDisplay = data.dueDate || 'No due date';
  const descriptionDisplay = data.description || 'No description provided';

  const htmlContent = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 8px; color: #1e293b; background-color: #ffffff;">
      <h2 style="color: #4f46e5; margin-top: 0; margin-bottom: 16px;">New Task Assigned</h2>
      <p style="font-size: 15px; line-height: 1.5; margin-bottom: 12px;">Hi ${escapeHtml(data.employeeName)},</p>
      <p style="font-size: 15px; line-height: 1.5; margin-bottom: 20px;">You have been assigned to a new task in <strong>${escapeHtml(data.projectName)}</strong>.</p>
      
      <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 16px; margin-bottom: 24px;">
        <p style="margin: 0 0 10px 0; font-size: 14px;"><strong>Task:</strong> ${escapeHtml(data.taskName)}</p>
        <p style="margin: 0 0 10px 0; font-size: 14px;"><strong>Due Date:</strong> ${escapeHtml(dueDateDisplay)}</p>
        <p style="margin: 0; font-size: 14px;"><strong>Description:</strong> ${escapeHtml(descriptionDisplay)}</p>
      </div>

      <p style="margin-bottom: 24px;">
        <a href="${taskLink}" style="display: inline-block; background-color: #4f46e5; color: #ffffff; padding: 10px 20px; text-decoration: none; border-radius: 6px; font-weight: 600; font-size: 14px;">
          View in WorkHub
        </a>
      </p>

      <p style="font-size: 14px; line-height: 1.5; color: #64748b; margin-top: 24px; margin-bottom: 0;">
        Thanks,<br />
        WorkHub Team
      </p>
    </div>
  `;

  const textContent = `Hi ${data.employeeName},

You have been assigned to a new task in ${data.projectName}.

**Task:** ${data.taskName}
**Due Date:** ${dueDateDisplay}
**Description:** ${descriptionDisplay}

**View in WorkHub:** ${taskLink}

Thanks,
WorkHub Team`;

  if (transporter) {
    try {
      await transporter.sendMail({
        from: config.mail.from,
        to: data.toEmail,
        subject: subject,
        text: textContent,
        html: htmlContent,
      });
      console.log(`✉️ Task assignment email sent successfully to: ${data.toEmail}`);
    } catch (error) {
      console.error(`❌ Failed to send task assignment email via SMTP to ${data.toEmail}:`, error);
      logMockEmail(data.toEmail, subject, textContent);
    }
  } else {
    logMockEmail(data.toEmail, subject, textContent);
  }
}
