// Server-only marker. It is not readable or writable through the preferences API.
export const suspensionKey = "internal:accountSuspended";
export const accountAvailableSql =
  "NOT EXISTS (SELECT 1 FROM user_preferences AS restriction WHERE restriction.owner=u.id AND restriction.key=?)";
