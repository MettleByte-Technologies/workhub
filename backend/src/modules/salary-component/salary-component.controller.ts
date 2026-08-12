import type { Request, Response } from 'express';
import { ISalaryComponentService } from './salary-component.service';
import { SalaryComponentMapper } from './salary-component.mapper';
import { sendSuccess } from '../../shared/utils/response';
import { UnauthorizedError } from '../../shared/utils/errors';

export class SalaryComponentController {
  constructor(private readonly service: ISalaryComponentService) {}

  getSalaryComponents = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { companyId } = req.user;
    const rows = await this.service.getSalaryComponents(companyId);
    const dtos = SalaryComponentMapper.toResponseDTOs(rows);
    sendSuccess(res, dtos, 'Salary components retrieved successfully');
  };

  createSalaryComponent = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { companyId, id: userId } = req.user;
    const { name, category, schedule, releaseMonth, isInformational, isBasic } = req.body;

    const id = await this.service.createSalaryComponent(
      companyId,
      name,
      category,
      schedule,
      releaseMonth ?? null,
      isInformational,
      isBasic,
      userId
    );
    sendSuccess(res, { id }, 'Salary component created successfully', 201);
  };

  updateSalaryComponent = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { id: userId } = req.user;
    const { id } = req.params;
    const { name, category, schedule, releaseMonth, isActive, isInformational, isBasic } = req.body;

    await this.service.updateSalaryComponent(
      id,
      name,
      category,
      schedule,
      releaseMonth ?? null,
      isActive,
      isInformational,
      isBasic,
      userId
    );
    sendSuccess(res, null, 'Salary component updated successfully');
  };

  deleteSalaryComponent = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { id: userId } = req.user;
    const { id } = req.params;

    await this.service.deleteSalaryComponent(id, userId);
    sendSuccess(res, null, 'Salary component deleted successfully');
  };
}
