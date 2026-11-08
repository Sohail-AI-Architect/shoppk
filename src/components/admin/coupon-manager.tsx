"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { Input, Label, Select, Button, Badge } from "@/components/ui/form";
import { Dialog, useToast } from "@/components/ui/dialog";
import { createCoupon, updateCoupon, deleteCoupon } from "@/server/actions/admin-coupons";

export type CouponRow = {
  id: string;
  code: string;
  description: string | null;
  type: "PERCENT" | "FIXED";
  value: number;
  minSubtotal: number | null;
  maxDiscount: number | null;
  usageLimit: number | null;
  usedCount: number;
  perUserLimit: number;
  startsAt: string | null;
  expiresAt: string | null;
  isActive: boolean;
};

const empty = {
  code: "",
  description: "",
  type: "PERCENT" as "PERCENT" | "FIXED",
  value: "10",
  minSubtotal: "",
  maxDiscount: "",
  usageLimit: "",
  perUserLimit: "1",
  startsAt: "",
  expiresAt: "",
  isActive: true,
};

function toDateInput(d: string | null) {
  if (!d) return "";
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

export function CouponManager({ coupons }: { coupons: CouponRow[] }) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);

  function openCreate() {
    setEditingId(null);
    setForm(empty);
    setOpen(true);
  }

  function openEdit(c: CouponRow) {
    setEditingId(c.id);
    setForm({
      code: c.code,
      description: c.description ?? "",
      type: c.type,
      value: String(c.value),
      minSubtotal: c.minSubtotal != null ? String(c.minSubtotal) : "",
      maxDiscount: c.maxDiscount != null ? String(c.maxDiscount) : "",
      usageLimit: c.usageLimit != null ? String(c.usageLimit) : "",
      perUserLimit: String(c.perUserLimit),
      startsAt: toDateInput(c.startsAt),
      expiresAt: toDateInput(c.expiresAt),
      isActive: c.isActive,
    });
    setOpen(true);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const payload = { ...form };
    const result = editingId ? await updateCoupon(editingId, payload) : await createCoupon(payload);
    setSaving(false);
    if (result.error) {
      toast(result.error, "error");
      return;
    }
    toast(editingId ? "Coupon updated" : "Coupon created");
    setOpen(false);
    router.refresh();
  }

  async function remove(id: string) {
    const result = await deleteCoupon(id);
    if (result.error) toast(result.error, "error");
    else toast("Coupon deleted");
    router.refresh();
  }

  return (
    <>
      <div className="flex items-center justify-between">
        <p className="text-sm text-zinc-500">{coupons.length} coupon(s)</p>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" /> New coupon
        </Button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white">
        <table className="w-full min-w-[840px] text-sm">
          <thead className="border-b border-zinc-200 bg-zinc-50 text-left text-xs uppercase tracking-wide text-zinc-500">
            <tr>
              <th className="px-4 py-3">Code</th>
              <th className="px-4 py-3">Discount</th>
              <th className="px-4 py-3">Min order</th>
              <th className="px-4 py-3">Usage</th>
              <th className="px-4 py-3">Window</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {coupons.map((c) => (
              <tr key={c.id} className="hover:bg-zinc-50">
                <td className="px-4 py-3">
                  <p className="font-mono font-bold text-zinc-800">{c.code}</p>
                  {c.description && <p className="max-w-[220px] truncate text-xs text-zinc-400">{c.description}</p>}
                </td>
                <td className="px-4 py-3 font-semibold text-brand-600">
                  {c.type === "PERCENT" ? `${c.value}%` : `Rs ${c.value}`}
                  {c.maxDiscount != null && <span className="block text-xs font-normal text-zinc-400">max Rs {c.maxDiscount}</span>}
                </td>
                <td className="px-4 py-3 text-zinc-600">{c.minSubtotal != null ? `Rs ${c.minSubtotal}` : "-"}</td>
                <td className="px-4 py-3 text-zinc-600">
                  {c.usedCount}{c.usageLimit != null ? ` / ${c.usageLimit}` : ""}
                  <span className="block text-xs text-zinc-400">{c.perUserLimit}/user</span>
                </td>
                <td className="px-4 py-3 text-xs text-zinc-500">
                  {c.startsAt ?? "now"} → {c.expiresAt ?? "no expiry"}
                </td>
                <td className="px-4 py-3">
                  <Badge tone={c.isActive ? "success" : "default"}>{c.isActive ? "Active" : "Disabled"}</Badge>
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1">
                    <Button variant="ghost" size="icon" onClick={() => openEdit(c)} title="Edit">
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => void remove(c.id)} title="Delete" className="text-red-600">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {coupons.length === 0 && <p className="py-12 text-center text-sm text-zinc-400">No coupons yet.</p>}
      </div>

      <Dialog open={open} onClose={() => setOpen(false)} title={editingId ? "Edit coupon" : "New coupon"} wide>
        <form onSubmit={save} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>Code *</Label>
              <Input value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))} placeholder="SAVE10" required />
            </div>
            <div>
              <Label>Type *</Label>
              <Select value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value as "PERCENT" | "FIXED" }))}>
                <option value="PERCENT">Percent off</option>
                <option value="FIXED">Fixed amount (Rs)</option>
              </Select>
            </div>
            <div>
              <Label>Value *</Label>
              <Input type="number" min="1" step="0.01" value={form.value} onChange={(e) => setForm((f) => ({ ...f, value: e.target.value }))} required />
            </div>
            <div>
              <Label>Max discount (Rs)</Label>
              <Input type="number" min="1" step="0.01" value={form.maxDiscount} onChange={(e) => setForm((f) => ({ ...f, maxDiscount: e.target.value }))} placeholder="percent only" />
            </div>
            <div>
              <Label>Min subtotal (Rs)</Label>
              <Input type="number" min="0" step="0.01" value={form.minSubtotal} onChange={(e) => setForm((f) => ({ ...f, minSubtotal: e.target.value }))} />
            </div>
            <div>
              <Label>Usage limit (total)</Label>
              <Input type="number" min="1" value={form.usageLimit} onChange={(e) => setForm((f) => ({ ...f, usageLimit: e.target.value }))} placeholder="unlimited" />
            </div>
            <div>
              <Label>Per-user limit</Label>
              <Input type="number" min="1" max="100" value={form.perUserLimit} onChange={(e) => setForm((f) => ({ ...f, perUserLimit: e.target.value }))} />
            </div>
            <div>
              <Label>Start date</Label>
              <Input type="date" value={form.startsAt} onChange={(e) => setForm((f) => ({ ...f, startsAt: e.target.value }))} />
            </div>
            <div>
              <Label>Expiry date</Label>
              <Input type="date" value={form.expiresAt} onChange={(e) => setForm((f) => ({ ...f, expiresAt: e.target.value }))} />
            </div>
            <div className="sm:col-span-2">
              <Label>Description</Label>
              <Input value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm text-zinc-700">
            <input type="checkbox" checked={form.isActive} onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))} />
            Active
          </label>
          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={saving}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Save"}</Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
