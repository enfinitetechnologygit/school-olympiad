import React, { useRef, useState } from 'react';
import ExcelJS from 'exceljs';
import { loadExcelWorkbook } from '../../../utils/excelWorkbook';

const columns = ['Name *', 'Class *', 'Phone Number *', 'DOB * (DD/MM/YYYY)', 'Gender', 'Parent Name', 'Parent Mobile', 'Email'];
const previousColumns = ['Name *', 'Class *', 'Phone Number *', 'DOB *', 'Gender', 'Parent Name', 'Parent Mobile', 'Email'];
const legacyColumns = ['Name', 'Class', 'Gender', 'Date of Birth', 'Mobile', 'Parent Name', 'Parent Mobile', 'Email'];
const classLevels = ['Class 5', 'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10', 'Class 11', 'Class 12'];
const genders = ['', 'Male', 'Female', 'Other'];
const previewFields = [
  { key: 'name', label: 'Name *' },
  { key: 'classLevel', label: 'Class *' },
  { key: 'mobile', label: 'Phone Number *' },
  { key: 'dob', label: 'DOB *' },
  { key: 'gender', label: 'Gender' },
  { key: 'parentName', label: 'Parent Name' },
  { key: 'parentMobile', label: 'Parent Mobile' },
  { key: 'email', label: 'Email' },
] as const;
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
  const [editing, setEditing] = useState(false);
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
    setRows([]); setResults([]); setImported(false); setEditing(false); setError('');
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.xlsx') || file.size > 5 * 1024 * 1024) { setError('Choose an .xlsx file no larger than 5 MB.'); return; }
    try {
      const workbook = await loadExcelWorkbook(await file.arrayBuffer());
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
  const updateRow = (rowNumber: number, field: Exclude<keyof Row, 'rowNumber'>, value: string) => {
    if (busy || imported) return;
    setRows(current => current.map(row => row.rowNumber === rowNumber ? { ...row, [field]: value } : row));
    // Changes can also affect duplicate checks on other rows. Revalidate the
    // whole preview before allowing an import.
    setResults([]);
    setError('');
  };
  const submit = async (preview: boolean) => {
    if (busy || imported || (!preview && (editing || !results.some(result => result.status === 'valid')))) return;
    setBusy(true); setError('');
    try {
      const preparedRows = rows.map(row => ({
        ...row,
        ...Object.fromEntries(previewFields.map(({ key }) => [key, row[key].trim()])),
        dob: row.dob.trim().replace(/^(\d{2})\/(\d{2})\/(\d{4})$/, '$1-$2-$3'),
      }));
      const response = await fetch('/api/students/bulk-students', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ schoolId, password, rows: preparedRows, preview }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Upload failed.');
      setRows(preparedRows); setResults(data.results); setImported(!preview); setEditing(false);
      if (!preview) { setPassword(''); onImported(); }
    } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  return <div className="bg-white border rounded-xl p-5 space-y-3">
    <button type="button" onClick={() => setOpen(!open)} className="text-sm font-bold text-blue-700">{open ? 'Close bulk upload' : 'Bulk upload students'}</button>
    {open && <div className="space-y-3 text-xs">
      <p className="text-slate-600">Current registration cycle: 2026. Use Class 5 through Class 12 and dates in DD/MM/YYYY, DD-MM-YYYY or YYYY-MM-DD format. Fields marked * are required: Name, Class, Phone Number and DOB. Email is optional.</p>
      <button type="button" onClick={template} className="border rounded-lg px-3 py-2 font-bold">Download Excel template</button>
      <div className="flex items-center gap-3">
        <input ref={fileInput} type="file" accept=".xlsx" disabled={busy} aria-label="Choose Excel file" onChange={e => { const file = e.target.files?.[0]; setFileName(file?.name || ''); read(file); e.target.value = ''; }} className="sr-only" tabIndex={-1} />
        <button type="button" disabled={busy} onClick={() => fileInput.current?.click()} className="border border-slate-300 bg-white hover:bg-slate-50 rounded-lg px-3 py-2 font-bold disabled:opacity-50">Choose Excel file</button>
        <span className="text-slate-600">{fileName || 'No file selected'}</span>
      </div>
      <label className="block">School account password <input type="password" autoComplete="current-password" disabled={busy || imported} value={password} onChange={e => { setPassword(e.target.value); setResults([]); }} className="border rounded-lg p-2 ml-2" /></label>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {rows.length > 0 && <>
        <p>{rows.length} rows loaded. Review and correct student details before importing.</p>
        {!imported && <div className="flex flex-wrap items-center gap-2">
          <button type="button" disabled={busy} onClick={() => setEditing(!editing)} className="border rounded-lg px-3 py-2 font-bold disabled:opacity-50">{editing ? 'Done editing' : 'Edit preview'}</button>
          <button type="button" disabled={busy || !password} onClick={() => submit(true)} className="bg-blue-600 text-white rounded-lg px-3 py-2 disabled:opacity-50">{busy ? 'Processing…' : 'Validate and preview'}</button>
          <button type="button" disabled={busy || editing || !results.some(r => r.status === 'valid')} onClick={() => submit(false)} className="bg-blue-600 text-white rounded-lg px-3 py-2 disabled:opacity-50">Import valid students</button>
        </div>}
        {!imported && <p role="status" className="text-slate-600">{editing ? 'Edit the fields below, then validate the preview. Changes are saved only when you import.' : results.length === 0 ? 'Validate the preview before importing. Any edits require validation again.' : 'Review the validation results. Use Edit preview to correct any details.'}</p>}
        <div className="overflow-auto max-h-96 border rounded-lg">
          <table className="w-full text-left">
            <caption className="sr-only">Student upload preview</caption>
            <thead className="sticky top-0 bg-slate-50"><tr><th scope="col" className="p-2">Row</th>{previewFields.map(field => <th scope="col" key={field.key} className="p-2 whitespace-nowrap">{field.label}</th>)}<th scope="col" className="p-2">Status / details</th></tr></thead>
            <tbody>{rows.map(row => {
              const result = results.find(result => result.row === row.rowNumber);
              return <tr key={row.rowNumber} className="border-t align-top">
                <th scope="row" className="p-2 font-normal">{row.rowNumber}</th>
                {previewFields.map(({ key, label }) => <td key={key} className="p-2 min-w-36">
                  {editing ? key === 'classLevel' || key === 'gender' ? (
                    <select aria-label={`Row ${row.rowNumber} ${label.replace(' *', '')}`} value={row[key]} disabled={busy} onChange={event => updateRow(row.rowNumber, key, event.target.value)} className="w-full border rounded p-2 bg-white disabled:opacity-50">
                      {!(key === 'classLevel' ? classLevels : genders).includes(row[key]) && <option value={row[key]}>{row[key] || 'Choose class'}</option>}
                      {(key === 'classLevel' ? classLevels : genders).map(value => <option key={value} value={value}>{value || 'Not specified'}</option>)}
                    </select>
                  ) : (
                    <input aria-label={`Row ${row.rowNumber} ${label.replace(' *', '')}`} type={key === 'email' ? 'email' : 'text'} inputMode={key === 'mobile' || key === 'parentMobile' ? 'numeric' : undefined} placeholder={key === 'dob' ? 'DD/MM/YYYY' : undefined} value={row[key]} disabled={busy} onChange={event => updateRow(row.rowNumber, key, event.target.value)} className="w-full border rounded p-2 disabled:opacity-50" />
                  ) : row[key] || '—'}
                </td>)}
                <td className="p-2 min-w-52">{result ? <>{result.status}{result.error ? `: ${result.error}` : ''}</> : 'Not validated'}</td>
              </tr>;
            })}</tbody>
          </table>
        </div>
        {imported && <p className="font-bold">Imported: {results.filter(r => r.status === 'success').length} · Failed: {results.filter(r => r.status === 'failed').length} · Skipped: {results.filter(r => r.status === 'skipped').length}</p>}
      </>}
    </div>}
  </div>;
}
