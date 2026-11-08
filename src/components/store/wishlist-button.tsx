"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { toggleWishlist } from "@/server/actions/social";
import { cn } from "@/lib/utils";
import { Spinner } from "@/components/ui/form";
import { toast } from "@/components/ui/dialog";

export function WishlistIconButton({
  productId,
  className,
  initiallyLiked,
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
          const added = res.added ?? !liked;
          setLiked(added);
          toast(added ? "Added to wishlist" : "Removed from wishlist");
          router.refresh();
        } else {
          toast(res.error ?? "Something went wrong", "error");
        }
      } catch {
        toast("Please try again", "error");
      }
    });
  }

  return (
    <button
      onClick={onToggle}
      // Disabled while the auth session is still resolving — otherwise early
      // taps would be silently swallowed before the session guard can run.
      disabled={pending || isPending}
      aria-label={liked ? "Remove from wishlist" : "Add to wishlist"}
      className={cn(
        "absolute right-2 top-2 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 shadow-sm transition-all hover:scale-110 hover:bg-white disabled:opacity-60",
        // Always at least faintly visible: touch devices have no hover, so the
        // heart must never be fully transparent (unreachable on mobile).
        liked ? "opacity-100" : "opacity-70 group-hover:opacity-100",
        className
      )}
    >
      {pending ? (
        <Spinner className="text-zinc-500" />
      ) : (
        <Heart className={cn("h-4 w-4", liked ? "fill-red-500 text-red-500" : "text-zinc-500")} />
      )}
    </button>
  );
}
