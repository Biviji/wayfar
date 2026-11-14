"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { toast } from "@/shared/lib/toast";
import { Dialog } from "@/shared/ui/Dialog";
import { describedBy, Field, inputClassName, SecondaryButton } from "@/shared/ui/form";
import { CheckIcon, UploadIcon } from "@/shared/ui/icons";
import {
  useDeleteDocument,
  useUpdateDocument,
  useUploadDocument,
  type DocCategory,
  type TripDocument,
} from "../api/documents";
import { ACCEPT, CATEGORIES, checkFile, fileSize } from "../model/documents";
import { CategoryIcon, FileBadge } from "./parts";
import styles from "./documents.module.css";

const schema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Give the document a name")
    .max(120, "Use 120 characters or fewer"),
  category: z.enum(["identity", "flights", "stays", "tickets", "other"]),
  subtitle: z.string().trim().max(200, "Use 200 characters or fewer"),
});
type Values = z.infer<typeof schema>;

const titleFrom = (name: string) =>
  name
    .replace(/\.[^.]+$/, "")
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120) || "Document";

/**
 * wayfar trip-pages TripUpload: the file uploads as soon as it's picked (with a progress bar);
 * then name it, pick its group and save. Cancel removes the upload. With `doc` instead of a
 * file, the same form edits a saved document (rename, change its group).
 */
export function DocumentDialog({
  tripId,
  file,
  doc,
  open,
  onClose,
}: {
  tripId: string;
  /** A new file to upload. */
  file?: File | null;
  /** A saved document to edit. */
  doc?: TripDocument | null;
  open: boolean;
  onClose: () => void;
}) {
  const editing = !!doc;
  const uploadDoc = useUploadDocument(tripId);
  const update = useUpdateDocument(tripId);
  const remove = useDeleteDocument(tripId);
  const [current, setCurrent] = useState<File | null>(file ?? null);
  const [progress, setProgress] = useState(0);
  const [uploaded, setUploaded] = useState<TripDocument | null>(doc ?? null);
  const [failed, setFailed] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  const picker = useRef<HTMLInputElement>(null);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: doc?.title ?? (file ? titleFrom(file.name) : ""),
      category: doc?.category ?? "other",
      subtitle: doc?.subtitle ?? "",
    },
  });
  const category = watch("category");

  // a new file: upload it now, so it's ready by the time the form is filled in
  const start = (f: File) => {
    const problem = checkFile(f);
    setCurrent(f);
    setUploaded(null);
    setProgress(0);
    setFailed(problem);
    if (problem) return;
    abort.current?.abort();
    const ctrl = new AbortController();
    abort.current = ctrl;
    uploadDoc.mutate(
      { file: f, onProgress: setProgress, signal: ctrl.signal },
      {
        onSuccess: (saved) => setUploaded(saved),
        onError: (e) => {
          if ((e as Error).name !== "AbortError") setFailed(e.message);
        },
      },
    );
  };
  // once per file: React may run this twice while developing, which mustn't upload twice
  const startedFor = useRef<File | null>(null);
  useEffect(() => {
    if (open && file && !editing && startedFor.current !== file) {
      startedFor.current = file;
      reset({ title: titleFrom(file.name), category: "other", subtitle: "" });
      start(file);
    }
    // only when a new file comes in
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, file]);

  const discard = () => {
    abort.current?.abort();
    if (!editing && uploaded) remove.mutate(uploaded.id);
    onClose();
  };

  const onSubmit = handleSubmit((v) => {
    if (!uploaded) return;
    update.mutate(
      { id: uploaded.id, title: v.title, category: v.category, subtitle: v.subtitle || null },
      {
        onSuccess: () => {
          toast(editing ? "Document updated" : "Document saved");
          onClose();
        },
        onError: (e) => toast(e.message),
      },
    );
  });

  const busy = !editing && !uploaded && !failed;
  return (
    <Dialog
      open={open}
      onClose={discard}
      title={editing ? "Edit document" : "Upload document"}
      subtitle={editing ? doc?.filename : "Add a passport, ticket or booking to this trip."}
      icon={<UploadIcon size={18} />}
      width={600}
      footer={
        <>
          <SecondaryButton onClick={discard}>Cancel</SecondaryButton>
          <button
            type="submit"
            form="document-form"
            className={styles.primary}
            disabled={!uploaded || update.isPending}
          >
            {update.isPending ? "Saving…" : editing ? "Save changes" : "Save document"}
          </button>
        </>
      }
    >
      <form id="document-form" noValidate onSubmit={onSubmit} className={styles.form}>
        {!editing && current ? (
          <div className={styles.fileRow}>
            <FileBadge type={fileTypeOf(current)} />
            <div className={styles.fileText}>
              <span className={styles.fileName}>{current.name}</span>
              <span className={styles.fileMeta}>
                {fileSize(current.size)}
                {failed ? (
                  <span className={styles.fileError} role="alert">
                    {failed}
                  </span>
                ) : uploaded ? (
                  <span className={styles.fileDone}>
                    <CheckIcon size={13} /> Uploaded
                  </span>
                ) : (
                  <span>Uploading… {Math.round(progress * 100)}%</span>
                )}
              </span>
              <span className={styles.bar} aria-hidden="true">
                <span
                  className={styles.barFill}
                  data-failed={failed ? "" : undefined}
                  style={{ width: `${failed ? 100 : Math.max(4, progress * 100)}%` }}
                />
              </span>
            </div>
            <button
              type="button"
              className={styles.textButton}
              onClick={() => picker.current?.click()}
            >
              Replace
            </button>
            <input
              ref={picker}
              type="file"
              accept={ACCEPT}
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) {
                  // the old upload goes only once there's a new file to take its place
                  if (uploaded) remove.mutate(uploaded.id);
                  setValue("title", titleFrom(f.name));
                  start(f);
                }
              }}
            />
          </div>
        ) : null}

        <Field id="doc-title" label="Title *" error={errors.title?.message}>
          <input
            id="doc-title"
            className={inputClassName}
            data-autofocus
            aria-invalid={!!errors.title}
            aria-describedby={describedBy("doc-title", errors.title?.message)}
            {...register("title")}
          />
        </Field>

        <fieldset className={styles.choice}>
          <legend>Category</legend>
          <div className={styles.choices} role="radiogroup" aria-label="Category">
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                role="radio"
                aria-checked={category === c.id}
                className={styles.choiceItem}
                onClick={() => setValue("category", c.id as DocCategory)}
              >
                <CategoryIcon category={c.id} size={16} />
                {c.label}
              </button>
            ))}
          </div>
        </fieldset>

        <Field
          id="doc-subtitle"
          label="Details (optional)"
          error={errors.subtitle?.message}
          hint="Shown under the title, e.g. “Expires 15 Aug 2030” or “Ref X7K2QP”."
        >
          <input
            id="doc-subtitle"
            className={inputClassName}
            aria-invalid={!!errors.subtitle}
            aria-describedby={describedBy("doc-subtitle", errors.subtitle?.message, true)}
            {...register("subtitle")}
          />
        </Field>
        {busy ? <p className={styles.hint}>You can fill this in while the file uploads.</p> : null}
      </form>
    </Dialog>
  );
}

/** The badge type from a picked file (the server reads the real one). */
function fileTypeOf(file: File): "pdf" | "jpg" | "png" {
  if (/png$/i.test(file.name) || file.type === "image/png") return "png";
  if (/jpe?g$/i.test(file.name) || file.type === "image/jpeg") return "jpg";
  return "pdf";
}
