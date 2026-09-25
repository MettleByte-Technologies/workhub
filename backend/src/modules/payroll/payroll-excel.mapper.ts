import type { ExcelColumn } from '../../shared/file-generation/excel-builder.service';
import type { CompanyPayrollData } from './payroll.service';

export const payrollExcelColumns: ExcelColumn[] = [
  { header: 'PYMT_PROD_TYPE_CODE', key: 'pymt_prod_type_code', width: 22 },
  { header: 'PYMT_MODE', key: 'pymt_mode', width: 14 },
  { header: 'DEBIT_ACC_NO', key: 'debit_acc_no', width: 20 },
  { header: 'BNF_NAME', key: 'bnf_name', width: 26 },
  { header: 'BENE_ACC_NO', key: 'bene_acc_no', width: 22 },
  { header: 'BENE_IFSC', key: 'bene_ifsc', width: 16 },
  { header: 'AMOUNT', key: 'amount', width: 16 },
  { header: 'DEBIT_NARR', key: 'debit_narr', width: 26 },
  { header: 'CREDIT_NARR', key: 'credit_narr', width: 26 },
  { header: 'MOBILE_NUM', key: 'mobile_num', width: 16 },
  { header: 'EMAIL_ID', key: 'email_id', width: 28 },
  { header: 'REMARK', key: 'remark', width: 16 },
  { header: 'PYMT_DATE', key: 'pymt_date', width: 16 },
  { header: 'REF_NO', key: 'ref_no', width: 16 },
  { header: 'ADDL_INFO1', key: 'addl_info1', width: 16 },
  { header: 'ADDL_INFO2', key: 'addl_info2', width: 16 },
  { header: 'ADDL_INFO3', key: 'addl_info3', width: 16 },
  { header: 'ADDL_INFO4', key: 'addl_info4', width: 16 },
  { header: 'ADDL_INFO5', key: 'addl_info5', width: 16 },
];

export function mapPayrollToExcelRows(data: CompanyPayrollData, year?: number, month?: number) {
  if (data.rawRecords && data.rawRecords.length > 0) {
    return data.rawRecords.map((r) => {
      let formattedDate = '';
      if (r.pymt_date instanceof Date) {
        const dd = String(r.pymt_date.getDate()).padStart(2, '0');
        const mm = String(r.pymt_date.getMonth() + 1).padStart(2, '0');
        const yyyy = r.pymt_date.getFullYear();
        formattedDate = `${dd}-${mm}-${yyyy}`;
      } else if (typeof r.pymt_date === 'string' && r.pymt_date) {
        if (/^\d{4}-\d{2}-\d{2}/.test(r.pymt_date)) {
          const [y, m, d] = r.pymt_date.split('T')[0].split('-');
          formattedDate = `${d}-${m}-${y}`;
        } else {
          formattedDate = r.pymt_date;
        }
      }

      return {
        pymt_prod_type_code: r.pymt_prod_type_code ?? 'PAB_VENDOR',
        pymt_mode: r.pymt_mode ?? '',
        debit_acc_no: r.debit_acc_no ?? '',
        bnf_name: r.bnf_name ?? '',
        bene_acc_no: r.bene_acc_no ?? '',
        bene_ifsc: r.bene_ifsc ?? '',
        amount: Math.round(Number(r.amount) || 0),
        debit_narr: r.debit_narr ?? '',
        credit_narr: r.credit_narr ?? '',
        mobile_num: r.mobile_num ?? '',
        email_id: r.email_id ?? '',
        remark: r.remark ?? '',
        pymt_date: formattedDate,
        ref_no: r.ref_no ?? '',
        addl_info1: r.addl_info1 ?? '',
        addl_info2: r.addl_info2 ?? '',
        addl_info3: r.addl_info3 ?? '',
        addl_info4: r.addl_info4 ?? '',
        addl_info5: r.addl_info5 ?? '',
      };
    });
  }

  const targetYear = year ?? data.year ?? new Date().getFullYear();
  const targetMonth = month ?? data.month ?? (new Date().getMonth() + 1);
  const monthsShort = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
  ];
  const monthShort = monthsShort[targetMonth - 1] || 'Jan';
  const defaultNarration = `Salary ${monthShort} ${targetYear}`;

  return data.employees.map((emp) => ({
    pymt_prod_type_code: emp.pymtProdTypeCode ?? 'PAB_VENDOR',
    pymt_mode: emp.pymtMode ?? data.company.transactionType,
    debit_acc_no: emp.debitAccNo ?? data.company.debitAccountNumber,
    bnf_name: emp.beneficiaryName,
    bene_acc_no: emp.beneficiaryAccountNo,
    bene_ifsc: emp.ifscCode,
    amount: Math.round(emp.netSalary),
    debit_narr: emp.debitNarr ?? defaultNarration,
    credit_narr: emp.creditNarr ?? defaultNarration,
    mobile_num: emp.beneMobileNo ?? '',
    email_id: emp.beneficiaryEmail ?? '',
    remark: emp.remark ?? '',
    pymt_date: emp.pymtDate ?? data.company.valueDate,
    ref_no: emp.refNo ?? String(emp.employeeCode ?? emp.customerRefNo ?? ''),
    addl_info1: emp.addlInfo1 ?? '',
    addl_info2: emp.addlInfo2 ?? '',
    addl_info3: emp.addlInfo3 ?? '',
    addl_info4: emp.addlInfo4 ?? '',
    addl_info5: emp.addlInfo5 ?? '',
  }));
}