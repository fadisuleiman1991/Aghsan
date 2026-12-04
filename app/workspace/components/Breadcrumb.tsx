"use client";
import { ChevronLeft, Home } from "lucide-react";
import { Fragment } from "react";
import { nodePath } from "../../lib/model";
import { useWorkspace } from "../context";

export default function Breadcrumb() {
  const { setScope, setSelected, setSlide, $tr, scope, current, tree, owned } =
    useWorkspace();
  if (!tree) return null;
  const path = nodePath(tree.nodes, current?.id || scope);
  return (
    <nav className="breadcrumb" aria-label={$tr("مسار العقدة الحالية")}>
      <button
        type="button"
        onClick={() => {
          setScope(null);
          setSelected(null);
          setSlide(0);
        }}
        aria-current={path.length ? undefined : "location"}
      >
        <Home size={14} />
        {$tr("جذر الشجرة")}
      </button>
      {path.map((node, index) => (
        <Fragment key={node.id}>
          <ChevronLeft
            size={13}
            className="breadcrumb-separator"
            aria-hidden="true"
          />
          <button
            type="button"
            title={node.name}
            aria-current={index === path.length - 1 ? "location" : undefined}
            onClick={() => {
              setScope(node.id);
              setSelected(node.id);
              setSlide(0);
            }}
          >
            <bdi>{node.name}</bdi>
          </button>
        </Fragment>
      ))}
      <span className="breadcrumb-hint">
        {owned
          ? $tr("اسحب عقدة فوق أخرى لنقلها إلى داخلها")
          : $tr("وضع العرض فقط")}
      </span>
    </nav>
  );
}
