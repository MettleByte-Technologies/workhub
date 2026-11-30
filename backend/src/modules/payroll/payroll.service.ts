import { IPayrollRepository, DbPayrollRecord, DbPayslipBatchEmployee } from './payroll.repository';
import { BadRequestError, NotFoundError } from '../../shared/utils/errors';
import {
  BANK_FIELD_CONFIG,
  normalizeDisplayTransactionType,
  type BankType,
} from '../finance/bank-config.constants';
import { PdfService } from '../../shared/file-generation/pdf.service';
import { sendEmailWithAttachment } from '../../shared/utils/email';
import fs from 'fs/promises';
import path from 'path';
import { ZipArchive } from 'archiver';
import { FileService } from '../files/file.service';

export interface PayrollReportOptions {
  bank?: BankType;
  accountId?: string;
  requireAccount?: boolean;
}

export interface CompanyPayrollData {
  year: number;
  month: number;
  company: {
    accountId: string | null;
    label: string | null;
    bank: BankType;
    debitAccountNumber: string;
    transactionType: string;
    beneficiaryCode: string | null;
    valueDate: string; // DD-MM-YYYY
  };
  employees: Array<{
    employeeId: string;
    employeeCode?: number | null;
    beneficiaryName: string;
    beneficiaryAccountNo: string;
    ifscCode: string;
    beneficiaryEmail: string;
    beneMobileNo: string | null;
    customerRefNo: string;
    bankCustomerRefNo?: string | null;
    grossSalary: number;
    totalAdditions: number;
    totalDeductions: number;
    unpaidLeaveDays: number;
    unpaidLeaveDeduction: number;
    netSalary: number;
    pymtProdTypeCode?: string;
    pymtMode?: string;
    debitAccNo?: string;
    debitNarr?: string;
    creditNarr?: string;
    remark?: string;
    pymtDate?: string;
    refNo?: string;
    addlInfo1?: string;
    addlInfo2?: string;
    addlInfo3?: string;
    addlInfo4?: string;
    addlInfo5?: string;
  }>;
  rawRecords?: DbPayrollRecord[];
}

