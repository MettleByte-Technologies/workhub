import { DbSalaryComponentRow } from './salary-component.repository';
import { SalaryComponent } from './salary-component.schema';

export class SalaryComponentMapper {
  static toResponseDTO(row: DbSalaryComponentRow): SalaryComponent {
    return {
      id: row.id,
      name: row.name,
      category: row.category,
      schedule: row.schedule,
      releaseMonth: row.release_month,
      isActive: row.is_active,
      isInformational: row.is_informational,
      isBasic: row.is_basic,
    };
  }

  static toResponseDTOs(rows: DbSalaryComponentRow[]): SalaryComponent[] {
    return rows.map((r) => this.toResponseDTO(r));
  }
}
