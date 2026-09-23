const fs = require('fs');

const pagePath = 'C:/workhub/frontend/src/app/payroll/page_backup2.tsx';
const compPath = 'C:/workhub/frontend/src/app/payroll/components/run-payroll-dialog.tsx';

let lines = fs.readFileSync(pagePath, 'utf8').split('\n');

const statesToRemoveStart = lines.findIndex(l => l.includes('const [runStep, setRunStep] ='));
const statesToRemoveEnd = lines.findIndex(l => l.includes('const [selectedEmployeeIds, setSelectedEmployeeIds] ='));

const handlersStart = lines.findIndex(l => l.includes('const handleDownloadExcel = async () => {'));
const actualHandlersEnd = lines.findIndex(l => l.includes('// Sync tab status when URL path changes')) - 1;

const jsxStart = lines.findIndex(l => l.includes('{/* --- Payroll Run Modal (Full Screen) --- */}'));
let jsxEnd = -1;
for(let i=jsxStart; i<lines.length; i++) {
  if (lines[i].includes('</Dialog>')) {
    jsxEnd = i;
  }
}

const importEnd = lines.findIndex(l => l.includes('export default function PayrollPage'));
const compImports = lines.slice(0, importEnd).join('\n');

const compState = lines.slice(statesToRemoveStart, statesToRemoveEnd + 1);

const newSaveStates = [
  '  const [isSavingSlips, setIsSavingSlips] = React.useState(false)',
  '  const [isSavingSelectedSlips, setIsSavingSelectedSlips] = React.useState(false)'
];
compState.push(...newSaveStates);

const compHandlers = lines.slice(handlersStart, actualHandlersEnd + 1);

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
compJsx = compJsx.replace('                    </Button>\r\n                    <Button\r\n                      variant="outline"\r\n                      size="sm"\r\n                      onClick={handleDownloadPayrollSlips}', newSaveButtons);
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

const fetchStart = lines.findIndex(l => l.includes('const fetchPayrollReport = async () => {'));
let fetchEnd = -1;
for(let i=fetchStart; i<lines.length; i++) {
  if (lines[i] === '  }') {
    fetchEnd = i;
    break;
  }
}
const compFetch = lines.slice(fetchStart, fetchEnd + 1).join('\n');

const compCode = compImports + "\n" +
"\n" +
"export interface RunPayrollDialogProps {\n" +
"  open: boolean;\n" +
"  onOpenChange: (open: boolean) => void;\n" +
"}\n" +
"\n" +
"export function RunPayrollDialog({ open, onOpenChange }: RunPayrollDialogProps) {\n" +
compStateStr + "\n" +
resetLogic + "\n" +
compFetch + "\n" +
compHandlersStr + "\n" +
"\n" +
"  return (\n" +
finalCompJsx + "\n" +
"  )\n" +
"}\n";

fs.writeFileSync(compPath, compCode.replace('{/* --- Payroll Run Modal (Full Screen) --- */}', ''));
console.log("Component rebuilt successfully.");
