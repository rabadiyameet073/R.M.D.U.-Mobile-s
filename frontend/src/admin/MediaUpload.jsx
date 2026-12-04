/**
 * "Upload" button for one image or video.
 *
 * Calls `uploadMedia` (signed URL → direct PUT to Supabase Storage) and hands
 * the resulting public URL to `onUploaded`. The caller decides where the URL
 * goes (device image, gallery, a site setting). Allowed types and sizes are
 * enforced by the backend; `accept` only filters the file picker.
 */

import React, { useRef, useState } from 'react';

import { uploadMedia } from './api';
import { Button } from './ui';

const ACCEPT = {
  'device-image': 'image/jpeg,image/png,image/webp,image/avif',
  'brand-logo': 'image/jpeg,image/png,image/webp,image/avif',
  'site-image': 'image/jpeg,image/png,image/webp,image/avif',
  'site-video': 'video/mp4,video/webm',
};

export default function MediaUpload({ kind, label = 'Upload', multiple = false, onUploaded, onError }) {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(null);

  const handleFiles = async (files) => {
    if (!files?.length) return;
    setBusy(true);
    setProblem(null);
    try {
      for (const file of Array.from(files)) {
        // Sequential on purpose: each file gets its own signed URL and its own
        // error, and the order of a gallery is the order they were chosen.
        const url = await uploadMedia(file, kind);
        onUploaded(url, file);
      }
    } catch (error) {
      setProblem(error.message);
      if (onError) onError(error);
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <span className="adm-upload">
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT[kind]}
        multiple={multiple}
        hidden
        onChange={(event) => handleFiles(event.target.files)}
      />
      <Button variant="ghost" size="sm" busy={busy} onClick={() => inputRef.current?.click()}>
        {label}
      </Button>
      {problem ? <span className="adm-upload__error">{problem}</span> : null}
    </span>
  );
}
