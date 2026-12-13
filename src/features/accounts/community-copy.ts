import { translateText } from "../../shared/i18n/i18n";
import { isLanguage } from "../../shared/i18n/locales";
import { messages } from "../../shared/i18n/translations";

const communityMessages = {
  title: messages.communityTitle,
  photo: messages.systemProfilePhoto,
  changePhoto: messages.communityChangePhoto,
  removePhoto: messages.removeImage,
  photoError: messages.communityPhotoError,
  discoverable: messages.communityDiscoverable,
  visibilityHelp: messages.communityVisibilityHelp,
  nameRequired: messages.communityNameRequired,
  search: messages.communitySearch,
  searchHint: messages.communitySearchHint,
  noPeople: messages.communityNoPeople,
  noConnections: messages.communityNoConnections,
  privateLink: messages.communityPrivateLink,
  request: messages.communityRequest,
  pendingSent: messages.communityPendingSent,
  pendingReceived: messages.communityPendingReceived,
  accept: messages.communityAccept,
  decline: messages.communityDecline,
  cancel: messages.communityCancel,
  end: messages.communityEnd,
  confirmEnd: messages.communityConfirmEnd,
  connections: messages.communityConnections,
  open: messages.communityOpen,
  refresh: messages.communityRefresh,
  message: messages.communityMessage,
  send: messages.communitySend,
  noMessages: messages.communityNoMessages,
  unavailable: messages.communityUnavailable,
  updated: messages.communityUpdated,
  error: messages.communityError,
  loading: messages.communityLoading,
  signIn: messages.communitySignIn,
  rate: messages.communityRate,
} as const;

export type CommunityMessageKey = keyof typeof communityMessages;
export function communityText(key: CommunityMessageKey, language = "ar") {
  const base = language.split("-")[0];
  return translateText(communityMessages[key], isLanguage(base) ? base : "ar");
}
