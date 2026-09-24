import * as React from "react"
import { useForm, Controller } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { toast } from "sonner"
import { getStoredUser, setStoredUser } from "@/lib/auth-storage"
import { getApiErrorMessage } from "@/lib/api-error"
import { completeOnboarding, uploadFile } from "@/lib/employees"
import { useAuth } from "@/hooks/use-auth"
import { completeOnboardingSchema, type CompleteOnboardingInput } from "@/features/employees/employees.schema"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { DatePicker } from "@/components/date-picker"
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldDescription,
  FieldError,
  FieldSet,
} from "@/components/ui/field"
import { IconInnerShadowTop } from "@tabler/icons-react"

export default function OnboardingPage() {
  const auth = useAuth()
  const profile = auth.profile
  const isLoading = auth.isLoadingProfile
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null)

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<CompleteOnboardingInput>({
    resolver: zodResolver(completeOnboardingSchema),
  })

  const maxDob = React.useMemo(() => {
    const d = new Date()
    d.setFullYear(d.getFullYear() - 18)
    return d
  }, [])

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (file) {
      setSelectedFile(file)
      const objectUrl = URL.createObjectURL(file)
      setPreviewUrl(objectUrl)
    }
  }

  const onSubmit = async (data: CompleteOnboardingInput) => {
    if (!profile) {
      toast.error("Employee profile data is not loaded.")
      return
    }

    try {
      await completeOnboarding({
        employeeId: profile.employeeId || "",
        bankAccountNo: data.bankAccountNo,
        ifscCode: data.ifscCode,
        bankCustomerRefNo: data.bankCustomerRefNo,
        dateOfBirth: data.dateOfBirth,
        phoneNumber: data.phoneNumber,
        photoUrl: undefined, // Upload handles this independently now
        beneficiaryName: data.beneficiaryName,
        beneficiaryEmail: data.beneficiaryEmail,
        beneficiaryMobile: data.beneficiaryMobile,
      })

      if (selectedFile) {
        try {
          await uploadFile(selectedFile)
        } catch (uploadErr) {
          console.error("Photo upload failed:", uploadErr)
          toast.error("Profile activated, but failed to upload photo.")
        }
      }

      // Update onboarding status in memory session
      const user = getStoredUser()
      if (user) {
        user.onboardingCompleted = true
        setStoredUser(user)
      }

      await auth.refreshProfile()

      toast.success("Profile activation completed successfully!")
      window.location.replace("/")
    } catch (err) {
      console.error(err)
      toast.error(getApiErrorMessage(err, "Failed to activate onboarding profile."))
    }
  }

  if (isLoading) {
    return (
      <main className="flex min-h-svh items-center justify-center bg-background p-6">
        <p className="text-muted-foreground text-sm">Loading onboarding details...</p>
      </main>
    )
  }

  return (
    <main className="flex min-h-svh items-center justify-center bg-background p-6">
      <div className="w-full max-w-xl">
        <div className="flex flex-col gap-6">
          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <FieldGroup>
              <div className="flex flex-col items-center gap-2 text-center">
                <div className="flex size-8 items-center justify-center rounded-md">
                  <IconInnerShadowTop className="size-6" />
                </div>
                <h1 className="text-xl font-bold">Complete Your Onboarding</h1>
                <FieldDescription>
                  Welcome {profile?.firstName}! Please enter your banking details and personal information to activate your account.
                </FieldDescription>
              </div>

              <FieldSet>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field>
                    <FieldLabel htmlFor="phoneNumber">Phone Number</FieldLabel>
                    <Input
                      id="phoneNumber"
                      type="tel"
                      placeholder="9876543210"
                      maxLength={10}
                      {...register("phoneNumber")}
                    />
                    {errors.phoneNumber && <FieldError>{errors.phoneNumber.message}</FieldError>}
                  </Field>
                  <Controller
                    control={control}
                    name="dateOfBirth"
                    render={({ field }) => (
                      <DatePicker
                        id="dateOfBirth"
                        label="Date of Birth"
                        placeholder="Select date of birth"
                        value={field.value}
                        onChange={(_date, dateStr) => field.onChange(dateStr)}
                        error={errors.dateOfBirth?.message}
                        required
                        maxDate={maxDob}
                      />
                    )}
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field>
                    <FieldLabel htmlFor="beneficiaryName">Beneficiary Name</FieldLabel>
                    <Input
                      id="beneficiaryName"
                      placeholder="Enter beneficiary name"
                      maxLength={500}
                      {...register("beneficiaryName")}
                    />
                    {errors.beneficiaryName && <FieldError>{errors.beneficiaryName.message}</FieldError>}
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="bankCustomerRefNo">Bank Customer Ref No</FieldLabel>
                    <Input
                      id="bankCustomerRefNo"
                      placeholder="REF123456"
                      {...register("bankCustomerRefNo")}
                    />
                    {errors.bankCustomerRefNo && <FieldError>{errors.bankCustomerRefNo.message}</FieldError>}
                  </Field>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field>
                    <FieldLabel htmlFor="bankAccountNo">Bank Account Number</FieldLabel>
                    <Input
                      id="bankAccountNo"
                      placeholder="1234567890"
                      maxLength={32}
                      {...register("bankAccountNo")}
                    />
                    {errors.bankAccountNo && <FieldError>{errors.bankAccountNo.message}</FieldError>}
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="confirmBankAccountNo">Confirm Bank Account Number</FieldLabel>
                    <Input
                      id="confirmBankAccountNo"
                      placeholder="1234567890"
                      maxLength={32}
                      {...register("confirmBankAccountNo")}
                    />
                    {errors.confirmBankAccountNo && <FieldError>{errors.confirmBankAccountNo.message}</FieldError>}
                  </Field>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field>
                    <FieldLabel htmlFor="ifscCode">IFSC Code / Routing Number</FieldLabel>
                    <Input
                      id="ifscCode"
                      placeholder="ICIC0000011"
                      maxLength={11}
                      {...register("ifscCode")}
                    />
                    {errors.ifscCode && <FieldError>{errors.ifscCode.message}</FieldError>}
                  </Field>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field>
                    <FieldLabel htmlFor="beneficiaryEmail">Beneficiary Email ID</FieldLabel>
                    <Input
                      id="beneficiaryEmail"
                      type="email"
                      placeholder="john.doe@example.com"
                      maxLength={500}
                      {...register("beneficiaryEmail")}
                    />
                    {errors.beneficiaryEmail && <FieldError>{errors.beneficiaryEmail.message}</FieldError>}
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="beneficiaryMobile">Beneficiary Mobile Number</FieldLabel>
                    <Input
                      id="beneficiaryMobile"
                      type="tel"
                      placeholder="9876543210"
                      maxLength={10}
                      {...register("beneficiaryMobile")}
                    />
                    {errors.beneficiaryMobile && <FieldError>{errors.beneficiaryMobile.message}</FieldError>}
                  </Field>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field>
                    <FieldLabel htmlFor="photo">Profile Photo</FieldLabel>
                    <Input
                      id="photo"
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                      className="cursor-pointer"
                    />
                  </Field>
                </div>
                {previewUrl && (
                  <div className="flex flex-col items-center gap-2 mt-2">
                    <span className="text-xs text-muted-foreground">Photo Preview</span>
                    <img
                      src={previewUrl}
                      alt="Preview"
                      className="size-20 rounded-full object-cover border"
                    />
                  </div>
                )}
              </FieldSet>

              <Field>
                <Button type="submit" disabled={isSubmitting} className="w-full">
                  {isSubmitting ? "Submitting..." : "Complete Onboarding"}
                </Button>
              </Field>
            </FieldGroup>
          </form>
        </div>
      </div>
    </main>
  )
}
