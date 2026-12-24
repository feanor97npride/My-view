import type { TriItem } from "@/lib/triage";

// Links to download the attachments of an e-mail.
export default function TriageAttachments({ item }: { item: TriItem }) {
  if (!item.attachments || item.attachments.length === 0) return null;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
      <span className="text-xs font-semibold text-mute">
        📎 {item.attachments.length} {item.attachments.length === 1 ? "anexo" : "anexos"}:
      </span>
      {item.attachments.map((att) => {
        const kb = att.size >= 1024 * 1024 ? `${(att.size / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(att.size / 1024))} KB`;
        const href = `/api/emails/attachment?messageId=${encodeURIComponent(item.id)}&attachmentId=${encodeURIComponent(att.id)}&name=${encodeURIComponent(att.filename)}&mime=${encodeURIComponent(att.mimeType)}`;
        return (
          <a
            key={att.id}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="spring-btn inline-flex max-w-full items-center gap-1.5 rounded-xl border border-line-strong bg-card px-2.5 py-1 text-xs font-medium text-ink no-underline hover:border-primary hover:bg-primary-soft"
          >
            <span className="truncate max-w-[200px]">{att.filename}</span>
            {att.size > 0 && <span className="shrink-0 text-[11px] tabular-nums text-mute">· {kb}</span>}
          </a>
        );
      })}
    </div>
  );
}
