import { callProcedure } from '../../shared/db/call-procedure';

export interface DbSalaryComponentRow {
  id: string;
  name: string;
  category: 'addition' | 'deduction';
  schedule: 'every_month' | 'annual';
  release_month: number | null;
  is_active: boolean;
  is_informational: boolean;
  is_basic: boolean;
}

export interface ISalaryComponentRepository {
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

export class SalaryComponentRepository implements ISalaryComponentRepository {
  async getSalaryComponents(companyId: string): Promise<DbSalaryComponentRow[]> {
    return await callProcedure<DbSalaryComponentRow>(
      'sp_get_salary_components',
      [companyId],
      { type: 'function' }
    );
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
    interface Result {
      p_id: string;
    }
    const results = await callProcedure<Result>(
      'sp_add_salary_component',
      [companyId, name, category, schedule, releaseMonth, userId, isInformational, isBasic],
      { type: 'procedure', outParamsCount: 1 }
    );
    const result = results[0];
    if (!result) {
      throw new Error('Failed to retrieve salary component ID from procedure');
    }
    return result.p_id;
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
    await callProcedure(
      'sp_update_salary_component',
      [id, name, category, schedule, releaseMonth, isActive, isInformational, isBasic, userId],
      { type: 'procedure', outParamsCount: 0 }
    );
  }

  async deleteSalaryComponent(id: string, userId: string): Promise<void> {
    await callProcedure(
      'sp_delete_salary_component',
      [id, userId],
      { type: 'procedure', outParamsCount: 0 }
    );
  }
}
