"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Camera, Trash2, Upload } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAuth } from "@/features/authentication/hooks/use-auth";
import { resolveErrorMessage } from "@/features/dashboards/shared/format-error";
import { profileServiceClient } from "@/services/profile-service/client";
import type { UserProfileData } from "@/services/profile-service/profile.types";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import { useToast } from "@/shared/providers/ToastProvider";

const MAX_BYTES = 5 * 1024 * 1024;
const ACCEPTED_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/pjpeg",
  "image/webp",
  "image/gif",
  "image/bmp",
  "image/avif",
]);

interface AvatarUploadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  profile: UserProfileData;
  initials: string;
}

export function AvatarUploadDialog({
  open,
  onOpenChange,
  profile,
  initials,
}: AvatarUploadDialogProps) {
  const queryClient = useQueryClient();
  const { refreshSession } = useAuth();
  const { notify } = useToast();
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const resetSelection = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
    setError(null);
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      resetSelection();
    }
    onOpenChange(nextOpen);
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = event.target.files?.[0] ?? null;
    if (!file) {
      setSelectedFile(null);
      setPreviewUrl(null);
      return;
    }
    if (file.type && !ACCEPTED_TYPES.has(file.type.toLowerCase())) {
      setSelectedFile(null);
      setPreviewUrl(null);
      setError("Please select a PNG, JPG, WebP, GIF, or AVIF image file.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setSelectedFile(null);
      setPreviewUrl(null);
      setError("Image size must be 5 MB or smaller.");
      return;
    }
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      setError("Please choose an image file first.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const updated = await profileServiceClient.uploadMyAvatar(selectedFile);
      queryClient.setQueryData(["user", "self-profile"], updated);
      await queryClient.invalidateQueries({ queryKey: ["user", "self-profile"] });
      await refreshSession();
      notify({
        tone: "success",
        title: "Profile picture updated",
        description: "Your new profile picture is now visible across all workspaces.",
      });
      handleOpenChange(false);
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setError(msg);
      notify({
        tone: "destructive",
        title: "Upload failed",
        description: msg,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemove = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const updated = await profileServiceClient.removeMyAvatar();
      queryClient.setQueryData(["user", "self-profile"], updated);
      await queryClient.invalidateQueries({ queryKey: ["user", "self-profile"] });
      await refreshSession();
      notify({
        tone: "info",
        title: "Profile picture removed",
        description: "Your profile picture has been reverted to account initials.",
      });
      handleOpenChange(false);
    } catch (err) {
      const msg = resolveErrorMessage(err);
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const displayedSrc = previewUrl ?? profile.picture ?? undefined;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Camera className="size-4 text-primary" aria-hidden="true" />
            <span>Edit Profile Picture</span>
          </DialogTitle>
          <DialogDescription>
            Upload a PNG, JPEG, or WebP photo (max 5 MB). Your picture is stored in the backend and appears across all dashboards.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {error ? (
            <FeedbackBanner tone="destructive" title="Upload Error" description={error} />
          ) : null}

          <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-border bg-muted/30 p-5 text-center">
            <Avatar className="size-24 border border-border shadow-xs">
              {displayedSrc ? (
                <AvatarImage src={displayedSrc} alt={profile.fullName} />
              ) : null}
              <AvatarFallback className="bg-primary/12 text-2xl font-bold text-primary">
                {initials}
              </AvatarFallback>
            </Avatar>

            <div className="space-y-2">
              <label
                htmlFor="avatar-file-input"
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-surface px-3.5 py-2 text-xs font-medium text-foreground shadow-2xs transition-colors hover:border-primary/40 hover:text-primary"
              >
                <Upload className="size-3.5 text-primary" aria-hidden="true" />
                <span>{selectedFile ? "Choose Another Image" : "Select Image File"}</span>
              </label>
              <input
                ref={inputRef}
                id="avatar-file-input"
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif,image/bmp,image/avif"
                onChange={handleFileChange}
                className="sr-only"
              />
              <p className="text-xs text-muted-foreground">
                {selectedFile
                  ? `${selectedFile.name} (${Math.max(1, Math.round(selectedFile.size / 1024))} KB)`
                  : "Supported formats: PNG, JPG, WebP up to 5 MB"}
              </p>
            </div>
          </div>
        </div>

        <DialogFooter className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
          {profile.hasAvatar ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleRemove}
              disabled={submitting}
              className="gap-1.5 text-destructive hover:text-destructive"
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
              <span>Remove Photo</span>
            </Button>
          ) : (
            <span />
          )}

          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleOpenChange(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleUpload}
              disabled={submitting || !selectedFile}
            >
              {submitting ? "Uploading..." : "Upload Picture"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

