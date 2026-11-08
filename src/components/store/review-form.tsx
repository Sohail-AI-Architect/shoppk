"use client";

import { useState, useTransition } from "react";
import { Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input, Textarea, Label, FieldError, Spinner } from "@/components/ui/form";
import { Dialog } from "@/components/ui/dialog";
import { submitReview } from "@/server/actions/social";
import { toast } from "@/components/ui/dialog";
import { authClient } from "@/lib/auth-client";
import { useRouter } from "next/navigation";

export function ReviewForm({ productId, productSlug }: { productId: string; productSlug: string }) {
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [title, setTitle] = useState("");
  const [comment, setComment] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, startTransition] = useTransition();
  const { data: session } = authClient.useSession();
  const router = useRouter();

  function submit() {
    if (!session?.user) {
      router.push(`/login?redirect=/product/${productSlug}`);
      return;
    }
    setErrors({});
    startTransition(async () => {
      const res = await submitReview({ productId, rating, title, comment });
      if (res.ok) {
        toast("Thanks for your review!");
        setOpen(false);
        setRating(0);
        setTitle("");
        setComment("");
        router.refresh();
      } else {
        if (res.fieldErrors) setErrors(res.fieldErrors);
        toast(res.error ?? "Could not submit review", "error");
      }
    });
  }

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)} className="gap-1.5">
        <Star className="h-4 w-4" /> Write a review
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Write a review" description="Share your experience with this product">
        <div className="space-y-4">
          <div>
            <Label>Rating</Label>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((i) => (
                <button key={i} type="button" onClick={() => setRating(i)} aria-label={`${i} stars`}>
                  <Star
                    className={cn(
                      "h-7 w-7 transition-colors",
                      i <= rating ? "fill-amber-400 text-amber-400" : "text-zinc-300 hover:text-amber-300"
                    )}
                  />
                </button>
              ))}
            </div>
            {errors.rating && <FieldError message={errors.rating} />}
          </div>
          <div>
            <Label htmlFor="review-title">Title (optional)</Label>
            <Input id="review-title" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder="Great value for money" />
          </div>
          <div>
            <Label htmlFor="review-comment">Your review</Label>
            <Textarea
              id="review-comment"
              value={comment}
              maxLength={2000}
              onChange={(e) => setComment(e.target.value)}
              placeholder="What did you like or dislike?"
            />
            {errors.comment && <FieldError message={errors.comment} />}
          </div>
          <Button className="w-full" onClick={submit} disabled={pending || rating === 0}>
            {pending ? <Spinner /> : "Submit review"}
          </Button>
        </div>
      </Dialog>
    </>
  );
}
