import type { Request, Response } from 'express';
import { ILeaveService } from './leave.service';
import { LeaveMapper } from './leave.mapper';
import { sendSuccess } from '../../shared/utils/response';
import { UnauthorizedError } from '../../shared/utils/errors';

export class LeaveController {
  constructor(private readonly service: ILeaveService) {}

  createLeave = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { id: userId } = req.user;
    const { fromDate, toDate, totalDays, reason } = req.body;

    const id = await this.service.createLeave(
      userId,
      fromDate,
      toDate,
      totalDays,
      reason ?? null
    );

    sendSuccess(res, { id }, 'Leave request submitted successfully', 201);
  };

  updateLeave = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { id: userId, role, companyId } = req.user;
    const { id } = req.params;
    const { fromDate, toDate, totalDays, reason } = req.body;

    await this.service.updateLeave(
      id,
      userId,
      role,
      companyId,
      fromDate,
      toDate,
      totalDays,
      reason ?? null
    );

    sendSuccess(res, null, 'Leave request updated successfully');
  };

  approveLeave = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { id: userId, companyId } = req.user;
    const { id } = req.params;

    await this.service.approveLeave(id, userId, companyId);

    sendSuccess(res, null, 'Leave request approved successfully');
  };

  rejectLeave = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { id: userId, companyId } = req.user;
    const { id } = req.params;

    await this.service.rejectLeave(id, userId, companyId);

    sendSuccess(res, null, 'Leave request rejected successfully');
  };

  bulkUpdateStatus = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { id: userId, companyId } = req.user;
    const { ids, status } = req.body;

    await this.service.bulkUpdateStatus(ids, status, userId, companyId);

    sendSuccess(
      res,
      null,
      `Leave requests ${status === 'approved' ? 'approved' : 'rejected'} in bulk successfully`
    );
  };

  bulkDelete = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { id: userId, companyId } = req.user;
    const { ids } = req.body;

    await this.service.bulkDeleteLeaves(ids, userId, companyId);

    sendSuccess(res, null, 'Leave requests deleted in bulk successfully');
  };

  deleteLeave = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { id: userId, role, companyId } = req.user;
    const { id } = req.params;

    await this.service.deleteLeave(id, userId, role, companyId);

    sendSuccess(res, null, 'Leave request deleted successfully');
  };

  getLeaveById = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { id: userId, role, companyId } = req.user;
    const { id } = req.params;

    const row = await this.service.getLeaveById(id, userId, role, companyId);
    const dto = LeaveMapper.toResponseDTO(row);

    sendSuccess(res, dto, 'Leave request details retrieved successfully');
  };

  getLeaves = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { id: userId, role, companyId } = req.user;
    const { status, employeeId, limit, offset, year, month, search, sortBy, sortOrder } = req.query as any;

    const result = await this.service.getLeaves(
      userId,
      role,
      companyId,
      employeeId || null,
      status || null,
      year ? parseInt(year, 10) : null,
      month ? parseInt(month, 10) : null,
      search,
      sortBy,
      sortOrder,
      parseInt(limit, 10),
      parseInt(offset, 10)
    );

    const formattedLeaves = LeaveMapper.toResponseDTOs(result.leaves);

    sendSuccess(
      res,
      {
        leaves: formattedLeaves,
        total: result.total,
        limit: result.limit,
        offset: result.offset,
      },
      'Leave requests retrieved successfully'
    );
  };

  getLeaveSummary = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { id: userId, companyId } = req.user;
    const rawYear = req.query.year;
    const year = typeof rawYear === 'string' && rawYear.length > 0 ? parseInt(rawYear, 10) : undefined;

    const result = await this.service.getLeaveSummary(userId, companyId, year);
    const dto = LeaveMapper.toSummaryDTO(
      result.row,
      result.year,
      result.currentYear,
      result.currentMonth
    );

    sendSuccess(res, dto, 'Leave summary retrieved successfully');
  };

  updateLeavePolicy = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { companyId } = req.user;
    const { annualPaidLeaveDays } = req.body;

    await this.service.updateCompanyLeavePolicy(companyId, annualPaidLeaveDays);

    sendSuccess(
      res,
      { annualPaidLeaveDays },
      'Company leave policy updated successfully'
    );
  };

  getAdminLeaveSummary = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { companyId } = req.user;
    const rawYear = req.query.year;
    const rawMonth = req.query.month;
    const rawEmployeeId = req.query.employeeId;

    const year =
      typeof rawYear === 'string' && rawYear.length > 0
        ? parseInt(rawYear, 10)
        : undefined;
    const month =
      typeof rawMonth === 'string' && rawMonth.length > 0
        ? parseInt(rawMonth, 10)
        : null;
    const employeeId =
      typeof rawEmployeeId === 'string' && rawEmployeeId.length > 0
        ? rawEmployeeId
        : null;

    const result = await this.service.getAdminLeaveSummary(
      companyId,
      year,
      month,
      employeeId
    );
    const dto = LeaveMapper.toAdminSummaryDTO(
      result.row,
      result.year,
      result.month,
      result.employeeId
    );

    sendSuccess(res, dto, 'Admin leave summary retrieved successfully');
  };
}
