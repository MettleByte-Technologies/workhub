"use client"

import * as React from "react"
import { Link, useLocation } from "react-router-dom"
import { IconFingerprint, IconLoader, type Icon } from "@tabler/icons-react"
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { useAuth } from "@/hooks/use-auth"
import { getAttendanceStatus, checkIn, checkOut, type AttendanceStatus, type CheckOutResult } from "@/lib/attendance"
import { WorkLogModal } from "@/components/work-log-modal"
import { toast } from "sonner"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export interface NavMainItem {
  title: string
  url: string
  icon?: Icon
}

export function NavMain({
  items,
  activeTab,
  setActiveTab,
}: {
  items: NavMainItem[]
  activeTab?: string
  setActiveTab?: (tab: string) => void
}) {
  const auth = useAuth()
  const location = useLocation()
  const [attendance, setAttendance] = React.useState<AttendanceStatus | null>(null)
  const [loading, setLoading] = React.useState(false)
  const [isModalOpen, setIsModalOpen] = React.useState(false)
  const [isConfirmOpen, setIsConfirmOpen] = React.useState(false)
  const [checkoutResult, setCheckoutResult] = React.useState<CheckOutResult | null>(null)

  const isEmployee = auth.status === "authenticated" && auth.user?.role === "employee"

  console.log('NavMain rendering');

  React.useEffect(() => {
    console.log('NavMain mounted');
    return () => console.log('NavMain unmounted');
  }, [])

  // const fetchAttendanceStatus = React.useCallback(async () => {
  //   if (!isEmployee) return
  //   try {
  //     const status = await getAttendanceStatus()
  //     setAttendance(status)
  //   } catch (err: any) {
  //     console.error("Failed to fetch attendance status:", err)
  //   }
  // }, [isEmployee])

  // React.useEffect(() => {
  //   fetchAttendanceStatus()
  // }, [fetchAttendanceStatus])
  const fetchAttendanceStatus = React.useCallback(async () => {
    if (!isEmployee) return
    try {
      const status = await getAttendanceStatus()
      setAttendance(status)
    } catch (err: any) {
      console.error("Failed to fetch attendance status:", err)
    }
  }, [])  // ✅ Remove [isEmployee] dependency

  React.useEffect(() => {
    if (!isEmployee) return  // ✅ Guard inside effect
    fetchAttendanceStatus()
  }, [isEmployee, fetchAttendanceStatus])

  const handleCheckIn = async () => {
    if (loading) return
    setLoading(true)
    try {
      await checkIn()
      toast.success("Checked in successfully!")
      await fetchAttendanceStatus()
    } catch (err: any) {
      const errorMsg = err.response?.data?.error?.message || "Failed to check in"
      toast.error(errorMsg)
    } finally {
      setLoading(false)
    }
  }

  const handleCheckOut = async () => {
    if (loading) return
    setLoading(true)
    try {
      const today = new Date()
      const year = today.getFullYear()
      const month = String(today.getMonth() + 1).padStart(2, "0")
      const day = String(today.getDate()).padStart(2, "0")
      const dateStr = `${year}-${month}-${day}`
      const exitTimeStr = today.toISOString()

      const result = await checkOut(dateStr, exitTimeStr)
      setCheckoutResult(result)
      setIsModalOpen(true)
    } catch (err: any) {
      const errorMsg = err.response?.data?.error?.message || "Failed to check out"
      toast.error(errorMsg)
    } finally {
      setLoading(false)
    }
  }

  // Determine button state
  let buttonText = ""
  let buttonAction: () => void = () => { }
  let showButton = false

  if (isEmployee && attendance) {
    if (!attendance.checkedIn) {
      showButton = true
      buttonText = "Check In"
      buttonAction = handleCheckIn
    } else if (attendance.checkedIn && !attendance.checkedOut) {
      showButton = true
      buttonText = "Check Out"
      buttonAction = () => setIsConfirmOpen(true)
    }
  }

  return (
    <SidebarGroup>
      <SidebarGroupContent className="flex flex-col gap-2">
        {showButton && (
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                tooltip={buttonText}
                onClick={buttonAction}
                disabled={loading}
                className="min-w-8 bg-primary text-primary-foreground duration-200 ease-linear hover:bg-primary/90 hover:text-primary-foreground active:bg-primary/90 active:text-primary-foreground disabled:opacity-75"
              >
                {loading ? (
                  <IconLoader className="size-4 animate-spin" />
                ) : (
                  <IconFingerprint className="size-4" />
                )}
                <span>{buttonText}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        )}
        <SidebarMenu>
          {items.map((item) => {
            const isActive =
              (activeTab && item.title.toLowerCase() === activeTab.toLowerCase()) ||
              location.pathname === item.url ||
              (item.url !== "/dashboard" && item.url !== "/" && location.pathname.startsWith(item.url))

            return (
              <SidebarMenuItem key={item.title}>
                <SidebarMenuButton
                  tooltip={item.title}
                  isActive={isActive}
                  asChild
                  className={cn(
                    "border border-transparent font-normal text-muted-foreground transition-all duration-150",
                    "hover:text-foreground",
                    "data-active:border-sidebar-border data-active:bg-background data-active:text-foreground data-active:shadow-xs data-active:font-normal"
                  )}
                >
                  <Link
                    to={item.url}
                    onClick={() => {
                      setActiveTab?.(item.title)
                    }}
                  >
                    {item.icon && <item.icon stroke={1.25} />}
                    <span>{item.title}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            )
          })}
        </SidebarMenu>
      </SidebarGroupContent>

      {isModalOpen && (
        <WorkLogModal
          open={isModalOpen}
          onOpenChange={setIsModalOpen}
          checkoutResult={checkoutResult}
          onSuccess={fetchAttendanceStatus}
        />
      )}

      {isConfirmOpen && (
        <Dialog open={isConfirmOpen} onOpenChange={setIsConfirmOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Confirm Check-Out</DialogTitle>
              <DialogDescription>
                Are you sure you want to check out for today? This will record your exit time and open the daily work log form.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsConfirmOpen(false)}
                disabled={loading}
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={async () => {
                  setIsConfirmOpen(false)
                  await handleCheckOut()
                }}
                disabled={loading}
              >
                {loading ? "Checking out..." : "Confirm"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </SidebarGroup>
  )
}

