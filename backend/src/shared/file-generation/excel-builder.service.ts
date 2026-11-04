import ExcelJS from 'exceljs';

export interface ExcelColumn {
  header: string;
  key: string;
  width?: number;
}

export interface ExcelBuildOptions {
  sheetName?: string;
  headerFillColor?: string; // ARGB hex string, e.g. 'FFC00000' or 'FFED7D31'
  headerFontColor?: string; // ARGB hex string, e.g. 'FFFFFFFF'
}

export class ExcelBuilderService {
  async build(
    columns: ExcelColumn[],
    rows: Record<string, unknown>[],
    options?: ExcelBuildOptions
  ): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet(options?.sheetName ?? 'Sheet1');

    sheet.columns = columns.map((c) => ({ header: c.header, key: c.key, width: c.width ?? 18 }));
    const headerRow = sheet.getRow(1);
    headerRow.font = {
      bold: true,
      color: options?.headerFontColor ? { argb: options.headerFontColor } : undefined,
    };

    if (options?.headerFillColor) {
      headerRow.eachCell((cell) => {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: options.headerFillColor },
        };
      });
    }

    rows.forEach((row) => sheet.addRow(row));

    const buffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(buffer);
  }
}
