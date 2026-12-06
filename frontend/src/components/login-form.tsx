"use client"

import * as React from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useNavigate } from "react-router-dom"
import { toast } from "sonner"

import { login, forceChangePassword } from "@/lib/auth"
import { getApiErrorMessage } from "@/lib/api-error"
import { cn } from "@/lib/utils"
import {
  loginRequestSchema,
  type LoginRequest,
  setNewPasswordFormSchema,
  type SetNewPasswordFormInput,
} from "@/features/auth/auth.schema"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { IconLayoutRows, IconLock, IconArrowLeft } from "@tabler/icons-react"

export function LoginForm({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const navigate = useNavigate()
  const [mustChangePassword, setMustChangePassword] = React.useState(false)
  const [tempCredentials, setTempCredentials] = React.useState<{
    email: string
    tempPassword: string
  } | null>(null)

  const loginForm = useForm<LoginRequest>({
    resolver: zodResolver(loginRequestSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  })

  const newPasswordForm = useForm<SetNewPasswordFormInput>({
    resolver: zodResolver(setNewPasswordFormSchema),
    defaultValues: {
      password: "",
      confirmPassword: "",
    },
  })

  async function onLoginSubmit(data: LoginRequest) {
    try {
      const result = await login(data)
      if (result.mustChangePassword) {
        setTempCredentials({
          email: data.email,
          tempPassword: data.password,
        })
        setMustChangePassword(true)
        newPasswordForm.reset({
          password: "",
          confirmPassword: "",
        })
        toast.info("First-time login: Please set a new password to continue.")
        return
      }

      const user = result.user
      if (user.role === "employee" && !user.onboardingCompleted) {
        navigate("/onboarding", { replace: true })
      } else {
        navigate("/", { replace: true })
      }
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Unable to log in"))
    }
  }

  async function onNewPasswordSubmit(data: SetNewPasswordFormInput) {
    if (!tempCredentials) return

    try {
      const user = await forceChangePassword({
        email: tempCredentials.email,
        tempPassword: tempCredentials.tempPassword,
        newPassword: data.password,
        confirmPassword: data.confirmPassword,
      })

      toast.success("Password updated successfully! Welcome to WorkHub.")

      if (user.role === "employee" && !user.onboardingCompleted) {
        navigate("/onboarding", { replace: true })
      } else {
        navigate("/", { replace: true })
      }
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Failed to set new password"))
    }
  }

  function handleBackToLogin() {
    setMustChangePassword(false)
    setTempCredentials(null)
    newPasswordForm.reset()
  }

  if (mustChangePassword) {
    return (
      <div className={cn("flex flex-col gap-6", className)} {...props}>
        <form onSubmit={newPasswordForm.handleSubmit(onNewPasswordSubmit)} noValidate>
          <FieldGroup>
            <div className="flex flex-col items-center gap-2 text-center">
              <div className="flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                <IconLock className="size-5" />
              </div>
              <h1 className="text-xl font-bold">Set New Password</h1>
              <FieldDescription>
                Please set a permanent password for <strong>{tempCredentials?.email}</strong> before accessing your account.
              </FieldDescription>
            </div>

            <Field>
              <FieldLabel htmlFor="new-password">New Password</FieldLabel>
              <Input
                id="new-password"
                type="password"
                placeholder="Enter new password (min. 6 characters)"
                autoFocus
                {...newPasswordForm.register("password")}
              />
              {newPasswordForm.formState.errors.password && (
                <FieldError>{newPasswordForm.formState.errors.password.message}</FieldError>
              )}
            </Field>

            <Field>
              <FieldLabel htmlFor="confirm-password">Confirm Password</FieldLabel>
              <Input
                id="confirm-password"
                type="password"
                placeholder="Confirm your new password"
                {...newPasswordForm.register("confirmPassword")}
              />
              {newPasswordForm.formState.errors.confirmPassword && (
                <FieldError>{newPasswordForm.formState.errors.confirmPassword.message}</FieldError>
              )}
            </Field>

            <Field className="flex flex-col gap-2 pt-2">
              <Button type="submit" disabled={newPasswordForm.formState.isSubmitting} className="w-full">
                {newPasswordForm.formState.isSubmitting ? "Updating Password..." : "Set Password & Continue"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={handleBackToLogin}
                className="w-full text-muted-foreground"
              >
                <IconArrowLeft className="mr-2 size-4" />
                Back to Login
              </Button>
            </Field>
          </FieldGroup>
        </form>
      </div>
    )
  }

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <form onSubmit={loginForm.handleSubmit(onLoginSubmit)} noValidate>
        <FieldGroup>
          <div className="flex flex-col items-center gap-2 text-center">
            <a
              href="/"
              className="flex flex-col items-center gap-2 font-medium"
            >
              <div className="flex size-8 items-center justify-center rounded-md">
                <IconLayoutRows className="size-6" />
              </div>
              <span className="sr-only">WorkHub</span>
            </a>
            <h1 className="text-xl font-bold">Welcome to WorkHub</h1>
            {/* <FieldDescription>
              Don&apos;t have an account? <a href="/signup">Sign up</a>
            </FieldDescription> */}
          </div>
          <Field>
            <FieldLabel htmlFor="email">Email</FieldLabel>
            <Input
              id="email"
              type="email"
              placeholder="m@example.com"
              {...loginForm.register("email")}
            />
            {loginForm.formState.errors.email && (
              <FieldError>{loginForm.formState.errors.email.message}</FieldError>
            )}
          </Field>
          <Field>
            <FieldLabel htmlFor="password">Password</FieldLabel>
            <Input
              id="password"
              type="password"
              {...loginForm.register("password")}
            />
            {loginForm.formState.errors.password && (
              <FieldError>{loginForm.formState.errors.password.message}</FieldError>
            )}
          </Field>
          <Field>
            <Button type="submit" disabled={loginForm.formState.isSubmitting}>
              {loginForm.formState.isSubmitting ? "Logging in..." : "Login"}
            </Button>
          </Field>
        </FieldGroup>
      </form>
    </div>
  )
}

