const assert = require('node:assert/strict');
const path = require('node:path');
require(path.resolve(__dirname, '../node_modules/dotenv')).config({
  path: path.resolve(__dirname, '../.env'),
});
const { Pool } = require(path.resolve(__dirname, '../node_modules/pg'));

const url = new URL(process.env.DATABASE_URL);
if (url.hostname !== 'localhost' && url.hostname !== '127.0.0.1') {
  throw new Error(`REFUSING to run tests against non-local host: ${url.hostname}`);
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: false });

async function getTestFixture() {
  const res = await pool.query(`
    SELECT e.id AS employee_id, e.user_id, e.company_id, u.email
    FROM employee e
    JOIN app_user u ON u.id = e.user_id
    WHERE e.is_deleted = false AND u.is_deleted = false AND u.status = 'active'
    LIMIT 1
  `);
  assert.ok(res.rows[0], 'Expected at least one active employee in local DB');
  return res.rows[0];
}

async function runTests() {
  const fixture = await getTestFixture();
  const { employee_id: empId, user_id: userId, company_id: companyId, email } = fixture;
  const createdWorkLogIds = [];
  const createdLeaveIds = [];

  try {
    // Use far-future synthetic dates so we never collide with real data
    const wlDate1 = '2099-01-10';
    const wlDate2 = '2099-01-11';
    const tEntry = '2099-01-10T09:00:00Z';
    const tExit = '2099-01-10T18:00:00Z';

    // 1. Create first work log -> succeeds
    const wl1Res = await pool.query(
      'CALL sp_create_work_log($1, $2, $3, $4, $5, $6, $7, $8, NULL)',
      [empId, wlDate1, tEntry, tExit, 60, 'Test WL 1', null, userId]
    );
    const wl1Id = wl1Res.rows[0].p_work_log_id;
    createdWorkLogIds.push(wl1Id);

    // 2. Duplicate work log on same date -> fails with 23505
    await assert.rejects(
      () =>
        pool.query('CALL sp_create_work_log($1, $2, $3, $4, $5, $6, $7, $8, NULL)', [
          empId,
          wlDate1,
          tEntry,
          tExit,
          60,
          'Duplicate WL',
          null,
          userId,
        ]),
      (err) => err.code === '23505'
    );

    // 3. Soft-delete first work log -> creating another on same date succeeds
    await pool.query('CALL sp_delete_work_log($1, $2)', [wl1Id, userId]);
    const wl2Res = await pool.query(
      'CALL sp_create_work_log($1, $2, $3, $4, $5, $6, $7, $8, NULL)',
      [empId, wlDate1, tEntry, tExit, 60, 'Test WL 2 after delete', null, userId]
    );
    const wl2Id = wl2Res.rows[0].p_work_log_id;
    createdWorkLogIds.push(wl2Id);

    // 4. Reject WL2 -> creating WL3 on same date while rejected WL2 exists MUST fail with 23505
    await pool.query(
      `UPDATE work_log SET status = 'rejected', approved_by = $2, approved_at = now() WHERE id = $1`,
      [wl2Id, userId]
    );
    await assert.rejects(
      () =>
        pool.query('CALL sp_create_work_log($1, $2, $3, $4, $5, $6, $7, $8, NULL)', [
          empId,
          wlDate1,
          tEntry,
          tExit,
          60,
          'Duplicate WL while rejected exists',
          null,
          userId,
        ]),
      (err) => err.code === '23505'
    );

    // 5. Editing rejected WL2 in place succeeds and resets status to pending
    await pool.query('CALL sp_update_work_log($1, $2, $3, $4, $5, $6, $7)', [
      wl2Id,
      tEntry,
      tExit,
      30,
      'Resubmitted WL 2',
      null,
      userId,
    ]);
    const wl2Check = await pool.query(
      'SELECT status, approved_by, approved_at FROM work_log WHERE id = $1',
      [wl2Id]
    );
    assert.equal(wl2Check.rows[0].status, 'pending');
    assert.equal(wl2Check.rows[0].approved_by, null);
    assert.equal(wl2Check.rows[0].approved_at, null);

    // 6. Concurrent duplicate work log inserts -> exactly 1 succeeds, 1 fails with 23505
    const concurrentWl = await Promise.allSettled([
      pool.query('CALL sp_create_work_log($1, $2, $3, $4, $5, $6, $7, $8, NULL)', [
        empId,
        wlDate2,
        '2099-01-11T09:00:00Z',
        '2099-01-11T18:00:00Z',
        60,
        'Concurrent WL A',
        null,
        userId,
      ]),
      pool.query('CALL sp_create_work_log($1, $2, $3, $4, $5, $6, $7, $8, NULL)', [
        empId,
        wlDate2,
        '2099-01-11T09:00:00Z',
        '2099-01-11T18:00:00Z',
        60,
        'Concurrent WL B',
        null,
        userId,
      ]),
    ]);
    const wlFulfilled = concurrentWl.filter((r) => r.status === 'fulfilled');
    const wlRejected = concurrentWl.filter((r) => r.status === 'rejected');
    assert.equal(wlFulfilled.length, 1, 'Expected exactly 1 concurrent work log insert to succeed');
    assert.equal(wlRejected.length, 1, 'Expected exactly 1 concurrent work log insert to fail');
    assert.equal(wlRejected[0].reason.code, '23505');
    createdWorkLogIds.push(wlFulfilled[0].value.rows[0].p_work_log_id);

    // 7. Create leave request 2099-05-01..2099-05-03
    const lr1Res = await pool.query(
      'CALL sp_add_leave_request($1, $2, $3, $4, $5, $6, NULL)',
      [empId, '2099-05-01', '2099-05-03', 3, 'Leave 1', userId]
    );
    const lr1Id = lr1Res.rows[0].p_id;
    createdLeaveIds.push(lr1Id);

    // 8. Exact duplicate, partial overlap, contained, and touching boundary date -> all fail with 23P01
    for (const [from, to, label] of [
      ['2099-05-01', '2099-05-03', 'exact duplicate'],
      ['2099-05-02', '2099-05-05', 'partial overlap'],
      ['2099-05-02', '2099-05-02', 'contained single day'],
      ['2099-05-03', '2099-05-05', 'touching end boundary'],
      ['2099-04-29', '2099-05-01', 'touching start boundary'],
    ]) {
      await assert.rejects(
        () =>
          pool.query('CALL sp_add_leave_request($1, $2, $3, $4, $5, $6, NULL)', [
            empId,
            from,
            to,
            1,
            label,
            userId,
          ]),
        (err) => err.code === '23P01',
        `Expected ${label} (${from}..${to}) to fail with 23P01`
      );
    }

    // 9. Reject leave 1 -> creating leave 2 on same dates while rejected leave 1 exists MUST fail with 23P01
    await pool.query('CALL sp_reject_leave_request($1, $2)', [lr1Id, userId]);
    await assert.rejects(
      () =>
        pool.query('CALL sp_add_leave_request($1, $2, $3, $4, $5, $6, NULL)', [
          empId,
          '2099-05-01',
          '2099-05-03',
          3,
          'Duplicate leave while rejected exists',
          userId,
        ]),
      (err) => err.code === '23P01'
    );

    // 10. Create non-overlapping leave 2 -> editing rejected leave 1 onto overlapping dates fails with 23P01
    const lr2Res = await pool.query(
      'CALL sp_add_leave_request($1, $2, $3, $4, $5, $6, NULL)',
      [empId, '2099-05-04', '2099-05-05', 2, 'Non-overlapping leave 2', userId]
    );
    const lr2Id = lr2Res.rows[0].p_id;
    createdLeaveIds.push(lr2Id);

    await assert.rejects(
      () =>
        pool.query('CALL sp_update_leave_request($1, $2, $3, $4, $5, $6)', [
          lr1Id,
          '2099-05-03',
          '2099-05-04',
          2,
          'Conflicting resubmit',
          userId,
        ]),
      (err) => err.code === '23P01'
    );

    // 11. Edit rejected leave 1 onto non-overlapping dates -> succeeds and resets to pending
    await pool.query('CALL sp_update_leave_request($1, $2, $3, $4, $5, $6)', [
      lr1Id,
      '2099-05-10',
      '2099-05-11',
      2,
      'Resubmitted leave 1',
      userId,
    ]);
    const lr1Check = await pool.query(
      'SELECT status, approved_by, approved_at FROM leave_request WHERE id = $1',
      [lr1Id]
    );
    assert.equal(lr1Check.rows[0].status, 'pending');
    assert.equal(lr1Check.rows[0].approved_by, null);
    assert.equal(lr1Check.rows[0].approved_at, null);

    // 12. Bulk import leaves: touching boundary overlapping pending leave fails, valid non-overlapping succeeds
    const importPayload = [
      { email, from_date: '2099-05-05', to_date: '2099-05-06', total_days: 2, reason: 'Overlap pending boundary' },
      { email, from_date: '2099-05-20', to_date: '2099-05-20', total_days: 1, reason: 'Valid import' },
    ];
    const importRes = await pool.query(
      'SELECT * FROM sp_bulk_import_leaves($1::jsonb, $2, $3)',
      [JSON.stringify(importPayload), companyId, userId]
    );
    assert.equal(importRes.rows.length, 2);
    const failedRow = importRes.rows.find((r) => r.import_status === 'failed');
    const successRow = importRes.rows.find((r) => r.import_status === 'success');
    assert.ok(failedRow, 'Expected overlapping boundary import row to fail');
    assert.ok(successRow, 'Expected valid import row to succeed');

    // Track imported leave for cleanup
    const importedIds = await pool.query(
      `SELECT id FROM leave_request WHERE employee_id = $1 AND from_date = '2099-05-20'`,
      [empId]
    );
    for (const row of importedIds.rows) {
      createdLeaveIds.push(row.id);
    }

    // 13. Concurrent duplicate leave inserts -> exactly 1 succeeds, 1 fails with 23P01
    const concurrentLr = await Promise.allSettled([
      pool.query('CALL sp_add_leave_request($1, $2, $3, $4, $5, $6, NULL)', [
        empId,
        '2099-06-01',
        '2099-06-01',
        0.5,
        'Concurrent half-day A',
        userId,
      ]),
      pool.query('CALL sp_add_leave_request($1, $2, $3, $4, $5, $6, NULL)', [
        empId,
        '2099-06-01',
        '2099-06-01',
        0.5,
        'Concurrent half-day B',
        userId,
      ]),
    ]);
    const lrFulfilled = concurrentLr.filter((r) => r.status === 'fulfilled');
    const lrRejected = concurrentLr.filter((r) => r.status === 'rejected');
    assert.equal(lrFulfilled.length, 1, 'Expected exactly 1 concurrent leave insert to succeed');
    assert.equal(lrRejected.length, 1, 'Expected exactly 1 concurrent leave insert to fail');
    assert.equal(lrRejected[0].reason.code, '23P01');
    createdLeaveIds.push(lrFulfilled[0].value.rows[0].p_id);

    // 14. Invalid date order fails with 22007 / check violation
    await assert.rejects(
      () =>
        pool.query('CALL sp_add_leave_request($1, $2, $3, $4, $5, $6, NULL)', [
          empId,
          '2099-07-10',
          '2099-07-05',
          1,
          'Reversed dates',
          userId,
        ]),
      (err) => err.code === '22007'
    );

    console.log('✅ All 14 duplicate-prevention integration checks passed!');
  } finally {
    if (createdWorkLogIds.length > 0) {
      await pool.query('DELETE FROM work_log WHERE id = ANY($1::uuid[])', [createdWorkLogIds]);
    }
    if (createdLeaveIds.length > 0) {
      await pool.query('DELETE FROM leave_request WHERE id = ANY($1::uuid[])', [createdLeaveIds]);
    }
    await pool.end();
  }
}

runTests().catch((err) => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
