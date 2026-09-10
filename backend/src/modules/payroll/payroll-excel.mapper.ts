import type { ExcelColumn } from '../../shared/file-generation/excel-builder.service';
import type { PayrollPreviewResponse } from './payroll.schema';

export const payrollExcelColumns: ExcelColumn[] = [
  { header: 'Transaction Type', key: 'transactionType', width: 16 },
  { header: 'Beneficiary Code', key: 'beneficiaryCode', width: 18 },
  { header: 'Value Date', key: 'valueDate', width: 14 },
  { header: 'Debit A/C Number', key: 'debitAccountNumber', width: 18 },
  { header: 'Transaction Amount', key: 'transactionAmount', width: 18 },
  { header: 'Beneficiary Name', key: 'beneficiaryName', width: 24 },
  { header: 'Beneficiary A/c No.', key: 'beneficiaryAccountNo', width: 20 },
  { header: 'IFSC Code', key: 'ifscCode', width: 14 },
  { header: 'Bene Email ID', key: 'beneficiaryEmail', width: 26 },
  { header: 'Bene Mobile No', key: 'beneMobileNo', width: 18 },
  { header: 'Customer Ref No.', key: 'customerRefNo', width: 20 },
  { header: 'Payment Narration', key: 'paymentNarration', width: 28 },
];

export function mapPayrollToExcelRows(data: PayrollPreviewResponse, year?: number, month?: number) {
  const codeMap: Record<string, string> = {
    NEFT: 'N',
    IMPS: 'IMPS',
    IFTO: 'I',
    RTGS: 'R',
  };
  const transCode = codeMap[data.company.transactionType] || data.company.transactionType;

  const targetYear = year ?? data.year ?? new Date().getFullYear();
  const targetMonth = month ?? data.month ?? (new Date().getMonth() + 1);
  const monthsShort = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
  ];
  const monthShort = monthsShort[targetMonth - 1] || 'Jan';
  const shortenedNarration = `Salary ${monthShort} ${targetYear}`;

  return data.employees.map((emp) => ({
    transactionType: transCode,
    beneficiaryCode: data.company.beneficiaryCode ?? '',
    valueDate: data.company.valueDate,
    debitAccountNumber: data.company.debitAccountNumber,
    transactionAmount: Math.round(emp.netSalary),
    beneficiaryName: emp.beneficiaryName,
    beneficiaryAccountNo: emp.beneficiaryAccountNo,
    ifscCode: emp.ifscCode,
    beneficiaryEmail: emp.beneficiaryEmail ?? '',
    beneMobileNo: emp.beneMobileNo ?? '',
    customerRefNo: emp.customerRefNo,
    paymentNarration: shortenedNarration,
  }));
}