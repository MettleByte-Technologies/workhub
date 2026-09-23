import { NotFoundError, ForbiddenError } from '../../shared/utils/errors';
import { sendTaskAssignmentEmail } from '../../shared/utils/email';
import type { ITaskRepository } from './task.repository';
import {
  mapTaskRow,
  mapTaskListRow,
  mapEmployeeTaskRow,
} from './task.mapper';
import type {
  CreateTaskRequest,
  UpdateTaskRequest,
  UpdateTaskStatusRequest,
  AddTaskAssigneeRequest,
  UpdateTaskAssigneesRequest,
  BulkUpdateTaskStatusRequest,
  BulkDeleteTasksRequest,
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
  getTasks(companyId: string, query: TaskQuery): Promise<{ tasks: TaskListResponse[]; total: number; limit: number; offset: number }>;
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
  bulkUpdateTaskStatus(data: BulkUpdateTaskStatusRequest, userId: string): Promise<void>;
  bulkDeleteTasks(data: BulkDeleteTasksRequest, userId: string): Promise<void>;
}

export class TaskService implements ITaskService {
  constructor(private readonly repository: ITaskRepository) {}

  async createTask(
    data: CreateTaskRequest,
    userId: string,
    role: 'admin' | 'employee',
    companyId: string
  ): Promise<{ id: string }> {
    const project = await this.repository.getProjectDetails(data.projectId);
    if (!project) {
      throw new NotFoundError('Project not found');
    }
    if (project.company_id !== companyId) {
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

    // If assignees were assigned, send notification email to each assignee
    if (data.assigneeIds && data.assigneeIds.length > 0) {
      this.sendTaskAssignmentNotifications(id, project.name).catch((err) => {
        console.error('❌ Failed to send task assignment notification emails:', err);
      });
    }

    return { id };
  }

  private async sendTaskAssignmentNotifications(
    taskId: string,
    projectName: string
  ): Promise<void> {
    try {
      const task = await this.getTaskById(taskId);
      if (!task || !task.assignees || task.assignees.length === 0) {
        return;
      }

      const emailPromises = task.assignees.map(async (assignee) => {
        if (!assignee.email) {
          console.warn(`⚠️ Skipping task assignment email for assignee ${assignee.employeeId}: No email found`);
          return;
        }

        const employeeName = [assignee.firstName, assignee.lastName]
          .filter(Boolean)
          .join(' ')
          .trim() || 'Team Member';

        try {
          await sendTaskAssignmentEmail({
            toEmail: assignee.email,
            employeeName,
            projectName,
            taskName: task.name,
            dueDate: task.dueDate,
            description: task.description,
          });
        } catch (emailErr) {
          console.error(`❌ Error sending task assignment email to ${assignee.email}:`, emailErr);
        }
      });

      await Promise.allSettled(emailPromises);
    } catch (error) {
      console.error(`❌ Failed to retrieve task ${taskId} details for assignment emails:`, error);
    }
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
    companyId: string,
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
      companyId,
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
      companyId,
      projectId,
      query.status || null,
      query.priority || null,
      null,
      null,
      null,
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

  async updateTaskStatus(
    id: string,
    data: UpdateTaskStatusRequest,
    userId: string
  ): Promise<void> {
    await this.repository.updateTaskStatus(id, data.status, userId);
  }

  async bulkUpdateTaskStatus(
    data: BulkUpdateTaskStatusRequest,
    userId: string
  ): Promise<void> {
    await this.repository.bulkUpdateTaskStatus(data.ids, data.status, userId);
  }

  async bulkDeleteTasks(
    data: BulkDeleteTasksRequest,
    userId: string
  ): Promise<void> {
    await this.repository.bulkDeleteTasks(data.ids, userId);
  }
}
