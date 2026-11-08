"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Select, Label, Input } from "@/components/ui/form";
import { useToast } from "@/components/ui/dialog";
import { updateOrderStatus } from "@/server/actions/admin-orders";

const flow = ["PENDING", "CONFIRMED", "PACKED", "SHIPPED", "DELIVERED", "CANCELLED"];

export function OrderStatusForm({ orderId, current }: { orderId: string; current: string }) {
  const router = useRouter();
  const toast = useToast();
  const [status, setStatus] = useState(current);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const result = await updateOrderStatus({ orderId, status, note });
    setSaving(false);
    if (result.error) {
      toast(result.error, "error");
      return;
    }
    toast(`Order marked ${status.toLowerCase()}`);
    setNote("");
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div>
        <Label>Order status</Label>
        <Select value={status} onChange={(e) => setStatus(e.target.value)}>
          {flow.map((s) => (
            <option key={s} value={s}>{s.toLowerCase()}</option>
          ))}
        </Select>
      </div>
      <div>
        <Label>Note (optional)</Label>
        <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. handed to TCS rider" />
      </div>
      <Button type="submit" className="w-full" disabled={saving || status === current}>
        {saving ? "Updating..." : "Update status"}
      </Button>
      <p className="text-xs text-zinc-400">
        Cancelling an order restores reserved stock and refunds the payment record.
      </p>
    </form>
  );
}
