"use client";

// The admin dashboard. It runs entirely in the browser against the Supabase
// anon key - the passcode gate in page.tsx only controls who can SEE this
// page, it does not change what the database allows. See the RLS note in
// supabase/schema.sql.
//
// Data flow:
//   mount -> fetch students + attendance (joined to students) -> render tables
//   filters -> client-side filtering of the already-fetched rows
//   Export CSV -> serialise the *filtered* rows and trigger a download

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { logoutAction } from "./actions";

type StudentRow = {
  id: string;
  student_id: string;
  full_name: string;
  department: string | null;
  year_of_study: number | null;
  created_at: string;
};

type AttendanceRow = {
  id: string;
  class_date: string; // YYYY-MM-DD
  status: "present" | "absent" | "late";
  scanned_at: string;
  // PostgREST returns the embedded `students` row under this key. It is an
  // array when the relationship looks to-many, an object when to-one - the
  // FK on attendance.student_id makes it to-one, but we normalise below just
  // in case.
  students:
    | { student_id: string; full_name: string; department: string | null }
    | { student_id: string; full_name: string; department: string | null }[]
    | null;
};

type Notice = { kind: "error" | "success"; text: string };

const STATUS_STYLES: Record<AttendanceRow["status"], string> = {
  present: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  absent: "bg-red-50 text-red-700 ring-red-600/20",
  late: "bg-amber-50 text-amber-700 ring-amber-600/20",
};

