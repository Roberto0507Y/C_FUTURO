import { useMemo, useState } from "react";

type UserRow = {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  role: string;
  created_at?: string;
};

type CourseRow = {
  id: number;
  name: string;
  code: string;
  created_at?: string;
  status?: string | null;
  teacher_first_name?: string | null;
  teacher_last_name?: string | null;
  teacher_email?: string | null;
};

type PaymentRow = {
  id: number;
  course_id: number;
  student_id?: number;
  amount: number;
  payment_date: string | null;
  status: string;
  course_name?: string;
  course_code?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
};

type RangeMode = "6" | "12" | "custom";

type TeacherKey = {
  id: string;
  name: string;
  email?: string;
};

function classNames(...xs: Array<string | false | undefined | null>) {
  return xs.filter(Boolean).join(" ");
}

function safeLower(v: any) {
  return String(v ?? "").toLowerCase();
}

function safeDate(v: any): Date | null {
  if (!v) return null;
  const d = new Date(String(v));
  if (Number.isNaN(d.getTime())) return null;
  return d;
}

function monthKey(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

function monthLabel(key: string) {
  const [y, m] = key.split("-");
  return `${m}/${String(y).slice(-2)}`;
}

function clamp(n: number, a: number, b: number) {
  return Math.max(a, Math.min(b, n));
}

function formatMoney(n: number) {
  const value = Number(n || 0);
  try {
    return new Intl.NumberFormat("es-GT", { style: "currency", currency: "GTQ" }).format(value);
  } catch {
    return `Q${value.toFixed(2)}`;
  }
}

function formatDelta(n: number) {
  const sign = n > 0 ? "+" : "";
  return `${sign}${n}`;
}

function formatMonthInputToKey(v: string) {
  if (!v) return "";
  const [y, m] = String(v).split("-");
  if (!y || !m) return "";
  return `${y}-${m}`;
}

function makeKeysFromMonths(months: number) {
  const now = new Date();
  const out: string[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const x = new Date(now);
    x.setMonth(now.getMonth() - i);
    out.push(monthKey(x));
  }
  return out;
}

function makeKeysCustom(fromKey: string, toKey: string) {
  if (!fromKey || !toKey) return [] as string[];
  const [fy, fm] = fromKey.split("-").map((x) => Number(x));
  const [ty, tm] = toKey.split("-").map((x) => Number(x));
  if (!Number.isFinite(fy) || !Number.isFinite(fm) || !Number.isFinite(ty) || !Number.isFinite(tm)) return [];

  const start = new Date(fy, clamp(fm, 1, 12) - 1, 1);
  const end = new Date(ty, clamp(tm, 1, 12) - 1, 1);
  if (start.getTime() > end.getTime()) return [];

  const out: string[] = [];
  const cur = new Date(start);
  while (cur.getTime() <= end.getTime()) {
    out.push(monthKey(cur));
    cur.setMonth(cur.getMonth() + 1);
  }
  return out;
}

function makeMonthSeries(keys: string[], dates: Array<string | null | undefined>) {
  const map = new Map<string, number>();
  for (const k of keys) map.set(k, 0);
  for (const s of dates) {
    const d = safeDate(s);
    if (!d) continue;
    const k = monthKey(d);
    if (map.has(k)) map.set(k, (map.get(k) || 0) + 1);
  }
  return keys.map((k) => map.get(k) || 0);
}

function makeMonthSumSeries(keys: string[], rows: Array<{ date: string | null | undefined; amount: number }>) {
  const map = new Map<string, number>();
  for (const k of keys) map.set(k, 0);
  for (const r of rows) {
    const d = safeDate(r.date);
    if (!d) continue;
    const k = monthKey(d);
    if (map.has(k)) map.set(k, (map.get(k) || 0) + Number(r.amount || 0));
  }
  return keys.map((k) => map.get(k) || 0);
}

function initials(name: string) {
  const parts = String(name || "").trim().split(/\s+/g).filter(Boolean);
  return parts.map((p) => p[0]).slice(0, 2).join("").toUpperCase() || "CF";
}

function MetricCard({
  label,
  value,
  hint,
  delta,
  icon,
  tone = "blue",
}: {
  label: string;
  value: string;
  hint?: string;
  delta?: { value: number; caption: string };
  icon: React.ReactNode;
  tone?: "blue" | "green" | "amber" | "slate";
}) {
  const chipTone =
    tone === "green"
      ? "bg-emerald-50 text-emerald-700 ring-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-200 dark:ring-emerald-500/20"
      : tone === "amber"
        ? "bg-amber-50 text-amber-800 ring-amber-100 dark:bg-amber-500/10 dark:text-amber-200 dark:ring-amber-500/20"
        : tone === "slate"
          ? "bg-slate-100 text-slate-700 ring-slate-200 dark:bg-slate-800 dark:text-gray-200 dark:ring-white/10"
          : "bg-blue-50 text-blue-700 ring-blue-100 dark:bg-blue-500/10 dark:text-blue-200 dark:ring-blue-500/20";

  return (
    <div className="rounded-2xl bg-white shadow-sm ring-1 ring-gray-100 p-5 transition hover:shadow-md dark:bg-slate-900 dark:ring-white/10">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">{label}</div>
          <div className="mt-2 text-3xl font-extrabold tracking-tight text-gray-900 dark:text-gray-100">{value}</div>
          {hint ? <div className="mt-1 text-sm text-gray-600 dark:text-gray-400">{hint}</div> : null}

          {delta ? (
            <div className="mt-3 inline-flex items-center gap-2">
              <span className={classNames("inline-flex items-center rounded-full px-2.5 py-1 text-xs font-extrabold ring-1", chipTone)}>
                {formatDelta(delta.value)}
              </span>
              <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">{delta.caption}</span>
            </div>
          ) : null}
        </div>

        <div className="shrink-0">
          <div className={classNames("w-11 h-11 rounded-2xl ring-1 flex items-center justify-center", chipTone)}>{icon}</div>
        </div>
      </div>
    </div>
  );
}

function Card({ title, subtitle, children, right }: { title: string; subtitle?: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-white shadow-sm ring-1 ring-gray-100 overflow-hidden dark:bg-slate-900 dark:ring-white/10">
      <div className="px-5 py-4 border-b border-gray-100 dark:border-white/10 flex items-start justify-between gap-3">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Analítica</div>
          <div className="mt-1 text-base font-extrabold text-gray-900 dark:text-gray-100">{title}</div>
          {subtitle ? <div className="mt-1 text-sm text-gray-600 dark:text-gray-400">{subtitle}</div> : null}
        </div>
        {right ? <div className="shrink-0">{right}</div> : null}
      </div>
      <div className="p-5">{children}</div>
    </div>
  );
}

function Bars({
  labels,
  values,
  tone = "blue",
  unit,
}: {
  labels: string[];
  values: number[];
  tone?: "blue" | "green" | "amber" | "slate";
  unit?: "count" | "money";
}) {
  const max = Math.max(1, ...values.map((v) => Number(v || 0)));
  const [hover, setHover] = useState<number | null>(null);

  const barCls =
    tone === "green"
      ? "bg-emerald-500/80"
      : tone === "amber"
        ? "bg-amber-500/80"
        : tone === "slate"
          ? "bg-slate-500/70"
          : "bg-blue-600/80";

  const valueLabel = (v: number) => (unit === "money" ? formatMoney(v) : String(Math.round(v)));

  return (
    <div className="mt-4 relative">
      {hover != null ? (
        <div className="absolute -top-10 left-0 right-0 flex justify-center pointer-events-none">
          <div className="rounded-xl bg-white px-3 py-2 text-xs font-extrabold text-gray-900 shadow-lg ring-1 ring-gray-200 dark:bg-slate-950 dark:text-gray-100 dark:ring-white/10">
            {labels[hover]}: {valueLabel(values[hover] || 0)}
          </div>
        </div>
      ) : null}

      <div className="h-32 flex items-end gap-2">
        {values.map((v, i) => {
          const h = Math.round((Math.max(0, Number(v || 0)) / max) * 100);
          return (
            <button
              key={labels[i] + String(i)}
              type="button"
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              className="group flex-1 min-w-[24px] flex flex-col items-center gap-2 focus:outline-none"
            >
              <div
                className={classNames("w-full rounded-xl", barCls, "shadow-sm transition-all duration-500", "group-hover:opacity-95")}
                style={{ height: `${h}%` }}
              />
              <div className="text-[11px] font-semibold text-gray-500 dark:text-gray-400">{labels[i]}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Select({
  value,
  onChange,
  options,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  options: Array<{ value: string; label: string }>;
  placeholder: string;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full rounded-xl bg-white ring-1 ring-gray-200 px-3 py-2.5 text-sm font-semibold text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-100 dark:bg-slate-950/40 dark:text-gray-100 dark:ring-white/10 dark:focus:ring-blue-500/30"
    >
      <option value="">{placeholder}</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

function downloadTextFile(name: string, content: string, mime = "text/plain") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function toCsv(rows: Array<Record<string, any>>) {
  const set = new Set<string>();
  for (const r of rows) {
    Object.keys(r || {}).forEach((k) => set.add(k));
  }
  const keys = [...set];

  const esc = (v: any) => {
    const s = String(v ?? "");
    if (/[\n\r,"]/g.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };

  const head = keys.map(esc).join(",");
  const body = rows.map((r) => keys.map((k) => esc((r as any)[k])).join(",")).join("\n");
  return head + "\n" + body;
}

export default function AdminReportsSection({
  users,
  courses,
  payments,
}: {
  users: UserRow[];
  courses: CourseRow[];
  payments: PaymentRow[];
}) {
  const [rangeMode, setRangeMode] = useState<RangeMode>("6");
  const [customFrom, setCustomFrom] = useState<string>("");
  const [customTo, setCustomTo] = useState<string>("");
  const [courseId, setCourseId] = useState<string>("");
  const [teacherId, setTeacherId] = useState<string>("");

  const activeCourses = useMemo(
    () => courses.filter((c) => safeLower(c.status) !== "cancelado"),
    [courses]
  );

  const teachers = useMemo(() => {
    const map = new Map<string, TeacherKey>();
    for (const c of activeCourses) {
      const name = `${c.teacher_first_name || ""} ${c.teacher_last_name || ""}`.trim();
      const email = String(c.teacher_email || "").trim();
      const id = (email || name || "").toLowerCase();
      if (!id) continue;
      if (!map.has(id)) map.set(id, { id, name: name || email, email });
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [activeCourses]);

  const selectedCourse = useMemo(() => {
    const id = Number(courseId);
    if (!Number.isFinite(id)) return null;
    return activeCourses.find((c) => c.id === id) || null;
  }, [courseId, activeCourses]);

  const keys = useMemo(() => {
    if (rangeMode === "custom") {
      const fromKey = formatMonthInputToKey(customFrom);
      const toKey = formatMonthInputToKey(customTo);
      const list = makeKeysCustom(fromKey, toKey);
      return list.length ? list : makeKeysFromMonths(6);
    }
    const n = rangeMode === "12" ? 12 : 6;
    return makeKeysFromMonths(n);
  }, [rangeMode, customFrom, customTo]);

  const labels = useMemo(() => keys.map(monthLabel), [keys]);

  const students = useMemo(
    () => users.filter((u) => {
      const r = safeLower(u.role);
      return r === "alumno" || r === "student";
    }),
    [users]
  );

  const paidPaymentsAll = useMemo(
    () => payments.filter((p) => safeLower(p.status) === "pagado"),
    [payments]
  );

  const filteredCourses = useMemo(() => {
    return activeCourses.filter((c) => {
      if (teacherId) {
        const name = `${c.teacher_first_name || ""} ${c.teacher_last_name || ""}`.trim().toLowerCase();
        const email = String(c.teacher_email || "").toLowerCase();
        const id = (email || name).trim();
        if (id !== teacherId) return false;
      }
      if (courseId) return String(c.id) === courseId;
      return true;
    });
  }, [activeCourses, teacherId, courseId]);

  const filteredCourseIds = useMemo(() => new Set(filteredCourses.map((c) => c.id)), [filteredCourses]);

  const paidPayments = useMemo(() => {
    return paidPaymentsAll.filter((p) => filteredCourseIds.has(Number(p.course_id)));
  }, [paidPaymentsAll, filteredCourseIds]);

  const newStudentsByMonth = useMemo(() => makeMonthSeries(keys, students.map((u) => u.created_at)), [keys, students]);
  const newCoursesByMonth = useMemo(() => makeMonthSeries(keys, filteredCourses.map((c) => c.created_at)), [keys, filteredCourses]);
  const paymentsByMonth = useMemo(() => makeMonthSeries(keys, paidPayments.map((p) => p.payment_date)), [keys, paidPayments]);
  const revenueByMonth = useMemo(
    () => makeMonthSumSeries(keys, paidPayments.map((p) => ({ date: p.payment_date, amount: Number(p.amount || 0) }))),
    [keys, paidPayments]
  );

  const totalRevenue = useMemo(() => revenueByMonth.reduce((a, b) => a + b, 0), [revenueByMonth]);

  const monthDelta = (series: number[]) => {
    const last = series.length ? series[series.length - 1] : 0;
    const prev = series.length > 1 ? series[series.length - 2] : 0;
    return Math.round(last - prev);
  };

  const topCoursesByRevenue = useMemo(() => {
    const map = new Map<number, number>();
    for (const p of paidPayments) map.set(p.course_id, (map.get(p.course_id) || 0) + Number(p.amount || 0));
    const byId = new Map(activeCourses.map((c) => [c.id, c]));
    return [...map.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([courseId, amount]) => ({ course: byId.get(courseId), amount }));
  }, [paidPayments, activeCourses]);

  const topCoursesByStudents = useMemo(() => {
    const map = new Map<number, Set<number>>();
    for (const p of paidPayments) {
      const sid = Number((p as any).student_id);
      if (!Number.isFinite(sid)) continue;
      if (!map.has(p.course_id)) map.set(p.course_id, new Set<number>());
      map.get(p.course_id)!.add(sid);
    }
    const byId = new Map(activeCourses.map((c) => [c.id, c]));
    return [...map.entries()]
      .map(([courseId, set]) => ({ course: byId.get(courseId), students: set.size }))
      .sort((a, b) => b.students - a.students)
      .slice(0, 8);
  }, [paidPayments, activeCourses]);

  const activity = useMemo(() => {
    const studentRegs = students
      .map((u) => ({
        kind: "Nuevo alumno",
        when: u.created_at || null,
        title: `${u.first_name} ${u.last_name}`.trim() || u.email,
        sub: u.email,
      }))
      .filter((x) => !!x.when);

    const courseCreates = filteredCourses
      .map((c) => ({
        kind: "Curso creado",
        when: c.created_at || null,
        title: c.name,
        sub: `Codigo: ${c.code}`,
      }))
      .filter((x) => !!x.when);

    const payEvents = paidPayments
      .map((p) => ({
        kind: "Pago confirmado",
        when: p.payment_date || null,
        title: (p.first_name ? `${p.first_name} ${p.last_name || ""}`.trim() : p.email) || "Pago",
        sub: `${p.course_name || "Curso"} · ${formatMoney(Number(p.amount || 0))}`,
      }))
      .filter((x) => !!x.when);

    const all = [...studentRegs, ...courseCreates, ...payEvents];
    all.sort((a, b) => {
      const ta = safeDate(a.when)?.getTime() || 0;
      const tb = safeDate(b.when)?.getTime() || 0;
      return tb - ta;
    });

    return all.slice(0, 10);
  }, [students, filteredCourses, paidPayments]);

  const funnel = useMemo(() => {
    const registered = students.length;
    const paidStudentIds = new Set<number>();
    for (const p of paidPayments) {
      const sid = Number((p as any).student_id);
      if (Number.isFinite(sid)) paidStudentIds.add(sid);
    }
    const enrolledApprox = paidStudentIds.size;
    const paidCount = paidPayments.length;

    return {
      registered,
      enrolledApprox,
      paidCount,
      completed: null as number | null,
    };
  }, [students, paidPayments]);

  const exportCsv = () => {
    const now = new Date();
    const stamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

    const summaryRows = keys.map((k, idx) => ({
      mes: k,
      etiqueta: labels[idx],
      alumnos_nuevos: newStudentsByMonth[idx] || 0,
      cursos_nuevos: newCoursesByMonth[idx] || 0,
      pagos_confirmados: paymentsByMonth[idx] || 0,
      ingresos: Number(revenueByMonth[idx] || 0).toFixed(2),
    }));

    const topRevenueRows = topCoursesByRevenue.map((x, i) => ({
      rank: i + 1,
      curso: x.course?.name || "(Curso eliminado)",
      codigo: x.course?.code || "-",
      ingresos: Number(x.amount || 0).toFixed(2),
    }));

    const topStudentsRows = topCoursesByStudents.map((x, i) => ({
      rank: i + 1,
      curso: x.course?.name || "(Curso eliminado)",
      codigo: x.course?.code || "-",
      alumnos_unicos_pagado: x.students,
    }));

    const rows = [
      { seccion: "resumen" },
      ...summaryRows,
      { seccion: "top_ingresos" },
      ...topRevenueRows,
      { seccion: "top_alumnos" },
      ...topStudentsRows,
    ];

    const csv = toCsv(rows as any);
    downloadTextFile(`cfuturo-reportes-${stamp}.csv`, csv, "text/csv;charset=utf-8");
  };

  const courseOptions = useMemo(
    () =>
      activeCourses
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((c) => ({ value: String(c.id), label: `${c.name} (${c.code})` })),
    [activeCourses]
  );

  const teacherOptions = useMemo(
    () => teachers.map((t) => ({ value: t.id, label: t.email ? `${t.name} · ${t.email}` : t.name })),
    [teachers]
  );

  const headerRight = (
    <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
      <button
        type="button"
        onClick={exportCsv}
        className="px-4 py-2.5 rounded-xl bg-blue-600 text-white font-extrabold hover:bg-blue-700 shadow-sm ring-1 ring-blue-700/20"
      >
        Exportar CSV
      </button>
      <button
        type="button"
        disabled
        className="px-4 py-2.5 rounded-xl bg-white text-gray-900 font-extrabold ring-1 ring-gray-200 opacity-60 dark:bg-slate-950/40 dark:text-gray-100 dark:ring-white/10"
        title="Disponible pronto"
      >
        Excel
      </button>
      <button
        type="button"
        disabled
        className="px-4 py-2.5 rounded-xl bg-white text-gray-900 font-extrabold ring-1 ring-gray-200 opacity-60 dark:bg-slate-950/40 dark:text-gray-100 dark:ring-white/10"
        title="Disponible pronto"
      >
        PDF
      </button>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Analítica</div>
          <div className="mt-1 text-xl sm:text-2xl font-extrabold tracking-tight text-gray-900 dark:text-gray-100">Reportes de la plataforma</div>
          <div className="mt-1 text-sm text-gray-600 dark:text-gray-300 max-w-2xl">
            Visualiza crecimiento, pagos confirmados e ingresos. Aplica filtros por curso y maestro para auditorías rápidas.
          </div>
        </div>
        {headerRight}
      </div>

      <div className="rounded-2xl bg-white shadow-sm ring-1 ring-gray-100 p-5 dark:bg-slate-900 dark:ring-white/10">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          <div>
            <div className="text-xs font-extrabold text-gray-700 dark:text-gray-300">Rango</div>
            <select
              value={rangeMode}
              onChange={(e) => setRangeMode(e.target.value as RangeMode)}
              className="mt-1 w-full rounded-xl bg-white ring-1 ring-gray-200 px-3 py-2.5 text-sm font-semibold text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-100 dark:bg-slate-950/40 dark:text-gray-100 dark:ring-white/10 dark:focus:ring-blue-500/30"
            >
              <option value="6">Ultimos 6 meses</option>
              <option value="12">Ultimos 12 meses</option>
              <option value="custom">Personalizado</option>
            </select>
          </div>

          <div>
            <div className="text-xs font-extrabold text-gray-700 dark:text-gray-300">Curso</div>
            <div className="mt-1">
              <Select value={courseId} onChange={setCourseId} options={courseOptions} placeholder="Todos los cursos" />
            </div>
          </div>

          <div>
            <div className="text-xs font-extrabold text-gray-700 dark:text-gray-300">Maestro</div>
            <div className="mt-1">
              <Select value={teacherId} onChange={setTeacherId} options={teacherOptions} placeholder="Todos los maestros" />
            </div>
          </div>

          <div className="flex items-end">
            {rangeMode === "custom" ? (
              <div className="w-full grid grid-cols-2 gap-3">
                <div>
                  <div className="text-xs font-extrabold text-gray-700 dark:text-gray-300">Desde</div>
                  <input
                    type="month"
                    value={customFrom}
                    onChange={(e) => setCustomFrom(e.target.value)}
                    className="mt-1 w-full rounded-xl bg-white ring-1 ring-gray-200 px-3 py-2.5 text-sm font-semibold text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-100 dark:bg-slate-950/40 dark:text-gray-100 dark:ring-white/10 dark:focus:ring-blue-500/30"
                  />
                </div>
                <div>
                  <div className="text-xs font-extrabold text-gray-700 dark:text-gray-300">Hasta</div>
                  <input
                    type="month"
                    value={customTo}
                    onChange={(e) => setCustomTo(e.target.value)}
                    className="mt-1 w-full rounded-xl bg-white ring-1 ring-gray-200 px-3 py-2.5 text-sm font-semibold text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-100 dark:bg-slate-950/40 dark:text-gray-100 dark:ring-white/10 dark:focus:ring-blue-500/30"
                  />
                </div>
              </div>
            ) : (
              <div className="w-full">
                <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4 text-sm text-gray-700 dark:bg-slate-950/40 dark:ring-white/10 dark:text-gray-300">
                  Filtros activos: {courseId ? "Curso" : "Todos"} · {teacherId ? "Maestro" : "Todos"}
                </div>
              </div>
            )}
          </div>
        </div>

        {selectedCourse ? (
          <div className="mt-4 rounded-2xl bg-blue-50 ring-1 ring-blue-100 p-4 text-sm text-blue-800 dark:bg-blue-500/10 dark:text-blue-200 dark:ring-blue-500/20">
            Mostrando reportes para: <span className="font-extrabold">{selectedCourse.name}</span> · Codigo {selectedCourse.code}
          </div>
        ) : null}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <MetricCard
          label="Alumnos"
          value={String(students.length)}
          hint="Total registrados"
          delta={{ value: monthDelta(newStudentsByMonth), caption: "este mes" }}
          tone="blue"
          icon={
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none">
              <path d="M20 21a8 8 0 1 0-16 0" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              <path d="M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" stroke="currentColor" strokeWidth="2" />
            </svg>
          }
        />

        <MetricCard
          label="Cursos"
          value={String(filteredCourses.length)}
          hint="Activos (segun filtros)"
          delta={{ value: monthDelta(newCoursesByMonth), caption: "este mes" }}
          tone="slate"
          icon={
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none">
              <path d="M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2V5Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
              <path d="M18 19H6a2 2 0 0 0-2 2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          }
        />

        <MetricCard
          label="Pagos"
          value={String(paidPayments.length)}
          hint="Confirmados (pagado)"
          delta={{ value: monthDelta(paymentsByMonth), caption: "este mes" }}
          tone="green"
          icon={
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none">
              <path d="M3 7h18v12H3V7Z" stroke="currentColor" strokeWidth="2" />
              <path d="M17 11h4v4h-4a2 2 0 0 1 0-4Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
              <path d="M3 7l2-3h14l2 3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          }
        />

        <MetricCard
          label="Ingresos"
          value={formatMoney(totalRevenue)}
          hint="Pagos confirmados"
          delta={{ value: Math.round((revenueByMonth[revenueByMonth.length - 1] || 0) - (revenueByMonth[revenueByMonth.length - 2] || 0)), caption: "vs mes anterior" }}
          tone="amber"
          icon={
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none">
              <path d="M12 6v12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              <path d="M8 9c0-1.5 1.6-3 4-3s4 1.5 4 3-1.6 3-4 3-4 1.5-4 3 1.6 3 4 3 4-1.5 4-3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          }
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <Card title="Crecimiento de alumnos" subtitle="Nuevos alumnos registrados por mes." right={<span className="text-xs font-extrabold text-gray-500 dark:text-gray-400">{keys.length} meses</span>}>
          {newStudentsByMonth.every((v) => v === 0) ? (
            <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-8 text-center text-sm text-gray-600 dark:bg-slate-950/40 dark:ring-white/10 dark:text-gray-300">
              Aun no hay registros suficientes para graficar.
            </div>
          ) : (
            <Bars labels={labels} values={newStudentsByMonth} tone="blue" unit="count" />
          )}
        </Card>

        <Card title="Crecimiento de cursos" subtitle="Cursos creados por mes.">
          {newCoursesByMonth.every((v) => v === 0) ? (
            <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-8 text-center text-sm text-gray-600 dark:bg-slate-950/40 dark:ring-white/10 dark:text-gray-300">
              Aun no hay cursos suficientes para graficar.
            </div>
          ) : (
            <Bars labels={labels} values={newCoursesByMonth} tone="slate" unit="count" />
          )}
        </Card>

        <Card title="Pagos recibidos" subtitle="Pagos confirmados (pagado) por mes.">
          {paymentsByMonth.every((v) => v === 0) ? (
            <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-8 text-center text-sm text-gray-600 dark:bg-slate-950/40 dark:ring-white/10 dark:text-gray-300">
              Aun no hay pagos confirmados para graficar.
            </div>
          ) : (
            <Bars labels={labels} values={paymentsByMonth} tone="green" unit="count" />
          )}
        </Card>

        <Card title="Ingresos" subtitle="Ingresos por mes (pagos confirmados).">
          {revenueByMonth.every((v) => v === 0) ? (
            <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-8 text-center text-sm text-gray-600 dark:bg-slate-950/40 dark:ring-white/10 dark:text-gray-300">
              Aun no hay ingresos para graficar.
            </div>
          ) : (
            <Bars labels={labels} values={revenueByMonth} tone="amber" unit="money" />
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <Card title="Top cursos por alumnos" subtitle="Alumnos unicos con pago confirmado (aprox.)." right={<span className="text-xs font-extrabold text-gray-500 dark:text-gray-400">Top 8</span>}>
          {topCoursesByStudents.length === 0 ? (
            <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-8 text-center text-sm text-gray-600 dark:bg-slate-950/40 dark:ring-white/10 dark:text-gray-300">
              Aun no hay pagos suficientes para estimar alumnos por curso.
            </div>
          ) : (
            <div className="space-y-3">
              {topCoursesByStudents.map((x, idx) => (
                <div key={String(x.course?.id || idx)} className="flex items-center justify-between gap-3 rounded-xl bg-gray-50 ring-1 ring-gray-200 p-3 dark:bg-slate-950/40 dark:ring-white/10">
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold text-gray-900 dark:text-gray-100 truncate">{x.course?.name || "(Curso eliminado)"}</div>
                    <div className="mt-0.5 text-xs text-gray-500 dark:text-gray-400 truncate">Codigo: {x.course?.code || "-"}</div>
                  </div>
                  <div className="shrink-0 inline-flex items-center rounded-full bg-white ring-1 ring-gray-200 px-3 py-1 text-xs font-extrabold text-gray-900 dark:bg-slate-900 dark:ring-white/10 dark:text-gray-100">
                    {x.students}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card title="Top cursos por ingresos" subtitle="Ingresos confirmados por curso." right={<span className="text-xs font-extrabold text-gray-500 dark:text-gray-400">Top 8</span>}>
          {topCoursesByRevenue.length === 0 ? (
            <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-8 text-center text-sm text-gray-600 dark:bg-slate-950/40 dark:ring-white/10 dark:text-gray-300">
              Aun no hay ingresos asignados a cursos.
            </div>
          ) : (
            <div className="space-y-3">
              {topCoursesByRevenue.map((x, idx) => (
                <div key={String(x.course?.id || idx)} className="flex items-center justify-between gap-3 rounded-xl bg-gray-50 ring-1 ring-gray-200 p-3 dark:bg-slate-950/40 dark:ring-white/10">
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold text-gray-900 dark:text-gray-100 truncate">{x.course?.name || "(Curso eliminado)"}</div>
                    <div className="mt-0.5 text-xs text-gray-500 dark:text-gray-400 truncate">Codigo: {x.course?.code || "-"}</div>
                  </div>
                  <div className="text-sm font-extrabold text-gray-900 dark:text-gray-100">{formatMoney(Number(x.amount || 0))}</div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card title="Embudo de conversion" subtitle="Resumen por etapas (con datos disponibles).">
          <div className="space-y-3">
            <div className="rounded-xl bg-gray-50 ring-1 ring-gray-200 p-4 dark:bg-slate-950/40 dark:ring-white/10">
              <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Usuarios registrados</div>
              <div className="mt-1 text-2xl font-extrabold text-gray-900 dark:text-gray-100">{funnel.registered}</div>
            </div>
            <div className="rounded-xl bg-gray-50 ring-1 ring-gray-200 p-4 dark:bg-slate-950/40 dark:ring-white/10">
              <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Inscritos (aprox.)</div>
              <div className="mt-1 text-2xl font-extrabold text-gray-900 dark:text-gray-100">{funnel.enrolledApprox}</div>
              <div className="mt-1 text-xs text-gray-500 dark:text-gray-400">Basado en alumnos unicos con pago confirmado.</div>
            </div>
            <div className="rounded-xl bg-gray-50 ring-1 ring-gray-200 p-4 dark:bg-slate-950/40 dark:ring-white/10">
              <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Pagos confirmados</div>
              <div className="mt-1 text-2xl font-extrabold text-gray-900 dark:text-gray-100">{funnel.paidCount}</div>
            </div>
            <div className="rounded-xl bg-gray-50 ring-1 ring-gray-200 p-4 dark:bg-slate-950/40 dark:ring-white/10">
              <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Cursos completados</div>
              <div className="mt-1 text-2xl font-extrabold text-gray-900 dark:text-gray-100">-</div>
              <div className="mt-1 text-xs text-gray-500 dark:text-gray-400">No disponible con los endpoints actuales.</div>
            </div>
          </div>
        </Card>
      </div>

      <Card title="Actividad reciente" subtitle="Usuarios nuevos, cursos creados y pagos confirmados (segun filtros)." right={<span className="text-xs font-extrabold text-gray-500 dark:text-gray-400">Ultimos 10</span>}>
        {activity.length === 0 ? (
          <div className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-8 text-center text-sm text-gray-600 dark:bg-slate-950/40 dark:ring-white/10 dark:text-gray-300">
            Aun no hay actividad suficiente para mostrar.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {activity.map((a, idx) => {
              const when = safeDate(a.when);
              const whenLabel = when ? when.toLocaleString() : "";
              return (
                <div key={String(idx)} className="rounded-2xl bg-gray-50 ring-1 ring-gray-200 p-4 dark:bg-slate-950/40 dark:ring-white/10">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">{a.kind}</div>
                      <div className="mt-1 text-sm font-extrabold text-gray-900 dark:text-gray-100 truncate">{a.title}</div>
                      <div className="mt-0.5 text-xs text-gray-500 dark:text-gray-400 truncate">{a.sub}</div>
                    </div>
                    <div className="shrink-0 w-10 h-10 rounded-2xl bg-white ring-1 ring-gray-200 flex items-center justify-center font-extrabold text-gray-900 dark:bg-slate-900 dark:ring-white/10 dark:text-gray-100">
                      {initials(a.kind)}
                    </div>
                  </div>
                  {whenLabel ? <div className="mt-3 text-xs font-semibold text-gray-500 dark:text-gray-400">{whenLabel}</div> : null}
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}

