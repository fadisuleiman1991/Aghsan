import {
  sqliteTable,
  text,
  integer,
  index,
  primaryKey,
  unique,
  uniqueIndex,
  check,
  foreignKey,
} from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";
export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  username: text("username"),
  salt: text("salt").notNull(),
  hash: text("hash").notNull(),
  role: text("role").notNull().default("user"),
  mustChange: integer("must_change").notNull().default(0),
  emailVerified: integer("email_verified").notNull().default(0),
  created: integer("created").notNull(),
},t=>[uniqueIndex("users_username_unique").on(t.username).where(sql`${t.username} IS NOT NULL`)]);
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
  nameKey: text("name_key"),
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
},t=>[uniqueIndex("tree_owner_name_key_unique").on(t.owner,t.nameKey).where(sql`${t.nameKey} IS NOT NULL`)]);
// Deletion receipts keep no tree content, names or draft payloads. A device
// may prune a local draft only when its own account has a matching receipt.
export const draftTreeDeletions = sqliteTable(
  "draft_tree_deletions",
  {
    owner: text("owner").notNull().references(() => users.id, { onDelete: "cascade" }),
    treeId: text("tree_id").notNull(),
  },
  (t) => [primaryKey({ columns: [t.owner, t.treeId] })],
);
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
  propertySchema: text("property_schema").notNull().default("[]"),
  schemaVersion: integer("schema_version").notNull().default(0),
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

// Separate from user preferences, library trees and backups; never serialized
// to the browser. OAuth states are short-lived and one-time.
export const googleSourceConnections = sqliteTable("google_source_connections", {
  owner: text("owner").primaryKey().references(() => users.id, {onDelete:"cascade"}),
  encryptedToken: text("encrypted_token").notNull(),
  scopes: text("scopes").notNull(),
  updated: integer("updated").notNull(),
  generation: text("generation"),
});
export const googleSourceStates = sqliteTable("google_source_states", {
  stateHash: text("state_hash").primaryKey(),
  owner: text("owner").notNull().unique().references(() => users.id, {onDelete:"cascade"}),
  sessionHash: text("session_hash").notNull(),
  encryptedVerifier: text("encrypted_verifier").notNull(),
  scopes: text("scopes").notNull(),
  expires: integer("expires").notNull(),
},t=>[index("google_source_states_owner").on(t.owner),index("google_source_states_expiry").on(t.expires)]);

// A separate one-shot Personal Mode OAuth nonce. Never stores provider
// tokens, titles, IDs, or any result. Consumed atomically before exchange.
export const googlePersonalPreviewStates = sqliteTable("google_personal_preview_states", {
  stateHash: text("state_hash").primaryKey(),
  owner: text("owner").notNull().unique().references(() => users.id, {onDelete:"cascade"}),
  sessionHash: text("session_hash").notNull(),
  encryptedVerifier: text("encrypted_verifier").notNull(),
  language: text("language").notNull(),
  expires: integer("expires").notNull(),
},t=>[index("google_personal_preview_states_expiry").on(t.expires)]);

// Non-resetting, server-owned reservation ledger for the classification trial.
export const aiClassificationBudget = sqliteTable("ai_classification_budget", {
  id: text("id").primaryKey(),
  reservedMicrousd: integer("reserved_microusd").notNull(),
});

// Manual positive-only synchronization. Profiles are bound to an immutable
// OAuth connection generation, not a mutable refresh token or display name.
export const googleSyncProfiles = sqliteTable("google_sync_profiles", {
  id:text("id").primaryKey(),
  owner:text("owner").notNull().references(()=>users.id,{onDelete:"cascade"}),
  treeId:text("tree_id").notNull().references(()=>trees.id,{onDelete:"cascade"}),
  source:text("source",{enum:["youtube","drive"]}).notNull(),
  generation:text("generation").notNull(),
  enabled:integer("enabled").notNull().default(1),
  revision:integer("revision").notNull().default(1),
  created:integer("created").notNull(),
  lastChecked:integer("last_checked"),
  lastStatus:text("last_status").notNull().default("never"),
  lastImported:integer("last_imported"),
  scheduleIntervalMs:integer("schedule_interval_ms").notNull().default(0),
  nextCheck:integer("next_check"),
  leaseUntil:integer("lease_until"),
},t=>[unique("google_sync_profiles_binding").on(t.owner,t.treeId,t.source,t.generation),index("google_sync_profiles_owner").on(t.owner),index("google_sync_profiles_due").on(t.owner,t.scheduleIntervalMs,t.nextCheck)]);
export const googleSyncPreviews = sqliteTable("google_sync_previews", {
  id:text("id").primaryKey(),
  owner:text("owner").notNull().references(()=>users.id,{onDelete:"cascade"}),
  profileId:text("profile_id").notNull().references(()=>googleSyncProfiles.id,{onDelete:"cascade"}),
  revision:integer("revision").notNull(),
  generation:text("generation").notNull(),
  treeVersion:integer("tree_version").notNull(),
  cipher:text("cipher").notNull(),
  expires:integer("expires").notNull(),
},t=>[index("google_sync_previews_expiry").on(t.expires),index("google_sync_previews_profile").on(t.profileId)]);

