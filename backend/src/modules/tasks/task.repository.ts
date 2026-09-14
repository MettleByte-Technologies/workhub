import { callProcedure } from '../../shared/db/call-procedure';
import pool from '../../shared/db/pool';
import type {
  DbTaskRow,
  DbTaskListRow,
  DbEmployeeTaskRow,
  DbProjectTaskRow,
} from './task.mapper';

// --- Interface ---

export interface ITaskRepository {
  createTask(
    projectId: string,
    name: string,
    description: string | null,
    priority: string,
    dueDate: string | null,
    createdBy: string,
    assigneeIds: string[] | null
  ): Promise<string>;

  updateTask(
    id: string,
    name: string,
    description: string | null,
    priority: string,
    status: string,
    dueDate: string | null,
    modifiedBy: string
  ): Promise<void>;

  deleteTask(id: string, modifiedBy: string): Promise<void>;

  getTaskById(id: string): Promise<DbTaskRow | null>;

  getTasks(
    companyId: string,
    projectId: string | null,
    status: string | null,
    priority: string | null,
    assigneeId: string | null,
    fromDate: string | null,
    toDate: string | null,
    search: string | null,
    sortBy: string | null,
    sortOrder: string | null,
    limit: number,
    offset: number
  ): Promise<DbTaskListRow[]>;

  addTaskAssignee(taskId: string, employeeId: string, createdBy: string): Promise<void>;

  removeTaskAssignee(taskId: string, employeeId: string, modifiedBy: string): Promise<void>;

  updateTaskAssignees(taskId: string, assigneeIds: string[], modifiedBy: string): Promise<void>;

  getEmployeeTasks(
    employeeId: string,
    status: string | null,
    priority: string | null,
    limit: number,
    offset: number
  ): Promise<DbEmployeeTaskRow[]>;

  getProjectTasks(
    projectId: string,
    status: string | null,
    priority: string | null,
    limit: number,
    offset: number
  ): Promise<DbProjectTaskRow[]>;

  updateTaskStatus(taskId: string, status: string, modifiedBy: string): Promise<void>;

  bulkUpdateTaskStatus(taskIds: string[], status: string, modifiedBy: string): Promise<void>;

  bulkDeleteTasks(taskIds: string[], modifiedBy: string): Promise<void>;

  getProjectCompanyId(projectId: string): Promise<string | null>;

  getProjectDetails(projectId: string): Promise<{ id: string; name: string; company_id: string } | null>;

  getEmployeeByUserId(userId: string): Promise<{ id: string; company_id: string } | null>;

  isProjectMember(projectId: string, employeeId: string): Promise<boolean>;
}

// --- Implementation ---

export class TaskRepository implements ITaskRepository {
  /**
   * Calls sp_create_task. The OUT param p_id is at position 7 (before p_assignee_ids),
   * so we pass null explicitly at that position instead of relying on outParamsCount.
   */
  async createTask(
    projectId: string,
    name: string,
    description: string | null,
    priority: string,
    dueDate: string | null,
    createdBy: string,
    assigneeIds: string[] | null
  ): Promise<string> {
    interface Result {
      p_id: string;
    }
    const results = await callProcedure<Result>(
      'sp_create_task',
      [projectId, name, description, priority, dueDate, createdBy, null, assigneeIds],
      { type: 'procedure', outParamsCount: 0 }
    );
    const result = results[0];
    if (!result) {
      throw new Error('Failed to retrieve task ID from database procedure');
    }
    return result.p_id;
  }

