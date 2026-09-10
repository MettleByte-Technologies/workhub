import { createBrowserRouter, RouterProvider, Navigate, Outlet } from "react-router-dom"
import { useAuth } from "@/hooks/use-auth"
import { AuthPage } from "@/app/auth/page"
import OnboardingPage from "@/app/onboarding/page"
import DashboardPage, { UnderConstruction } from "@/app/dashboard/page"
import DashboardHome from "@/app/dashboard/dashboard-home"
import EmployeesPage from "@/app/employees/page"
import PayrollPage from "@/app/payroll/page"
import HolidaysPage from "@/app/holidays/page"
import LeavesPage from "@/app/leaves/page"
import WorkLogsPage from "@/app/work-logs/page"
import ProjectsPage from "@/app/projects/page"
import TasksPage from "@/app/tasks/page"
import SettingsPage from "@/app/settings/page"
import EmployeeProfilePage from "@/app/employees/employee-profile-page"

// ------------------------------------------------------------------
// Route guard layout components
// ------------------------------------------------------------------

function ProtectedLayout() {
  const auth = useAuth()

  if (auth.status === "loading") return null

  if (auth.status === "unauthenticated" || !auth.user) {
    return <Navigate to="/login" replace />
  }

  // Redirect logic for authenticated users who haven't completed onboarding
  const needsOnboarding = auth.user.role === "employee" && !auth.user.onboardingCompleted
  if (needsOnboarding) {
    return <Navigate to="/onboarding" replace />
  }

  return <Outlet />
}

function GuestLayout() {
  const auth = useAuth()

  if (auth.status === "loading") return null

  if (auth.status === "authenticated") {
    return <Navigate to="/" replace />
  }

  return <Outlet />
}

function OnboardingGuard() {
  const auth = useAuth()

  if (auth.status === "loading") return null

  if (auth.status === "unauthenticated" || !auth.user) {
    return <Navigate to="/login" replace />
  }

  const needsOnboarding = auth.user.role === "employee" && !auth.user.onboardingCompleted
  if (!needsOnboarding) {
    return <Navigate to="/" replace />
  }

  return <Outlet />
}

// ------------------------------------------------------------------
// Router Configuration
// ------------------------------------------------------------------

const router = createBrowserRouter([
  // Guest Routes (login, signup)
  {
    element: <GuestLayout />,
    children: [
      { path: "/login", element: <AuthPage mode="login" /> },
      { path: "/signup", element: <AuthPage mode="signup" /> },
    ],
  },
  // Onboarding Route
  {
    element: <OnboardingGuard />,
    children: [
      { path: "/onboarding", element: <OnboardingPage /> },
    ],
  },
  // Protected Routes
  {
    element: <ProtectedLayout />,
    children: [
      {
        path: "/",
        element: <DashboardPage />,
        children: [
          { index: true, element: <Navigate to="/dashboard" replace /> },
          { path: "dashboard", element: <DashboardHome /> },
          { path: "employees", element: <EmployeesPage /> },
          { path: "employees/:id", element: <EmployeeProfilePage /> },
          { path: "employees/:id/*", element: <EmployeeProfilePage /> },
          { path: "payroll/*", element: <PayrollPage /> },
          { path: "holidays", element: <HolidaysPage /> },
          { path: "leave", element: <LeavesPage /> },
          { path: "leave/*", element: <LeavesPage /> },
          { path: "leaves", element: <Navigate to="/leave" replace /> },
          { path: "leaves/*", element: <Navigate to="/leave" replace /> },
          { path: "work-logs", element: <WorkLogsPage /> },
          { path: "projects/*", element: <ProjectsPage /> },
          { path: "tasks", element: <TasksPage /> },
          { path: "settings/*", element: <SettingsPage /> },
          { path: "invoice", element: <UnderConstruction title="Invoice" /> },
          { path: "reports", element: <UnderConstruction title="Reports" /> },
          { path: "pay-slips", element: <UnderConstruction title="Pay Slips" /> },
        ],
      },
    ],
  },
  // Catch-all redirect to /
  { path: "*", element: <Navigate to="/" replace /> },
])

export function App() {
  return <RouterProvider router={router} />
}

export default App

