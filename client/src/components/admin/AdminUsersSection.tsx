import { useEffect, useMemo, useState } from "react";
import ConfirmDialog from "../ui/ConfirmDialog";
import { useToast } from "../ui/ToastProvider";
import { ApiError } from "../../services/http";

export type AdminUserRow = {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  role: string;
  phone?: string | null;
  created_at?: string;
};

type RowStatus = "idle" | "modified" | "saving" | "saved" | "error";

function classNames(...xs: Array<string | false | undefined | null>) {
  return xs.filter(Boolean).join(" ");
}

function rolePill(role: string) {
  const r = String(role || "").toLowerCase();
  if (r === "admin") return "bg-purple-50 text-purple-700 ring-purple-100 dark:bg-purple-500/10 dark:text-purple-200 dark:ring-purple-500/20";
  if (r === "director") return "bg-indigo-50 text-indigo-700 ring-indigo-100 dark:bg-indigo-500/10 dark:text-indigo-200 dark:ring-indigo-500/20";
  if (r === "maestro") return "bg-blue-50 text-blue-700 ring-blue-100 dark:bg-blue-500/10 dark:text-blue-200 dark:ring-blue-500/20";
  if (r === "padre") return "bg-amber-50 text-amber-800 ring-amber-100 dark:bg-amber-500/10 dark:text-amber-200 dark:ring-amber-500/20";
  return "bg-emerald-50 text-emerald-700 ring-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-200 dark:ring-emerald-500/20";
}

function statusMeta(st: RowStatus) {
  if (st === "modified") return { text: "Modificado", cls: "bg-blue-50 text-blue-700 ring-blue-100 dark:bg-blue-500/10 dark:text-blue-200 dark:ring-blue-500/20" };
  if (st === "saving") return { text: "Guardando", cls: "bg-amber-50 text-amber-800 ring-amber-100 dark:bg-amber-500/10 dark:text-amber-200 dark:ring-amber-500/20" };
  if (st === "saved") return { text: "Guardado", cls: "bg-emerald-50 text-emerald-700 ring-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-200 dark:ring-emerald-500/20" };
  if (st === "error") return { text: "Error", cls: "bg-red-50 text-red-700 ring-red-100 dark:bg-red-500/10 dark:text-red-200 dark:ring-red-500/20" };
  return { text: "Sin cambios", cls: "bg-gray-50 text-gray-800 ring-gray-200 dark:bg-slate-800 dark:text-gray-200 dark:ring-white/10" };
}

function Modal({ open, title, children, onClose }: { open: boolean; title: string; children: React.ReactNode; onClose: () => void }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="absolute inset-0 flex items-start justify-center p-4 sm:p-8 overflow-auto">
        <div className="w-full max-w-xl rounded-2xl bg-white shadow-xl ring-1 ring-black/5 dark:bg-slate-900 dark:ring-white/10">
          <div className="px-6 py-4 border-b border-gray-100 dark:border-white/10 flex items-center justify-between">
            <div className="text-lg font-extrabold text-gray-900 dark:text-gray-200">{title}</div>
            <button className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-800" onClick={onClose} aria-label="Cerrar">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path d="M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                <path d="M6 6l12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          </div>
          <div className="p-6">{children}</div>
        </div>
      </div>
    </div>
  );
}