  async updateTask(
    id: string,
    name: string,
    description: string | null,
    priority: string,
    status: string,
    dueDate: string | null,
    modifiedBy: string
  ): Promise<void> {
    await callProcedure(
      'sp_update_task',
      [id, name, description, priority, status, dueDate, modifiedBy],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async deleteTask(id: string, modifiedBy: string): Promise<void> {
    await callProcedure(
      'sp_delete_task',
      [id, modifiedBy],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async getTaskById(id: string): Promise<DbTaskRow | null> {
    const results = await callProcedure<DbTaskRow>(
      'sp_get_task_by_id',
      [id],
      { type: 'function' }
    );
    return results[0] || null;
  }

  async getTasks(
    companyId: string,
    projectId: string | null,
    status: string | null,
    priority: string | null,
    assigneeId: string | null,
    fromDate: string | null,
    toDate: string | null,
    search: string | null,
    sortBy: string | null,
    sortOrder: string | null,
    limit: number,
    offset: number
  ): Promise<DbTaskListRow[]> {
    return await callProcedure<DbTaskListRow>(
      'sp_get_tasks',
      [companyId, projectId, status, priority, assigneeId, fromDate, toDate, search, sortBy, sortOrder, limit, offset],
      { type: 'function' }
    );
  }

  async addTaskAssignee(
    taskId: string,
    employeeId: string,
    createdBy: string
  ): Promise<void> {
    await callProcedure(
      'sp_add_task_assignee',
      [taskId, employeeId, createdBy],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async removeTaskAssignee(
    taskId: string,
    employeeId: string,
    modifiedBy: string
  ): Promise<void> {
    await callProcedure(
      'sp_remove_task_assignee',
      [taskId, employeeId, modifiedBy],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async updateTaskAssignees(
    taskId: string,
    assigneeIds: string[],
    modifiedBy: string
  ): Promise<void> {
    await callProcedure(
      'sp_update_task_assignees',
      [taskId, assigneeIds, modifiedBy],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async getEmployeeTasks(
    employeeId: string,
    status: string | null,
    priority: string | null,
    limit: number,
    offset: number
  ): Promise<DbEmployeeTaskRow[]> {
    return await callProcedure<DbEmployeeTaskRow>(
      'sp_get_employee_tasks',
      [employeeId, status, priority, limit, offset],
      { type: 'function' }
    );
  }

  async getProjectTasks(
    projectId: string,
    status: string | null,
    priority: string | null,
    limit: number,
    offset: number
  ): Promise<DbProjectTaskRow[]> {
    return await callProcedure<DbProjectTaskRow>(
      'sp_get_project_tasks',
      [projectId, status, priority, limit, offset],
      { type: 'function' }
    );
  }

  async updateTaskStatus(
    taskId: string,
    status: string,
    modifiedBy: string
  ): Promise<void> {
    await callProcedure(
      'sp_update_task_status',
      [taskId, status, modifiedBy],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async bulkUpdateTaskStatus(
    taskIds: string[],
    status: string,
    modifiedBy: string
  ): Promise<void> {
    await callProcedure(
      'sp_bulk_update_task_status',
      [taskIds, status, modifiedBy],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async bulkDeleteTasks(
    taskIds: string[],
    modifiedBy: string
  ): Promise<void> {
    await callProcedure(
      'sp_bulk_delete_tasks',
      [taskIds, modifiedBy],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async getProjectCompanyId(projectId: string): Promise<string | null> {
    const result = await pool.query(
      'SELECT company_id FROM project WHERE id = $1 AND is_deleted = false',
      [projectId]
    );
    return result.rows[0]?.company_id || null;
  }

  async getProjectDetails(projectId: string): Promise<{ id: string; name: string; company_id: string } | null> {
    const result = await pool.query(
      'SELECT id, name, company_id FROM project WHERE id = $1 AND is_deleted = false',
      [projectId]
    );
    return result.rows[0] || null;
  }

  async getEmployeeByUserId(userId: string): Promise<{ id: string; company_id: string } | null> {
    const result = await pool.query(
      'SELECT id, company_id FROM employee WHERE user_id = $1 AND is_deleted = false',
      [userId]
    );
    return result.rows[0] || null;
  }

  async isProjectMember(projectId: string, employeeId: string): Promise<boolean> {
    const result = await pool.query(
      'SELECT 1 FROM project_member WHERE project_id = $1 AND employee_id = $2 AND is_deleted = false',
      [projectId, employeeId]
    );
    return (result.rowCount ?? 0) > 0;
  }
}
