"use client";
import { useEffect, useState, type ReactNode } from "react";
import { communityApi, communityPhotoUrl } from "../community-browser";

export default function AccountAvatarPhoto({
  id,
  language,
  children,
}: {
  id: string;
  language: string;
  children: ReactNode;
}) {
  const [photo, setPhoto] = useState<{ id: string; revision: number } | null>(null);
  useEffect(() => {
    let current = true;
    const update = () => {
      void communityApi(language)
        .then((result) => {
          if (current) setPhoto(result.photo ? { id, revision: Date.now() } : null);
        })
        .catch(() => {
          /* Preserve the existing letter/icon fallback. */
        });
    };
    update();
    window.addEventListener("aghsan-profile-photo", update);
    return () => {
      current = false;
      window.removeEventListener("aghsan-profile-photo", update);
    };
  }, [id, language]);
  return photo?.id === id ? (
    <img
      className="community-photo-image"
      src={communityPhotoUrl(id, photo.revision)}
      alt=""
      onError={() => setPhoto(null)}
    />
  ) : (
    children
  );
}
