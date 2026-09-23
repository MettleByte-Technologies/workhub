import { BadRequestError, ForbiddenError, NotFoundError } from '../../shared/utils/errors';
import { DbProjectRow, DbProjectWorkLog } from './project.mapper';
import { IProjectRepository, DbProjectMemberListItem } from './project.repository';

export interface IProjectService {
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
    companyId: string,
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
    companyId: string,
    status: string,
    modifiedBy: string
  ): Promise<void>;

  deleteProject(id: string, companyId: string, modifiedBy: string): Promise<void>;

  getProjectById(
    id: string,
    companyId: string,
    userContext: { userId: string; role: 'admin' | 'employee' }
  ): Promise<DbProjectRow>;

  getProjects(
    companyId: string,
    status: string | null,
    search: string | null,
    employeeId: string | null,
    limit: number,
    offset: number,
    userContext: { userId: string; role: 'admin' | 'employee' }
  ): Promise<{
    projects: DbProjectRow[];
    total: number;
    limit: number;
    offset: number;
  }>;

  addProjectMember(projectId: string, companyId: string, employeeId: string, createdBy: string): Promise<void>;

  removeProjectMember(projectId: string, companyId: string, employeeId: string, modifiedBy: string): Promise<void>;

  getProjectMembers(
    projectId: string,
    companyId: string,
    userContext: { userId: string; role: 'admin' | 'employee' }
  ): Promise<DbProjectMemberListItem[]>;

  getProjectWorkLogs(
    projectId: string,
    companyId: string,
    employeeId: string | null,
    fromDate: string | null,
    toDate: string | null,
    limit: number,
    offset: number,
    userContext: { userId: string; role: 'admin' | 'employee' }
  ): Promise<{
    workLogs: DbProjectWorkLog[];
    total: number;
    limit: number;
    offset: number;
  }>;

  getProjectWorkLogsForExport(
    projectId: string,
    companyId: string,
    employeeId: string | null,
    fromDate: string | null,
    toDate: string | null,
    userContext: { userId: string; role: 'admin' | 'employee' }
  ): Promise<{
    project: DbProjectRow;
    workLogs: DbProjectWorkLog[];
  }>;
}

export class ProjectService implements IProjectService {
  constructor(private readonly repository: IProjectRepository) {}

  private validateDates(startDate: string | null, endDate: string | null): void {
    if (startDate && endDate) {
      const start = new Date(startDate);
      const end = new Date(endDate);
      if (start > end) {
        throw new BadRequestError('Start date must be before or equal to end date');
      }
    }
  }

  private async validateMembersCompany(memberIds: string[] | null, companyId: string): Promise<void> {
    if (memberIds && memberIds.length > 0) {
      for (const mId of memberIds) {
        const empCompanyId = await this.repository.getEmployeeCompanyId(mId);
        if (!empCompanyId) {
          throw new NotFoundError(`Employee with ID ${mId} not found`);
        }
        if (empCompanyId !== companyId) {
          throw new ForbiddenError(`Access denied: Employee with ID ${mId} belongs to a different company`);
        }
      }
    }
  }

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
    this.validateDates(startDate, endDate);
    await this.validateMembersCompany(memberIds, companyId);

    const defaultColor = colorHex || '#3B82F6';

