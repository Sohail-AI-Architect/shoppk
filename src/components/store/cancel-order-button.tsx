"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Spinner } from "@/components/ui/form";
import { useToast } from "@/components/ui/dialog";
import { cancelMyOrder } from "@/server/actions/checkout";

export function CancelOrderButton({ orderId }: { orderId: string }) {
  const router = useRouter();
  const toast = useToast();
  const [cancelling, setCancelling] = useState(false);
  const [confirming, setConfirming] = useState(false);

  async function doCancel() {
    setCancelling(true);
    const result = await cancelMyOrder(orderId);
    setCancelling(false);
    if (!result.ok) {
      toast(result.error ?? "Could not cancel the order", "error");
      setConfirming(false);
      return;
    }
    toast("Order cancelled - stock restored");
    router.refresh();
  }

  if (!confirming) {
    return (
      <Button variant="outline" onClick={() => setConfirming(true)}>
        Cancel order
      </Button>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <Button variant="danger" disabled={cancelling} onClick={() => void doCancel()}>
        {cancelling ? <Spinner className="h-4 w-4" /> : null}
        {cancelling ? "Cancelling..." : "Yes, cancel"}
      </Button>
      <Button variant="ghost" onClick={() => setConfirming(false)} disabled={cancelling}>
        Keep it
      </Button>
    </div>
  );
}
