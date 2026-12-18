export type Account = {
  id: string;
  displayName: string;
  arabicName: string;
  email: string;
  role: string;
  emailVerified: boolean;
  created: number;
  suspended: boolean;
  protected: boolean;
  recovery?: {
    requestedAt: number;
    linkActive: boolean;
    needsAttention: boolean;
    manual?: boolean;
  };
};
export type AccountPage = {
  users: Account[];
  page: number;
  total: number;
  pageSize: number;
  emailEnabled: boolean;
};
export type Action = "suspend" | "reactivate" | "revoke" | "sendRecovery" | "manualRecovery";
