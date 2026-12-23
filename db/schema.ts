import {
  sqliteTable,
  text,
  integer,
  index,
  primaryKey,
  unique,
  check,
} from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";
export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  salt: text("salt").notNull(),
  hash: text("hash").notNull(),
  role: text("role").notNull().default("user"),
  mustChange: integer("must_change").notNull().default(0),
  emailVerified: integer("email_verified").notNull().default(0),
  created: integer("created").notNull(),
});
export const sessions = sqliteTable("sessions", {
  token: text("token").primaryKey(),
  userId: text("user_id").notNull(),
  expires: integer("expires").notNull(),
});
export const attempts = sqliteTable("login_attempts", {
  key: text("key").primaryKey(),
  count: integer("count").notNull().default(0),
  expires: integer("expires").notNull(),
});
export const trees = sqliteTable("trees", {
  id: text("id").primaryKey(),
  owner: text("owner").notNull(),
  folder: text("folder"),
  name: text("name").notNull(),
  color: text("color"),
  type: text("type").notNull(),
  visibility: text("visibility").notNull().default("private"),
  pending: integer("pending").notNull().default(0),
  archived: integer("archived").notNull().default(0),
  data: text("data").notNull(),
  propertySchema: text("property_schema"),
  taskStages: text("task_stages"),
  version: integer("version").notNull().default(1),
  lastOp: text("last_op"),
  mediaRefs: text("media_refs").notNull().default("[]"),
  updated: integer("updated").notNull(),
});
export const folders = sqliteTable("folders", {
  id: text("id").primaryKey(),
  owner: text("owner").notNull(),
  parent: text("parent"),
  name: text("name").notNull(),
  color: text("color").notNull().default("#73dcc5"),
  sortOrder: integer("sort_order").notNull().default(0),
  archived: integer("archived").notNull().default(0),
});
export const types = sqliteTable("tree_types", {
  id: text("id").primaryKey(),
  owner: text("owner").notNull(),
  name: text("name").notNull(),
  icon: text("icon").notNull(),
  color: text("color").notNull(),
  semantics: text("semantics").notNull(),
});
export const media = sqliteTable("media", {
  id: text("id").primaryKey(),
  owner: text("owner").notNull(),
  mime: text("mime").notNull(),
});

export const accountTokens = sqliteTable(
  "account_tokens",
  {
    token: text("token").primaryKey(),
    userId: text("user_id").notNull(),
    purpose: text("purpose").notNull(),
    expires: integer("expires").notNull(),
    used: text("used"),
  },
  (t) => [index("account_tokens_user_purpose").on(t.userId, t.purpose)],
);
export const treeChunks = sqliteTable(
  "tree_chunks",
  {
    id: text("id").primaryKey(),
    treeId: text("tree_id").notNull(),
    revision: text("revision").notNull(),
    position: integer("position").notNull(),
    content: text("content").notNull(),
    created: integer("created").notNull(),
  },
  (t) => [index("tree_chunks_tree_revision").on(t.treeId, t.revision, t.position)],
);
export const maintenanceLocks = sqliteTable("maintenance_locks", {
  id: text("id").primaryKey(),
  token: text("token").notNull(),
  expires: integer("expires").notNull(),
});

export const libraryState = sqliteTable("library_state", {
  owner: text("owner").primaryKey(),
  revision: integer("revision").notNull().default(0),
  operation: text("operation"),
});

export const sharedTreePlacements = sqliteTable(
  "shared_tree_placements",
  {
    owner: text("owner")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    treeId: text("tree_id")
      .notNull()
      .references(() => trees.id, { onDelete: "cascade" }),
    folder: text("folder").references(() => folders.id, { onDelete: "set null" }),
  },
  (t) => [primaryKey({ columns: [t.owner, t.treeId] })],
);

export const userPreferences = sqliteTable(
  "user_preferences",
  {
    owner: text("owner")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    value: text("value").notNull(),
    updated: integer("updated").notNull(),
  },
  (t) => [primaryKey({ columns: [t.owner, t.key] })],
);

