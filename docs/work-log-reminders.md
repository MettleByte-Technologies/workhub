# Feature: Work Log Reminders

## Overview
Employees submit their daily work log at the end of the day, around 7:00 PM. This feature reminds employees about missing logs, for today and earlier dates. Past logs can be submitted late. Email is the default channel; Slack is optional.

## Reminder schedule (proposed)
- **Time:** set by `REMINDER_TIME` in `.env`; default `20:00` IST (`Asia/Kolkata`)
- **Days:** Monday to Friday
- **Skip:** dates in the holiday table (no reminders to anyone) and employees who submitted full-day leave for that date (partial leave still gets a reminder; rejected or cancelled leave does not count)
- **Cron:** built from `REMINDER_TIME` (`20:00` becomes `0 20 * * 1-5`), with the timezone set explicitly
- **Changing the time:** edit `.env` and restart the backend
- **Validation:** `HH:mm`, 24-hour format; the app fails at startup if invalid

## Missing dates
- Today and any earlier working day of the current month
- During the first 3 working days of a month, the previous month is also checked
- Weekends, holidays, full-day leave and dates before joining are excluded
- On a weekend or holiday, nothing is sent
- An employee on full-day leave today gets nothing; older logs are picked up on the next working day

## Channels
| Slack toggle | Behaviour |
|---|---|
| Off (default) | Send email |
| On | Send Slack DM; send email if Slack fails |

## Admin settings
- "Send reminders via Slack" toggle, off by default
- Toggle disabled if no Slack token is configured
- "Send test message" button
- Only admins can view or change these settings (checked on the server)

## Flow
1. The daily job runs.
2. If today (IST) is in the holiday table, it stops.
3. Otherwise, it finds active employees with missing logs (see below).
4. It sends each one a single reminder listing all missing dates.
5. It records the result.

## Technical notes
- **Stack:** React, Node.js, PostgreSQL
- **Slack:** bot token in `.env`; scopes `chat:write`, `users:read`, `users:read.email`
- **Email:** Nodemailer over SMTP
- **Setting:** `slack_reminders_enabled`
- **Duplicates:** at most one reminder per employee per day
- **Errors:** one failed send must not stop the others

## Acceptance criteria
- Employees with no missing dates get no reminder.
- Employees with missing logs get one reminder per working day, listing every missing date.
- A failed Slack message falls back to email.
- No reminders go out on weekends or holidays, or to employees on full-day leave.
