import apiClient from "./api-client"

export type BankType = "ICICI" | "IndusInd"

export const BANK_OPTIONS: readonly BankType[] = ["ICICI", "IndusInd"] as const

export const BANK_FIELD_CONFIG: Record<
  BankType,
  { usesBeneficiaryCode: boolean; beneficiaryCodeRequired: boolean }
> = {
  ICICI: { usesBeneficiaryCode: true, beneficiaryCodeRequired: true },
  IndusInd: { usesBeneficiaryCode: true, beneficiaryCodeRequired: false },
}

export function maskAccountNumber(accountNumber?: string | null): string {
  const clean = (accountNumber || "").trim()
  if (!clean) return "-"
  if (clean.length <= 4) return clean
  return `•••• ${clean.slice(-4)}`
}

export interface BankConfig {
  debitAccountNumber: string
  transactionType: "NEFT" | "IMPS" | "IFTO" | "RTGS"
  beneficiaryCode: string
}

export interface BankConfigAccount {
  id: string
  label: string
  bank: BankType
  debitAccountNumber: string
  transactionType: "NEFT" | "IMPS" | "IFTO" | "RTGS"
  beneficiaryCode: string | null
  isDefault: boolean
}

export interface BankConfigAccountPayload {
  label: string
  bank: BankType
  debitAccountNumber: string
  transactionType: "NEFT" | "IMPS" | "IFTO" | "RTGS"
  beneficiaryCode?: string | null
  isDefault: boolean
}

export interface StandardDeduction {
  id: string
  companyId: string
  description: string
  amount: number
  isActive: boolean
}

export interface EmployeeDeduction {
  id: string
  description: string
  amount: number
  isActive: boolean
}

// Bank Config API calls
export async function getBankConfig(): Promise<BankConfig | null> {
  const res = await apiClient.get<{
    success: boolean
    data: { config: any | null }
  }>("/finance/company-bank-config")
  
  const raw = res.data.data.config
  if (!raw) return null
  return {
    debitAccountNumber: raw.debit_account_number,
    transactionType: raw.transaction_type as "NEFT" | "IMPS" | "IFTO" | "RTGS",
    beneficiaryCode: raw.beneficiary_code,
  }
}

export async function upsertBankConfig(payload: BankConfig): Promise<void> {
  await apiClient.post("/finance/company-bank-config", {
    debitAccountNumber: payload.debitAccountNumber,
    transactionType: payload.transactionType,
    beneficiaryCode: payload.beneficiaryCode,
  })
}

export async function getBankConfigs(bank?: BankType): Promise<BankConfigAccount[]> {
  const res = await apiClient.get<{
    success: boolean
    data: { configs: BankConfigAccount[] }
  }>("/finance/company-bank-configs", {
    params: bank ? { bank } : undefined,
  })
  return res.data.data.configs
}

export async function createBankConfig(
  payload: BankConfigAccountPayload
): Promise<BankConfigAccount> {
  const res = await apiClient.post<{
    success: boolean
    data: { config: BankConfigAccount }
  }>("/finance/company-bank-configs", payload)
  return res.data.data.config
}

export async function updateBankConfig(
  id: string,
  payload: BankConfigAccountPayload
): Promise<BankConfigAccount> {
  const res = await apiClient.put<{
    success: boolean
    data: { config: BankConfigAccount }
  }>(`/finance/company-bank-configs/${id}`, payload)
  return res.data.data.config
}

export async function setDefaultBankConfig(id: string): Promise<void> {
  await apiClient.patch(`/finance/company-bank-configs/${id}/default`)
}

export async function deleteBankConfig(id: string): Promise<void> {
  await apiClient.delete(`/finance/company-bank-configs/${id}`)
}

// Standard Deductions API calls
export async function getStandardDeductions(): Promise<StandardDeduction[]> {
  const res = await apiClient.get<{
    success: boolean
    data: { deductions: any[] }
  }>("/finance/standard-deductions")
  
  return res.data.data.deductions.map((d) => ({
    id: d.id,
    companyId: d.company_id,
    description: d.description,
    amount: parseFloat(d.amount),
    isActive: d.is_active,
  }))
}

export async function createStandardDeduction(payload: {
  description: string
  amount: number
}): Promise<void> {
  await apiClient.post("/finance/standard-deductions", payload)
}

export async function updateStandardDeduction(
  id: string,
  payload: { description: string; amount: number; isActive: boolean }
): Promise<void> {
  await apiClient.put(`/finance/standard-deductions/${id}`, payload)
}

export async function deleteStandardDeduction(id: string): Promise<void> {
  await apiClient.delete(`/finance/standard-deductions/${id}`)
}

// Employee Deductions API calls
export async function getEmployeeDeductions(employeeId: string): Promise<EmployeeDeduction[]> {
  const res = await apiClient.get<{
    success: boolean
    data: { deductions: any[] }
  }>(`/finance/employee-deductions/employee/${employeeId}`)
  
  return res.data.data.deductions.map((d) => ({
    id: d.id,
    description: d.description,
    amount: parseFloat(d.amount),
    isActive: d.is_active,
  }))
}

