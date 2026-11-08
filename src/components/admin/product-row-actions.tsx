"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { EyeOff, Pencil, Trash2 } from "lucide-react";
import { Button, Badge, Spinner } from "@/components/ui/form";
import { archiveProduct, deleteProduct } from "@/server/actions/admin-products";
import { useToast } from "@/components/ui/dialog";

export function ProductRowActions({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState<null | "archive" | "delete">(null);

  async function run(kind: "archive" | "delete") {
    setBusy(kind);
    const result = kind === "archive" ? await archiveProduct(id) : await deleteProduct(id);
    if (result.error) toast(result.error, "error");
    else toast(kind === "archive" ? "Product archived" : "Product deleted");
    setBusy(null);
    router.refresh();
  }

  return (
    <div className="flex items-center justify-end gap-1">
      <Link href={`/admin/products/${id}`} passHref legacyBehavior>
        <Button variant="ghost" size="icon" title="Edit">
          <Pencil className="h-4 w-4" />
        </Button>
      </Link>
      {status !== "ARCHIVED" ? (
        <Button variant="ghost" size="icon" title="Archive" disabled={busy !== null} onClick={() => void run("archive")}>
          {busy === "archive" ? <Spinner /> : <EyeOff className="h-4 w-4" />}
        </Button>
      ) : (
        <Badge tone="default" className="mr-1">Archived</Badge>
      )}
      <Button variant="ghost" size="icon" title="Delete" disabled={busy !== null} onClick={() => void run("delete")} className="text-red-600">
        {busy === "delete" ? <Spinner /> : <Trash2 className="h-4 w-4" />}
      </Button>
    </div>
  );
}
