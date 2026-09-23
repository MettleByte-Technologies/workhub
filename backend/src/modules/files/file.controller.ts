import type { Request, Response } from 'express';
import { sendSuccess } from '../../shared/utils/response';
import { BadRequestError } from '../../shared/utils/errors';
import type { IFileService } from './file.service';

export class FileController {
  constructor(private readonly fileService: IFileService) {}

  uploadFile = async (req: Request, res: Response): Promise<void> => {
    if (!req.file) {
      throw new BadRequestError('No file was uploaded. Make sure to attach a file using key name "file".');
    }

    const result = await this.fileService.uploadImage(req.file.buffer, req.file.originalname);

    sendSuccess(
      res,
      result,
      'File uploaded successfully',
      201
    );
  };
}
