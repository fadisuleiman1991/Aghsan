import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import test from "node:test";

registerHooks({ resolve(specifier, context, next) {
  if (specifier.startsWith(".") && !/\.[a-z]+$/i.test(specifier)) {
    const file = new URL(specifier + ".ts", context.parentURL);
    if (existsSync(file)) return { url: file.href, shortCircuit: true };
  }
  return next(specifier, context);
} });
const { presentationMetadataColumns } = await import("../src/domain/trees/presentation-columns.ts");
const { librarySummaryKeys,libraryDefaultHiddenColumns } = await import("../src/domain/meta/library-tree-metadata.ts");
const { messages } = await import("../src/shared/i18n/translations.ts");
const node = { id: "n", parentId: "p", kind: "item", relationTypeId: "part" };
const context = { meta: false, showShortcutOriginal: true,
  relationLabels: new Map([["part", "Part of"]]), typeIds: ["content", "tasks"],
  typeNames: new Map([["content", "Content"], ["tasks", "Tasks"]]),
  originalName: () => "Original title", translate: message => message };

test("metadata field IDs, visibility and order stay compatible with saved views", () => {
  const ordinary = presentationMetadataColumns(context);
  const hidden = presentationMetadataColumns({...context, showShortcutOriginal: false, relationLabels:new Map()});
  const meta = presentationMetadataColumns({...context, meta:true});
  assert.deepEqual(ordinary.leadingKeys, ["shortcutOriginal", "relationTypeId", "allowedParentRelationTypeIds", "allowedChildRelationTypeIds"]);
  assert.deepEqual(hidden.leadingKeys, []);
  assert.deepEqual(ordinary.afterKindKeys, ["description", "temporaryLevel"]);
  assert.deepEqual(meta.afterKindKeys, ["metaNodeCount", "metaVisibility", "metaType", "metaArchived", "metaPermissionGiven", "metaPermissionReceived",...librarySummaryKeys]);
});

test("metadata columns keep stable filter values independent of display text", () => {
  const {byKey} = presentationMetadataColumns(context);
  const parent = byKey.get("relationTypeId");
  assert.equal(parent.text(node), "Part of");
  assert.equal(parent.filterValue(node), "part");
  assert.equal(parent.field.optionLabels.part, "Part of");
  assert.equal(parent.text({...node,parentId:null}), "");
  const archived = byKey.get("metaArchived");
  assert.equal(archived.text({...node,metaArchived:true}), messages.libraryArchived);
  assert.equal(archived.filterValue(node), "active");
  assert.equal(archived.filterValue({...node,metaArchived:true}), "archived");
  assert.deepEqual(byKey.get("metaType").field.options, ["content","tasks"]);
  assert.equal(byKey.get("metaNodeCount").field.type,"number");
  assert.equal(byKey.get("metaNodeCount").text({...node,metaNodeCount:0}),"0");
  assert.equal(byKey.get("metaNodeCount").text(node),"");
  assert.equal(presentationMetadataColumns({...context,meta:true,libraryCountValue:()=>3797}).byKey.get("metaNodeCount").text({...node,kind:"category",metaNodeCount:7}),"3797");
  assert.equal(byKey.get("metaType").text({...node,metaType:"tasks"}), "Tasks");
  assert.equal(byKey.get("metaCategoryCount").text({...node,metaSummary:{metaCategoryCount:0}}),"0");
  assert.equal(byKey.get("metaCategoryCount").text(node),"");
  assert.equal(byKey.get("metaUpdated").field.type,"date");
  assert.equal(libraryDefaultHiddenColumns(["name","metaNodeCount","metaVersion","metaOwnerName","metaUpdated"],false).join(","),"metaVersion,metaOwnerName");
});

test("shortcut and relationship rendering respects the existing empty and inherited cases", () => {
  const {byKey} = presentationMetadataColumns(context);
  const original = byKey.get("shortcutOriginal");
  assert.equal(original.appliesTo(node),false);
  assert.equal(original.appliesTo({...node,shortcutTo:"a"}),true);
  assert.equal(original.text({...node,shortcutTo:"a"}),"Original title");
  const child = byKey.get("allowedChildRelationTypeIds");
  assert.equal(child.text({...node,shortcutTo:"a"}),"");
  assert.equal(child.text(node),messages.anyChildRelation);
  assert.equal(child.text({...node,allowedChildRelationTypeIds:[]}),messages.noTypedChildRelations);
  assert.equal(byKey.get("metaVisibility").text({...node,kind:"category",metaVisibility:"public"}),"");
});
