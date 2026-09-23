import * as React from "react"
import {
  IconBeach,
  IconCalendarEvent,
  IconCopyCheck,
  IconFileInvoice,
  IconCalendarWeek,
  IconLayout,
  IconSquareRoundedCheck,
  IconInnerShadowTop,
  IconReceipt,
  IconReport,
  IconSettings,
  IconUserSquareRounded,
  IconStack2,
} from "@tabler/icons-react"

import { useAuth } from "@/hooks/use-auth"
import { NavMain, type NavMainItem } from "@/components/nav-main"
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

const adminNavItems: NavMainItem[] = [
  { title: "Dashboard", url: "/dashboard", icon: IconLayout },
  { title: "Employees", url: "/employees", icon: IconUserSquareRounded },
  { title: "Projects", url: "/projects", icon: IconStack2 },
  { title: "Tasks", url: "/tasks", icon: IconCopyCheck },
  { title: "Work Logs", url: "/work-logs", icon: IconCalendarWeek },
  { title: "Leaves", url: "/leave", icon: IconCalendarEvent },
  { title: "Holidays", url: "/holidays", icon: IconBeach },
  { title: "Payroll", url: "/payroll", icon: IconReceipt },
  { title: "Invoice", url: "/invoice", icon: IconFileInvoice },
  { title: "Reports", url: "/reports", icon: IconReport },
  { title: "Settings", url: "/settings", icon: IconSettings },
]

const employeeNavItems: NavMainItem[] = [
  { title: "Dashboard", url: "/dashboard", icon: IconLayout },
  { title: "Projects", url: "/projects", icon: IconStack2 },
  { title: "Tasks", url: "/tasks", icon: IconSquareRoundedCheck },
  { title: "Work Logs", url: "/work-logs", icon: IconCalendarWeek },
  { title: "Leaves", url: "/leave", icon: IconCalendarEvent },
  { title: "Holidays", url: "/holidays", icon: IconBeach },
  { title: "Settings", url: "/settings", icon: IconSettings },
  { title: "Pay Slips", url: "/pay-slips", icon: IconReceipt },
]

export function AppSidebar({
  activeTab: _activeTab,
  setActiveTab: _setActiveTab,
  ...props
}: React.ComponentProps<typeof Sidebar> & {
  activeTab?: string
  setActiveTab?: (tab: string) => void
}) {
  const auth = useAuth()

  if (auth.status !== "authenticated" || !auth.user) return null

  console.log('AppSidebar rendering');

React.useEffect(() => {
  console.time('AppSidebar mount');
  return () => console.timeEnd('AppSidebar mount');
}, [])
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
        <NavMain items={navItems} />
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

