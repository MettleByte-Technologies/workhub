import type { Request, Response } from 'express';
import { sendSuccess } from '../../shared/utils/response';
import { UnauthorizedError } from '../../shared/utils/errors';
import type { IEmployeeService } from './employee.service';

export class EmployeeController {
  constructor(private readonly employeeService: IEmployeeService) {}

  inviteEmployee = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }

    const { companyId, id: userId } = req.user;
    const result = await this.employeeService.inviteEmployee(companyId, userId, req.body);

    sendSuccess(
      res,
      result,
      'Employee invited successfully. Onboarding pending.',
      201
    );
  };

  completeOnboarding = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }

    const { id: userId, role, companyId } = req.user;
    await this.employeeService.completeOnboarding(userId, role, companyId, req.body);

    sendSuccess(
      res,
      null,
      'Employee onboarding completed successfully.',
      200
    );
  };

  getEmployees = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }

    const { companyId } = req.user;
    const { status, limit, offset } = req.query as any;

    const result = await this.employeeService.getEmployees(
      companyId,
      status,
      limit,
      offset
    );

    sendSuccess(
      res,
      result,
      'Employees retrieved successfully.',
      200
    );
  };

  getEmployeeProfile = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }

    const { id: userId } = req.user;
    const result = await this.employeeService.getEmployeeProfile(userId);

    sendSuccess(
      res,
      result,
      'Employee profile retrieved successfully.',
      200
    );
  };
}
