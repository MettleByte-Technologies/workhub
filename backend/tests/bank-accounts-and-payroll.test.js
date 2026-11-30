const assert = require('assert');
const path = require('path');
const { Pool } = require('pg');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { createBankConfigSchema } = require('../dist/modules/finance/finance.schema');
const { PayrollService } = require('../dist/modules/payroll/payroll.service');
const { mapPayrollToExcelRows } = require('../dist/modules/payroll/payroll-excel.mapper');
const {
  mapPayrollToIndusindExcelRows,
  validateIndusindRecord,
} = require('../dist/modules/payroll/payroll-indusind-excel.mapper');
const { BadRequestError, NotFoundError } = require('../dist/shared/utils/errors');

async function testSchemas() {
  // ICICI requires beneficiaryCode and 9-18 numeric digits
  assert.throws(() => {
    createBankConfigSchema.parse({
      label: 'ICICI Main',
      bank: 'ICICI',
      debitAccountNumber: '123456789012',
      transactionType: 'NEFT',
      beneficiaryCode: '',
      isDefault: false,
    });
  });

  // IndusInd ignores / does not require beneficiaryCode
  const indus = createBankConfigSchema.parse({
    label: 'IndusInd Salary',
    bank: 'IndusInd',
    debitAccountNumber: '123456789012',
    transactionType: 'IFTO',
    isDefault: false,
  });
  assert.strictEqual(indus.bank, 'IndusInd');

  // Account number must be 9-18 digits
  assert.throws(() => {
    createBankConfigSchema.parse({
      label: 'Too Short',
      bank: 'IndusInd',
      debitAccountNumber: '12345678',
      transactionType: 'NEFT',
      isDefault: false,
    });
  });
}

