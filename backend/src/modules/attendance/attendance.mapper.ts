import { DbCheckOutResult, DbTimeEntry } from './attendance.repository';
import { CheckoutResponse, AttendanceStatusResponse, AttendanceProject } from './attendance.schema';

const formatDateTime = (date: Date | string | null | undefined): string | null => {
  if (!date) return null;
  const d = typeof date === 'string' ? new Date(date) : date;
  if (isNaN(d.getTime())) return null;
  return d.toISOString();
};

export class AttendanceMapper {
  static toCheckoutResponseDTO(dbResult: DbCheckOutResult): CheckoutResponse {
    let projectsList: any[] = [];
    if (dbResult.p_projects) {
      projectsList = typeof dbResult.p_projects === 'string'
        ? JSON.parse(dbResult.p_projects)
        : dbResult.p_projects;
    }

    const mappedProjects: AttendanceProject[] = projectsList.map((p: any) => ({
      projectId: p.projectId || p.project_id || p.projectid,
      projectName: p.projectName || p.name || p.project_name || p.projectname,
      projectSummary: p.projectSummary || p.project_summary || '',
    }));

    return {
      entryTime: formatDateTime(dbResult.p_entry_time) as string,
      exitTime: formatDateTime(dbResult.p_exit_time_out) as string,
      workedHours: typeof dbResult.p_worked_hours === 'string'
        ? parseFloat(dbResult.p_worked_hours)
        : dbResult.p_worked_hours,
      projects: mappedProjects,
    };
  }

  static toStatusResponseDTO(row: DbTimeEntry | null): AttendanceStatusResponse {
    if (!row) {
      return {
        checkedIn: false,
        checkedOut: false,
        entryTime: null,
        exitTime: null,
        timeEntryId: null,
      };
    }

    return {
      checkedIn: true,
      checkedOut: !!row.exit_time,
      entryTime: formatDateTime(row.entry_time),
      exitTime: formatDateTime(row.exit_time),
      timeEntryId: row.id,
    };
  }
}
