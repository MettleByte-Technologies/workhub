const fs = require('fs');

let page = fs.readFileSync('C:/workhub/frontend/src/app/payroll/page.tsx', 'utf8');
page = page.replace(/import\s*\{\s*\}\s*from\s*"[^"]+"\r?\n/g, '');
fs.writeFileSync('C:/workhub/frontend/src/app/payroll/page.tsx', page);

let comp = fs.readFileSync('C:/workhub/frontend/src/app/payroll/components/run-payroll-dialog.tsx', 'utf8');
comp = comp.replace(/import\s*\{\s*\}\s*from\s*"[^"]+"\r?\n/g, '');

const repl = `<Button variant="outline" size="sm" onClick={handleSaveSlips} disabled={isSavingSlips}>{isSavingSlips ? <><IconLoader className="animate-spin size-4 mr-2" />Saving Slips...</> : <><IconSend className="size-4 mr-2" />Save Salary Slips</>}</Button><Button variant="outline" size="sm" onClick={handleSaveSelectedSlips} disabled={isSavingSelectedSlips || selectedEmployeeIds.length === 0}>{isSavingSelectedSlips ? <><IconLoader className="animate-spin size-4 mr-2" />Saving Selected...</> : <><IconSend className="size-4 mr-2" />Save Selected</>}</Button><Button variant="outline" size="sm" onClick={handleDownloadPayrollSlips}`;

comp = comp.replace(/<Button\s+variant="outline"\s+size="sm"\s+onClick=\{handleDownloadPayrollSlips\}/g, repl);

fs.writeFileSync('C:/workhub/frontend/src/app/payroll/components/run-payroll-dialog.tsx', comp);
console.log('Fixed buttons and imports');