export default function AdminUsersSection({
  users,
  loading,
  error,
  savingUserRoleId,
  onSaveRole,
  onUpdateInfo,
  onDeleteUser,
}: {
  users: AdminUserRow[];
  loading: boolean;
  error: string;
  savingUserRoleId: number | null;
  onSaveRole: (userId: number, role: string) => Promise<void> | void;
  onUpdateInfo: (
    userId: number,
    payload: { first_name: string; last_name: string; phone?: string | null; email: string }
  ) => Promise<void>;
  onDeleteUser: (userId: number) => Promise<void>;
}) {
  const { toast } = useToast();

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("todos");
  const pageSize = 10;
  const [page, setPage] = useState(1);

  const [draftById, setDraftById] = useState<Record<number, string>>({});
  const [statusById, setStatusById] = useState<Record<number, RowStatus>>({});

  const [editOpen, setEditOpen] = useState(false);
  const [editUser, setEditUser] = useState<AdminUserRow | null>(null);
  const [editSaving, setEditSaving] = useState(false);
  const [editDraft, setEditDraft] = useState({ first_name: "", last_name: "", phone: "", email: "" });

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminUserRow | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  useEffect(() => {
    setDraftById((prev) => {
      const next = { ...prev };
      for (const u of users) {
        if (next[u.id] === undefined) next[u.id] = String(u.role || "");
      }
      return next;
    });

    setStatusById((prev) => {
      const next = { ...prev };
      for (const u of users) {
        const draft = (draftById[u.id] ?? String(u.role || "")).trim();
        const cur = String(u.role || "").trim();
        if (draft === cur && next[u.id] !== "saving") next[u.id] = "idle";
        if (!next[u.id]) next[u.id] = draft === cur ? "idle" : "modified";
      }
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [users]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const out = users.filter((u) => {
      const name = (String(u.first_name || "") + " " + String(u.last_name || "")).trim().toLowerCase();
      const email = String(u.email || "").trim().toLowerCase();
      const role = String(u.role || "").trim().toLowerCase();
      const okRole = roleFilter === "todos" ? true : role === roleFilter;
      const okQ = !q ? true : name.includes(q) || email.includes(q);
      return okRole && okQ;
    });

    // Orden: ID ascendente.
    out.sort((a, b) => Number(a.id) - Number(b.id));
    return out;
  }, [users, search, roleFilter]);

  useEffect(() => {
    setPage(1);
  }, [search, roleFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const pageUsers = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, page, pageSize]);

  const pageButtons = useMemo(() => {
    const tp = totalPages;
    const cur = page;
    const out: Array<number | "..."> = [];
    if (tp <= 7) {
      for (let i = 1; i <= tp; i++) out.push(i);
      return out;
    }
    out.push(1);
    const left = Math.max(2, cur - 2);
    const right = Math.min(tp - 1, cur + 2);
    if (left > 2) out.push("...");
    for (let i = left; i <= right; i++) out.push(i);
    if (right < tp - 1) out.push("...");
    out.push(tp);
    return out;
  }, [page, totalPages]);

  const openEdit = (u: AdminUserRow) => {
    setEditUser(u);
    setEditDraft({
      first_name: String(u.first_name || ""),
      last_name: String(u.last_name || ""),
      phone: String(u.phone || ""),
      email: String(u.email || ""),
    });
    setEditOpen(true);
  };

  const closeEdit = () => {
    if (editSaving) return;
    setEditOpen(false);
    setEditUser(null);
  };

  const openDelete = (u: AdminUserRow) => {
    setDeleteTarget(u);
    setDeleteOpen(true);
  };

  return (
    <div>
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Gestión</div>
          <div className="mt-1 text-xl font-extrabold text-gray-900 dark:text-gray-100">Usuarios</div>
          <div className="mt-1 text-sm text-gray-600 dark:text-gray-300">Administra roles de acceso con control y seguimiento por usuario.</div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
          <div className="relative">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nombre o correo..."
              className="w-full sm:w-[340px] pl-10 pr-3 py-2.5 rounded-xl bg-white ring-1 ring-gray-200 text-sm font-semibold text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-100 focus:ring-offset-0 dark:bg-slate-950/40 dark:text-gray-100 dark:ring-white/10 dark:focus:ring-blue-500/30"
            />
            <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path d="M21 21l-4.3-4.3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                <path d="M11 19a8 8 0 1 1 0-16 8 8 0 0 1 0 16Z" stroke="currentColor" strokeWidth="2" />
              </svg>
            </div>
          </div>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="w-full sm:w-[190px] px-3 py-2.5 rounded-xl bg-white ring-1 ring-gray-200 text-sm font-extrabold text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-100 dark:bg-slate-950/40 dark:text-gray-100 dark:ring-white/10 dark:focus:ring-blue-500/30"
          >
            <option value="todos">Todos los roles</option>
            <option value="admin">admin</option>
            <option value="director">director</option>
            <option value="maestro">maestro</option>
            <option value="alumno">alumno</option>
            <option value="padre">padre</option>
          </select>

          <div className="inline-flex items-center justify-center px-3 py-2.5 rounded-xl bg-white ring-1 ring-gray-200 text-sm font-extrabold text-gray-900 dark:bg-slate-950/40 dark:text-gray-100 dark:ring-white/10">
            {filtered.length} / {users.length}
          </div>
        </div>
      </div>

      <div className="mt-5 rounded-2xl bg-white ring-1 ring-gray-200 shadow-sm overflow-hidden dark:bg-slate-950/30 dark:ring-white/10">
        {loading ? (
          <div className="p-6 text-gray-600 dark:text-gray-300">Cargando usuarios...</div>
        ) : error ? (
          <div className="p-6 text-red-700 font-semibold">{error}</div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="text-left text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-white/10">
                    <th className="py-3 px-4">Usuario</th>
                    <th className="py-3 px-4">Correo</th>
                    <th className="py-3 px-4">Rol</th>
                    <th className="py-3 px-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {pageUsers.map((u) => {
                    const draft = (draftById[u.id] ?? String(u.role || "")).trim();
                    const cur = String(u.role || "").trim();
                    const changed = draft !== cur;
                    const meta = statusMeta(statusById[u.id] || (changed ? "modified" : "idle"));

                    return (
                      <tr key={u.id} className="border-b border-gray-100 dark:border-white/10 last:border-0 hover:bg-gray-50/60 dark:hover:bg-slate-900/40">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-full bg-blue-600 text-white flex items-center justify-center font-extrabold shadow-sm">
                              {String(u.first_name || "").slice(0, 1).toUpperCase()}{String(u.last_name || "").slice(0, 1).toUpperCase()}
                            </div>
                            <div>
                              <div className="font-extrabold text-gray-900 dark:text-gray-100">{u.first_name} {u.last_name}</div>
                              <div className="mt-1 flex items-center gap-2">
                                <span className={classNames("inline-flex items-center rounded-full px-2.5 py-1 text-xs font-extrabold ring-1", rolePill(u.role))}>
                                  {String(u.role || "")}
                                </span>
                                {u.phone ? (
                                  <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">Tel: {u.phone}</span>
                                ) : null}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-gray-700 dark:text-gray-300">
                          <div className="font-semibold">{u.email}</div>
                          <div className="text-xs text-gray-500 dark:text-gray-400">ID: {u.id}</div>
                        </td>
                        <td className="py-3 px-4">
                          <select
                            className="min-w-[180px] rounded-xl bg-white ring-1 ring-gray-200 px-3 py-2.5 text-sm font-extrabold text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-100 dark:bg-slate-950/40 dark:text-gray-100 dark:ring-white/10 dark:focus:ring-blue-500/30"
                            value={draft}
                            onChange={(e) => {
                              const next = e.target.value;
                              setDraftById((prev) => ({ ...prev, [u.id]: next }));
                              setStatusById((prev) => ({ ...prev, [u.id]: next === String(u.role || "") ? "idle" : "modified" }));
                            }}
                            disabled={savingUserRoleId === u.id}
                          >
                            <option value="admin">admin</option>
                            <option value="director">director</option>
                            <option value="maestro">maestro</option>
                            <option value="alumno">alumno</option>
                            <option value="padre">padre</option>
                          </select>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              className="p-2.5 rounded-xl bg-white ring-1 ring-gray-200 hover:bg-gray-50 dark:bg-slate-950/40 dark:ring-white/10 dark:hover:bg-slate-800"
                              onClick={() => openEdit(u)}
                              title="Editar"
                            >
                              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                                <path d="M12 20h9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                                <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                              </svg>
                            </button>

                            <button
                              className="p-2.5 rounded-xl bg-white ring-1 ring-red-200 text-red-700 hover:bg-red-50 dark:bg-slate-950/40 dark:ring-red-500/30 dark:hover:bg-red-500/10"
                              onClick={() => openDelete(u)}
                              title="Eliminar"
                            >
                              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                                <path d="M3 6h18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                                <path d="M8 6V4h8v2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                                <path d="M6 6l1 16h10l1-16" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                                <path d="M10 11v6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                                <path d="M14 11v6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                              </svg>
                            </button>

                            <span className={classNames("hidden sm:inline-flex items-center rounded-full px-2.5 py-1 text-xs font-extrabold ring-1", meta.cls)}>
                              {meta.text}
                            </span>

                            <button
                              className="px-4 py-2.5 rounded-xl bg-blue-600 text-white font-extrabold hover:bg-blue-700 disabled:opacity-50 disabled:hover:bg-blue-600"
                              disabled={!changed || savingUserRoleId === u.id}
                              onClick={async () => {
                                setStatusById((prev) => ({ ...prev, [u.id]: "saving" }));
                                try {
                                  await onSaveRole(u.id, draft);
                                  setStatusById((prev) => ({ ...prev, [u.id]: "saved" }));
                                  window.setTimeout(() => {
                                    setStatusById((prev) => ({ ...prev, [u.id]: "idle" }));
                                  }, 1400);
                                } catch {
                                  setStatusById((prev) => ({ ...prev, [u.id]: "error" }));
                                }
                              }}
                            >
                              {savingUserRoleId === u.id ? "Guardando..." : "Guardar"}
                            </button>
                          </div>
                          <div className="mt-2 sm:hidden text-right">
                            <span className={classNames("inline-flex items-center rounded-full px-2.5 py-1 text-xs font-extrabold ring-1", meta.cls)}>
                              {meta.text}
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {filtered.length > pageSize && (
              <div className="border-t border-gray-100 dark:border-white/10 px-4 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="text-sm font-semibold text-gray-600 dark:text-gray-300">Página {page} de {totalPages}</div>
                <div className="flex items-center gap-2">
                  <button
                    className="px-3 py-2 rounded-xl bg-white text-gray-900 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50 disabled:opacity-50 disabled:hover:bg-white dark:bg-slate-950/40 dark:text-gray-100 dark:ring-white/10 dark:hover:bg-slate-800"
                    onClick={() => setPage((v) => Math.max(1, v - 1))}
                    disabled={page <= 1}
                  >
                    ← Anterior
                  </button>

                  <div className="flex items-center gap-1">
                    {pageButtons.map((b, i) =>
                      b === "..." ? (
                        <span key={"dots-" + i} className="px-2 text-sm font-extrabold text-gray-400">…</span>
                      ) : (
                        <button
                          key={"p-" + b}
                          onClick={() => setPage(Number(b))}
                          className={
                            "min-w-[40px] px-3 py-2 rounded-xl text-sm font-extrabold ring-1 transition " +
                            (Number(b) === page
                              ? "bg-blue-600 text-white ring-blue-700/20 shadow-sm"
                              : "bg-white text-gray-900 ring-gray-200 hover:bg-gray-50 dark:bg-slate-950/40 dark:text-gray-100 dark:ring-white/10 dark:hover:bg-slate-800")
                          }
                        >
                          {b}
                        </button>
                      )
                    )}
                  </div>

                  <button
                    className="px-3 py-2 rounded-xl bg-white text-gray-900 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50 disabled:opacity-50 disabled:hover:bg-white dark:bg-slate-950/40 dark:text-gray-100 dark:ring-white/10 dark:hover:bg-slate-800"
                    onClick={() => setPage((v) => Math.min(totalPages, v + 1))}
                    disabled={page >= totalPages}
                  >
                    Siguiente →
                  </button>
                </div>
              </div>
            )}

            {filtered.length === 0 && (
              <div className="p-6 text-sm text-gray-600 dark:text-gray-300">No hay resultados con esos filtros.</div>
            )}
          </>
        )}
      </div>

      <Modal open={editOpen} title="Editar usuario" onClose={closeEdit}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300">Nombre</label>
            <input
              value={editDraft.first_name}
              onChange={(e) => setEditDraft((d) => ({ ...d, first_name: e.target.value }))}
              className="mt-1 w-full rounded-xl bg-white ring-1 ring-gray-200 px-3 py-2.5 text-sm font-semibold text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-100 dark:bg-slate-950/40 dark:text-gray-100 dark:ring-white/10 dark:focus:ring-blue-500/30"
              placeholder="Nombre"
            />
          </div>
          <div>
            <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300">Apellido</label>
            <input
              value={editDraft.last_name}
              onChange={(e) => setEditDraft((d) => ({ ...d, last_name: e.target.value }))}
              className="mt-1 w-full rounded-xl bg-white ring-1 ring-gray-200 px-3 py-2.5 text-sm font-semibold text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-100 dark:bg-slate-950/40 dark:text-gray-100 dark:ring-white/10 dark:focus:ring-blue-500/30"
              placeholder="Apellido"
            />
          </div>
          <div>
            <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300">Teléfono</label>
            <input
              value={editDraft.phone}
              onChange={(e) => setEditDraft((d) => ({ ...d, phone: e.target.value }))}
              className="mt-1 w-full rounded-xl bg-white ring-1 ring-gray-200 px-3 py-2.5 text-sm font-semibold text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-100 dark:bg-slate-950/40 dark:text-gray-100 dark:ring-white/10 dark:focus:ring-blue-500/30"
              placeholder="Opcional"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300">Correo</label>
            <input
              value={editDraft.email}
              onChange={(e) => setEditDraft((d) => ({ ...d, email: e.target.value }))}
              className="mt-1 w-full rounded-xl bg-white ring-1 ring-gray-200 px-3 py-2.5 text-sm font-semibold text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-100 dark:bg-slate-950/40 dark:text-gray-100 dark:ring-white/10 dark:focus:ring-blue-500/30"
              placeholder="correo@ejemplo.com"
              inputMode="email"
            />
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2">
          <button
            className="px-4 py-2.5 rounded-xl bg-white text-gray-900 font-extrabold ring-1 ring-gray-200 hover:bg-gray-50 dark:bg-slate-950/40 dark:text-gray-100 dark:ring-white/10 dark:hover:bg-slate-800"
            onClick={closeEdit}
            disabled={editSaving}
          >
            Cancelar
          </button>
          <button
            className="px-4 py-2.5 rounded-xl bg-blue-600 text-white font-extrabold hover:bg-blue-700 disabled:opacity-50"
            disabled={
              editSaving ||
              !editUser ||
              editDraft.email.trim().length === 0 ||
              editDraft.first_name.trim().length === 0 ||
              editDraft.last_name.trim().length === 0 ||
              (editDraft.first_name.trim() === String(editUser?.first_name || "").trim() &&
                editDraft.last_name.trim() === String(editUser?.last_name || "").trim() &&
                editDraft.email.trim() === String(editUser?.email || "").trim() &&
                editDraft.phone.trim() === String(editUser?.phone || "").trim())
            }
            onClick={async () => {
              if (!editUser) return;
              setEditSaving(true);
              try {
                await onUpdateInfo(editUser.id, {
                  first_name: editDraft.first_name.trim(),
                  last_name: editDraft.last_name.trim(),
                  email: editDraft.email.trim(),
                  phone: editDraft.phone.trim() ? editDraft.phone.trim() : null,
                });
                toast({ title: "Actualizado", description: "Los datos del usuario fueron actualizados.", variant: "success" });
                setEditOpen(false);
                setEditUser(null);
              } catch (err) {
                if (err instanceof ApiError) {
                  const body = err.body as any;
                  toast({ title: "No se pudo actualizar", description: String(body?.message || "Intenta de nuevo"), variant: "error" });
                } else {
                  toast({ title: "No se pudo actualizar", description: "Intenta de nuevo", variant: "error" });
                }
              } finally {
                setEditSaving(false);
              }
            }}
          >
            {editSaving ? "Guardando..." : "Guardar cambios"}
          </button>
        </div>
      </Modal>

      <ConfirmDialog
        open={deleteOpen}
        title={deleteTarget ? `Eliminar usuario: ${deleteTarget.first_name} ${deleteTarget.last_name}` : "Eliminar usuario"}
        description="Esta acción es permanente. Si el usuario tiene registros relacionados (cursos, pagos, etc.) puede fallar por restricciones de la base de datos."
        confirmText="Eliminar"
        cancelText="Cancelar"
        danger
        loading={deleteLoading}
        onClose={() => {
          if (deleteLoading) return;
          setDeleteOpen(false);
          setDeleteTarget(null);
        }}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setDeleteLoading(true);
          try {
            await onDeleteUser(deleteTarget.id);
            toast({ title: "Eliminado", description: "El usuario fue eliminado.", variant: "success" });
            setDeleteOpen(false);
            setDeleteTarget(null);
          } catch (err) {
            if (err instanceof ApiError) {
              const body = err.body as any;
              toast({ title: "No se pudo eliminar", description: String(body?.message || "Intenta de nuevo"), variant: "error" });
            } else {
              toast({ title: "No se pudo eliminar", description: "Intenta de nuevo", variant: "error" });
            }
          } finally {
            setDeleteLoading(false);
          }
        }}
      />
    </div>
  );
}

