const fs = require('fs');

const compPath = 'C:/workhub/frontend/src/app/payroll/components/run-payroll-dialog.tsx';
let lines = fs.readFileSync(compPath, 'utf8').split('\n');

// Find boundaries
const funcStart = lines.findIndex(l => l.includes('export default function PayrollPage() {'));
lines[funcStart] = `export interface RunPayrollDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function RunPayrollDialog({ open, onOpenChange }: RunPayrollDialogProps) {
`;

// Remove irrelevant states (everything from the start of PayrollPage up to "// --- Payroll Run States ---")
const stateStart = lines.findIndex(l => l.includes('// --- Payroll Run States ---'));
// We want to delete from funcStart + 1 up to stateStart - 1
lines.splice(funcStart + 1, stateStart - funcStart - 1);

// Now, stateStart has shifted. Let's find it again.
const newStateStart = lines.findIndex(l => l.includes('// --- Payroll Run States ---'));
const stateEnd = lines.findIndex(l => l.includes('// Sync tab status when URL path changes')) - 1;

// We need to remove `const [isRunOpen, setIsRunOpen] = React.useState(false)`
const isRunOpenIdx = lines.findIndex(l => l.includes('const [isRunOpen, setIsRunOpen]'));
if (isRunOpenIdx !== -1) {
  lines.splice(isRunOpenIdx, 1);
}

// Add reset logic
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
const afterStateStart = lines.findIndex(l => l.includes('// --- Payroll Run States ---')) + 1;
lines.splice(afterStateStart, 0, resetLogic);

// Rename setIsRunOpen to onOpenChange and isRunOpen to open
for (let i = 0; i < lines.length; i++) {
  lines[i] = lines[i].replace(/setIsRunOpen/g, 'onOpenChange').replace(/isRunOpen/g, 'open');
}

// Now we delete the irrelevant JSX. We only want the Dialog block.
const jsxStart = lines.findIndex(l => l.includes('{/* --- Payroll Run Modal (Full Screen) --- */}'));
let jsxEnd = -1;
for (let i = jsxStart; i < lines.length; i++) {
  if (lines[i].includes('</Dialog>')) {
    jsxEnd = i;
  }
}

// Keep only the Dialog JSX in the return
const returnStart = lines.findIndex(l => l.startsWith('  return ('));
lines.splice(returnStart + 1, lines.length - returnStart - 2, ...lines.slice(jsxStart, jsxEnd + 1));

// Remove anything after the closing brace of the component (e.g., SalaryComponentsTable)
const lastBrace = lines.lastIndexOf('}');
lines.splice(lastBrace + 1);

fs.writeFileSync(compPath, lines.join('\n'));
console.log("Component created successfully");
