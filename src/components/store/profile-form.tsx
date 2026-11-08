"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { User, Phone } from "lucide-react";
import { updateProfile } from "@/server/actions/account";
import { Button } from "@/components/ui/button";
import { Input, Label, FieldError, Spinner } from "@/components/ui/form";
import { toast } from "@/components/ui/dialog";

export function ProfileForm({
  name: initialName,
  phone: initialPhone,
  email,
}: {
  name: string;
  phone: string | null;
  email: string;
}) {
  const [name, setName] = useState(initialName);
  const [phone, setPhone] = useState(initialPhone ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const router = useRouter();

  function save() {
    setErrors({});
    start(async () => {
      const res = await updateProfile({ name, phone });
      if (res.ok) {
        toast("Profile updated");
        router.refresh();
      } else {
        if (res.fieldErrors) setErrors(res.fieldErrors);
        toast(res.error ?? "Could not update profile", "error");
      }
    });
  }

  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-6">
      <div className="mb-5 flex items-center gap-4">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-100 text-xl font-bold text-brand-700">
          {(name || "A").charAt(0).toUpperCase()}
        </span>
        <div>
          <p className="flex items-center gap-1.5 font-bold text-zinc-900">
            <User className="h-4 w-4 text-brand-600" /> {name}
          </p>
          <p className="text-sm text-zinc-500">{email}</p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="profile-name">Full name</Label>
          <Input id="profile-name" value={name} onChange={(e) => setName(e.target.value)} />
          {errors.name && <FieldError message={errors.name} />}
        </div>
        <div>
          <Label htmlFor="profile-phone">
            <Phone className="mr-1 inline h-3.5 w-3.5" /> Mobile number
          </Label>
          <Input id="profile-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="03001234567" inputMode="tel" />
          {errors.phone && <FieldError message={errors.phone} />}
        </div>
      </div>

      <Button className="mt-5" onClick={save} disabled={pending}>
        {pending ? <Spinner /> : "Save changes"}
      </Button>
    </section>
  );
}
