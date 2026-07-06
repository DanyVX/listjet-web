export default function NotificationsPanel({ onClose }: { onClose: () => void }) {
  return (
    <>
      <div style={{ position: "fixed", inset: 0, zIndex: 35 }} onClick={onClose} />
      <div className="notif-panel">
        <div className="notif-head">Notifications</div>
        <p style={{ color: "var(--text-secondary)", fontSize: "0.85rem", padding: "0.75rem 0.7rem 0.5rem", lineHeight: 1.5 }}>
          You&apos;re all caught up. We&apos;ll notify you here when a listing run finishes.
        </p>
      </div>
    </>
  );
}
