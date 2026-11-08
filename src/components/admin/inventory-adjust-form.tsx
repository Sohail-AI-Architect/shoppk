"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Input, Label } from "@/components/ui/form";
import { useToast } from "@/components/ui/dialog";
import { adjustInventory } from "@/server/actions/admin-orders";

export function InventoryAdjustForm({
  productId,
  variantId,
  currentStock,
}: {
  productId: string;
  variantId?: string;
  currentStock: number;
}) {
  const router = useRouter();
  const toast = useToast();
  const [stock, setStock] = useState(String(currentStock));
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const result = await adjustInventory({ productId, productVariantId: variantId ?? "", setStock: stock, note });
    setSaving(false);
    if (result.error) {
      toast(result.error, "error");
      return;
    }
    toast("Stock adjusted");
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
      <div className="w-24">
        <Label>Stock</Label>
        <Input type="number" min="0" value={stock} onChange={(e) => setStock(e.target.value)} required />
      </div>
      <div className="w-44">
        <Label>Note</Label>
        <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="optional" />
      </div>
      <Button type="submit" variant="secondary" size="sm" disabled={saving}>
        {saving ? "Saving..." : "Set stock"}
      </Button>
    </form>
  );
}
