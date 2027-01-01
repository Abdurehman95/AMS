"use client";

import { useEffect, useRef, useState } from "react";
import JsBarcode from "jsbarcode";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

interface AssetBarcodeLabelProps {
  assetTag: string;
  assetName?: string | null;
  serialNumber?: string | null;
  showDownloadButton?: boolean;
  compact?: boolean;
}

function sanitizeFileName(value: string): string {
  return value.replace(/[^A-Za-z0-9._-]+/g, "_");
}

/**
 * Generates a scannable Code 128 barcode label using JsBarcode for any Assetra
 * asset tag and exports it as a crisp high-DPI PNG image.
 */
export function AssetBarcodeLabel({
  assetTag,
  assetName,
  serialNumber,
  showDownloadButton = true,
  compact = false,
}: AssetBarcodeLabelProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [renderFailedTag, setRenderFailedTag] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const cleanTag = assetTag.trim();
  const isPrintableAscii = cleanTag.length > 0 && /^[\x20-\x7E]+$/.test(cleanTag);
  const error =
    !isPrintableAscii || renderFailedTag === cleanTag
      ? "Unable to render Code 128 barcode for this asset tag."
      : null;

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || !isPrintableAscii) {
      return;
    }
    let cancelled = false;
    try {
      JsBarcode(svg, cleanTag, {
        format: "CODE128",
        lineColor: "#04264A",
        width: compact ? 1.5 : 2,
        height: compact ? 42 : 58,
        displayValue: true,
        fontSize: compact ? 12 : 14,
        font: "monospace",
        margin: compact ? 6 : 10,
        background: "#ffffff",
      });
    } catch {
      queueMicrotask(() => {
        if (!cancelled) {
          setRenderFailedTag(cleanTag);
        }
      });
    }
    return () => {
      cancelled = true;
    };
  }, [cleanTag, compact, isPrintableAscii]);

  const handleDownloadPng = () => {
    if (!isPrintableAscii) return;
    setExportError(null);
    try {
      // Render crisp high-DPI Code 128 bars directly onto an offscreen canvas.
      const barcodeCanvas = document.createElement("canvas");
      JsBarcode(barcodeCanvas, cleanTag, {
        format: "CODE128",
        lineColor: "#04264A",
        width: 3,
        height: 110,
        displayValue: true,
        fontSize: 22,
        font: "monospace",
        margin: 18,
        background: "#ffffff",
      });

      const paddingX = 28;
      const paddingTop = 24;
      const paddingBottom = 24;
      const headerHeight = !compact && assetName ? 34 : 0;
      const serialHeight = !compact && serialNumber ? 28 : 0;
      const labelWidth = Math.max(barcodeCanvas.width + paddingX * 2, 360);
      const labelHeight =
        paddingTop +
        headerHeight +
        barcodeCanvas.height +
        serialHeight +
        paddingBottom;

      const labelCanvas = document.createElement("canvas");
      labelCanvas.width = labelWidth;
      labelCanvas.height = labelHeight;
      const ctx = labelCanvas.getContext("2d");
      if (!ctx) {
        setExportError("Unable to export barcode image in this browser.");
        return;
      }

      // Solid white background with quiet zone so camera scanners decode reliably.
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, labelWidth, labelHeight);

      let cursorY = paddingTop;
      if (headerHeight > 0 && assetName) {
        ctx.fillStyle = "#04264A";
        ctx.font = "600 20px Arial, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillText(assetName, labelWidth / 2, cursorY, labelWidth - paddingX * 2);
        cursorY += headerHeight;
      }

      const barcodeX = Math.round((labelWidth - barcodeCanvas.width) / 2);
      ctx.drawImage(barcodeCanvas, barcodeX, cursorY);
      cursorY += barcodeCanvas.height;

      if (serialHeight > 0 && serialNumber) {
        ctx.fillStyle = "#475569";
        ctx.font = "16px monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillText(
          `SN: ${serialNumber}`,
          labelWidth / 2,
          cursorY + 4,
          labelWidth - paddingX * 2,
        );
      }

      const fileName = `barcode-${sanitizeFileName(cleanTag)}.png`;
      labelCanvas.toBlob((blob) => {
        if (!blob) {
          setExportError("Failed to generate PNG file.");
          return;
        }
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      }, "image/png");
    } catch {
      setExportError("Unable to export Code 128 barcode as PNG.");
    }
  };

  return (
    <div className="inline-flex flex-col items-start gap-2 rounded-xl border border-slate-200 bg-white p-3">
      {assetName && !compact ? (
        <p className="text-xs font-semibold text-[#04264A]">{assetName}</p>
      ) : null}
      {error ? (
        <p className="text-xs text-red-600">{error}</p>
      ) : (
        <svg
          ref={svgRef}
          role="img"
          aria-label={`Code 128 barcode for asset tag ${assetTag}`}
          className="max-w-full bg-white"
        />
      )}
      {serialNumber && !compact ? (
        <p className="font-mono text-[11px] text-muted-foreground">
          SN: {serialNumber}
        </p>
      ) : null}
      {exportError ? (
        <p className="text-xs text-red-600">{exportError}</p>
      ) : null}
      {showDownloadButton && !error ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={handleDownloadPng}
          className="print:hidden"
        >
          <Download className="mr-1.5 size-3.5" />
          Download PNG
        </Button>
      ) : null}
    </div>
  );
}
