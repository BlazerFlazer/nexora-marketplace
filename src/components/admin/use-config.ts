"use client";
import { useState } from "react";
import { useAdminAction } from "./ui";

/** Draft → preview → publish workflow for a SiteConfiguration key. */
export function useConfigEditor<T>(key: string, published: T, draft: T | null) {
  const [value, setValue] = useState<T>(draft ?? published);
  const [hasDraft, setHasDraft] = useState(!!draft);
  const [previewNonce, setPreviewNonce] = useState(0);
  const { run, busy } = useAdminAction();
  const dirtyVsPublished = JSON.stringify(value) !== JSON.stringify(published);

  const saveDraft = async () => {
    if (await run(`/api/admin/config/${key}`, { method: "PUT", json: { value, mode: "draft" } }, "Draft saved — preview updated")) {
      setHasDraft(true);
      setPreviewNonce((n) => n + 1);
    }
  };
  const publish = async () => {
    if (!confirm("Publish these changes to the live storefront?")) return;
    if (await run(`/api/admin/config/${key}`, { method: "PUT", json: { value, mode: "publish" } }, "Published")) {
      setHasDraft(false);
      setPreviewNonce((n) => n + 1);
    }
  };
  const discard = async () => {
    if (await run(`/api/admin/config/${key}`, { method: "PUT", json: { value: null, mode: "discard" } }, "Draft discarded")) {
      setValue(published);
      setHasDraft(false);
      setPreviewNonce((n) => n + 1);
    }
  };
  return { value, setValue, hasDraft, dirtyVsPublished, saveDraft, publish, discard, busy, previewNonce };
}
