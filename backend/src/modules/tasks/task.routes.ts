import { Router } from 'express';
import { TaskRepository } from './task.repository';
import { TaskService } from './task.service';
import { TaskController } from './task.controller';
import { authenticate } from '../../shared/middleware/authenticate';
import { validateRequest } from '../../shared/middleware/validate-request';
import { asyncHandler } from '../../shared/utils/async-handler';
import {
  createTaskRequestSchema,
  updateTaskRequestSchema,
  updateTaskStatusRequestSchema,
  addTaskAssigneeRequestSchema,
  updateTaskAssigneesRequestSchema,
  bulkUpdateTaskStatusRequestSchema,
  bulkDeleteTasksRequestSchema,
  taskIdParamSchema,
  assigneeParamSchema,
  employeeTasksParamSchema,
  projectTasksParamSchema,
  taskQuerySchema,
  employeeTasksQuerySchema,
  projectTasksQuerySchema,
} from './task.schema';

const router = Router();

// Instantiate dependencies
const repository = new TaskRepository();
const service = new TaskService(repository);
const controller = new TaskController(service);

// All task routes require authentication
router.use(authenticate);

// --- List / Filter ---
// GET /api/tasks — list tasks with filters & pagination
router.get(
  '/',
  validateRequest({ query: taskQuerySchema }),
  asyncHandler(controller.getTasks)
);

// Parameterized collection routes registered BEFORE /:id to avoid Express mismatching

// GET /api/tasks/employee/:employeeId — get tasks assigned to an employee
router.get(
  '/employee/:employeeId',
  validateRequest({ params: employeeTasksParamSchema, query: employeeTasksQuerySchema }),
  asyncHandler(controller.getEmployeeTasks)
);

// GET /api/tasks/project/:projectId — get tasks by project
router.get(
  '/project/:projectId',
  validateRequest({ params: projectTasksParamSchema, query: projectTasksQuerySchema }),
  asyncHandler(controller.getProjectTasks)
);

// --- Bulk Operations ---
// POST /api/tasks/bulk-status — bulk update task status
router.post(
  '/bulk-status',
  validateRequest({ body: bulkUpdateTaskStatusRequestSchema }),
  asyncHandler(controller.bulkUpdateTaskStatus)
);

// POST /api/tasks/bulk-delete — bulk soft-delete tasks
router.post(
  '/bulk-delete',
  validateRequest({ body: bulkDeleteTasksRequestSchema }),
  asyncHandler(controller.bulkDeleteTasks)
);

// --- Single Task CRUD ---
// GET /api/tasks/:id — get task by ID (with assignees)
router.get(
  '/:id',
  validateRequest({ params: taskIdParamSchema }),
  asyncHandler(controller.getTaskById)
);

// POST /api/tasks — create a new task
router.post(
  '/',
  validateRequest({ body: createTaskRequestSchema }),
  asyncHandler(controller.createTask)
);

// PUT /api/tasks/:id — update a task
router.put(
  '/:id',
  validateRequest({ params: taskIdParamSchema, body: updateTaskRequestSchema }),
  asyncHandler(controller.updateTask)
);

// DELETE /api/tasks/:id — soft-delete a task
router.delete(
  '/:id',
  validateRequest({ params: taskIdParamSchema }),
  asyncHandler(controller.deleteTask)
);

// --- Task Status ---
// PATCH /api/tasks/:id/status — quick status update
router.patch(
  '/:id/status',
  validateRequest({ params: taskIdParamSchema, body: updateTaskStatusRequestSchema }),
  asyncHandler(controller.updateTaskStatus)
);

// --- Task Assignees ---
// POST /api/tasks/:id/assignees — add an assignee
router.post(
  '/:id/assignees',
  validateRequest({ params: taskIdParamSchema, body: addTaskAssigneeRequestSchema }),
  asyncHandler(controller.addTaskAssignee)
);

// PUT /api/tasks/:id/assignees — replace all assignees
router.put(
  '/:id/assignees',
  validateRequest({ params: taskIdParamSchema, body: updateTaskAssigneesRequestSchema }),
  asyncHandler(controller.updateTaskAssignees)
);

// DELETE /api/tasks/:id/assignees/:employeeId — remove an assignee
router.delete(
  '/:id/assignees/:employeeId',
  validateRequest({ params: assigneeParamSchema }),
  asyncHandler(controller.removeTaskAssignee)
);

export default router;
