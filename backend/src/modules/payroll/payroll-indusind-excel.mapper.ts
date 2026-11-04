import type { ExcelColumn } from '../../shared/file-generation/excel-builder.service';
import type { CompanyPayrollData } from './payroll.service';

export const indusindPayrollExcelColumns: ExcelColumn[] = [
  { header: 'Transaction Type', key: 'transaction_type', width: 18 },
  { header: 'Beneficiary Code', key: 'beneficiary_code', width: 18 },
  { header: 'Value Date', key: 'value_date', width: 14 },
  { header: 'Debit A/C Number', key: 'debit_acc_no', width: 20 },
  { header: 'Transaction Amount', key: 'transaction_amount', width: 20 },
  { header: 'Beneficiary Name', key: 'beneficiary_name', width: 28 },
  { header: 'Beneficiary A/c No.', key: 'beneficiary_acc_no', width: 24 },
  { header: 'IFSC Code', key: 'ifsc_code', width: 16 },
  { header: 'Bene Email ID', key: 'bene_email_id', width: 28 },
  { header: 'bene Mobile No', key: 'bene_mobile_no', width: 18 },
  { header: 'Customer Ref No.', key: 'customer_ref_no', width: 20 },
  { header: 'Payment Narration', key: 'payment_narration', width: 24 },
];

/**
 * Maps raw company transaction type string to IndusInd valid code ('N', 'IMPS', 'I', 'R').
 */
export function resolveIndusindTransactionType(rawType?: string): 'N' | 'IMPS' | 'I' | 'R' {
  const normalized = (rawType || '').trim().toUpperCase();
  if (normalized === 'NEFT' || normalized === 'N') return 'N';
  if (normalized === 'IMPS') return 'IMPS';
  if (normalized === 'IFTO' || normalized === 'I') return 'I';
  if (normalized === 'RTGS' || normalized === 'R') return 'R';
  return 'N'; // default fallback to NEFT
}

/**
 * Formats a mobile number to 12 digits by prepending country code '91' when 10 digits are provided.
 */
export function formatIndusindMobile(rawMobile?: string | null): string {
  if (!rawMobile) return '';
  const digits = rawMobile.replace(/\D/g, '');
  if (digits.length === 10) {
    return `91${digits}`;
  }
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits;
  }
  if (digits.length > 12) {
    return digits.slice(-12);
  }
  return digits;
}

export interface IndusindValidationError {
  field: string;
  message: string;
  employeeId?: string;
  employeeName?: string;
}

/**
 * Validates a single payroll record against IndusInd schema constraints.
 */
export function validateIndusindRecord(
  record: {
    transactionType: string;
    beneficiaryCode?: string | null;
    valueDate: string;
    debitAccNo: string;
    amount: number;
    beneficiaryName: string;
    beneficiaryAccNo: string;
    ifscCode: string;
    emailId?: string | null;
    mobileNo?: string | null;
    customerRefNo: string;
    paymentNarration?: string | null;
  }
): Record<string, string> {
  const errors: Record<string, string> = {};

  // 1. Transaction Type (M, 4, AN, 'N' | 'IMPS' | 'I' | 'R')
  if (!['N', 'IMPS', 'I', 'R'].includes(record.transactionType)) {
    errors.transaction_type = 'Transaction Type must be N (NEFT), IMPS, I (IFTO), or R (RTGS)';
  }

  // 2. Beneficiary Code (C, 20, AN)
  if (record.beneficiaryCode && record.beneficiaryCode.length > 20) {
    errors.beneficiary_code = 'Beneficiary Code must not exceed 20 characters';
  }

  // 3. Value Date (M, 10, DD-MM-YYYY)
  if (!record.valueDate || !/^\d{2}-\d{2}-\d{4}$/.test(record.valueDate)) {
    errors.value_date = 'Value Date is required in DD-MM-YYYY format';
  }

  // 4. Debit A/C Number (M, 12, N)
  const debitClean = (record.debitAccNo || '').trim();
  if (!debitClean) {
    errors.debit_acc_no = 'Debit Account Number is required in company bank configuration';
  } else if (!/^\d+$/.test(debitClean)) {
    errors.debit_acc_no = 'Debit Account Number must contain only numeric digits';
  } else if (debitClean.length > 12) {
    errors.debit_acc_no = 'Debit Account Number must not exceed 12 digits';
  }

  // 5. Transaction Amount (M, 15, N)
  if (!record.amount || record.amount <= 0) {
    errors.transaction_amount = 'Transaction Amount must be greater than 0';
  } else if (String(record.amount).length > 15) {
    errors.transaction_amount = 'Transaction Amount must not exceed 15 digits';
  }

  // 6. Beneficiary Name (M, 35, AN)
  const bnfName = (record.beneficiaryName || '').trim();
  if (!bnfName) {
    errors.beneficiary_name = 'Beneficiary Name is required';
  } else if (bnfName.length > 35) {
    errors.beneficiary_name = 'Beneficiary Name must not exceed 35 characters';
  }

  // 7. Beneficiary A/c No. (M, 35, AN)
  const beneAccNo = (record.beneficiaryAccNo || '').trim();
  if (!beneAccNo) {
    errors.beneficiary_acc_no = 'Beneficiary Account Number is required';
  } else if (beneAccNo.length > 35) {
    errors.beneficiary_acc_no = 'Beneficiary Account Number must not exceed 35 characters';
  }

  // 8. IFSC Code (M except for 'I' / IFTO, 11, AN)
  const ifsc = (record.ifscCode || '').trim().toUpperCase();
  if (record.transactionType !== 'I') {
    if (!ifsc) {
      errors.ifsc_code = 'IFSC Code is required for non-internal transfers';
    } else if (ifsc.length !== 11 || !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) {
      errors.ifsc_code = 'IFSC Code must be valid 11-character code (e.g. HDFC0000408)';
    }
  }

  // 9. Bene Email ID (O, 70, AN)
  const email = (record.emailId || '').trim();
  if (email) {
    if (email.length > 70) {
      errors.bene_email_id = 'Beneficiary Email ID must not exceed 70 characters';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.bene_email_id = 'Beneficiary Email ID must be a valid email address';
    }
  }

  // 10. bene Mobile No (O, 12, N)
  const mobile = (record.mobileNo || '').trim();
  if (mobile) {
    if (!/^\d+$/.test(mobile)) {
      errors.bene_mobile_no = 'Mobile Number must contain only numeric digits';
    } else if (mobile.length > 12) {
      errors.bene_mobile_no = 'Mobile Number must not exceed 12 digits';
    }
  }

  // 11. Customer Ref No. (M, 15, AN)
  const custRef = (record.customerRefNo || '').trim();
  if (!custRef) {
    errors.customer_ref_no = 'Customer Reference Number is required (set Bank Customer Ref No in Employee Profile)';
  } else if (custRef.length > 15) {
    errors.customer_ref_no = 'Customer Reference Number must not exceed 15 characters';
  }

  // 12. Payment Narration (O, 20, AN)
  const narr = (record.paymentNarration || '').trim();
  if (narr && narr.length > 20) {
    errors.payment_narration = 'Payment Narration must not exceed 20 characters';
  }

  return errors;
}

