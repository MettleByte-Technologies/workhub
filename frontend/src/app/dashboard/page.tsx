import * as React from "react"
import { Outlet, useLocation } from "react-router-dom"
import { AppSidebar } from "@/components/app-sidebar"
import { SiteHeader } from "@/components/site-header"
import {
  SidebarInset,
  SidebarProvider,
} from "@/components/ui/sidebar"

import { pathToTitle } from "@/lib/router"

export function UnderConstruction({ title }: { title: string }) {
  return (
    <div className="flex flex-1 items-center justify-center p-8">
      <div className="rounded-lg border border-dashed p-8 text-center max-w-sm flex flex-col items-center gap-2">
        <h3 className="text-lg font-semibold text-foreground">{title} tab</h3>
        <p className="text-sm text-muted-foreground">
          The {title.toLowerCase()} management functionality is under construction.
        </p>
      </div>
    </div>
  )
}

export default function DashboardPage() {
  const location = useLocation()
  const currentPath = location.pathname
  const activeTab = currentPath.startsWith("/projects")
    ? "Projects"
    : currentPath.startsWith("/settings")
    ? "Settings"
    : currentPath.startsWith("/leave") || currentPath.startsWith("/leaves")
    ? "Leaves"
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
        <div className="flex flex-1 flex-col min-w-0">
          <Outlet />
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}

