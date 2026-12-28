"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Check, ChevronsUpDown, RefreshCw, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { HardwareModel } from "@/entities/itam-ops/model/itam-ops.types";
import { resolveErrorMessage } from "@/features/dashboards/shared/format-error";
import { cn } from "@/lib/utils";

export function formatHardwareModelLabel(model: {
  manufacturer: string;
  modelName: string;
  modelCode: string;
}): string {
  return `${model.manufacturer} ${model.modelName} (${model.modelCode})`;
}

interface HardwareModelPickerProps {
  id?: string;
  ariaLabel?: string;
  models: readonly HardwareModel[];
  value: string;
  onSelect: (model: HardwareModel | null) => void;
  isLoading?: boolean;
  isError?: boolean;
  error?: unknown;
  onRetry?: () => void;
  disabled?: boolean;
  permissionMissing?: boolean;
  placeholder?: string;
  emptyMessage?: string;
  categoryFilterId?: number | null;
  allowClear?: boolean;
}

export function HardwareModelPicker({
  id,
  ariaLabel = "Hardware Model",
  models,
  value,
  onSelect,
  isLoading = false,
  isError = false,
  error,
  onRetry,
  disabled = false,
  permissionMissing = false,
  placeholder = "Select hardware model...",
  emptyMessage,
  categoryFilterId = null,
  allowClear = false,
}: HardwareModelPickerProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const activeModels = useMemo(() => {
    return models.filter((m) => {
      if (!m.active) return false;
      if (categoryFilterId !== null && m.categoryId !== categoryFilterId) {
        return false;
      }
      return true;
    });
  }, [models, categoryFilterId]);

  const filteredModels = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return activeModels;
    return activeModels.filter(
      (m) =>
        m.modelName.toLowerCase().includes(q) ||
        m.manufacturer.toLowerCase().includes(q) ||
        m.modelCode.toLowerCase().includes(q) ||
        m.categoryName.toLowerCase().includes(q),
    );
  }, [activeModels, search]);

  const selectedModel = useMemo(
    () => activeModels.find((m) => String(m.id) === value) ?? null,
    [activeModels, value],
  );

  const isDisabled =
    disabled ||
    permissionMissing ||
    isLoading ||
    isError ||
    activeModels.length === 0;

  const triggerText = permissionMissing
    ? "Permission required"
    : isLoading
      ? "Loading hardware models..."
      : isError
        ? "Failed to load hardware models"
        : activeModels.length === 0
          ? "No active hardware models registered"
          : selectedModel
            ? formatHardwareModelLabel(selectedModel)
            : placeholder;

  return (
    <div className="space-y-1">
      <Popover
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setSearch("");
        }}
      >
        <PopoverTrigger
          id={id}
          type="button"
          role="combobox"
          aria-label={ariaLabel}
          aria-expanded={open}
          aria-haspopup="listbox"
          disabled={isDisabled}
          className={cn(
            "flex h-9 w-full min-w-0 items-center justify-between gap-2 rounded-lg border border-input bg-surface px-3 py-2 text-left text-sm text-foreground transition-colors outline-none focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-50",
            !selectedModel && "text-muted-foreground",
          )}
        >
          <span className="min-w-0 flex-1 truncate">{triggerText}</span>
          <ChevronsUpDown
            className="size-4 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="w-[var(--anchor-width)] min-w-72 p-2"
        >
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-2.5 left-2.5 size-3.5 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search manufacturer, model, code..."
              aria-label="Search hardware models"
              className="h-8 pl-8 text-xs"
            />
          </div>
          <div
            role="listbox"
            aria-label={ariaLabel}
            className="max-h-60 overflow-y-auto py-1"
          >
            {allowClear && selectedModel ? (
              <button
                type="button"
                role="option"
                aria-selected={false}
                onClick={() => {
                  onSelect(null);
                  setOpen(false);
                }}
                className="flex w-full items-center rounded-md px-2 py-1.5 text-left text-xs text-muted-foreground hover:bg-accent"
              >
                Clear selection
              </button>
            ) : null}
            {filteredModels.length === 0 ? (
              <p className="px-2 py-3 text-center text-xs text-muted-foreground">
                No matching active models.
              </p>
            ) : (
              filteredModels.map((m) => {
                const isSelected = String(m.id) === value;
                return (
                  <button
                    key={m.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onSelect(m);
                      setOpen(false);
                    }}
                    className={cn(
                      "flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors hover:bg-accent hover:text-accent-foreground",
                      isSelected && "bg-accent/70 font-medium text-primary",
                    )}
                  >
                    <Check
                      className={cn(
                        "mt-0.5 size-3.5 shrink-0",
                        isSelected ? "opacity-100" : "opacity-0",
                      )}
                      aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium text-foreground">
                        {formatHardwareModelLabel(m)}
                      </span>
                      <span className="block text-[11px] text-muted-foreground">
                        {m.categoryName}
                        {m.productNumber ? ` · ${m.productNumber}` : ""}
                        {m.defaultWarrantyMonths != null
                          ? ` · ${m.defaultWarrantyMonths} mo warranty`
                          : ""}
                      </span>
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </PopoverContent>
      </Popover>

      {permissionMissing ? (
        <p className="text-xs text-destructive">
          Missing HARDWARE_MODEL_READ permission to view hardware models.
        </p>
      ) : isError ? (
        <div className="flex flex-wrap items-center gap-2 text-xs text-destructive">
          <span>{resolveErrorMessage(error)}</span>
          {onRetry ? (
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={onRetry}
            >
              <RefreshCw className="size-3" aria-hidden="true" />
              <span>Retry</span>
            </Button>
          ) : null}
        </div>
      ) : !isLoading && activeModels.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          {emptyMessage ?? (
            <>
              No active hardware models found. Register laptop or desktop models
              in{" "}
              <Link
                href="/assets/models-locations"
                className="font-semibold text-[#04264A] underline"
              >
                Models &amp; Locations
              </Link>
              .
            </>
          )}
        </p>
      ) : null}
    </div>
  );
}

