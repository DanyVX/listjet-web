"use client";

// Shared "nothing here yet" state — every empty surface should answer three
// questions: what this page does, how to begin, and what a first action
// looks like. Never just leave a blank page.
export default function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  actionHref,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  actionHref?: string;
}) {
  return (
    <div className="lj-empty">
      {icon && <div className="lj-empty-ico">{icon}</div>}
      <h3>{title}</h3>
      <p>{description}</p>
      {actionLabel && (actionHref ? (
        <a
          className="lj-btn lj-btn-primary"
          href={actionHref}
          {...(/^https?:\/\//.test(actionHref) ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        >
          {actionLabel}
        </a>
      ) : onAction ? (
        <button type="button" className="lj-btn lj-btn-primary" onClick={onAction}>
          {actionLabel}
        </button>
      ) : (
        <span className="lj-caption">{actionLabel}</span>
      ))}
    </div>
  );
}
