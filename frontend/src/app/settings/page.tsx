import * as React from "react"
import { useForm, Controller } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { toast } from "sonner"
import axios from "axios"
import { format } from "date-fns"
import {
  IconCamera,
  IconUser,
  IconLoader2,
} from "@tabler/icons-react"
import { z } from "zod"

import { Button } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar"
import { Field, FieldLabel, FieldError } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { DatePicker } from "@/components/date-picker"
import { useNavigate, useLocation } from "react-router-dom"
import { updateEmployeeProfile, uploadFile } from "@/lib/employees"
import { useEmployeeProfile } from "@/features/employees/hooks/use-profile"
import { updateProfileRequestSchema, type UpdateProfileRequest } from "@/features/employees/employees.schema"
import AccountSettings from "./components/account-settings"
import WorkLogReminderSettings from "./components/work-log-reminder-settings"
import { useAuth } from "@/hooks/use-auth"
import { getCompany, updateCompany, type CompanyData } from "@/lib/auth"
import { updateCompanyRequestSchema, type UpdateCompanyRequest } from "@/features/auth/auth.schema"

const getErrorMessage = (error: unknown, fallback: string): string => {
  if (axios.isAxiosError(error) && error.response?.data?.error?.message) {
    return error.response.data.error.message
  }
  if (error instanceof Error) {
    return error.message
  }
  return fallback
}

const adminProfileSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  photoUrl: z.string().url("Invalid photo URL").or(z.literal("")).or(z.null()).optional(),
})

