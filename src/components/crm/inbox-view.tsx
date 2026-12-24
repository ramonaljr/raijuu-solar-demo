"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  ChevronDown,
  ChevronUp,
  FileText,
  Mail,
  MessageSquare,
  Paperclip,
  Pencil,
  Phone,
  Plus,
  Send,
  StickyNote,
  Trash2,
  X,
} from "lucide-react";
import { sendGhlMessage } from "./adapters";
import { fillTemplate, removeTemplate, saveTemplate, say } from "./store";
import {
  Avatar,
  Card,
  PillButton,
  inputClass,
  lastMessage,
  needsReply,
} from "./ui";
import type { CrmDeal, MessageChannel, MessageTemplate } from "./types";
import type { ViewProps } from "./views";

type InboxFilter = "all" | "needs_reply" | "sms" | "email" | "call" | "internal";

const FILTERS: { id: InboxFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "needs_reply", label: "Needs Reply" },
  { id: "sms", label: "SMS" },
  { id: "email", label: "Email" },
  { id: "call", label: "Calls" },
  { id: "internal", label: "Notes" },
];

const CHANNELS: {
  id: MessageChannel;
  label: string;
  icon: typeof MessageSquare;
}[] = [
  { id: "sms", label: "SMS", icon: MessageSquare },
  { id: "email", label: "Email", icon: Mail },
  { id: "call", label: "Call log", icon: Phone },
  { id: "internal", label: "Note", icon: StickyNote },
];

function channelBadgeLabel(ch?: MessageChannel): string {
  switch (ch) {
    case "sms":
      return "SMS";
    case "email":
      return "Email";
    case "call":
      return "Call";
    case "internal":
      return "Internal note";
    default:
      return "";
  }
}

