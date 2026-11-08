"use client";

import { useRef, useState } from "react";
import { UploadCloud, Trash2, ImagePlus } from "lucide-react";
import { Input, Button, Badge } from "@/components/ui/form";
import { useToast } from "@/components/ui/dialog";

type SignaturePayload = {
  uploadUrl: string;
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  signature: string;
};

/** Cloudinary signed direct upload + manual URL fallback. */
export function ImageUploader({
  urls,
  onChange,
  folder = "products",
}: {
  urls: string[];
  onChange: (urls: string[]) => void;
  folder?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [manualUrl, setManualUrl] = useState("");
  const toast = useToast();

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      const sigRes = await fetch(`/api/admin/upload-signature?folder=${encodeURIComponent(folder)}`);
      if (!sigRes.ok) {
        const body = await sigRes.json().catch(() => ({}));
        throw new Error(body.error ?? "Could not get upload signature");
      }
      const sig: SignaturePayload = await sigRes.json();

      const uploaded: string[] = [];
      for (const file of Array.from(files)) {
        if (!file.type.startsWith("image/")) continue;
        const form = new FormData();
        form.append("file", file);
        form.append("api_key", sig.apiKey);
        form.append("timestamp", String(sig.timestamp));
        form.append("folder", sig.folder);
        form.append("signature", sig.signature);
        const res = await fetch(sig.uploadUrl, { method: "POST", body: form });
        const data = (await res.json()) as { secure_url?: string; error?: { message?: string } };
        if (!res.ok || !data.secure_url) throw new Error(data.error?.message ?? "Upload failed");
        uploaded.push(data.secure_url);
      }
      if (uploaded.length === 0) throw new Error("No valid image files");
      onChange([...urls, ...uploaded]);
      toast(`Uploaded ${uploaded.length} image(s)`);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Upload failed", "error");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function addManualUrl() {
    const url = manualUrl.trim();
    if (!url) return;
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      toast("Enter a valid URL", "error");
      return;
    }
    // next/image can only optimize hosts listed in next.config.ts remotePatterns;
    // anything else would render broken in the storefront. Warn loudly here
    // instead of shipping a product card with a dead image.
    if (!isAllowedImageHost(parsed.hostname)) {
      toast(
        `Host "${parsed.hostname}" is not on the image allowlist (next.config.ts). The image will not render — upload via Cloudinary instead.`,
        "error"
      );
      return;
    }
    onChange([...urls, url]);
    setManualUrl("");
  }

  function removeAt(index: number) {
    onChange(urls.filter((_, i) => i !== index));
  }

  function move(from: number, to: number) {
    if (to < 0 || to >= urls.length) return;
    const next = [...urls];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
  }

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          void handleFiles(e.dataTransfer.files);
        }}
        className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-zinc-300 bg-zinc-50 px-4 py-6 text-center"
      >
        <UploadCloud className="mb-2 h-6 w-6 text-zinc-400" />
        <p className="text-xs text-zinc-500">Drag &amp; drop images here, or</p>
        <Button type="button" variant="outline" size="sm" className="mt-2" disabled={uploading} onClick={() => inputRef.current?.click()}>
          <ImagePlus className="h-4 w-4" />
          {uploading ? "Uploading..." : "Select files"}
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => void handleFiles(e.target.files)}
        />
        <Badge tone="brand" className="mt-2">Uploaded to Cloudinary as admin</Badge>
      </div>

      <div className="flex gap-2">
        <Input
          placeholder="...or paste an image URL"
          value={manualUrl}
          onChange={(e) => setManualUrl(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addManualUrl();
            }
          }}
        />
        <Button type="button" variant="secondary" onClick={addManualUrl}>
          Add
        </Button>
      </div>

      {urls.length === 0 ? (
        <p className="text-xs text-zinc-400">No images yet - the first image becomes the thumbnail.</p>
      ) : (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {urls.map((url, i) => (
            <div key={`${url}-${i}`} className="group relative overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={replaceSrc(url)} alt="" className="h-24 w-full object-cover" />
              {i === 0 && <Badge tone="success" className="absolute left-1 top-1">Cover</Badge>}
              <div className="absolute inset-x-1 bottom-1 flex justify-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                <button type="button" onClick={() => move(i, i - 1)} className="rounded-full bg-white p-1 text-[10px] shadow" aria-label="Move left">
                  ‹
                </button>
                <button type="button" onClick={() => removeAt(i)} className="rounded-full bg-red-600 p-1 text-white shadow" aria-label="Remove">
                  <Trash2 className="h-3 w-3" />
                </button>
                <button type="button" onClick={() => move(i, i + 1)} className="rounded-full bg-white p-1 text-[10px] shadow" aria-label="Move right">
                  ›
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Serve smaller Cloudinary images in grids to keep the admin fast. */
function replaceSrc(url: string) {
  if (url.includes("/upload/")) return url.replace("/upload/", "/upload/w_300,h_300,c_fill,q_auto/");
  return url;
}

/** Keep in sync with next.config.ts images.remotePatterns. */
function isAllowedImageHost(hostname: string): boolean {
  if (hostname === "res.cloudinary.com") return true;
  if (hostname.endsWith(".staticflickr.com")) return true;
  if (hostname === "cdn.stocksnap.io" || hostname.endsWith(".stocksnap.io")) return true;
  if (hostname === "upload.wikimedia.org" || hostname.endsWith(".wikimedia.org")) return true;
  if (hostname === "picsum.photos" || hostname.endsWith(".picsum.photos")) return true;
  if (hostname.endsWith(".fastly.picsum.photos")) return true;
  return false;
}
