import * as React from "react"
import { useForm, Controller } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { toast } from "sonner"
import axios from "axios"
import { format, parseISO } from "date-fns"
import {
  IconCamera,
  IconEdit,
  IconCheck,
  IconX,
  IconUser,
  IconLoader2,
} from "@tabler/icons-react"
import { z } from "zod"

import { Button } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar"
import { Field, FieldLabel, FieldError } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { DatePicker } from "@/components/date-picker"
import { useNavigate, useLocation } from "react-router-dom"
import { getEmployeeProfile, updateEmployeeProfile, uploadFile } from "@/lib/employees"
import { updateProfileRequestSchema, type UpdateProfileRequest } from "@/features/employees/employees.schema"
import AccountSettings from "./components/account-settings"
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
  const activeTab = currentPath === "/settings/account" ? "account" : "profile"

  const auth = useAuth()
  const user = auth.status === "authenticated" ? auth.user : null
  const isAdmin = user?.role === "admin"

  const [profile, setProfile] = React.useState<any>(null)
  const [company, setCompany] = React.useState<CompanyData | null>(null)
  const [isLoading, setIsLoading] = React.useState(true)
  const [isEditMode, setIsEditMode] = React.useState(false)
  const [isCompanyEditMode, setIsCompanyEditMode] = React.useState(false)
  const [isUploadingPhoto, setIsUploadingPhoto] = React.useState(false)
  const fileInputRef = React.useRef<HTMLInputElement>(null)

  // Profile Form (Admin/Employee personal details)
  const profileSchema = React.useMemo(
    () => (isAdmin ? adminProfileSchema : updateProfileRequestSchema),
    [isAdmin]
  )

  const {
    handleSubmit,
    control,
    setValue,
    reset,
    formState: { errors, isSubmitting },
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
    formState: { errors: companyErrors, isSubmitting: isCompanySubmitting },
  } = useForm<UpdateCompanyRequest>({
    resolver: zodResolver(updateCompanyRequestSchema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      address: "",
    },
  })

  const fetchProfile = React.useCallback(async () => {
    setIsLoading(true)
    try {
      const data = await getEmployeeProfile()
      setProfile(data)
      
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

      reset({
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
      })

      if (isAdmin) {
        const comp = await getCompany()
        setCompany(comp)
        resetCompany({
          name: comp.name || "",
          email: comp.email || "",
          phone: comp.phone || "",
          address: comp.address || "",
        })
      }
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to load settings data"))
    } finally {
      setIsLoading(false)
    }
  }, [reset, resetCompany, isAdmin])

  React.useEffect(() => {
    fetchProfile()
  }, [fetchProfile])

  const handleTabChange = (value: string) => {
    if (value === "account") {
      navigate("/settings/account")
    } else {
      navigate("/settings")
    }
  }

  const onFormSubmit = async (data: UpdateProfileRequest) => {
    try {
      const payload: any = {
        firstName: data.firstName,
        lastName: data.lastName,
        photoUrl: data.photoUrl || null,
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

      const updated = await updateEmployeeProfile(payload)
      toast.success("Profile updated successfully!")
      setProfile(updated)
      setIsEditMode(false)
      auth.refreshProfile()
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to update profile"))
    }
  }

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
      setIsCompanyEditMode(false)
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to update company details"))
    }
  }

  const handleCancel = () => {
    if (!profile) return
    let dobStr = ""
    if (profile.date_of_birth) {
      try {
        const dobDate = new Date(profile.date_of_birth)
        if (!isNaN(dobDate.getTime())) {
          dobStr = dobDate.toISOString().split("T")[0]
        }
      } catch (e) {
        console.error("Failed to parse DOB", e)
      }
    }

    reset({
      firstName: profile.first_name || "",
      lastName: profile.last_name || "",
      dateOfBirth: dobStr,
      phoneNumber: profile.phone_number || "",
      photoUrl: profile.photo_url || "",
      beneficiaryName: profile.beneficiary_name || "",
      bankCustomerRefNo: profile.bank_customer_ref_no || "",
      bankAccountNo: profile.bank_account_no || "",
      ifscCode: profile.ifsc_code || "",
      beneficiaryEmail: profile.beneficiary_email || "",
      beneficiaryMobile: profile.beneficiary_mobile || "",
    })
    setIsEditMode(false)
  }

  const handleCompanyCancel = () => {
    if (!company) return
    resetCompany({
      name: company.name || "",
      email: company.email || "",
      phone: company.phone || "",
      address: company.address || "",
    })
    setIsCompanyEditMode(false)
  }

  const handleAvatarClick = () => {
    if (isEditMode && fileInputRef.current) {
      fileInputRef.current.click()
    }
  }

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setIsUploadingPhoto(true)
    try {
      const fileUrl = await uploadFile(file)
      setValue("photoUrl", fileUrl)
      toast.success("Photo uploaded successfully!")
    } catch (error) {
      console.error(error)
      toast.error(getErrorMessage(error, "Failed to upload photo"))
    } finally {
      setIsUploadingPhoto(false)
    }
  }

  const formatDateDisplay = (dateStr: string | null | undefined): string => {
    if (!dateStr) return "—"
    try {
      const d = parseISO(dateStr)
      if (!isNaN(d.getTime())) {
        return format(d, "dd MMM yyyy")
      }
    } catch (e) {}
    return dateStr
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
            <TabsTrigger value="profile">Profile & Account</TabsTrigger>
            <TabsTrigger value="account">Account Settings</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Profile Content */}
      <div className="px-4 lg:px-6 pb-12 flex-1 relative">
        {activeTab === "profile" && profile && (
          <div className="max-w-4xl space-y-12">
            
            {/* Form 1: Profile Details */}
            <form onSubmit={handleSubmit(onFormSubmit)} noValidate>
              {/* Sticky Actions Bar */}
              <div className="sticky top-0 z-20 bg-background/95 backdrop-blur-md py-4 border-b border-border/40 flex items-center justify-between mb-6 gap-4">
                <div>
                  <h3 className="text-base font-medium text-foreground">
                    {isAdmin ? "Admin Details" : "Personal Information"}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {isAdmin ? "Update your personal account details." : "Update your personal, bank, and beneficiary details."}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {!isEditMode ? (
                    <Button
                      type="button"
                      onClick={() => setIsEditMode(true)}
                      size="sm"
                      className="h-8 gap-1.5"
                    >
                      <IconEdit className="size-3.5" />
                      <span>Edit Profile</span>
                    </Button>
                  ) : (
                    <>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleCancel}
                        disabled={isSubmitting}
                        className="h-8 gap-1.5"
                      >
                        <IconX className="size-3.5" />
                        <span>Cancel</span>
                      </Button>
                      <Button
                        type="submit"
                        size="sm"
                        disabled={isSubmitting}
                        className="h-8 gap-1.5"
                      >
                        {isSubmitting ? (
                          <IconLoader2 className="size-3.5 animate-spin" />
                        ) : (
                          <IconCheck className="size-3.5" />
                        )}
                        <span>Save Changes</span>
                      </Button>
                    </>
                  )}
                </div>
              </div>

              <div className="space-y-6">
                {/* Profile Photo Element */}
                <div className="flex items-center gap-4 py-1">
                  <div className="relative group">
                    <Avatar
                      className={`size-20 border border-border/80 transition-colors ${
                        isEditMode ? "cursor-pointer" : ""
                      }`}
                      onClick={handleAvatarClick}
                    >
                      <Controller
                        control={control}
                        name="photoUrl"
                        render={({ field }) => (
                          <AvatarImage src={field.value || undefined} alt={profile.first_name} className="object-cover" />
                        )}
                      />
                      <AvatarFallback className="bg-muted text-muted-foreground">
                        <IconUser className="size-10 stroke-1" />
                      </AvatarFallback>
                    </Avatar>

                    {isEditMode && (
                      <div
                        onClick={handleAvatarClick}
                        className="absolute inset-0 size-20 rounded-full bg-black/60 flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer text-white"
                      >
                        {isUploadingPhoto ? (
                          <IconLoader2 className="size-4 animate-spin" />
                        ) : (
                          <IconCamera className="size-4" />
                        )}
                      </div>
                    )}
                  </div>
                  {isEditMode ? (
                    <div className="flex flex-col gap-1 text-left">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleAvatarClick}
                        disabled={isUploadingPhoto}
                        className="h-7 text-xs"
                      >
                        Upload Photo
                      </Button>
                      <span className="text-[10px] text-muted-foreground">JPG, PNG or GIF. Max 10MB.</span>
                    </div>
                  ) : (
                    <div className="flex flex-col text-left">
                      <span className="text-sm font-medium text-foreground">Profile Picture</span>
                      <span className="text-xs text-muted-foreground">Used across the organization system</span>
                    </div>
                  )}
                  <input
                    type="file"
                    ref={fileInputRef}
                    className="hidden"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    disabled={isUploadingPhoto}
                  />
                </div>

                {isEditMode ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Field>
                      <FieldLabel htmlFor="firstName" required>First Name</FieldLabel>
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
                      <FieldLabel htmlFor="lastName" required>Last Name</FieldLabel>
                      <Controller
                        control={control}
                        name="lastName"
                        render={({ field }) => (
                          <Input {...field} id="lastName" error={!!errors.lastName} placeholder="Doe" />
                        )}
                      />
                      {errors.lastName && <FieldError>{errors.lastName.message}</FieldError>}
                    </Field>

                    {!isAdmin && (
                      <>
                        <Controller
                          control={control}
                          name="dateOfBirth"
                          render={({ field }) => (
                            <DatePicker
                              id="dateOfBirth"
                              label="Date of Birth"
                              placeholder="YYYY-MM-DD"
                              value={field.value}
                              onChange={(_date, dateStr) => field.onChange(dateStr)}
                              error={errors.dateOfBirth?.message}
                              maxDate={new Date()}
                            />
                          )}
                        />

                        <Field>
                          <FieldLabel htmlFor="phoneNumber" required>Phone Number</FieldLabel>
                          <Controller
                            control={control}
                            name="phoneNumber"
                            render={({ field }) => (
                              <Input {...field} id="phoneNumber" error={!!errors.phoneNumber} placeholder="+91 98765 43210" />
                            )}
                          />
                          {errors.phoneNumber && <FieldError>{errors.phoneNumber.message}</FieldError>}
                        </Field>
                      </>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-y-4 gap-x-6 text-sm">
                    <div className="flex flex-col gap-1 py-1 border-b border-border/20">
                      <span className="text-[11px] text-muted-foreground uppercase tracking-wider">First Name</span>
                      <span className="text-foreground font-normal">{profile.first_name || "—"}</span>
                    </div>
                    <div className="flex flex-col gap-1 py-1 border-b border-border/20">
                      <span className="text-[11px] text-muted-foreground uppercase tracking-wider">Last Name</span>
                      <span className="text-foreground font-normal">{profile.last_name || "—"}</span>
                    </div>
                    
                    {!isAdmin && (
                      <>
                        <div className="flex flex-col gap-1 py-1 border-b border-border/20">
                          <span className="text-[11px] text-muted-foreground uppercase tracking-wider">Date of Birth</span>
                          <span className="text-foreground font-normal">
                            {formatDateDisplay(profile.date_of_birth)}
                          </span>
                        </div>
                        <div className="flex flex-col gap-1 py-1 border-b border-border/20">
                          <span className="text-[11px] text-muted-foreground uppercase tracking-wider">Phone Number</span>
                          <span className="text-foreground font-normal">{profile.phone_number || "—"}</span>
                        </div>
                        <div className="flex flex-col gap-1 py-1 border-b border-border/20">
                          <span className="text-[11px] text-muted-foreground uppercase tracking-wider">Designation</span>
                          <span className="text-foreground font-normal">{profile.designation || "—"}</span>
                        </div>
                        <div className="flex flex-col gap-1 py-1 border-b border-border/20">
                          <span className="text-[11px] text-muted-foreground uppercase tracking-wider">Joining Date</span>
                          <span className="text-foreground font-normal">
                            {profile.joining_date ? format(new Date(profile.joining_date), "dd MMM yyyy") : "—"}
                          </span>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>

              {!isAdmin && (
                <>
                  <Separator className="my-6 border-border/40" />

                  {/* Employee Bank Account Details Section */}
                  <div className="space-y-6">
                    <div>
                      <h4 className="text-base font-medium text-foreground">Bank Account Details</h4>
                      <p className="text-xs text-muted-foreground mt-0.5">Your primary bank configuration settings for payroll.</p>
                    </div>

                    {isEditMode ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <Field className="md:col-span-2">
                          <FieldLabel htmlFor="bankAccountNo" required>Bank Account Number</FieldLabel>
                          <Controller
                            control={control}
                            name="bankAccountNo"
                            render={({ field }) => (
                              <Input {...field} id="bankAccountNo" error={!!errors.bankAccountNo} placeholder="50100293029193" />
                            )}
                          />
                          {errors.bankAccountNo && <FieldError>{errors.bankAccountNo.message}</FieldError>}
                        </Field>

                        <Field>
                          <FieldLabel htmlFor="ifscCode" required>IFSC Code</FieldLabel>
                          <Controller
                            control={control}
                            name="ifscCode"
                            render={({ field }) => (
                              <Input
                                {...field}
                                id="ifscCode"
                                error={!!errors.ifscCode}
                                placeholder="HDFC0000123"
                                className="uppercase"
                                onChange={(e) => field.onChange(e.target.value.toUpperCase())}
                              />
                            )}
                          />
                          {errors.ifscCode && <FieldError>{errors.ifscCode.message}</FieldError>}
                        </Field>

                        <Field>
                          <FieldLabel htmlFor="bankCustomerRefNo" required>Bank Customer Reference Number</FieldLabel>
                          <Controller
                            control={control}
                            name="bankCustomerRefNo"
                            render={({ field }) => (
                              <Input {...field} id="bankCustomerRefNo" error={!!errors.bankCustomerRefNo} placeholder="12345678" />
                            )}
                          />
                          {errors.bankCustomerRefNo && <FieldError>{errors.bankCustomerRefNo.message}</FieldError>}
                        </Field>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-y-4 gap-x-6 text-sm">
                        <div className="flex flex-col gap-1 py-1 border-b border-border/20 md:col-span-2">
                          <span className="text-[11px] text-muted-foreground uppercase tracking-wider">Bank Account Number</span>
                          <span className="text-foreground font-normal font-mono tracking-wide">{profile.bank_account_no || "—"}</span>
                        </div>
                        <div className="flex flex-col gap-1 py-1 border-b border-border/20">
                          <span className="text-[11px] text-muted-foreground uppercase tracking-wider">IFSC Code</span>
                          <span className="text-foreground font-normal font-mono">{profile.ifsc_code || "—"}</span>
                        </div>
                        <div className="flex flex-col gap-1 py-1 border-b border-border/20">
                          <span className="text-[11px] text-muted-foreground uppercase tracking-wider">Bank Customer Reference Number</span>
                          <span className="text-foreground font-normal font-mono">{profile.bank_customer_ref_no || "—"}</span>
                        </div>
                      </div>
                    )}
                  </div>

                  <Separator className="my-6 border-border/40" />

                  {/* Employee Beneficiary Details Section */}
                  <div className="space-y-6">
                    <div>
                      <h4 className="text-base font-medium text-foreground">Beneficiary Details</h4>
                      <p className="text-xs text-muted-foreground mt-0.5">Contact and verification info for the payout recipient.</p>
                    </div>

                    {isEditMode ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <Field className="md:col-span-2">
                          <FieldLabel htmlFor="beneficiaryName" required>Beneficiary Name</FieldLabel>
                          <Controller
                            control={control}
                            name="beneficiaryName"
                            render={({ field }) => (
                              <Input {...field} id="beneficiaryName" error={!!errors.beneficiaryName} placeholder="Jane Doe Sr" />
                            )}
                          />
                          {errors.beneficiaryName && <FieldError>{errors.beneficiaryName.message}</FieldError>}
                        </Field>

                        <Field>
                          <FieldLabel htmlFor="beneficiaryEmail">Beneficiary Email ID</FieldLabel>
                          <Controller
                            control={control}
                            name="beneficiaryEmail"
                            render={({ field }) => (
                              <Input
                                {...field}
                                id="beneficiaryEmail"
                                value={field.value ?? ""}
                                error={!!errors.beneficiaryEmail}
                                placeholder="jane.beneficiary@example.com"
                              />
                            )}
                          />
                          {errors.beneficiaryEmail && <FieldError>{errors.beneficiaryEmail.message}</FieldError>}
                        </Field>

                        <Field>
                          <FieldLabel htmlFor="beneficiaryMobile">Beneficiary Mobile Number</FieldLabel>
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
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-y-4 gap-x-6 text-sm">
                        <div className="flex flex-col gap-1 py-1 border-b border-border/20 md:col-span-2">
                          <span className="text-[11px] text-muted-foreground uppercase tracking-wider">Beneficiary Name</span>
                          <span className="text-foreground font-normal">{profile.beneficiary_name || "—"}</span>
                        </div>
                        <div className="flex flex-col gap-1 py-1 border-b border-border/20">
                          <span className="text-[11px] text-muted-foreground uppercase tracking-wider">Beneficiary Email ID</span>
                          <span className="text-foreground font-normal">{profile.beneficiary_email || "—"}</span>
                        </div>
                        <div className="flex flex-col gap-1 py-1 border-b border-border/20">
                          <span className="text-[11px] text-muted-foreground uppercase tracking-wider">Beneficiary Mobile Number</span>
                          <span className="text-foreground font-normal">{profile.beneficiary_mobile || "—"}</span>
                        </div>
                      </div>
                    )}
                  </div>
                </>
              )}
            </form>

            {/* Form 2: Company Details (Admin only) */}
            {isAdmin && company && (
              <form onSubmit={handleCompanySubmit(onCompanyFormSubmit)} noValidate className="pt-8 border-t border-border/60">
                {/* Company Actions Bar */}
                <div className="flex items-center justify-between mb-6 gap-4">
                  <div>
                    <h3 className="text-base font-medium text-foreground flex items-center gap-2">
                      <span>Company Details</span>
                    </h3>
                    <p className="text-xs text-muted-foreground mt-0.5">Manage your corporate information and contact details.</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {!isCompanyEditMode ? (
                      <Button
                        type="button"
                        onClick={() => setIsCompanyEditMode(true)}
                        size="sm"
                        className="h-8 gap-1.5"
                      >
                        <IconEdit className="size-3.5" />
                        <span>Edit Company</span>
                      </Button>
                    ) : (
                      <>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={handleCompanyCancel}
                          disabled={isCompanySubmitting}
                          className="h-8 gap-1.5"
                        >
                          <IconX className="size-3.5" />
                          <span>Cancel</span>
                        </Button>
                        <Button
                          type="submit"
                          size="sm"
                          disabled={isCompanySubmitting}
                          className="h-8 gap-1.5"
                        >
                          {isCompanySubmitting ? (
                            <IconLoader2 className="size-3.5 animate-spin" />
                          ) : (
                            <IconCheck className="size-3.5" />
                          )}
                          <span>Save Changes</span>
                        </Button>
                      </>
                    )}
                  </div>
                </div>

                <div className="space-y-6">
                  {isCompanyEditMode ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <Field className="md:col-span-2">
                        <FieldLabel htmlFor="companyName" required>Company Name</FieldLabel>
                        <Controller
                          control={companyControl}
                          name="name"
                          render={({ field }) => (
                            <Input {...field} id="companyName" error={!!companyErrors.name} placeholder="MettleByte Technologies" />
                          )}
                        />
                        {companyErrors.name && <FieldError>{companyErrors.name.message}</FieldError>}
                      </Field>

                      <Field>
                        <FieldLabel htmlFor="companyEmail">Company Email ID</FieldLabel>
                        <Controller
                          control={companyControl}
                          name="email"
                          render={({ field }) => (
                            <Input
                              {...field}
                              id="companyEmail"
                              value={field.value ?? ""}
                              error={!!companyErrors.email}
                              placeholder="contact@mettlebyte.com"
                            />
                          )}
                        />
                        {companyErrors.email && <FieldError>{companyErrors.email.message}</FieldError>}
                      </Field>

                      <Field>
                        <FieldLabel htmlFor="companyPhone">Company Phone Number</FieldLabel>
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

                      <Field className="md:col-span-2">
                        <FieldLabel htmlFor="companyAddress">Company Address</FieldLabel>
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
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-y-4 gap-x-6 text-sm">
                      <div className="flex flex-col gap-1 py-1 border-b border-border/20 md:col-span-2">
                        <span className="text-[11px] text-muted-foreground uppercase tracking-wider">Company Name</span>
                        <span className="text-foreground font-normal">{company.name || "—"}</span>
                      </div>
                      <div className="flex flex-col gap-1 py-1 border-b border-border/20">
                        <span className="text-[11px] text-muted-foreground uppercase tracking-wider">Company Email ID</span>
                        <span className="text-foreground font-normal">{company.email || "—"}</span>
                      </div>
                      <div className="flex flex-col gap-1 py-1 border-b border-border/20">
                        <span className="text-[11px] text-muted-foreground uppercase tracking-wider">Company Phone Number</span>
                        <span className="text-foreground font-normal">{company.phone || "—"}</span>
                      </div>
                      <div className="flex flex-col gap-1 py-1 border-b border-border/20 md:col-span-2">
                        <span className="text-[11px] text-muted-foreground uppercase tracking-wider">Company Address</span>
                        <span className="text-foreground font-normal">{company.address || "—"}</span>
                      </div>
                    </div>
                  )}
                </div>
              </form>
            )}
          </div>
        )}

        {/* Account Settings */}
        {activeTab === "account" && <AccountSettings />}
      </div>
    </div>
  )
}
