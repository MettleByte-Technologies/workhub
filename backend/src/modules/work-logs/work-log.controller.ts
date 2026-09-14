import type { Request, Response } from 'express';
import { IWorkLogService } from './work-log.service';
import { WorkLogMapper } from './work-log.mapper';
import { sendSuccess } from '../../shared/utils/response';
import { UnauthorizedError } from '../../shared/utils/errors';

export class WorkLogController {
  constructor(private readonly service: IWorkLogService) {}

  createWorkLog = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { id: userId } = req.user;

    const id = await this.service.createWorkLog(userId, req.body);

    sendSuccess(res, { id }, 'Work log created successfully', 201);
  };

  updateWorkLog = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { id: userId, role, companyId } = req.user;
    const { id } = req.params;

    await this.service.updateWorkLog(id, userId, role, companyId, req.body);

    sendSuccess(res, null, 'Work log updated successfully');
  };

  deleteWorkLog = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { id: userId, role, companyId } = req.user;
    const { id } = req.params;

    await this.service.deleteWorkLog(id, userId, role, companyId);

    sendSuccess(res, null, 'Work log deleted successfully');
  };

  bulkDeleteWorkLogs = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { id: userId, role, companyId } = req.user;
    const { ids } = req.body;

    await this.service.bulkDeleteWorkLogs(ids, userId, role, companyId);

    sendSuccess(res, null, 'Work logs deleted successfully');
  };

  bulkUpdateStatus = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { id: userId, companyId } = req.user;
    const { ids, action } = req.body;

    await this.service.bulkUpdateStatus(ids, action, userId, companyId);

    sendSuccess(res, null, 'Work logs updated successfully');
  };

  getWorkLogById = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { companyId } = req.user;
    const { id } = req.params;

    const result = await this.service.getWorkLogById(id, companyId);
    const dto = WorkLogMapper.toDetailResponseDTO(result);

    sendSuccess(res, dto, 'Work log retrieved successfully');
  };

  getWorkLogs = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { companyId } = req.user;

    const result = await this.service.getWorkLogs(companyId, req.query as any);
    const formattedLogs = WorkLogMapper.toResponseDTOs(result.logs);

    sendSuccess(
      res,
      {
        logs: formattedLogs,
        total: result.total,
        limit: result.limit,
        offset: result.offset,
      },
      'Work logs retrieved successfully'
    );
  };

  getMyProjects = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const projects = await this.service.getEmployeeProjects(req.user.id);
    sendSuccess(res, projects, 'Projects retrieved successfully');
  };
}