function todayIso(): string {
  return new Date().toLocaleDateString("en-CA");
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Neutralise spreadsheet formula injection: a cell starting with =, +, - or @
// is executed as a formula when the CSV is opened in Excel.
function csvCell(value: string | number | null | undefined): string {
  let s = value == null ? "" : String(value);
  if (/^[=+\-@]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export default function AdminDashboard() {
  const router = useRouter();
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [exporting, startExport] = useTransition();

  // Filter state
  const [studentSearch, setStudentSearch] = useState("");
  const [dateFilter, setDateFilter] = useState(todayIso());
  const [recordSearch, setRecordSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setNotice(null);

      const [studentsRes, attendanceRes] = await Promise.all([
        supabase
          .from("students")
          .select("id, student_id, full_name, department, year_of_study, created_at")
          .order("full_name"),
        supabase
          .from("attendance")
          .select(
            "id, class_date, status, scanned_at, students(student_id, full_name, department)"
          )
          .order("class_date", { ascending: false })
          .order("scanned_at", { ascending: false })
          .limit(2000),
      ]);

      if (cancelled) return;

      const firstError = studentsRes.error ?? attendanceRes.error;
      if (firstError) {
        setNotice({
          kind: "error",
          text: `Could not load data: ${firstError.message}`,
        });
      }

      setStudents((studentsRes.data as StudentRow[] | null) ?? []);
      setAttendance((attendanceRes.data as AttendanceRow[] | null) ?? []);
      setLoading(false);
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  // Normalise the embedded student row to a single object (or null).
  function studentOf(row: AttendanceRow) {
    const s = row.students;
    if (Array.isArray(s)) return s[0] ?? null;
    return s;
  }

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.full_name.toLowerCase().includes(q) ||
        s.student_id.toLowerCase().includes(q) ||
        (s.department ?? "").toLowerCase().includes(q)
    );
  }, [students, studentSearch]);

  const filteredAttendance = useMemo(() => {
    const q = recordSearch.trim().toLowerCase();
    return attendance.filter((row) => {
      if (dateFilter && row.class_date !== dateFilter) return false;
      if (statusFilter !== "all" && row.status !== statusFilter) return false;
      if (q) {
        const s = studentOf(row);
        const haystack = `${s?.student_id ?? ""} ${s?.full_name ?? ""}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [attendance, dateFilter, recordSearch, statusFilter]);

  // Stats are computed from the full (unfiltered) sets so the cards stay
  // stable while the user types in the search boxes.
  const stats = useMemo(() => {
    const today = todayIso();
    const todayRows = attendance.filter((r) => r.class_date === today);
    return {
      totalStudents: students.length,
      presentToday: todayRows.filter((r) => r.status === "present").length,
      recordsToday: todayRows.length,
      totalRecords: attendance.length,
    };
  }, [students, attendance]);

  function handleExportCsv() {
    startExport(async () => {
      const header = [
        "Date",
        "Student ID",
        "Name",
        "Department",
        "Status",
        "Scanned At",
      ];
      const lines = filteredAttendance.map((row) => {
        const s = studentOf(row);
        return [
          row.class_date,
          s?.student_id ?? "",
          s?.full_name ?? "(deleted student)",
          s?.department ?? "",
          row.status,
          formatDateTime(row.scanned_at),
        ]
          .map(csvCell)
          .join(",");
      });

      const csv = [header.map(csvCell).join(","), ...lines].join("\r\n");
      const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `attendance-${dateFilter || "all"}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice({
        kind: "success",
        text: `Exported ${filteredAttendance.length} record${
          filteredAttendance.length === 1 ? "" : "s"
        } to CSV.`,
      });
    });
  }

  const statCards = [
    { label: "Registered students", value: stats.totalStudents },
    { label: "Present today", value: stats.presentToday },
    { label: "Records today", value: stats.recordsToday },
    { label: "Total records", value: stats.totalRecords },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold text-stone-900">Admin</h1>
          <p className="text-sm text-stone-500">
            Attendance overview, student records and exports.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            startExport(async () => {
              await logoutAction();
              router.refresh();
            });
          }}
          className="rounded-md border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 transition hover:bg-stone-50"
        >
          Sign out
        </button>
      </div>

      {notice ? (
        <p
          className={`rounded-md px-4 py-3 text-sm ${
            notice.kind === "error"
              ? "bg-red-50 text-red-700"
              : "bg-emerald-50 text-emerald-700"
          }`}
        >
          {notice.text}
        </p>
      ) : null}

      {/* ---- Stats ---- */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {statCards.map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm"
          >
            <p className="text-xs font-medium uppercase tracking-wide text-stone-500">
              {card.label}
            </p>
            <p className="mt-1 text-2xl font-semibold text-stone-900">
              {loading ? "…" : card.value}
            </p>
          </div>
        ))}
      </div>

      {/* ---- Students ---- */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-stone-900">Students</h2>
          <input
            type="search"
            value={studentSearch}
            onChange={(e) => setStudentSearch(e.target.value)}
            placeholder="Search name, ID or department…"
            className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/10 sm:w-72"
          />
        </div>

        <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-stone-200 text-left text-xs uppercase tracking-wide text-stone-500">
                <th className="px-4 py-3 font-medium">Student ID</th>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Department</th>
                <th className="px-4 py-3 font-medium">Year</th>
                <th className="px-4 py-3 font-medium">Registered</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-stone-400">
                    Loading students…
                  </td>
                </tr>
              ) : filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-stone-400">
                    {studentSearch
                      ? "No students match your search."
                      : "No students registered yet."}
                  </td>
                </tr>
              ) : (
                filteredStudents.map((s) => (
                  <tr
                    key={s.id}
                    className="border-b border-stone-100 last:border-0 hover:bg-stone-50"
                  >
                    <td className="px-4 py-3 font-mono text-xs text-stone-700">
                      {s.student_id}
                    </td>
                    <td className="px-4 py-3 font-medium text-stone-900">
                      {s.full_name}
                    </td>
                    <td className="px-4 py-3 text-stone-600">
                      {s.department ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-stone-600">
                      {s.year_of_study ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-stone-500">
                      {new Date(s.created_at).toLocaleDateString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {!loading ? (
          <p className="text-xs text-stone-400">
            Showing {filteredStudents.length} of {students.length} students.
          </p>
        ) : null}
      </section>

      {/* ---- Attendance records ---- */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-stone-900">
            Attendance records
          </h2>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={exporting || filteredAttendance.length === 0}
            className="rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-stone-300"
          >
            {exporting ? "Exporting…" : "Export CSV"}
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="rounded-md border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/10"
            aria-label="Filter by date"
          />
          <input
            type="search"
            value={recordSearch}
            onChange={(e) => setRecordSearch(e.target.value)}
            placeholder="Search student ID or name…"
            className="min-w-52 flex-1 rounded-md border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/10 sm:max-w-72"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-md border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-700"
            aria-label="Filter by status"
          >
            <option value="all">All statuses</option>
            <option value="present">Present</option>
            <option value="absent">Absent</option>
            <option value="late">Late</option>
          </select>
        </div>

        <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-stone-200 text-left text-xs uppercase tracking-wide text-stone-500">
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Student</th>
                <th className="px-4 py-3 font-medium">Department</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Scanned at</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-stone-400">
                    Loading attendance…
                  </td>
                </tr>
              ) : filteredAttendance.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-stone-400">
                    No attendance records match the current filters.
                  </td>
                </tr>
              ) : (
                filteredAttendance.map((row) => {
                  const s = studentOf(row);
                  return (
                    <tr
                      key={row.id}
                      className="border-b border-stone-100 last:border-0 hover:bg-stone-50"
                    >
                      <td className="px-4 py-3 font-mono text-xs text-stone-700">
                        {row.class_date}
                      </td>
                      <td className="px-4 py-3">
                        <span className="block font-medium text-stone-900">
                          {s?.full_name ?? "(deleted student)"}
                        </span>
                        <span className="block font-mono text-xs text-stone-500">
                          {s?.student_id ?? "—"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-stone-600">
                        {s?.department ?? "—"}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${STATUS_STYLES[row.status]}`}
                        >
                          {row.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-stone-500">
                        {formatDateTime(row.scanned_at)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        {!loading ? (
          <p className="text-xs text-stone-400">
            Showing {filteredAttendance.length} of {attendance.length} records
            (latest 2000 loaded).
          </p>
        ) : null}
      </section>
    </div>
  );
}
