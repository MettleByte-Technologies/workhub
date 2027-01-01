import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';
import { z } from 'zod';

// Load environment variables from .env file
dotenv.config();

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PORT: z.coerce.number().default(5000),
    DB_HOST: z.string().min(1, 'DB_HOST is required'),
    DB_PORT: z.coerce.number().default(5432),
    DB_NAME: z.string().min(1, 'DB_NAME is required'),
    DB_USER: z.string().min(1, 'DB_USER is required'),
    DB_PASSWORD: z.string().min(1, 'DB_PASSWORD is required'),
    JWT_ACCESS_SECRET: z.string().min(1, 'JWT_ACCESS_SECRET is required'),
    JWT_REFRESH_SECRET: z.string().min(1, 'JWT_REFRESH_SECRET is required'),
    JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
    JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
    BCRYPT_SALT_ROUNDS: z.coerce.number().default(10),
    CORS_ORIGIN: z.string().default('http://localhost:5173'),
    SMTP_HOST: z.string().optional().or(z.literal('')),
    SMTP_PORT: z.coerce.number().default(587),
    SMTP_USER: z.string().optional().or(z.literal('')),
    SMTP_PASS: z.string().optional().or(z.literal('')),
    SMTP_FROM: z.string().default('WorkHub <no-reply@workhub.com>'),
    RESEND_API_KEY: z.string().optional().or(z.literal('')),
    RESEND_FROM: z.string().optional().or(z.literal('')),
    ENCRYPTION_KEY: z.string().min(32, 'ENCRYPTION_KEY must be 32 chars').default('12345678901234567890123456789012'),
    TELEGRAM_BOT_TOKEN: z.string().optional().or(z.literal('')),
    TELEGRAM_CHAT_ID: z.string().optional().or(z.literal('')),
    HALF_DAY_MIN_HOURS: z.coerce.number().min(0).default(4),
    HALF_DAY_MAX_HOURS: z.coerce.number().positive().default(7),
    ENABLE_LOCAL_CRON: z
      .enum(['true', 'false'])
      .default('false')
      .transform((val) => val === 'true'),
    REMINDER_CRON_SECRET: z.string().optional().or(z.literal('')),
    SLACK_BOT_TOKEN: z.string().optional().or(z.literal('')),
  })
  .refine((data) => data.HALF_DAY_MIN_HOURS < data.HALF_DAY_MAX_HOURS, {
    message: 'HALF_DAY_MIN_HOURS must be less than HALF_DAY_MAX_HOURS',
    path: ['HALF_DAY_MAX_HOURS'],
  });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Invalid environment configuration:');
  console.error(JSON.stringify(parsed.error.format(), null, 2));
  process.exit(1);
}

export const config = {
  env: parsed.data.NODE_ENV,
  port: parsed.data.PORT,
  db: {
    host: parsed.data.DB_HOST,
    port: parsed.data.DB_PORT,
    database: parsed.data.DB_NAME,
    user: parsed.data.DB_USER,
    password: parsed.data.DB_PASSWORD,
  },
  jwt: {
    accessSecret: parsed.data.JWT_ACCESS_SECRET,
    refreshSecret: parsed.data.JWT_REFRESH_SECRET,
    accessExpiresIn: parsed.data.JWT_ACCESS_EXPIRES_IN as jwt.SignOptions['expiresIn'],
    refreshExpiresIn: parsed.data.JWT_REFRESH_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  },
  bcrypt: {
    saltRounds: parsed.data.BCRYPT_SALT_ROUNDS,
  },
  frontendUrl: parsed.data.CORS_ORIGIN,
  cookie: {
    refreshTokenName: 'refreshToken',
    maxAgeMs: 7 * 24 * 60 * 60 * 1000, // 7 days in ms (matching refresh token expiry)
    secure: parsed.data.NODE_ENV === 'production',
    sameSite: 'strict' as const,
  },
  mail: {
    resendApiKey: parsed.data.RESEND_API_KEY || null,
    host: parsed.data.SMTP_HOST || null,
    port: parsed.data.SMTP_PORT,
    user: parsed.data.SMTP_USER || null,
    pass: parsed.data.SMTP_PASS || null,
    from: parsed.data.RESEND_FROM || parsed.data.SMTP_FROM,
  },
  telegram: {
    botToken: parsed.data.TELEGRAM_BOT_TOKEN || '',
    chatId: parsed.data.TELEGRAM_CHAT_ID || '',
  },
  attendance: {
    halfDayMinHours: parsed.data.HALF_DAY_MIN_HOURS,
    halfDayMaxHours: parsed.data.HALF_DAY_MAX_HOURS,
  },
  reminders: {
    timezone: 'Asia/Kolkata' as const,
    localCronSchedule: '0 20 * * 1-5' as const,
    enableLocalCron: parsed.data.ENABLE_LOCAL_CRON,
    cronSecret: parsed.data.REMINDER_CRON_SECRET || null,
  },
  slack: {
    botToken: parsed.data.SLACK_BOT_TOKEN || null,
  },
  encryptionKey: parsed.data.ENCRYPTION_KEY,
} as const;

export type Config = typeof config;
export default config;