export function InboxView({
  config,
  state,
  deals,
  selected,
  select,
  openDeal,
  openNew,
  change,
  notify,
}: ViewProps) {
  const [filter, setFilter] = useState<InboxFilter>("all");
  const [channel, setChannel] = useState<MessageChannel>("sms");
  const [subject, setSubject] = useState("");
  const [draft, setDraft] = useState("");
  const [selectedFiles, setSelectedFiles] = useState<string[]>([]);
  const [showTemplates, setShowTemplates] = useState(false);
  const [editingTpl, setEditingTpl] = useState<
    (Omit<MessageTemplate, "id"> & { id?: string }) | null
  >(null);
  const [showDemoAsks, setShowDemoAsks] = useState(false);
  const [sending, setSending] = useState(false);
  const [deliveryStatus, setDeliveryStatus] = useState<{
    text: string;
    live: boolean;
  } | null>(null);
  const [typingFor, setTypingFor] = useState<string | null>(null);
  const log = useRef<HTMLDivElement | null>(null);
  const timer = useRef<number | null>(null);

  const filteredDeals = useMemo(() => {
    if (filter === "all") return deals;
    if (filter === "needs_reply") return deals.filter(needsReply);
    return deals.filter((d) =>
      d.messages.some((m) => (m.channel ?? "sms") === filter),
    );
  }, [deals, filter]);

  const dealFiles = useMemo(
    () => (selected ? state.files.filter((f) => f.owner === selected.id) : []),
    [state.files, selected],
  );

  const visibleMessages = useMemo(() => {
    if (!selected) return [];
    if (filter === "all" || filter === "needs_reply") return selected.messages;
    return selected.messages.filter(
      (m) => m.role === "system" || (m.channel ?? "sms") === filter,
    );
  }, [selected, filter]);

  const count = visibleMessages.length;

  useEffect(() => {
    const el = log.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [count, selected?.id, typingFor]);

  useEffect(() => {
    setSelectedFiles([]);
    setDeliveryStatus(null);
  }, [selected?.id]);

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );

  function ask(deal: CrmDeal, text: string, reply: string) {
    if (typingFor) return;
    change((s) => say(s, deal.id, "in", text, { channel: "sms" }));
    setTypingFor(deal.id);
    timer.current = window.setTimeout(() => {
      change((s) => say(s, deal.id, "auto", reply, { channel: "sms" }));
      setTypingFor(null);
    }, 1100);
  }

  async function send() {
    if (!selected || !draft.trim() || sending) return;
    const text = draft.trim();
    const attached = selectedFiles.length ? [...selectedFiles] : undefined;
    const activeChannel = channel;
    const activeSubject = subject.trim();

    setDraft("");
    setSelectedFiles([]);
    setDeliveryStatus(null);

    if (activeChannel === "email" && activeSubject) {
      change((s) =>
        say(s, selected.id, "out", `Subject: ${activeSubject}\n${text}`, {
          channel: "email",
          attachments: attached,
        }),
      );
      setSubject("");
    } else {
      change((s) =>
        say(s, selected.id, "out", text, {
          channel: activeChannel,
          attachments: attached,
        }),
      );
    }

    if (activeChannel === "sms" || activeChannel === "email") {
      setSending(true);
      const res = await sendGhlMessage(
        {
          channel: activeChannel,
          to: activeChannel === "email" ? selected.email : selected.phone,
          subject: activeChannel === "email" ? activeSubject || `Message from ${config.brand}` : undefined,
          message: text,
        },
        config.basePath,
      );
      setSending(false);
      if (res.delivered) {
        setDeliveryStatus({
          text: `Sent live${res.provider ? ` via ${res.provider}` : ""}`,
          live: true,
        });
      } else {
        setDeliveryStatus({
          text: "Logged (Sandbox)",
          live: false,
        });
      }
    } else {
      setDeliveryStatus({
        text: activeChannel === "call" ? "Call logged" : "Internal note saved",
        live: false,
      });
    }
  }

  function applyTemplate(tpl: MessageTemplate) {
    if (!selected) return;
    const filled = fillTemplate(tpl.body, selected, {
      brand: config.brand,
      greetingName: config.greetingName,
      person: config.person,
      currency: state.settings?.currency ?? config.currency,
    });
    setDraft(filled);
    setChannel(tpl.channel);
    setShowTemplates(false);
  }

  function handleSaveTemplate() {
    if (!editingTpl || !editingTpl.name.trim() || !editingTpl.body.trim()) return;
    change(
      (s) =>
        saveTemplate(s, {
          ...(editingTpl.id ? { id: editingTpl.id } : {}),
          name: editingTpl.name.trim(),
          channel: editingTpl.channel,
          body: editingTpl.body.trim(),
        }),
      editingTpl.id ? "Template updated" : "Template saved",
    );
    notify(editingTpl.id ? "Template updated" : "Template created");
    setEditingTpl(null);
  }

  const toggleFile = (id: string) =>
    setSelectedFiles((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );

  return (
    <div className="space-y-3">
      {/* Filter Bar */}
      <Card>
        <div className="flex flex-wrap items-center gap-2">
          {FILTERS.map((f) => {
            const countBadge =
              f.id === "all"
                ? deals.length
                : f.id === "needs_reply"
                  ? deals.filter(needsReply).length
                  : deals.filter((d) =>
                      d.messages.some((m) => (m.channel ?? "sms") === f.id),
                    ).length;
            const active = filter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(f.id)}
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-[var(--c-p)] px-3.5 text-[12px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--c-ink)] ${
                  active
                    ? "bg-[var(--c-dark)] text-[var(--c-dark-ink)]"
                    : "border border-[var(--c-line)] bg-[var(--c-card)] text-[var(--c-ink)] hover:border-[var(--c-ink)]"
                }`}
              >
                {f.label}
                <span className="tabular-nums opacity-75">{countBadge}</span>
              </button>
            );
          })}
        </div>
      </Card>

      <div className="grid gap-3 lg:grid-cols-[320px_1fr]">
        {/* Conversation List */}
        <Card>
          <ul className="relative max-h-[240px] space-y-1 overflow-y-auto lg:max-h-[640px]">
            {filteredDeals.map((d) => {
              const active = selected?.id === d.id;
              return (
                <li key={d.id}>
                  <button
                    type="button"
                    aria-current={active ? "true" : undefined}
                    onClick={() => select(d.id)}
                    className={`flex w-full items-center gap-3 rounded-[calc(var(--c-r)*0.7)] p-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--c-ink)] ${
                      active
                        ? "bg-[var(--c-dark)] text-[var(--c-dark-ink)]"
                        : "hover:bg-[var(--c-bg)]"
                    }`}
                  >
                    <Avatar name={d.name} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2 text-[14px] font-semibold">
                        <span className="truncate">{d.name}</span>
                        {needsReply(d) && (
                          <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--c-b)] ring-1 ring-current">
                            <span className="sr-only">Waiting for a reply</span>
                          </span>
                        )}
                      </span>
                      <span
                        className={`block truncate text-[12px] ${active ? "opacity-80" : "text-[var(--c-muted)]"}`}
                      >
                        {lastMessage(d)?.text ?? d.title}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {!filteredDeals.length && (
            <p className="py-6 text-center text-[13px] text-[var(--c-muted)]">
              No conversations match this filter.
            </p>
          )}
        </Card>

        {!selected && (
          <Card>
            <p className="text-[14px] text-[var(--c-muted)]">
              No {config.people} yet.
            </p>
            <PillButton solid className="mt-3" onClick={() => openNew("deals")}>
              Add {config.person}
            </PillButton>
          </Card>
        )}

        {selected && (
          <Card className="flex min-h-[580px] flex-col">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--c-line)] pb-4">
              <div className="flex min-w-0 items-center gap-3">
                <Avatar name={selected.name} size={44} />
                <div className="min-w-0">
                  <h2 className="truncate text-[16px] font-semibold">
                    {selected.name}
                  </h2>
                  <p className="truncate text-[13px] text-[var(--c-muted)]">
                    {selected.title}
                    {selected.phone ? ` · ${selected.phone}` : ""}
                    {selected.email ? ` · ${selected.email}` : ""}
                  </p>
                </div>
              </div>
              <PillButton onClick={() => openDeal(selected.id)}>
                Open profile
              </PillButton>
            </div>

            <div
              ref={log}
              role="log"
              aria-label={`Messages with ${selected.name}`}
              tabIndex={0}
              className="max-h-[420px] min-h-[240px] flex-1 space-y-3 overflow-y-auto py-4 focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]"
            >
              {visibleMessages.map((m) =>
                m.role === "system" ? (
                  <p
                    key={m.id}
                    className="text-center text-[12px] text-[var(--c-muted)]"
                  >
                    {m.text}
                  </p>
                ) : (
                  <motion.div
                    key={m.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`flex ${m.role === "in" ? "justify-start" : "justify-end"}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-[calc(var(--c-r)*0.8)] px-4 py-3 text-[14px] leading-relaxed sm:max-w-[72%] ${
                        m.channel === "internal"
                          ? "border border-dashed border-[var(--c-ink)] bg-[var(--c-hi)] text-[var(--c-hi-ink)]"
                          : m.channel === "call"
                            ? "border border-[var(--c-line)] bg-[var(--c-b)] text-[var(--c-b-ink)]"
                            : m.role === "in"
                              ? "bg-[var(--c-bg)]"
                              : "bg-[var(--c-a)] text-[var(--c-a-ink)]"
                      }`}
                    >
                      <span className="whitespace-pre-wrap break-words">
                        {m.text}
                      </span>
                      {m.attachments && m.attachments.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {m.attachments.map((fid) => {
                            const file = state.files.find((f) => f.id === fid);
                            return (
                              <span
                                key={fid}
                                className="inline-flex items-center gap-1 rounded-[var(--c-p)] bg-black/10 px-2 py-0.5 text-[11px] font-medium"
                              >
                                <Paperclip className="h-3 w-3" aria-hidden="true" />
                                {file?.name ?? fid}
                              </span>
                            );
                          })}
                        </div>
                      )}
                      <span className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[11px] opacity-80">
                        {channelBadgeLabel(m.channel) && (
                          <span className="font-semibold uppercase tracking-wide">
                            {channelBadgeLabel(m.channel)}
                          </span>
                        )}
                        <span>
                          {m.role === "in"
                            ? selected.name.split(" ")[0]
                            : m.role === "auto"
                              ? "Automatic reply"
                              : "You"}
                          {" · "}
                          {m.time}
                        </span>
                      </span>
                    </div>
                  </motion.div>
                ),
              )}
              {!visibleMessages.length && (
                <p className="py-10 text-center text-[13px] text-[var(--c-muted)]">
                  No messages in this channel yet.
                </p>
              )}
              {typingFor === selected.id && (
                <p className="text-right text-[13px] text-[var(--c-muted)]">
                  Writing an automatic reply…
                </p>
              )}
            </div>

            {/* Composer */}
            <div className="border-t border-[var(--c-line)] pt-3">
              {/* Collapsible Customer Message Simulator */}
              {config.asks.length > 0 && (
                <div className="mb-3">
                  <button
                    type="button"
                    aria-expanded={showDemoAsks}
                    onClick={() => setShowDemoAsks((v) => !v)}
                    className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--c-muted)] hover:text-[var(--c-ink)] focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]"
                  >
                    Try a {config.person} message
                    {showDemoAsks ? (
                      <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                  {showDemoAsks && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {config.asks.map((a) => (
                        <PillButton
                          key={a.text}
                          disabled={typingFor !== null}
                          className="!min-h-8 !px-3 !whitespace-normal py-1.5 text-left text-[12px]"
                          onClick={() => ask(selected, a.text, a.reply(selected))}
                        >
                          {a.text}
                        </PillButton>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Channel Selector + Templates Popover Trigger */}
              <div className="relative mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1 rounded-[var(--c-p)] bg-[var(--c-bg)] p-1">
                  {CHANNELS.map((c) => {
                    const Icon = c.icon;
                    const active = channel === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setChannel(c.id)}
                        className={`inline-flex min-h-8 items-center gap-1.5 rounded-[var(--c-p)] px-3 text-[12px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--c-ink)] ${
                          active
                            ? "bg-[var(--c-card)] text-[var(--c-ink)] shadow-sm"
                            : "text-[var(--c-muted)] hover:text-[var(--c-ink)]"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                        {c.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2">
                  {deliveryStatus && (
                    <span
                      role="status"
                      className={`inline-flex rounded-[var(--c-p)] px-2.5 py-1 text-[11px] font-semibold ${
                        deliveryStatus.live
                          ? "bg-[var(--c-a)] text-[var(--c-a-ink)]"
                          : "bg-[var(--c-hi)] text-[var(--c-hi-ink)]"
                      }`}
                    >
                      {deliveryStatus.text}
                    </span>
                  )}
                  <PillButton
                    className="!min-h-8 !px-3 text-[12px]"
                    onClick={() => setShowTemplates((v) => !v)}
                    aria-expanded={showTemplates}
                  >
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                    Templates
                  </PillButton>
                </div>

                {/* Templates Popover */}
                {showTemplates && (
                  <div className="absolute bottom-full right-0 z-30 mb-2 w-full max-w-sm rounded-[var(--c-r)] border border-[var(--c-line)] bg-[var(--c-card)] p-3.5 shadow-xl">
                    <div className="mb-2 flex items-center justify-between">
                      <h3 className="text-[13px] font-semibold">
                        Message templates
                      </h3>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            setEditingTpl({
                              name: "",
                              channel,
                              body: "Hi {name}, ",
                            })
                          }
                          className="inline-flex h-7 items-center gap-1 rounded-[var(--c-p)] bg-[var(--c-bg)] px-2.5 text-[11px] font-semibold hover:opacity-80"
                        >
                          <Plus className="h-3 w-3" aria-hidden="true" />
                          New
                        </button>
                        <button
                          type="button"
                          aria-label="Close templates"
                          onClick={() => {
                            setShowTemplates(false);
                            setEditingTpl(null);
                          }}
                          className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-[var(--c-bg)]"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    {editingTpl ? (
                      <div className="space-y-2">
                        <input
                          value={editingTpl.name}
                          onChange={(e) =>
                            setEditingTpl({ ...editingTpl, name: e.target.value })
                          }
                          placeholder="Template name"
                          className={`${inputClass} !min-h-9 px-3 text-[13px]`}
                        />
                        <select
                          value={editingTpl.channel}
                          onChange={(e) =>
                            setEditingTpl({
                              ...editingTpl,
                              channel: e.target.value as MessageChannel,
                            })
                          }
                          className={`${inputClass} !min-h-9 px-3 text-[13px]`}
                        >
                          {CHANNELS.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                        <textarea
                          rows={3}
                          value={editingTpl.body}
                          onChange={(e) =>
                            setEditingTpl({ ...editingTpl, body: e.target.value })
                          }
                          placeholder="Use {name}, {interest}, {slot}, {value}, {brand}"
                          className={`${inputClass} !rounded-[min(var(--c-p),12px)] px-3 py-2 text-[13px]`}
                        />
                        <div className="flex justify-end gap-2">
                          <PillButton
                            className="!min-h-8 !px-3 text-[12px]"
                            onClick={() => setEditingTpl(null)}
                          >
                            Cancel
                          </PillButton>
                          <PillButton
                            solid
                            className="!min-h-8 !px-3 text-[12px]"
                            disabled={!editingTpl.name.trim() || !editingTpl.body.trim()}
                            onClick={handleSaveTemplate}
                          >
                            Save
                          </PillButton>
                        </div>
                      </div>
                    ) : state.templates.length ? (
                      <ul className="max-h-[260px] space-y-1.5 overflow-y-auto">
                        {state.templates.map((tpl) => (
                          <li
                            key={tpl.id}
                            className="flex items-start gap-1.5 rounded-[calc(var(--c-r)*0.5)] border border-[var(--c-line)] p-2"
                          >
                            <button
                              type="button"
                              onClick={() => applyTemplate(tpl)}
                              className="min-w-0 flex-1 text-left"
                            >
                              <span className="flex items-center gap-1.5 text-[12px] font-semibold">
                                <span className="truncate">{tpl.name}</span>
                                <span className="rounded-[var(--c-p)] bg-[var(--c-bg)] px-1.5 py-0.5 text-[10px] font-medium uppercase text-[var(--c-muted)]">
                                  {tpl.channel}
                                </span>
                              </span>
                              <span className="mt-0.5 line-clamp-2 block text-[11px] text-[var(--c-muted)]">
                                {tpl.body}
                              </span>
                            </button>
                            <button
                              type="button"
                              aria-label={`Edit ${tpl.name}`}
                              onClick={() => setEditingTpl(tpl)}
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full hover:bg-[var(--c-bg)]"
                            >
                              <Pencil className="h-3 w-3" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${tpl.name}`}
                              onClick={() =>
                                change(
                                  (s) => removeTemplate(s, tpl.id),
                                  "Template deleted",
                                )
                              }
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-red-600 hover:bg-[var(--c-bg)]"
                            >
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="py-3 text-center text-[12px] text-[var(--c-muted)]">
                        No templates yet. Click New to create one.
                      </p>
                    )}
                  </div>
                )}
              </div>

              {channel === "email" && (
                <input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Email subject (optional)"
                  aria-label="Email subject"
                  className={`${inputClass} mb-2 !min-h-9 px-4 text-[13px]`}
                />
              )}

              {/* Optional file attachment chips from state.files */}
              {dealFiles.length > 0 && (
                <div className="mb-2 flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--c-muted)]">
                    <Paperclip className="h-3 w-3" aria-hidden="true" />
                    Attach
                  </span>
                  {dealFiles.map((f) => {
                    const active = selectedFiles.includes(f.id);
                    return (
                      <button
                        key={f.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleFile(f.id)}
                        className={`inline-flex min-h-7 items-center gap-1 rounded-[var(--c-p)] px-2.5 text-[11px] font-semibold transition-colors ${
                          active
                            ? "bg-[var(--c-dark)] text-[var(--c-dark-ink)]"
                            : "border border-[var(--c-line)] bg-[var(--c-bg)] text-[var(--c-muted)] hover:text-[var(--c-ink)]"
                        }`}
                      >
                        {f.name}
                      </button>
                    );
                  })}
                </div>
              )}

              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  void send();
                }}
              >
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={
                    channel === "internal"
                      ? `Add internal note about ${selected.name.split(" ")[0]}...`
                      : channel === "call"
                        ? `Log call summary with ${selected.name.split(" ")[0]}...`
                        : `Send ${channel.toUpperCase()} to ${selected.name.split(" ")[0]}...`
                  }
                  aria-label={`Compose ${channel} message for ${selected.name}`}
                  className={`${inputClass} px-4`}
                />
                <PillButton
                  solid
                  type="submit"
                  disabled={!draft.trim() || sending}
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  {sending
                    ? "Sending"
                    : channel === "internal"
                      ? "Save note"
                      : channel === "call"
                        ? "Log call"
                        : "Send"}
                </PillButton>
              </form>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
