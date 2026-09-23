const fs = require('fs');

const pagePath = 'C:/workhub/frontend/src/app/payroll/page.tsx';
const compPath = 'C:/workhub/frontend/src/app/payroll/components/run-payroll-dialog.tsx';

let lines = fs.readFileSync(pagePath, 'utf8').split('\n');

// 1. Identify specific start/end markers for what we actually need to remove
const statesToRemoveStart = lines.findIndex(l => l.includes('const [runStep, setRunStep] ='));
const statesToRemoveEnd = lines.findIndex(l => l.includes('const [selectedEmployeeIds, setSelectedEmployeeIds] ='));

const handlersStart = lines.findIndex(l => l.includes('const handleDownloadExcel = async () => {'));
const handlersEnd = lines.findIndex(l => l.includes('const handleSendSelectedSlips = async () => {'));

// Find end of handleSendSelectedSlips
let actualHandlersEnd = -1;
for(let i=handlersEnd; i<lines.length; i++) {
  if (lines[i] === '  }') {
    actualHandlersEnd = i;
    break;
  }
}

// Find JSX
const jsxStart = lines.findIndex(l => l.includes('{/* --- Payroll Run Modal (Full Screen) --- */}'));
let jsxEnd = -1;
for(let i=jsxStart; i<lines.length; i++) {
  if (lines[i].includes('</Dialog>')) {
    jsxEnd = i;
  }
}

// ----------------------------------------------------
// CREATE NEW COMPONENT
// ----------------------------------------------------
const importEnd = lines.findIndex(l => l.includes('export default function PayrollPage'));
const compImports = lines.slice(0, importEnd).join('\n');

// Get States
const compState = lines.slice(statesToRemoveStart, statesToRemoveEnd + 1);

// Inject save states
const newSaveStates = [
  '  const [isSavingSlips, setIsSavingSlips] = React.useState(false)',
  '  const [isSavingSelectedSlips, setIsSavingSelectedSlips] = React.useState(false)'
];
compState.push(...newSaveStates);

// Get Handlers
const compHandlers = lines.slice(handlersStart, actualHandlersEnd + 1);

// Inject save handlers
const newSaveHandlers = [
  '  const handleSaveSlips = async () => {',
  '    setIsSavingSlips(true)',
  '    try {',
  '      await savePayrollSlips(selectedYear, selectedMonth)',
  '      toast.success("Salary slips batch generation and save process initiated successfully in the background!")',
  '    } catch (err: any) {',
  '      console.error(err)',
  '      toast.error(err?.response?.data?.message || "Failed to initiate saving salary slips.")',
  '    } finally {',
  '      setIsSavingSlips(false)',
  '    }',
  '  }',
  '',
  '  const handleSaveSelectedSlips = async () => {',
  '    if (selectedEmployeeIds.length === 0) {',
  '      toast.error("Please select at least one employee")',
  '      return',
  '    }',
  '    setIsSavingSelectedSlips(true)',
  '    try {',
  '      await saveSelectedPayrollSlips(selectedYear, selectedMonth, selectedEmployeeIds)',
  '      toast.success("Selected payslips are being generated and saved in the background.")',
  '    } catch (err: any) {',
  '      console.error(err)',
  '      toast.error(err?.response?.data?.message || "Failed to initiate saving selected salary slips.")',
  '    } finally {',
  '      setIsSavingSelectedSlips(false)',
  '    }',
  '  }'
];
compHandlers.push(...newSaveHandlers);

// Get JSX
let compJsx = lines.slice(jsxStart, jsxEnd + 1).join('\n');

const newSaveButtons = `                    </Button>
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
                      onClick={handleDownloadPayrollSlips}`;
compJsx = compJsx.replace('                    </Button>\n                    <Button\n                      variant="outline"\n                      size="sm"\n                      onClick={handleDownloadPayrollSlips}', newSaveButtons);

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

const compStateStr = compState.join('\n');
const compHandlersStr = compHandlers.join('\n');
let finalCompJsx = compJsx.replace(/isRunOpen/g, 'open').replace(/setIsRunOpen/g, 'onOpenChange');

// fetchPayrollReport is also needed!
// Wait! `fetchPayrollReport` is called by `Generate Payroll Report` modal internally!
// Let's find it.
const fetchStart = lines.findIndex(l => l.includes('const fetchPayrollReport = async () => {'));
let fetchEnd = -1;
for(let i=fetchStart; i<lines.length; i++) {
  if (lines[i] === '  }') {
    fetchEnd = i;
    break;
  }
}
const compFetch = lines.slice(fetchStart, fetchEnd + 1).join('\n');

const compCode = `${compImports}

export interface RunPayrollDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function RunPayrollDialog({ open, onOpenChange }: RunPayrollDialogProps) {
${compStateStr}
${resetLogic}
${compFetch}
${compHandlersStr}

  return (
${finalCompJsx}
  )
}
`;

fs.writeFileSync(compPath, compCode);

// ----------------------------------------------------
// UPDATE PAGE
// ----------------------------------------------------
let newPageLines = [...lines];

// Replace JSX
newPageLines.splice(jsxStart, jsxEnd - jsxStart + 1, '      <RunPayrollDialog open={isRunOpen} onOpenChange={setIsRunOpen} />');

// Remove fetch
newPageLines.splice(fetchStart, fetchEnd - fetchStart + 1);

// Remove handlers
const pHandlersStart = newPageLines.findIndex(l => l.includes('const handleDownloadExcel = async () => {'));
let pHandlersEnd = newPageLines.findIndex(l => l.includes('const handleSendSelectedSlips = async () => {'));
for(let i=pHandlersEnd; i<newPageLines.length; i++){
    if(newPageLines[i] === '  }'){
        pHandlersEnd = i;
        break;
    }
}
newPageLines.splice(pHandlersStart, pHandlersEnd - pHandlersStart + 1);

// Remove states
const pStatesStart = newPageLines.findIndex(l => l.includes('const [runStep, setRunStep] ='));
const pStatesEnd = newPageLines.findIndex(l => l.includes('const [selectedEmployeeIds, setSelectedEmployeeIds] ='));
newPageLines.splice(pStatesStart, pStatesEnd - pStatesStart + 1);

// Fix imports
const locImport = newPageLines.findIndex(l => l.includes('import { useNavigate, useLocation }'));
newPageLines.splice(locImport, 0, 'import { RunPayrollDialog } from "./components/run-payroll-dialog"');

// Fix button onClick
for(let i=0; i<newPageLines.length; i++) {
    if(newPageLines[i] && newPageLines[i].includes('setRunStep(1)')) newPageLines[i] = '';
    if(newPageLines[i] && newPageLines[i].includes('setReportData(null)')) newPageLines[i] = '';
    if(newPageLines[i] && newPageLines[i].includes('setReportError(null)')) newPageLines[i] = '';
}

fs.writeFileSync(pagePath, newPageLines.join('\n'));
console.log("Perfect refactoring complete.");
