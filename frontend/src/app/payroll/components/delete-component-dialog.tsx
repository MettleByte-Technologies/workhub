import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

interface DeleteComponentDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  componentName?: string
  onConfirm: () => void
  isDeleting?: boolean
}

export function DeleteComponentDialog({
  open,
  onOpenChange,
  componentName,
  onConfirm,
  isDeleting,
}: DeleteComponentDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogTitle>Delete Salary Component</AlertDialogTitle>
          <AlertDialogDescription>
            Are you sure you want to delete{" "}
            {componentName ? (
              <span className="font-semibold text-foreground">"{componentName}"</span>
            ) : (
              "this salary component"
            )}
            ? This action cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={isDeleting}
            onClick={(e) => {
              e.preventDefault()
              onConfirm()
            }}
          >
            {isDeleting ? "Deleting..." : "Delete"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
