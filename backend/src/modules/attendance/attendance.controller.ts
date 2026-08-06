import type { Request, Response } from 'express';
import { IAttendanceService } from './attendance.service';
import { AttendanceMapper } from './attendance.mapper';
import { sendSuccess } from '../../shared/utils/response';
import { UnauthorizedError } from '../../shared/utils/errors';

export class AttendanceController {
  constructor(private readonly service: IAttendanceService) {}

  checkIn = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { id: userId } = req.user;

    const id = await this.service.checkIn(userId);

    sendSuccess(res, { id }, 'Checked in successfully', 201);
  };

  checkOut = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { id: userId } = req.user;
    const { date, exitTime } = req.body;

    const result = await this.service.checkOut(userId, date, exitTime);
    const dto = AttendanceMapper.toCheckoutResponseDTO(result);

    sendSuccess(res, dto, 'Checked out successfully');
  };

  getStatus = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { id: userId } = req.user;

    const result = await this.service.getTodayStatus(userId);
    const dto = AttendanceMapper.toStatusResponseDTO(result);

    sendSuccess(res, dto, 'Today\'s attendance status retrieved successfully');
  };
}
