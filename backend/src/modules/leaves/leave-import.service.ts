import fs from 'fs';
import ExcelJS from 'exceljs';
import { ILeaveImportRepository, DbImportJob } from './leave-import.repository';
import { ImportLeavesStartRequest } from './leave.schema';
import { NotFoundError, ForbiddenError, BadRequestError } from '../../shared/utils/errors';

export interface ILeaveImportService {
  previewCSVHeaders(filePath: string): Promise<{ headers: string[]; previewRows: Record<string, any>[] }>;
  startImport(
    companyId: string,
    adminId: string,
    fileName: string,
    filePath: string,
    mappings: ImportLeavesStartRequest['mappings']
  ): Promise<DbImportJob>;
  getJobById(id: string, companyId: string): Promise<DbImportJob>;
}

export class LeaveImportService implements ILeaveImportService {
  constructor(private readonly repository: ILeaveImportRepository) {}

  async previewCSVHeaders(filePath: string): Promise<{ headers: string[]; previewRows: Record<string, any>[] }> {
    if (!fs.existsSync(filePath)) {
      throw new NotFoundError('CSV file not found');
    }

    const workbook = new ExcelJS.Workbook();
    await workbook.csv.readFile(filePath);
    const worksheet = workbook.getWorksheet(1);

    if (!worksheet) {
      throw new BadRequestError('Failed to read CSV worksheet');
    }

    const headers: string[] = [];
    const previewRows: Record<string, any>[] = [];

    // Extract headers from Row 1
    const headerRow = worksheet.getRow(1);
    headerRow.eachCell({ includeEmpty: true }, (cell) => {
      headers.push(String(cell.value || '').trim());
    });

    if (headers.length === 0 || headers.every(h => h === '')) {
      throw new BadRequestError('CSV file has no headers or is empty');
    }

    // Read first 3 data rows for preview
    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return; // skip header
      if (rowNumber > 4) return; // read max 3 rows

      const rowData: Record<string, any> = {};
      row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        const header = headers[colNumber - 1] || `Column_${colNumber}`;
        rowData[header] = cell.value;
      });
      previewRows.push(rowData);
    });

    return { headers, previewRows };
  }

  async startImport(
    companyId: string,
    adminId: string,
    fileName: string,
    filePath: string,
    mappings: ImportLeavesStartRequest['mappings']
  ): Promise<DbImportJob> {
    if (!fs.existsSync(filePath)) {
      throw new NotFoundError('CSV file not found');
    }

    // 1. Quick validation of file by counting rows
    const workbook = new ExcelJS.Workbook();
    await workbook.csv.readFile(filePath);
    const worksheet = workbook.getWorksheet(1);
    const totalRowsCount = worksheet ? worksheet.rowCount - 1 : 0; // Exclude header row

    if (totalRowsCount <= 0) {
      throw new BadRequestError('CSV file is empty');
    }

    // 2. Create job in the database with 'pending' status
    const job = await this.repository.createJob(companyId, fileName, totalRowsCount, adminId);

    // 3. Trigger background processing (Fire and Forget - do not await!)
    setImmediate(() => {
      this.processJob(job.id, companyId, adminId, filePath, mappings).catch((err) => {
        console.error(`❌ Background job ${job.id} failed:`, err);
      });
    });

    return job;
  }

  async getJobById(id: string, companyId: string): Promise<DbImportJob> {
    const job = await this.repository.getJobById(id);
    if (!job) {
      throw new NotFoundError('Import job not found');
    }
    if (job.company_id !== companyId) {
      throw new ForbiddenError('Access denied: Import job belongs to another company');
    }
    return job;
  }

  // --- Background Processor ---
  private async processJob(
    jobId: string,
    companyId: string,
    adminId: string,
    filePath: string,
    mappings: ImportLeavesStartRequest['mappings']
  ): Promise<void> {
    const rowErrors: { row: number; email: string; error: string }[] = [];
    const validRows: any[] = [];
    let processedCount = 0;

    try {
      // Update job to 'processing'
      await this.repository.updateJobProgress(jobId, 'processing', 0, 0, 0, []);

      const workbook = new ExcelJS.Workbook();
      await workbook.csv.readFile(filePath);
      const worksheet = workbook.getWorksheet(1);

      if (!worksheet) {
        throw new Error('CSV file has no worksheet');
      }

      // Extract headers mapping index to columns
      const headers: string[] = [];
      worksheet.getRow(1).eachCell({ includeEmpty: true }, (cell) => {
        headers.push(String(cell.value || '').trim());
      });

      // Find indices for mapped headers
      const emailIdx = headers.indexOf(mappings.email);
      const fromDateIdx = headers.indexOf(mappings.fromDate);
      const toDateIdx = headers.indexOf(mappings.toDate);
      const totalDaysIdx = mappings.totalDays ? headers.indexOf(mappings.totalDays) : -1;
      const reasonIdx = mappings.reason ? headers.indexOf(mappings.reason) : -1;

      // Track dates per email in this batch to prevent self-overlapping rows in the CSV
      const batchRanges = new Map<string, { from: Date; to: Date }[]>();

      // Iterate through data rows
      worksheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return; // Skip headers

        processedCount++;
        const emailVal = this.getCellValue(row.getCell(emailIdx + 1));
        const fromDateVal = this.getCellValue(row.getCell(fromDateIdx + 1));
        const toDateVal = this.getCellValue(row.getCell(toDateIdx + 1));
        const totalDaysVal = totalDaysIdx !== -1 ? this.getCellValue(row.getCell(totalDaysIdx + 1)) : null;
        const reasonVal = reasonIdx !== -1 ? this.getCellValue(row.getCell(reasonIdx + 1)) : null;

        const email = String(emailVal || '').trim();
        const reason = reasonVal ? String(reasonVal).trim() : null;

        // Validation 1: Email required
        if (!email) {
          rowErrors.push({
            row: rowNumber,
            email: '',
            error: 'Email is required and was empty',
          });
          return;
        }

        // Validation 2: Parse and format dates (expected MM/DD/YYYY format or Date object)
        const parsedFromDate = this.parseCSVDate(fromDateVal);
        const parsedToDate = this.parseCSVDate(toDateVal);

        if (!parsedFromDate || !parsedToDate) {
          rowErrors.push({
            row: rowNumber,
            email,
            error: `Invalid date format. Expected MM/DD/YYYY, got: FromDate="${fromDateVal}", ToDate="${toDateVal}"`,
          });
          return;
        }

        if (parsedFromDate > parsedToDate) {
          rowErrors.push({
            row: rowNumber,
            email,
            error: `From Date (${this.formatToISO(parsedFromDate)}) cannot be after To Date (${this.formatToISO(parsedToDate)})`,
          });
          return;
        }

        // Validation 3: Check self-overlap within the CSV batch
        const emailKey = email.toLowerCase();
        const ranges = batchRanges.get(emailKey) || [];
        const selfOverlap = ranges.some(r => {
          return (parsedFromDate <= r.to) && (parsedToDate >= r.from);
        });

        if (selfOverlap) {
          rowErrors.push({
            row: rowNumber,
            email,
            error: `Overlaps with another leave request in the same CSV file`,
          });
          return;
        }

        // Add to batch tracking
        ranges.push({ from: parsedFromDate, to: parsedToDate });
        batchRanges.set(emailKey, ranges);

        // Validation 4: Total Days calculation / parsing
        let totalDays = 0;
        if (totalDaysVal !== null && totalDaysVal !== undefined && String(totalDaysVal).trim() !== '') {
          totalDays = parseFloat(String(totalDaysVal));
          if (isNaN(totalDays) || totalDays <= 0) {
            rowErrors.push({
              row: rowNumber,
              email,
              error: `Invalid TotalDays numeric value: "${totalDaysVal}"`,
            });
            return;
          }
        } else {
          // Calculate automatically
          totalDays = this.calculateDiffInDays(parsedFromDate, parsedToDate);
        }

        // Save as valid raw data row for DB processing
        validRows.push({
          email,
          from_date: this.formatToISO(parsedFromDate),
          to_date: this.formatToISO(parsedToDate),
          total_days: totalDays,
          reason,
        });
      });

      // 4. Batch database insertion & relational validation (email lookups + overlap checks)
      let dbSuccessCount = 0;
      let dbErrorCount = 0;

      if (validRows.length > 0) {
        // Send valid leaves to DB in a single JSON parameter
        const results = await this.repository.bulkImportLeaves(JSON.stringify(validRows), companyId, adminId);

        // Map database row results back to errors and success counts
        results.forEach((res) => {
          if (res.import_status === 'success') {
            dbSuccessCount++;
          } else {
            dbErrorCount++;
            
            // Find which row index this corresponds to in the original file
            const matchingRowIndex = validRows.findIndex(vr => vr.email.toLowerCase() === res.csv_email.toLowerCase());
            const originalRowNumber = matchingRowIndex !== -1 ? matchingRowIndex + 2 : -1; // 1-indexed + header row offset

            rowErrors.push({
              row: originalRowNumber,
              email: res.csv_email,
              error: res.error_message,
            });
          }
        });
      }

      // 5. Finalize job status
      const totalErrors = rowErrors.length;
      const totalSuccess = dbSuccessCount;
      const jobStatus: DbImportJob['status'] = totalErrors === processedCount ? 'failed' : 'completed';

      await this.repository.updateJobProgress(
        jobId,
        jobStatus,
        processedCount,
        totalSuccess,
        totalErrors,
        rowErrors
      );

      // Clean up uploaded file
      this.cleanupFile(filePath);

    } catch (error: any) {
      console.error(`❌ Fatal error in CSV background job ${jobId}:`, error);
      // Mark job as failed
      await this.repository.updateJobProgress(
        jobId,
        'failed',
        processedCount,
        0,
        processedCount,
        [{ row: 0, email: 'system', error: error.message || 'Fatal error parsing CSV file' }]
      );
      this.cleanupFile(filePath);
    }
  }

  // --- Helper Methods ---
  private getCellValue(cell: ExcelJS.Cell): any {
    if (!cell) return null;
    const val = cell.value;
    // ExcelJS sometimes returns formulas or shared string objects, extract the value
    if (val && typeof val === 'object') {
      if ('result' in val) return val.result;
      if ('text' in val) return val.text;
    }
    return val;
  }

  private parseCSVDate(val: any): Date | null {
    if (!val) return null;
    
    // If it's already a JS Date object (parsed by ExcelJS)
    if (val instanceof Date) {
      return isNaN(val.getTime()) ? null : val;
    }

    const dateStr = String(val).trim();
    if (!dateStr) return null;

    // Try MM/DD/YYYY format using standard Regex
    const mdvMatch = dateStr.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (mdvMatch) {
      const month = parseInt(mdvMatch[1], 10);
      const day = parseInt(mdvMatch[2], 10);
      const year = parseInt(mdvMatch[3], 10);
      
      const parsedDate = new Date(year, month - 1, day);
      if (
        parsedDate.getFullYear() === year &&
        parsedDate.getMonth() === month - 1 &&
        parsedDate.getDate() === day
      ) {
        return parsedDate;
      }
    }

    // Try ISO format (YYYY-MM-DD)
    const ymdMatch = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (ymdMatch) {
      const year = parseInt(ymdMatch[1], 10);
      const month = parseInt(ymdMatch[2], 10);
      const day = parseInt(ymdMatch[3], 10);

      const parsedDate = new Date(year, month - 1, day);
      if (
        parsedDate.getFullYear() === year &&
        parsedDate.getMonth() === month - 1 &&
        parsedDate.getDate() === day
      ) {
        return parsedDate;
      }
    }

    return null;
  }

  private formatToISO(date: Date): string {
    const yyyy = date.getFullYear();
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  private calculateDiffInDays(from: Date, to: Date): number {
    const fromUTC = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
    const toUTC = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
    const msPerDay = 1000 * 60 * 60 * 24;
    return Math.max(1, Math.floor((toUTC - fromUTC) / msPerDay) + 1);
  }

  private cleanupFile(filePath: string): void {
    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    } catch (err) {
      console.error(`⚠️ Failed to clean up file ${filePath}:`, err);
    }
  }
}
