import { callProcedure } from '../../shared/db/call-procedure';
import pool from '../../shared/db/pool';
import { DbProjectRow, DbProjectWorkLog } from './project.mapper';

export interface DbProjectBasic {
  id: string;
  company_id: string;
}

export interface DbProjectMemberListItem {
  member_id: string;
  employee_id: string;
  employee_code: number | null;
  first_name: string;
  last_name: string;
  email: string;
  photo_url: string | null;
  designation: string | null;
}

export interface DbProjectRowWithTotal extends DbProjectRow {
  total_count: string;
}

export interface IProjectRepository {
  createProject(
    companyId: string,
    title: string,
    description: string | null,
    colorHex: string | null,
    startDate: string | null,
    endDate: string | null,
    memberIds: string[] | null,
    createdBy: string
  ): Promise<string>;

  updateProject(
    id: string,
    title: string,
    description: string | null,
    colorHex: string | null,
    startDate: string | null,
    endDate: string | null,
    status: string,
    memberIds: string[] | null,
    modifiedBy: string
  ): Promise<void>;

  updateProjectStatus(
    id: string,
    status: string,
    modifiedBy: string
  ): Promise<void>;

  deleteProject(id: string, modifiedBy: string): Promise<void>;

  getProjectById(id: string): Promise<DbProjectRow | null>;

  getProjectByIdBasic(id: string): Promise<DbProjectBasic | null>;

  getProjects(
    companyId: string,
    status: string | null,
    search: string | null,
    employeeId: string | null,
    limit: number,
    offset: number
  ): Promise<DbProjectRowWithTotal[]>;

  addProjectMember(projectId: string, employeeId: string, createdBy: string): Promise<void>;

  removeProjectMember(projectId: string, employeeId: string, modifiedBy: string): Promise<void>;

  getProjectMembers(projectId: string): Promise<DbProjectMemberListItem[]>;

  getEmployeeCompanyId(employeeId: string): Promise<string | null>;

  getEmployeeByUserId(userId: string): Promise<{ id: string; company_id: string } | null>;

  isProjectMember(projectId: string, employeeId: string): Promise<boolean>;

  getProjectWorkLogs(
    projectId: string,
    employeeId: string | null,
    fromDate: string | null,
    toDate: string | null,
    limit: number | null,
    offset: number
  ): Promise<DbProjectWorkLog[]>;
}

export class ProjectRepository implements IProjectRepository {
  async createProject(
    companyId: string,
    title: string,
    description: string | null,
    colorHex: string | null,
    startDate: string | null,
    endDate: string | null,
    memberIds: string[] | null,
    createdBy: string
  ): Promise<string> {
    interface Result {
      p_id: string;
    }
    const results = await callProcedure<Result>(
      'sp_add_project',
      [
        companyId,
        title,
        description,
        colorHex,
        startDate,
        endDate,
        memberIds,
        createdBy,
      ],
      { type: 'procedure', outParamsCount: 1 }
    );
    const result = results[0];
    if (!result) {
      throw new Error('Failed to retrieve project ID from database procedure');
    }
    return result.p_id;
  }

  async updateProject(
    id: string,
    title: string,
    description: string | null,
    colorHex: string | null,
    startDate: string | null,
    endDate: string | null,
    status: string,
    memberIds: string[] | null,
    modifiedBy: string
  ): Promise<void> {
    await callProcedure(
      'sp_update_project',
      [
        id,
        title,
        description,
        colorHex,
        startDate,
        endDate,
        status,
        memberIds,
        modifiedBy,
      ],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async updateProjectStatus(
    id: string,
    status: string,
    modifiedBy: string
  ): Promise<void> {
    await callProcedure(
      'sp_update_project_status',
      [id, status, modifiedBy],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async deleteProject(id: string, modifiedBy: string): Promise<void> {
    await callProcedure(
      'sp_delete_project',
      [id, modifiedBy],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async getProjectById(id: string): Promise<DbProjectRow | null> {
    const results = await callProcedure<DbProjectRow>(
      'sp_get_project_by_id',
      [id],
      { type: 'function' }
    );
    return results[0] || null;
  }

  async getProjectByIdBasic(id: string): Promise<DbProjectBasic | null> {
    const result = await pool.query(
      'SELECT id, company_id FROM project WHERE id = $1 AND is_deleted = false',
      [id]
    );
    return result.rows[0] || null;
  }

  async getProjects(
    companyId: string,
    status: string | null,
    search: string | null,
    employeeId: string | null,
    limit: number,
    offset: number
  ): Promise<DbProjectRowWithTotal[]> {
    return await callProcedure<DbProjectRowWithTotal>(
      'sp_get_projects',
      [companyId, status, search, employeeId, limit, offset],
      { type: 'function' }
    );
  }

  async addProjectMember(projectId: string, employeeId: string, createdBy: string): Promise<void> {
    await callProcedure(
      'sp_add_project_member',
      [projectId, employeeId, createdBy],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async removeProjectMember(projectId: string, employeeId: string, modifiedBy: string): Promise<void> {
    await callProcedure(
      'sp_remove_project_member',
      [projectId, employeeId, modifiedBy],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async getProjectMembers(projectId: string): Promise<DbProjectMemberListItem[]> {
    return await callProcedure<DbProjectMemberListItem>(
      'sp_get_project_members',
      [projectId],
      { type: 'function' }
    );
  }

  async getEmployeeCompanyId(employeeId: string): Promise<string | null> {
    const result = await pool.query(
      'SELECT company_id FROM employee WHERE id = $1 AND is_deleted = false',
      [employeeId]
    );
    return result.rows[0]?.company_id || null;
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

  async getProjectWorkLogs(
    projectId: string,
    employeeId: string | null,
    fromDate: string | null,
    toDate: string | null,
    limit: number | null,
    offset: number
  ): Promise<DbProjectWorkLog[]> {
    return await callProcedure<DbProjectWorkLog>(
      'sp_get_project_work_logs',
      [projectId, employeeId, fromDate, toDate, limit, offset],
      { type: 'function' }
    );
  }
}
