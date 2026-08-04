"use client"

import * as React from "react"

import { signup } from "@/lib/auth"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { IconLayoutRows } from "@tabler/icons-react"

export function SignupForm({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const [error, setError] = React.useState<string>()
  const [isSubmitting, setIsSubmitting] = React.useState(false)

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(undefined)

    const formData = new FormData(event.currentTarget)
    const password = String(formData.get("password") ?? "")
    const confirmPassword = String(formData.get("confirmPassword") ?? "")

    if (password !== confirmPassword) {
      setError("Passwords do not match")
      return
    }

    setIsSubmitting(true)

    try {
      await signup({
        companyName: String(formData.get("companyName") ?? ""),
        companyEmail: String(formData.get("companyEmail") ?? ""),
        companyPhone: String(formData.get("companyPhone") ?? ""),
        companyAddress: String(formData.get("companyAddress") ?? ""),
        adminName: String(formData.get("adminName") ?? ""),
        adminEmail: String(formData.get("adminEmail") ?? ""),
        password,
      })
      window.location.href = "/"
    } catch (error) {
      setError(error instanceof Error ? error.message : "Unable to create account")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <form onSubmit={handleSubmit}>
        <FieldGroup>
          <div className="flex flex-col items-center gap-2 text-center">
            <a href="/" className="flex flex-col items-center gap-2 font-medium">
              <div className="flex size-8 items-center justify-center rounded-md">
                <IconLayoutRows className="size-6" />
              </div>
              <span className="sr-only">WorkHub</span>
            </a>
            <h1 className="text-xl font-bold">Create your WorkHub account</h1>
            <FieldDescription>
              Already have an account? <a href="/login">Login</a>
            </FieldDescription>
          </div>
          {error && <FieldError>{error}</FieldError>}
          <FieldSet>
            <FieldLegend>Company Details</FieldLegend>
            <Field className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="companyName">Company Name</FieldLabel>
                <Input id="companyName" name="companyName" required />
              </Field>
              <Field>
                <FieldLabel htmlFor="companyEmail">Company Email</FieldLabel>
                <Input id="companyEmail" name="companyEmail" type="email" />
              </Field>
            </Field>
            <Field className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="companyPhone">Company Phone</FieldLabel>
                <Input id="companyPhone" name="companyPhone" type="tel" />
              </Field>
              <Field>
                <FieldLabel htmlFor="companyAddress">Company Address</FieldLabel>
                <Input id="companyAddress" name="companyAddress" />
              </Field>
            </Field>
          </FieldSet>
          <FieldSet>
            <FieldLegend>Admin User Details</FieldLegend>
            <Field className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="adminName">Admin Name</FieldLabel>
                <Input id="adminName" name="adminName" required />
              </Field>
              <Field>
                <FieldLabel htmlFor="adminEmail">Admin Email</FieldLabel>
                <Input id="adminEmail" name="adminEmail" type="email" required />
              </Field>
            </Field>
            <Field className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="password">Password</FieldLabel>
                <Input id="password" name="password" type="password" required />
              </Field>
              <Field>
                <FieldLabel htmlFor="confirmPassword">Confirm Password</FieldLabel>
                <Input
                  id="confirmPassword"
                  name="confirmPassword"
                  type="password"
                  required
                />
              </Field>
            </Field>
          </FieldSet>
          <Field>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Creating account..." : "Create Account"}
            </Button>
          </Field>
        </FieldGroup>
      </form>
    </div>
  )
}
