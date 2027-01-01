const assert = require('node:assert/strict');
const {
  computeMissingDates,
  computeReminderWindowStart,
  formatReminderDates,
} = require('../dist/modules/work-log-reminders/work-log-reminder.dates');
const {
  deliverReminder,
  formatEmailMessage,
  formatSlackMessage,
  SlackNotificationAdapter,
  WORK_LOG_EMAIL_SUBJECT,
} = require('../dist/modules/work-log-reminders/work-log-reminder.notifier');
const {
  WorkLogReminderService,
} = require('../dist/modules/work-log-reminders/work-log-reminder.service');

async function testDatesAndFormatting() {
  // Date formatting
  assert.equal(
    formatReminderDates(['2026-12-28', '2026-12-29']),
    '28 Dec 2026, 29 Dec 2026'
  );

  // Exact Slack message template
  assert.equal(
    formatSlackMessage('Piyush', ['2026-12-28', '2026-12-29'], 'https://app.example.com/work-logs'),
    'Hi Piyush, your work log is missing for: 28 Dec 2026, 29 Dec 2026.\nPlease submit it here: https://app.example.com/work-logs'
  );

  // Exact Email template
  const email = formatEmailMessage(
    'Piyush',
    ['2026-12-28'],
    'https://app.example.com/work-logs'
  );
  assert.equal(email.subject, WORK_LOG_EMAIL_SUBJECT);
  assert.equal(email.subject, 'Work log pending');
  assert.equal(
    email.text,
    [
      'Hi Piyush,',
      '',
      'Your work log is missing for the following date(s):',
      '28 Dec 2026',
      '',
      'Please submit it here: https://app.example.com/work-logs',
      '',
      'If you have already submitted it, please ignore this message.',
      '',
      'Thank you',
    ].join('\n')
  );

  // First 3 working days of Jan 2027 (Fri 1st = WD1, Mon 4th = WD2, Tue 5th = WD3, Wed 6th = WD4)
  assert.equal(computeReminderWindowStart('2027-01-01', new Set()), '2026-12-01');
  assert.equal(computeReminderWindowStart('2027-01-05', new Set()), '2026-12-01');
  assert.equal(computeReminderWindowStart('2027-01-06', new Set()), '2027-01-01');

  // If Jan 1 is a holiday, Jan 6 is only the 3rd working day -> still includes Dec
  assert.equal(computeReminderWindowStart('2027-01-06', new Set(['2027-01-01'])), '2026-12-01');

  // Weekend today -> []
  assert.deepEqual(
    computeMissingDates({
      todayIst: '2027-01-02', // Saturday
      windowStart: '2027-01-01',
      joiningDate: '2026-01-01',
      holidaySet: new Set(),
      workLogDateSet: new Set(),
      leaveRanges: [],
    }),
    []
  );

  // Holiday today -> []
  assert.deepEqual(
    computeMissingDates({
      todayIst: '2027-01-04',
      windowStart: '2027-01-01',
      joiningDate: '2026-01-01',
      holidaySet: new Set(['2027-01-04']),
      workLogDateSet: new Set(),
      leaveRanges: [],
    }),
    []
  );

  // Full-day leave today -> [] even if older dates missing
  assert.deepEqual(
    computeMissingDates({
      todayIst: '2027-01-06',
      windowStart: '2027-01-01',
      joiningDate: '2026-01-01',
      holidaySet: new Set(),
      workLogDateSet: new Set(),
      leaveRanges: [{ fromDate: '2027-01-06', toDate: '2027-01-06', totalDays: 1 }],
    }),
    []
  );

  // Single-day half-day leave (0.5) -> still gets reminded
  assert.deepEqual(
    computeMissingDates({
      todayIst: '2027-01-06',
      windowStart: '2027-01-04',
      joiningDate: '2026-01-01',
      holidaySet: new Set(),
      workLogDateSet: new Set(['2027-01-04', '2027-01-05']),
      leaveRanges: [{ fromDate: '2027-01-06', toDate: '2027-01-06', totalDays: 0.5 }],
    }),
    ['2027-01-06']
  );

  // Multi-day leave with a half day (2.5 days across Mon-Wed) -> covers range, not treated as all partial
  assert.deepEqual(
    computeMissingDates({
      todayIst: '2027-01-07', // Thu
      windowStart: '2027-01-04', // Mon
      joiningDate: '2026-01-01',
      holidaySet: new Set(),
      workLogDateSet: new Set(),
      leaveRanges: [{ fromDate: '2027-01-04', toDate: '2027-01-06', totalDays: 2.5 }],
    }),
    ['2027-01-07']
  );

  // Joining date floor + existing work log excluded
  assert.deepEqual(
    computeMissingDates({
      todayIst: '2027-01-08', // Fri
      windowStart: '2027-01-01',
      joiningDate: '2027-01-06', // Wed
      holidaySet: new Set(),
      workLogDateSet: new Set(['2027-01-07']),
      leaveRanges: [],
    }),
    ['2027-01-06', '2027-01-08']
  );
}

