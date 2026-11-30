import { type PayrollReportResponse } from "@/lib/finance"

export interface RowValidationResult {
  status: "valid" | "warning" | "invalid"
  errors: Record<string, string>
  warnings: Record<string, string>
}

/**
 * Validates a payroll row against ICICI Bank bulk upload rules.
 */
export function validatePayrollRow(
  emp: PayrollReportResponse["employees"][number],
  companyBank?: PayrollReportResponse["company"]
): RowValidationResult {
  const errors: Record<string, string> = {}
  const warnings: Record<string, string> = {}

  // 1. BNF_NAME - Alphabetic characters only, max 500 chars, not empty
  const bnfName = (emp.beneficiaryName || "").trim()
  if (!bnfName) {
    errors.BNF_NAME = "BNF_NAME: Beneficiary name is required"
  } else if (bnfName.length > 500) {
    errors.BNF_NAME = "BNF_NAME: Must not exceed 500 characters"
  } else if (!/^[A-Za-z\s]+$/.test(bnfName)) {
    errors.BNF_NAME = "BNF_NAME: Must contain only alphabetic characters"
  }

  // 2. BENE_ACC_NO - Numeric only, 9-32 digits, not empty
  const accNo = (emp.beneficiaryAccountNo || "").trim()
  if (!accNo) {
    errors.BENE_ACC_NO = "BENE_ACC_NO: Bank account number is required"
  } else if (!/^\d+$/.test(accNo)) {
    errors.BENE_ACC_NO = "BENE_ACC_NO: Must contain only numeric digits"
  } else if (accNo.length < 9 || accNo.length > 32) {
    errors.BENE_ACC_NO = "BENE_ACC_NO: Must be between 9 and 32 digits"
  }

  // 3. BENE_IFSC - Format: [A-Z]{4}0[A-Z0-9]{6}, exactly 11 chars, not empty
  const ifsc = (emp.ifscCode || "").trim().toUpperCase()
  if (!ifsc) {
    errors.BENE_IFSC = "BENE_IFSC: IFSC code is required"
  } else if (ifsc.length !== 11) {
    errors.BENE_IFSC = "BENE_IFSC: Must be exactly 11 characters"
  } else if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) {
    errors.BENE_IFSC = "BENE_IFSC: Format must be 4 letters, 0, followed by 6 alphanumeric characters"
  }

  // 4. MOBILE_NUM - Numeric only, exactly 10 digits, starts with 6-9, not empty
  const mobile = (emp.beneMobileNo || "").trim()
  if (!mobile) {
    errors.MOBILE_NUM = "MOBILE_NUM: Mobile number is required"
  } else if (!/^[6-9]\d{9}$/.test(mobile)) {
    errors.MOBILE_NUM = "MOBILE_NUM: Must be exactly 10 digits starting with 6-9"
  }

  // 5. EMAIL_ID - Valid email format, max 500 chars, not empty
  const email = (emp.beneficiaryEmail || "").trim()
  if (!email) {
    errors.EMAIL_ID = "EMAIL_ID: Email address is required"
  } else if (email.length > 500) {
    errors.EMAIL_ID = "EMAIL_ID: Must not exceed 500 characters"
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.EMAIL_ID = "EMAIL_ID: Must be a valid email format"
  }

  // 6. AMOUNT - Numeric with up to 2 decimals, must be > 0
  const amount = Number(emp.netSalary)
  if (isNaN(amount) || amount <= 0) {
    errors.AMOUNT = "AMOUNT: Must be a numeric amount greater than 0"
  } else {
    const numStr = String(emp.netSalary)
    if (numStr.includes(".") && numStr.split(".")[1]?.length > 2) {
      errors.AMOUNT = "AMOUNT: Maximum 2 decimal places allowed"
    }
  }

  // Company bank debit account & ICICI beneficiary code check
  const debitAcc = emp.debitAccNo || companyBank?.debitAccountNumber
  if (!debitAcc) {
    errors.DEBIT_ACC_NO = "DEBIT_ACC_NO: Debit account number is required for ICICI account"
  }

  if (companyBank?.bank === "ICICI" && !companyBank?.beneficiaryCode?.trim()) {
    errors.BENEFICIARY_CODE = "BENEFICIARY_CODE: Beneficiary code is required for ICICI account"
  }

  const hasErrors = Object.keys(errors).length > 0
  const hasWarnings = Object.keys(warnings).length > 0

  return {
    status: hasErrors ? "invalid" : hasWarnings ? "warning" : "valid",
    errors,
    warnings,
  }
}

/**
 * Helper to resolve raw transaction type into IndusInd valid code ('N', 'IMPS', 'I', 'R').
 */
export function resolveIndusindTxType(rawType?: string): 'N' | 'IMPS' | 'I' | 'R' {
  const normalized = (rawType || '').trim().toUpperCase()
  if (normalized === 'NEFT' || normalized === 'N') return 'N'
  if (normalized === 'IMPS') return 'IMPS'
  if (normalized === 'IFTO' || normalized === 'I') return 'I'
  if (normalized === 'RTGS' || normalized === 'R') return 'R'
  return 'N'
}

/**
 * Validates a payroll row against IndusInd Bank 12-column bulk upload schema.
 */
