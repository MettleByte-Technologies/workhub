import { NotFoundError, ForbiddenError } from '../../shared/utils/errors';
import type { ITaskRepository } from './task.repository';
import {
  mapTaskRow,
  mapTaskListRow,
  mapEmployeeTaskRow,
  mapProjectTaskRow,
} from './task.mapper';
import type {
  CreateTaskRequest,
  UpdateTaskRequest,
  UpdateTaskStatusRequest,
  AddTaskAssigneeRequest,
  UpdateTaskAssigneesRequest,
  TaskQuery,
  EmployeeTasksQuery,
  ProjectTasksQuery,
  TaskResponse,
  TaskListResponse,
  EmployeeTaskResponse,
  ProjectTaskResponse,
} from './task.schema';

export interface ITaskService {
  createTask(
    data: CreateTaskRequest,
    userId: string,
    role: 'admin' | 'employee',
    companyId: string
  ): Promise<{ id: string }>;
  updateTask(id: string, data: UpdateTaskRequest, userId: string): Promise<void>;
  deleteTask(id: string, userId: string): Promise<void>;
  getTaskById(id: string): Promise<TaskResponse>;
  getTasks(query: TaskQuery): Promise<{ tasks: TaskListResponse[]; total: number; limit: number; offset: number }>;
  addTaskAssignee(taskId: string, data: AddTaskAssigneeRequest, userId: string): Promise<void>;
  removeTaskAssignee(taskId: string, employeeId: string, userId: string): Promise<void>;
  updateTaskAssignees(taskId: string, data: UpdateTaskAssigneesRequest, userId: string): Promise<void>;
  getEmployeeTasks(employeeId: string, query: EmployeeTasksQuery): Promise<{ tasks: EmployeeTaskResponse[]; total: number; limit: number; offset: number }>;
  getProjectTasks(
    projectId: string,
    companyId: string,
    query: ProjectTasksQuery,
    userContext: { userId: string; role: 'admin' | 'employee' }
  ): Promise<{ tasks: ProjectTaskResponse[]; total: number; limit: number; offset: number }>;
  updateTaskStatus(id: string, data: UpdateTaskStatusRequest, userId: string): Promise<void>;
}

export class TaskService implements ITaskService {
  constructor(private readonly repository: ITaskRepository) {}

  async createTask(
    data: CreateTaskRequest,
    userId: string,
    role: 'admin' | 'employee',
    companyId: string
  ): Promise<{ id: string }> {
    const projCompanyId = await this.repository.getProjectCompanyId(data.projectId);
    if (!projCompanyId) {
      throw new NotFoundError('Project not found');
    }
    if (projCompanyId !== companyId) {
      throw new ForbiddenError('Access denied: Project belongs to a different company');
    }

    if (role === 'employee') {
      const emp = await this.repository.getEmployeeByUserId(userId);
      if (!emp) {
        throw new ForbiddenError('Employee record not found for user');
      }
      const isMember = await this.repository.isProjectMember(data.projectId, emp.id);
      if (!isMember) {
        throw new ForbiddenError('Access denied: You are not assigned to this project');
      }
    }

    const id = await this.repository.createTask(
      data.projectId,
      data.name,
      data.description || null,
      data.priority,
      data.dueDate || null,
      userId,
      data.assigneeIds || null
    );
    return { id };
  }

  async updateTask(
    id: string,
    data: UpdateTaskRequest,
    userId: string
  ): Promise<void> {
    await this.repository.updateTask(
      id,
      data.name,
      data.description || null,
      data.priority,
      data.status,
      data.dueDate || null,
      userId
    );
  }

  async deleteTask(id: string, userId: string): Promise<void> {
    await this.repository.deleteTask(id, userId);
  }

  async getTaskById(id: string): Promise<TaskResponse> {
    const row = await this.repository.getTaskById(id);
    if (!row) {
      throw new NotFoundError('Task not found');
    }
    return mapTaskRow(row);
  }

