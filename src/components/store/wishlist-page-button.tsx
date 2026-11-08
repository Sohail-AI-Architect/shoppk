"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Heart } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { toggleWishlist } from "@/server/actions/social";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/form";
import { toast } from "@/components/ui/dialog";

export function WishlistPageButton({
  productId,
  initiallyLiked,
  className,
}: {
  productId: string;
  initiallyLiked: boolean;
  className?: string;
}) {
  const [liked, setLiked] = useState(initiallyLiked);
  const [pending, startTransition] = useTransition();
  const { data: session, isPending } = authClient.useSession();
  const router = useRouter();

  function onToggle() {
    startTransition(async () => {
      if (isPending) return;
      if (!session?.user) {
        toast("Log in to save items to your wishlist", "info");
        router.push("/login?redirect=/wishlist");
        return;
      }
      try {
        const res = await toggleWishlist({ productId });
        if (res.ok) {
          setLiked(res.added ?? !liked);
          toast(res.added ? "Added to wishlist" : "Removed from wishlist");
          router.refresh();
        } else {
          toast(res.error ?? "Something went wrong", "error");
        }
      } catch {
        toast("Could not update your wishlist. Please try again.", "error");
      }
    });
  }

  return (
    <Button
      variant={liked ? "secondary" : "outline"}
      onClick={onToggle}
      // Disabled while the auth session is still resolving — otherwise early
      // taps would be silently swallowed before the session guard can run.
      disabled={pending || isPending}
      className={cn("gap-2", className)}
    >
      {pending ? (
        <Spinner />
      ) : (
        <Heart
          className={cn("h-4.5 w-4.5", liked ? "fill-red-500 text-red-500" : "text-zinc-500")}
        />
      )}
      {liked ? "Saved" : "Save to wishlist"}
    </Button>
  );
}
