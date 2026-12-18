"use client";
import { MessageCircle } from "lucide-react";
import { useWorkspace } from "../../../workspace/context";
import ActionButton from "../../../shared/ui/ActionButton";
import { communityText } from "../../../shared/i18n/community-copy";

export default function ProfileCommunitySettings() {
  const { user, language, openChildModal } = useWorkspace();
  const t = (key: Parameters<typeof communityText>[0]) => communityText(key, language);
  if (!user?.id || user.must_change) return null;
  return (
    <section className="community-profile">
      <ActionButton
        type="button"
        className="button full"
        onClick={() => openChildModal("community")}
      >
        <MessageCircle size={16} aria-hidden="true" />
        {t("title")}
      </ActionButton>
    </section>
  );
}
