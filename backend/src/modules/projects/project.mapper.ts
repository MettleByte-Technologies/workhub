import { ProjectResponse, ProjectMember, ProjectWorkLog } from './project.schema';

export interface DbProjectWorkLog {
  work_log_id: string;
  log_date: Date | string;
  employee_id: string;
  first_name: string;
  last_name: string;
  email: string;
  avatar_url: string | null;
  start_time?: string | null;
  end_time?: string | null;
  hours: string | number;
  project_summary: string;
  total_count: string;
}

const formatDate = (date: Date | string | null | undefined): string | null => {
  if (!date) return null;
  const d = typeof date === 'string' ? new Date(date) : date;
  // If date parsing failed, return original value as string or null
  if (isNaN(d.getTime())) return null;
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export interface DbProjectRow {
  project_id: string;
  title: string;
  description: string | null;
  color_hex: string;
  status: 'planned' | 'in_progress' | 'completed' | 'on_hold' | 'cancelled';
  start_date: Date | string | null;
  end_date: Date | string | null;
  members: any; // jsonb array of employee info
}

export class ProjectMapper {
  static toResponseDTO(row: DbProjectRow): ProjectResponse {
    // Row.members is aggregated jsonb, it could be parsed as a string or an array of objects
    let membersList: ProjectMember[] = [];
    if (row.members) {
      const parsed = typeof row.members === 'string' ? JSON.parse(row.members) : row.members;
      if (Array.isArray(parsed)) {
        membersList = parsed.map((m: any) => ({
          employeeId: m.employeeId || m.employee_id,
          firstName: m.firstName || m.first_name || '',
          lastName: m.lastName || m.last_name || '',
          avatarUrl: m.avatarUrl || m.photo_url || m.avatar_url || null,
        }));
      }
    }

    return {
      id: row.project_id,
      title: row.title,
      description: row.description,
      colorHex: row.color_hex,
      status: row.status,
      startDate: formatDate(row.start_date),
      endDate: formatDate(row.end_date),
      members: membersList,
    };
  }

  static toResponseDTOs(rows: DbProjectRow[]): ProjectResponse[] {
    return rows.map((row) => this.toResponseDTO(row));
  }

  static toMemberResponseDTOs(members: any[]): any[] {
    return members.map((m) => ({
      memberId: m.member_id || m.memberId,
      employeeId: m.employee_id || m.employeeId,
      employeeCode: m.employee_code || null,
      firstName: m.first_name || m.firstName,
      lastName: m.last_name || m.lastName,
      email: m.email,
      photoUrl: m.photo_url || null,
      designation: m.designation,
    }));
  }

  static toProjectWorkLogResponseDTO(row: DbProjectWorkLog): ProjectWorkLog {
    return {
      workLogId: row.work_log_id,
      logDate: formatDate(row.log_date) as string,
      employeeId: row.employee_id,
      firstName: row.first_name,
      lastName: row.last_name,
      email: row.email,
      avatarUrl: row.avatar_url || null,
      startTime: row.start_time || null,
      endTime: row.end_time || null,
      workedHours: typeof row.hours === 'string' ? parseFloat(row.hours) : row.hours,
      projectSummary: row.project_summary,
    };
  }

  static toProjectWorkLogResponseDTOs(rows: DbProjectWorkLog[]): ProjectWorkLog[] {
    return rows.map((row) => this.toProjectWorkLogResponseDTO(row));
  }
}
