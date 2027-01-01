const assert = require('node:assert/strict');
const path = require('node:path');
require(path.resolve(__dirname, '../node_modules/dotenv')).config({
  path: path.resolve(__dirname, '../.env'),
});
const { Pool } = require(path.resolve(__dirname, '../node_modules/pg'));

const {
  AUTO_HALF_DAY_LEAVE_REASON_PREFIX,
  calculateWorkedHours,
  isHalfDayHours,
  isFullDayHours,
  isWeekendDate,
  HalfDayLeaveSync,
} = require(path.resolve(__dirname, '../dist/modules/leaves/half-day-leave-sync.js'));
const { LeaveRepository } = require(path.resolve(__dirname, '../dist/modules/leaves/leave.repository.js'));
const { HolidayRepository } = require(path.resolve(__dirname, '../dist/modules/holidays/holiday.repository.js'));
const { WorkLogRepository } = require(path.resolve(__dirname, '../dist/modules/work-logs/work-log.repository.js'));
const { WorkLogService } = require(path.resolve(__dirname, '../dist/modules/work-logs/work-log.service.js'));
const appPool = require(path.resolve(__dirname, '../dist/shared/db/pool.js')).default;

const DEFAULT_THRESHOLDS = { halfDayMinHours: 4, halfDayMaxHours: 7 };

function makeFakeAdapters(opts = {}) {
  const created = [];
  const deleted = [];
  let nextId = 1;
  return {
    created,
    deleted,
    leaveStore: {
      hasOverlappingLeave: async () => Boolean(opts.hasOverlap),
      findPendingAutoHalfDayLeaveId: async () => opts.pendingAutoLeaveId ?? null,
      createLeave: async (employeeId, fromDate, toDate, totalDays, reason, createdBy) => {
        if (opts.createError) throw opts.createError;
        const id = `fake-leave-${nextId++}`;
        created.push({ id, employeeId, fromDate, toDate, totalDays, reason, createdBy });
        return id;
      },
      deleteLeave: async (id, modifiedBy) => {
        deleted.push({ id, modifiedBy });
      },
    },
    holidayLookup: {
      checkDuplicateDate: async () => Boolean(opts.isHoliday),
    },
  };
}

