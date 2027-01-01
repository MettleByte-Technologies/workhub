import { ForbiddenError, NotFoundError, BadRequestError, ConflictError } from '../../shared/utils/errors';
import { IWorkLogRepository, DbWorkLogListItem, DbWorkLogDetail } from './work-log.repository';
import { CreateWorkLogRequest, UpdateWorkLogRequest, GetWorkLogsQuery } from './work-log.schema';
import { WorkLogMapper } from './work-log.mapper';
import { HalfDayLeaveSync, calculateWorkedHours } from '../leaves/half-day-leave-sync';

export interface IWorkLogService {
  createWorkLog(userId: string, data: CreateWorkLogRequest): Promise<string>;
  updateWorkLog(id: string, userId: string, userRole: string, userCompanyId: string, data: UpdateWorkLogRequest): Promise<void>;
  deleteWorkLog(id: string, userId: string, userRole: string, userCompanyId: string): Promise<void>;
  bulkDeleteWorkLogs(ids: string[], userId: string, userRole: string, userCompanyId: string): Promise<void>;
  bulkUpdateStatus(ids: string[], action: 'approved' | 'rejected', userId: string, userCompanyId: string): Promise<void>;
  getWorkLogById(id: string, userCompanyId: string): Promise<DbWorkLogDetail>;
  getWorkLogs(
    userCompanyId: string,
    query: GetWorkLogsQuery
  ): Promise<{
    logs: DbWorkLogListItem[];
    total: number;
    limit: number;
    offset: number;
  }>;
  getEmployeeProjects(userId: string): Promise<{ id: string; name: string }[]>;
}

export class WorkLogService implements IWorkLogService {
  constructor(
    private readonly repository: IWorkLogRepository,
    private readonly halfDayLeaveSync?: HalfDayLeaveSync
  ) {}

  async createWorkLog(userId: string, data: CreateWorkLogRequest): Promise<string> {
    const employee = await this.repository.getEmployeeByUserId(userId);
    if (!employee) {
      throw new ForbiddenError('Only registered employees can submit work logs');
    }

    const exists = await this.repository.hasActiveWorkLogForDate(employee.id, data.logDate);
    if (exists) {
      throw new ConflictError('A work log already exists for this date. Please edit or delete the existing entry instead.');
    }

    const projectDetailsJson = WorkLogMapper.toDbProjectDetails(data.projectDetails);

    const workLogId = await this.repository.createWorkLog(
      employee.id,
      data.logDate,
      data.entryTime,
      data.exitTime,
      data.breakMinutes,
      data.summary,
      projectDetailsJson,
      userId
    );

    if (this.halfDayLeaveSync) {
      const workedHours = calculateWorkedHours(data.entryTime, data.exitTime, data.breakMinutes);
      await this.halfDayLeaveSync.syncForWorkLog({
        companyId: employee.companyId,
        employeeId: employee.id,
        logDate: data.logDate,
        workedHours,
        actorUserId: userId,
        trigger: 'create',
      });
    }

    return workLogId;
  }

  async updateWorkLog(
    id: string,
    userId: string,
    userRole: string,
    userCompanyId: string,
    data: UpdateWorkLogRequest
  ): Promise<void> {
    const basicLog = await this.repository.getWorkLogBasic(id);
    if (!basicLog) {
      throw new NotFoundError('Work log not found');
    }

    if (basicLog.company_id !== userCompanyId) {
      throw new ForbiddenError('Access denied: Work log belongs to a different company');
    }

    const isEmployee = userRole === 'employee';
    if (isEmployee) {
      const employee = await this.repository.getEmployeeByUserId(userId);
      if (!employee || basicLog.employee_id !== employee.id) {
        throw new ForbiddenError('Access denied: You cannot edit other employees\' work logs');
      }

      if (basicLog.status !== 'pending' && basicLog.status !== 'rejected') {
        throw new BadRequestError(`Only pending or rejected work logs can be updated. Current status is: ${basicLog.status}`);
      }
    }

    if (basicLog.status === 'rejected') {
      const logDateStr = String(basicLog.log_date);
      const conflict = await this.repository.hasActiveWorkLogForDate(
        basicLog.employee_id,
        logDateStr,
        id
      );
      if (conflict) {
        throw new ConflictError('A work log already exists for this date. Please edit or delete the existing entry instead.');
      }
    }

    const projectDetailsJson = WorkLogMapper.toDbProjectDetails(data.projectDetails);

    await this.repository.updateWorkLog(
      id,
      data.entryTime,
      data.exitTime,
      data.breakMinutes,
      data.summary,
      projectDetailsJson,
      userId
    );

    if (this.halfDayLeaveSync) {
      const workedHours = calculateWorkedHours(data.entryTime, data.exitTime, data.breakMinutes);
      await this.halfDayLeaveSync.syncForWorkLog({
        companyId: basicLog.company_id,
        employeeId: basicLog.employee_id,
        logDate: String(basicLog.log_date),
        workedHours,
        actorUserId: userId,
        trigger: 'update',
      });
    }
  }

