import type { Request, Response } from 'express';
import { IProjectService } from './project.service';
import { ProjectMapper } from './project.mapper';
import { sendSuccess } from '../../shared/utils/response';
import { UnauthorizedError } from '../../shared/utils/errors';
import { ExcelBuilderService } from '../../shared/file-generation/excel-builder.service';
import {
  projectWorkLogExcelColumns,
  mapProjectWorkLogsToExcelRows,
} from './project-work-log-excel.mapper';

export class ProjectController {
  private readonly excelBuilderService = new ExcelBuilderService();

  constructor(private readonly service: IProjectService) {}

  createProject = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { companyId, id: userId } = req.user;
    const { title, description, colorHex, startDate, endDate, memberIds } = req.body;

    const id = await this.service.createProject(
      companyId,
      title,
      description || null,
      colorHex || null,
      startDate || null,
      endDate || null,
      memberIds || null,
      userId
    );

    sendSuccess(res, { id }, 'Project created successfully', 201);
  };

  updateProject = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { companyId, id: userId } = req.user;
    const { id } = req.params;
    const { title, description, colorHex, startDate, endDate, status, memberIds } = req.body;

    await this.service.updateProject(
      id,
      companyId,
      title,
      description || null,
      colorHex || null,
      startDate || null,
      endDate || null,
      status,
      memberIds || null,
      userId
    );

    sendSuccess(res, null, 'Project updated successfully');
  };

  updateProjectStatus = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { companyId, id: userId } = req.user;
    const { id } = req.params;
    const { status } = req.body;

    await this.service.updateProjectStatus(id, companyId, status, userId);
    sendSuccess(res, null, 'Project status updated successfully');
  };

  deleteProject = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { companyId, id: userId } = req.user;
    const { id } = req.params;

    await this.service.deleteProject(id, companyId, userId);

    sendSuccess(res, null, 'Project deleted successfully');
  };

  getProjectById = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { companyId, id: userId, role } = req.user;
    const { id } = req.params;

    const project = await this.service.getProjectById(id, companyId, { userId, role });
    const dto = ProjectMapper.toResponseDTO(project);

    sendSuccess(res, dto, 'Project retrieved successfully');
  };

  getProjects = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { companyId, id: userId, role } = req.user;
    const { status, search, employeeId, limit, offset } = req.query as any;

    const result = await this.service.getProjects(
      companyId,
      status || null,
      search || null,
      employeeId || null,
      parseInt(limit, 10),
      parseInt(offset, 10),
      { userId, role }
    );

    const formattedProjects = ProjectMapper.toResponseDTOs(result.projects);

    sendSuccess(
      res,
      {
        projects: formattedProjects,
        total: result.total,
        limit: result.limit,
        offset: result.offset,
      },
      'Projects retrieved successfully'
    );
  };

  addProjectMember = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { companyId, id: userId } = req.user;
    const { id } = req.params;
    const { employeeId } = req.body;

    await this.service.addProjectMember(id, companyId, employeeId, userId);

    sendSuccess(res, null, 'Project member added successfully');
  };

  removeProjectMember = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { companyId, id: userId } = req.user;
    const { id, employeeId } = req.params;

    await this.service.removeProjectMember(id, companyId, employeeId, userId);

    sendSuccess(res, null, 'Project member removed successfully');
  };

  getProjectMembers = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { companyId, id: userId, role } = req.user;
    const { id } = req.params;

    const members = await this.service.getProjectMembers(id, companyId, { userId, role });
    const dtos = ProjectMapper.toMemberResponseDTOs(members);

    sendSuccess(res, dtos, 'Project members retrieved successfully');
  };

  getProjectWorkLogs = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { companyId, id: userId, role } = req.user;
    const { id: projectId } = req.params;
    const { employeeId, fromDate, toDate, limit, offset } = req.query as any;

    const result = await this.service.getProjectWorkLogs(
      projectId,
      companyId,
      employeeId || null,
      fromDate || null,
      toDate || null,
      parseInt(limit, 10),
      parseInt(offset, 10),
      { userId, role }
    );

    const formattedWorkLogs = ProjectMapper.toProjectWorkLogResponseDTOs(result.workLogs);

    sendSuccess(
      res,
      {
        workLogs: formattedWorkLogs,
        total: result.total,
        limit: result.limit,
        offset: result.offset,
      },
      'Project work logs retrieved successfully'
    );
  };

  exportProjectWorkLogsExcel = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { companyId, id: userId, role } = req.user;
    const { id: projectId } = req.params;
    const { employeeId, fromDate, toDate } = req.query as {
      employeeId?: string;
      fromDate?: string;
      toDate?: string;
    };

    const { project, workLogs } = await this.service.getProjectWorkLogsForExport(
      projectId,
      companyId,
      employeeId || null,
      fromDate || null,
      toDate || null,
      { userId, role }
    );

    const rows = mapProjectWorkLogsToExcelRows(workLogs);
    const buffer = await this.excelBuilderService.build(projectWorkLogExcelColumns, rows);

    const sanitizedTitle = (project.title || 'project')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '_')
      .replace(/[^a-z0-9_-]/g, '')
      .replace(/_+/g, '_');
    const exportDate = new Date().toISOString().slice(0, 10);
    const filename = `${sanitizedTitle}_timesheet_${exportDate}.xlsx`;

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buffer);
  };
}
