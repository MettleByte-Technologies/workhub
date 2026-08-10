import * as React from "react"

import { useAuth } from "@/hooks/use-auth"
import { NavMain } from "@/components/nav-main"
import { NavUser } from "@/components/nav-user"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import {
  IconBeach,
  IconCalendarEvent,
  IconChecklist,
  IconDashboard,
  IconFileInvoice,
  IconFileText,
  IconFolder,
  IconInnerShadowTop,
  IconReceipt,
  IconReport,
  IconSettings,
  IconUsers,
} from "@tabler/icons-react"

const adminNavItems = [
  { title: "Dashboard", url: "/dashboard", icon: <IconDashboard /> },
  { title: "Employees", url: "/employees", icon: <IconUsers /> },
  { title: "Projects", url: "/projects", icon: <IconFolder /> },
  { title: "Tasks", url: "/tasks", icon: <IconChecklist /> },
  { title: "Work Logs", url: "/work-logs", icon: <IconFileText /> },
  { title: "Leaves", url: "/leaves", icon: <IconCalendarEvent /> },
  { title: "Holidays", url: "/holidays", icon: <IconBeach /> },
  { title: "Payroll", url: "/payroll", icon: <IconReceipt /> },
  { title: "Invoice", url: "/invoice", icon: <IconFileInvoice /> },
  { title: "Reports", url: "/reports", icon: <IconReport /> },
  { title: "Settings", url: "/settings", icon: <IconSettings /> },
]

const employeeNavItems = [
  { title: "Dashboard", url: "/dashboard", icon: <IconDashboard /> },
  { title: "Projects", url: "/projects", icon: <IconFolder /> },
  { title: "Tasks", url: "/tasks", icon: <IconChecklist /> },
  { title: "Work Logs", url: "/work-logs", icon: <IconFileText /> },
  { title: "Leaves", url: "/leaves", icon: <IconCalendarEvent /> },
  { title: "Holidays", url: "/holidays", icon: <IconBeach /> },
  { title: "Settings", url: "/settings", icon: <IconSettings /> },
  { title: "Pay Slips", url: "/pay-slips", icon: <IconReceipt /> },
]

export function AppSidebar({
  activeTab,
  setActiveTab,
  ...props
}: React.ComponentProps<typeof Sidebar> & {
  activeTab?: string
  setActiveTab?: (tab: string) => void
}) {
  const auth = useAuth()

  // This component is only rendered inside a ProtectedRoute so auth is
  // guaranteed to be "authenticated" here — but we handle the edge case anyway.
  if (auth.status !== "authenticated" || !auth.user) return null

  const { user, profile } = auth
  const navItems = user.role === "employee" ? employeeNavItems : adminNavItems
  const displayName = profile && (profile.firstName || profile.lastName)
    ? `${profile.firstName || ""} ${profile.lastName || ""}`.trim()
    : user.email.split("@")[0]
  const avatarUrl = profile?.photoUrl || ""

  return (
    <Sidebar collapsible="offcanvas" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              className="data-[slot=sidebar-menu-button]:p-1.5!"
            >
              <a href="#">
                <IconInnerShadowTop className="size-5!" />
                <span className="text-base font-semibold">WorkHub</span>
              </a>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={navItems} activeTab={activeTab} />
      </SidebarContent>
      <SidebarFooter>
        <NavUser
          user={{
            name: displayName,
            email: user.email,
            avatar: avatarUrl,
          }}
        />
      </SidebarFooter>
    </Sidebar>
  )
}
