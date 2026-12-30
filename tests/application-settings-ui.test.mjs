import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { create, act } from "react-test-renderer";
import { mockMenuDocument } from "./helpers/ui-controls.mjs";
const { ApplicationSettings, ApplicationSettingsImport } = await import("../src/features/preferences/components/ApplicationSettings.tsx");
const { WorkspaceDeviceActions } = await import("../src/features/preferences/components/PreferenceActions.tsx");
const { WorkspaceContext } = await import("../src/workspace/context.tsx");
const { default: FileField } = await import("../src/shared/ui/FileField.tsx");
const { default: FieldMenu } = await import("../src/shared/ui/FieldMenu.tsx");
const { messages } = await import("../src/shared/i18n/translations.ts");
const { translateText } = await import("../src/shared/i18n/i18n.ts");
const { resolveWorkspaceDialog } = await import("../src/workspace/workspace-dialogs.ts");
mockMenuDocument();
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const h=React.createElement;
const sample={format:"aghsan-settings-v1",scope:"application",values:{motion:"off"}};
const action=(root,label)=>root.findAllByType("button").find(b=>React.Children.toArray(b.props.children).includes(label));
test("application settings menu opens and explicit import mode applies only valid application files",async()=>{
  for(const language of ["ar","de","en"]){
    const tr=s=>translateText(s,language);
    const calls=[];
    const context={
      $tr:tr,busy:false,preferences:{ready:true,isolated:true,values:{"account:motion":"off"},importPortableSettings:async(bundle,mode)=>calls.push([bundle,mode])},
      openChildModal:id=>calls.push(id),resetPreferences:()=>calls.push("reset"),
      run:async work=>{try{await work();return true;}catch(error){calls.push(error.message);return false;}},
      closeModal:()=>calls.push("closed"),setNotice:notice=>calls.push(notice),
    };
    let instance;
    const mount=async(Component)=>{await act(async()=>{instance=create(h(WorkspaceContext.Provider,{value:context},h(Component)));});};
    await mount(WorkspaceDeviceActions);
    const open=action(instance.root,tr(messages.applicationSettings));
    assert.ok(open);
    assert.equal(action(instance.root,tr(messages.resetPreferencesToDefaults)),undefined);
    await act(async()=>open.props.onClick());
    assert.equal(calls.pop(),"applicationSettings");
    await act(async()=>instance.unmount());
    await mount(ApplicationSettings);
    const exportAction=action(instance.root,tr(messages.applicationSettingsExport));
    assert.ok(exportAction);
    let blob, filename, clicked=false;
    const previousDocument=globalThis.document, previousCreate=URL.createObjectURL, previousRevoke=URL.revokeObjectURL, previousTimer=globalThis.setTimeout;
    try {
      globalThis.document=Object.assign(new EventTarget(),{body:{appendChild:()=>{}},
        createElement:()=>({click(){filename=this.download;clicked=true;},remove(){}})});
      URL.createObjectURL=value=>{blob=value;return "blob:test";};
      URL.revokeObjectURL=()=>{};
      globalThis.setTimeout=(fn,delay,...args)=>delay===20000?1:previousTimer(fn,delay,...args);
      await act(async()=>exportAction.props.onClick());
      assert.equal(clicked,true);
      assert.equal(filename,"aghsan-settings.json");
      assert.deepEqual(JSON.parse(await blob.text()),sample);
    } finally {globalThis.document=previousDocument;URL.createObjectURL=previousCreate;URL.revokeObjectURL=previousRevoke;globalThis.setTimeout=previousTimer;}
    await act(async()=>action(instance.root,tr(messages.applicationSettingsImport)).props.onClick());
    assert.equal(calls.pop(),"applicationSettingsImport");
    await act(async()=>action(instance.root,tr(messages.resetPreferencesToDefaults)).props.onClick());
    assert.equal(calls.pop(),"reset");
    await act(async()=>instance.unmount());
    assert.equal(resolveWorkspaceDialog("applicationSettings",{user:null,authMode:"login"}).title,messages.applicationSettings);
    assert.equal(resolveWorkspaceDialog("applicationSettingsImport",{user:null,authMode:"login"}).title,messages.applicationSettingsImport);
    await mount(ApplicationSettingsImport);
    const apply=()=>action(instance.root,tr(messages.apply));
    assert.equal(apply().props.disabled,true);
    const select=async(data)=>{await act(async()=>instance.root.findByType(FileField).props.onSelect(new File([JSON.stringify(data)],"settings.json")));};
    await select({...sample,scope:"tree"});
    assert.equal(apply().props.disabled,true);
    assert.ok(calls.pop());
    await select(sample);
    assert.equal(apply().props.disabled,true);
    await act(async()=>instance.root.findByType(FieldMenu).props.onValueChange("merge"));
    assert.equal(apply().props.disabled,false);
    await act(async()=>apply().props.onClick());
    assert.deepEqual(calls.splice(-3),[[sample,"merge"],messages.applicationSettingsImported,"closed"]);
    await select(sample);
    assert.equal(apply().props.disabled,true);
    await act(async()=>instance.root.findByType(FieldMenu).props.onValueChange("replace"));
    await act(async()=>apply().props.onClick());
    assert.deepEqual(calls.splice(-3),[[sample,"replace"],messages.applicationSettingsImported,"closed"]);
    await act(async()=>instance.unmount());
  }
});
