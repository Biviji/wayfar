"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "@/shared/lib/toast";
import { Dialog } from "@/shared/ui/Dialog";
import { SecondaryButton } from "@/shared/ui/form";
import { formatDayLong } from "@/shared/lib/dates";
import {
  DocIcon,
  DownloadIcon,
  InfoIcon,
  MoreIcon,
  SearchIcon,
  TrashIcon,
  UploadIcon,
} from "@/shared/ui/icons";
import { AlertIcon, Skeleton, SkeletonGroup, StatusScreen } from "@/shared/ui/states";
import { fileUrl, useDeleteDocument, useDocuments, type TripDocument } from "../api/documents";
import {
  ACCEPT,
  deletionDay,
  documentsExpired,
  fileSize,
  groupDocuments,
} from "../model/documents";
import { DocumentDialog } from "./DocumentDialog";
import { CategoryIcon, FileBadge } from "./parts";
import styles from "./documents.module.css";

/** From this many files the list gets a search box (below it, the list is short enough). */
const SEARCH_FROM = 5;

/**
 * wayfar trip-pages TripDocuments: the trip's files by group (Identity & entry, Flights,
 * Stays, Tickets, Other), with search, upload and a menu per file. One way to start an upload
 * at a time: the drop area while there are no files, then the Upload button; files can be
 * dropped anywhere on the list either way.
 *
 * `section` shows it as a card with its own heading (the Organize and Travel steps), the
 * Upload button in the heading like the other sections' Add buttons.
 *
 * `endDate`: the trip's last day. Documents are deleted the day after it (the page says when),
 * and a finished trip takes no new ones.
 */
