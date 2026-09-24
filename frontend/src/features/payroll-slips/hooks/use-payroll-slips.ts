import { useQuery, useMutation, keepPreviousData } from "@tanstack/react-query";
import {
  getPayrollSlips,
  downloadPayrollSlip,
  bulkDownloadPayrollSlips,
  type PayrollSlip,
  type GetPayrollSlipsParams,
} from "@/lib/payroll-slips";

export function usePayrollSlips(params: GetPayrollSlipsParams = {}, options?: { enabled?: boolean }) {
  return useQuery<{ slips: PayrollSlip[]; total: number }>({
    queryKey: ["payroll-slips", params],
    queryFn: () => getPayrollSlips(params),
    placeholderData: keepPreviousData,
    ...options,
  });
}

export function useDownloadPayrollSlip() {
  return useMutation<{ blob: Blob; filename: string }, Error, string>({
    mutationFn: (id: string) => downloadPayrollSlip(id),
    onSuccess: (data) => {
      const url = window.URL.createObjectURL(new Blob([data.blob]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', data.filename);
      document.body.appendChild(link);
      link.click();
      link.parentNode?.removeChild(link);
      window.URL.revokeObjectURL(url);
    },
  });
}

export function useBulkDownloadPayrollSlips() {
  return useMutation<{ blob: Blob; filename: string }, Error, string[]>({
    mutationFn: (ids: string[]) => bulkDownloadPayrollSlips(ids),
    onSuccess: (data) => {
      const url = window.URL.createObjectURL(new Blob([data.blob]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', data.filename);
      document.body.appendChild(link);
      link.click();
      link.parentNode?.removeChild(link);
      window.URL.revokeObjectURL(url);
    },
  });
}

export function useEmailPayrollSlip() {
  return useMutation<{ success: boolean; data?: { message?: string } }, Error, string>({
    mutationFn: (id: string) => import("@/lib/payroll-slips").then(m => m.emailPayrollSlip(id)),
  });
}

export function useBulkEmailPayrollSlips() {
  return useMutation<{ success: boolean; data: { sent: number; failed: number } }, Error, string[]>({
    mutationFn: (ids: string[]) => import("@/lib/payroll-slips").then(m => m.bulkEmailPayrollSlips(ids)),
  });
}

