"use client";

import { Button } from "@once-ui-system/core";
import { useRef } from "react";

// ponytail: native <input type="file"> stays hidden behind an Once UI Button — it is the only
// way to open the OS picker. Swap to MediaUpload from @once-ui-system/core when previews move in.
export default function UploadButton({
  accept,
  label,
  loading,
  onFile,
  variant = "secondary",
  size = "m",
  fillWidth,
}: {
  accept: string;
  label: string;
  loading?: boolean;
  onFile: (file: File) => void;
  variant?: "primary" | "secondary" | "tertiary" | "danger";
  size?: "s" | "m" | "l";
  fillWidth?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <>
      <Button
        type="button"
        variant={variant}
        size={size}
        fillWidth={fillWidth}
        loading={loading}
        disabled={loading}
        prefixIcon="plus"
        label={label}
        onClick={() => inputRef.current?.click()}
      />
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onFile(file);
          e.target.value = "";
        }}
      />
    </>
  );
}