// Separate additive permission tree: no implicit legacy group activation.
export const permissionGroupFolders=sqliteTable("permission_group_folders",{
 id:text("id").primaryKey().notNull(),ownerId:text("owner_id").notNull().references(()=>users.id,{onDelete:"cascade"}),
 parentId:text("parent_id"),name:text("name").notNull(),
},t=>[unique().on(t.id,t.ownerId),foreignKey({columns:[t.parentId,t.ownerId],foreignColumns:[t.id,t.ownerId]}).onDelete("cascade"),
 index("permission_group_folders_owner").on(t.ownerId,t.parentId),check("permission_folder_name",sql`length(trim(${t.name})) BETWEEN 1 AND 100`),
 check("permission_folder_parent",sql`${t.parentId} IS NULL OR ${t.parentId}<>${t.id}`)]);
export const permissionGroups=sqliteTable("permission_groups",{
 id:text("id").primaryKey().notNull(),ownerId:text("owner_id").notNull().references(()=>users.id,{onDelete:"cascade"}),
 folderId:text("folder_id"),name:text("name").notNull(),nameKey:text("name_key"),
},t=>[uniqueIndex("permission_group_owner_name_key_unique").on(t.ownerId,t.nameKey).where(sql`${t.nameKey} IS NOT NULL`),foreignKey({columns:[t.folderId,t.ownerId],foreignColumns:[permissionGroupFolders.id,permissionGroupFolders.ownerId]}).onDelete("cascade"),
 index("permission_groups_owner").on(t.ownerId,t.folderId),check("permission_group_name",sql`length(trim(${t.name})) BETWEEN 1 AND 100`)]);
export const permissionGroupMembers=sqliteTable("permission_group_members",{
 groupId:text("group_id").notNull().references(()=>permissionGroups.id,{onDelete:"cascade"}),email:text("email").notNull(),
},t=>[primaryKey({columns:[t.groupId,t.email]}),index("permission_group_members_email").on(t.email,t.groupId),
 check("permission_group_member_email",sql`${t.email}=lower(trim(${t.email})) AND length(${t.email}) BETWEEN 3 AND 254 AND instr(${t.email},'@')>1`)]);
export const permissionGroupTrees=sqliteTable("permission_group_trees",{
 groupId:text("group_id").notNull().references(()=>permissionGroups.id,{onDelete:"cascade"}),
 treeId:text("tree_id").notNull().references(()=>trees.id,{onDelete:"cascade"}),wholeRole:text("whole_role",{enum:["none","read","propose","edit"]}).notNull().default("none"),
 scopeMode:text("scope_mode",{enum:["scoped","whole"]}).notNull().default("scoped"),
},t=>[primaryKey({columns:[t.groupId,t.treeId]}),index("permission_group_trees_tree").on(t.treeId,t.groupId),
 check("permission_group_tree_role",sql`${t.wholeRole} IN ('none','read','propose','edit')`)]);
export const permissionGroupFields=sqliteTable("permission_group_fields",{
 groupId:text("group_id").notNull(),treeId:text("tree_id").notNull(),fieldKey:text("field_key").notNull(),
 role:text("role",{enum:["none","read","propose","edit"]}).notNull(),
},t=>[primaryKey({columns:[t.groupId,t.treeId,t.fieldKey]}),
 foreignKey({columns:[t.groupId,t.treeId],foreignColumns:[permissionGroupTrees.groupId,permissionGroupTrees.treeId]}).onDelete("cascade"),
 check("permission_group_field_key",sql`length(${t.fieldKey}) BETWEEN 8 AND 112 AND (${t.fieldKey} LIKE 'custom:%' OR ${t.fieldKey} LIKE 'builtin:%')`),
 check("permission_group_field_role",sql`${t.role} IN ('none','read','propose','edit')`)]);