async function runUnitTests() {
  // U19: calculateWorkedHours
  assert.equal(calculateWorkedHours('2099-02-09T10:00:00Z', '2099-02-09T16:00:00Z', 60), 5);
  assert.equal(calculateWorkedHours('2099-02-09T10:00:00Z', '2099-02-09T19:00:00Z', 60), 8);
  assert.equal(calculateWorkedHours('2099-02-09T10:00:00Z', '2099-02-09T15:00:00Z', 60), 4);

  // U20: isWeekendDate (UTC-safe)
  assert.equal(isWeekendDate('2099-02-06'), false); // Friday
  assert.equal(isWeekendDate('2099-02-07'), true);  // Saturday
  assert.equal(isWeekendDate('2099-02-08'), true);  // Sunday
  assert.equal(isWeekendDate('2099-02-09'), false); // Monday

  // Pure threshold helpers
  assert.equal(isHalfDayHours(3.99, DEFAULT_THRESHOLDS), false);
  assert.equal(isHalfDayHours(4, DEFAULT_THRESHOLDS), true);
  assert.equal(isHalfDayHours(5.5, DEFAULT_THRESHOLDS), true);
  assert.equal(isHalfDayHours(6.99, DEFAULT_THRESHOLDS), true);
  assert.equal(isHalfDayHours(7, DEFAULT_THRESHOLDS), false);
  assert.equal(isFullDayHours(6.99, DEFAULT_THRESHOLDS), false);
  assert.equal(isFullDayHours(7, DEFAULT_THRESHOLDS), true);
  assert.equal(isFullDayHours(8, DEFAULT_THRESHOLDS), true);

  // U1-U7: boundary tests on weekday, non-holiday
  for (const [hours, expected] of [
    [3.99, 'skipped'],
    [4, 'created'],
    [5.5, 'created'],
    [6.99, 'created'],
    [7, 'skipped'],
    [8, 'skipped'],
    [-1, 'skipped'],
    [NaN, 'skipped'],
  ]) {
    const fake = makeFakeAdapters();
    const sync = new HalfDayLeaveSync(fake.leaveStore, fake.holidayLookup, DEFAULT_THRESHOLDS);
    const res = await sync.syncForWorkLog({
      companyId: 'c1',
      employeeId: 'e1',
      logDate: '2099-02-09', // Monday
      workedHours: hours,
      actorUserId: 'u1',
      trigger: 'create',
    });
    assert.equal(res.action, expected, `Expected ${expected} for ${hours}h`);
    if (expected === 'created') {
      assert.equal(fake.created.length, 1);
      assert.equal(fake.created[0].totalDays, 0.5);
      assert.ok(fake.created[0].reason.startsWith(AUTO_HALF_DAY_LEAVE_REASON_PREFIX));
    } else {
      assert.equal(fake.created.length, 0);
      assert.equal(res.reason, 'not_half_day');
    }
  }

  // U8: custom thresholds
  {
    const custom = { halfDayMinHours: 3, halfDayMaxHours: 6.5 };
    const fake = makeFakeAdapters();
    const sync = new HalfDayLeaveSync(fake.leaveStore, fake.holidayLookup, custom);
    assert.equal(
      (await sync.syncForWorkLog({ companyId: 'c1', employeeId: 'e1', logDate: '2099-02-09', workedHours: 3, actorUserId: 'u1', trigger: 'create' })).action,
      'created'
    );
    assert.equal(
      (await sync.syncForWorkLog({ companyId: 'c1', employeeId: 'e1', logDate: '2099-02-09', workedHours: 6.49, actorUserId: 'u1', trigger: 'create' })).action,
      'created'
    );
    assert.equal(
      (await sync.syncForWorkLog({ companyId: 'c1', employeeId: 'e1', logDate: '2099-02-09', workedHours: 6.5, actorUserId: 'u1', trigger: 'create' })).action,
      'skipped'
    );
  }

  // U9 & U10: Saturday & Sunday skip
  for (const weekendDate of ['2099-02-07', '2099-02-08']) {
    const fake = makeFakeAdapters();
    const sync = new HalfDayLeaveSync(fake.leaveStore, fake.holidayLookup, DEFAULT_THRESHOLDS);
    const res = await sync.syncForWorkLog({
      companyId: 'c1',
      employeeId: 'e1',
      logDate: weekendDate,
      workedHours: 5,
      actorUserId: 'u1',
      trigger: 'create',
    });
    assert.deepEqual(res, { action: 'skipped', reason: 'weekend' });
    assert.equal(fake.created.length, 0);
  }

  // U12: holiday skip
  {
    const fake = makeFakeAdapters({ isHoliday: true });
    const sync = new HalfDayLeaveSync(fake.leaveStore, fake.holidayLookup, DEFAULT_THRESHOLDS);
    const res = await sync.syncForWorkLog({
      companyId: 'c1',
      employeeId: 'e1',
      logDate: '2099-02-09',
      workedHours: 5,
      actorUserId: 'u1',
      trigger: 'create',
    });
    assert.deepEqual(res, { action: 'skipped', reason: 'holiday' });
  }

  // U13: existing overlapping leave skip
  {
    const fake = makeFakeAdapters({ hasOverlap: true });
    const sync = new HalfDayLeaveSync(fake.leaveStore, fake.holidayLookup, DEFAULT_THRESHOLDS);
    const res = await sync.syncForWorkLog({
      companyId: 'c1',
      employeeId: 'e1',
      logDate: '2099-02-09',
      workedHours: 5,
      actorUserId: 'u1',
      trigger: 'create',
    });
    assert.deepEqual(res, { action: 'skipped', reason: 'leave_already_exists' });
  }

  // U14: 23P01 race condition handled gracefully
  {
    const err23P01 = Object.assign(new Error('overlap'), {
      code: '23P01',
      constraint: 'excl_leave_request_employee_dates_active',
    });
    const fake = makeFakeAdapters({ createError: err23P01 });
    const sync = new HalfDayLeaveSync(fake.leaveStore, fake.holidayLookup, DEFAULT_THRESHOLDS);
    const res = await sync.syncForWorkLog({
      companyId: 'c1',
      employeeId: 'e1',
      logDate: '2099-02-09',
      workedHours: 5,
      actorUserId: 'u1',
      trigger: 'create',
    });
    assert.deepEqual(res, { action: 'skipped', reason: 'leave_already_exists' });
  }

  // U15: unrelated DB error propagates
  {
    const boom = new Error('db down');
    const fake = makeFakeAdapters({ createError: boom });
    const sync = new HalfDayLeaveSync(fake.leaveStore, fake.holidayLookup, DEFAULT_THRESHOLDS);
    await assert.rejects(
      () => sync.syncForWorkLog({ companyId: 'c1', employeeId: 'e1', logDate: '2099-02-09', workedHours: 5, actorUserId: 'u1', trigger: 'create' }),
      /db down/
    );
  }

  // U16: update half-day -> full-day deletes pending auto leave
  {
    const fake = makeFakeAdapters({ pendingAutoLeaveId: 'auto-1' });
    const sync = new HalfDayLeaveSync(fake.leaveStore, fake.holidayLookup, DEFAULT_THRESHOLDS);
    const res = await sync.syncForWorkLog({
      companyId: 'c1',
      employeeId: 'e1',
      logDate: '2099-02-09',
      workedHours: 8,
      actorUserId: 'u1',
      trigger: 'update',
    });
    assert.deepEqual(res, { action: 'deleted', leaveId: 'auto-1' });
    assert.deepEqual(fake.deleted, [{ id: 'auto-1', modifiedBy: 'u1' }]);
  }

  // U17: update half-day -> below min (<4h) does NOT delete pending auto leave
  {
    const fake = makeFakeAdapters({ pendingAutoLeaveId: 'auto-1' });
    const sync = new HalfDayLeaveSync(fake.leaveStore, fake.holidayLookup, DEFAULT_THRESHOLDS);
    const res = await sync.syncForWorkLog({
      companyId: 'c1',
      employeeId: 'e1',
      logDate: '2099-02-09',
      workedHours: 2,
      actorUserId: 'u1',
      trigger: 'update',
    });
    assert.deepEqual(res, { action: 'skipped', reason: 'not_half_day' });
    assert.equal(fake.deleted.length, 0);
  }

  // U18: update half-day -> full-day with no pending auto leave skips
  {
    const fake = makeFakeAdapters({ pendingAutoLeaveId: null });
    const sync = new HalfDayLeaveSync(fake.leaveStore, fake.holidayLookup, DEFAULT_THRESHOLDS);
    const res = await sync.syncForWorkLog({
      companyId: 'c1',
      employeeId: 'e1',
      logDate: '2099-02-09',
      workedHours: 8,
      actorUserId: 'u1',
      trigger: 'update',
    });
    assert.deepEqual(res, { action: 'skipped', reason: 'not_half_day' });
    assert.equal(fake.deleted.length, 0);
  }

  console.log('Unit tests (U1-U20) PASSED');
}

