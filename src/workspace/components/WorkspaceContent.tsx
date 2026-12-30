"use client";
import { messages } from "../../shared/i18n/translations";
import { GitBranch, LogIn, Plus } from "lucide-react";
import { baseTypes } from "../../domain/trees/model";
import { useWorkspace } from "../context";
import { NodeTypeProvider } from "../../features/tree-editor/components/fields/NodeTypeProvider";
import Breadcrumb from "../../features/tree-editor/components/Breadcrumb";
import TreeCanvas from "../../features/tree-editor/components/TreeCanvas";
import TreeHeading from "../../features/tree-editor/components/TreeHeading";
import TextReplacementPreview from "./TextReplacementPreview";
import WorkspaceFooter from "./WorkspaceFooter";
import WorkspaceToolbar from "./WorkspaceToolbar";
import { DirectEntryProvider } from "../../features/tree-editor/components/DirectEntry";
import TreeFullscreen from "../../features/tree-editor/components/TreeFullscreen";

export default function WorkspaceContent({ desktop = false }: { desktop?: boolean }) {
  const {
    $tr,
    user,
    trees,
    tree,
    loading,
    linkedTreeUnavailable,
    setNewTree,
    setModal,
    typeName,
    protect,
  } = useWorkspace();
  const showcaseTypes = baseTypes;
  const hasOwnTrees = !!user && trees.some((entry) => entry.owner === user.id);
  return loading ? (
    <div className="welcome">
      <GitBranch size={40} />
      <h1>{$tr(messages.preparingYourWorkspace)}</h1>
    </div>
  ) : !tree ? (
    <div className="welcome-frame" data-focus-group="home">
      {linkedTreeUnavailable && (
        <p className="form-error welcome-link-alert" role="alert">
          {$tr(messages.treeLinkUnavailable)}
        </p>
      )}
      <div className="welcome">
        <div className="welcome-intro">
          <div className="welcome-symbol">
            <GitBranch size={62} />
          </div>
          <span className="eyebrow">{$tr(messages.everyIdeaStartsWithABranch)}</span>
          <h1>
            {$tr(messages.giveYourIdeas)}
            <br />
            <em>{$tr(messages.roomToGrow)}</em>
          </h1>
          <p>
            {$tr(messages.homeTreeSummary)}
            <br />
            {$tr(messages.moveFromTheBigPictureToThe)}
          </p>
          <div className="inline welcome-actions">
            <button
              className="primary button"
              onClick={() => {
                if (!protect()) return;
                setNewTree({ name: "", type: "content", folder: "" });
                setModal("tree");
              }}
            >
              <Plus size={18} />
              {$tr(hasOwnTrees ? messages.createNewTree : messages.createYourFirstTree)}
            </button>
            {!user && (
              <button className="button" onClick={() => setModal("auth")}>
                <LogIn size={18} />
                {$tr(messages.logIn)}
              </button>
            )}
          </div>
        </div>
        <div className="type-showcase">
          {showcaseTypes.map((t) => (
            <div key={t.id}>
              <span style={{ color: t.color, background: t.color + "15" }}>{t.icon}</span>
              <strong>{typeName(t)}</strong>
              <p>
                {
                  (
                    {
                      tasks: $tr(messages.turnGoalsIntoSteps),
                      content: $tr(messages.putEveryItemInItsPlace),
                      quiz: $tr(messages.quizShowcase),
                      knowledge: $tr(messages.connectYourKnowledge),
                      properties: $tr(messages.propertyTreeShowcase),
                      stem: $tr(messages.stemTreeShowcase),
                    } as any
                  )[t.id]
                }
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  ) : (
    <NodeTypeProvider key={tree.id}>
      <DirectEntryProvider>
        <TreeFullscreen>
          {(control, compactFullscreen, leadingControl, wideFullscreen) => (
            <>
              <TreeHeading desktop={desktop} />
              {!compactFullscreen && <WorkspaceToolbar desktop={desktop} fullscreenControl={control} leadingControl={leadingControl} wideFullscreen={wideFullscreen} />}
              <Breadcrumb />
              <TreeCanvas desktop={desktop} />
              <TextReplacementPreview />
              <WorkspaceFooter />
            </>
          )}
        </TreeFullscreen>
      </DirectEntryProvider>
    </NodeTypeProvider>
  );
}
