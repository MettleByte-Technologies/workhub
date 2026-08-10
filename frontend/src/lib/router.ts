/**
 * Simple client-side router utility.
 * Updates address bar and notifies path listeners.
 */
export function navigate(url: string) {
  window.history.pushState(null, "", url)
  window.dispatchEvent(new Event("popstate"))
}

export const pathToTitle: Record<string, string> = {
  "/": "Dashboard",
  "/dashboard": "Dashboard",
  "/employees": "Employees",
  "/projects": "Projects",
  "/tasks": "Tasks",
  "/work-logs": "Work Logs",
  "/leaves": "Leaves",
  "/holidays": "Holidays",
  "/payroll": "Payroll",
  "/payroll/company": "Payroll",
  "/payroll/salary": "Payroll",
  "/payroll/run": "Payroll",
  "/invoice": "Invoice",
  "/reports": "Reports",
  "/settings": "Settings",
  "/settings/account": "Settings",
  "/pay-slips": "Pay Slips",
}
