import { payrollSlipRepository } from './payroll-slip.repository';
import { GetPayrollSlipsParams } from './payroll-slip.repository';
import { GetPayrollSlipsResponse } from './payroll-slip.schema';
import { mapPayrollSlipRowToResponse } from './payroll-slip.mapper';
import { ForbiddenError, NotFoundError } from '../../shared/utils/errors';
import { FileService, IFileService } from '../files/file.service';
import { PassThrough } from 'stream';

export class PayrollSlipService {
  private readonly fileService: IFileService;

  constructor(fileService?: IFileService) {
    this.fileService = fileService || new FileService();
  }

  async getPayrollSlips(params: GetPayrollSlipsParams): Promise<GetPayrollSlipsResponse> {
    const rows = await payrollSlipRepository.getPayrollSlips(params);
    const total = rows.length > 0 ? parseInt(rows[0].total_count, 10) : 0;
    
    return {
      slips: rows.map(mapPayrollSlipRowToResponse),
      total,
      limit: params.limit,
      offset: params.offset,
    };
  }

  async getSinglePayrollSlipFile(payrollSlipId: string, companyId: string, userId: string, role: string): Promise<{ buffer: Buffer; fileName: string; mimeType: string }> {
    const record = await payrollSlipRepository.getPayrollSlipById(payrollSlipId);
    
    if (!record) {
      throw new NotFoundError('Payroll slip not found');
    }

    // Role-based and multi-tenant access checks
    if (record.company_id !== companyId) {
      throw new ForbiddenError('Access denied: cross-tenant access is forbidden');
    }

    if (role === 'employee' && record.user_id !== userId) {
      throw new ForbiddenError('Access denied: employees can only download their own payroll slips');
    }

    const { buffer, mimeType } = await this.fileService.retrieveFile(record.file_id);
    const ext = mimeType === 'application/pdf' ? '.pdf' : '.pdf'; // Assuming PDF
    const fileName = `Payslip-${record.year}-${String(record.month).padStart(2, '0')}${ext}`;

    return { buffer, fileName, mimeType: mimeType || 'application/pdf' };
  }

  async bulkDownloadPayrollSlips(payrollSlipIds: string[], companyId: string, userId: string, role: string): Promise<{ stream: NodeJS.ReadableStream; fileName: string }> {
    if (!payrollSlipIds || payrollSlipIds.length === 0) {
      throw new NotFoundError('No payroll slips selected');
    }

    const { ZipArchive } = require('archiver');
    const archive = new ZipArchive({
      zlib: { level: 9 },
    });

    const passThrough = new PassThrough();
    archive.pipe(passThrough);

    // Process each file
    const processFiles = async () => {
      try {
        let index = 1;
        for (const id of payrollSlipIds) {
          try {
            const { buffer, fileName } = await this.getSinglePayrollSlipFile(id, companyId, userId, role);
            archive.append(buffer, { name: `${index}-${fileName}` });
            index++;
          } catch (error) {
            // If one file fails (e.g. Forbidden or NotFound), we can skip it or log it
            // For now, let's skip it but maybe log it?
            console.error(`Skipped payroll slip ${id}: ${error}`);
          }
        }
        await archive.finalize();
      } catch (err) {
        archive.emit('error', err);
      }
    };

    processFiles();

    return { stream: passThrough, fileName: `Payslips-Bulk-${Date.now()}.zip` };
  }

  async emailPayrollSlip(payrollSlipId: string, companyId: string, userId: string, role: string): Promise<void> {
    const record = await payrollSlipRepository.getPayrollSlipById(payrollSlipId);
    if (!record) {
      throw new NotFoundError('Payroll slip not found');
    }

    const { buffer, fileName, mimeType } = await this.getSinglePayrollSlipFile(payrollSlipId, companyId, userId, role);
    
    // We need the employee email. Use the employeeRepository.
    const { EmployeeRepository } = require('../employees/employee.repository');
    const employeeRepository = new EmployeeRepository();
    const employee = await employeeRepository.getEmployeeById(record.employee_id);
    if (!employee || !employee.email) {
      throw new NotFoundError('Employee email not found');
    }

    const { sendEmailWithAttachment } = require('../../shared/utils/email');
    
    const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    const monthName = monthNames[record.month - 1];
    
    const subject = `Your Payslip for ${monthName} ${record.year}`;
    const textContent = `Hi ${employee.first_name},\n\nPlease find your payslip for ${monthName} ${record.year} attached.\n\nBest regards,\nWorkHub Team`;
    const htmlContent = `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h2>Your Payslip</h2>
        <p>Hi ${employee.first_name},</p>
        <p>Please find your payslip for <strong>${monthName} ${record.year}</strong> attached.</p>
        <p>Best regards,<br/>WorkHub Team</p>
      </div>
    `;

    await sendEmailWithAttachment(
      employee.email,
      subject,
      htmlContent,
      textContent,
      [{ filename: fileName, content: buffer, contentType: mimeType }]
    );
  }

  async bulkEmailPayrollSlips(payrollSlipIds: string[], companyId: string, userId: string, role: string): Promise<{ sent: number; failed: number }> {
    if (!payrollSlipIds || payrollSlipIds.length === 0) {
      throw new NotFoundError('No payroll slips selected');
    }

    let sent = 0;
    let failed = 0;

    for (const id of payrollSlipIds) {
      try {
        await this.emailPayrollSlip(id, companyId, userId, role);
        sent++;
      } catch (error) {
        console.error(`Failed to email payroll slip ${id}:`, error);
        failed++;
      }
    }

    return { sent, failed };
  }
}

export const payrollSlipService = new PayrollSlipService();
