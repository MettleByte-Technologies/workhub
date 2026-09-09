import type { Request, Response } from 'express';
import { sendSuccess } from '../../shared/utils/response';
import { UnauthorizedError, BadRequestError } from '../../shared/utils/errors';
import type { IEmployeeService } from './employee.service';
import { EmployeeMapper } from './employee.mapper';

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

  resendInvite = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }

    const { companyId, role, id: userId } = req.user;
    const employeeId = req.params.id || req.body?.employeeId;

    if (!employeeId) {
      throw new BadRequestError('Employee ID is required');
    }

    const result = await this.employeeService.resendInvite(
      employeeId,
      companyId,
      role,
      userId,
      req.body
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
    const { status, limit, offset, search, sortBy, sortOrder } = req.query as any;

    const result = await this.employeeService.getEmployees(
      companyId,
      status,
      search,
      sortBy,
      sortOrder,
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
    const result = await this.employeeService.updateEmployeeProfile(userId, req.body);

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

    const employee = await this.employeeService.getEmployeeById(
      employeeId,
      companyId,
      role,
      userId
    );

    const data = EmployeeMapper.toResponseDTO(employee);

    sendSuccess(res, data, 'Employee details retrieved successfully.', 200);
  };

  updateEmployee = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }

    const { companyId, role, id: userId } = req.user;
    const { id: employeeId } = req.params;

    const employee = await this.employeeService.updateEmployee(
      employeeId,
      companyId,
      role,
      userId,
      req.body
    );

    const data = EmployeeMapper.toResponseDTO(employee);

    sendSuccess(res, data, 'Employee updated successfully.', 200);
  };

  updateEmployeeStatus = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }

    const { companyId, role, id: userId } = req.user;
    const { id: employeeId } = req.params;
    const { status } = req.body;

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

  getNextEmployeeId = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }

    const { companyId } = req.user;
    const result = await this.employeeService.getNextEmployeeId(companyId);

    sendSuccess(res, result, 'Next employee ID fetched successfully.', 200);
  };
}
