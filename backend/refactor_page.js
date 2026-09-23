const fs = require('fs');

const pagePath = 'C:/workhub/frontend/src/app/payroll/page.tsx';
let lines = fs.readFileSync(pagePath, 'utf8').split('\n');

// Add import
const importIdx = lines.findIndex(l => l.includes('import { useNavigate, useLocation }'));
lines.splice(importIdx, 0, 'import { RunPayrollDialog } from "./components/run-payroll-dialog"');

// Remove states
const stateStart = lines.findIndex(l => l.includes('// --- Payroll Run States ---'));
const stateEnd = lines.findIndex(l => l.includes('// Sync tab status when URL path changes')) - 1;

let isRunOpenLine = '';
for (let i = stateStart; i <= stateEnd; i++) {
  if (lines[i].includes('const [isRunOpen, setIsRunOpen]')) {
    isRunOpenLine = lines[i];
    break;
  }
}

lines.splice(stateStart, stateEnd - stateStart + 1, '  // --- Payroll Run States ---', isRunOpenLine);

// Remove the Dialog JSX
const jsxStart = lines.findIndex(l => l.includes('{/* --- Payroll Run Modal (Full Screen) --- */}'));
let jsxEnd = -1;
for (let i = jsxStart; i < lines.length; i++) {
  if (lines[i].includes('</Dialog>')) {
    jsxEnd = i;
  }
}

lines.splice(jsxStart, jsxEnd - jsxStart + 1, '      <RunPayrollDialog open={isRunOpen} onOpenChange={setIsRunOpen} />');

// Remove the setRunStep etc from the button
for (let i = 0; i < lines.length; i++) {
  if (lines[i].includes('setRunStep(1)')) lines[i] = '';
  if (lines[i].includes('setReportData(null)')) lines[i] = '';
  if (lines[i].includes('setReportError(null)')) lines[i] = '';
}

fs.writeFileSync(pagePath, lines.join('\n'));
console.log("Page refactored successfully");