// Scoped proposals are only explicit patches, never complete tree snapshots.
export const permissionScopedProposals=sqliteTable("permission_scoped_proposals",{
 id:text("id").primaryKey().notNull(),treeId:text("tree_id").notNull().references(()=>trees.id,{onDelete:"cascade"}),
 authorId:text("author_id").notNull().references(()=>users.id,{onDelete:"cascade"}),
 treeOwner:text("tree_owner").notNull().references(()=>users.id,{onDelete:"cascade"}),
 baseVersion:integer("base_version").notNull(),createdAt:integer("created_at").notNull(),
 patches:text("patches").notNull(),mediaRefs:text("media_refs").notNull(),
},t=>[unique("permission_scoped_proposals_tree_author").on(t.treeId,t.authorId),
 index("permission_scoped_proposals_owner").on(t.treeOwner,t.treeId,t.createdAt),
 check("permission_scoped_proposals_patch_size",sql`length(${t.patches}) BETWEEN 2 AND 256000 AND json_valid(${t.patches})`),
 check("permission_scoped_proposals_media",sql`json_valid(${t.mediaRefs}) AND json_type(${t.mediaRefs})='array'`)]);

export const permissionOperationMatrices=sqliteTable("permission_operation_matrices",{
 groupId:text("group_id").notNull(),treeId:text("tree_id").notNull(),
 scopeMode:text("scope_mode").notNull(),matrix:text("matrix").notNull(),
},t=>[primaryKey({columns:[t.groupId,t.treeId]}),
 foreignKey({columns:[t.groupId,t.treeId],foreignColumns:[permissionGroupTrees.groupId,permissionGroupTrees.treeId]}).onDelete("cascade"),
 check("operation_matrix_scope",sql`${t.scopeMode} IN ('scoped','whole')`),check("operation_matrix_valid",sql`json_valid(${t.matrix})`)]);
export const permissionMatrixReadRequests=sqliteTable("permission_matrix_read_requests",{
 groupId:text("group_id").notNull(),treeId:text("tree_id").notNull(),userId:text("user_id").notNull().references(()=>users.id,{onDelete:"cascade"}),
 status:text("status").notNull(),matrix:text("matrix").notNull(),requestedAt:integer("requested_at").notNull(),
},t=>[primaryKey({columns:[t.groupId,t.treeId,t.userId]}),
 foreignKey({columns:[t.groupId,t.treeId],foreignColumns:[permissionOperationMatrices.groupId,permissionOperationMatrices.treeId]}).onDelete("cascade"),
 check("operation_matrix_read_status",sql`${t.status} IN ('pending','approved')`)]);

export const permissionGroupBoundMembers=sqliteTable("permission_group_bound_members",{
 groupId:text("group_id").notNull().references(()=>permissionGroups.id,{onDelete:"cascade"}),
 userId:text("user_id").notNull().references(()=>users.id,{onDelete:"cascade"}),
},t=>[primaryKey({columns:[t.groupId,t.userId]})]);
export const permissionLegacyOrigin=sqliteTable("permission_legacy_origin",{
 groupId:text("group_id").primaryKey().references(()=>permissionGroups.id,{onDelete:"cascade"}),
 treeId:text("tree_id").notNull().references(()=>trees.id,{onDelete:"cascade"}),
 kind:text("kind").notNull(),subject:text("subject").notNull(),updated:integer("updated").notNull(),
},t=>[check("legacy_origin_kind",sql`${t.kind} IN ('id','email')`)]);

// Viewer-local organization, independent of the granting user's folder.
export const permissionIncomingPlacements=sqliteTable("permission_incoming_placements",{
 groupId:text("group_id").notNull().references(()=>permissionGroups.id,{onDelete:"cascade"}),
 userId:text("user_id").notNull().references(()=>users.id,{onDelete:"cascade"}),
 folderId:text("folder_id"),
},t=>[primaryKey({columns:[t.groupId,t.userId]}),
 foreignKey({columns:[t.folderId,t.userId],foreignColumns:[permissionGroupFolders.id,permissionGroupFolders.ownerId]}).onDelete("cascade"),
 index("permission_incoming_placements_folder").on(t.folderId,t.userId)]);
