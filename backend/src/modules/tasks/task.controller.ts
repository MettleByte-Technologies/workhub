import type { Request, Response } from 'express';
import type { ITaskService } from './task.service';
import { sendSuccess } from '../../shared/utils/response';
import { UnauthorizedError } from '../../shared/utils/errors';

export class TaskController {
  constructor(private readonly service: ITaskService) {}

  createTask = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { id: userId, role, companyId } = req.user;
    const result = await this.service.createTask(req.body, userId, role, companyId);
    sendSuccess(res, result, 'Task created successfully', 201);
  };

  updateTask = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { id: userId } = req.user;
    const { id } = req.params;
    await this.service.updateTask(id, req.body, userId);
    sendSuccess(res, null, 'Task updated successfully');
  };

  deleteTask = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { id: userId } = req.user;
    const { id } = req.params;
    await this.service.deleteTask(id, userId);
    sendSuccess(res, null, 'Task deleted successfully');
  };

  getTaskById = async (req: Request, res: Response): Promise<void> => {
    const { id } = req.params;
    const result = await this.service.getTaskById(id);
    sendSuccess(res, result, 'Task retrieved successfully');
  };

  getTasks = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.getTasks(req.user?.companyId || '', req.query as any);
    sendSuccess(res, result, 'Tasks retrieved successfully');
  };

  addTaskAssignee = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { id: userId } = req.user;
    const { id } = req.params;
    await this.service.addTaskAssignee(id, req.body, userId);
    sendSuccess(res, null, 'Assignee added successfully', 201);
  };

  removeTaskAssignee = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { id: userId } = req.user;
    const { id, employeeId } = req.params;
    await this.service.removeTaskAssignee(id, employeeId, userId);
    sendSuccess(res, null, 'Assignee removed successfully');
  };

  updateTaskAssignees = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { id: userId } = req.user;
    const { id } = req.params;
    await this.service.updateTaskAssignees(id, req.body, userId);
    sendSuccess(res, null, 'Assignees updated successfully');
  };

  getEmployeeTasks = async (req: Request, res: Response): Promise<void> => {
    const { employeeId } = req.params;
    const result = await this.service.getEmployeeTasks(employeeId, req.query as any);
    sendSuccess(res, result, 'Employee tasks retrieved successfully');
  };

  getProjectTasks = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { id: userId, role, companyId } = req.user;
    const { projectId } = req.params;
    const result = await this.service.getProjectTasks(projectId, companyId, req.query as any, { userId, role });
    sendSuccess(res, result, 'Project tasks retrieved successfully');
  };

  updateTaskStatus = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { id: userId } = req.user;
    const { id } = req.params;
    await this.service.updateTaskStatus(id, req.body, userId);
    sendSuccess(res, null, 'Task status updated successfully');
  };

  bulkUpdateTaskStatus = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { id: userId } = req.user;
    await this.service.bulkUpdateTaskStatus(req.body, userId);
    sendSuccess(res, null, 'Task statuses updated successfully');
  };

  bulkDeleteTasks = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { id: userId } = req.user;
    await this.service.bulkDeleteTasks(req.body, userId);
    sendSuccess(res, null, 'Tasks deleted successfully');
  };
}