export function DocumentsView({
  tripId,
  section,
  endDate,
}: {
  tripId: string;
  section?: boolean;
  endDate?: string | null;
}) {
  const docs = useDocuments(tripId);
  const deletesOn = deletionDay(endDate);
  const expired = documentsExpired(endDate);
  const [query, setQuery] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [editing, setEditing] = useState<TripDocument | null>(null);
  const [deleting, setDeleting] = useState<TripDocument | null>(null);
  const [dragging, setDragging] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const remove = useDeleteDocument(tripId);
  // under the section's own heading in a step, under the page's on the trip page
  const GroupHeading = section ? "h3" : "h2";

  const pick = () => picker.current?.click();
  const dropProps = expired
    ? {}
    : {
        onDragOver: (e: React.DragEvent) => {
          e.preventDefault();
          setDragging(true);
        },
        onDragLeave: (e: React.DragEvent) => {
          // moving over a row inside the area isn't leaving it
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
        },
        onDrop: (e: React.DragEvent) => {
          e.preventDefault();
          setDragging(false);
          const f = e.dataTransfer.files?.[0];
          if (f) setFile(f);
        },
      };
  const uploadButton = expired ? null : (
    <button type="button" className={section ? styles.addPill : styles.primary} onClick={pick}>
      <UploadIcon size={section ? 14 : 16} /> Upload
    </button>
  );

  let body: ReactNode;
  if (docs.isPending) {
    body = (
      <SkeletonGroup
        label="Loading documents…"
        style={{ display: "flex", flexDirection: "column", gap: 16 }}
      >
        {section ? (
          <Skeleton h={52} r={8} />
        ) : (
          <>
            <Skeleton w="min(240px, 60%)" h={36} r={999} />
            {[0, 1].map((i) => (
              <Skeleton key={i} h={180} r={14} />
            ))}
          </>
        )}
      </SkeletonGroup>
    );
  } else if (docs.isError) {
    body = (
      <StatusScreen
        framed={!section}
        headingLevel={2}
        tone="danger"
        icon={<AlertIcon />}
        title="We couldn't load the documents"
        actions={[{ label: "Try again", onClick: () => void docs.refetch(), primary: true }]}
      >
        {docs.error.message}
      </StatusScreen>
    );
  } else {
    const groups = groupDocuments(docs.data, query);
    const empty = docs.data.length === 0;
    const searchable = docs.data.length >= SEARCH_FROM;
    body =
      empty && expired ? (
        <StatusScreen
          framed={!section}
          headingLevel={2}
          icon={<DocIcon size={22} />}
          title="This trip's documents were deleted"
        >
          Wayfar deletes passport scans and other documents the day after a trip ends, to keep them
          safe. Your plan and journal stay.
        </StatusScreen>
      ) : empty ? (
        // the only way in while there's nothing: the drop area, with its own "browse"
        <div
          className={styles.drop}
          data-dragging={dragging || undefined}
          data-empty={!section || undefined}
          data-compact={section || undefined}
          {...dropProps}
        >
          <UploadIcon size={20} />
          <p className={styles.dropTitle}>
            {section ? "No documents yet. " : "Keep this trip's documents here. "}
            Drop files here or{" "}
            <button type="button" className={styles.browse} onClick={pick}>
              browse
            </button>
          </p>
          <p className={styles.dropHint}>
            Passport, visa, insurance, tickets · PDF, JPG or PNG · up to 20 MB
          </p>
        </div>
      ) : (
        <div className={styles.dropArea} data-dragging={dragging || undefined} {...dropProps}>
          {!section || searchable ? (
            <div className={styles.toolbar}>
              {searchable ? (
                <label className={styles.search}>
                  <SearchIcon size={14} />
                  <span className="sr-only">Search documents</span>
                  <input
                    type="search"
                    placeholder="Search documents"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </label>
              ) : (
                <p className={styles.dropHint}>
                  {expired
                    ? "This trip is over: these files are being deleted."
                    : "PDF, JPG or PNG · up to 20 MB · you can also drop files here"}
                </p>
              )}
              {section ? null : uploadButton}
            </div>
          ) : null}

          {groups.map((g) => (
            <section key={g.id} className={styles.group} aria-labelledby={`docs-${g.id}`}>
              <GroupHeading id={`docs-${g.id}`} className={styles.groupHead}>
                <CategoryIcon category={g.id} size={16} />
                {g.label}
                <span className={styles.count}>{g.docs.length}</span>
              </GroupHeading>
              <ul className={styles.rows}>
                {g.docs.map((d) => (
                  <li key={d.id} className={styles.row}>
                    <FileBadge type={d.file_type} />
                    <a
                      className={styles.rowText}
                      href={fileUrl(d)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <span className={styles.rowTitle}>{d.title}</span>
                      <span className={styles.rowSub}>
                        {d.subtitle || `${d.filename} · ${fileSize(d.size)}`}
                      </span>
                    </a>
                    <a
                      className={styles.iconButton}
                      href={fileUrl(d, true)}
                      download
                      aria-label={`Download ${d.title}`}
                      title="Download"
                    >
                      <DownloadIcon size={16} />
                    </a>
                    <RowMenu doc={d} onEdit={() => setEditing(d)} onDelete={() => setDeleting(d)} />
                  </li>
                ))}
              </ul>
            </section>
          ))}

          {groups.length === 0 ? (
            <p className={styles.nothing}>No documents match “{query.trim()}”.</p>
          ) : null}
          {dragging ? (
            <p className={styles.dropOver} aria-hidden="true">
              <UploadIcon size={18} /> Drop to upload
            </p>
          ) : null}
        </div>
      );
  }

  return (
    <div className={section ? styles.sectionCard : styles.wrap}>
      <input
        ref={picker}
        type="file"
        accept={ACCEPT}
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) setFile(f);
        }}
      />
      {section ? (
        <div className={styles.sectionHead}>
          <span className={styles.sectionIcon} aria-hidden="true">
            <DocIcon size={18} />
          </span>
          <div className={styles.sectionText}>
            <h2 className={styles.sectionTitle}>Documents</h2>
            <p className={styles.sectionLead}>
              Upload your passport, visa, insurance and tickets to keep them with the trip.
            </p>
          </div>
          {docs.isSuccess && docs.data.length > 0 ? uploadButton : null}
        </div>
      ) : null}
      {deletesOn && !(expired && docs.isSuccess && docs.data.length === 0) ? (
        <p className={styles.notice}>
          <InfoIcon size={14} />
          <span>
            {expired
              ? "This trip is over, so its documents are being deleted. Download anything you want to keep now."
              : `Deleted on ${formatDayLong(deletesOn)}, the day after your trip, to keep them safe. Download anything you want to keep before then.`}
          </span>
        </p>
      ) : null}
      {body}

      <DocumentDialog
        key={file ? `${file.name}-${file.size}-${file.lastModified}` : "none"}
        tripId={tripId}
        file={file}
        open={!!file}
        onClose={() => setFile(null)}
      />
      <DocumentDialog
        key={editing?.id ?? "none-edit"}
        tripId={tripId}
        doc={editing}
        open={!!editing}
        onClose={() => setEditing(null)}
      />
      <Dialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title={`Delete ${deleting?.title ?? "document"}?`}
        subtitle="The file is removed from this trip. This can't be undone."
        icon={<TrashIcon size={18} />}
        width={440}
        footer={
          <>
            <SecondaryButton onClick={() => setDeleting(null)}>Cancel</SecondaryButton>
            <button
              type="button"
              className={styles.danger}
              disabled={remove.isPending}
              onClick={() =>
                deleting &&
                remove.mutate(deleting.id, {
                  onSuccess: () => {
                    toast("Document deleted");
                    setDeleting(null);
                  },
                  onError: (e) => toast(e.message),
                })
              }
            >
              {remove.isPending ? "Deleting…" : "Delete"}
            </button>
          </>
        }
      >
        <p className={styles.hintPlain}>{deleting?.filename}</p>
      </Dialog>
    </div>
  );
}

/** The "⋯" menu on a document: open, edit (rename, change group), delete. */
function RowMenu({
  doc,
  onEdit,
  onDelete,
}: {
  doc: TripDocument;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    root.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  const choose = (run: () => void) => () => {
    setOpen(false);
    run();
  };
  return (
    <div className={styles.menuWrap} ref={root}>
      <button
        ref={button}
        type="button"
        className={styles.iconButton}
        aria-label={`Options for ${doc.title}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <MoreIcon size={16} />
      </button>
      {open ? (
        <div className={styles.menu} role="menu" aria-label={doc.title}>
          <a
            role="menuitem"
            className={styles.menuItem}
            href={fileUrl(doc)}
            target="_blank"
            rel="noreferrer"
          >
            Open
          </a>
          <button
            type="button"
            role="menuitem"
            className={styles.menuItem}
            onClick={choose(onEdit)}
          >
            Rename or change category
          </button>
          <button
            type="button"
            role="menuitem"
            className={styles.menuItem}
            data-danger=""
            onClick={choose(onDelete)}
          >
            Delete
          </button>
        </div>
      ) : null}
    </div>
  );
}
