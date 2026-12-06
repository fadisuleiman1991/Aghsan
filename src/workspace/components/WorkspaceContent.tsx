"use client";
import { messages } from "../../shared/i18n/translations";
import { GitBranch, LogIn, Plus } from "lucide-react";
import { baseTypes } from "../../domain/trees/model";
import { useWorkspaceShellState } from "../context";
import { NodeTypeProvider } from "../../features/tree-editor/components/NodeTypeProvider";
import Breadcrumb from "../../features/tree-editor/components/Breadcrumb";
import TreeCanvas from "../../features/tree-editor/components/TreeCanvas";
import TreeHeading from "../../features/tree-editor/components/TreeHeading";
import WorkspaceFooter from "./WorkspaceFooter";
import WorkspaceToolbar from "./WorkspaceToolbar";

export default function WorkspaceContent() {
  const { $tr, user, tree, loading, setModal, typeName, protect } =
    useWorkspaceShellState();
  return loading ? (
    <div className="welcome">
      <GitBranch size={40} />
      <h1>{$tr(messages.preparingYourWorkspace)}</h1>
    </div>
  ) : !tree ? (
    <div className="welcome">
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
            if (protect()) setModal("tree");
          }}
        >
          <Plus size={18} />
          {$tr(messages.createYourFirstTree)}
        </button>
        {!user && (
          <button className="button" onClick={() => setModal("auth")}>
            <LogIn size={18} />
            {$tr(messages.logIn)}
          </button>
        )}
      </div>
      <div className="type-showcase">
        {baseTypes.filter((t) => t.id !== "properties").map((t) => (
          <div key={t.id}>
            <span style={{ color: t.color, background: t.color + "15" }}>
              {t.icon}
            </span>
            <strong>{typeName(t)}</strong>
            <p>
              {
                (
                  {
                    tasks: $tr(messages.turnGoalsIntoSteps),
                    content: $tr(messages.putEveryItemInItsPlace),
                    quiz: $tr(messages.quizShowcase),
                    knowledge: $tr(messages.connectYourKnowledge),
                  } as any
                )[t.id]
              }
            </p>
          </div>
        ))}
      </div>
    </div>
  ) : (
    <NodeTypeProvider key={tree.id}>
      <div className="tree-workspace">
        <TreeHeading />
        <WorkspaceToolbar />
        <Breadcrumb />
        <TreeCanvas />
        <WorkspaceFooter />
      </div>
    </NodeTypeProvider>
  );
}
