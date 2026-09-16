import type { Request, Response } from 'express';
import { IHolidayService } from './holiday.service';
import { HolidayMapper } from './holiday.mapper';
import { sendSuccess } from '../../shared/utils/response';
import { UnauthorizedError } from '../../shared/utils/errors';

export class HolidayController {
  constructor(private readonly service: IHolidayService) {}

  createHoliday = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { companyId, id: userId } = req.user;
    const { name, holidayDate, startDate, endDate } = req.body;

    const result = await this.service.createHoliday(
      companyId,
      { name, holidayDate, startDate, endDate },
      userId
    );

    const message =
      result.count > 1
        ? `${result.count} holidays created successfully`
        : 'Holiday created successfully';

    sendSuccess(res, result, message, 201);
  };

  getHolidays = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { companyId } = req.user;
    const { year, limit, offset, search, sortBy, sortOrder } = req.query as any;

    const result = await this.service.getHolidays(
      companyId,
      year ? parseInt(year, 10) : null,
      search,
      sortBy,
      sortOrder,
      parseInt(limit, 10),
      parseInt(offset, 10)
    );

    const formattedHolidays = HolidayMapper.toResponseDTOs(result.holidays);

    sendSuccess(
      res,
      {
        holidays: formattedHolidays,
        total: result.total,
        limit: result.limit,
        offset: result.offset,
      },
      'Holidays retrieved successfully'
    );
  };

  getHolidayById = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { companyId } = req.user;
    const { id } = req.params;

    const holiday = await this.service.getHolidayById(id, companyId);
    const dto = HolidayMapper.toResponseDTO(holiday);

    sendSuccess(res, dto, 'Holiday retrieved successfully');
  };

  updateHoliday = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { companyId, id: userId } = req.user;
    const { id } = req.params;
    const { name, holidayDate } = req.body;

    await this.service.updateHoliday(id, companyId, name, holidayDate, userId);

    sendSuccess(res, null, 'Holiday updated successfully');
  };

  deleteHoliday = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { companyId, id: userId } = req.user;
    const { id } = req.params;

    await this.service.deleteHoliday(id, companyId, userId);

    sendSuccess(res, null, 'Holiday deleted successfully');
  };

  bulkDeleteHolidays = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('User context is missing');
    }
    const { companyId, id: userId } = req.user;
    const { ids } = req.body;

    await this.service.bulkDeleteHolidays(ids, companyId, userId);

    sendSuccess(res, null, 'Holidays deleted successfully');
  };
}