export const treeGrants = sqliteTable(
  "tree_grants",
  {
    treeId: text("tree_id")
      .notNull()
      .references(() => trees.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role", { enum: ["read", "propose", "edit"] }).notNull(),
    updated: integer("updated").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.treeId, t.userId] }),
    index("tree_grants_user").on(t.userId),
    check("tree_grants_valid_role", sql`${t.role} IN ('read','propose','edit')`),
  ],
);
export const treeEditProposals = sqliteTable(
  "tree_edit_proposals",
  {
    id: text("id").primaryKey().notNull(),
    treeId: text("tree_id")
      .notNull()
      .references(() => trees.id, { onDelete: "cascade" }),
    authorId: text("author_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    baseVersion: integer("base_version").notNull(),
    createdAt: integer("created_at").notNull(),
    nodeCount: integer("node_count").notNull(),
    mediaRefs: text("media_refs").notNull().default("[]"),
  },
  (t) => [unique("tree_edit_proposals_tree_author").on(t.treeId, t.authorId)],
);
export const treeEditProposalChunks = sqliteTable(
  "tree_edit_proposal_chunks",
  {
    proposalId: text("proposal_id")
      .notNull()
      .references(() => treeEditProposals.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    content: text("content").notNull(),
  },
  (t) => [primaryKey({ columns: [t.proposalId, t.position] })],
);

export const collaborationGroups = sqliteTable(
  "collaboration_groups",
  {
    id: text("id").primaryKey(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
  },
  (t) => [index("collaboration_groups_owner").on(t.ownerId)],
);
export const groupMembers = sqliteTable(
  "group_members",
  {
    groupId: text("group_id")
      .notNull()
      .references(() => collaborationGroups.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role", { enum: ["read", "propose", "edit"] }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.groupId, t.userId] }),
    index("group_members_user").on(t.userId, t.groupId),
  ],
);
export const groupTrees = sqliteTable(
  "group_trees",
  {
    groupId: text("group_id")
      .notNull()
      .references(() => collaborationGroups.id, { onDelete: "cascade" }),
    treeId: text("tree_id")
      .notNull()
      .unique()
      .references(() => trees.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.groupId, t.treeId] })],
);
export const groupInvitations = sqliteTable(
  "group_invitations",
  {
    groupId: text("group_id")
      .notNull()
      .references(() => collaborationGroups.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role", { enum: ["read", "propose", "edit"] }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.groupId, t.userId] }),
    index("group_invitations_user").on(t.userId, t.groupId),
  ],
);

export const taskTypes = sqliteTable(
  "task_types",
  {
    id: text("id").primaryKey(),
    treeId: text("tree_id")
      .notNull()
      .references(() => trees.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    color: text("color").notNull(),
    localizedName: text("localized_name"),
  },
  (t) => [index("task_types_tree").on(t.treeId)],
);
export const taskCollaboration = sqliteTable(
  "task_collaboration",
  {
    treeId: text("tree_id")
      .notNull()
      .references(() => trees.id, { onDelete: "cascade" }),
    nodeId: text("node_id").notNull(),
    typeId: text("type_id").references(() => taskTypes.id, { onDelete: "set null" }),
    assigneeId: text("assignee_id").references(() => users.id, { onDelete: "set null" }),
    taskName: text("task_name").notNull(),
    updated: integer("updated").notNull(),
  },
  (t) => [primaryKey({ columns: [t.treeId, t.nodeId] })],
);
export const taskAssignmentNotices = sqliteTable(
  "task_assignment_notices",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    recipient: text("recipient")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    treeId: text("tree_id")
      .notNull()
      .references(() => trees.id, { onDelete: "cascade" }),
    nodeId: text("node_id").notNull(),
    kind: text("kind", { enum: ["assigned", "removed"] }).notNull(),
    taskName: text("task_name").notNull(),
    created: integer("created").notNull(),
    readAt: integer("read_at"),
  },
  (t) => [index("task_assignment_notices_recipient").on(t.recipient, t.created)],
);

export const treeActivity = sqliteTable("tree_activity", {
  id: text("id").primaryKey(),
  treeId: text("tree_id").notNull().references(() => trees.id, { onDelete: "cascade" }),
  at: integer("at").notNull(),
  kind: text("kind").notNull(),
  actor: text("actor"),
  summary: text("summary"),
}, (t) => [
  index("tree_activity_recent").on(t.treeId, t.at, t.id),
  index("tree_activity_expiry").on(t.at),
]);
