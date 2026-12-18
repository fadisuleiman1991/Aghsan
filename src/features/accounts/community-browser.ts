"use client";
import { api } from "../../infrastructure/browser/workspace-api";

export type CommunityPerson = {
  id: string;
  displayName: string;
  arabicName: string;
  photo: boolean;
};
export type CommunityContact = CommunityPerson & { state: "pending" | "active"; outgoing: boolean };
export type CommunityMessage = { id: string; text: string; at: number; mine: boolean };

export function communityApi(language: string, query: Record<string, string> = {}, body?: unknown) {
  return api("/api/community?" + new URLSearchParams({ lang: language, ...query }), body);
}
export function communityPhotoUrl(id: string, revision?: number) {
  return (
    "/api/community?" +
    new URLSearchParams({ photo: id, ...(revision ? { v: String(revision) } : {}) })
  );
}
export function communityName(person: CommunityPerson, language: string) {
  return (language.split("-")[0] === "ar" ? person.arabicName : "") || person.displayName;
}

export async function compressProfilePhoto(file: File): Promise<string> {
  if (
    !file.type.startsWith("image/") ||
    file.type === "image/svg+xml" ||
    file.size > 8 * 1024 * 1024
  )
    throw Error("profile-photo");
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const edge = Math.min(img.naturalWidth, img.naturalHeight);
    if (!edge || img.naturalWidth * img.naturalHeight > 40_000_000) throw Error("profile-photo");
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = Math.min(256, edge);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error("profile-photo");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(
      img,
      (img.naturalWidth - edge) / 2,
      (img.naturalHeight - edge) / 2,
      edge,
      edge,
      0,
      0,
      canvas.width,
      canvas.height,
    );
    return canvas.toDataURL("image/jpeg", 0.82).split(",")[1];
  } finally {
    URL.revokeObjectURL(url);
  }
}