  async getTasks(
    query: TaskQuery
  ): Promise<{ tasks: TaskListResponse[]; total: number; limit: number; offset: number }> {
    let dbSortBy: string | null = null;
    if (query.sortBy) {
      const mapping: Record<string, string> = {
        name: 'name',
        projectName: 'project_name',
        status: 'status',
        priority: 'priority',
        dueDate: 'due_date',
      };
      dbSortBy = mapping[query.sortBy] || null;
    }

    const rows = await this.repository.getTasks(
      query.projectId || null,
      query.status || null,
      query.priority || null,
      query.assigneeId || null,
      query.fromDate || null,
      query.toDate || null,
      query.search || null,
      dbSortBy,
      query.sortOrder || null,
      query.limit,
      query.offset
    );

    if (rows.length === 0) {
      return { tasks: [], total: 0, limit: query.limit, offset: query.offset };
    }

    const tasks = rows.map(mapTaskListRow);
    const total = Number(rows[0].total_count) || 0;

    return { tasks, total, limit: query.limit, offset: query.offset };
  }

  async addTaskAssignee(
    taskId: string,
    data: AddTaskAssigneeRequest,
    userId: string
  ): Promise<void> {
    await this.repository.addTaskAssignee(taskId, data.employeeId, userId);
  }

  async removeTaskAssignee(
    taskId: string,
    employeeId: string,
    userId: string
  ): Promise<void> {
    await this.repository.removeTaskAssignee(taskId, employeeId, userId);
  }

  async updateTaskAssignees(
    taskId: string,
    data: UpdateTaskAssigneesRequest,
    userId: string
  ): Promise<void> {
    await this.repository.updateTaskAssignees(taskId, data.assigneeIds, userId);
  }

  async getEmployeeTasks(
    employeeId: string,
    query: EmployeeTasksQuery
  ): Promise<{ tasks: EmployeeTaskResponse[]; total: number; limit: number; offset: number }> {
    const rows = await this.repository.getEmployeeTasks(
      employeeId,
      query.status || null,
      query.priority || null,
      query.limit,
      query.offset
    );

    if (rows.length === 0) {
      return { tasks: [], total: 0, limit: query.limit, offset: query.offset };
    }

    const tasks = rows.map(mapEmployeeTaskRow);
    const total = Number(rows[0].total_count) || 0;

    return { tasks, total, limit: query.limit, offset: query.offset };
  }

  async getProjectTasks(
    projectId: string,
    companyId: string,
    query: ProjectTasksQuery,
    userContext: { userId: string; role: 'admin' | 'employee' }
  ): Promise<{ tasks: ProjectTaskResponse[]; total: number; limit: number; offset: number }> {
    const projCompanyId = await this.repository.getProjectCompanyId(projectId);
    if (!projCompanyId) {
      throw new NotFoundError('Project not found');
    }
    if (projCompanyId !== companyId) {
      throw new ForbiddenError('Access denied: Project belongs to a different company');
    }

    if (userContext.role === 'employee') {
      const emp = await this.repository.getEmployeeByUserId(userContext.userId);
      if (!emp) {
        throw new ForbiddenError('Employee record not found for user');
      }
      const isMember = await this.repository.isProjectMember(projectId, emp.id);
      if (!isMember) {
        throw new ForbiddenError('Access denied: You are not assigned to this project');
      }
    }

    const rows = await this.repository.getProjectTasks(
      projectId,
      query.status || null,
      query.priority || null,
      query.limit,
      query.offset
    );

    if (rows.length === 0) {
      return { tasks: [], total: 0, limit: query.limit, offset: query.offset };
    }

    const tasks = rows.map(mapProjectTaskRow);
    const total = Number(rows[0].total_count) || 0;

    return { tasks, total, limit: query.limit, offset: query.offset };
  }

  async updateTaskStatus(
    id: string,
    data: UpdateTaskStatusRequest,
    userId: string
  ): Promise<void> {
    await this.repository.updateTaskStatus(id, data.status, userId);
  }
}
