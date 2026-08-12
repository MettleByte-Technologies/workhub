import { ISalaryComponentRepository, DbSalaryComponentRow } from './salary-component.repository';

export interface ISalaryComponentService {
  getSalaryComponents(companyId: string): Promise<DbSalaryComponentRow[]>;
  createSalaryComponent(
    companyId: string,
    name: string,
    category: 'addition' | 'deduction',
    schedule: 'every_month' | 'annual',
    releaseMonth: number | null,
    isInformational: boolean,
    isBasic: boolean,
    userId: string
  ): Promise<string>;
  updateSalaryComponent(
    id: string,
    name: string,
    category: 'addition' | 'deduction',
    schedule: 'every_month' | 'annual',
    releaseMonth: number | null,
    isActive: boolean,
    isInformational: boolean,
    isBasic: boolean,
    userId: string
  ): Promise<void>;
  deleteSalaryComponent(id: string, userId: string): Promise<void>;
}

export class SalaryComponentService implements ISalaryComponentService {
  constructor(private readonly repository: ISalaryComponentRepository) {}

  async getSalaryComponents(companyId: string): Promise<DbSalaryComponentRow[]> {
    return await this.repository.getSalaryComponents(companyId);
  }

  async createSalaryComponent(
    companyId: string,
    name: string,
    category: 'addition' | 'deduction',
    schedule: 'every_month' | 'annual',
    releaseMonth: number | null,
    isInformational: boolean,
    isBasic: boolean,
    userId: string
  ): Promise<string> {
    return await this.repository.createSalaryComponent(
      companyId,
      name,
      category,
      schedule,
      releaseMonth,
      isInformational,
      isBasic,
      userId
    );
  }

  async updateSalaryComponent(
    id: string,
    name: string,
    category: 'addition' | 'deduction',
    schedule: 'every_month' | 'annual',
    releaseMonth: number | null,
    isActive: boolean,
    isInformational: boolean,
    isBasic: boolean,
    userId: string
  ): Promise<void> {
    await this.repository.updateSalaryComponent(
      id,
      name,
      category,
      schedule,
      releaseMonth,
      isActive,
      isInformational,
      isBasic,
      userId
    );
  }

  async deleteSalaryComponent(id: string, userId: string): Promise<void> {
    await this.repository.deleteSalaryComponent(id, userId);
  }
}
