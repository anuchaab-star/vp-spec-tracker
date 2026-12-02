"use client";

import { useEffect, useState } from "react";
import {
  UserPlus,
  Shield,
  Trash2,
  CheckCircle2,
  XCircle,
  AlertCircle,
} from "lucide-react";
import { USER_ROLES, getRoleMeta } from "@/lib/constants";

interface UserRow {
  id: string;
  username: string;
  displayName: string;
  role: "ADMIN" | "SPECIFIER";
  email: string | null;
  phone: string | null;
  isActive: boolean;
  createdAt: string;
}

export default function UsersAdminPage() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // New user form
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [role, setRole] = useState<"ADMIN" | "SPECIFIER">("SPECIFIER");
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);

  async function loadUsers() {
    setLoading(true);
    try {
      const res = await fetch("/api/users");
      const json = await res.json();
      setUsers(json.users || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadUsers();
  }, []);

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");
    setSaving(true);
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, displayName, role, password }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "ไม่สามารถเพิ่มผู้ใช้ได้");
      } else {
        setSuccess(`เพิ่มผู้ใช้งาน "${displayName}" เรียบร้อยแล้ว`);
        setUsername("");
        setDisplayName("");
        setPassword("");
        await loadUsers();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleRoleChange(userId: string, newRole: string) {
    await fetch(`/api/users/${userId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: newRole }),
    });
    await loadUsers();
  }

  async function handleToggleActive(u: UserRow) {
    await fetch(`/api/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !u.isActive }),
    });
    await loadUsers();
  }

  async function handleDeleteUser(u: UserRow) {
    if (!confirm(`ยืนยันการลบบัญชี "${u.displayName}" (${u.username})?`)) return;
    const res = await fetch(`/api/users/${u.id}`, { method: "DELETE" });
    if (!res.ok) {
      const json = await res.json();
      setError(json.error || "ลบไม่สำเร็จ");
    } else {
      await loadUsers();
    }
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
          จัดการผู้ใช้งานและสิทธิ์ (Admin)
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          กำหนดบทบาทของทีมงาน 2 ระดับ: <strong>ADMIN</strong> (จัดการผู้ใช้และโครงการทั้งหมด) และ <strong>SPECIFIER</strong> (แจ้งวางสเปค เช็คซ้ำ อัปเดตสถานะและแนบไฟล์)
        </p>
      </div>

      {/* Create User Form */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2 mb-4">
          <UserPlus className="w-4 h-4 text-blue-600" />
          เพิ่มบัญชีผู้ใช้งานใหม่
        </h2>

        {error && (
          <div className="mb-3 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {success && (
          <div className="mb-3 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-700 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        <form
          onSubmit={handleCreateUser}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3"
        >
          <input
            type="text"
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Username (อังกฤษ)"
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
          />
          <input
            type="text"
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="ชื่อที่แสดง เช่น คุณสมชาย"
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
          />
          <select
            value={role}
            onChange={(e) =>
              setRole(e.target.value as "ADMIN" | "SPECIFIER")
            }
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
          >
            {USER_ROLES.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="รหัสผ่าน (ขั้นต่ำ 4 ตัว)"
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
          />
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm py-2 px-4 cursor-pointer"
          >
            {saving ? "กำลังสร้าง..." : "+ เพิ่มผู้ใช้"}
          </button>
        </form>
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center gap-2">
          <Shield className="w-4 h-4 text-slate-700" />
          <h2 className="text-sm font-semibold text-slate-900">
            รายชื่อผู้ใช้งานทั้งหมด ({users.length} คน)
          </h2>
        </div>

        {loading ? (
          <div className="p-6 text-sm text-slate-400">กำลังโหลด...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 text-left">ชื่อที่แสดง</th>
                  <th className="py-3 px-4 text-left">Username</th>
                  <th className="py-3 px-4 text-left">บทบาท (Role)</th>
                  <th className="py-3 px-4 text-center">สถานะบัญชี</th>
                  <th className="py-3 px-4 text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => {
                  const meta = getRoleMeta(u.role);
                  return (
                    <tr key={u.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        {u.displayName}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-600">
                        {u.username}
                      </td>
                      <td className="py-3 px-4">
                        <select
                          value={u.role}
                          onChange={(e) => handleRoleChange(u.id, e.target.value)}
                          className={`text-xs font-medium px-2.5 py-1 rounded-lg border-0 cursor-pointer ${meta.badge}`}
                        >
                          {USER_ROLES.map((r) => (
                            <option
                              key={r.value}
                              value={r.value}
                              className="bg-white text-slate-900"
                            >
                              {r.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <button
                          onClick={() => handleToggleActive(u)}
                          className={`inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full cursor-pointer ${
                            u.isActive
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {u.isActive ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" /> ใช้งานอยู่
                            </>
                          ) : (
                            <>
                              <XCircle className="w-3.5 h-3.5" /> ปิดใช้งาน
                            </>
                          )}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => handleDeleteUser(u)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg cursor-pointer"
                          title="ลบผู้ใช้"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