    return await this.repository.createProject(
      companyId,
      title,
      description,
      defaultColor,
      startDate,
      endDate,
      memberIds,
      createdBy
    );
  }

  async updateProject(
    id: string,
    companyId: string,
    title: string,
    description: string | null,
    colorHex: string | null,
    startDate: string | null,
    endDate: string | null,
    status: string,
    memberIds: string[] | null,
    modifiedBy: string
  ): Promise<void> {
    const basic = await this.repository.getProjectByIdBasic(id);
    if (!basic) {
      throw new NotFoundError('Project not found');
    }
    if (basic.company_id !== companyId) {
      throw new ForbiddenError('Access denied: Project belongs to a different company');
    }

    this.validateDates(startDate, endDate);
    await this.validateMembersCompany(memberIds, companyId);

    const defaultColor = colorHex || '#3B82F6';

    try {
      await this.repository.updateProject(
        id,
        title,
        description,
        defaultColor,
        startDate,
        endDate,
        status,
        memberIds,
        modifiedBy
      );
    } catch (error: any) {
      if (error.message && error.message.includes('Project not found')) {
        throw new NotFoundError('Project not found');
      }
      throw error;
    }
  }

  async updateProjectStatus(
    id: string,
    companyId: string,
    status: string,
    modifiedBy: string
  ): Promise<void> {
    const basic = await this.repository.getProjectByIdBasic(id);
    if (!basic) {
      throw new NotFoundError('Project not found');
    }
    if (basic.company_id !== companyId) {
      throw new ForbiddenError('Access denied: Project belongs to a different company');
    }

    try {
      await this.repository.updateProjectStatus(id, status, modifiedBy);
    } catch (error: any) {
      if (error.message && error.message.includes('Project not found')) {
        throw new NotFoundError('Project not found');
      }
      throw error;
    }
  }

  async deleteProject(id: string, companyId: string, modifiedBy: string): Promise<void> {
    const basic = await this.repository.getProjectByIdBasic(id);
    if (!basic) {
      throw new NotFoundError('Project not found');
    }
    if (basic.company_id !== companyId) {
      throw new ForbiddenError('Access denied: Project belongs to a different company');
    }

    try {
      await this.repository.deleteProject(id, modifiedBy);
    } catch (error: any) {
      if (error.message && error.message.includes('Project not found')) {
        throw new NotFoundError('Project not found');
      }
      throw error;
    }
  }

  async getProjectById(
    id: string,
    companyId: string,
    userContext: { userId: string; role: 'admin' | 'employee' }
  ): Promise<DbProjectRow> {
    const basic = await this.repository.getProjectByIdBasic(id);
    if (!basic) {
      throw new NotFoundError('Project not found');
    }
    if (basic.company_id !== companyId) {
      throw new ForbiddenError('Access denied: Project belongs to a different company');
    }

    if (userContext.role === 'employee') {
      const emp = await this.repository.getEmployeeByUserId(userContext.userId);
      if (!emp) {
        throw new ForbiddenError('Employee record not found for user');
      }
      const isMember = await this.repository.isProjectMember(id, emp.id);
      if (!isMember) {
        throw new ForbiddenError('Access denied: You are not assigned to this project');
      }
    }

    const project = await this.repository.getProjectById(id);
    if (!project) {
      throw new NotFoundError('Project not found');
    }
    return project;
  }

  async getProjects(
    companyId: string,
    status: string | null,
    search: string | null,
    employeeId: string | null,
    limit: number,
    offset: number,
    userContext: { userId: string; role: 'admin' | 'employee' }
  ): Promise<{
    projects: DbProjectRow[];
    total: number;
    limit: number;
    offset: number;
  }> {
    let effectiveEmployeeId = employeeId;

    if (userContext.role === 'employee') {
      const emp = await this.repository.getEmployeeByUserId(userContext.userId);
      if (!emp) {
        throw new ForbiddenError('Employee record not found for user');
      }
      // Force filter to logged-in employee only
      effectiveEmployeeId = emp.id;
    } else if (effectiveEmployeeId) {
      const empCompanyId = await this.repository.getEmployeeCompanyId(effectiveEmployeeId);
      if (!empCompanyId) {
        throw new NotFoundError('Employee not found');
      }
      if (empCompanyId !== companyId) {
        throw new ForbiddenError('Access denied: Employee belongs to a different company');
      }
    }

    const list = await this.repository.getProjects(companyId, status, search, effectiveEmployeeId, limit, offset);
    const total = list.length > 0 ? parseInt(list[0].total_count, 10) : 0;

    return {
      projects: list,
      total,
      limit,
      offset,
    };
  }

  async addProjectMember(projectId: string, companyId: string, employeeId: string, createdBy: string): Promise<void> {
    const basic = await this.repository.getProjectByIdBasic(projectId);
    if (!basic) {
      throw new NotFoundError('Project not found');
    }
    if (basic.company_id !== companyId) {
      throw new ForbiddenError('Access denied: Project belongs to a different company');
    }

    const empCompanyId = await this.repository.getEmployeeCompanyId(employeeId);
    if (!empCompanyId) {
      throw new NotFoundError('Employee not found');
    }
    if (empCompanyId !== companyId) {
      throw new ForbiddenError('Access denied: Employee belongs to a different company');
    }

    await this.repository.addProjectMember(projectId, employeeId, createdBy);
  }

  async removeProjectMember(projectId: string, companyId: string, employeeId: string, modifiedBy: string): Promise<void> {
    const basic = await this.repository.getProjectByIdBasic(projectId);
    if (!basic) {
      throw new NotFoundError('Project not found');
    }
    if (basic.company_id !== companyId) {
      throw new ForbiddenError('Access denied: Project belongs to a different company');
    }

    try {
      await this.repository.removeProjectMember(projectId, employeeId, modifiedBy);
    } catch (error: any) {
      if (error.message && error.message.includes('Project member not found')) {
        throw new NotFoundError('Project member not found or already removed');
      }
      throw error;
    }
  }

  async getProjectMembers(
    projectId: string,
    companyId: string,
    userContext: { userId: string; role: 'admin' | 'employee' }
  ): Promise<DbProjectMemberListItem[]> {
    const basic = await this.repository.getProjectByIdBasic(projectId);
    if (!basic) {
      throw new NotFoundError('Project not found');
    }
    if (basic.company_id !== companyId) {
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

    return await this.repository.getProjectMembers(projectId);
  }

  async getProjectWorkLogs(
    projectId: string,
    companyId: string,
    employeeId: string | null,
    fromDate: string | null,
    toDate: string | null,
    limit: number,
    offset: number,
    userContext: { userId: string; role: 'admin' | 'employee' }
  ): Promise<{
    workLogs: DbProjectWorkLog[];
    total: number;
    limit: number;
    offset: number;
  }> {
    // Verify project existence and company alignment
    const basic = await this.repository.getProjectByIdBasic(projectId);
    if (!basic) {
      throw new NotFoundError('Project not found');
    }
    if (basic.company_id !== companyId) {
      throw new ForbiddenError('Access denied: Project belongs to a different company');
    }

    // Verify employee assignment if employee role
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

    // Validate employee ID filter if provided
    if (employeeId) {
      const empCompanyId = await this.repository.getEmployeeCompanyId(employeeId);
      if (!empCompanyId) {
        throw new NotFoundError('Employee not found');
      }
      if (empCompanyId !== companyId) {
        throw new ForbiddenError('Access denied: Employee belongs to a different company');
      }
    }

    // Validate dates if both are provided
    if (fromDate && toDate) {
      const start = new Date(fromDate);
      const end = new Date(toDate);
      if (start > end) {
        throw new BadRequestError('From date must be before or equal to To date');
      }
    }

    const list = await this.repository.getProjectWorkLogs(projectId, employeeId, fromDate, toDate, limit, offset);
    const total = list.length > 0 ? parseInt(list[0].total_count, 10) : 0;

    return {
      workLogs: list,
      total,
      limit,
      offset,
    };
  }

  async getProjectWorkLogsForExport(
    projectId: string,
    companyId: string,
    employeeId: string | null,
    fromDate: string | null,
    toDate: string | null,
    userContext: { userId: string; role: 'admin' | 'employee' }
  ): Promise<{
    project: DbProjectRow;
    workLogs: DbProjectWorkLog[];
  }> {
    // Verify project existence and company alignment
    const project = await this.repository.getProjectById(projectId);
    if (!project) {
      throw new NotFoundError('Project not found');
    }
    const basic = await this.repository.getProjectByIdBasic(projectId);
    if (!basic || basic.company_id !== companyId) {
      throw new ForbiddenError('Access denied: Project belongs to a different company');
    }

    // Verify employee assignment if employee role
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

    // Validate employee ID filter if provided
    if (employeeId) {
      const empCompanyId = await this.repository.getEmployeeCompanyId(employeeId);
      if (!empCompanyId) {
        throw new NotFoundError('Employee not found');
      }
      if (empCompanyId !== companyId) {
        throw new ForbiddenError('Access denied: Employee belongs to a different company');
      }
    }

    // Validate dates if both are provided
    if (fromDate && toDate) {
      const start = new Date(fromDate);
      const end = new Date(toDate);
      if (start > end) {
        throw new BadRequestError('From date must be before or equal to To date');
      }
    }

    // Fetch all matching records without pagination (limit = null, offset = 0)
    const workLogs = await this.repository.getProjectWorkLogs(
      projectId,
      employeeId,
      fromDate,
      toDate,
      null,
      0
    );

    return {
      project,
      workLogs,
    };
  }
}
