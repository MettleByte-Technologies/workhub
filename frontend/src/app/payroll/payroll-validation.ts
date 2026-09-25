import { type PayrollReportResponse } from "@/lib/finance"

export interface RowValidationResult {
  status: "valid" | "warning" | "invalid"
  errors: Record<string, string>
  warnings: Record<string, string>
}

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

  // Optional fields check (warnings only)
  const debitAcc = emp.debitAccNo || companyBank?.debitAccountNumber
  if (!debitAcc) {
    warnings.DEBIT_ACC_NO = "DEBIT_ACC_NO: Debit account number not configured in company bank settings"
  }

  const hasErrors = Object.keys(errors).length > 0
  const hasWarnings = Object.keys(warnings).length > 0

  return {
    status: hasErrors ? "invalid" : hasWarnings ? "warning" : "valid",
    errors,
    warnings,
  }
}
