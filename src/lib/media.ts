import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type Bucket = "profile-photos" | "post-media" | "message-media";

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];
const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];
const AUDIO_TYPES = ["audio/webm", "audio/mpeg", "audio/mp4", "audio/ogg", "audio/wav"];
const MAX_IMAGE = 10 * 1024 * 1024;
const MAX_MEDIA = 50 * 1024 * 1024;

export function detectMediaKind(file: File): "image" | "video" | "audio" | null {
  if (IMAGE_TYPES.includes(file.type) || file.type.startsWith("image/")) return "image";
  if (VIDEO_TYPES.includes(file.type) || file.type.startsWith("video/")) return "video";
  if (AUDIO_TYPES.includes(file.type) || file.type.startsWith("audio/")) return "audio";
  return null;
}

export function validateFile(file: File) {
  const kind = detectMediaKind(file);
  if (!kind) return "That file type isn't supported.";
  if (kind === "image" && file.size > MAX_IMAGE) return "Images must be under 10 MB.";
  if (kind !== "image" && file.size > MAX_MEDIA) return "Files must be under 50 MB.";
  return null;
}

/** Downscale + re-encode an image in the browser so uploads stay fast. */
export async function compressImage(file: File, maxSide = 1440, quality = 0.82): Promise<Blob> {
  if (typeof document === "undefined") return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close?.();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", quality),
    );
    return blob && blob.size < file.size ? blob : file;
  } catch {
    return file;
  }
}

export async function uploadMedia(
  bucket: Bucket,
  userId: string,
  file: File,
  onProgress?: (pct: number) => void,
): Promise<{ path: string; kind: "image" | "video" | "audio" }> {
  const kind = detectMediaKind(file) ?? "image";
  onProgress?.(10);
  const body = kind === "image" ? await compressImage(file) : file;
  onProgress?.(45);
  const ext = kind === "image" ? "jpg" : (file.name.split(".").pop() ?? "bin").toLowerCase();
  const path = `${userId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(bucket).upload(path, body, {
    contentType: kind === "image" ? "image/jpeg" : file.type || "application/octet-stream",
    upsert: false,
  });
  if (error) throw error;
  onProgress?.(100);
  return { path, kind };
}

const urlCache = new Map<string, { url: string; expires: number }>();

export async function getSignedUrl(bucket: Bucket, path: string | null | undefined) {
  if (!path) return null;
  const key = `${bucket}/${path}`;
  const hit = urlCache.get(key);
  if (hit && hit.expires > Date.now()) return hit.url;
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 3600);
  if (error || !data?.signedUrl) return null;
  urlCache.set(key, { url: data.signedUrl, expires: Date.now() + 50 * 60 * 1000 });
  return data.signedUrl;
}

export function useSignedUrl(bucket: Bucket, path: string | null | undefined) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    if (!path) {
      setUrl(null);
      return;
    }
    void getSignedUrl(bucket, path).then((next) => {
      if (active) setUrl(next);
    });
    return () => {
      active = false;
    };
  }, [bucket, path]);
  return url;
}

export async function removeMedia(bucket: Bucket, path: string) {
  await supabase.storage.from(bucket).remove([path]);
  urlCache.delete(`${bucket}/${path}`);
}
