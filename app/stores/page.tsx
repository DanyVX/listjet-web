"use client";

import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { showToast } from "@/components/ToastHost";
import { useStore, type Store } from "@/lib/StoreContext";
import { supabaseBrowser } from "@/lib/supabase-browser";
import { IconStore, IconPlus, IconCheck, IconX } from "@/components/Icons";
import { track } from "@/lib/analytics";

async function authedFetch(path: string, init: RequestInit = {}) {
  const { data } = await supabaseBrowser.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Your session expired — please log in again.");
  const res = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...(init.headers ?? {}) },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || "Something went wrong. Please try again.");
  return body;
}

export default function StoresPage() {
  const { stores, currentStore, setCurrentStore, loading, refresh } = useStore();
  const [storeLimit, setStoreLimit] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [newUsername, setNewUsername] = useState("");
  const [newMarketplace, setNewMarketplace] = useState<"EBAY_US" | "EBAY_GB">("EBAY_US");
  const [saving, setSaving] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [archivingId, setArchivingId] = useState<string | null>(null);

  useEffect(() => {
    supabaseBrowser.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      const { data: row } = await supabaseBrowser
        .from("users")
        .select("store_limit")
        .eq("id", data.user.id)
        .single();
      setStoreLimit(row?.store_limit ?? 1);
    });
  }, []);

  const activeCount = stores.length;
  const atLimit = storeLimit !== null && activeCount >= storeLimit;

  async function createStore() {
    setSaving(true);
    try {
      const body = await authedFetch("/api/stores", {
        method: "POST",
        body: JSON.stringify({ name: newName, ebay_seller_username: newUsername, marketplace: newMarketplace }),
      });
      track("store_created", { marketplace: newMarketplace });
      showToast("Store created");
      setNewName("");
      setNewUsername("");
      setNewMarketplace("EBAY_US");
      setAdding(false);
      setStoreLimit(body.store_limit ?? storeLimit);
      await refresh();
    } catch (e) {
      showToast(e instanceof Error ? e.message : "Could not create the store.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function renameStore(store: Store) {
    if (!renameValue.trim() || renameValue.trim() === store.name) {
      setRenamingId(null);
      return;
    }
    try {
      await authedFetch("/api/stores", {
        method: "PATCH",
        body: JSON.stringify({ store_id: store.id, name: renameValue.trim() }),
      });
      showToast("Store renamed");
      setRenamingId(null);
      await refresh();
    } catch (e) {
      showToast(e instanceof Error ? e.message : "Could not rename the store.", "error");
    }
  }

  async function setStoreStatus(store: Store, status: "active" | "archived") {
    try {
      await authedFetch("/api/stores", {
        method: "PATCH",
        body: JSON.stringify({ store_id: store.id, status }),
      });
      showToast(status === "archived" ? "Store archived" : "Store reactivated");
      setArchivingId(null);
      await refresh();
    } catch (e) {
      showToast(e instanceof Error ? e.message : "Could not update the store.", "error");
    }
  }

  return (
    <AppShell title="Stores">
      <div className="lj-settings">
        <div className="lj-card">
          <div className="lj-card-head">
            <h2 className="lj-h2">Your stores</h2>
            {storeLimit !== null && (
              <span className="lj-badge lj-badge-neutral plain">
                {activeCount} of {storeLimit} used
              </span>
            )}
          </div>
          <div className="lj-card-section">
            {loading ? (
              <p className="lj-caption">Loading stores…</p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--lj-s3)" }}>
                {stores.map((s) => (
                  <div key={s.id} className="lj-setting-row">
                    <div className="lj-setting-info" style={{ flex: 1 }}>
                      {renamingId === s.id ? (
                        <div style={{ display: "flex", gap: "var(--lj-s2)", alignItems: "center" }}>
                          <input
                            className="lj-input"
                            autoFocus
                            value={renameValue}
                            onChange={(e) => setRenameValue(e.target.value)}
                            onKeyDown={(e) => e.key === "Enter" && renameStore(s)}
                            maxLength={80}
                          />
                          <button className="lj-icon-btn" aria-label="Save name" onClick={() => renameStore(s)}>
                            <IconCheck />
                          </button>
                          <button className="lj-icon-btn" aria-label="Cancel" onClick={() => setRenamingId(null)}>
                            <IconX />
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="lj-setting-title" style={{ display: "flex", alignItems: "center", gap: "var(--lj-s2)" }}>
                            <IconStore />
                            {s.name}
                            {currentStore?.id === s.id && (
                              <span className="lj-badge lj-badge-neutral plain">Current</span>
                            )}
                          </div>
                          <div className="lj-setting-desc">
                            {s.marketplace === "EBAY_GB" ? "eBay UK" : "eBay US"} · {s.currency}
                            {s.ebay_seller_username ? ` · ${s.ebay_seller_username}` : ""}
                          </div>
                        </>
                      )}
                    </div>
                    <div style={{ display: "flex", gap: "var(--lj-s2)" }}>
                      {renamingId !== s.id && (
                        <>
                          {currentStore?.id !== s.id && (
                            <button className="lj-btn lj-btn-outline lj-btn-sm" onClick={() => setCurrentStore(s)}>
                              Switch to
                            </button>
                          )}
                          <button
                            className="lj-btn lj-btn-outline lj-btn-sm"
                            onClick={() => { setRenamingId(s.id); setRenameValue(s.name); }}
                          >
                            Rename
                          </button>
                          <button
                            className="lj-btn lj-btn-outline lj-btn-sm"
                            onClick={() => setArchivingId(archivingId === s.id ? null : s.id)}
                          >
                            Archive
                          </button>
                        </>
                      )}
                    </div>
                    {archivingId === s.id && (
                      <div
                        style={{
                          width: "100%",
                          marginTop: "var(--lj-s2)",
                          background: "var(--lj-inset)",
                          borderRadius: "var(--lj-r-md)",
                          padding: "var(--lj-s3)",
                        }}
                      >
                        <p className="lj-caption" style={{ marginBottom: "var(--lj-s3)" }}>
                          Archiving <strong>{s.name}</strong> hides it from the store switcher and stops new
                          generations against it. Its history and dedupe records are kept — you can reactivate
                          it later if you have room under your plan&apos;s store limit.
                        </p>
                        <div style={{ display: "flex", gap: "var(--lj-s2)" }}>
                          <button className="lj-btn lj-btn-danger lj-btn-sm" onClick={() => setStoreStatus(s, "archived")}>
                            Archive store
                          </button>
                          <button className="lj-btn lj-btn-outline lj-btn-sm" onClick={() => setArchivingId(null)}>
                            Never mind
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
                {stores.length === 0 && !loading && (
                  <p className="lj-caption">No active stores yet — add one below to start generating.</p>
                )}
              </div>
            )}
          </div>

          <div className="lj-card-foot">
            {adding ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--lj-s3)", width: "100%" }}>
                <div className="lj-composer-fields">
                  <div className="lj-field">
                    <label className="lj-field-label" htmlFor="new-store-marketplace">Marketplace</label>
                    <select
                      id="new-store-marketplace"
                      className="lj-select"
                      value={newMarketplace}
                      onChange={(e) => setNewMarketplace(e.target.value as "EBAY_US" | "EBAY_GB")}
                    >
                      <option value="EBAY_US">eBay US (USD)</option>
                      <option value="EBAY_GB">eBay UK (GBP)</option>
                    </select>
                    <span className="lj-field-hint">
                      Sets this store&apos;s currency, categories, and listing format — can&apos;t be changed after
                      creation.
                    </span>
                  </div>
                  <div className="lj-field">
                    <label className="lj-field-label" htmlFor="new-store-name">Store name</label>
                    <input
                      id="new-store-name"
                      className="lj-input"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="e.g. Phone Accessories"
                      maxLength={80}
                      autoFocus
                    />
                  </div>
                  <div className="lj-field">
                    <label className="lj-field-label" htmlFor="new-store-username">eBay username (optional)</label>
                    <input
                      id="new-store-username"
                      className="lj-input"
                      value={newUsername}
                      onChange={(e) => setNewUsername(e.target.value)}
                      placeholder="Just a label for your reference"
                      maxLength={80}
                    />
                    <span className="lj-field-hint">
                      ListJet never connects to or accesses this eBay account — it&apos;s a label only, so you can
                      tell your stores apart.
                    </span>
                  </div>
                </div>
                <div style={{ display: "flex", gap: "var(--lj-s2)" }}>
                  <button className="lj-btn lj-btn-primary" onClick={createStore} disabled={saving}>
                    {saving ? "Creating…" : "Create store"}
                  </button>
                  <button className="lj-btn lj-btn-outline" onClick={() => setAdding(false)} disabled={saving}>
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <button
                className="lj-btn lj-btn-primary"
                onClick={() => setAdding(true)}
                disabled={atLimit}
                title={atLimit ? "You've used all the stores included in your plan" : undefined}
              >
                <IconPlus /> Add store
              </button>
            )}
            {atLimit && !adding && (
              <a href="/billing" className="lj-link" style={{ marginLeft: "var(--lj-s3)" }}>
                Add more stores on the Billing page
              </a>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
