"use client";

import React, { useRef, useState } from "react";
import { UploadCloud, X, Image as ImageIcon, Loader2 } from "lucide-react";
import { MEDIA_BASE_URL, StorefrontAPI } from "@/lib/api";
import toast from "react-hot-toast";

interface FileUploaderProps {
  label?: string;
  value: string;
  onChange: (url: string) => void;
  accept?: string;
}

export default function FileUploader({
  label = "Product Image",
  value,
  onChange,
  accept = "image/*",
}: FileUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const previewUrl = value
    ? value.startsWith("/")
      ? `${MEDIA_BASE_URL}${value}`
      : value
    : "";

  const handleFile = async (file?: File | null) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image file");
      return;
    }
    setUploading(true);
    try {
      const res = await StorefrontAPI.uploadImage(file);
      if (res?.url) {
        onChange(res.url);
        toast.success("Image uploaded");
      } else {
        toast.error("Upload failed");
      }
    } catch {
      toast.error("Failed to upload image");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-1.5 w-full">
      {label && <label className="block text-xs font-semibold !text-stone-700">{label}</label>}

      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          handleFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      {previewUrl ? (
        <div className="relative rounded-xl border border-orange-200/80 bg-[#FAF8F5] p-2.5 flex items-center gap-3">
          <div className="w-16 h-16 rounded-lg bg-white border border-orange-100 overflow-hidden shrink-0">
            <img src={previewUrl} alt="Uploaded preview" className="w-full h-full object-cover" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold !text-stone-800 truncate">{value}</p>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={uploading}
              className="text-[11px] font-semibold text-orange-600 hover:underline mt-0.5 cursor-pointer"
            >
              {uploading ? "Uploading..." : "Change image"}
            </button>
          </div>
          <button
            type="button"
            onClick={() => onChange("")}
            className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
            title="Remove image"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div
          role="button"
          tabIndex={0}
          onClick={() => !uploading && inputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            handleFile(e.dataTransfer.files?.[0]);
          }}
          className={`rounded-xl border-2 border-dashed p-5 text-center transition-colors cursor-pointer ${
            isDragging
              ? "border-orange-500 bg-[#FFF1E0]/60"
              : "border-orange-200 bg-[#FAF8F5] hover:border-orange-400 hover:bg-[#FFF7ED]"
          }`}
        >
          <div className="flex flex-col items-center gap-1.5">
            {uploading ? (
              <Loader2 className="w-6 h-6 text-orange-600 animate-spin" />
            ) : (
              <div className="w-9 h-9 rounded-xl bg-white border border-orange-200/80 text-orange-600 flex items-center justify-center shadow-2xs">
                {isDragging ? <ImageIcon className="w-4 h-4" /> : <UploadCloud className="w-4 h-4" />}
              </div>
            )}
            <p className="text-xs font-semibold !text-stone-700">
              {uploading ? "Uploading image..." : "Click or drag image to upload"}
            </p>
            <p className="text-[11px] !text-stone-400">PNG, JPG, WEBP up to 5MB</p>
          </div>
        </div>
      )}
    </div>
  );
}