async function testDeliveryAndFallback() {
  // Slack off -> email only
  const calls1 = [];
  const res1 = await deliverReminder(
    { toEmail: 'a@x.com', name: 'A', missingDates: ['2026-12-28'], link: 'https://x/work-logs' },
    {
      useSlack: false,
      sender: {
        async sendSlackDm() { calls1.push('slack'); },
        async sendEmail() { calls1.push('email'); },
      },
    }
  );
  assert.deepEqual(calls1, ['email']);
  assert.deepEqual(res1, { channel: 'email', status: 'sent', fallbackFrom: null, errorMessage: null });

  // Slack on + succeeds -> slack only
  const calls2 = [];
  const res2 = await deliverReminder(
    { toEmail: 'a@x.com', name: 'A', missingDates: ['2026-12-28'], link: 'https://x/work-logs' },
    {
      useSlack: true,
      sender: {
        async sendSlackDm() { calls2.push('slack'); },
        async sendEmail() { calls2.push('email'); },
      },
    }
  );
  assert.deepEqual(calls2, ['slack']);
  assert.deepEqual(res2, { channel: 'slack', status: 'sent', fallbackFrom: null, errorMessage: null });

  // Slack on + fails -> falls back to email
  const calls3 = [];
  const res3 = await deliverReminder(
    { toEmail: 'a@x.com', name: 'A', missingDates: ['2026-12-28'], link: 'https://x/work-logs' },
    {
      useSlack: true,
      sender: {
        async sendSlackDm() { calls3.push('slack'); throw new Error('users_not_found'); },
        async sendEmail() { calls3.push('email'); },
      },
    }
  );
  assert.deepEqual(calls3, ['slack', 'email']);
  assert.equal(res3.channel, 'email');
  assert.equal(res3.status, 'sent');
  assert.equal(res3.fallbackFrom, 'slack');
  assert.match(res3.errorMessage, /users_not_found/);

  // Both fail -> failed, does not throw
  const res4 = await deliverReminder(
    { toEmail: 'a@x.com', name: 'A', missingDates: ['2026-12-28'], link: 'https://x/work-logs' },
    {
      useSlack: true,
      sender: {
        async sendSlackDm() { throw new Error('slack down'); },
        async sendEmail() { throw new Error('resend down'); },
      },
    }
  );
  assert.equal(res4.status, 'failed');
  assert.equal(res4.fallbackFrom, 'slack');
  assert.match(res4.errorMessage, /slack down/);
  assert.match(res4.errorMessage, /resend down/);
}

async function testSlackAdapterNoConversationsOpen() {
  const originalFetch = global.fetch;
  const requestedUrls = [];
  let postBody = null;

  global.fetch = async (url, init) => {
    requestedUrls.push(String(url));
    if (String(url).includes('users.lookupByEmail')) {
      return {
        ok: true,
        json: async () => ({ ok: true, user: { id: 'U12345' } }),
      };
    }
    if (String(url).includes('chat.postMessage')) {
      postBody = JSON.parse(init.body);
      return {
        ok: true,
        json: async () => ({ ok: true }),
      };
    }
    throw new Error(`Unexpected URL: ${url}`);
  };

  try {
    const adapter = new SlackNotificationAdapter('xoxb-test-token');
    await adapter.sendDm('dev@company.com', 'Hello Slack');
    assert.equal(requestedUrls.length, 2);
    assert.ok(requestedUrls[0].includes('users.lookupByEmail'));
    assert.ok(requestedUrls[1].includes('chat.postMessage'));
    assert.ok(!requestedUrls.some((u) => u.includes('conversations.open')));
    assert.deepEqual(postBody, { channel: 'U12345', text: 'Hello Slack' });
  } finally {
    global.fetch = originalFetch;
  }
}

