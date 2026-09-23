import type { Request, Response } from 'express';
import { ILeaveImportService } from './leave-import.service';
import { sendSuccess } from '../../shared/utils/response';
import { UnauthorizedError, BadRequestError } from '../../shared/utils/errors';
import { FileService } from '../files/file.service';

export class LeaveImportController {
  constructor(private readonly service: ILeaveImportService) {}

  uploadCSV = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    if (!req.file) {
      throw new BadRequestError('No file uploaded. Please upload a CSV file with field name "file".');
    }

    const preview = await this.service.previewCSVHeaders(req.file.buffer);

    const fileService = new FileService();

    // Encrypt and upload to telegram via FileService
    const { fileId: fileKey } = await fileService.uploadFile(req.file.buffer, req.file.originalname, req.file.mimetype);

    sendSuccess(
      res,
      {
        fileKey: fileKey,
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

    if (!fileKey) {
      throw new BadRequestError('fileKey is required.');
    }

    // Download and decrypt from Telegram via FileService
    let buffer: Buffer;
    try {
      const fileService = new FileService();
      const result = await fileService.retrieveFile(fileKey);
      buffer = result.buffer;
    } catch (e) {
      throw new BadRequestError('CSV file not found on Telegram or has expired.');
    }

    const job = await this.service.startImport(
      companyId,
      adminId,
      'ImportedCSV.csv',
      buffer,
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