export async function addEmployeeDeduction(payload: {
  employeeId: string
  description: string
  amount: number
}): Promise<void> {
  await apiClient.post("/finance/employee-deductions", payload)
}

export async function updateEmployeeDeduction(
  id: string,
  payload: { description: string; amount: number; isActive: boolean }
): Promise<void> {
  await apiClient.put(`/finance/employee-deductions/${id}`, payload)
}

export async function deleteEmployeeDeduction(id: string): Promise<void> {
  await apiClient.delete(`/finance/employee-deductions/${id}`)
}

export interface PayrollReportResponse {
  year?: number
  month?: number
  company: {
    accountId?: string | null
    label?: string | null
    bank?: BankType
    debitAccountNumber: string
    transactionType: string
    beneficiaryCode: string | null
    valueDate: string
  }
  employees: Array<{
    employeeId: string
    employeeCode?: number | null
    beneficiaryName: string
    beneficiaryAccountNo: string
    ifscCode: string
    beneficiaryEmail: string
    beneMobileNo: string | null
    customerRefNo: string
    bankCustomerRefNo?: string | null
    grossSalary: number
    totalAdditions: number
    totalDeductions: number
    unpaidLeaveDays: number
    unpaidLeaveDeduction: number
    netSalary: number
    pymtProdTypeCode?: string
    pymtMode?: string
    debitAccNo?: string
    debitNarr?: string
    creditNarr?: string
    remark?: string
    pymtDate?: string
    refNo?: string
    addlInfo1?: string
    addlInfo2?: string
    addlInfo3?: string
    addlInfo4?: string
    addlInfo5?: string
  }>
  rawRecords?: any[]
}

export async function getPayrollReport(
  year: number,
  month: number,
  bank?: BankType,
  accountId?: string | null
): Promise<PayrollReportResponse> {
  const res = await apiClient.get<{
    success: boolean
    data: PayrollReportResponse
  }>("/payroll", {
    params: {
      year,
      month,
      ...(bank ? { bank } : {}),
      ...(accountId ? { accountId } : {}),
    },
  })
  return res.data.data
}

export async function downloadPayrollExcel(
  year: number,
  month: number,
  accountId?: string | null
): Promise<Blob> {
  const res = await apiClient.get("/payroll/download", {
    params: {
      year,
      month,
      ...(accountId ? { accountId } : {}),
    },
    responseType: "blob",
  })
  return res.data
}

export const downloadIciciPayrollExcel = downloadPayrollExcel

export async function downloadIndusindPayrollExcel(
  year: number,
  month: number,
  accountId?: string | null
): Promise<Blob> {
  const res = await apiClient.get("/payroll/download-indusind", {
    params: {
      year,
      month,
      ...(accountId ? { accountId } : {}),
    },
    responseType: "blob",
  })
  return res.data
}

export async function sendPayrollSlips(year: number, month: number): Promise<void> {
  await apiClient.post("/payroll/send-slips", { year, month })
}

export async function sendSelectedPayrollSlips(year: number, month: number, employeeIds: string[]): Promise<void> {
  await apiClient.post("/payroll/send-slips-selected", { year, month, employeeIds })
}

export async function savePayrollSlips(year: number, month: number): Promise<void> {
  await apiClient.post("/payroll/save-slips", { year, month })
}

export async function saveSelectedPayrollSlips(year: number, month: number, employeeIds: string[]): Promise<void> {
  await apiClient.post("/payroll/save-slips-selected", { year, month, employeeIds })
}

export interface SalaryComponent {
  id: string
  name: string
  category: "addition" | "deduction"
  schedule: "every_month" | "annual"
  releaseMonth: number | null
  isActive: boolean
  isInformational: boolean
  isBasic: boolean
}

export async function getSalaryComponents(): Promise<SalaryComponent[]> {
  const res = await apiClient.get<{
    success: boolean
    data: SalaryComponent[]
  }>("/salary-components")
  return res.data.data
}

export async function createSalaryComponent(payload: {
  name: string
  category: "addition" | "deduction"
  schedule: "every_month" | "annual"
  releaseMonth: number | null
  isInformational: boolean
  isBasic: boolean
}): Promise<void> {
  await apiClient.post("/salary-components", payload)
}

export async function updateSalaryComponent(
  id: string,
  payload: {
    name: string
    category: "addition" | "deduction"
    schedule: "every_month" | "annual"
    releaseMonth: number | null
    isActive: boolean
    isInformational: boolean
    isBasic: boolean
  }
): Promise<void> {
  await apiClient.put(`/salary-components/${id}`, payload)
}

export async function deleteSalaryComponent(id: string): Promise<void> {
  await apiClient.delete(`/salary-components/${id}`)
}

export async function downloadPayrollSlips(year: number, month: number): Promise<Blob> {
  const res = await apiClient.get('/payroll/download-slips', {
    params: { year, month },
    responseType: 'blob',
  })
  return res.data
}

export async function downloadSelectedPayrollSlips(year: number, month: number, employeeIds: string[]): Promise<Blob> {
  const res = await apiClient.post('/payroll/download-slips-selected', { year, month, employeeIds }, {
    responseType: 'blob',
  })
  return res.data
}

