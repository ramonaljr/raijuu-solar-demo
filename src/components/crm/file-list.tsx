"use client";

import { useEffect, useRef, useState } from "react";
import { Download, FileText, Paperclip, X } from "lucide-react";
import { MAX_FILE, fileSize } from "./files";
import { addFiles, ago, removeFile, uid } from "./store";
import { PillButton } from "./ui";
import type { CrmFile } from "./types";
import type { ViewProps } from "./views";

// Only plain pictures get a preview
const PICTURE = /^image\/(png|jpe?g|gif|webp|avif)$/;

/** The files of one person or record: drop, add, download and delete. */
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
  const input = useRef<HTMLInputElement | null>(null);
  const list = state.files.filter((f) => f.owner === owner);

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
        saved.push({
          id,
          owner,
          name: file.name,
          type: file.type,
          size: file.size,
          at: Date.now(),
        });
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
        className={`flex flex-wrap items-center justify-between gap-3 rounded-[calc(var(--c-r)*0.6)] border border-dashed border-[var(--c-muted)] p-3.5 text-[13px] ${over ? "bg-[var(--c-hi)] text-[var(--c-hi-ink)]" : "text-[var(--c-muted)]"}`}
      >
        <span>Drop files here, up to {fileSize(MAX_FILE)} each</span>
        <PillButton disabled={busy} onClick={() => input.current?.click()}>
          <Paperclip className="h-4 w-4" aria-hidden="true" />
          {busy ? "Adding" : "Add files"}
        </PillButton>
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
      <ul className="mt-3 space-y-2">
        {list.map((f) => (
          <li
            key={f.id}
            className="flex items-center gap-3 rounded-[calc(var(--c-r)*0.6)] bg-[var(--c-bg)] p-2.5"
          >
            <Preview file={f} files={files} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-medium">{f.name}</p>
              <p className="text-[12px] text-[var(--c-muted)]">
                {fileSize(f.size)}, {ago(f.at).toLowerCase()}
              </p>
            </div>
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
          </li>
        ))}
      </ul>
    </div>
  );
}

const icon =
  "flex h-9 w-9 shrink-0 items-center justify-center rounded-full hover:bg-[var(--c-card)] focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]";

function Preview({
  file,
  files,
}: {
  file: CrmFile;
  files: ViewProps["files"];
}) {
  const [url, setUrl] = useState<string>();
  const picture = PICTURE.test(file.type);

  useEffect(() => {
    if (!picture) return;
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
  }, [file.id, files, picture]);

  return (
    <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-[calc(var(--c-r)*0.4)] bg-[var(--c-hi)] text-[var(--c-hi-ink)]">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" className="h-full w-full object-cover" />
      ) : (
        <FileText className="h-5 w-5" aria-hidden="true" />
      )}
    </span>
  );
}
