"use client";

import { useEffect, useRef, useState } from "react";
import { Columns2, Download, FileText, Paperclip, X } from "lucide-react";
import { MAX_FILE, fileSize } from "./files";
import { addFiles, ago, removeFile, uid } from "./store";
import { PillButton } from "./ui";
import type { CrmFile } from "./types";
import type { ViewProps } from "./views";

// Only plain pictures get a preview
const PICTURE = /^image\/(png|jpe?g|gif|webp|avif)$/;

export const FILE_CATEGORIES = [
  "Before",
  "After",
  "Document",
  "Contract",
  "Other",
] as const;

export type FileCategory = (typeof FILE_CATEGORIES)[number];

const categoryOf = (f: CrmFile): FileCategory | "" => f.category ?? "";

const CATEGORY_TONE: Record<FileCategory, string> = {
  Before: "bg-[var(--c-b)] text-[var(--c-b-ink)]",
  After: "bg-[var(--c-a)] text-[var(--c-a-ink)]",
  Document: "bg-[var(--c-hi)] text-[var(--c-hi-ink)]",
  Contract: "bg-[var(--c-dark)] text-[var(--c-dark-ink)]",
  Other: "bg-[var(--c-card)] text-[var(--c-muted)]",
};

/** The files of one person or record: drop, add, tag, preview, compare Before/After, download and delete. */
export function FileList({
  owner,
  name,
  state,
  change,
  notify,
  files,
}: Pick<ViewProps, "state" | "change" | "notify" | "files"> & {
  owner: string;
  /** Who or what the files belong to, for screen readers */
  name: string;
}) {
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploadCategory, setUploadCategory] = useState<FileCategory | "">("");
  const [compareOpen, setCompareOpen] = useState(false);
  const [lightbox, setLightbox] = useState<{ url: string; name: string } | null>(
    null,
  );
  const input = useRef<HTMLInputElement | null>(null);
  const list = state.files.filter((f) => f.owner === owner);

  const beforePhotos = list.filter(
    (f) => PICTURE.test(f.type) && categoryOf(f) === "Before",
  );
  const afterPhotos = list.filter(
    (f) => PICTURE.test(f.type) && categoryOf(f) === "After",
  );
  const canCompare = beforePhotos.length > 0 && afterPhotos.length > 0;

  async function add(chosen: File[]) {
    if (!chosen.length) return;
    const small = chosen.filter((f) => f.size <= MAX_FILE);
    setBusy(true);
    const saved: CrmFile[] = [];
    let failed = false;
    for (const file of small) {
      const id = uid("file");
      try {
        await files.put(id, file);
        const entry: CrmFile = {
          id,
          owner,
          name: file.name,
          type: file.type,
          size: file.size,
          at: Date.now(),
          ...(uploadCategory
            ? { category: uploadCategory }
            : PICTURE.test(file.type)
              ? {}
              : { category: "Document" }),
        };
        saved.push(entry);
      } catch {
        failed = true;
      }
    }
    setBusy(false);
    if (saved.length)
      change(
        (s) => addFiles(s, saved),
        saved.length === 1
          ? `Added ${saved[0].name}`
          : `Added ${saved.length} files`,
      );
    if (failed) notify("This browser could not store the file");
    else if (small.length < chosen.length)
      notify(`Files can be up to ${fileSize(MAX_FILE)} each`);
  }

  function setCategory(fileId: string, category: FileCategory | "") {
    change((s) => ({
      ...s,
      files: s.files.map((f) => {
        if (f.id !== fileId) return f;
        const copy: CrmFile = { ...f };
        if (category) copy.category = category;
        else delete copy.category;
        return copy;
      }),
    }));
  }

  async function download(file: CrmFile) {
    const blob = await files.get(file.id).catch(() => null);
    if (!blob) return notify(`${file.name} is no longer in this browser`);
    // Always saved, never opened: a web page someone attached must not run on this site
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          void add([...e.dataTransfer.files]);
        }}
        className={`flex flex-wrap items-center justify-between gap-2 rounded-[calc(var(--c-r)*0.6)] border border-dashed border-[var(--c-muted)] p-3.5 text-[13px] ${over ? "bg-[var(--c-hi)] text-[var(--c-hi-ink)]" : "text-[var(--c-muted)]"}`}
      >
        <span>Drop files here, up to {fileSize(MAX_FILE)} each</span>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Category for new files"
            value={uploadCategory}
            onChange={(e) =>
              setUploadCategory(e.target.value as FileCategory | "")
            }
            className="min-h-9 rounded-[var(--c-p)] border border-[var(--c-line)] bg-[var(--c-card)] px-3 text-[12px] font-medium text-[var(--c-ink)] focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]"
          >
            <option value="">Tag: Auto</option>
            {FILE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <PillButton disabled={busy} onClick={() => input.current?.click()}>
            <Paperclip className="h-4 w-4" aria-hidden="true" />
            {busy ? "Adding" : "Add files"}
          </PillButton>
        </div>
        <input
          ref={input}
          type="file"
          multiple
          tabIndex={-1}
          aria-label={`Attach files to ${name}`}
          className="sr-only"
          onChange={(e) => {
            const chosen = [...(e.target.files ?? [])];
            e.target.value = "";
            void add(chosen);
          }}
        />
      </div>

      {canCompare && (
        <div className="mt-3">
          <PillButton
            solid={compareOpen}
            aria-pressed={compareOpen}
            onClick={() => setCompareOpen((v) => !v)}
          >
            <Columns2 className="h-4 w-4" aria-hidden="true" />
            {compareOpen ? "Hide Before / After" : "Compare Before / After"}
          </PillButton>
          {compareOpen && (
            <div className="mt-2 grid grid-cols-2 gap-2 rounded-[calc(var(--c-r)*0.6)] border border-[var(--c-line)] bg-[var(--c-bg)] p-2.5">
              <CompareCard
                label="Before"
                file={beforePhotos[0]}
                files={files}
                onOpen={setLightbox}
              />
              <CompareCard
                label="After"
                file={afterPhotos[0]}
                files={files}
                onOpen={setLightbox}
              />
            </div>
          )}
        </div>
      )}

      <ul className="mt-3 space-y-2">
        {list.map((f) => {
          const cat = categoryOf(f);
          return (
            <li
              key={f.id}
              className="flex flex-wrap items-center gap-2.5 rounded-[calc(var(--c-r)*0.6)] bg-[var(--c-bg)] p-2.5"
            >
              <Preview file={f} files={files} onOpen={setLightbox} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-medium">{f.name}</p>
                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[12px] text-[var(--c-muted)]">
                  <span>
                    {fileSize(f.size)}, {ago(f.at).toLowerCase()}
                  </span>
                  <select
                    aria-label={`Category for ${f.name}`}
                    value={cat}
                    onChange={(e) =>
                      setCategory(f.id, e.target.value as FileCategory | "")
                    }
                    className={`rounded-[var(--c-p)] px-2 py-0.5 text-[11px] font-semibold focus-visible:outline-2 focus-visible:outline-[var(--c-ink)] ${
                      cat
                        ? CATEGORY_TONE[cat]
                        : "border border-[var(--c-line)] bg-[var(--c-card)] text-[var(--c-muted)]"
                    }`}
                  >
                    <option value="">No tag</option>
                    {FILE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex shrink-0 items-center">
                <button
                  type="button"
                  aria-label={`Download ${f.name}`}
                  onClick={() => void download(f)}
                  className={icon}
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${f.name}`}
                  onClick={() =>
                    change((s) => removeFile(s, f.id), `Deleted ${f.name}`)
                  }
                  className={icon}
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      {lightbox && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightbox.name}
          onClick={() => setLightbox(null)}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] max-w-[90vw] overflow-hidden rounded-[var(--c-r)] bg-[var(--c-card)] p-3"
          >
            <div className="mb-2 flex items-center justify-between gap-4">
              <p className="truncate text-[14px] font-semibold text-[var(--c-ink)]">
                {lightbox.name}
              </p>
              <button
                type="button"
                aria-label="Close preview"
                onClick={() => setLightbox(null)}
                className={icon}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightbox.url}
              alt={lightbox.name}
              className="max-h-[75vh] w-auto rounded-[calc(var(--c-r)*0.5)] object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}

const icon =
  "flex h-9 w-9 shrink-0 items-center justify-center rounded-full hover:bg-[var(--c-card)] focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]";

function useFileUrl(
  file: CrmFile,
  files: ViewProps["files"],
  enabled: boolean,
) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!enabled) return;
    let made: string | undefined;
    let left = false;
    files.get(file.id).then(
      (blob) => {
        if (!blob || left) return;
        made = URL.createObjectURL(blob);
        setUrl(made);
      },
      () => {},
    );
    return () => {
      left = true;
      if (made) URL.revokeObjectURL(made);
    };
  }, [file.id, files, enabled]);
  return url;
}

function CompareCard({
  label,
  file,
  files,
  onOpen,
}: {
  label: "Before" | "After";
  file: CrmFile;
  files: ViewProps["files"];
  onOpen: (item: { url: string; name: string }) => void;
}) {
  const url = useFileUrl(file, files, true);
  return (
    <div className="min-w-0">
      <p
        className={`mb-1.5 inline-block rounded-[var(--c-p)] px-2 py-0.5 text-[11px] font-semibold ${CATEGORY_TONE[label]}`}
      >
        {label}
      </p>
      <button
        type="button"
        onClick={() => url && onOpen({ url, name: `${label}: ${file.name}` })}
        className="block aspect-[4/3] w-full overflow-hidden rounded-[calc(var(--c-r)*0.45)] bg-[var(--c-card)] focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]"
      >
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={url}
            alt={`${label} photo: ${file.name}`}
            className="h-full w-full object-cover"
          />
        ) : (
          <span className="flex h-full items-center justify-center text-[12px] text-[var(--c-muted)]">
            Loading...
          </span>
        )}
      </button>
      <p className="mt-1 truncate text-[11px] text-[var(--c-muted)]">
        {file.name}
      </p>
    </div>
  );
}

function Preview({
  file,
  files,
  onOpen,
}: {
  file: CrmFile;
  files: ViewProps["files"];
  onOpen: (item: { url: string; name: string }) => void;
}) {
  const picture = PICTURE.test(file.type);
  const url = useFileUrl(file, files, picture);

  if (url) {
    return (
      <button
        type="button"
        aria-label={`Preview ${file.name}`}
        onClick={() => onOpen({ url, name: file.name })}
        className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-[calc(var(--c-r)*0.4)] bg-[var(--c-hi)] focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt="" className="h-full w-full object-cover" />
      </button>
    );
  }

  return (
    <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-[calc(var(--c-r)*0.4)] bg-[var(--c-hi)] text-[var(--c-hi-ink)]">
      <FileText className="h-5 w-5" aria-hidden="true" />
    </span>
  );
}
