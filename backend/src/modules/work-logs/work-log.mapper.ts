import { DbWorkLogListItem, DbWorkLogDetail } from './work-log.repository';
import { WorkLogResponse, WorkLogDetailResponse, CreateWorkLogRequest, UpdateWorkLogRequest } from './work-log.schema';

const formatDate = (date: Date | string | null | undefined): string | null => {
  if (!date) return null;
  const d = typeof date === 'string' ? new Date(date) : date;
  if (isNaN(d.getTime())) return null;
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const formatDateTime = (date: Date | string | null | undefined): string | null => {
  if (!date) return null;
  const d = typeof date === 'string' ? new Date(date) : date;
  if (isNaN(d.getTime())) return null;
  return d.toISOString();
};

export class WorkLogMapper {
  static toResponseDTO(row: DbWorkLogListItem): WorkLogResponse {
    return {
      workLogId: row.work_log_id,
      employeeId: row.employee_id,
      firstName: row.first_name,
      lastName: row.last_name,
      logDate: formatDate(row.log_date) as string,
      entryTime: formatDateTime(row.entry_time) as string,
      exitTime: formatDateTime(row.exit_time) as string,
      workedHours: typeof row.worked_hours === 'string' ? parseFloat(row.worked_hours) : row.worked_hours,
      summary: row.summary,
      status: row.status,
    };
  }

  static toResponseDTOs(rows: DbWorkLogListItem[]): WorkLogResponse[] {
    return rows.map((row) => this.toResponseDTO(row));
  }

  static toDetailResponseDTO(row: DbWorkLogDetail): WorkLogDetailResponse {
    let projectsList: any[] = [];
    if (row.projects) {
      projectsList = typeof row.projects === 'string'
        ? JSON.parse(row.projects)
        : row.projects;
    }

    const formatTimeStr = (t: string | null | undefined): string | null => {
      if (!t) return null;
      return typeof t === 'string' && t.length >= 5 ? t.slice(0, 5) : String(t);
    };

    const mappedProjects = projectsList.map((p: any) => ({
      detailId: p.detailId || p.detail_id || null,
      projectId: p.projectId || p.project_id || p.projectid,
      projectName: p.projectName || p.name || p.project_name || p.projectname,
      projectSummary: p.projectSummary || p.project_summary || '',
      startTime: formatTimeStr(p.startTime || p.start_time),
      endTime: formatTimeStr(p.endTime || p.end_time),
      hours: p.hours != null ? Number(p.hours) : null,
    }));

    return {
      workLogId: row.work_log_id,
      employeeId: row.employee_id,
      logDate: formatDate(row.log_date) as string,
      entryTime: formatDateTime(row.entry_time) as string,
      exitTime: formatDateTime(row.exit_time) as string,
      breakMinutes: row.break_minutes,
      workedHours: typeof row.worked_hours === 'string' ? parseFloat(row.worked_hours) : row.worked_hours,
      summary: row.summary,
      status: row.status,
      projects: mappedProjects,
    };
  }

  static toDbProjectDetails(projects: CreateWorkLogRequest['projectDetails'] | UpdateWorkLogRequest['projectDetails']): string | null {
    if (!projects || projects.length === 0) return null;
    const formatted = projects.map((p) => ({
      project_id: p.projectId,
      project_summary: p.projectSummary,
      start_time: p.startTime || null,
      end_time: p.endTime || null,
      hours: p.hours || null,
    }));
    return JSON.stringify(formatted);
  }
}