export function validateIndusindPayrollRow(
  emp: PayrollReportResponse["employees"][number],
  companyBank?: PayrollReportResponse["company"]
): RowValidationResult {
  const errors: Record<string, string> = {}
  const warnings: Record<string, string> = {}

  const txType = resolveIndusindTxType(companyBank?.transactionType)

  // 1. Transaction Type - Must be one of N, IMPS, I, R (Max length 4)
  if (!['N', 'IMPS', 'I', 'R'].includes(txType)) {
    errors.transaction_type = "Transaction Type: Must be N (NEFT), IMPS, I (IFTO), or R (RTGS)"
  }

  // 2. Beneficiary Code - Optional, max 20 chars
  if (companyBank?.beneficiaryCode && companyBank.beneficiaryCode.length > 20) {
    warnings.beneficiary_code = "Beneficiary Code: Exceeds 20 characters (will be truncated)"
  }

  // 3. Value Date - DD-MM-YYYY format
  const valDate = (emp.pymtDate || companyBank?.valueDate || "").trim()
  if (!valDate || !/^\d{2}-\d{2}-\d{4}$/.test(valDate)) {
    warnings.value_date = "Value Date: Expected DD-MM-YYYY format"
  }

  // 4. Debit A/C Number - Mandatory, numeric, max 12 digits
  const debitAcc = (emp.debitAccNo || companyBank?.debitAccountNumber || "").trim().replace(/\D/g, "")
  if (!debitAcc) {
    errors.debit_acc_no = "Debit A/C Number: Required in company bank settings"
  } else if (debitAcc.length > 12) {
    errors.debit_acc_no = "Debit A/C Number: Must not exceed 12 digits"
  }

  // 5. Transaction Amount - Mandatory, numeric, > 0, max 15 digits
  const amount = Math.round(Number(emp.netSalary) || 0)
  if (isNaN(amount) || amount <= 0) {
    errors.transaction_amount = "Transaction Amount: Must be greater than 0"
  } else if (String(amount).length > 15) {
    errors.transaction_amount = "Transaction Amount: Must not exceed 15 digits"
  }

  // 6. Beneficiary Name - Mandatory, alphanumeric, max 35 chars
  const bnfName = (emp.beneficiaryName || "").trim()
  if (!bnfName) {
    errors.beneficiary_name = "Beneficiary Name: Name is required"
  } else if (bnfName.length > 35) {
    warnings.beneficiary_name = "Beneficiary Name: Exceeds 35 characters (will be truncated)"
  }

  // 7. Beneficiary A/c No. - Mandatory, alphanumeric, max 35 chars
  const beneAccNo = (emp.beneficiaryAccountNo || "").trim()
  if (!beneAccNo) {
    errors.beneficiary_acc_no = "Beneficiary A/c No.: Bank account number is required"
  } else if (beneAccNo.length > 35) {
    errors.beneficiary_acc_no = "Beneficiary A/c No.: Must not exceed 35 characters"
  }

  // 8. IFSC Code - Mandatory for N, IMPS, R; Blank for I (IFTO)
  const ifsc = (emp.ifscCode || "").trim().toUpperCase()
  if (txType !== 'I') {
    if (!ifsc) {
      errors.ifsc_code = "IFSC Code: Required for NEFT, IMPS, and RTGS transfers"
    } else if (ifsc.length !== 11) {
      errors.ifsc_code = "IFSC Code: Must be exactly 11 characters"
    } else if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) {
      errors.ifsc_code = "IFSC Code: Must match standard format (4 letters, 0, 6 alphanumeric)"
    }
  }

  // 9. Bene Email ID - Optional, max 70 chars
  const email = (emp.beneficiaryEmail || "").trim()
  if (email) {
    if (email.length > 70) {
      warnings.bene_email_id = "Bene Email ID: Exceeds 70 characters (will be truncated)"
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      warnings.bene_email_id = "Bene Email ID: Invalid email format"
    }
  }

  // 10. bene Mobile No - Optional, numeric, max 12 digits (with 91 prefix)
  const rawMobile = (emp.beneMobileNo || "").trim()
  if (rawMobile) {
    const digitsOnly = rawMobile.replace(/\D/g, "")
    if (!digitsOnly) {
      warnings.bene_mobile_no = "bene Mobile No: Must contain numeric digits"
    } else if (digitsOnly.length !== 10 && digitsOnly.length !== 12) {
      warnings.bene_mobile_no = "bene Mobile No: Expected 10 digits or 12 digits with 91 prefix"
    }
  }

  // 11. Customer Ref No. - Mandatory, max 15 chars (sourced from bank_customer_ref_no)
  const customerRef = (emp.bankCustomerRefNo || emp.customerRefNo || emp.refNo || "").trim()
  if (!customerRef) {
    errors.customer_ref_no = "Customer Ref No.: Required. Please configure Bank Customer Ref No in Employee Profile"
  } else if (customerRef.length > 15) {
    errors.customer_ref_no = "Customer Ref No.: Must not exceed 15 characters"
  }

  // 12. Payment Narration - Optional, max 20 chars
  const narr = (emp.debitNarr || `Salary for ${new Date().toLocaleString('default', { month: 'short' })}`).trim()
  if (narr.length > 20) {
    warnings.payment_narration = "Payment Narration: Exceeds 20 characters (will be truncated)"
  }

  const hasErrors = Object.keys(errors).length > 0
  const hasWarnings = Object.keys(warnings).length > 0

  return {
    status: hasErrors ? "invalid" : hasWarnings ? "warning" : "valid",
    errors,
    warnings,
  }
}
