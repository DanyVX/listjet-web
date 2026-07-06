"use client";

import Link from "next/link";
import AppShell from "@/components/AppShell";
import { IconList } from "@/components/Icons";

export default function ListingsPage() {
  return (
    <AppShell>
      <div className="page-head">
        <h1 className="page-title">Listings</h1>
        <p className="page-sub">Every batch you generate will be listed here.</p>
      </div>

      <div className="empty">
        <div className="empty-ico"><IconList /></div>
        <h3>No listings yet</h3>
        <p>Generate your first batch and it will show up here, ready to review and export.</p>
        <Link href="/tool" className="btn btn-primary btn-lg">Generate listings</Link>
      </div>
    </AppShell>
  );
}