async function testServiceOrchestration() {
  const finalized = [];
  let claimCount = 0;

  const repo = {
    async getSettings() { return { slackRemindersEnabled: false }; },
    async updateSettings() {},
    async getCompaniesForReminder() {
      return [{ id: 'c1', name: 'Acme', slack_reminders_enabled: false }];
    },
    async getReminderEmployees() {
      return [
        { employee_id: 'e1', first_name: 'One', last_name: 'Fail', email: 'one@x.com', joining_date: '2026-01-01' },
        { employee_id: 'e2', first_name: 'Two', last_name: 'Skip', email: 'two@x.com', joining_date: '2026-01-01' },
        { employee_id: 'e3', first_name: 'Three', last_name: 'Ok', email: 'three@x.com', joining_date: '2026-01-01' },
      ];
    },
    async getHolidaysInRange() { return []; },
    async getWorkLogsInRange() { return []; },
    async getLeavesInRange() { return []; },
    async claimReminder(_c, employeeId) {
      claimCount += 1;
      if (employeeId === 'e2') return null; // Already sent / active pending
      return `rem-${employeeId}`;
    },
    async finalizeReminder(id, channel, status, fallbackFrom, errorMessage) {
      finalized.push({ id, channel, status, fallbackFrom, errorMessage });
    },
  };

  const sender = {
    async sendSlackDm() { throw new Error('should not be called'); },
    async sendEmail(to) {
      if (to === 'one@x.com') throw new Error('SMTP/Resend transient failure');
    },
  };

  const service = new WorkLogReminderService(repo, sender, {
    slackConfigured: false,
    resendConfigured: true,
    workLogsUrl: 'https://app.example.com/work-logs',
  });

  // Guard: cannot enable Slack without token
  await assert.rejects(
    () => service.updateSettings('c1', true, 'admin-1'),
    /SLACK_BOT_TOKEN/
  );

  // Run on Friday 2027-01-08 20:00 IST (14:30 UTC)
  const summary = await service.runDailyReminders(new Date('2027-01-08T14:30:00Z'));
  assert.equal(summary.reminderDate, '2027-01-08');
  assert.equal(summary.companiesProcessed, 1);
  assert.equal(summary.employeesChecked, 3);
  assert.equal(claimCount, 3);
  assert.equal(summary.failed, 1);
  assert.equal(summary.sentEmail, 1);
  assert.equal(finalized.length, 2);
  assert.equal(finalized[0].id, 'rem-e1');
  assert.equal(finalized[0].status, 'failed');
  assert.equal(finalized[1].id, 'rem-e3');
  assert.equal(finalized[1].status, 'sent');

  // Test send failure throws 400 BadRequestError
  const failingService = new WorkLogReminderService(
    repo,
    {
      async sendSlackDm() { throw new Error('no slack'); },
      async sendEmail() { throw new Error('RESEND_API_KEY is not configured'); },
    },
    {
      slackConfigured: false,
      resendConfigured: false,
      workLogsUrl: 'https://app.example.com/work-logs',
    }
  );
  await assert.rejects(
    () => failingService.sendTestMessage('c1', 'admin@x.com', 'Admin', new Date('2027-01-08T14:30:00Z')),
    (err) => err.statusCode === 400 && /RESEND_API_KEY/.test(err.message)
  );
}

async function main() {
  await testDatesAndFormatting();
  await testDeliveryAndFallback();
  await testSlackAdapterNoConversationsOpen();
  await testServiceOrchestration();
  console.log('✅ All work-log reminder unit tests passed!');
}

main().catch((err) => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
