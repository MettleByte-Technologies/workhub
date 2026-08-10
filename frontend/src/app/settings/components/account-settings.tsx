import { useForm, Controller } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { toast } from "sonner"
import axios from "axios"
import { IconLoader2, IconLock, IconShield } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Field, FieldGroup, FieldLabel, FieldError } from "@/components/ui/field"
import { changePassword } from "@/lib/auth"
import { changePasswordRequestSchema, type ChangePasswordRequest } from "@/features/auth/auth.schema"

const getErrorMessage = (error: unknown, fallback: string): string => {
  if (axios.isAxiosError(error) && error.response?.data?.error?.message) {
    return error.response.data.error.message
  }
  if (error instanceof Error) {
    return error.message
  }
  return fallback
}

export default function AccountSettings() {
  const {
    handleSubmit,
    control,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordRequest>({
    resolver: zodResolver(changePasswordRequestSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  })

  const onSubmit = async (data: ChangePasswordRequest) => {
    try {
      await changePassword(data)
      toast.success("Password changed successfully!")
      reset()
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to change password"))
    }
  }

  return (
    <div className="max-w-2xl mt-4">
      <div className="space-y-6 p-6 border border-border/60 rounded-lg bg-card/45">
        <div>
          <h3 className="text-base font-medium text-foreground flex items-center gap-2">
            <span>Change Password</span>
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Ensure your account is using a long, random password to stay secure.
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <FieldGroup className="space-y-4">
            <Field>
              <FieldLabel htmlFor="currentPassword" required>Current Password</FieldLabel>
              <Controller
                control={control}
                name="currentPassword"
                render={({ field }) => (
                  <Input
                    {...field}
                    id="currentPassword"
                    type="password"
                    error={!!errors.currentPassword}
                    placeholder="••••••••"
                  />
                )}
              />
              {errors.currentPassword && <FieldError>{errors.currentPassword.message}</FieldError>}
            </Field>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field>
                <FieldLabel htmlFor="newPassword" required>New Password</FieldLabel>
                <Controller
                  control={control}
                  name="newPassword"
                  render={({ field }) => (
                    <Input
                      {...field}
                      id="newPassword"
                      type="password"
                      error={!!errors.newPassword}
                      placeholder="••••••••"
                    />
                  )}
                />
                {errors.newPassword && <FieldError>{errors.newPassword.message}</FieldError>}
              </Field>

              <Field>
                <FieldLabel htmlFor="confirmPassword" required>Confirm New Password</FieldLabel>
                <Controller
                  control={control}
                  name="confirmPassword"
                  render={({ field }) => (
                    <Input
                      {...field}
                      id="confirmPassword"
                      type="password"
                      error={!!errors.confirmPassword}
                      placeholder="••••••••"
                    />
                  )}
                />
                {errors.confirmPassword && <FieldError>{errors.confirmPassword.message}</FieldError>}
              </Field>
            </div>
          </FieldGroup>

          <div className="flex justify-end pt-2 border-t border-border/40">
            <Button type="submit" disabled={isSubmitting} size="sm" className="gap-1.5 h-8">
              {isSubmitting ? (
                <IconLoader2 className="size-3.5 animate-spin" />
              ) : (
                <IconLock className="size-3.5" />
              )}
              <span>Update Password</span>
            </Button>
          </div>
        </form>
      </div>

      <div className="space-y-4 p-6 border border-border/60 rounded-lg bg-card/40 mt-6">
        <div>
          <h3 className="text-base font-medium text-foreground flex items-center gap-2">
            <IconShield className="size-4 text-primary shrink-0" />
            <span>Account Security Settings</span>
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Configure multi-factor authentication and security options.
          </p>
        </div>
        
        <div className="p-4 rounded-md bg-muted/40 border border-border/30 text-muted-foreground text-xs leading-relaxed">
          <span className="font-semibold text-foreground block mb-1">Feature Under Construction</span>
          Two-factor authentication (2FA), login history log, and device management settings will be available in a future version.
        </div>
      </div>
    </div>
  )
}
