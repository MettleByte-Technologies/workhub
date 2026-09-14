import type {
  TaskResponse,
  TaskAssignee,
  TaskListAssignee,
  TaskListResponse,
  EmployeeTaskResponse,
  ProjectTaskResponse,
} from './task.schema';

// --- DB Row Interfaces ---

export interface DbTaskRow {
  task_id: string;
  project_id: string;
  name: string;
  description: string | null;
  priority: string;
  status: string;
  due_date: Date | string | null;
  assignees: unknown; // JSONB from Postgres
}

export interface DbTaskListRow {
  task_id: string;
  project_id: string;
  project_name: string;
  name: string;
  description: string | null;
  priority: string;
  status: string;
  due_date: Date | string | null;
  assignees: unknown; // JSONB from Postgres
  total_count: string | number;
}

export interface DbEmployeeTaskRow {
  task_id: string;
  project_id: string;
  project_name: string;
  name: string;
  description: string | null;
  priority: string;
  status: string;
  due_date: Date | string | null;
  total_count: string | number;
}

export interface DbProjectTaskRow {
  task_id: string;
  name: string;
  description: string | null;
  priority: string;
  status: string;
  due_date: Date | string | null;
  assignee_count: string | number;
  total_count: string | number;
}

// --- Helper ---

const formatDate = (date: Date | string | null | undefined): string | null => {
  if (!date) return null;
  const d = typeof date === 'string' ? new Date(date) : date;
  if (isNaN(d.getTime())) return null;
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const normalizePriority = (priority?: string | null): string => {
  if (!priority) return 'medium';
  const p = priority.toLowerCase().trim();
  if (p === 'low') return 'low';
  if (p === 'medium' || p === 'med') return 'medium';
  if (p === 'high') return 'high';
  if (p === 'urgent' || p === 'urget' || p === 'urg' || p === 'critical') return 'urgent';
  return 'medium';
};

const normalizeStatus = (status?: string | null): string => {
  if (!status) return 'todo';
  const s = status.toLowerCase().trim();
  if (s === 'todo' || s === 'to_do' || s === 'to-do') return 'todo';
  if (s === 'in_progress' || s === 'inprogress' || s === 'in-progress') return 'in_progress';
  if (s === 'in_review' || s === 'inreview' || s === 'in-review') return 'in_review';
  if (s === 'done' || s === 'completed') return 'done';
  if (s === 'blocked' || s === 'block' || s === 'cancelled' || s === 'canceled') return 'blocked';
  return 'todo';
};

// --- Mapper Functions ---

/**
 * Maps a raw DB row from sp_get_task_by_id → TaskResponse.
 * Parses the JSONB assignees column into a typed array.
 */
export function mapTaskRow(row: DbTaskRow): TaskResponse {
  let assignees: TaskAssignee[] = [];

  if (row.assignees) {
    const parsed = typeof row.assignees === 'string'
      ? JSON.parse(row.assignees)
      : row.assignees;

    if (Array.isArray(parsed)) {
      // Filter out null entries from LEFT JOIN producing {assigneeId: null, ...}
      assignees = parsed
        .filter((a: Record<string, unknown>) => a.assigneeId != null)
        .map((a: Record<string, unknown>) => ({
          assigneeId: a.assigneeId as string,
          employeeId: a.employeeId as string,
          firstName: a.firstName as string,
          lastName: a.lastName as string,
          email: a.email as string,
        }));
    }
  }

  return {
    id: row.task_id,
    projectId: row.project_id,
    name: row.name,
    description: row.description ?? null,
    priority: normalizePriority(row.priority),
    status: normalizeStatus(row.status),
    dueDate: formatDate(row.due_date),
    assignees,
  };
}

/**
 * Maps a raw DB row from sp_get_tasks → TaskListResponse.
 */
export function mapTaskListRow(row: DbTaskListRow): TaskListResponse {
  let assignees: TaskListAssignee[] = [];

  if (row.assignees) {
    const parsed = typeof row.assignees === 'string'
      ? JSON.parse(row.assignees)
      : row.assignees;

    if (Array.isArray(parsed)) {
      assignees = parsed
        .filter((a: Record<string, unknown>) => a && a.id != null)
        .map((a: Record<string, unknown>) => ({
          id: a.id as string,
          name: (a.name as string) || '',
          photoUrl: (a.photo_url as string | null | undefined) ?? null,
        }));
    }
  }

  return {
    id: row.task_id,
    projectId: row.project_id,
    projectName: row.project_name,
    name: row.name,
    description: row.description ?? null,
    priority: normalizePriority(row.priority),
    status: normalizeStatus(row.status),
    dueDate: formatDate(row.due_date),
    assignees,
    assigneeCount: assignees.length,
  };
}

/**
 * Maps a raw DB row from sp_get_employee_tasks → EmployeeTaskResponse.
 */
export function mapEmployeeTaskRow(row: DbEmployeeTaskRow): EmployeeTaskResponse {
  return {
    id: row.task_id,
    projectId: row.project_id,
    projectName: row.project_name,
    name: row.name,
    description: row.description ?? null,
    priority: normalizePriority(row.priority),
    status: normalizeStatus(row.status),
    dueDate: formatDate(row.due_date),
  };
}

/**
 * Maps a raw DB row from sp_get_project_tasks → ProjectTaskResponse.
 */
export function mapProjectTaskRow(row: DbProjectTaskRow): ProjectTaskResponse {
  return {
    id: row.task_id,
    name: row.name,
    description: row.description ?? null,
    priority: normalizePriority(row.priority),
    status: normalizeStatus(row.status),
    dueDate: formatDate(row.due_date),
    assigneeCount: Number(row.assignee_count) || 0,
  };
}
