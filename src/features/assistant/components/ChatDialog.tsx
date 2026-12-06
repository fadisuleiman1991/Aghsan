"use client";
import { messages } from "../../../shared/i18n/translations";
import { Send } from "lucide-react";
import { useAssistantState } from "../../../workspace/context";

export default function ChatDialog() {
  const {
    modal,
    tree,
    $tr,
    chatMode,
    setChatMode,
    setChatPlan,
    capabilities,
    chatMessage,
    setChatMessage,
    busy,
    chat,
    chatPlan,
  } = useAssistantState();
  return (
    modal === "chat" &&
    tree && (
      <div className="chat">
        <p>
          {$tr(
            messages.enterARequestToApplyToThe,
          )}
        </p>
        <label>
          {$tr(messages.mode)}
          <select
            value={chatMode}
            onChange={(e) => {
              setChatMode(e.target.value);
              setChatPlan(null);
            }}
          >
            <option value="commands">
              {$tr(messages.commandAssistantWorksLocally)}
            </option>
            <option value="ai">
              {$tr(messages.aiRequiresServiceConnection)}
            </option>
          </select>
        </label>
        {chatMode === "ai" && !capabilities.aiEnabled && (
          <p className="service-note">
            {$tr(messages.theAiServiceIsNotConnectedYet)}
          </p>
        )}
        <p className="muted">
          {$tr(
            messages.exampleAddCategoryProgrammingOrAddItem,
          )}
        </p>
        {chatMode === "ai" && (
          <p className="service-note">
            {$tr(
              messages.yourMessageAndSelectedBranchDataWill,
            )}
          </p>
        )}
        <textarea
          rows={4}
          aria-label={$tr(messages.yourMessageToTheAssistant)}
          value={chatMessage}
          onChange={(e) => setChatMessage(e.target.value)}
        />
        <button
          className="button primary full"
          disabled={
            busy ||
            !chatMessage.trim() ||
            (chatMode === "ai" && !capabilities.aiEnabled)
          }
          onClick={chat}
        >
          <Send size={16} />
          {$tr(messages.applyRequest)}
        </button>
        {chatPlan && (
          <div className="plan-preview">
            <h3>{chatPlan.summary}</h3>
            <ol>
              {chatPlan.operations.map((op, i) => (
                <li key={i}>
                  <strong>{op.action}</strong>{" "}
                  {op.name ||
                    tree.nodes.find((n) => n.id === op.id)?.name ||
                    op.id}
                </li>
              ))}
            </ol>
            <p role="status">{$tr(messages.theRequestWasAppliedToTheTree)}</p>
          </div>
        )}
      </div>
    )
  );
}