export interface IPayrollService {
  getCompanyPayroll(
    companyId: string,
    year: number,
    month: number,
    accountId?: string | null,
    bank?: BankType
  ): Promise<DbPayrollRecord[]>;
  getCompanyPayrollReport(
    companyId: string,
    year: number,
    month: number,
    options?: PayrollReportOptions
  ): Promise<CompanyPayrollData>;
  processMonthlyPayslipsBatch(companyId: string, year: number, month: number): Promise<void>;
  processSelectedPayslipsBatch(companyId: string, year: number, month: number, employeeIds: string[]): Promise<void>;
  downloadPayrollSlipsAsZip(companyId: string, year: number, month: number): Promise<Buffer>;
  downloadSelectedPayrollSlipsAsZip(companyId: string, year: number, month: number, employeeIds: string[]): Promise<Buffer>;
  saveMonthlyPayslipsBatch(companyId: string, year: number, month: number, adminId: string): Promise<void>;
  saveSelectedPayslipsBatch(companyId: string, year: number, month: number, employeeIds: string[], adminId: string): Promise<void>;
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export class PayrollService implements IPayrollService {
  private readonly pdfService = new PdfService();

  constructor(private readonly payrollRepository: IPayrollRepository) {}

  async getCompanyPayroll(
    companyId: string,
    year: number,
    month: number,
    accountId?: string | null,
    bank?: BankType
  ): Promise<DbPayrollRecord[]> {
    return await this.payrollRepository.getCompanyPayroll(companyId, year, month, accountId, bank);
  }

  async getCompanyPayrollReport(
    companyId: string,
    year: number,
    month: number,
    options?: PayrollReportOptions
  ): Promise<CompanyPayrollData> {
    const requestedBank: BankType = options?.bank ?? 'ICICI';
    const bankConfig = options?.accountId
      ? await this.payrollRepository.getCompanyBankConfigById(companyId, options.accountId)
      : await this.payrollRepository.getDefaultBankConfigForBank(companyId, requestedBank);

    if (options?.accountId && !bankConfig) {
      throw new NotFoundError('Selected company bank account not found.');
    }

    if (options?.accountId && bankConfig && options.bank && bankConfig.bank !== options.bank) {
      throw new BadRequestError(
        `Selected account belongs to ${bankConfig.bank} and cannot be used for ${options.bank} export.`
      );
    }

    if (!bankConfig && options?.requireAccount) {
      throw new BadRequestError(
        `No ${requestedBank} bank account configured. Please add a ${requestedBank} account first.`
      );
    }

    if (bankConfig && options?.requireAccount) {
      if (!bankConfig.debit_account_number?.trim()) {
        throw new BadRequestError('Selected bank account is missing a debit account number.');
      }
      if (
        BANK_FIELD_CONFIG[bankConfig.bank].beneficiaryCodeRequired &&
        !bankConfig.beneficiary_code?.trim()
      ) {
        throw new BadRequestError(
          `Selected ${bankConfig.bank} bank account is missing a beneficiary code.`
        );
      }
    }

    const activeBank: BankType = bankConfig?.bank ?? requestedBank;
    const payrollRecords = await this.payrollRepository.getCompanyPayroll(
      companyId,
      year,
      month,
      bankConfig?.id ?? null,
      activeBank
    );

    const today = new Date();
    const dd = String(today.getDate()).padStart(2, '0');
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const yyyy = today.getFullYear();
    const valueDate = `${dd}-${mm}-${yyyy}`;

    const usesBeneficiaryCode = BANK_FIELD_CONFIG[activeBank].usesBeneficiaryCode;

    return {
      year,
      month,
      company: {
        accountId: bankConfig?.id ?? null,
        label: bankConfig?.label ?? null,
        bank: activeBank,
        debitAccountNumber: payrollRecords[0]?.debit_acc_no || bankConfig?.debit_account_number || '',
        transactionType: bankConfig
          ? normalizeDisplayTransactionType(payrollRecords[0]?.pymt_mode || bankConfig.transaction_type)
          : '',
        beneficiaryCode:
          bankConfig && usesBeneficiaryCode ? bankConfig.beneficiary_code || null : null,
        valueDate,
      },
      employees: payrollRecords.map((r) => {
        let formattedDate = valueDate;
        if (r.pymt_date) {
          if (r.pymt_date instanceof Date) {
            const d = String(r.pymt_date.getDate()).padStart(2, '0');
            const m = String(r.pymt_date.getMonth() + 1).padStart(2, '0');
            const y = r.pymt_date.getFullYear();
            formattedDate = `${d}-${m}-${y}`;
          } else if (typeof r.pymt_date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(r.pymt_date)) {
            const [y, m, d] = r.pymt_date.split('T')[0].split('-');
            formattedDate = `${d}-${m}-${y}`;
          }
        }

        const numericAmount = Math.round(Number(r.amount) || 0);

        return {
          employeeId: r.ref_no || r.bene_acc_no,
          employeeCode: r.ref_no ? (isNaN(Number(r.ref_no)) ? null : Number(r.ref_no)) : null,
          beneficiaryName: r.bnf_name || '',
          beneficiaryAccountNo: r.bene_acc_no || '',
          ifscCode: r.bene_ifsc || '',
          beneficiaryEmail: r.email_id || '',
          beneMobileNo: r.mobile_num || null,
          customerRefNo: r.bank_customer_ref_no || r.addl_info1 || r.ref_no || '',
          bankCustomerRefNo: r.bank_customer_ref_no || r.addl_info1 || null,
          grossSalary: numericAmount,
          totalAdditions: 0,
          totalDeductions: 0,
          unpaidLeaveDays: 0,
          unpaidLeaveDeduction: 0,
          netSalary: numericAmount,
          pymtProdTypeCode: r.pymt_prod_type_code,
          pymtMode: r.pymt_mode,
          debitAccNo: r.debit_acc_no,
          debitNarr: r.debit_narr,
          creditNarr: r.credit_narr,
          remark: r.remark,
          pymtDate: formattedDate,
          refNo: r.ref_no,
          addlInfo1: r.addl_info1,
          addlInfo2: r.addl_info2,
          addlInfo3: r.addl_info3,
          addlInfo4: r.addl_info4,
          addlInfo5: r.addl_info5,
        };
      }),
      rawRecords: payrollRecords,
    };
  }

  /**
   * Generates and dispatches payslip PDFs for all active employees of a company for a given month/year.
   * Runs asynchronously in the background.
   */
  async processMonthlyPayslipsBatch(companyId: string, year: number, month: number): Promise<void> {

    try {
      const companyDetails = await this.payrollRepository.getCompanyDetails(companyId);
      const companyName = companyDetails?.name || 'WorkHub';
      const employees = await this.payrollRepository.getPayrollSlipsBatch(companyId, year, month);

      if (employees.length === 0) {
        return;
      }

      await this.sendPayslipsForEmployees(employees, companyName, year, month);
    } catch (batchError) {
      console.error('[PayrollService] Fatal error in batch payslip runner:', batchError);
    }
  }

  async processSelectedPayslipsBatch(
    companyId: string,
    year: number,
    month: number,
    employeeIds: string[]
  ): Promise<void> {

    try {
      const companyDetails = await this.payrollRepository.getCompanyDetails(companyId);
      const companyName = companyDetails?.name || 'WorkHub';
      const employees = (await this.payrollRepository.getPayrollSlipsBatch(companyId, year, month)).filter((employee) =>
        employeeIds.includes(employee.id) || (employee.employeeId !== null && employee.employeeId !== undefined && employeeIds.includes(String(employee.employeeId)))
      );

      if (employees.length === 0) {
        return;
      }

      await this.sendPayslipsForEmployees(employees, companyName, year, month);
    } catch (batchError) {
      console.error('[PayrollService] Fatal error in selected payslip runner:', batchError);
    }
  }

  async downloadPayrollSlipsAsZip(companyId: string, year: number, month: number): Promise<Buffer> {

    try {
      const companyDetails = await this.payrollRepository.getCompanyDetails(companyId);
      const companyName = companyDetails?.name || 'WorkHub';
      const employees = await this.payrollRepository.getPayrollSlipsBatch(companyId, year, month);

      if (employees.length === 0) {
        throw new Error(`No employee payroll records found for Period: ${month}/${year}`);
      }

      return await this.buildPayrollSlipsZip(employees, companyName, year, month);
    } catch (error) {
      console.error('[PayrollService] Error generating payroll slips ZIP:', error);
      throw error;
    }
  }

  async downloadSelectedPayrollSlipsAsZip(
    companyId: string,
    year: number,
    month: number,
    employeeIds: string[]
  ): Promise<Buffer> {

    const companyDetails = await this.payrollRepository.getCompanyDetails(companyId);
    const companyName = companyDetails?.name || 'WorkHub';
    const employees = (await this.payrollRepository.getPayrollSlipsBatch(companyId, year, month)).filter((employee) =>
      employeeIds.includes(employee.id) || (employee.employeeId !== null && employee.employeeId !== undefined && employeeIds.includes(String(employee.employeeId)))
    );

    if (employees.length === 0) {
      throw new Error(`No selected employee payroll records found for Period: ${month}/${year}`);
    }

    return await this.buildPayrollSlipsZip(employees, companyName, year, month);
  }

  private async sendPayslipsForEmployees(
    employees: DbPayslipBatchEmployee[],
    companyName: string,
    year: number,
    month: number
  ): Promise<void> {
    const templatePath = path.join(process.cwd(), 'src/shared/templates/payslip-template.html');
    const rawTemplate = await fs.readFile(templatePath, 'utf8');
    const payPeriod = `${MONTH_NAMES[month - 1]} ${year}`;
    const lastDay = new Date(year, month, 0).getDate();
    const paymentDate = `${String(lastDay).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
    const browser = await this.pdfService.launchBrowser();

    let successCount = 0;
    let failCount = 0;
    const failures: Array<{ employeeId: string; name: string; error: string }> = [];

    try {
      for (const employee of employees) {
        const fullName = `${employee.firstName} ${employee.lastName}`.trim();
        try {
          const compiledHtml = this.compileTemplate(
            rawTemplate,
            employee,
            companyName,
            payPeriod,
            paymentDate,
            year,
            month
          );
          const pdfBuffer = await this.pdfService.generateFromHtml(browser, compiledHtml);
          const subject = `Salary Slip - ${payPeriod}`;
          const emailText = `Dear ${fullName},\n\nPlease find attached your salary slip for the month of ${payPeriod}.\n\nBest regards,\nPayroll Department`;
          const filename = `Salary_Slip_${MONTH_NAMES[month - 1]}_${year}.pdf`;

          await sendEmailWithAttachment(
            employee.email,
            subject,
            `<p>Dear ${fullName},</p><p>Please find attached your salary slip for the month of <strong>${payPeriod}</strong>.</p><p>Best regards,<br/>Payroll Department</p>`,
            emailText,
            [{ filename, content: pdfBuffer, contentType: 'application/pdf' }]
          );

          successCount++;
        } catch (error) {
          console.error(`[PayrollService] Failed to process payslip for ${fullName}:`, error);
          failCount++;
          failures.push({
            employeeId: employee.employeeId !== null && employee.employeeId !== undefined ? String(employee.employeeId) : employee.id,
            name: fullName,
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }
    } finally {
      await browser.close();
    }

    if (failures.length > 0) {
    }
  }

  async saveMonthlyPayslipsBatch(companyId: string, year: number, month: number, adminId: string): Promise<void> {
    try {
      const companyDetails = await this.payrollRepository.getCompanyDetails(companyId);
      const companyName = companyDetails?.name || 'WorkHub';
      const employees = await this.payrollRepository.getPayrollSlipsBatch(companyId, year, month);

      if (employees.length === 0) {
        return;
      }

      await this.savePayslipsForEmployees(employees, companyName, year, month, adminId);
    } catch (batchError) {
      console.error('[PayrollService] Fatal error in batch save payslip runner:', batchError);
    }
  }

  async saveSelectedPayslipsBatch(
    companyId: string,
    year: number,
    month: number,
    employeeIds: string[],
    adminId: string
  ): Promise<void> {
    try {
      const companyDetails = await this.payrollRepository.getCompanyDetails(companyId);
      const companyName = companyDetails?.name || 'WorkHub';
      const employees = (await this.payrollRepository.getPayrollSlipsBatch(companyId, year, month)).filter((employee) =>
        employeeIds.includes(employee.id) || (employee.employeeId !== null && employee.employeeId !== undefined && employeeIds.includes(String(employee.employeeId)))
      );

      if (employees.length === 0) {
        return;
      }

      await this.savePayslipsForEmployees(employees, companyName, year, month, adminId);
    } catch (batchError) {
      console.error('[PayrollService] Fatal error in selected save payslip runner:', batchError);
    }
  }

  private async savePayslipsForEmployees(
    employees: DbPayslipBatchEmployee[],
    companyName: string,
    year: number,
    month: number,
    adminId: string
  ): Promise<void> {
    const templatePath = path.join(process.cwd(), 'src/shared/templates/payslip-template.html');
    const rawTemplate = await fs.readFile(templatePath, 'utf8');
    const payPeriod = `${MONTH_NAMES[month - 1]} ${year}`;
    const lastDay = new Date(year, month, 0).getDate();
    const paymentDate = `${String(lastDay).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
    const browser = await this.pdfService.launchBrowser();
    const fileService = new FileService();

    try {
      for (const employee of employees) {
        const fullName = `${employee.firstName} ${employee.lastName}`.trim();
        try {
          const compiledHtml = this.compileTemplate(
            rawTemplate,
            employee,
            companyName,
            payPeriod,
            paymentDate,
            year,
            month
          );
          const pdfBuffer = await this.pdfService.generateFromHtml(browser, compiledHtml);
          const filename = `${employee.firstName}_${employee.lastName}_Salary_Slip_${MONTH_NAMES[month - 1]}_${year}.pdf`;

          const { fileId } = await fileService.uploadFile(pdfBuffer, filename, 'application/pdf');

          await this.payrollRepository.savePayrollSlip(
            employee.id,
            year,
            month,
            fileId,
            adminId
          );

        } catch (error) {
          console.error(`[PayrollService] Failed to save payslip for ${fullName}:`, error);
        }
      }
    } finally {
      await browser.close();
    }
  }

  private async buildPayrollSlipsZip(
    employees: DbPayslipBatchEmployee[],
    companyName: string,
    year: number,
    month: number
  ): Promise<Buffer> {
    const templatePath = path.join(process.cwd(), 'src/shared/templates/payslip-template.html');
    const rawTemplate = await fs.readFile(templatePath, 'utf8');
    const payPeriod = `${MONTH_NAMES[month - 1]} ${year}`;
    const lastDay = new Date(year, month, 0).getDate();
    const paymentDate = `${String(lastDay).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
    const browser = await this.pdfService.launchBrowser();
    const archive = new ZipArchive({ zlib: { level: 9 } });
    const chunks: Buffer[] = [];

    archive.on('data', (chunk: Buffer) => {
      chunks.push(chunk);
    });

    try {
      for (const employee of employees) {
        const fullName = `${employee.firstName} ${employee.lastName}`.trim();

        try {
          const htmlContent = this.compileTemplate(
            rawTemplate,
            employee,
            companyName,
            payPeriod,
            paymentDate,
            year,
            month
          );
          const pdfBuffer = await this.pdfService.generateFromHtml(browser, htmlContent);
          const filename = `${employee.firstName}_${employee.lastName}_Salary_Slip_${MONTH_NAMES[month - 1]}_${year}.pdf`;
          archive.append(pdfBuffer, { name: filename });
        } catch (error) {
          console.error(`[PayrollService] Failed to process payslip for ${fullName}:`, error);
        }
      }

      await new Promise<void>((resolve, reject) => {
        archive.on('end', () => resolve());
        archive.on('error', reject);
        archive.finalize();
      });

      const zipBuffer = Buffer.concat(chunks);
      return zipBuffer;
    } finally {
      await browser.close();
    }
  }

  private compileTemplate(
    template: string,
    employee: DbPayslipBatchEmployee,
    companyName: string,
    payPeriod: string,
    paymentDate: string,
    year: number,
    month: number
  ): string {
    let html = template;

    // Calculate rates and amounts totals
    let totalEarningsRate = 0;
    let totalEarningsAmount = 0;
    const earnings = employee.earnings || [];
    earnings.forEach((e) => {
      totalEarningsRate += e.rate ? Math.round(Number(e.rate)) : 0;
      if (e.amount !== null && !e.isInformational) {
        totalEarningsAmount += Math.round(Number(e.amount));
      }
    });

    // 1. Calculate dynamic rows for Earnings
    const earningsHtmlRows = earnings
      .map((e) => {
        const isInfo = e.isInformational === true;
        const rateText =
          e.rate !== null && e.rate !== undefined ? `${Math.round(Number(e.rate)).toLocaleString('en-IN')}` : '-';
        const amountText = e.amount === null || isInfo ? '-' : `${Math.round(Number(e.amount)).toLocaleString('en-IN')}`;

        return `<tr>
        <td>${e.label}</td>
        <td class="right">${rateText}</td>
        <td class="right">${amountText}</td>
      </tr>`;
      })
      .join('\n') +
      `\n<tr class="total-row">
        <td><strong>Total</strong></td>
        <td class="right"><strong>₹${Math.round(totalEarningsRate).toLocaleString('en-IN')}</strong></td>
        <td class="right"><strong>₹${Math.round(totalEarningsAmount).toLocaleString('en-IN')}</strong></td>
      </tr>`;

    let totalDeductionsAmount = 0;
    const deductions = employee.deductions || [];
    deductions.forEach((d) => {
      totalDeductionsAmount += Math.round(Number(d.amount));
    });

    // 2. Calculate dynamic rows for Deductions
    const deductionsHtmlRows = deductions
      .map((d) => {
        const amountText = `${Math.round(Number(d.amount)).toLocaleString('en-IN')}`;
        return `<tr>
        <td>${d.label}</td>
        <td class="right">${amountText}</td>
      </tr>`;
      })
      .join('\n') +
      `\n<tr class="total-row">
        <td><strong>Total</strong></td>
        <td class="right"><strong>₹${Math.round(totalDeductionsAmount).toLocaleString('en-IN')}</strong></td>
      </tr>`;

    // 3. Final calculations
    const netPay = Math.round(Math.max(0, totalEarningsAmount - totalDeductionsAmount));
    const netPayInWords = convertNumberToWords(netPay);

    // Calculate paid days, bank account, and employee fields
    const totalDays = new Date(year, month, 0).getDate();
    const paidDays = Math.max(0, totalDays - employee.unpaidLeaveDays);
    const bankAccount = employee.bankAccount ? String(employee.bankAccount) : '';
    const panNo = employee.panCard ? String(employee.panCard) : '';
    const pfNo = '';
    const esiNo = '';

    let joinDate = '';
    if (employee.joiningDate) {
      const dateStr = String(employee.joiningDate).split('T')[0];
      const parts = dateStr.split('-');
      if (parts.length === 3 && parts[0].length === 4) {
        joinDate = `${parts[2].padStart(2, '0')}/${parts[1].padStart(2, '0')}/${parts[0]}`;
      } else {
        const parsedDate = new Date(employee.joiningDate);
        if (!isNaN(parsedDate.getTime())) {
          const d = String(parsedDate.getDate()).padStart(2, '0');
          const m = String(parsedDate.getMonth() + 1).padStart(2, '0');
          const y = parsedDate.getFullYear();
          joinDate = `${d}/${m}/${y}`;
        } else {
          joinDate = String(employee.joiningDate);
        }
      }
    }

    // 4. Interpolate text replacements
    const displayEmpId =
      employee.employeeId !== null && employee.employeeId !== undefined
        ? String(employee.employeeId)
        : '-';

    html = html.replace(/\{\{companyName\}\}/g, companyName);
    html = html.replace(/\{\{payPeriod\}\}/g, payPeriod);
    html = html.replace(/\{\{empName\}\}/g, `${employee.firstName} ${employee.lastName}`);
    html = html.replace(/\{\{empId\}\}/g, displayEmpId);
    html = html.replace(/\{\{department\}\}/g, 'Operations'); // Department fallback
    html = html.replace(/\{\{designation\}\}/g, employee.designation);
    html = html.replace(/\{\{paymentDate\}\}/g, paymentDate);
    html = html.replace(/\{\{netPay\}\}/g, netPay.toLocaleString('en-IN'));
    html = html.replace(/\{\{netPayInWords\}\}/g, netPayInWords);
    html = html.replace(/\{\{bankAccount\}\}/g, bankAccount);
    html = html.replace(/\{\{bank\}\}/g, bankAccount);
    html = html.replace(/\{\{paidDays\}\}/g, String(paidDays));
    html = html.replace(/\{\{unpaidLeaves\}\}/g, String(employee.unpaidLeaveDays));
    html = html.replace(/\{\{panNo\}\}/g, panNo);
    html = html.replace(/\{\{pan\}\}/g, panNo);
    html = html.replace(/\{\{pfNo\}\}/g, pfNo);
    html = html.replace(/\{\{esiNo\}\}/g, esiNo);
    html = html.replace(/\{\{joinDate\}\}/g, joinDate);
    html = html.replace(/\{\{joiningDate\}\}/g, joinDate);

    // 5. Interpolate table bodies using precise element IDs
    html = html.replace(
      /<tbody id="earnings-rows">[\s\S]*?<\/tbody>/,
      `<tbody id="earnings-rows">\n${earningsHtmlRows}\n</tbody>`
    );
    html = html.replace(
      /<tbody id="deductions-rows">[\s\S]*?<\/tbody>/,
      `<tbody id="deductions-rows">\n${deductionsHtmlRows}\n</tbody>`
    );

    return html;
  }
}

// Indian numbering system number to words converter
function convertNumberToWords(num: number): string {
  if (num === 0) return 'Zero Rupees Only';

  const singleDigits = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
  const doubleDigits = [
    'Ten',
    'Eleven',
    'Twelve',
    'Thirteen',
    'Fourteen',
    'Fifteen',
    'Sixteen',
    'Seventeen',
    'Eighteen',
    'Nineteen',
  ];
  const tensMultiple = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const convertLessThanOneThousand = (n: number): string => {
    let temp = '';
    if (n >= 100) {
      temp += singleDigits[Math.floor(n / 100)] + ' Hundred ';
      n %= 100;
    }
    if (n >= 10 && n < 20) {
      temp += doubleDigits[n - 10] + ' ';
    } else if (n >= 20) {
      temp += tensMultiple[Math.floor(n / 10)] + ' ' + singleDigits[n % 10] + ' ';
    } else if (n > 0) {
      temp += singleDigits[n] + ' ';
    }
    return temp.trim();
  };

  let word = '';
  let tempNum = Math.round(num);

  // Crore
  const crore = Math.floor(tempNum / 10000000);
  if (crore > 0) {
    word += convertLessThanOneThousand(crore) + ' Crore ';
    tempNum %= 10000000;
  }

  // Lakh
  const lakh = Math.floor(tempNum / 100000);
  if (lakh > 0) {
    word += convertLessThanOneThousand(lakh) + ' Lakh ';
    tempNum %= 100000;
  }

  // Thousand
  const thousand = Math.floor(tempNum / 1000);
  if (thousand > 0) {
    word += convertLessThanOneThousand(thousand) + ' Thousand ';
    tempNum %= 1000;
  }

  // Hundred and below
  if (tempNum > 0) {
    word += convertLessThanOneThousand(tempNum);
  }

  const result = word.trim();
  return result ? `Rupees ${result} Only` : 'Zero Rupees Only';
}
