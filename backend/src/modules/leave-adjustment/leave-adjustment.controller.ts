import type { Request, Response } from 'express';
import type { ILeaveAdjustmentService } from './leave-adjustment.service';
import { LeaveAdjustmentMapper } from './leave-adjustment.mapper';
import { sendSuccess } from '../../shared/utils/response';
import { UnauthorizedError } from '../../shared/utils/errors';

export class LeaveAdjustmentController {
  constructor(private readonly service: ILeaveAdjustmentService) {}

  createAdjustment = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { id: userId, companyId } = req.user;

    await this.service.createAdjustment(companyId, userId, req.body);

    sendSuccess(res, null, 'Leave adjustment created successfully', 201);
  };

  updateAdjustment = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { id: userId, companyId } = req.user;
    const { id } = req.params;

    await this.service.updateAdjustment(id, companyId, userId, req.body);

    sendSuccess(res, null, 'Leave adjustment updated successfully');
  };

  deleteAdjustment = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { id: userId, companyId } = req.user;
    const { id } = req.params;

    await this.service.deleteAdjustment(id, companyId, userId);

    sendSuccess(res, null, 'Leave adjustment deleted successfully');
  };

  getAdjustments = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { id: userId, role, companyId } = req.user;
    const { employeeId, year } = req.query as { employeeId?: string; year?: string };

    const parsedYear = year ? parseInt(year, 10) : undefined;
    const rows = await this.service.getAdjustments(
      userId,
      role,
      companyId,
      employeeId || null,
      parsedYear
    );

    const data = LeaveAdjustmentMapper.toResponseDTOs(rows);

    sendSuccess(res, data, 'Leave adjustments retrieved successfully');
  };

  lockAdjustments = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }

    await this.service.lockAdjustments(req.body);

    sendSuccess(res, null, 'Leave adjustments locked successfully');
  };
}
