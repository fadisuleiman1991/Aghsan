"use client";
import { Send } from "lucide-react";
import { useWorkspace } from "../context";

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
  } = useWorkspace();
  return (
    modal === "chat" &&
    tree && (
      <div className="chat">
        <p>
          {$tr(
            "اكتب طلبك لتنفيذه على الشجرة مباشرة. يمكنك التراجع، ثم اضغط حفظ لاعتماد التغييرات.",
          )}
        </p>
        <label>
          {$tr("الوضع")}
          <select
            value={chatMode}
            onChange={(e) => {
              setChatMode(e.target.value);
              setChatPlan(null);
            }}
          >
            <option value="commands">
              {$tr("مساعد الأوامر \u2014 يعمل محليًا")}
            </option>
            <option value="ai">
              {$tr("ذكاء اصطناعي \u2014 يتطلب ربط الخدمة")}
            </option>
          </select>
        </label>
        {chatMode === "ai" && !capabilities.aiEnabled && (
          <p className="service-note">
            {$tr("خدمة الذكاء الاصطناعي غير مربوطة بعد.")}
          </p>
        )}
        <p className="muted">
          {$tr(
            "مثال: أضف صنف \u00ABالبرمجة\u00BB أو أضف عنصر \u00ABJava\u00BB تحت \u00ABالبرمجة\u00BB.",
          )}
        </p>
        {chatMode === "ai" && (
          <p className="service-note">
            {$tr(
              "سيُرسل نص رسالتك وبيانات الفرع المحدد إلى OpenAI لتجهيز الخطة. سياق الطلب حتى 300 عقدة.",
            )}
          </p>
        )}
        <textarea
          rows={4}
          aria-label={$tr("رسالتك للمساعد")}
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
          {$tr("تنفيذ الطلب")}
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
            <p role="status">{$tr("تم تنفيذ الطلب على الشجرة.")}</p>
          </div>
        )}
      </div>
    )
  );
}
