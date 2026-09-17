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
  SidebarRail,
} from "@/components/ui/sidebar"
import {
  IconBeach,
  IconCalendarEvent,
  IconDashboard,
  IconFileInvoice,
  IconCalendarWeek ,
  IconBriefcase2,
  IconListDetails,
  IconInnerShadowTop,
  IconReceipt,
  IconReport,
  IconSettings,
  IconUserSquareRounded,
} from "@tabler/icons-react"

const adminNavItems = [
  { title: "Dashboard", url: "/dashboard", icon: <IconDashboard stroke={1.25} /> },
  { title: "Employees", url: "/employees", icon: <IconUserSquareRounded stroke={1.25} /> },
  { title: "Projects", url: "/projects", icon: <IconBriefcase2 stroke={1.25} /> },
  { title: "Tasks", url: "/tasks", icon: <IconListDetails stroke={1.25} /> },
  { title: "Work Logs", url: "/work-logs", icon: <IconCalendarWeek stroke={1.25} /> },
  { title: "Leaves", url: "/leave", icon: <IconCalendarEvent stroke={1.25} /> },
  { title: "Holidays", url: "/holidays", icon: <IconBeach stroke={1.25} /> },
  { title: "Payroll", url: "/payroll", icon: <IconReceipt stroke={1.25} /> },
  { title: "Invoice", url: "/invoice", icon: <IconFileInvoice stroke={1.25} /> },
  { title: "Reports", url: "/reports", icon: <IconReport stroke={1.25} /> },
  { title: "Settings", url: "/settings", icon: <IconSettings stroke={1.25} /> },
]

const employeeNavItems = [
  { title: "Dashboard", url: "/dashboard", icon: <IconDashboard stroke={1.25} /> },
  { title: "Projects", url: "/projects", icon: <IconBriefcase2 stroke={1.25} /> },
  { title: "Tasks", url: "/tasks", icon: <IconListDetails stroke={1.25} /> },
  { title: "Work Logs", url: "/work-logs", icon: <IconCalendarWeek stroke={1.25} /> },
  { title: "Leaves", url: "/leave", icon: <IconCalendarEvent stroke={1.25} /> },
  { title: "Holidays", url: "/holidays", icon: <IconBeach stroke={1.25} /> },
  { title: "Settings", url: "/settings", icon: <IconSettings stroke={1.25} /> },
  { title: "Pay Slips", url: "/pay-slips", icon: <IconReceipt stroke={1.25} /> },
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
    <Sidebar collapsible="icon" {...props}>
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
      <SidebarRail />
    </Sidebar>
  )
}