async function testPayrollServiceAndMappers() {
  const accounts = [
    {
      id: '01950000-0000-7000-8000-000000000001',
      label: 'ICICI Primary',
      bank: 'ICICI',
      debit_account_number: '111122223333',
      transaction_type: 'NEFT',
      beneficiary_code: 'ICICI01',
      is_default: true,
    },
    {
      id: '01950000-0000-7000-8000-000000000002',
      label: 'IndusInd Payout',
      bank: 'IndusInd',
      debit_account_number: '444455556666',
      transaction_type: 'IFTO',
      beneficiary_code: 'INDUS01',
      is_default: true,
    },
  ];

  const makeMockRepo = (store) => ({
    async getCompanyPayroll(_companyId, _year, _month, accountId, bank) {
      const acc = accountId
        ? store.find((a) => a.id === accountId)
        : store.find((a) => a.bank === bank && a.is_default) || store.find((a) => a.bank === bank);
      return [
        {
          pymt_prod_type_code: 'PAB_VENDOR',
          pymt_mode: acc ? acc.transaction_type : null,
          debit_acc_no: acc ? acc.debit_account_number : null,
          bnf_name: 'Jane Doe',
          bene_acc_no: '987654321098',
          bene_ifsc: 'INDB0000001',
          amount: 50000,
          debit_narr: 'Salary Nov 2026',
          credit_narr: 'Salary Nov 2026',
          mobile_num: '9876543210',
          email_id: 'jane@example.com',
          remark: '',
          pymt_date: '2026-11-30',
          ref_no: '101',
          addl_info1: 'CUSTREF01',
          addl_info2: '',
          addl_info3: '',
          addl_info4: '',
          addl_info5: '',
          bank_customer_ref_no: 'CUSTREF01',
        },
      ];
    },
    async getCompanyBankConfig() {
      return store[0] || null;
    },
    async getCompanyBankConfigById(_companyId, id) {
      return store.find((a) => a.id === id) || null;
    },
    async getDefaultBankConfigForBank(_companyId, bank) {
      return store.find((a) => a.bank === bank && a.is_default) || store.find((a) => a.bank === bank) || null;
    },
    async getPayrollSlipsBatch() {
      return [];
    },
    async getCompanyDetails() {
      return { name: 'Acme', address: null };
    },
    async savePayrollSlip() {},
  });

  const service = new PayrollService(makeMockRepo(accounts));

  // 1. ICICI export rejects IndusInd accountId
  await assert.rejects(
    () =>
      service.getCompanyPayrollReport('comp-1', 2026, 11, {
        bank: 'ICICI',
        accountId: accounts[1].id,
        requireAccount: true,
      }),
    (err) => err instanceof BadRequestError && err.message.includes('IndusInd')
  );

  // 2. IndusInd export rejects ICICI accountId
  await assert.rejects(
    () =>
      service.getCompanyPayrollReport('comp-1', 2026, 11, {
        bank: 'IndusInd',
        accountId: accounts[0].id,
        requireAccount: true,
      }),
    (err) => err instanceof BadRequestError && err.message.includes('ICICI')
  );

  // 3. Unknown accountId throws NotFoundError
  await assert.rejects(
    () =>
      service.getCompanyPayrollReport('comp-1', 2026, 11, {
        bank: 'ICICI',
        accountId: '01950000-0000-7000-8000-000000000999',
        requireAccount: true,
      }),
    (err) => err instanceof NotFoundError
  );

  // 4. Preview when no IndusInd account exists does NOT throw
  const iciciOnlyService = new PayrollService(makeMockRepo([accounts[0]]));
  const previewNoIndus = await iciciOnlyService.getCompanyPayrollReport('comp-1', 2026, 11, {
    bank: 'IndusInd',
    requireAccount: false,
  });
  assert.strictEqual(previewNoIndus.company.accountId, null);
  assert.strictEqual(previewNoIndus.company.bank, 'IndusInd');
  assert.strictEqual(previewNoIndus.employees.length, 1);

  // 5. Export when no IndusInd account exists throws BadRequestError
  await assert.rejects(
    () =>
      iciciOnlyService.getCompanyPayrollReport('comp-1', 2026, 11, {
        bank: 'IndusInd',
        requireAccount: true,
      }),
    (err) => err instanceof BadRequestError
  );

  // 6. ICICI formatter preserves NEFT and debit account
  const iciciData = await service.getCompanyPayrollReport('comp-1', 2026, 11, {
    bank: 'ICICI',
    accountId: accounts[0].id,
    requireAccount: true,
  });
  const iciciRows = mapPayrollToExcelRows(iciciData, 2026, 11);
  assert.strictEqual(iciciRows[0].debit_acc_no, '111122223333');
  assert.strictEqual(iciciRows[0].pymt_mode, 'NEFT');

  // 7. IndusInd formatter maps IFTO -> I and leaves IFSC blank
  const indusData = await service.getCompanyPayrollReport('comp-1', 2026, 11, {
    bank: 'IndusInd',
    accountId: accounts[1].id,
    requireAccount: true,
  });
  const indusRows = mapPayrollToIndusindExcelRows(indusData, 2026, 11);
  assert.strictEqual(indusRows[0].debit_acc_no, '444455556666');
  assert.strictEqual(indusRows[0].beneficiary_code, 'INDUS01');
  assert.strictEqual(indusRows[0].transaction_type, 'I');
  assert.strictEqual(indusRows[0].ifsc_code, '');
  assert.strictEqual(indusRows[0].customer_ref_no, 'CUSTREF01');

  const indusErrs = validateIndusindRecord({
    transactionType: indusRows[0].transaction_type,
    beneficiaryCode: indusRows[0].beneficiary_code,
    valueDate: indusRows[0].value_date,
    debitAccNo: indusRows[0].debit_acc_no,
    amount: indusRows[0].transaction_amount,
    beneficiaryName: indusRows[0].beneficiary_name,
    beneficiaryAccNo: indusRows[0].beneficiary_acc_no,
    ifscCode: indusRows[0].ifsc_code,
    emailId: indusRows[0].bene_email_id,
    mobileNo: indusRows[0].bene_mobile_no,
    customerRefNo: indusRows[0].customer_ref_no,
    paymentNarration: indusRows[0].payment_narration,
  });
  assert.deepStrictEqual(indusErrs, {});
}