// A quit persists across account email changes, until the owner intentionally
// grants the account access again.
export const permissionGroupDepartures=sqliteTable("permission_group_departures",{
 groupId:text("group_id").notNull().references(()=>permissionGroups.id,{onDelete:"cascade"}),
 userId:text("user_id").notNull().references(()=>users.id,{onDelete:"cascade"}),
},t=>[primaryKey({columns:[t.groupId,t.userId]})]);

// Play safety controls; versioned consent and private per-account blocking.
export const acceptedTerms = sqliteTable("accepted_terms", {
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  version: text("version").notNull(),
  acceptedAt: integer("accepted_at").notNull(),
}, t => [primaryKey({ columns: [t.userId, t.version] })]);
export const userBlocks = sqliteTable("user_blocks", {
  blocker: text("blocker").notNull().references(() => users.id, { onDelete: "cascade" }),
  blocked: text("blocked").notNull().references(() => users.id, { onDelete: "cascade" }),
  created: integer("created").notNull(),
}, t => [primaryKey({ columns: [t.blocker, t.blocked] }), index("user_blocks_reverse").on(t.blocked, t.blocker), check("user_blocks_distinct", sql`${t.blocker} <> ${t.blocked}`)]);
export const moderationReports = sqliteTable("moderation_reports", {
  id: text("id").primaryKey(),
  reporterId: text("reporter_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  targetKind: text("target_kind").notNull(),
  targetId: text("target_id").notNull(),
  targetOwner: text("target_owner").notNull().references(() => users.id, { onDelete: "cascade" }),
  reason: text("reason").notNull(),
  created: integer("created").notNull(),
  status: text("status").notNull().default("pending"),
  reviewedAt: integer("reviewed_at"),
}, t => [uniqueIndex("moderation_reports_unique").on(t.reporterId,t.targetKind,t.targetId), index("moderation_reports_status").on(t.status,t.created,t.id),
  check("moderation_reports_target_kind", sql`${t.targetKind} IN ('user','tree')`),
  check("moderation_reports_reason", sql`${t.reason} IN ('abuse','harassment','illegal','spam','privacy','other')`),
  check("moderation_reports_status_values", sql`${t.status} IN ('pending','reviewed','dismissed')`)]);
// Erasure requests are bound to an existing account; tombstones have no name,
// e-mail, credentials or tree content and prevent resurrection of erased data.
export const accountErasureRequests=sqliteTable("account_erasure_requests",{
 userId:text("user_id").primaryKey().notNull().references(()=>users.id,{onDelete:"cascade"}),
 requestedAt:integer("requested_at").notNull(),source:text("source").notNull().default("account"),
},t=>[check("account_erasure_request_source",sql`${t.source} IN ('account','manual')`)]);
export const accountErasureJobs=sqliteTable("account_erasure_jobs",{
 userId:text("user_id").primaryKey().notNull(), claim:text("claim").notNull(),
 startedAt:integer("started_at").notNull(),completedAt:integer("completed_at"),
});
export const accountErasureObjects=sqliteTable("account_erasure_objects",{
 userId:text("user_id").notNull().references(()=>accountErasureJobs.userId,{onDelete:"cascade"}),
 kind:text("kind").notNull(),objectId:text("object_id").notNull(),
},t=>[primaryKey({columns:[t.kind,t.objectId]}),check("account_erasure_kind",sql`${t.kind} IN ('tree','media')`),index("account_erasure_objects_user").on(t.userId)]);

export const externalAuthIdentities = sqliteTable("external_auth_identities", {
  provider: text("provider").notNull(),
  subject: text("subject").notNull(),
  accountId: text("account_id").notNull().references(() => users.id, { onDelete:"cascade" }),
  created: integer("created").notNull(),
}, t => [primaryKey({ columns: [t.provider, t.subject] }), unique().on(t.accountId,t.provider)]);
export const externalAuthTransactions = sqliteTable("external_auth_transactions", {
  stateHash: text("state_hash").primaryKey(),
  bindingHash: text("binding_hash").notNull(),
  provider: text("provider").notNull(),
  nonce: text("nonce").notNull(),
  verifier: text("verifier").notNull(),
  mode: text("mode").notNull(),
  accountId: text("account_id").references(() => users.id, { onDelete:"cascade" }),
  sessionHash: text("session_hash"),
  expires: integer("expires").notNull(),
}, t => [index("external_auth_transactions_expires").on(t.expires), check("external_auth_transaction_mode",sql`${t.mode} IN ('login','register','link')`)]);
