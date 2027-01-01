import path from 'path';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import type { Express, Request, Response, NextFunction } from 'express';
import config from './config/index';
import authRoutes from './modules/auth/auth.routes';
import employeeRoutes from './modules/employees/employee.routes';
import financeRoutes from './modules/finance/finance.routes';
import payrollRoutes from './modules/payroll/payroll.routes';
import payrollSlipRoutes from './modules/payroll-slips/payroll-slip.routes';
import salaryComponentRoutes from './modules/salary-component/salary-component.routes';
import holidayRoutes from './modules/holidays/holiday.routes';
import leaveRoutes from './modules/leaves/leave.routes';
import leaveAdjustmentRoutes from './modules/leave-adjustment/leave-adjustment.routes';
import attendanceRoutes from './modules/attendance/attendance.routes';
import workLogRoutes from './modules/work-logs/work-log.routes';
import workLogReminderRoutes from './modules/work-log-reminders/work-log-reminder.routes';
import projectRoutes from './modules/projects/project.routes';
import taskRoutes from './modules/tasks/task.routes';
import errorHandler from './shared/middleware/error-handler';
import { NotFoundError } from './shared/utils/errors';
import { sendSuccess } from './shared/utils/response';

const app: Express = express();

app.use(express.static(path.join(process.cwd(), 'public')));

// Standard Middlewares
app.use(
  cors({
    origin: config.frontendUrl,
    credentials: true,
    exposedHeaders: ['Content-Disposition'],
  })
);
app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health Check Endpoint
app.get('/health', (_req: Request, res: Response) => {
  sendSuccess(res, {
    status: 'healthy',
    timestamp: new Date().toISOString(),
  }, 'Server is running smoothly');
});

// Register API Modules
app.use('/api/auth', authRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api/finance', financeRoutes);
app.use('/api/payroll', payrollRoutes);
app.use('/api/payroll-slips', payrollSlipRoutes);
app.use('/api/salary-components', salaryComponentRoutes);
app.use('/api/holidays', holidayRoutes);
app.use('/api/leaves', leaveRoutes);
app.use('/api/leave-adjustments', leaveAdjustmentRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/work-logs', workLogRoutes);
app.use('/api/work-log-reminders', workLogReminderRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/tasks', taskRoutes);

// Fallback for unmatched routes
app.use((req: Request, _res: Response, next: NextFunction) => {
  next(new NotFoundError(`Route ${req.method} ${req.originalUrl} not found`));
});

// Centralized Global Error Handler
app.use(errorHandler);

export default app;
