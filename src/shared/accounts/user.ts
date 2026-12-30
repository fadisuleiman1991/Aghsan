export type User = {
  id: string;
  email: string;
  role: string;
  must_change: number;
  email_verified: number;
};

/** Source code and its generated workspace are reserved for active administrators. */
export function canAccessCodeTree(user: Pick<User, "role" | "must_change"> | null | undefined): boolean {
  return user?.role === "admin" && !user.must_change;
}