/**
 * Maps CompanyPayrollData to rows structured for the IndusInd Bulk Payout Excel.
 */
export function mapPayrollToIndusindExcelRows(
  data: CompanyPayrollData,
  year?: number,
  month?: number
): Record<string, unknown>[] {
  const targetYear = year ?? data.year ?? new Date().getFullYear();
  const targetMonth = month ?? data.month ?? (new Date().getMonth() + 1);
  const yy = String(targetYear).slice(-2);

  const monthsShort = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
  ];
  const monthShort = monthsShort[targetMonth - 1] || 'Jan';
  // Standard narration under 20 chars: "Salary for Jun 26" (17 chars)
  const defaultNarration = `Salary for ${monthShort} ${yy}`.slice(0, 20);

  const txType = resolveIndusindTransactionType(data.company.transactionType);
  const beneCode = (data.company.beneficiaryCode || '').trim().slice(0, 20);
  const debitAccNo = (data.company.debitAccountNumber || '').trim().replace(/\D/g, '').slice(0, 12);

  // If raw DB records are present, derive rows from rawRecords
  if (data.rawRecords && data.rawRecords.length > 0) {
    return data.rawRecords.map((r) => {
      let formattedDate = data.company.valueDate;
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

      // For IFTO ('I'), internal transfer to IndusInd leaves IFSC blank
      const ifsc = txType === 'I' ? '' : (r.bene_ifsc || '').trim().slice(0, 11);
      const mobile = formatIndusindMobile(r.mobile_num);
      const customerRef = (r.bank_customer_ref_no || r.addl_info1 || r.ref_no || '').trim().slice(0, 15);

      return {
        transaction_type: txType,
        beneficiary_code: beneCode,
        value_date: formattedDate,
        debit_acc_no: r.debit_acc_no ? r.debit_acc_no.replace(/\D/g, '').slice(0, 12) : debitAccNo,
        transaction_amount: Math.round(Number(r.amount) || 0),
        beneficiary_name: (r.bnf_name || '').trim().slice(0, 35),
        beneficiary_acc_no: (r.bene_acc_no || '').trim().slice(0, 35),
        ifsc_code: ifsc,
        bene_email_id: (r.email_id || '').trim().slice(0, 70),
        bene_mobile_no: mobile,
        customer_ref_no: customerRef,
        payment_narration: defaultNarration,
      };
    });
  }

  // Derive rows from mapped employees
  return data.employees.map((emp) => {
    const formattedDate = emp.pymtDate || data.company.valueDate;
    const ifsc = txType === 'I' ? '' : (emp.ifscCode || '').trim().slice(0, 11);
    const mobile = formatIndusindMobile(emp.beneMobileNo);
    const customerRef = (emp.bankCustomerRefNo || emp.customerRefNo || emp.refNo || '').trim().slice(0, 15);

    return {
      transaction_type: txType,
      beneficiary_code: beneCode,
      value_date: formattedDate,
      debit_acc_no: emp.debitAccNo ? emp.debitAccNo.replace(/\D/g, '').slice(0, 12) : debitAccNo,
      transaction_amount: Math.round(Number(emp.netSalary) || 0),
      beneficiary_name: (emp.beneficiaryName || '').trim().slice(0, 35),
      beneficiary_acc_no: (emp.beneficiaryAccountNo || '').trim().slice(0, 35),
      ifsc_code: ifsc,
      bene_email_id: (emp.beneficiaryEmail || '').trim().slice(0, 70),
      bene_mobile_no: mobile,
      customer_ref_no: customerRef,
      payment_narration: defaultNarration,
    };
  });
}
