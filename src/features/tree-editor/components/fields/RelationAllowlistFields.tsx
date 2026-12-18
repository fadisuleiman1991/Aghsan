"use client";
import type { RelationType } from "../../../../domain/trees/node-relations";

export default function RelationAllowlistFields({
  title,
  restrict,
  types,
  allowed,
  disabled,
  onChange,
}: {
  title: string;
  restrict: string;
  types: RelationType[];
  allowed?: string[];
  disabled?: boolean;
  onChange: (value: string[] | undefined) => void;
}) {
  return (
    <fieldset className="node-relation-fields">
      <legend>{title}</legend>
      <label className="inline-preference-check">
        <input
          type="checkbox"
          disabled={disabled}
          checked={allowed !== undefined}
          onChange={(event) =>
            onChange(event.currentTarget.checked ? types.map(({ id }) => id) : undefined)
          }
        />
        <span>{restrict}</span>
      </label>
      {allowed !== undefined &&
        types.map(({ id, label }) => (
          <label className="inline-preference-check" key={id}>
            <input
              type="checkbox"
              disabled={disabled}
              checked={allowed.includes(id)}
              onChange={(event) =>
                onChange(
                  event.currentTarget.checked
                    ? [...allowed, id]
                    : allowed.filter((value) => value !== id),
                )
              }
            />
            <span>
              <bdi>{label}</bdi>
            </span>
          </label>
        ))}
    </fieldset>
  );
}
