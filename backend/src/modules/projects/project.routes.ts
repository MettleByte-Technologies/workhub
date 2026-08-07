import { Router } from 'express';
import { ProjectRepository } from './project.repository';
import { ProjectService } from './project.service';
import { ProjectController } from './project.controller';
import { authenticate } from '../../shared/middleware/authenticate';
import { validateRequest } from '../../shared/middleware/validate-request';
import { asyncHandler } from '../../shared/utils/async-handler';
import {
  createProjectRequestSchema,
  updateProjectRequestSchema,
  projectIdParamSchema,
  projectMemberParamSchema,
  addProjectMemberRequestSchema,
  getProjectsQuerySchema,
  getProjectWorkLogsQuerySchema,
} from './project.schema';

const router = Router();

// Instantiate dependencies
const repository = new ProjectRepository();
const service = new ProjectService(repository);
const controller = new ProjectController(service);

// Authenticated route middleware
router.use(authenticate);

// GET /api/projects - Retrieve all projects
router.get(
  '/',
  validateRequest({ query: getProjectsQuerySchema }),
  asyncHandler(controller.getProjects)
);

// GET /api/projects/:id - Retrieve project by ID
router.get(
  '/:id',
  validateRequest({ params: projectIdParamSchema }),
  asyncHandler(controller.getProjectById)
);

// POST /api/projects - Create a new project
router.post(
  '/',
  validateRequest({ body: createProjectRequestSchema }),
  asyncHandler(controller.createProject)
);

// PUT /api/projects/:id - Update a project
router.put(
  '/:id',
  validateRequest({
    params: projectIdParamSchema,
    body: updateProjectRequestSchema,
  }),
  asyncHandler(controller.updateProject)
);

// DELETE /api/projects/:id - Delete a project
router.delete(
  '/:id',
  validateRequest({ params: projectIdParamSchema }),
  asyncHandler(controller.deleteProject)
);

// GET /api/projects/:id/members - Get all members of a project
router.get(
  '/:id/members',
  validateRequest({ params: projectIdParamSchema }),
  asyncHandler(controller.getProjectMembers)
);

// GET /api/projects/:id/work-logs - Retrieve work logs for a specific project
router.get(
  '/:id/work-logs',
  validateRequest({
    params: projectIdParamSchema,
    query: getProjectWorkLogsQuerySchema,
  }),
  asyncHandler(controller.getProjectWorkLogs)
);

// POST /api/projects/:id/members - Add a member to a project
router.post(
  '/:id/members',
  validateRequest({
    params: projectIdParamSchema,
    body: addProjectMemberRequestSchema,
  }),
  asyncHandler(controller.addProjectMember)
);

// DELETE /api/projects/:id/members/:employeeId - Remove a member from a project
router.delete(
  '/:id/members/:employeeId',
  validateRequest({ params: projectMemberParamSchema }),
  asyncHandler(controller.removeProjectMember)
);

export default router;
