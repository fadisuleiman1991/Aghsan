import {sqliteTable,text,integer,index,primaryKey} from 'drizzle-orm/sqlite-core';
export const users=sqliteTable('users',{id:text('id').primaryKey(),email:text('email').notNull().unique(),salt:text('salt').notNull(),hash:text('hash').notNull(),role:text('role').notNull().default('user'),mustChange:integer('must_change').notNull().default(0),emailVerified:integer('email_verified').notNull().default(0),created:integer('created').notNull()});
export const sessions=sqliteTable('sessions',{token:text('token').primaryKey(),userId:text('user_id').notNull(),expires:integer('expires').notNull()});
export const attempts=sqliteTable('login_attempts',{key:text('key').primaryKey(),count:integer('count').notNull().default(0),expires:integer('expires').notNull()});
export const trees=sqliteTable('trees',{id:text('id').primaryKey(),owner:text('owner').notNull(),folder:text('folder'),name:text('name').notNull(),color:text('color'),type:text('type').notNull(),visibility:text('visibility').notNull().default('private'),pending:integer('pending').notNull().default(0),archived:integer('archived').notNull().default(0),data:text('data').notNull(),propertySchema:text('property_schema'),taskStages:text('task_stages'),version:integer('version').notNull().default(1),lastOp:text('last_op'),mediaRefs:text('media_refs').notNull().default('[]'),updated:integer('updated').notNull()});
export const folders=sqliteTable('folders',{id:text('id').primaryKey(),owner:text('owner').notNull(),parent:text('parent'),name:text('name').notNull(),color:text('color').notNull().default('#73dcc5'),sortOrder:integer('sort_order').notNull().default(0),archived:integer('archived').notNull().default(0)});
export const types=sqliteTable('tree_types',{id:text('id').primaryKey(),owner:text('owner').notNull(),name:text('name').notNull(),icon:text('icon').notNull(),color:text('color').notNull(),semantics:text('semantics').notNull()});
export const media=sqliteTable('media',{id:text('id').primaryKey(),owner:text('owner').notNull(),mime:text('mime').notNull()});

export const accountTokens=sqliteTable('account_tokens',{token:text('token').primaryKey(),userId:text('user_id').notNull(),purpose:text('purpose').notNull(),expires:integer('expires').notNull(),used:text('used')},t=>[index('account_tokens_user_purpose').on(t.userId,t.purpose)]);
export const treeChunks=sqliteTable('tree_chunks',{id:text('id').primaryKey(),treeId:text('tree_id').notNull(),revision:text('revision').notNull(),position:integer('position').notNull(),content:text('content').notNull(),created:integer('created').notNull()},t=>[index('tree_chunks_tree_revision').on(t.treeId,t.revision,t.position)]);
export const maintenanceLocks=sqliteTable('maintenance_locks',{id:text('id').primaryKey(),token:text('token').notNull(),expires:integer('expires').notNull()});

export const libraryState=sqliteTable('library_state',{owner:text('owner').primaryKey(),revision:integer('revision').notNull().default(0),operation:text('operation')});

export const sharedTreePlacements=sqliteTable('shared_tree_placements',{
  owner:text('owner').notNull().references(()=>users.id,{onDelete:'cascade'}),
  treeId:text('tree_id').notNull().references(()=>trees.id,{onDelete:'cascade'}),
  folder:text('folder').references(()=>folders.id,{onDelete:'set null'}),
},t=>[primaryKey({columns:[t.owner,t.treeId]})]);

export const userPreferences=sqliteTable('user_preferences',{
 owner:text('owner').notNull().references(()=>users.id,{onDelete:'cascade'}),
 key:text('key').notNull(),value:text('value').notNull(),updated:integer('updated').notNull(),
},t=>[primaryKey({columns:[t.owner,t.key]})]);
