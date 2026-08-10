import * as React from "react"
import { AppSidebar } from "@/components/app-sidebar"
import { ChartAreaInteractive } from "@/components/chart-area-interactive"
import { DataTable } from "@/components/data-table"
import { SectionCards } from "@/components/section-cards"
import { SiteHeader } from "@/components/site-header"
import {
  SidebarInset,
  SidebarProvider,
} from "@/components/ui/sidebar"

import EmployeesPage from "@/app/employees/page"
import PayrollPage from "@/app/payroll/page"
import HolidaysPage from "@/app/holidays/page"
import LeavesPage from "@/app/leaves/page"
import WorkLogsPage from "@/app/work-logs/page"
import ProjectsPage from "@/app/projects/page"
import TasksPage from "@/app/tasks/page"
import SettingsPage from "@/app/settings/page"
import { pathToTitle } from "@/lib/router"
import data from "./data.json"

export default function DashboardPage({ currentPath = "/" }: { currentPath?: string }) {
  const activeTab = currentPath.startsWith("/projects/")
    ? "Projects"
    : currentPath.startsWith("/settings")
    ? "Settings"
    : pathToTitle[currentPath] || "Dashboard"

  return (
    <SidebarProvider
      style={
        {
          "--sidebar-width": "calc(var(--spacing) * 72)",
          "--header-height": "calc(var(--spacing) * 12)",
        } as React.CSSProperties
      }
    >
      <AppSidebar activeTab={activeTab} variant="inset" />
      <SidebarInset>
        <SiteHeader title={activeTab} />
        <div className="flex flex-1 flex-col">
          {activeTab === "Dashboard" && (
            <div className="@container/main flex flex-1 flex-col gap-2">
              <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
                <SectionCards />
                <div className="px-4 lg:px-6">
                  <ChartAreaInteractive />
                </div>
                <DataTable data={data} />
              </div>
            </div>
          )}
          {activeTab === "Employees" && <EmployeesPage />}
          {activeTab === "Payroll" && <PayrollPage />}
          {activeTab === "Holidays" && <HolidaysPage />}
          {activeTab === "Leaves" && <LeavesPage />}
          {activeTab === "Work Logs" && <WorkLogsPage />}
          {activeTab === "Projects" && <ProjectsPage />}
          {activeTab === "Tasks" && <TasksPage />}
          {activeTab === "Settings" && <SettingsPage currentPath={currentPath} />}
          {activeTab !== "Dashboard" && activeTab !== "Employees" && activeTab !== "Payroll" && activeTab !== "Holidays" && activeTab !== "Leaves" && activeTab !== "Work Logs" && activeTab !== "Projects" && activeTab !== "Tasks" && activeTab !== "Settings" && (
            <div className="flex flex-1 items-center justify-center p-8">
              <div className="rounded-lg border border-dashed p-8 text-center max-w-sm flex flex-col items-center gap-2">
                <h3 className="text-lg font-semibold text-foreground">{activeTab} tab</h3>
                <p className="text-sm text-muted-foreground">
                  The {activeTab.toLowerCase()} management functionality is under construction.
                </p>
              </div>
            </div>
          )}
        </div>
      </SidebarInset>
    </SidebarProvider>

  )
}