async function testDatabaseProceduresAndMigration() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const client = await pool.connect();

  try {
    // Verify active company_bank_config rows respect per-bank defaults and labels
    const migrated = await client.query(
      'SELECT id, company_id, label, bank, is_default FROM company_bank_config WHERE is_deleted = false'
    );
    assert(migrated.rows.length > 0, 'Expected active company_bank_config rows');
    const defaultsPerCompanyBank = new Map();
    for (const row of migrated.rows) {
      assert(row.label && row.label.trim().length > 0, 'Expected non-empty label');
      assert(row.bank === 'ICICI' || row.bank === 'IndusInd', 'Expected valid bank');
      if (row.is_default) {
        const key = `${row.company_id}:${row.bank}`;
        assert(!defaultsPerCompanyBank.has(key), `Duplicate default for ${key}`);
        defaultsPerCompanyBank.set(key, row.id);
      }
    }

    // Run procedural default & isolation tests inside a rolled-back transaction
    await client.query('BEGIN');

    const compRes = await client.query(
      "INSERT INTO company (name) VALUES ('__Test MultiBank Co__') RETURNING id"
    );
    const companyId = compRes.rows[0].id;
    const userRes = await client.query('SELECT id FROM app_user LIMIT 1');
    const userId = userRes.rows[0].id;

    // 1. First ICICI account automatically becomes default
    const icici1 = await client.query(
      "CALL sp_create_company_bank_config($1, 'ICICI Main', 'ICICI', '111111111111', 'NEFT', 'BC01', false, $2, NULL)",
      [companyId, userId]
    );
    const icici1Id = icici1.rows[0].p_id;

    // 2. First IndusInd account automatically becomes default without affecting ICICI default
    const indus1 = await client.query(
      "CALL sp_create_company_bank_config($1, 'IndusInd Main', 'IndusInd', '222222222222', 'IFTO', NULL, false, $2, NULL)",
      [companyId, userId]
    );
    const indus1Id = indus1.rows[0].p_id;

    // 3. Second IndusInd account with is_default = true switches IndusInd default only
    const indus2 = await client.query(
      "CALL sp_create_company_bank_config($1, 'IndusInd Secondary', 'IndusInd', '333333333333', 'NEFT', NULL, true, $2, NULL)",
      [companyId, userId]
    );
    const indus2Id = indus2.rows[0].p_id;

    const listRes = await client.query('SELECT * FROM sp_get_company_bank_configs($1, NULL)', [
      companyId,
    ]);
    const byId = Object.fromEntries(listRes.rows.map((r) => [r.id, r]));
    assert.strictEqual(byId[icici1Id].is_default, true);
    assert.strictEqual(byId[indus1Id].is_default, false);
    assert.strictEqual(byId[indus2Id].is_default, true);

    // 4. Deleting default IndusInd promotes remaining IndusInd account
    await client.query('CALL sp_delete_company_bank_config($1, $2, $3)', [
      indus2Id,
      companyId,
      userId,
    ]);
    const afterDelRes = await client.query(
      "SELECT * FROM sp_get_company_bank_configs($1, 'IndusInd')",
      [companyId]
    );
    assert.strictEqual(afterDelRes.rows.length, 1);
    assert.strictEqual(afterDelRes.rows[0].id, indus1Id);
    assert.strictEqual(afterDelRes.rows[0].is_default, true);

    await client.query('ROLLBACK');
  } finally {
    client.release();
    await pool.end();
  }
}

(async () => {
  await testSchemas();
  await testPayrollServiceAndMappers();
  await testDatabaseProceduresAndMigration();
  console.log('ALL_BANK_ACCOUNT_AND_PAYROLL_TESTS_PASSED');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