async function runIntegrationTests() {
  const url = new URL(process.env.DATABASE_URL);
  if (url.hostname !== 'localhost' && url.hostname !== '127.0.0.1') {
    throw new Error(`REFUSING to run DB tests against non-local host: ${url.hostname}`);
  }

  const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: false });
  const createdWorkLogIds = [];
  const createdLeaveIds = [];
  const createdHolidayIds = [];

  try {
    const fixRes = await pool.query(`
      SELECT e.id AS employee_id, e.user_id, e.company_id
      FROM employee e
      JOIN app_user u ON u.id = e.user_id
      WHERE e.is_deleted = false AND u.is_deleted = false AND u.status = 'active'
      LIMIT 1
    `);
    assert.ok(fixRes.rows[0], 'Expected at least one active employee in local DB');
    const { employee_id: empId, user_id: userId, company_id: companyId } = fixRes.rows[0];

    const leaveRepo = new LeaveRepository();
    const holidayRepo = new HolidayRepository();
    const workLogRepo = new WorkLogRepository();
    const sync = new HalfDayLeaveSync(leaveRepo, holidayRepo, DEFAULT_THRESHOLDS);
    const service = new WorkLogService(workLogRepo, sync);

    const getLeavesForDate = async (dateStr) => {
      const r = await pool.query(
        `SELECT id, total_days::float AS total_days, status, reason, is_deleted
         FROM leave_request
         WHERE employee_id = $1 AND from_date = $2::date AND to_date = $2::date AND is_deleted = false`,
        [empId, dateStr]
      );
      return r.rows;
    };

    // Synthetic far-future dates in Feb 2099
    const mon = '2099-02-09'; // Monday
    const tue = '2099-02-10'; // Tuesday (manual leave exists)
    const sat = '2099-02-07'; // Saturday
    const sun = '2099-02-08'; // Sunday
    const hol = '2099-02-11'; // Wednesday (active holiday)
    const delHol = '2099-02-12'; // Thursday (soft-deleted holiday)
    const fri = '2099-02-13'; // Friday (8h -> 5h -> 6h -> 8h)
    const mon2 = '2099-02-16'; // Monday (approved auto leave stays on edit to 8h)
    const tue2 = '2099-02-17'; // Tuesday (manual pending half-day leave stays on edit to 8h)

    // Clean any leftover synthetic rows before running
    await pool.query(
      `DELETE FROM leave_request WHERE employee_id = $1 AND from_date BETWEEN '2099-02-01' AND '2099-02-28'`,
      [empId]
    );
    await pool.query(
      `DELETE FROM work_log WHERE employee_id = $1 AND log_date BETWEEN '2099-02-01' AND '2099-02-28'`,
      [empId]
    );
    await pool.query(
      `DELETE FROM holiday WHERE company_id = $1 AND holiday_date BETWEEN '2099-02-01' AND '2099-02-28'`,
      [companyId]
    );

    // D1: Create half-day work log (5h) on Monday -> creates 0.5 pending leave
    const wlMon = await service.createWorkLog(userId, {
      logDate: mon,
      entryTime: `${mon}T10:00:00Z`,
      exitTime: `${mon}T16:00:00Z`,
      breakMinutes: 60,
      summary: 'Half day test',
      projectDetails: null,
    });
    createdWorkLogIds.push(wlMon);
    let leaves = await getLeavesForDate(mon);
    assert.equal(leaves.length, 1);
    assert.equal(leaves[0].total_days, 0.5);
    assert.equal(leaves[0].status, 'pending');
    assert.ok(leaves[0].reason.startsWith(AUTO_HALF_DAY_LEAVE_REASON_PREFIX));
    createdLeaveIds.push(leaves[0].id);

    // D2: Existing manual leave on Tuesday -> no duplicate created
    const manualTue = await leaveRepo.createLeave(empId, tue, tue, 0.5, 'Doctor visit', userId);
    createdLeaveIds.push(manualTue);
    const wlTue = await service.createWorkLog(userId, {
      logDate: tue,
      entryTime: `${tue}T10:00:00Z`,
      exitTime: `${tue}T16:00:00Z`,
      breakMinutes: 60,
      summary: 'Half day with existing leave',
      projectDetails: null,
    });
    createdWorkLogIds.push(wlTue);
    leaves = await getLeavesForDate(tue);
    assert.equal(leaves.length, 1);
    assert.equal(leaves[0].id, manualTue);

    // D3: Weekend (Saturday & Sunday) -> no leave created
    for (const d of [sat, sun]) {
      const wl = await service.createWorkLog(userId, {
        logDate: d,
        entryTime: `${d}T10:00:00Z`,
        exitTime: `${d}T16:00:00Z`,
        breakMinutes: 60,
        summary: 'Weekend half day',
        projectDetails: null,
      });
      createdWorkLogIds.push(wl);
      assert.equal((await getLeavesForDate(d)).length, 0, `Expected no leave for weekend ${d}`);
    }

    // D4: Active company holiday -> no leave created
    const holId = await holidayRepo.createHoliday(companyId, 'Test Active Holiday', hol, userId);
    createdHolidayIds.push(holId);
    const wlHol = await service.createWorkLog(userId, {
      logDate: hol,
      entryTime: `${hol}T10:00:00Z`,
      exitTime: `${hol}T16:00:00Z`,
      breakMinutes: 60,
      summary: 'Holiday half day',
      projectDetails: null,
    });
    createdWorkLogIds.push(wlHol);
    assert.equal((await getLeavesForDate(hol)).length, 0);

    // D5: Soft-deleted holiday -> leave IS created
    const delHolId = await holidayRepo.createHoliday(companyId, 'Test Deleted Holiday', delHol, userId);
    createdHolidayIds.push(delHolId);
    await holidayRepo.deleteHoliday(delHolId, userId);
    const wlDelHol = await service.createWorkLog(userId, {
      logDate: delHol,
      entryTime: `${delHol}T10:00:00Z`,
      exitTime: `${delHol}T16:00:00Z`,
      breakMinutes: 60,
      summary: 'Deleted holiday half day',
      projectDetails: null,
    });
    createdWorkLogIds.push(wlDelHol);
    leaves = await getLeavesForDate(delHol);
    assert.equal(leaves.length, 1);
    createdLeaveIds.push(leaves[0].id);

    // D7, D11, D8: 8h -> 5h (creates) -> 6h (no dup) -> 8h (auto-deletes pending auto leave)
    const wlFri = await service.createWorkLog(userId, {
      logDate: fri,
      entryTime: `${fri}T10:00:00Z`,
      exitTime: `${fri}T19:00:00Z`,
      breakMinutes: 60,
      summary: 'Full day initially',
      projectDetails: null,
    });
    createdWorkLogIds.push(wlFri);
    assert.equal((await getLeavesForDate(fri)).length, 0);

    await service.updateWorkLog(wlFri, userId, 'employee', companyId, {
      entryTime: `${fri}T10:00:00Z`,
      exitTime: `${fri}T16:00:00Z`,
      breakMinutes: 60,
      summary: 'Changed to 5h',
      projectDetails: null,
    });
    leaves = await getLeavesForDate(fri);
    assert.equal(leaves.length, 1);
    const autoFriId = leaves[0].id;
    createdLeaveIds.push(autoFriId);

    await service.updateWorkLog(wlFri, userId, 'employee', companyId, {
      entryTime: `${fri}T10:00:00Z`,
      exitTime: `${fri}T17:00:00Z`,
      breakMinutes: 60,
      summary: 'Changed to 6h',
      projectDetails: null,
    });
    leaves = await getLeavesForDate(fri);
    assert.equal(leaves.length, 1);
    assert.equal(leaves[0].id, autoFriId);

    await service.updateWorkLog(wlFri, userId, 'employee', companyId, {
      entryTime: `${fri}T10:00:00Z`,
      exitTime: `${fri}T19:00:00Z`,
      breakMinutes: 60,
      summary: 'Changed back to 8h',
      projectDetails: null,
    });
    assert.equal((await getLeavesForDate(fri)).length, 0);

    // D9: Approved auto-generated leave is NOT deleted on edit to 8h
    const wlMon2 = await service.createWorkLog(userId, {
      logDate: mon2,
      entryTime: `${mon2}T10:00:00Z`,
      exitTime: `${mon2}T16:00:00Z`,
      breakMinutes: 60,
      summary: 'Half day approved leave',
      projectDetails: null,
    });
    createdWorkLogIds.push(wlMon2);
    const mon2Leaves = await getLeavesForDate(mon2);
    assert.equal(mon2Leaves.length, 1);
    createdLeaveIds.push(mon2Leaves[0].id);
    await leaveRepo.approveLeave(mon2Leaves[0].id, userId);

    await service.updateWorkLog(wlMon2, userId, 'admin', companyId, {
      entryTime: `${mon2}T10:00:00Z`,
      exitTime: `${mon2}T19:00:00Z`,
      breakMinutes: 60,
      summary: 'Edited to 8h after leave approved',
      projectDetails: null,
    });
    assert.equal((await getLeavesForDate(mon2)).length, 1);

    // D10: Manual pending half-day leave is NOT deleted on edit to 8h
    const manualTue2 = await leaveRepo.createLeave(empId, tue2, tue2, 0.5, 'Personal errand', userId);
    createdLeaveIds.push(manualTue2);
    const wlTue2 = await service.createWorkLog(userId, {
      logDate: tue2,
      entryTime: `${tue2}T10:00:00Z`,
      exitTime: `${tue2}T16:00:00Z`,
      breakMinutes: 60,
      summary: 'Half day with manual pending leave',
      projectDetails: null,
    });
    createdWorkLogIds.push(wlTue2);

    await service.updateWorkLog(wlTue2, userId, 'employee', companyId, {
      entryTime: `${tue2}T10:00:00Z`,
      exitTime: `${tue2}T19:00:00Z`,
      breakMinutes: 60,
      summary: 'Edited to 8h with manual pending leave',
      projectDetails: null,
    });
    leaves = await getLeavesForDate(tue2);
    assert.equal(leaves.length, 1);
    assert.equal(leaves[0].id, manualTue2);

    console.log('Integration tests (D1-D11) PASSED');
  } finally {
    if (createdWorkLogIds.length > 0) {
      await pool.query('DELETE FROM work_log WHERE id = ANY($1::uuid[])', [createdWorkLogIds]);
    }
    if (createdLeaveIds.length > 0) {
      await pool.query('DELETE FROM leave_request WHERE id = ANY($1::uuid[])', [createdLeaveIds]);
    }
    if (createdHolidayIds.length > 0) {
      await pool.query('DELETE FROM holiday WHERE id = ANY($1::uuid[])', [createdHolidayIds]);
    }
    await pool.end();
    await appPool.end();
  }
}

(async () => {
  await runUnitTests();
  await runIntegrationTests();
  console.log('ALL HALF-DAY LEAVE TESTS PASSED');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
