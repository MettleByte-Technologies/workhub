import { Resend } from 'resend';
import { formatReminderDates } from './work-log-reminder.dates';

export interface ReminderNotification {
  toEmail: string;
  name: string;
  missingDates: readonly string[];
  link: string;
}

export interface DeliveryResult {
  channel: 'slack' | 'email';
  status: 'sent' | 'failed';
  fallbackFrom: 'slack' | null;
  errorMessage: string | null;
}

export interface NotificationSender {
  sendSlackDm(email: string, text: string): Promise<void>;
  sendEmail(to: string, subject: string, text: string, html: string): Promise<void>;
}

export const WORK_LOG_EMAIL_SUBJECT = 'Work log pending';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function formatSlackMessage(
  name: string,
  missingDates: readonly string[],
  link: string
): string {
  const formattedDates = formatReminderDates(missingDates);
  return `Hi ${name}, your work log is missing for: ${formattedDates}.\nPlease submit it here: ${link}`;
}

export function formatEmailMessage(
  name: string,
  missingDates: readonly string[],
  link: string
): { subject: string; text: string; html: string } {
  const formattedDates = formatReminderDates(missingDates);

  const text = [
    `Hi ${name},`,
    '',
    'Your work log is missing for the following date(s):',
    formattedDates,
    '',
    `Please submit it here: ${link}`,
    '',
    'If you have already submitted it, please ignore this message.',
    '',
    'Thank you',
  ].join('\n');

  const safeName = escapeHtml(name);
  const safeDates = escapeHtml(formattedDates);
  const safeLink = escapeHtml(link);

  const html = [
    `<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1e293b; line-height: 1.6;">`,
    `  <p>Hi ${safeName},</p>`,
    `  <p>Your work log is missing for the following date(s):<br /><strong>${safeDates}</strong></p>`,
    `  <p>Please submit it here: <a href="${safeLink}" style="color: #4f46e5;">${safeLink}</a></p>`,
    `  <p>If you have already submitted it, please ignore this message.</p>`,
    `  <p>Thank you</p>`,
    `</div>`,
  ].join('\n');

  return {
    subject: WORK_LOG_EMAIL_SUBJECT,
    text,
    html,
  };
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}

/**
 * Dispatches a reminder using Slack (with Resend fallback) or email directly.
 * Never throws; returns the final delivery outcome for logging.
 */
export async function deliverReminder(
  notification: ReminderNotification,
  options: {
    useSlack: boolean;
    sender: NotificationSender;
  }
): Promise<DeliveryResult> {
  const { useSlack, sender } = options;
  const emailContent = formatEmailMessage(
    notification.name,
    notification.missingDates,
    notification.link
  );

  if (useSlack) {
    const slackText = formatSlackMessage(
      notification.name,
      notification.missingDates,
      notification.link
    );

    try {
      await sender.sendSlackDm(notification.toEmail, slackText);
      return {
        channel: 'slack',
        status: 'sent',
        fallbackFrom: null,
        errorMessage: null,
      };
    } catch (slackError) {
      const slackErrorMsg = `Slack failed: ${getErrorMessage(slackError)}`;

      try {
        await sender.sendEmail(
          notification.toEmail,
          emailContent.subject,
          emailContent.text,
          emailContent.html
        );
        return {
          channel: 'email',
          status: 'sent',
          fallbackFrom: 'slack',
          errorMessage: slackErrorMsg,
        };
      } catch (emailError) {
        return {
          channel: 'email',
          status: 'failed',
          fallbackFrom: 'slack',
          errorMessage: `${slackErrorMsg}; Email fallback failed: ${getErrorMessage(emailError)}`,
        };
      }
    }
  }

  try {
    await sender.sendEmail(
      notification.toEmail,
      emailContent.subject,
      emailContent.text,
      emailContent.html
    );
    return {
      channel: 'email',
      status: 'sent',
      fallbackFrom: null,
      errorMessage: null,
    };
  } catch (emailError) {
    return {
      channel: 'email',
      status: 'failed',
      fallbackFrom: null,
      errorMessage: getErrorMessage(emailError),
    };
  }
}

interface SlackApiResponse {
  ok: boolean;
  error?: string;
  user?: { id?: string };
}

export class SlackNotificationAdapter {
  constructor(private readonly botToken: string | null) {}

  async sendDm(email: string, text: string): Promise<void> {
    if (!this.botToken) {
      throw new Error('SLACK_BOT_TOKEN is not configured');
    }

    const lookupUrl = `https://slack.com/api/users.lookupByEmail?email=${encodeURIComponent(email)}`;
    const lookupRes = await fetch(lookupUrl, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${this.botToken}`,
      },
    });

    if (!lookupRes.ok) {
      throw new Error(`Slack users.lookupByEmail HTTP ${lookupRes.status}`);
    }

    const lookupData = (await lookupRes.json()) as SlackApiResponse;
    if (!lookupData.ok || !lookupData.user?.id) {
      throw new Error(`Slack users.lookupByEmail error: ${lookupData.error || 'user_not_found'}`);
    }

    const postRes = await fetch('https://slack.com/api/chat.postMessage', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.botToken}`,
        'Content-Type': 'application/json; charset=utf-8',
      },
      body: JSON.stringify({
        channel: lookupData.user.id,
        text,
      }),
    });

    if (!postRes.ok) {
      throw new Error(`Slack chat.postMessage HTTP ${postRes.status}`);
    }

    const postData = (await postRes.json()) as SlackApiResponse;
    if (!postData.ok) {
      throw new Error(`Slack chat.postMessage error: ${postData.error || 'unknown_error'}`);
    }
  }
}

export class ResendNotificationAdapter {
  private readonly client: Resend | null;

  constructor(
    private readonly apiKey: string | null,
    private readonly fromAddress: string
  ) {
    this.client = apiKey ? new Resend(apiKey) : null;
  }

  async sendEmail(to: string, subject: string, text: string, html: string): Promise<void> {
    if (!this.client || !this.apiKey) {
      throw new Error('RESEND_API_KEY is not configured');
    }

    const { error } = await this.client.emails.send({
      from: this.fromAddress,
      to,
      subject,
      text,
      html,
    });

    if (error) {
      throw new Error(`Resend API error: ${error.message || JSON.stringify(error)}`);
    }
  }
}

export class CompositeNotificationSender implements NotificationSender {
  private readonly slack: SlackNotificationAdapter;
  private readonly resend: ResendNotificationAdapter;

  constructor(options: {
    slackBotToken: string | null;
    resendApiKey: string | null;
    fromEmail: string;
  }) {
    this.slack = new SlackNotificationAdapter(options.slackBotToken);
    this.resend = new ResendNotificationAdapter(options.resendApiKey, options.fromEmail);
  }

  async sendSlackDm(email: string, text: string): Promise<void> {
    await this.slack.sendDm(email, text);
  }

  async sendEmail(to: string, subject: string, text: string, html: string): Promise<void> {
    await this.resend.sendEmail(to, subject, text, html);
  }
}
