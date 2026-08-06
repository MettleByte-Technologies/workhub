import { ConflictError, ForbiddenError, NotFoundError, BadRequestError } from '../../shared/utils/errors';
import { IAttendanceRepository, DbCheckOutResult, DbTimeEntry } from './attendance.repository';

export interface IAttendanceService {
  checkIn(userId: string): Promise<string>;
  checkOut(userId: string, date: string, exitTime: string): Promise<DbCheckOutResult>;
  getTodayStatus(userId: string): Promise<DbTimeEntry | null>;
}

export class AttendanceService implements IAttendanceService {
  constructor(private readonly repository: IAttendanceRepository) {}

  async checkIn(userId: string): Promise<string> {
    const employee = await this.repository.getEmployeeByUserId(userId);
    if (!employee) {
      throw new ForbiddenError('Only registered employees can check in');
    }

    const todayEntry = await this.repository.getTodayTimeEntry(employee.id);
    if (todayEntry) {
      throw new ConflictError('You have already checked in for today');
    }

    return await this.repository.checkIn(userId);
  }

  async checkOut(userId: string, date: string, exitTime: string): Promise<DbCheckOutResult> {
    const employee = await this.repository.getEmployeeByUserId(userId);
    if (!employee) {
      throw new ForbiddenError('Only registered employees can check out');
    }

    const todayEntry = await this.repository.getTodayTimeEntry(employee.id);
    if (!todayEntry) {
      throw new BadRequestError('No check-in record found for today. Please check in first.');
    }

    if (todayEntry.exit_time) {
      throw new ConflictError('You have already checked out for today');
    }

    try {
      return await this.repository.checkOut(userId, date, exitTime);
    } catch (error: any) {
      if (error.message && error.message.includes('Time entry not found')) {
        throw new NotFoundError('Time entry not found for this date');
      }
      throw error;
    }
  }

  async getTodayStatus(userId: string): Promise<DbTimeEntry | null> {
    const employee = await this.repository.getEmployeeByUserId(userId);
    if (!employee) {
      throw new ForbiddenError('Only registered employees can view attendance status');
    }

    return await this.repository.getTodayTimeEntry(employee.id);
  }
}
