import React, { useRef, useState } from 'react';
import ExcelJS from 'exceljs';

const columns = ['Name *', 'Class *', 'Phone Number *', 'DOB * (DD/MM/YYYY)', 'Gender', 'Parent Name', 'Parent Mobile', 'Email'];
const previousColumns = ['Name *', 'Class *', 'Phone Number *', 'DOB *', 'Gender', 'Parent Name', 'Parent Mobile', 'Email'];
const legacyColumns = ['Name', 'Class', 'Gender', 'Date of Birth', 'Mobile', 'Parent Name', 'Parent Mobile', 'Email'];
type Row = { rowNumber: number; name: string; classLevel: string; gender: string; dob: string; mobile: string; parentName: string; parentMobile: string; email: string };
type Result = { row: number; status: string; error?: string };

export default function BulkStudentUpload({ schoolId, onImported }: { schoolId: string; onImported: () => void }) {
  const [open, setOpen] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [results, setResults] = useState<Result[]>([]);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [imported, setImported] = useState(false);
  const template = async () => {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Students');
    sheet.addRow(columns); sheet.columns.forEach(column => { column.width = 22; });
    for (let row = 2; row <= 501; row++) {
      sheet.getCell(`B${row}`).dataValidation = {
        type: 'list', allowBlank: false,
        formulae: ['"Class 5,Class 6,Class 7,Class 8,Class 9,Class 10,Class 11,Class 12"'],
        showErrorMessage: true, errorStyle: 'stop', errorTitle: 'Invalid class', error: 'Select a class from the list.'
      };
      const phone = sheet.getCell(`C${row}`);
      phone.numFmt = '@';
      phone.dataValidation = {
        type: 'custom', allowBlank: false,
        formulae: [`AND(LEN(C${row})=10,IFERROR(SUMPRODUCT(--ISNUMBER(FIND(MID(C${row},ROW($1:$10),1),"0123456789")))=10,FALSE))`],
        showErrorMessage: true, errorStyle: 'stop', errorTitle: 'Invalid phone number', error: 'Enter exactly 10 digits.'
      };
      const dob = sheet.getCell(`D${row}`);
      dob.numFmt = 'dd/mm/yyyy';
      dob.dataValidation = {
        type: 'date', operator: 'between', allowBlank: false,
        formulae: [new Date(Date.UTC(1900, 0, 1)), new Date()],
        showInputMessage: true, promptTitle: 'Date of birth', prompt: 'Enter a date in DD/MM/YYYY format.',
        showErrorMessage: true, errorStyle: 'stop', errorTitle: 'Invalid date', error: 'Enter a valid date of birth.'
      };
    }
    const bytes = await workbook.xlsx.writeBuffer();
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    const link = document.createElement('a'); link.href = url; link.download = 'student-upload-template.xlsx'; link.click(); URL.revokeObjectURL(url);
  };
  const read = async (file?: File) => {
    setRows([]); setResults([]); setImported(false); setError('');
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.xlsx') || file.size > 5 * 1024 * 1024) { setError('Choose an .xlsx file no larger than 5 MB.'); return; }
    try {
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(await file.arrayBuffer());
      const sheet = workbook.worksheets[0];
      if (!sheet) throw new Error('Use the student upload template.');
      const matches = (headers: string[]) => headers.every((c, i) => String(sheet.getRow(1).getCell(i + 1).value ?? '').trim() === c);
      const legacy = matches(legacyColumns);
      if (!legacy && !matches(columns) && !matches(previousColumns)) throw new Error('Use the template headers in their original order.');
      const text = (v: any) => typeof v === 'object' && v !== null ? '' : String(v ?? '').trim();
      const parsed: Row[] = [];
      sheet.eachRow((r, i) => {
        if (i === 1) return;
        const dob = r.getCell(4).value;
        const row = { rowNumber: i, name: text(r.getCell(1).value), classLevel: text(r.getCell(2).value), gender: text(r.getCell(legacy ? 3 : 5).value), dob: dob instanceof Date && !isNaN(dob.getTime()) ? dob.toISOString().slice(0, 10) : text(dob).replace(/^(\d{2})\/(\d{2})\/(\d{4})$/, '$1-$2-$3'), mobile: text(r.getCell(legacy ? 5 : 3).value), parentName: text(r.getCell(6).value), parentMobile: text(r.getCell(7).value), email: text(r.getCell(8).value) };
        if (Object.entries(row).some(([k,v]) => k !== 'rowNumber' && v)) parsed.push(row);
      });
      if (!parsed.length || parsed.length > 500) throw new Error('The file must contain 1 to 500 student rows.');
      setRows(parsed);
    } catch (e: any) { setError(e.message || 'Unable to read workbook.'); }
  };
  const submit = async (preview: boolean) => {
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/students/bulk-students', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ schoolId, password, rows, preview }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Upload failed.');
      setResults(data.results); setImported(!preview);
      if (!preview) { setPassword(''); onImported(); }
    } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  return <div className="bg-white border rounded-xl p-5 space-y-3">
    <button type="button" onClick={() => setOpen(!open)} className="text-sm font-bold text-blue-700">{open ? 'Close bulk upload' : 'Bulk upload students'}</button>
    {open && <div className="space-y-3 text-xs">
      <p className="text-slate-600">Current registration cycle: 2026. Use Class 5 through Class 12 and dates in DD/MM/YYYY, DD-MM-YYYY or YYYY-MM-DD format. Fields marked * are required: Name, Class, Phone Number and DOB. Email is optional.</p>
      <button type="button" onClick={template} className="border rounded-lg px-3 py-2 font-bold">Download Excel template</button>
      <div className="flex items-center gap-3">
        <input ref={fileInput} type="file" accept=".xlsx" aria-label="Choose Excel file" onChange={e => { const file = e.target.files?.[0]; setFileName(file?.name || ''); read(file); e.target.value = ''; }} className="sr-only" tabIndex={-1} />
        <button type="button" onClick={() => fileInput.current?.click()} className="border border-slate-300 bg-white hover:bg-slate-50 rounded-lg px-3 py-2 font-bold">Choose Excel file</button>
        <span className="text-slate-600">{fileName || 'No file selected'}</span>
      </div>
      <label className="block">School account password <input type="password" autoComplete="current-password" value={password} onChange={e => { setPassword(e.target.value); setResults([]); }} className="border rounded-lg p-2 ml-2" /></label>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {rows.length > 0 && <><p>{rows.length} rows loaded. Review the validation results before importing.</p><button disabled={busy || !password} onClick={() => submit(true)} className="bg-blue-600 text-white rounded-lg px-3 py-2 disabled:opacity-50">Validate and preview</button></>}
      {results.length > 0 && <><div className="overflow-auto max-h-80"><table className="w-full text-left"><thead><tr><th>Row</th><th>Name</th><th>Class</th><th>Mobile</th><th>Status / details</th></tr></thead><tbody>{results.map(r => { const row = rows.find(x => x.rowNumber === r.row); return <tr key={r.row} className="border-t"><td className="p-2">{r.row}</td><td>{row?.name}</td><td>{row?.classLevel}</td><td>{row?.mobile}</td><td>{r.status}{r.error ? `: ${r.error}` : ''}</td></tr>; })}</tbody></table></div>
      {imported ? <p className="font-bold">Imported: {results.filter(r => r.status === 'success').length} · Failed: {results.filter(r => r.status === 'failed').length} · Skipped: {results.filter(r => r.status === 'skipped').length}</p> : <button disabled={busy || !results.some(r => r.status === 'valid')} onClick={() => submit(false)} className="bg-blue-600 text-white rounded-lg px-3 py-2 disabled:opacity-50">Import valid students</button>}</>}
    </div>}
  </div>;
}
