import { Router } from 'express';
import { AuthRepository } from './auth.repository';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { authenticate } from '../../shared/middleware/authenticate';
import { validateRequest } from '../../shared/middleware/validate-request';
import { asyncHandler } from '../../shared/utils/async-handler';
import {
  adminSignupRequestSchema,
  loginRequestSchema,
  changePasswordRequestSchema,
  forceChangePasswordRequestSchema,
  updateCompanyRequestSchema,
} from './auth.schema';

const router = Router();

// Instantiate dependencies
const authRepository = new AuthRepository();
const authService = new AuthService(authRepository);
const authController = new AuthController(authService);

// POST /api/auth/signup - Admin signup
router.post(
  '/signup',
  validateRequest({ body: adminSignupRequestSchema }),
  asyncHandler(authController.signupAdmin)
);

// POST /api/auth/login - User login
router.post(
  '/login',
  validateRequest({ body: loginRequestSchema }),
  asyncHandler(authController.login)
);

// POST /api/auth/force-change-password - Force password change on first login
router.post(
  '/force-change-password',
  validateRequest({ body: forceChangePasswordRequestSchema }),
  asyncHandler(authController.forceChangePassword)
);

// POST /api/auth/refresh - Refresh access token
router.post(
  '/refresh',
  asyncHandler(authController.refresh)
);


// GET /api/auth/me - Get current user profile
router.get(
  '/me',
  authenticate,
  asyncHandler(authController.getCurrentUser)
);

// POST /api/auth/logout - Logout user
router.post(
  '/logout',
  authenticate,
  asyncHandler(authController.logout)
);

// POST /api/auth/change-password - Change password
router.post(
  '/change-password',
  authenticate,
  validateRequest({ body: changePasswordRequestSchema }),
  asyncHandler(authController.changePassword)
);

// GET /api/auth/company - Get company details
router.get(
  '/company',
  authenticate,
  asyncHandler(authController.getCompany)
);

// PUT /api/auth/company - Update company details
router.put(
  '/company',
  authenticate,
  validateRequest({ body: updateCompanyRequestSchema }),
  asyncHandler(authController.updateCompany)
);

export default router;
