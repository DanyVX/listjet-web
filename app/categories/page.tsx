"use client";

import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import EmptyState from "@/components/EmptyState";
import { showToast } from "@/components/ToastHost";
import { useStore } from "@/lib/StoreContext";
import { supabaseBrowser } from "@/lib/supabase-browser";
import { IconTools, IconPlus } from "@/components/Icons";

type Rule = {
  id: string;
  keyword: string;
  category_id: string;
  category_name: string | null;
  created_at: string;
};

type CategoryHit = { id: string; name: string };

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

export default function CategoriesPage() {
  const { currentStore, loading: storeLoading } = useStore();
  const [rules, setRules] = useState<Rule[] | null>(null);
  const [keyword, setKeyword] = useState("");
  const [categoryQuery, setCategoryQuery] = useState("");
  const [categoryHits, setCategoryHits] = useState<CategoryHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState<CategoryHit | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function load() {
    if (!currentStore) {
      setRules([]);
      return;
    }
    const { data } = await supabaseBrowser
      .from("store_category_rules")
      .select("id, keyword, category_id, category_name, created_at")
      .eq("store_id", currentStore.id)
      .order("created_at", { ascending: false });
    setRules((data as Rule[]) ?? []);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStore?.id]);

  // Debounced type-ahead against the eBay taxonomy for the current store's
  // marketplace (US vs UK categories don't line up 1:1).
  useEffect(() => {
    const q = categoryQuery.trim();
    if (q.length < 2 || !currentStore) {
      setCategoryHits([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const data = await authedFetch(
          `/api/categories/search?q=${encodeURIComponent(q)}&marketplace=${currentStore.marketplace}`
        );
        setCategoryHits(data.results ?? []);
      } catch {
        setCategoryHits([]);
      } finally {
        setSearching(false);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [categoryQuery, currentStore]);

  async function addRule() {
    if (!currentStore) return;
    const kw = keyword.trim().toLowerCase();
    if (!kw) {
      showToast("Enter a keyword to match against.", "error");
      return;
    }
    if (!selected) {
      showToast("Search for and pick a category.", "error");
      return;
    }
    setSaving(true);
    try {
      const { data: s } = await supabaseBrowser.auth.getSession();
      const userId = s.session?.user.id;
      if (!userId) throw new Error("Your session expired — please log in again.");
      const { error } = await supabaseBrowser.from("store_category_rules").insert({
        store_id: currentStore.id,
        user_id: userId,
        keyword: kw,
        category_id: selected.id,
        category_name: selected.name,
      });
      if (error) {
        throw new Error(
          error.code === "23505"
            ? `You already have a rule for "${kw}" — remove it first to change the category.`
            : error.message
        );
      }
      showToast("Rule added");
      setKeyword("");
      setCategoryQuery("");
      setSelected(null);
      setCategoryHits([]);
      await load();
    } catch (e) {
      showToast(e instanceof Error ? e.message : "Could not add the rule.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function deleteRule(rule: Rule) {
    setDeletingId(rule.id);
    setRules((prev) => prev?.filter((r) => r.id !== rule.id) ?? prev);
    const { error } = await supabaseBrowser.from("store_category_rules").delete().eq("id", rule.id);
    setDeletingId(null);
    if (error) {
      showToast("Could not remove the rule.", "error");
      await load();
    } else {
      showToast("Rule removed");
    }
  }

  const noStore = !storeLoading && !currentStore;

  return (
    <AppShell title="Categories">
      <p className="lj-page-intro">
        Force specific keywords into a specific eBay category, ahead of ListJet&apos;s automatic
        guess. Rules apply to every batch you generate for <strong>{currentStore?.name ?? "this store"}</strong>.
      </p>

      {noStore ? (
        <EmptyState
          icon={<IconTools />}
          title="No store selected"
          description="Create or select a store to manage its category rules."
          actionLabel="Go to Stores"
          actionHref="/stores"
        />
      ) : (
        <>
          <div className="lj-card" style={{ marginBottom: "var(--lj-s4)" }}>
            <div className="lj-card-head"><h2 className="lj-h2">Add a rule</h2></div>
            <div className="lj-card-section">
              <div className="lj-composer-fields">
                <div className="lj-field">
                  <label className="lj-field-label" htmlFor="rule-keyword">
                    When the search keyword contains…
                  </label>
                  <input
                    id="rule-keyword"
                    className="lj-input"
                    value={keyword}
                    onChange={(e) => setKeyword(e.target.value)}
                    placeholder="e.g. iphone case"
                    maxLength={120}
                  />
                </div>
                <div className="lj-field" style={{ position: "relative" }}>
                  <label className="lj-field-label" htmlFor="rule-category">
                    …use this category
                  </label>
                  <input
                    id="rule-category"
                    className="lj-input"
                    value={selected ? selected.name : categoryQuery}
                    onChange={(e) => {
                      setCategoryQuery(e.target.value);
                      setSelected(null);
                    }}
                    placeholder="Search eBay categories…"
                    autoComplete="off"
                  />
                  {!selected && categoryQuery.trim().length >= 2 && (
                    <div className="lj-pop" style={{ top: "100%", left: 0, right: 0, marginTop: 4, maxHeight: 240, overflow: "auto" }}>
                      {searching ? (
                        <div className="lj-menu-item" style={{ cursor: "default" }}>Searching…</div>
                      ) : categoryHits.length === 0 ? (
                        <div className="lj-menu-item" style={{ cursor: "default" }}>
                          No matches — try a broader term.
                        </div>
                      ) : (
                        categoryHits.map((hit) => (
                          <button
                            key={hit.id}
                            type="button"
                            className="lj-menu-item"
                            onClick={() => { setSelected(hit); setCategoryHits([]); }}
                          >
                            {hit.name}
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div className="lj-card-foot">
              <button className="lj-btn lj-btn-primary" onClick={addRule} disabled={saving}>
                <IconPlus /> {saving ? "Adding…" : "Add rule"}
              </button>
            </div>
          </div>

          {rules === null ? (
            <div className="lj-table-wrap" style={{ padding: "var(--lj-s4)" }}>
              {[0, 1].map((i) => (
                <div className="lj-skel" key={i} style={{ height: 16, margin: "var(--lj-s3) 0" }} />
              ))}
            </div>
          ) : rules.length === 0 ? (
            <EmptyState
              icon={<IconTools />}
              title="No category rules yet"
              description="Add one above to override ListJet's automatic category guess for specific keywords."
            />
          ) : (
            <div className="lj-table-wrap">
              <div className="lj-table-scroll">
                <table className="lj-table">
                  <thead>
                    <tr>
                      <th>Keyword contains</th>
                      <th>Category</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {rules.map((r) => (
                      <tr key={r.id}>
                        <td><span className="lj-mono">{r.keyword}</span></td>
                        <td>
                          <div className="lj-cell-main">{r.category_name || "—"}</div>
                          <div className="lj-cell-sub">{r.category_id}</div>
                        </td>
                        <td style={{ textAlign: "right" }}>
                          <button
                            type="button"
                            className="lj-link-quiet"
                            style={{ fontSize: "var(--lj-fs-sm)" }}
                            onClick={() => deleteRule(r)}
                            disabled={deletingId === r.id}
                          >
                            {deletingId === r.id ? "…" : "Remove"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </AppShell>
  );
}