  async deleteWorkLog(id: string, userId: string, userRole: string, userCompanyId: string): Promise<void> {
    const basicLog = await this.repository.getWorkLogBasic(id);
    if (!basicLog) {
      throw new NotFoundError('Work log not found');
    }

    if (basicLog.company_id !== userCompanyId) {
      throw new ForbiddenError('Access denied: Work log belongs to a different company');
    }

    const isEmployee = userRole === 'employee';
    if (isEmployee) {
      const employee = await this.repository.getEmployeeByUserId(userId);
      if (!employee || basicLog.employee_id !== employee.id) {
        throw new ForbiddenError('Access denied: You cannot delete other employees\' work logs');
      }

      if (basicLog.status !== 'pending' && basicLog.status !== 'rejected') {
        throw new BadRequestError(`Only pending or rejected work logs can be deleted. Current status is: ${basicLog.status}`);
      }
    }

    await this.repository.deleteWorkLog(id, userId);
  }

  async bulkDeleteWorkLogs(
    ids: string[],
    userId: string,
    userRole: string,
    userCompanyId: string
  ): Promise<void> {
    const isEmployee = userRole === 'employee';
    let employeeId: string | null = null;
    if (isEmployee) {
      const employee = await this.repository.getEmployeeByUserId(userId);
      if (!employee) {
        throw new ForbiddenError('Access denied: Employee record not found');
      }
      employeeId = employee.id;
    }

    for (const id of ids) {
      const basicLog = await this.repository.getWorkLogBasic(id);
      if (!basicLog) {
        throw new NotFoundError(`Work log with ID ${id} not found`);
      }
      if (basicLog.company_id !== userCompanyId) {
        throw new ForbiddenError(`Access denied: Work log with ID ${id} belongs to a different company`);
      }
      if (isEmployee) {
        if (basicLog.employee_id !== employeeId) {
          throw new ForbiddenError(`Access denied: You cannot delete other employees' work logs`);
        }
        if (basicLog.status !== 'pending' && basicLog.status !== 'rejected') {
          throw new BadRequestError(`Only pending or rejected work logs can be deleted. Work log ${id} status is: ${basicLog.status}`);
        }
      }
    }

    await this.repository.bulkDeleteWorkLogs(ids, userId);
  }

  async bulkUpdateStatus(ids: string[], action: 'approved' | 'rejected', userId: string, userCompanyId: string): Promise<void> {
    for (const id of ids) {
      const basicLog = await this.repository.getWorkLogBasic(id);
      if (!basicLog) {
        throw new NotFoundError(`Work log with ID ${id} not found`);
      }
      if (basicLog.company_id !== userCompanyId) {
        throw new ForbiddenError(`Access denied: Work log with ID ${id} belongs to a different company`);
      }
    }

    await this.repository.bulkUpdateStatus(ids, action, userId);
  }

  async getWorkLogById(id: string, userCompanyId: string): Promise<DbWorkLogDetail> {
    const basicLog = await this.repository.getWorkLogBasic(id);
    if (!basicLog) {
      throw new NotFoundError('Work log not found');
    }

    if (basicLog.company_id !== userCompanyId) {
      throw new ForbiddenError('Access denied: Work log belongs to a different company');
    }

    const detail = await this.repository.getWorkLogById(id);
    if (!detail) {
      throw new NotFoundError('Work log not found');
    }

    return detail;
  }

  async getWorkLogs(
    userCompanyId: string,
    query: GetWorkLogsQuery
  ): Promise<{
    logs: DbWorkLogListItem[];
    total: number;
    limit: number;
    offset: number;
  }> {
    let dbSortBy: string | null = null;
    if (query.sortBy) {
      const mapping: Record<string, string> = {
        logDate: 'log_date',
        workedHours: 'worked_hours',
        status: 'status',
        employee: 'employee',
      };
      dbSortBy = mapping[query.sortBy] || null;
    }

    const logs = await this.repository.getWorkLogs(
      userCompanyId,
      query.employeeId || null,
      query.fromDate || null,
      query.toDate || null,
      query.status || null,
      query.search || null,
      dbSortBy,
      query.sortOrder || null,
      query.limit,
      query.offset
    );

    const total = logs.length > 0 ? parseInt(logs[0].total_count, 10) : 0;

    return {
      logs,
      total,
      limit: query.limit,
      offset: query.offset,
    };
  }

  async getEmployeeProjects(userId: string): Promise<{ id: string; name: string }[]> {
    const employee = await this.repository.getEmployeeByUserId(userId);
    if (!employee) {
      throw new ForbiddenError('Only registered employees can view their assigned projects');
    }
    return await this.repository.getEmployeeProjects(userId);
  }
}
