const fs = require('fs');

const pagePath = 'C:/workhub/frontend/src/app/payroll/page.tsx';
const compPath = 'C:/workhub/frontend/src/app/payroll/components/run-payroll-dialog.tsx';

let lines = fs.readFileSync(pagePath, 'utf8').split('\n');

// Find imports
const importEnd = lines.findIndex(l => l.includes('export default function PayrollPage'));

// Find State block
const stateStart = lines.findIndex(l => l.includes('// --- Payroll Run States ---'));
const stateEnd = lines.findIndex(l => l.includes('// Sync tab status when URL path changes')) - 1;

// Find JSX block
const jsxStart = lines.findIndex(l => l.includes('{/* --- Payroll Run Modal (Full Screen) --- */}'));
let jsxEnd = -1;
for(let i=jsxStart; i<lines.length; i++){
    if(lines[i].includes('</Dialog>')) {
        jsxEnd = i;
    }
}

// ----------------------------------------------------
// Build Component String
// ----------------------------------------------------
let compImports = lines.slice(0, importEnd).join('\n');

let compState = lines.slice(stateStart + 1, stateEnd + 1);
compState = compState.filter(l => !l.includes('const [isRunOpen, setIsRunOpen]'));

// Append the "save" handlers and states since they were reverted by git
const newSaveStates = `
  const [isSavingSlips, setIsSavingSlips] = React.useState(false)
  const [isSavingSelectedSlips, setIsSavingSelectedSlips] = React.useState(false)
`;
compState.splice(8, 0, newSaveStates);

const newSaveHandlers = `
  const handleSaveSlips = async () => {
    setIsSavingSlips(true)
    try {
      await savePayrollSlips(selectedYear, selectedMonth)
      toast.success(
        "Salary slips batch generation and save process initiated successfully in the background!"
      )
    } catch (err: any) {
      console.error(err)
      toast.error(err?.response?.data?.message || "Failed to initiate saving salary slips.")
    } finally {
      setIsSavingSlips(false)
    }
  }

  const handleSaveSelectedSlips = async () => {
    if (selectedEmployeeIds.length === 0) {
      toast.error("Please select at least one employee")
      return
    }
    setIsSavingSelectedSlips(true)
    try {
      await saveSelectedPayrollSlips(selectedYear, selectedMonth, selectedEmployeeIds)
      toast.success("Selected payslips are being generated and saved in the background.")
    } catch (err: any) {
      console.error(err)
      toast.error(err?.response?.data?.message || "Failed to initiate saving selected salary slips.")
    } finally {
      setIsSavingSelectedSlips(false)
    }
  }
`;
compState.push(newSaveHandlers);

// Add reset logic for dialog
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
compState.unshift(resetLogic);

let compJsx = lines.slice(jsxStart, jsxEnd + 1).join('\n');

const newSaveButtons = `
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleSaveSlips}
                      disabled={isSavingSlips}
                    >
                      {isSavingSlips ? (
                        <>
                          <IconLoader className="animate-spin size-4 mr-2" />
                          Saving Slips...
                        </>
                      ) : (
                        <>
                          <IconSend className="size-4 mr-2" />
                          Save Salary Slips
                        </>
                      )}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleSaveSelectedSlips}
                      disabled={isSavingSelectedSlips || selectedEmployeeIds.length === 0}
                    >
                      {isSavingSelectedSlips ? (
                        <>
                          <IconLoader className="animate-spin size-4 mr-2" />
                          Saving Selected...
                        </>
                      ) : (
                        <>
                          <IconSend className="size-4 mr-2" />
                          Save Selected
                        </>
                      )}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleDownloadPayrollSlips}
`;
compJsx = compJsx.replace('                    </Button>\n                    <Button\n                      variant="outline"\n                      size="sm"\n                      onClick={handleDownloadPayrollSlips}', newSaveButtons);

compStateStr = compState.join('\n').replace(/isRunOpen/g, 'open').replace(/setIsRunOpen/g, 'onOpenChange');
compJsxStr = compJsx.replace(/isRunOpen/g, 'open').replace(/setIsRunOpen/g, 'onOpenChange');

const compCode = `${compImports}

export interface RunPayrollDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function RunPayrollDialog({ open, onOpenChange }: RunPayrollDialogProps) {
${compStateStr}

  return (
${compJsxStr}
  )
}
`;

fs.writeFileSync(compPath, compCode);

// ----------------------------------------------------
// Rewrite Page String
// ----------------------------------------------------
let newPageLines = [...lines];

newPageLines.splice(jsxStart, jsxEnd - jsxStart + 1, '      {/* --- Payroll Run Modal (Full Screen) --- */}\n      <RunPayrollDialog open={isRunOpen} onOpenChange={setIsRunOpen} />');

// Keep isRunOpen in page, but delete the rest of the states
let isRunOpenLine = '';
for(let i=stateStart; i<=stateEnd; i++){
    if(newPageLines[i] && newPageLines[i].includes('const [isRunOpen, setIsRunOpen]')) {
        isRunOpenLine = newPageLines[i];
    }
}
newPageLines.splice(stateStart, stateEnd - stateStart + 1, '  // --- Payroll Run States ---', isRunOpenLine);

// Inject import
const locImport = newPageLines.findIndex(l => l.includes('import { useNavigate, useLocation }'));
newPageLines.splice(locImport, 0, 'import { RunPayrollDialog } from "./components/run-payroll-dialog"');

// Fix the onClick of the button to only open the modal, since reset is handled by useEffect
newPageLines = newPageLines.map(l => {
    if(l.includes('setRunStep(1)')) return '';
    if(l.includes('setReportData(null)')) return '';
    if(l.includes('setReportError(null)')) return '';
    return l;
});

fs.writeFileSync(pagePath, newPageLines.join('\n'));
console.log("Refactoring complete.");
