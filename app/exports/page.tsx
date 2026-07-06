"use client";

import Link from "next/link";
import AppShell from "@/components/AppShell";
import { IconDownload } from "@/components/Icons";

export default function ExportsPage() {
  return (
    <AppShell>
      <div className="page-head">
        <h1 className="page-title">Exports</h1>
        <p className="page-sub">Your generated CSV files, ready for eBay Seller Hub.</p>
      </div>

      <div className="empty">
        <div className="empty-ico"><IconDownload /></div>
        <h3>No exports yet</h3>
        <p>Exports will appear here after your first listing run. Each one stays available to download again.</p>
        <Link href="/tool" className="btn btn-primary btn-lg">Start a run</Link>
      </div>
    </AppShell>
  );
}
