"use client"

import * as React from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useNavigate } from "react-router-dom"
import { toast } from "sonner"

import { signup } from "@/lib/auth"
import { getApiErrorMessage } from "@/lib/api-error"
import { cn } from "@/lib/utils"
import { signupFormSchema, type SignupFormInput } from "@/features/auth/auth.schema"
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
  const navigate = useNavigate()
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignupFormInput>({
    resolver: zodResolver(signupFormSchema),
    defaultValues: {
      companyName: "",
      companyEmail: "",
      companyPhone: "",
      companyAddress: "",
      adminFirstName: "",
      adminLastName: "",
      adminEmail: "",
      password: "",
      confirmPassword: "",
    },
  })

  async function onSubmit(data: SignupFormInput) {
    try {
      await signup({
        companyName: data.companyName,
        companyEmail: data.companyEmail || undefined,
        companyPhone: data.companyPhone || undefined,
        companyAddress: data.companyAddress || undefined,
        adminFirstName: data.adminFirstName,
        adminLastName: data.adminLastName,
        adminEmail: data.adminEmail,
        password: data.password,
      })
      toast.success("Account created successfully!")
      navigate("/", { replace: true })
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Unable to create account"))
    }
  }

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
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
          <FieldSet>
            <FieldLegend>Company Details</FieldLegend>
            <Field className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="companyName">Company Name</FieldLabel>
                <Input id="companyName" {...register("companyName")} />
                {errors.companyName && <FieldError>{errors.companyName.message}</FieldError>}
              </Field>
              <Field>
                <FieldLabel htmlFor="companyEmail">Company Email</FieldLabel>
                <Input id="companyEmail" type="email" {...register("companyEmail")} />
                {errors.companyEmail && <FieldError>{errors.companyEmail.message}</FieldError>}
              </Field>
            </Field>
            <Field className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="companyPhone">Company Phone</FieldLabel>
                <Input id="companyPhone" type="tel" {...register("companyPhone")} />
                {errors.companyPhone && <FieldError>{errors.companyPhone.message}</FieldError>}
              </Field>
              <Field>
                <FieldLabel htmlFor="companyAddress">Company Address</FieldLabel>
                <Input id="companyAddress" {...register("companyAddress")} />
                {errors.companyAddress && <FieldError>{errors.companyAddress.message}</FieldError>}
              </Field>
            </Field>
          </FieldSet>
          <FieldSet>
            <FieldLegend>Admin User Details</FieldLegend>
            <Field className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="adminFirstName">First Name</FieldLabel>
                <Input id="adminFirstName" {...register("adminFirstName")} />
                {errors.adminFirstName && <FieldError>{errors.adminFirstName.message}</FieldError>}
              </Field>
              <Field>
                <FieldLabel htmlFor="adminLastName">Last Name</FieldLabel>
                <Input id="adminLastName" {...register("adminLastName")} />
                {errors.adminLastName && <FieldError>{errors.adminLastName.message}</FieldError>}
              </Field>
            </Field>
            <Field className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="adminEmail">Admin Email</FieldLabel>
                <Input id="adminEmail" type="email" {...register("adminEmail")} />
                {errors.adminEmail && <FieldError>{errors.adminEmail.message}</FieldError>}
              </Field>
            </Field>
            <Field className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="password">Password</FieldLabel>
                <Input id="password" type="password" {...register("password")} />
                {errors.password && <FieldError>{errors.password.message}</FieldError>}
              </Field>
              <Field>
                <FieldLabel htmlFor="confirmPassword">Confirm Password</FieldLabel>
                <Input id="confirmPassword" type="password" {...register("confirmPassword")} />
                {errors.confirmPassword && <FieldError>{errors.confirmPassword.message}</FieldError>}
              </Field>
            </Field>
          </FieldSet>
          <Field>
            {/* <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Creating account..." : "Create Account"}
            </Button> */}
          </Field>
        </FieldGroup>
      </form>
    </div>
  )
}
