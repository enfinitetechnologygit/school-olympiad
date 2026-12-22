import React from 'react';
import { createPortal } from 'react-dom';
import { Search, Download, Plus, Users, Printer } from 'lucide-react';
import { School, Student } from '../../../types';
import Combobox from '../../ui/Combobox';
import DatePicker from '../../ui/DatePicker';
import BulkStudentUpload from '../components/BulkStudentUpload';

const formatDateToDMY = (dateStr?: string): string => {
  if (!dateStr || dateStr.trim() === '') return '—';
  if (/^\d{2}-\d{2}-\d{4}$/.test(dateStr)) return dateStr;
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(dateStr)) return dateStr;
  const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (match) {
    return `${match[3]}-${match[2]}-${match[1]}`;
  }
  const parsed = Date.parse(dateStr);
  if (isNaN(parsed)) return dateStr;
  const d = new Date(parsed);
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${day}-${month}-${d.getFullYear()}`;
};

interface RosterTabProps {
  school: School;
  onImported: () => void;
  students: Student[];
  filteredStudents: Student[];
  searchTerm: string;
  setSearchTerm: (val: string) => void;
  classFilter: string;
  setClassFilter: (val: string) => void;
  handleDownloadRegistry: () => void;
  showAddForm: boolean;
  setShowAddForm: (val: boolean) => void;
  handleBackdoorRegister: (e: React.FormEvent) => void;
  
  // Registration form values & setters
  newName: string;
  setNewName: (val: string) => void;
  newClass: string;
  setNewClass: (val: string) => void;
  newGender: string;
  setNewGender: (val: string) => void;
  newDob: string;
  setNewDob: (val: string) => void;
  newEmail: string;
  setNewEmail: (val: string) => void;
  newMobile: string;
  setNewMobile: (val: string) => void;
  newParent: string;
  setNewParent: (val: string) => void;
}

export default function RosterTab({
  school,
  onImported,
  students,
  filteredStudents,
  searchTerm,
  setSearchTerm,
  classFilter,
  setClassFilter,
  handleDownloadRegistry,
  showAddForm,
  setShowAddForm,
  handleBackdoorRegister,
  newName,
  setNewName,
  newClass,
  setNewClass,
  newGender,
  setNewGender,
  newDob,
  setNewDob,
  newEmail,
  setNewEmail,
  newMobile,
  setNewMobile,
  newParent,
  setNewParent
}: RosterTabProps) {
  return (
    <div className="space-y-6">
      
      {/* Toolbar */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap items-end gap-3 flex-1">
          <div className="relative flex-1 min-w-48">
            <Search className="absolute left-3 top-3 w-4.5 h-4.5 text-slate-400" />
            <input
              type="text"
              aria-label="Search roster"
              placeholder="Filter standard, roll, or name..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-white border border-slate-200 focus:border-blue-500 rounded-xl p-2.5 pl-10 text-xs text-slate-800 focus:bg-white outline-none"
            />
          </div>
          <div className="w-40 shrink-0 text-xs font-semibold text-slate-600">
            <label htmlFor="roster-class-filter">Filter by class</label>
            <select
              id="roster-class-filter"
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="mt-1 w-full bg-white border border-slate-200 focus:border-blue-500 rounded-xl p-2.5 text-xs text-slate-800 outline-none"
            >
              <option value="ALL">All Classes</option>
              {["Class 5", "Class 6", "Class 7", "Class 8", "Class 9", "Class 10", "Class 11", "Class 12"].map((classLevel) => (
                <option key={classLevel} value={classLevel}>{classLevel}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            disabled={filteredStudents.length === 0}
            className="px-4 py-2 bg-white hover:bg-slate-50 border text-slate-700 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Printer className="w-4 h-4 text-slate-500" />
            Print table
          </button>
          <button
            onClick={handleDownloadRegistry}
            id="btn-download-roster"
            className="px-4 py-2 bg-white hover:bg-slate-50 border text-slate-700 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4 text-slate-500" />
            Download JSON Registry
          </button>

          <button
            onClick={() => setShowAddForm(!showAddForm)}
            id="btn-add-student-backdoor"
            className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer animate-fade-in"
          >
            <Plus className="w-4 h-4" />
            Office Registration Entry
          </button>
        </div>
      </div>

      <p role="status" className="text-xs text-slate-500">Showing {filteredStudents.length} of {students.length} students{classFilter !== 'ALL' ? ` · ${classFilter}` : ''}</p>

      <BulkStudentUpload schoolId={school.id} onImported={onImported} />

      {/* Add Student Form overlay block */}
      {showAddForm && (
        <form onSubmit={handleBackdoorRegister} className="bg-white border border-blue-100 rounded-xl p-5 space-y-4">
          <h4 className="text-sm font-bold font-display text-blue-950">Add Student (Direct School Register Authorization)</h4>
          <p className="text-[11px] text-slate-500">Links candidate automatically under approved campus parameters without requiring individual verification steps.</p>
          
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label htmlFor="roster-student-name" className="text-[10px] text-slate-500 font-bold block">Candidate Full Name</label>
              <input 
                id="roster-student-name"
                type="text" required placeholder="e.g. Ramesh Chandra"
                value={newName} onChange={(e) => setNewName(e.target.value)}
                className="w-full mt-1 border rounded-lg p-2 text-xs"
              />
            </div>

            <div>
              <label htmlFor="roster-student-class" className="text-[10px] text-slate-500 font-bold block">Class Level (5-12)</label>
              <Combobox
                id="roster-student-class"
                options={["Class 5", "Class 6", "Class 7", "Class 8", "Class 9", "Class 10", "Class 11", "Class 12"].map((cl) => ({ value: cl, label: cl }))}
                value={newClass}
                onChange={setNewClass}
                placeholder="Choose Class"
              />
            </div>

            <div>
              <label htmlFor="roster-student-gender" className="text-[10px] text-slate-500 font-bold block">Gender</label>
              <Combobox
                id="roster-student-gender"
                options={[
                  { value: "Male", label: "Male" },
                  { value: "Female", label: "Female" },
                  { value: "Other", label: "Other" }
                ]}
                value={newGender}
                onChange={setNewGender}
                placeholder="Gender"
              />
            </div>

            <div>
              <label htmlFor="roster-student-dob" className="text-[10px] text-slate-500 font-bold block">Candidate DOB</label>
              <DatePicker
                id="roster-student-dob"
                value={newDob}
                onChange={setNewDob}
                placeholder="Candidate DOB"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="roster-student-email" className="text-[10px] text-slate-500 font-bold block">Email Address (optional)</label>
              <input 
                id="roster-student-email"
                type="email" placeholder="e.g. ramesh@example.com"
                value={newEmail} onChange={(e) => setNewEmail(e.target.value)}
                className="w-full mt-1 border rounded-lg p-2 text-xs"
              />
            </div>
            <div>
              <label htmlFor="roster-student-mobile" className="text-[10px] text-slate-500 font-bold block">Contact Mobile Number</label>
              <input 
                id="roster-student-mobile"
                type="tel" required placeholder="Contact Mobile"
                value={newMobile} onChange={(e) => setNewMobile(e.target.value)}
                className="w-full mt-1 border rounded-lg p-2 text-xs"
              />
            </div>
            <div>
              <label htmlFor="roster-student-parent" className="text-[10px] text-slate-500 font-bold block">Parent/Guardian Name</label>
              <input 
                id="roster-student-parent"
                type="text" required placeholder="Father or Mother name"
                value={newParent} onChange={(e) => setNewParent(e.target.value)}
                className="w-full mt-1 border rounded-lg p-2 text-xs"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowAddForm(false)} className="px-4 py-1.5 border text-xs rounded-lg cursor-pointer">Cancel</button>
            <button type="submit" className="px-5 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-lg cursor-pointer">Create Registration</button>
          </div>
        </form>
      )}

      {/* Students listing grid */}
      <div className="bg-white border rounded-2xl overflow-x-auto shadow-sm">
        {filteredStudents.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Users className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm font-semibold text-slate-500">No matching student registrations inside your campus link.</p>
          </div>
        ) : (
          <StudentRosterTable students={filteredStudents} />
        )}
      </div>

      {createPortal(
        <section className="school-roster-print" aria-label="Printable student roster">
          <h1>{school.name}</h1>
          <h2>Student Roster</h2>
          <p>{classFilter === 'ALL' ? 'All Classes' : classFilter} · {filteredStudents.length} students{searchTerm.trim() ? ` · Search: ${searchTerm.trim()}` : ''}</p>
          <StudentRosterTable students={filteredStudents} />
        </section>,
        document.body
      )}
    </div>
  );
}

function StudentRosterTable({ students }: { students: Student[] }) {
  return (
    <table className="w-full text-left font-sans text-xs">
      <thead>
        <tr className="bg-slate-50 text-slate-600 font-bold border-b uppercase text-[9px] tracking-wider">
          <th className="p-4">Enrollment Candidate Detail</th>
          <th className="p-4">Class Standard</th>
          <th className="p-4">DOB</th>
          <th className="p-4">Contact Info</th>
          <th className="p-4">Parent/Guardian</th>
          <th className="p-4">Admit Serial</th>
          <th className="p-4">Payment Status</th>
        </tr>
      </thead>
      <tbody className="divide-y">
        {students.map((st) => (
          <tr key={st.id} className="hover:bg-slate-50/40">
            <td className="p-4">
              <p className="font-extrabold text-slate-900">{st.name}</p>
              <p className="text-[10px] font-mono text-blue-600 font-bold mt-0.5">{st.id}</p>
            </td>
            <td className="p-4 font-semibold text-slate-700">{st.classLevel}</td>
            <td className="p-4 font-mono font-medium text-slate-700">{formatDateToDMY(st.dob)}</td>
            <td className="p-4">
              <p className="text-[11px] text-slate-600 font-light">{st.email}</p>
              <p className="text-[10px] text-slate-400 mt-0.5 font-mono">Mob: {st.mobile || "—"}</p>
            </td>
            <td className="p-4 font-semibold text-slate-700">{st.parentName || "—"}</td>
            <td className="p-4 font-mono font-bold text-slate-500">{st.admitCardNumber || "—"}</td>
            <td className="p-4">
              {st.paymentStatus === 'COMPLETED' ? (
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] font-black px-2 py-0.5 rounded-full uppercase tracking-wide">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block"></span>
                    Paid ✓
                  </span>
                  {st.paymentId && (
                    <p className="text-[9px] font-mono text-slate-400">{st.paymentId}</p>
                  )}
                  {st.paymentDate && (
                    <p className="text-[9px] text-slate-400">{new Date(st.paymentDate).toLocaleDateString('en-IN')}</p>
                  )}
                </div>
              ) : (
                <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-700 border border-amber-200 text-[9px] font-black px-2 py-0.5 rounded-full uppercase tracking-wide">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse inline-block"></span>
                  Pending
                </span>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
