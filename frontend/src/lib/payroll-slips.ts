import apiClient from "./api-client";

export interface PayrollSlip {
  id: string;
  employeeId: string;
  firstName: string;
  lastName: string;
  year: number;
  month: number;
  generatedAt: string;
}

export interface GetPayrollSlipsParams {
  year?: number;
  month?: number;
  employeeId?: string;
  limit?: number;
  offset?: number;
}

export async function getPayrollSlips(params?: GetPayrollSlipsParams): Promise<{
  slips: PayrollSlip[];
  total: number;
}> {
  const res = await apiClient.get<{
    success: boolean;
    data: {
      slips: PayrollSlip[];
      total: number;
      limit: number;
      offset: number;
    }
  }>("/payroll-slips", { params });
  return {
    slips: res.data.data.slips,
    total: res.data.data.total,
  };
}



export async function downloadPayrollSlip(id: string): Promise<{ blob: Blob; filename: string }> {
  const response = await apiClient.get(`/payroll-slips/${id}/download`, {
    responseType: 'blob',
  });
  
  const contentDisposition = response.headers['content-disposition'];
  let filename = 'payslip.pdf';
  if (contentDisposition) {
    const filenameMatch = contentDisposition.match(/filename="?([^"]+)"?/);
    if (filenameMatch && filenameMatch.length === 2) {
      filename = filenameMatch[1];
    }
  }

  return { blob: response.data as Blob, filename };
}

export async function bulkDownloadPayrollSlips(ids: string[]): Promise<{ blob: Blob; filename: string }> {
  const response = await apiClient.post(`/payroll-slips/bulk-download`, { payrollSlipIds: ids }, {
    responseType: 'blob',
  });

  const contentDisposition = response.headers['content-disposition'];
  let filename = 'payslips.zip';
  if (contentDisposition) {
    const filenameMatch = contentDisposition.match(/filename="?([^"]+)"?/);
    if (filenameMatch && filenameMatch.length === 2) {
      filename = filenameMatch[1];
    }
  }

  return { blob: response.data as Blob, filename };
}

export async function emailPayrollSlip(id: string): Promise<{ success: boolean; data?: { message?: string } }> {
  const res = await apiClient.post(`/payroll-slips/${id}/email`);
  return res.data;
}

export async function bulkEmailPayrollSlips(ids: string[]): Promise<{
  success: boolean;
  data: { sent: number; failed: number };
}> {
  const res = await apiClient.post(`/payroll-slips/bulk-email`, { payrollSlipIds: ids });
  return res.data;
}
