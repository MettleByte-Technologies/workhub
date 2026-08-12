import { callProcedure } from '../../shared/db/call-procedure';
import pool from '../../shared/db/pool';

export interface DbImportJob {
  id: string;
  company_id: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  file_name: string;
  total_rows: number;
  processed_rows: number;
  success_count: number;
  error_count: number;
  row_errors: any[];
  created_by: string;
  created_at: Date | string;
  updated_at: Date | string;
}

export interface DbImportResultRow {
  csv_email: string;
  import_status: 'success' | 'failed';
  error_message: string;
}

export interface ILeaveImportRepository {
  createJob(
    companyId: string,
    fileName: string,
    totalRows: number,
    createdBy: string
  ): Promise<DbImportJob>;

  updateJobProgress(
    id: string,
    status: DbImportJob['status'],
    processedRows: number,
    successCount: number,
    errorCount: number,
    rowErrors: any[]
  ): Promise<void>;

  getJobById(id: string): Promise<DbImportJob | null>;

  bulkImportLeaves(
    leavesJson: string,
    companyId: string,
    adminId: string
  ): Promise<DbImportResultRow[]>;
}

export class LeaveImportRepository implements ILeaveImportRepository {
  async createJob(
    companyId: string,
    fileName: string,
    totalRows: number,
    createdBy: string
  ): Promise<DbImportJob> {
    const result = await pool.query(
      `INSERT INTO import_job (company_id, file_name, total_rows, created_by)
       VALUES ($1, $2, $3, $4)
       RETURNING id, company_id, status, file_name, total_rows, processed_rows, 
                 success_count, error_count, row_errors, created_by, created_at, updated_at`,
      [companyId, fileName, totalRows, createdBy]
    );

    return result.rows[0];
  }

  async updateJobProgress(
    id: string,
    status: DbImportJob['status'],
    processedRows: number,
    successCount: number,
    errorCount: number,
    rowErrors: any[]
  ): Promise<void> {
    await pool.query(
      `UPDATE import_job
       SET status = $2,
           processed_rows = $3,
           success_count = $4,
           error_count = $5,
           row_errors = $6,
           updated_at = now()
       WHERE id = $1`,
      [id, status, processedRows, successCount, errorCount, JSON.stringify(rowErrors)]
    );
  }

  async getJobById(id: string): Promise<DbImportJob | null> {
    const result = await pool.query(
      `SELECT id, company_id, status, file_name, total_rows, processed_rows, 
              success_count, error_count, row_errors, created_by, created_at, updated_at
       FROM import_job
       WHERE id = $1`,
      [id]
    );

    return result.rows[0] || null;
  }

  async bulkImportLeaves(
    leavesJson: string,
    companyId: string,
    adminId: string
  ): Promise<DbImportResultRow[]> {
    return await callProcedure<DbImportResultRow>(
      'sp_bulk_import_leaves',
      [leavesJson, companyId, adminId],
      { type: 'function' }
    );
  }
}
