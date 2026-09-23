import { Router } from 'express';
import { upload } from '../../shared/middleware/upload';
import { authenticate } from '../../shared/middleware/authenticate';
import { asyncHandler } from '../../shared/utils/async-handler';
import { FileService } from './file.service';
import { FileController } from './file.controller';

const router = Router();
const fileService = new FileService();
const fileController = new FileController(fileService);

// POST /api/files/upload - Upload and optimize an image file
router.post(
  '/upload',
  authenticate,
  upload.single('file'),
  asyncHandler(fileController.uploadFile)
);

export default router;
