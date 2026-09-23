const fs = require('fs');
const path = require('path');

const PAGE_PATH = 'C:/workhub/frontend/src/app/payroll/page.tsx';
const DIALOG_PATH = 'C:/workhub/frontend/src/app/payroll/components/run-payroll-dialog.tsx';

let lines = fs.readFileSync(PAGE_PATH, 'utf8').split('\n');

// 1. Extract states and functions
const stateStart = lines.findIndex(l => l.includes('// --- Payroll Run States ---'));
const stateEnd = lines.findIndex(l => l.includes('// Sync tab status when URL path changes')) - 1;

let extractedState = lines.slice(stateStart + 1, stateEnd + 1);

// We need to filter out `const [isRunOpen, setIsRunOpen] = React.useState(false)` from extractedState
// because the parent handles that.
extractedState = extractedState.filter(l => !l.includes('const [isRunOpen, setIsRunOpen]'));

// Wait, we need to inject the reset logic.
const resetLogic = `
  React.useEffect(() => {
    if (open) {
      setRunStep(1)
      setReportData(null)
      setReportError(null)
      setSelectedEmployeeIds([])
    }
  }, [open])
`;
extractedState.unshift(resetLogic);

// Replace `setIsRunOpen(false)` with `onOpenChange(false)` inside extractedState
extractedState = extractedState.map(l => l.replace(/setIsRunOpen/g, 'onOpenChange'));

// 2. Extract JSX
const jsxStart = lines.findIndex(l => l.includes('{/* --- Payroll Run Modal (Full Screen) --- */}'));
let jsxEnd = -1;
for (let i = jsxStart; i < lines.length; i++) {
  if (lines[i].includes('</Dialog>')) {
    jsxEnd = i + 1;
    break; // get only the first </Dialog> after jsxStart? No wait, is there nested dialog?
  }
}
// Actually, earlier we checked jsxEnd was 1585. Let's just use that logic.
for (let i = jsxStart; i < lines.length; i++) {
  if (lines[i].includes('</Dialog>')) {
    jsxEnd = i + 1;
  }
}
// Because there is a </Dialog> at 1584, so jsxEnd = 1585.

let extractedJsx = lines.slice(jsxStart + 1, jsxEnd);
// Replace `isRunOpen` with `open` and `setIsRunOpen` with `onOpenChange`
extractedJsx = extractedJsx.map(l => {
  let modified = l.replace(/isRunOpen/g, 'open');
  modified = modified.replace(/setIsRunOpen/g, 'onOpenChange');
  return modified;
});

// 3. Build imports for the dialog
const imports = `import * as React from "react"
import { toast } from "sonner"
import {
  IconLoader,
  IconDownload,
  IconChecks,
  IconSend,
  IconArrowLeft
} from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Select,
  SelectContent,
  SelectGroup,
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  getPayrollReport,
  downloadPayrollExcel,
  sendPayrollSlips,
  sendSelectedPayrollSlips,
  savePayrollSlips,
  saveSelectedPayrollSlips,
  downloadPayrollSlips,
  downloadSelectedPayrollSlips,
  type PayrollReportResponse,
} from "@/lib/finance"

export interface RunPayrollDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function RunPayrollDialog({ open, onOpenChange }: RunPayrollDialogProps) {
`;

const footer = `
}
`;

const newComponentContent = imports + extractedState.join('\n') + '\n  return (\n' + extractedJsx.join('\n') + '\n  )\n' + footer;
fs.writeFileSync(DIALOG_PATH, newComponentContent);

// 4. Update page.tsx
// Remove extracted JSX and states from page.tsx
let newPageLines = [];
for (let i = 0; i < lines.length; i++) {
  if (i >= stateStart && i <= stateEnd && !lines[i].includes('const [isRunOpen, setIsRunOpen]')) {
    continue; // Skip extracted states, but KEEP isRunOpen!
  }
  if (i >= jsxStart && i < jsxEnd) {
    if (i === jsxStart) {
      newPageLines.push('      <RunPayrollDialog open={isRunOpen} onOpenChange={setIsRunOpen} />');
    }
    continue; // Skip the extracted JSX
  }
  newPageLines.push(lines[i]);
}

// Add RunPayrollDialog to imports in page.tsx
const importIndex = newPageLines.findIndex(l => l.includes('import { useNavigate, useLocation }'));
newPageLines.splice(importIndex, 0, 'import { RunPayrollDialog } from "./components/run-payroll-dialog"\n');

// Clean up unused imports in page.tsx later if necessary, but it's safe to leave them or I can clean them.
// Let's modify the Generate Payroll Report button to just setisRunOpen(true)
newPageLines = newPageLines.map(l => {
  if (l.includes('setRunStep(1)')) return '';
  if (l.includes('setReportData(null)')) return '';
  if (l.includes('setReportError(null)')) return '';
  return l;
});

fs.writeFileSync(PAGE_PATH, newPageLines.join('\n'));

console.log("Refactoring complete");
