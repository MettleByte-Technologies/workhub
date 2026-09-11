import type { Request, Response } from 'express';
import { sendSuccess } from '../../shared/utils/response';
import { UnauthorizedError } from '../../shared/utils/errors';
import type { IEmployeeService } from './employee.service';
import type {
  InviteEmployeeInput,
  CompleteOnboardingInput,
  GetEmployeesQuery,
  UpdateEmployeeRequest,
  UpdateProfileRequest,
  UpdateEmployeeStatusInput,
  ResendInviteInput,
  EmployeeDashboardStatsQuery,
  BulkDeleteEmployeesInput,
} from './employee.schema';

export class EmployeeController {
  
  constructor(private readonly employeeService: IEmployeeService) {}

  inviteEmployee = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }

    const { companyId, id: userId } = req.user;
    const body = req.body as InviteEmployeeInput;
    const result = await this.employeeService.inviteEmployee(companyId, userId, body);

    sendSuccess(
      res,
      result,
      'Employee invited successfully. Onboarding pending.',
      201
    );
  };

  resendInvite = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }

    const { companyId, role, id: userId } = req.user;
    const employeeId = req.params.id || req.body?.employeeId;
    const body = req.body as ResendInviteInput | undefined;

    const result = await this.employeeService.resendInvite(
      employeeId,
      companyId,
      role,
      userId,
      body
    );

    sendSuccess(
      res,
      result,
      'Employee invitation resent successfully.',
      200
    );
  };

  completeOnboarding = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }

    const { id: userId, role, companyId } = req.user;
    const body = req.body as CompleteOnboardingInput;
    await this.employeeService.completeOnboarding(userId, role, companyId, body);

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
    const query = req.query as unknown as GetEmployeesQuery;

    const result = await this.employeeService.getEmployees(companyId, query);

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

    const { id: userId, companyId, role } = req.user;
    const result = await this.employeeService.getEmployeeProfile(userId, companyId, role);

    sendSuccess(
      res,
      result,
      'Employee profile retrieved successfully.',
      200
    );
  };

  updateEmployeeProfile = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }

    const { id: userId } = req.user;
    const body = req.body as UpdateProfileRequest;
    const result = await this.employeeService.updateEmployeeProfile(userId, body);

    sendSuccess(
      res,
      result,
      'Employee profile updated successfully.',
      200
    );
  };

  getEmployeeById = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }

    const { companyId, role, id: userId } = req.user;
    const { id: employeeId } = req.params;

    const data = await this.employeeService.getEmployeeById(
      employeeId,
      companyId,
      role,
      userId
    );

    sendSuccess(res, data, 'Employee details retrieved successfully.', 200);
  };

  updateEmployee = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }

    const { companyId, role, id: userId } = req.user;
    const { id: employeeId } = req.params;
    const body = req.body as UpdateEmployeeRequest;

    const data = await this.employeeService.updateEmployee(
      employeeId,
      companyId,
      role,
      userId,
      body
    );

    sendSuccess(res, data, 'Employee updated successfully.', 200);
  };

  updateEmployeeStatus = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }

    const { companyId, role, id: userId } = req.user;
    const { id: employeeId } = req.params;
    const { status } = req.body as UpdateEmployeeStatusInput;

    await this.employeeService.updateEmployeeStatus(
      employeeId,
      companyId,
      role,
      userId,
      status
    );

    sendSuccess(res, null, `Employee status updated to ${status} successfully.`, 200);
  };

  deleteEmployee = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }

    const { companyId, role, id: userId } = req.user;
    const { id: employeeId } = req.params;

    await this.employeeService.deleteEmployee(employeeId, companyId, role, userId);

    sendSuccess(res, null, 'Employee deleted successfully.', 200);
  };

  bulkDeleteEmployees = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }

    const { companyId, role, id: userId } = req.user;
    const { ids } = req.body as BulkDeleteEmployeesInput;

    await this.employeeService.bulkDeleteEmployees(ids, companyId, role, userId);

    sendSuccess(res, null, 'Employees deleted successfully.', 200);
  };

  getNextEmployeeId = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }

    const { companyId } = req.user;
    const result = await this.employeeService.getNextEmployeeId(companyId);

    sendSuccess(res, result, 'Next employee ID fetched successfully.', 200);
  };

  getEmployeeDashboardStats = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }

    const { companyId, role, id: userId } = req.user;
    const { id: employeeId } = req.params;
    const query = req.query as unknown as EmployeeDashboardStatsQuery;

    const result = await this.employeeService.getEmployeeDashboardStats(
      employeeId,
      companyId,
      role,
      userId,
      query
    );

    sendSuccess(res, result, 'Employee dashboard stats retrieved successfully.', 200);
  };

  getEmployeeComponents = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }

    const { companyId, role, id: userId } = req.user;
    const { id: employeeId } = req.params;

    const result = await this.employeeService.getEmployeeComponents(
      employeeId,
      companyId,
      role,
      userId
    );

    sendSuccess(res, result, 'Employee components retrieved successfully.', 200);
  };
}
