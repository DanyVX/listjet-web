"use client";

// Shared "nothing here yet" state — every empty page should answer three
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
    <div className="empty-state card card-bordered">
      {icon && <div className="empty-state-icon">{icon}</div>}
      <h3 className="empty-state-title">{title}</h3>
      <p className="empty-state-desc">{description}</p>
      {actionLabel && (actionHref ? (
        <a className="btn btn-primary" href={actionHref}>
          {actionLabel}
        </a>
      ) : (
        <button type="button" className="btn btn-primary" onClick={onAction}>
          {actionLabel}
        </button>
      ))}
    </div>
  );
}
