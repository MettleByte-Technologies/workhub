import * as React from "react"
import { toast } from "sonner"
import { 
  IconUpload, 
  IconCheck, 
  IconAlertCircle, 
  IconArrowLeft,
  IconLoader,
  IconDownload,
  IconRefresh
} from "@tabler/icons-react"
import { useQueryClient } from "@tanstack/react-query"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

import {
  useUploadCSVImportFile,
  useStartCSVImport,
  useCSVImportJobStatus,
} from "../hooks/use-leaves"

interface LeaveImportModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

type Step = "upload" | "map" | "progress"

export function LeaveImportModal({ open, onOpenChange }: LeaveImportModalProps) {
  const queryClient = useQueryClient()
  const [step, setStep] = React.useState<Step>("upload")
  const [file, setFile] = React.useState<File | null>(null)
  const [fileKey, setFileKey] = React.useState<string>("")
  const [csvHeaders, setCsvHeaders] = React.useState<string[]>([])
  const [mappings, setMappings] = React.useState<Record<string, string>>({
    email: "",
    fromDate: "",
    toDate: "",
    totalDays: "",
    reason: "",
  })
  const [jobId, setJobId] = React.useState<string | null>(null)

  // API hooks
  const uploadMutation = useUploadCSVImportFile()
  const startImportMutation = useStartCSVImport()
  const { data: jobStatus, refetch } = useCSVImportJobStatus(jobId, {
    enabled: !!jobId,
  })

  // Handle Dialog Close and Reset State
  const handleOpenChange = (isOpen: boolean) => {
    if (!isOpen) {
      // Invalidate leaves query when closing to reflect newly imported items
      queryClient.invalidateQueries({ queryKey: ["leaves"] })
      
      // Delay state reset to avoid layout flicker during dialog closing animation
      setTimeout(() => {
        setStep("upload")
        setFile(null)
        setFileKey("")
        setCsvHeaders([])
        setMappings({
          email: "",
          fromDate: "",
          toDate: "",
          totalDays: "",
          reason: "",
        })
        setJobId(null)
      }, 300)
    }
    onOpenChange(isOpen)
  }

  // --- Step 1: Upload Logic ---
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0]
    if (!selectedFile) return

    setFile(selectedFile)
    try {
      const response = await uploadMutation.mutateAsync(selectedFile)
      setFileKey(response.fileKey)
      setCsvHeaders(response.headers)

      // Dynamic Auto-Mapping Logic
      const initialMappings = { ...mappings }
      response.headers.forEach((header) => {
        const cleaned = header.toLowerCase().replace(/[^a-z0-9]/g, "")
        if (cleaned === "email" || cleaned === "employeeemail" || cleaned === "useremail") {
          initialMappings.email = header
        } else if (cleaned === "fromdate" || cleaned === "startdate" || cleaned === "from" || cleaned === "start") {
          initialMappings.fromDate = header
        } else if (cleaned === "todate" || cleaned === "enddate" || cleaned === "to" || cleaned === "end") {
          initialMappings.toDate = header
        } else if (cleaned === "totaldays" || cleaned === "days" || cleaned === "duration") {
          initialMappings.totalDays = header
        } else if (cleaned === "reason" || cleaned === "reasonforleave" || cleaned === "comment" || cleaned === "notes") {
          initialMappings.reason = header
        }
      })
      setMappings(initialMappings)
      
      toast.success("File uploaded successfully!")
      setStep("map")
    } catch (err: any) {
      console.error(err)
      toast.error(err.response?.data?.error?.message || "Failed to parse CSV file headers.")
      setFile(null)
    }
  }

  // --- Step 2: Mapping Logic ---
  const handleMapField = (field: string, csvHeader: string) => {
    setMappings((prev) => ({
      ...prev,
      [field]: csvHeader === "__none__" ? "" : csvHeader,
    }))
  }

  const handleStartImport = async () => {
    // Validate required fields mapping
    if (!mappings.email || !mappings.fromDate || !mappings.toDate) {
      toast.error("Please map all required fields: Email, From Date, and To Date.")
      return
    }

    try {
      const payload = {
        fileKey,
        mappings: {
          email: mappings.email,
          fromDate: mappings.fromDate,
          toDate: mappings.toDate,
          totalDays: mappings.totalDays || null,
          reason: mappings.reason || null,
        },
      }
      const response = await startImportMutation.mutateAsync(payload)
      setJobId(response.jobId)
      setStep("progress")
      toast.success("Import process started in the background.")
    } catch (err: any) {
      console.error(err)
      toast.error(err.response?.data?.error?.message || "Failed to start import job.")
    }
  }

  // Helper to check progress percent
  const getProgressPercentage = () => {
    if (!jobStatus) return 0
    if (jobStatus.total_rows === 0) return 0
    return Math.round((jobStatus.processed_rows / jobStatus.total_rows) * 100)
  }

  // Download CSV sample template
  const handleDownloadTemplate = () => {
    const csvContent = "data:text/csv;charset=utf-8,Email,FromDate,ToDate,TotalDays,Reason\nsanjay@example.com,08/18/2025,08/18/2025,1,Personal leave\n"
    const encodedUri = encodeURI(csvContent)
    const link = document.createElement("a")
    link.setAttribute("href", encodedUri)
    link.setAttribute("download", "leave_import_template.csv")
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="fixed inset-0 z-50 !translate-x-0 !translate-y-0 !top-0 !left-0 w-screen h-screen !max-w-none !rounded-none p-6 flex flex-col gap-6 bg-background overflow-hidden">
        
        {/* Modal Header matching Payroll dialog */}
        <DialogHeader className="flex-none">
          <DialogTitle>Import Leave Requests</DialogTitle>
          <DialogDescription>
            {step === "upload" && "Select the CSV file containing the leave records to import."}
            {step === "map" && "Map the CSV column headers to the corresponding leave request fields."}
            {step === "progress" && "Processing leave requests bulk import background job."}
          </DialogDescription>
          
          {/* Step Wizard Indicator */}
          <div className="flex items-center gap-2 mt-4 text-xs font-medium border-b pb-4">
            <span className={`px-2 py-1 rounded ${step === "upload" ? 'bg-primary text-primary-foreground font-semibold' : 'bg-muted text-muted-foreground'}`}>
              Step 1: Upload CSV
            </span>
            <span className="text-muted-foreground">→</span>
            <span className={`px-2 py-1 rounded ${step === "map" ? 'bg-primary text-primary-foreground font-semibold' : 'bg-muted text-muted-foreground'}`}>
              Step 2: Map Fields
            </span>
            <span className="text-muted-foreground">→</span>
            <span className={`px-2 py-1 rounded ${step === "progress" ? 'bg-primary text-primary-foreground font-semibold' : 'bg-muted text-muted-foreground'}`}>
              Step 3: Review Import
            </span>
          </div>
        </DialogHeader>

        {/* Step 1: Upload CSV */}
        {step === "upload" && (
          <div className="flex-1 flex flex-col justify-center items-center max-w-md mx-auto w-full gap-6">
            {uploadMutation.isPending ? (
              <div className="flex flex-col items-center gap-3 py-8 text-primary">
                <IconLoader className="animate-spin size-8" />
                <p className="text-sm font-medium">Uploading and parsing file...</p>
              </div>
            ) : (
              <div className="w-full flex flex-col gap-6">
                <div className="flex flex-col items-center justify-center border border-dashed rounded-lg p-12 bg-muted/10 text-center">
                  <IconUpload className="size-10 text-muted-foreground mb-4" />
                  <p className="text-sm font-medium mb-1">Select your CSV file to begin</p>
                  <p className="text-xs text-muted-foreground mb-4">Only CSV files up to 10MB are supported</p>
                  <Label htmlFor="csv-upload-btn" className="cursor-pointer">
                    <div className="inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow hover:bg-primary/90 transition-colors">
                      Browse Files
                    </div>
                    <input
                      id="csv-upload-btn"
                      type="file"
                      accept=".csv"
                      className="hidden"
                      onChange={handleFileChange}
                    />
                  </Label>
                </div>
                
                <div className="flex items-center justify-between text-xs p-3 rounded-lg border bg-muted/5">
                  <span className="text-muted-foreground">Need a sample structure?</span>
                  <Button variant="link" size="sm" onClick={handleDownloadTemplate} className="h-auto p-0 gap-1 font-semibold text-primary">
                    <IconDownload className="size-3.5" />
                    Download Template
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Step 2: Map Fields */}
        {step === "map" && (
          <div className="flex-1 flex flex-col justify-center max-w-md mx-auto w-full gap-6">
            <div className="space-y-4">
              
              {/* Email (Required) */}
              <div className="grid grid-cols-[160px_1fr] gap-4 items-center">
                <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider text-left">Email (Required)</Label>
                <Select 
                  value={mappings.email || "__none__"} 
                  onValueChange={(val) => handleMapField("email", val)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select CSV Column..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">-- Select --</SelectItem>
                    {csvHeaders.map((header) => (
                      <SelectItem key={header} value={header}>{header}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* From Date (Required) */}
              <div className="grid grid-cols-[160px_1fr] gap-4 items-center">
                <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider text-left">From Date (Required)</Label>
                <Select 
                  value={mappings.fromDate || "__none__"} 
                  onValueChange={(val) => handleMapField("fromDate", val)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select CSV Column..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">-- Select --</SelectItem>
                    {csvHeaders.map((header) => (
                      <SelectItem key={header} value={header}>{header}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* To Date (Required) */}
              <div className="grid grid-cols-[160px_1fr] gap-4 items-center">
                <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider text-left">To Date (Required)</Label>
                <Select 
                  value={mappings.toDate || "__none__"} 
                  onValueChange={(val) => handleMapField("toDate", val)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select CSV Column..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">-- Select --</SelectItem>
                    {csvHeaders.map((header) => (
                      <SelectItem key={header} value={header}>{header}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Total Days (Optional) */}
              <div className="grid grid-cols-[160px_1fr] gap-4 items-center">
                <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider text-left">Total Days (Optional)</Label>
                <Select 
                  value={mappings.totalDays || "__none__"} 
                  onValueChange={(val) => handleMapField("totalDays", val)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Auto-Calculate Days" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">Auto-Calculate Days</SelectItem>
                    {csvHeaders.map((header) => (
                      <SelectItem key={header} value={header}>{header}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Reason (Optional) */}
              <div className="grid grid-cols-[160px_1fr] gap-4 items-center">
                <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider text-left">Reason (Optional)</Label>
                <Select 
                  value={mappings.reason || "__none__"} 
                  onValueChange={(val) => handleMapField("reason", val)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="None" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">None</SelectItem>
                    {csvHeaders.map((header) => (
                      <SelectItem key={header} value={header}>{header}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

            </div>
          </div>
        )}

        {/* Step 3: Progress & Summary */}
        {step === "progress" && jobStatus && (
          <div className="flex-1 flex flex-col justify-center items-center max-w-2xl mx-auto w-full gap-6 overflow-hidden">
            
            {/* Dynamic Status Display */}
            {(jobStatus.status === "pending" || jobStatus.status === "processing") && (
              <div className="flex flex-col items-center gap-2 text-center max-w-md w-full">
                <IconLoader className="animate-spin size-8 text-primary" />
                <h3 className="text-sm font-semibold">Importing Leave Requests...</h3>
                <p className="text-xs text-muted-foreground max-w-[280px]">
                  Checking overlapping schedules, resolving employee accounts, and inserting records.
                </p>
              </div>
            )}

            {jobStatus.status === "completed" && (
              <div className="flex flex-col items-center gap-2 text-center max-w-md w-full">
                <span className="flex size-10 items-center justify-center rounded-full bg-green-100 text-green-700">
                  <IconCheck className="size-5" />
                </span>
                <h3 className="text-sm font-semibold">Import Completed</h3>
                <p className="text-xs text-muted-foreground">
                  Processed {jobStatus.total_rows} total leave request rows.
                </p>
              </div>
            )}

            {jobStatus.status === "failed" && (
              <div className="flex flex-col items-center gap-2 text-center max-w-md w-full">
                <span className="flex size-10 items-center justify-center rounded-full bg-red-100 text-red-700">
                  <IconAlertCircle className="size-5" />
                </span>
                <h3 className="text-sm font-semibold text-destructive">Import Failed</h3>
                <p className="text-xs text-muted-foreground">
                  The bulk leaves CSV import could not be completed successfully.
                </p>
              </div>
            )}

            {/* Sleek Progress Stats */}
            <div className="w-full max-w-md space-y-1">
              <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                <div 
                  className={`h-full rounded-full transition-all duration-300 ${jobStatus.status === "failed" ? "bg-destructive" : jobStatus.status === "completed" ? "bg-emerald-500" : "bg-primary"}`}
                  style={{ width: `${getProgressPercentage()}%` }}
                />
              </div>
              <div className="flex justify-between text-[10px] text-muted-foreground">
                <span>{getProgressPercentage()}% Processed</span>
                <span>{jobStatus.processed_rows} of {jobStatus.total_rows} Rows</span>
              </div>
            </div>

            {/* Compact counters */}
            <div className="grid grid-cols-2 gap-4 w-full max-w-md text-center">
              <div className="border rounded p-2.5 bg-muted/5 flex flex-col gap-0.5">
                <span className="text-[10px] text-muted-foreground uppercase font-semibold">Succeeded</span>
                <span className="text-lg font-bold text-emerald-600">{jobStatus.success_count}</span>
              </div>
              <div className="border rounded p-2.5 bg-muted/5 flex flex-col gap-0.5">
                <span className="text-[10px] text-muted-foreground uppercase font-semibold">Failed</span>
                <span className={`text-lg font-bold ${jobStatus.error_count > 0 ? "text-destructive" : "text-muted-foreground"}`}>
                  {jobStatus.error_count}
                </span>
              </div>
            </div>

            {/* Compact scrollable row errors log */}
            {jobStatus.row_errors && jobStatus.row_errors.length > 0 && (
              <div className="w-full flex-1 flex flex-col gap-2 overflow-hidden">
                <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider text-left">Granular Error Logs</span>
                <div className="flex-1 border rounded overflow-auto bg-card text-xs w-full">
                  <Table>
                    <TableHeader className="bg-muted/50 sticky top-0 z-10">
                      <TableRow>
                        <TableHead className="w-[60px] py-1.5 h-auto text-[10px]">Row</TableHead>
                        <TableHead className="w-[220px] py-1.5 h-auto text-[10px]">Email</TableHead>
                        <TableHead className="py-1.5 h-auto text-[10px]">Reason</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {jobStatus.row_errors.map((err, idx) => (
                        <TableRow key={idx}>
                          <TableCell className="py-1.5 font-medium">{err.row}</TableCell>
                          <TableCell className="py-1.5 truncate max-w-[220px] font-mono">{err.email || "-"}</TableCell>
                          <TableCell className="py-1.5 text-destructive">{err.error}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}

          </div>
        )}

        {/* Footer controls matching Payroll layout */}
        <div className="flex-none flex items-center justify-between border-t pt-4">
          <div>
            {step === "map" && (
              <Button variant="outline" size="sm" onClick={() => setStep("upload")}>
                <IconArrowLeft className="size-4 mr-2" />
                Back to Upload
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            {step === "upload" && (
              <Button variant="ghost" size="sm" onClick={() => handleOpenChange(false)}>
                Close
              </Button>
            )}

            {step === "map" && (
              <>
                <Button
                  size="sm"
                  onClick={handleStartImport}
                  disabled={startImportMutation.isPending || !mappings.email || !mappings.fromDate || !mappings.toDate}
                >
                  {startImportMutation.isPending ? (
                    <>
                      <IconLoader className="animate-spin size-4 mr-2" />
                      Importing...
                    </>
                  ) : (
                    "Import Leave Records"
                  )}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => handleOpenChange(false)}>
                  Cancel
                </Button>
              </>
            )}

            {step === "progress" && jobStatus && (
              <>
                {(jobStatus.status === "pending" || jobStatus.status === "processing") ? (
                  <Button variant="outline" size="sm" onClick={() => refetch()}>
                    <IconRefresh className="size-4 mr-2" />
                    Refresh Status
                  </Button>
                ) : (
                  <Button size="sm" onClick={() => handleOpenChange(false)}>
                    Done
                  </Button>
                )}
              </>
            )}
          </div>
        </div>

      </DialogContent>
    </Dialog>
  )
}
