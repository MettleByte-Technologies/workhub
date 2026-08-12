import type { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { ILeaveImportService } from './leave-import.service';
import { sendSuccess } from '../../shared/utils/response';
import { UnauthorizedError, BadRequestError } from '../../shared/utils/errors';

export class LeaveImportController {
  constructor(private readonly service: ILeaveImportService) {}

  uploadCSV = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    if (!req.file) {
      throw new BadRequestError('No file uploaded. Please upload a CSV file with field name "file".');
    }

    const preview = await this.service.previewCSVHeaders(req.file.path);

    sendSuccess(
      res,
      {
        fileKey: req.file.filename,
        headers: preview.headers,
        previewRows: preview.previewRows,
      },
      'CSV file uploaded and parsed successfully',
      201
    );
  };

  startImport = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { companyId, id: adminId } = req.user;
    const { fileKey, mappings } = req.body;

    const filePath = path.join(process.cwd(), 'files', fileKey);
    if (!fs.existsSync(filePath)) {
      throw new BadRequestError('CSV file not found or has expired. Please upload it again.');
    }

    const job = await this.service.startImport(
      companyId,
      adminId,
      fileKey, // fallback name or we could pass originalName if stored
      filePath,
      mappings
    );

    sendSuccess(
      res,
      { jobId: job.id, status: job.status },
      'CSV import process started in the background successfully',
      202
    );
  };

  getJobStatus = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { companyId } = req.user;
    const { id } = req.params;

    const job = await this.service.getJobById(id, companyId);

    sendSuccess(res, job, 'Import job status retrieved successfully');
  };
}
