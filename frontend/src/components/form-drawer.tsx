import * as React from "react"
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { IconArrowLeft } from "@tabler/icons-react"

export interface FormDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  submitLabel: string
  onSubmit: (e: React.FormEvent) => void
  isSubmitting?: boolean
  children: React.ReactNode
}

export function FormDrawer({
  open,
  onOpenChange,
  title,
  submitLabel,
  onSubmit,
  isSubmitting = false,
  children,
}: FormDrawerProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        showCloseButton={false} // Back button in the header is used instead
        className="w-full data-[side=right]:sm:max-w-xl p-0 flex flex-col h-full bg-background border-l"
      >
        <style dangerouslySetInnerHTML={{__html: `
          .no-scrollbar::-webkit-scrollbar {
            display: none;
          }
        `}} />
        
        {/* Sticky Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-background px-6 py-4 shrink-0">
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8"
              onClick={() => onOpenChange(false)}
            >
              <IconArrowLeft className="size-4" />
              <span className="sr-only">Close</span>
            </Button>
            <SheetTitle className="text-lg font-semibold tracking-tight">
              {title}
            </SheetTitle>
          </div>
          
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={isSubmitting}
              onClick={() => {
                const form = document.getElementById("drawer-form") as HTMLFormElement
                if (form) {
                  form.requestSubmit()
                }
              }}
            >
              {isSubmitting ? "Saving..." : submitLabel}
            </Button>
          </div>
        </div>

        {/* Scrollable Form Content (scrollbar hidden) */}
        <form
          id="drawer-form"
          onSubmit={onSubmit}
          className="no-scrollbar flex-1 overflow-y-auto px-6 py-6 flex flex-col gap-6"
          noValidate
        >
          {children}
        </form>
      </SheetContent>
    </Sheet>
  )
}