export default function SettingsPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const currentPath = location.pathname
  const auth = useAuth()
  const user = auth.status === "authenticated" ? auth.user : null
  const isAdmin = user?.role === "admin"
  const activeTab =
    currentPath === "/settings/account"
      ? "account"
      : currentPath === "/settings/reminders" && isAdmin
        ? "reminders"
        : "profile"

  const [profile, setProfile] = React.useState<any>(null)
  const [company, setCompany] = React.useState<CompanyData | null>(null)
  const [isLoading, setIsLoading] = React.useState(true)
  const [isUploadingPhoto, setIsUploadingPhoto] = React.useState(false)
  const [selectedPhoto, setSelectedPhoto] = React.useState<File | null>(null)
  const [previewPhoto, setPreviewPhoto] = React.useState<string | null>(null)
  const fileInputRef = React.useRef<HTMLInputElement>(null)

  // Profile Form (Admin/Employee personal details)
  const profileSchema = React.useMemo(
    () => (isAdmin ? adminProfileSchema : updateProfileRequestSchema),
    [isAdmin]
  )

  const {
    handleSubmit,
    control,
    reset,
    resetField,
    formState: { errors, isSubmitting, dirtyFields },
  } = useForm<UpdateProfileRequest>({
    resolver: zodResolver(profileSchema) as any,
    defaultValues: {
      firstName: "",
      lastName: "",
      dateOfBirth: "",
      phoneNumber: "",
      photoUrl: "",
      beneficiaryName: "",
      bankCustomerRefNo: "",
      bankAccountNo: "",
      ifscCode: "",
      beneficiaryEmail: "",
      beneficiaryMobile: "",
    },
  })

  // Company Form (Admin only)
  const {
    handleSubmit: handleCompanySubmit,
    control: companyControl,
    reset: resetCompany,
    formState: { errors: companyErrors, isSubmitting: isCompanySubmitting, isDirty: isCompanyDirty },
  } = useForm<UpdateCompanyRequest>({
    resolver: zodResolver(updateCompanyRequestSchema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      address: "",
    },
  })

  // ── Per-section dirty state ──
  const isPersonalDirty = !!(
    selectedPhoto !== null ||
    dirtyFields.firstName ||
    dirtyFields.lastName ||
    dirtyFields.photoUrl ||
    (!isAdmin && (dirtyFields.dateOfBirth || dirtyFields.phoneNumber))
  )
  const isBankDirty = !!(
    dirtyFields.bankAccountNo ||
    dirtyFields.ifscCode ||
    dirtyFields.bankCustomerRefNo
  )
  const isBeneficiaryDirty = !!(
    dirtyFields.beneficiaryName ||
    dirtyFields.beneficiaryEmail ||
    dirtyFields.beneficiaryMobile
  )

  const { data: profileData, isLoading: isProfileLoading, refetch: refetchProfile } = useEmployeeProfile()

  // We need to wait for both profile and company (if admin) to stop loading
  // so we still maintain a local loading state for the company part.
  const [isCompanyLoading, setIsCompanyLoading] = React.useState(isAdmin)

  React.useEffect(() => {
    if (profileData) {
      setProfile(profileData)
      // We will call reset in a separate effect below once buildProfileResetValues is defined,
      // or we can just rely on the existing onFormSubmit logic which also updates it.
    }
  }, [profileData])

  React.useEffect(() => {
    if (isAdmin) {
      setIsCompanyLoading(true)
      getCompany()
        .then((comp) => {
          setCompany(comp)
          resetCompany({
            name: comp.name || "",
            email: comp.email || "",
            phone: comp.phone || "",
            address: comp.address || "",
          })
        })
        .catch((error) => {
          console.error(error)
          toast.error(getErrorMessage(error, "Failed to load company data"))
        })
        .finally(() => setIsCompanyLoading(false))
    } else {
      setIsCompanyLoading(false)
    }
  }, [isAdmin, resetCompany])

  React.useEffect(() => {
    setIsLoading(isProfileLoading || isCompanyLoading)
  }, [isProfileLoading, isCompanyLoading])

  const handleTabChange = (value: string) => {
    if (value === "account") {
      navigate("/settings/account")
    } else if (value === "reminders") {
      navigate("/settings/reminders")
    } else {
      navigate("/settings")
    }
  }

  // ── Helper: build reset values from a profile object ──
  const buildProfileResetValues = React.useCallback((data: any) => {
    let dobStr = ""
    if (data.date_of_birth) {
      try {
        const dobDate = new Date(data.date_of_birth)
        if (!isNaN(dobDate.getTime())) {
          dobStr = dobDate.toISOString().split("T")[0]
        }
      } catch (e) {
        console.error("Failed to parse DOB", e)
      }
    }
    return {
      firstName: data.first_name || "",
      lastName: data.last_name || "",
      dateOfBirth: dobStr,
      phoneNumber: data.phone_number || "",
      photoUrl: data.photo_url || "",
      beneficiaryName: data.beneficiary_name || "",
      bankCustomerRefNo: data.bank_customer_ref_no || "",
      bankAccountNo: data.bank_account_no || "",
      ifscCode: data.ifsc_code || "",
      beneficiaryEmail: data.beneficiary_email || "",
      beneficiaryMobile: data.beneficiary_mobile || "",
    }
  }, [])

  React.useEffect(() => {
    if (profileData) {
      reset(buildProfileResetValues(profileData))
    }
  }, [profileData, reset, buildProfileResetValues])

  // ── Profile save (all sections share the same API call) ──
  const onFormSubmit = async (data: UpdateProfileRequest) => {
    try {
      setIsUploadingPhoto(true)

      const payload: any = {
        firstName: data.firstName,
        lastName: data.lastName,
        photoUrl: data.photoUrl || null, // Keep existing or null initially
      }
      
      if (!isAdmin) {
        payload.dateOfBirth = data.dateOfBirth || null
        payload.phoneNumber = data.phoneNumber || null
        payload.beneficiaryName = data.beneficiaryName || null
        payload.bankCustomerRefNo = data.bankCustomerRefNo || null
        payload.bankAccountNo = data.bankAccountNo || null
        payload.ifscCode = data.ifscCode || null
        payload.beneficiaryEmail = data.beneficiaryEmail || null
        payload.beneficiaryMobile = data.beneficiaryMobile || null
      }

      // Submit form first
      let updated = await updateEmployeeProfile(payload)

      // Upload file only if form succeeds
      if (selectedPhoto) {
        try {
          await uploadFile(selectedPhoto)
          setSelectedPhoto(null)
          setPreviewPhoto(null)
          // The upload API updates the backend DB photo URL automatically
          // Let's refetch the profile so we get the correct photoUrl
          const refetchRes = await refetchProfile()
          updated = refetchRes.data || updated
        } catch (uploadErr) {
          console.error(uploadErr)
          toast.error("Profile updated, but failed to upload photo to Telegram.")
        }
      }

      toast.success("Profile updated successfully!")
      setProfile(updated)
      reset(buildProfileResetValues(updated))
      auth.refreshProfile()
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to update profile"))
    } finally {
      setIsUploadingPhoto(false)
    }
  }

  // ── Company save ──
  const onCompanyFormSubmit = async (data: UpdateCompanyRequest) => {
    try {
      const updated = await updateCompany({
        name: data.name,
        email: data.email || null,
        phone: data.phone || null,
        address: data.address || null,
      })
      toast.success("Company details updated successfully!")
      setCompany(updated)
      resetCompany({
        name: updated.name || "",
        email: updated.email || "",
        phone: updated.phone || "",
        address: updated.address || "",
      })
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to update company details"))
    }
  }

  // ── Per-section cancel handlers (reset only that section's fields) ──
  const handlePersonalCancel = () => {
    resetField("firstName")
    resetField("lastName")
    resetField("photoUrl")
    setSelectedPhoto(null)
    setPreviewPhoto(null)
    if (!isAdmin) {
      resetField("dateOfBirth")
      resetField("phoneNumber")
    }
  }

  const handleBankCancel = () => {
    resetField("bankAccountNo")
    resetField("ifscCode")
    resetField("bankCustomerRefNo")
  }

  const handleBeneficiaryCancel = () => {
    resetField("beneficiaryName")
    resetField("beneficiaryEmail")
    resetField("beneficiaryMobile")
  }

  const handleCompanyCancel = () => {
    if (!company) return
    resetCompany({
      name: company.name || "",
      email: company.email || "",
      phone: company.phone || "",
      address: company.address || "",
    })
  }

  const handleAvatarClick = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click()
    }
  }

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setSelectedPhoto(file)
    setPreviewPhoto(URL.createObjectURL(file))
  }


  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center text-muted-foreground gap-2">
        <IconLoader2 className="animate-spin size-5" />
        <span>Loading settings...</span>
      </div>
    )
  }

  return (
    <div className="flex flex-1 flex-col">
      {/* Header Panel */}
      <div className="flex flex-col gap-1 px-4 lg:px-6 py-4 md:py-6">
        <h2 className="text-2xl font-bold tracking-tight text-foreground font-sans">Settings</h2>
        <p className="text-sm text-muted-foreground">
          Manage your personal profile, bank settings, and account preferences.
        </p>
      </div>

      {/* Tab Navigation */}
      <div className="px-4 lg:px-6 mb-4">
        <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
          <TabsList>
            <TabsTrigger value="profile">Profile</TabsTrigger>
            <TabsTrigger value="account">Account Settings</TabsTrigger>
            {isAdmin && <TabsTrigger value="reminders">Reminders</TabsTrigger>}
          </TabsList>
        </Tabs>
      </div>

      {/* Profile Content */}
      <div className="px-4 lg:px-6 pb-12 flex-1 relative">
        {activeTab === "profile" && profile && (
          <form onSubmit={handleSubmit(onFormSubmit)} noValidate>
            <div className="space-y-0">

              {/* ── Section: Personal ── */}
              <div className="flex flex-col md:flex-row items-start gap-8 py-8 border-b border-border/60">
                {/* Left — section header */}
                <div className="w-full md:w-[280px] shrink-0">
                  <h3 className="text-base font-semibold text-foreground">Personal</h3>
                  <p className="text-sm text-muted-foreground mt-1">
                    Edit your name and profile picture
                  </p>
                </div>

                {/* Right — fields */}
                <div className="flex-1 space-y-5">
                  {/* First name + Last name */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Field>
                      <FieldLabel htmlFor="firstName" required>First name</FieldLabel>
                      <Controller
                        control={control}
                        name="firstName"
                        render={({ field }) => (
                          <Input {...field} id="firstName" error={!!errors.firstName} placeholder="Jane" />
                        )}
                      />
                      {errors.firstName && <FieldError>{errors.firstName.message}</FieldError>}
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="lastName" required>Last name</FieldLabel>
                      <Controller
                        control={control}
                        name="lastName"
                        render={({ field }) => (
                          <Input {...field} id="lastName" error={!!errors.lastName} placeholder="Doe" />
                        )}
                      />
                      {errors.lastName && <FieldError>{errors.lastName.message}</FieldError>}
                    </Field>
                  </div>

                  {/* Email (auth-owned, always read-only) */}
                  <Field>
                    <FieldLabel htmlFor="email">Email</FieldLabel>
                    <Input
                      id="email"
                      value={user?.email || ""}
                      readOnly
                      className="bg-muted/40"
                    />
                  </Field>

                  {/* Employee-only editable fields */}
                  {!isAdmin && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <Controller
                        control={control}
                        name="dateOfBirth"
                        render={({ field }) => (
                          <DatePicker
                            id="dateOfBirth"
                            label="Date of birth"
                            placeholder="YYYY-MM-DD"
                            value={field.value}
                            onChange={(_date, dateStr) => field.onChange(dateStr)}
                            error={errors.dateOfBirth?.message}
                            maxDate={new Date()}
                          />
                        )}
                      />
                      <Field>
                        <FieldLabel htmlFor="phoneNumber" required>Phone number</FieldLabel>
                        <Controller
                          control={control}
                          name="phoneNumber"
                          render={({ field }) => (
                            <Input {...field} id="phoneNumber" error={!!errors.phoneNumber} placeholder="+91 98765 43210" />
                          )}
                        />
                        {errors.phoneNumber && <FieldError>{errors.phoneNumber.message}</FieldError>}
                      </Field>
                    </div>
                  )}

                  {/* Employee-only read-only fields */}
                  {!isAdmin && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <Field>
                        <FieldLabel htmlFor="designationDisplay">Designation</FieldLabel>
                        <Input
                          id="designationDisplay"
                          value={profile.designation || "—"}
                          readOnly
                          className="bg-muted/40"
                        />
                      </Field>
                      <Field>
                        <FieldLabel htmlFor="joiningDateDisplay">Joining date</FieldLabel>
                        <Input
                          id="joiningDateDisplay"
                          value={profile.joining_date ? format(new Date(profile.joining_date), "dd MMM yyyy") : "—"}
                          readOnly
                          className="bg-muted/40"
                        />
                      </Field>
                    </div>
                  )}

                  {/* Profile picture — avatar with hover upload */}
                  <div className="flex items-center gap-4 pt-1">
                    <div className="relative group">
                      <Avatar className="size-16 border border-border/80 cursor-pointer" onClick={handleAvatarClick}>
                        <Controller
                          control={control}
                          name="photoUrl"
                          render={({ field }) => (
                            <AvatarImage src={previewPhoto || field.value || undefined} alt={profile.first_name} className="object-cover" />
                          )}
                        />
                        <AvatarFallback className="bg-muted text-muted-foreground">
                          <IconUser className="size-8 stroke-1" />
                        </AvatarFallback>
                      </Avatar>
                      <div
                        onClick={handleAvatarClick}
                        className="absolute inset-0 size-16 rounded-full bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer text-white"
                      >
                        {isUploadingPhoto ? (
                          <IconLoader2 className="size-4 animate-spin" />
                        ) : (
                          <IconCamera className="size-4" />
                        )}
                      </div>
                    </div>
                    <div className="flex flex-col text-left">
                      <span className="text-sm font-medium text-foreground">Profile picture</span>
                      <span className="text-xs text-muted-foreground">JPG, PNG or GIF. Max 10MB.</span>
                    </div>
                    <input
                      type="file"
                      ref={fileInputRef}
                      className="hidden"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      disabled={isUploadingPhoto}
                    />
                  </div>

                  {/* Save / Cancel — visible only when Personal section is dirty */}
                  {isPersonalDirty && (
                    <div className="flex items-center justify-end gap-2 pt-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={handlePersonalCancel}
                        disabled={isSubmitting}
                      >
                        Cancel
                      </Button>
                      <Button
                        type="submit"
                        size="sm"
                        disabled={isSubmitting}
                      >
                        {isSubmitting ? <IconLoader2 className="size-3.5 animate-spin mr-1.5" /> : null}
                        Save
                      </Button>
                    </div>
                  )}
                </div>
              </div>

              {/* ── Section: Bank Account (Employee only) ── */}
              {!isAdmin && (
                <div className="flex flex-col md:flex-row items-start gap-8 py-8 border-b border-border/60">
                  {/* Left */}
                  <div className="w-full md:w-[280px] shrink-0">
                    <h3 className="text-base font-semibold text-foreground">Bank Account</h3>
                    <p className="text-sm text-muted-foreground mt-1">
                      Your primary bank configuration for payroll.
                    </p>
                  </div>

                  {/* Right */}
                  <div className="flex-1 space-y-5">
                    <Field>
                      <FieldLabel htmlFor="bankAccountNo" required>Bank account number</FieldLabel>
                      <Controller
                        control={control}
                        name="bankAccountNo"
                        render={({ field }) => (
                          <Input
                            {...field}
                            id="bankAccountNo"
                            maxLength={32}
                            error={!!errors.bankAccountNo}
                            placeholder="50100293029193"
                            className="font-mono tracking-wide"
                          />
                        )}
                      />
                      {errors.bankAccountNo && <FieldError>{errors.bankAccountNo.message}</FieldError>}
                    </Field>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <Field>
                        <FieldLabel htmlFor="ifscCode" required>IFSC code</FieldLabel>
                        <Controller
                          control={control}
                          name="ifscCode"
                          render={({ field }) => (
                            <Input
                              {...field}
                              id="ifscCode"
                              error={!!errors.ifscCode}
                              placeholder="HDFC0000123"
                              className="font-mono uppercase"
                              onChange={(e) => field.onChange(e.target.value.toUpperCase())}
                            />
                          )}
                        />
                        {errors.ifscCode && <FieldError>{errors.ifscCode.message}</FieldError>}
                      </Field>
                      <Field>
                        <FieldLabel htmlFor="bankCustomerRefNo" required>Bank customer ref no.</FieldLabel>
                        <Controller
                          control={control}
                          name="bankCustomerRefNo"
                          render={({ field }) => (
                            <Input {...field} id="bankCustomerRefNo" error={!!errors.bankCustomerRefNo} placeholder="12345678" className="font-mono" />
                          )}
                        />
                        {errors.bankCustomerRefNo && <FieldError>{errors.bankCustomerRefNo.message}</FieldError>}
                      </Field>
                    </div>

                    {/* Save / Cancel — visible only when Bank section is dirty */}
                    {isBankDirty && (
                      <div className="flex items-center justify-end gap-2 pt-2">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={handleBankCancel}
                          disabled={isSubmitting}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="submit"
                          size="sm"
                          disabled={isSubmitting}
                        >
                          {isSubmitting ? <IconLoader2 className="size-3.5 animate-spin mr-1.5" /> : null}
                          Save
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ── Section: Beneficiary (Employee only) ── */}
              {!isAdmin && (
                <div className="flex flex-col md:flex-row items-start gap-8 py-8 border-b border-border/60">
                  {/* Left */}
                  <div className="w-full md:w-[280px] shrink-0">
                    <h3 className="text-base font-semibold text-foreground">Beneficiary</h3>
                    <p className="text-sm text-muted-foreground mt-1">
                      Contact and verification info for the payout recipient.
                    </p>
                  </div>

                  {/* Right */}
                  <div className="flex-1 space-y-5">
                    <Field>
                      <FieldLabel htmlFor="beneficiaryName" required>Beneficiary name</FieldLabel>
                      <Controller
                        control={control}
                        name="beneficiaryName"
                        render={({ field }) => (
                          <Input {...field} id="beneficiaryName" error={!!errors.beneficiaryName} placeholder="Jane Doe Sr" />
                        )}
                      />
                      {errors.beneficiaryName && <FieldError>{errors.beneficiaryName.message}</FieldError>}
                    </Field>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <Field>
                        <FieldLabel htmlFor="beneficiaryEmail">Beneficiary email</FieldLabel>
                        <Controller
                          control={control}
                          name="beneficiaryEmail"
                          render={({ field }) => (
                            <Input
                              {...field}
                              id="beneficiaryEmail"
                              value={field.value ?? ""}
                              error={!!errors.beneficiaryEmail}
                              placeholder="jane@example.com"
                            />
                          )}
                        />
                        {errors.beneficiaryEmail && <FieldError>{errors.beneficiaryEmail.message}</FieldError>}
                      </Field>
                      <Field>
                        <FieldLabel htmlFor="beneficiaryMobile">Beneficiary mobile</FieldLabel>
                        <Controller
                          control={control}
                          name="beneficiaryMobile"
                          render={({ field }) => (
                            <Input
                              {...field}
                              id="beneficiaryMobile"
                              value={field.value ?? ""}
                              error={!!errors.beneficiaryMobile}
                              placeholder="9876543210"
                            />
                          )}
                        />
                        {errors.beneficiaryMobile && <FieldError>{errors.beneficiaryMobile.message}</FieldError>}
                      </Field>
                    </div>

                    {/* Save / Cancel — visible only when Beneficiary section is dirty */}
                    {isBeneficiaryDirty && (
                      <div className="flex items-center justify-end gap-2 pt-2">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={handleBeneficiaryCancel}
                          disabled={isSubmitting}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="submit"
                          size="sm"
                          disabled={isSubmitting}
                        >
                          {isSubmitting ? <IconLoader2 className="size-3.5 animate-spin mr-1.5" /> : null}
                          Save
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              )}

            </div>
          </form>
        )}

        {/* ── Section: Company (Admin only, separate form) ── */}
        {activeTab === "profile" && profile && isAdmin && company && (
          <form onSubmit={handleCompanySubmit(onCompanyFormSubmit)} noValidate>
            <div>
              <div className="flex flex-col md:flex-row items-start gap-8 py-8">
                {/* Left */}
                <div className="w-full md:w-[280px] shrink-0">
                  <h3 className="text-base font-semibold text-foreground">Company</h3>
                  <p className="text-sm text-muted-foreground mt-1">
                    Manage your corporate information and contact details.
                  </p>
                </div>

                {/* Right */}
                <div className="flex-1 space-y-5">
                  <Field>
                    <FieldLabel htmlFor="companyName" required>Company name</FieldLabel>
                    <Controller
                      control={companyControl}
                      name="name"
                      render={({ field }) => (
                        <Input {...field} id="companyName" error={!!companyErrors.name} placeholder="MettleByte Technologies" />
                      )}
                    />
                    {companyErrors.name && <FieldError>{companyErrors.name.message}</FieldError>}
                  </Field>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Field>
                      <FieldLabel htmlFor="companyEmail">Company email</FieldLabel>
                      <Controller
                        control={companyControl}
                        name="email"
                        render={({ field }) => (
                          <Input
                            {...field}
                            id="companyEmail"
                            value={field.value ?? ""}
                            error={!!companyErrors.email}
                            placeholder="contact@company.com"
                          />
                        )}
                      />
                      {companyErrors.email && <FieldError>{companyErrors.email.message}</FieldError>}
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="companyPhone">Company phone</FieldLabel>
                      <Controller
                        control={companyControl}
                        name="phone"
                        render={({ field }) => (
                          <Input
                            {...field}
                            id="companyPhone"
                            value={field.value ?? ""}
                            error={!!companyErrors.phone}
                            placeholder="+91 12345 67890"
                          />
                        )}
                      />
                      {companyErrors.phone && <FieldError>{companyErrors.phone.message}</FieldError>}
                    </Field>
                  </div>
                  <Field>
                    <FieldLabel htmlFor="companyAddress">Company address</FieldLabel>
                    <Controller
                      control={companyControl}
                      name="address"
                      render={({ field }) => (
                        <Input
                          {...field}
                          id="companyAddress"
                          value={field.value ?? ""}
                          error={!!companyErrors.address}
                          placeholder="123 tech park, Bengaluru"
                        />
                      )}
                    />
                    {companyErrors.address && <FieldError>{companyErrors.address.message}</FieldError>}
                  </Field>

                  {/* Save / Cancel — visible only when Company section is dirty */}
                  {isCompanyDirty && (
                    <div className="flex items-center justify-end gap-2 pt-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={handleCompanyCancel}
                        disabled={isCompanySubmitting}
                      >
                        Cancel
                      </Button>
                      <Button
                        type="submit"
                        size="sm"
                        disabled={isCompanySubmitting}
                      >
                        {isCompanySubmitting ? <IconLoader2 className="size-3.5 animate-spin mr-1.5" /> : null}
                        Save
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </form>
        )}

        {/* Account Settings */}
        {activeTab === "account" && <AccountSettings />}

        {/* Admin Reminders Settings */}
        {activeTab === "reminders" && isAdmin && <WorkLogReminderSettings />}
      </div>
    </div>
  )
}
