import { Router } from 'express';
import { upload } from '../../shared/middleware/upload';
import { authenticate } from '../../shared/middleware/authenticate';
import { BadRequestError } from '../../shared/utils/errors';
import { sendSuccess } from '../../shared/utils/response';
import { asyncHandler } from '../../shared/utils/async-handler';

const router = Router();

// POST /api/files/upload - Upload a single profile image file
router.post(
  '/upload',
  authenticate,
  upload.single('file'),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      throw new BadRequestError('No file was uploaded. Make sure to attach a file using key name "file".');
    }

    // Build the full server URL for the statically served file
    const protocol = req.protocol;
    const host = req.get('host');
    const fileUrl = `${protocol}://${host}/files/${req.file.filename}`;

    sendSuccess(
      res,
      { fileUrl, filename: req.file.filename },
      'File uploaded successfully',
      201
    );
  })
);

export default router;
