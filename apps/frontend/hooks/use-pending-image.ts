"use client";

import { useEffect, useMemo, useState } from "react";

/**
 * An image picked in a form but not uploaded yet: it goes up with the form's Save (or Create),
 * after the record exists. Gives the file, a preview URL for it, and a way to set or drop it.
 */
export function usePendingImage() {
  const [file, setFile] = useState<File | null>(null);
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => {
    if (!preview) return;
    return () => URL.revokeObjectURL(preview);
  }, [preview]);

  return { file, preview, set: setFile, clear: () => setFile(null) };
}

/** The multipart body the image endpoints expect. */
export function imageForm(file: File) {
  const fd = new FormData();
  fd.append("image", file);
  return fd;
}
