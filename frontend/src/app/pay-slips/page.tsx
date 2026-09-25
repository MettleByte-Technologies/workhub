import * as React from "react";
import { type PaginationState, type SortingState } from "@tanstack/react-table";
import { IconLoader2 } from "@tabler/icons-react";
import { toast } from "sonner";

import { useAuth } from "@/hooks/use-auth";
import { MonthYearPicker } from "@/components/month-year-picker";
import { Button } from "@/components/ui/button";
import { BulkActionBar } from "@/components/bulk-action-bar";
import { PayrollSlipTable } from "@/features/payroll-slips/components/payroll-slip-table";
import {
  usePayrollSlips,
  useDownloadPayrollSlip,
  useBulkDownloadPayrollSlips,
  useEmailPayrollSlip,
  useBulkEmailPayrollSlips,
} from "@/features/payroll-slips/hooks/use-payroll-slips";
import { type PayrollSlip } from "@/lib/payroll-slips";

export default function PaySlipsPage() {
  const auth = useAuth();
  const user = auth.user;
  const isAdmin = user?.role === "admin";

  const [payrollSlipYear, setPayrollSlipYear] = React.useState<number | null>(null);
  const [payrollSlipMonth, setPayrollSlipMonth] = React.useState<number | null>(null);
  const [pagination, setPagination] = React.useState<PaginationState>({
    pageIndex: 0,
    pageSize: 10,
  });
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [rowSelection, setRowSelection] = React.useState<Record<string, boolean>>({});

  const selectedIds = React.useMemo(() => {
    return Object.keys(rowSelection).filter((key) => rowSelection[key]);
  }, [rowSelection]);

  const payrollSlipsParams = React.useMemo(
    () => ({
      year: payrollSlipYear || undefined,
      month: payrollSlipMonth || undefined,
      limit: pagination.pageSize,
      offset: pagination.pageIndex * pagination.pageSize,
    }),
    [payrollSlipYear, payrollSlipMonth, pagination]
  );

  const { data: payrollSlipsData, isLoading } = usePayrollSlips(payrollSlipsParams);

  const payrollSlips = React.useMemo(() => payrollSlipsData?.slips ?? [], [payrollSlipsData]);
  const totalCount = payrollSlipsData?.total ?? 0;

  const downloadSlipMutation = useDownloadPayrollSlip();
  const bulkDownloadSlipsMutation = useBulkDownloadPayrollSlips();
  const emailSlipMutation = useEmailPayrollSlip();
  const bulkEmailSlipsMutation = useBulkEmailPayrollSlips();

  const handleDownloadPayrollSlip = (slip: PayrollSlip) => {
    downloadSlipMutation.mutate(slip.id);
  };

  const handleEmailPayrollSlip = (slip: PayrollSlip) => {
    emailSlipMutation.mutate(slip.id, {
      onSuccess: () => toast.success(`Payslip for ${slip.year}-${slip.month} emailed successfully.`),
      onError: () => toast.error("Failed to email payslip."),
    });
  };

  const handleBulkDownloadPayrollSlips = () => {
    if (selectedIds.length > 0) {
      bulkDownloadSlipsMutation.mutate(selectedIds);
    }
  };

  const handleBulkEmailPayrollSlips = () => {
    if (selectedIds.length > 0) {
      bulkEmailSlipsMutation.mutate(selectedIds, {
        onSuccess: (data) => {
          if (data.data.failed > 0) {
            toast.warning(`Emailed ${data.data.sent} payslips. Failed to email ${data.data.failed}.`);
          } else {
            toast.success(`Emailed ${data.data.sent} payslips successfully.`);
          }
        },
        onError: () => toast.error("Failed to bulk email payslips."),
      });
    }
  };

  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          {/* <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
            <IconReceipt className="h-5 w-5 text-primary" />
          </div> */}
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Pay Slips</h2>
            <p className="text-sm text-muted-foreground">View and download your monthly payroll slips.</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <MonthYearPicker
            value={
              payrollSlipYear && payrollSlipMonth
                ? new Date(payrollSlipYear, payrollSlipMonth - 1)
                : undefined
            }
            onChange={(date) => {
              if (date) {
                setPayrollSlipYear(date.getFullYear());
                setPayrollSlipMonth(date.getMonth() + 1);
              } else {
                setPayrollSlipYear(null);
                setPayrollSlipMonth(null);
              }
              setPagination((prev) => ({ ...prev, pageIndex: 0 }));
              setRowSelection({});
            }}
            placeholder="Filter by month"
          />
          {(payrollSlipYear || payrollSlipMonth) && (
            <Button
              variant="ghost"
              onClick={() => {
                setPayrollSlipYear(null);
                setPayrollSlipMonth(null);
                setPagination((prev) => ({ ...prev, pageIndex: 0 }));
                setRowSelection({});
              }}
              className="h-9 px-2 text-muted-foreground"
            >
              Clear
            </Button>
          )}
        </div>
      </div>

      <div className="mt-4">
        {isLoading ? (
          <div className="flex justify-center p-8">Loading payslips...</div>
        ) : (
          <PayrollSlipTable
            data={payrollSlips}
            totalCount={totalCount}
            pagination={pagination}
            onPaginationChange={setPagination}
            sorting={sorting}
            onSortingChange={(updater) => {
              setSorting(updater);
              setPagination((prev) => ({ ...prev, pageIndex: 0 }));
              setRowSelection({});
            }}
            isAdmin={isAdmin}
            showEmployeeColumn={isAdmin}
            onDownload={handleDownloadPayrollSlip}
            onEmail={handleEmailPayrollSlip}
            rowSelection={rowSelection}
            onRowSelectionChange={setRowSelection}
          />
        )}
      </div>

      {/* Floating Bulk Action Bar */}
      <BulkActionBar
        show={selectedIds.length > 0}
        selectedCount={selectedIds.length}
        entityName="payslip"
      >
        <Button
          size="sm"
          variant="outline"
          onClick={handleBulkEmailPayrollSlips}
          disabled={bulkEmailSlipsMutation.isPending}
          className="h-8 rounded-full"
        >
          {bulkEmailSlipsMutation.isPending ? (
            <><IconLoader2 className="mr-2 size-4 animate-spin" /> Mailing...</>
          ) : (
            "Mail Selected"
          )}
        </Button>
        <Button
          size="sm"
          onClick={handleBulkDownloadPayrollSlips}
          disabled={bulkDownloadSlipsMutation.isPending}
          className="bg-primary hover:bg-primary/90 text-white h-8 rounded-full"
        >
          {bulkDownloadSlipsMutation.isPending ? (
            <><IconLoader2 className="mr-2 size-4 animate-spin" /> Downloading...</>
          ) : (
            "Download Selected"
          )}
        </Button>
      </BulkActionBar>
    </div>
  );
}
