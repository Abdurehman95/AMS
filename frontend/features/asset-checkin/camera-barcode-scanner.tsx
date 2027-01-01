"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BrowserMultiFormatReader, type IScannerControls } from "@zxing/browser";
import { BarcodeFormat, DecodeHintType } from "@zxing/library";
import { Camera, CameraOff, RefreshCw, SwitchCamera } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";

interface CameraBarcodeScannerProps {
  onDetected: (assetTag: string) => void;
  onSwitchToManual?: () => void;
  disabled?: boolean;
}

type CameraStatus =
  | "idle"
  | "starting"
  | "scanning"
  | "paused"
  | "error";

/**
 * Browser camera-only Code 128 barcode scanner powered by @zxing/browser.
 * Does NOT support or listen for USB/Bluetooth keyboard-emulating scanners.
 */
export function CameraBarcodeScanner({
  onDetected,
  onSwitchToManual,
  disabled = false,
}: CameraBarcodeScannerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const decodedRef = useRef(false);
  const mountedRef = useRef(true);

  const [status, setStatus] = useState<CameraStatus>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | undefined>(
    undefined,
  );
  const [lastScanned, setLastScanned] = useState<string | null>(null);

  const stopCamera = useCallback(() => {
    try {
      controlsRef.current?.stop();
    } catch {
      // Ignore cleanup errors on already-stopped controls
    }
    controlsRef.current = null;

    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        try {
          track.stop();
        } catch {
          // Ignore track stop errors
        }
      }
      streamRef.current = null;
    }

    const videoEl = videoRef.current;
    if (videoEl && videoEl.srcObject) {
      const media = videoEl.srcObject as MediaStream;
      if (typeof media.getTracks === "function") {
        for (const track of media.getTracks()) {
          try {
            track.stop();
          } catch {
            // Ignore track stop errors
          }
        }
      }
      videoEl.srcObject = null;
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stopCamera();
    };
  }, [stopCamera]);

  const startScanning = useCallback(
    async (explicitDeviceId?: string) => {
      if (disabled) return;
      stopCamera();
      decodedRef.current = false;
      setErrorMessage(null);

      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== "function"
      ) {
        setStatus("error");
        setErrorMessage(
          "Camera scanning is not supported in this browser (or requires HTTPS). Please use Manual Entry.",
        );
        return;
      }

      setStatus("starting");

      try {
        const hints = new Map();
        hints.set(DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.CODE_128]);
        const reader = new BrowserMultiFormatReader(hints);

        const videoEl = videoRef.current;
        if (!videoEl) {
          setStatus("error");
          setErrorMessage("Camera preview element is not ready. Retry scanning.");
          return;
        }

        const constraints: MediaStreamConstraints = {
          audio: false,
          video: explicitDeviceId
            ? { deviceId: { exact: explicitDeviceId } }
            : { facingMode: { ideal: "environment" } },
        };

        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        if (!mountedRef.current) {
          for (const track of stream.getTracks()) track.stop();
          return;
        }
        streamRef.current = stream;

        const controls = await reader.decodeFromStream(
          stream,
          videoEl,
          (result) => {
            if (!mountedRef.current || decodedRef.current || !result) {
              return;
            }
            const decodedText = result.getText().trim();
            if (!decodedText) {
              return;
            }
            decodedRef.current = true;
            setLastScanned(decodedText);
            setStatus("paused");
            stopCamera();
            onDetected(decodedText);
          },
        );
        controlsRef.current = controls;

        if (!mountedRef.current) {
          stopCamera();
          return;
        }

        setStatus("scanning");

        try {
          const allVideoDevices =
            await BrowserMultiFormatReader.listVideoInputDevices();
          if (mountedRef.current && allVideoDevices.length > 0) {
            setDevices(allVideoDevices);
            if (!explicitDeviceId) {
              const activeTrack = stream.getVideoTracks()[0];
              const activeId = activeTrack?.getSettings().deviceId;
              setSelectedDeviceId(activeId ?? allVideoDevices[0].deviceId);
            } else {
              setSelectedDeviceId(explicitDeviceId);
            }
          }
        } catch {
          // Camera enumeration is optional; scanning already succeeded.
        }
      } catch (err) {
        stopCamera();
        if (!mountedRef.current) return;
        const name = err instanceof Error ? err.name : "";
        setStatus("error");
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          setErrorMessage(
            "Camera permission was denied. Enable camera access in your browser site settings and retry, or switch to Manual Entry.",
          );
        } else if (
          name === "NotFoundError" ||
          name === "DevicesNotFoundError"
        ) {
          setErrorMessage(
            "No camera device was detected on this machine. Please use Manual Entry instead.",
          );
        } else if (name === "NotReadableError") {
          setErrorMessage(
            "Your camera is currently in use by another application. Close it and retry, or use Manual Entry.",
          );
        } else {
          setErrorMessage(
            "Unable to start camera barcode scanning. You can retry or switch to Manual Entry.",
          );
        }
      }
    },
    [disabled, onDetected, stopCamera],
  );

  const handleSwitchCamera = async () => {
    if (devices.length < 2) return;
    const currentIndex = devices.findIndex(
      (d) => d.deviceId === selectedDeviceId,
    );
    const nextDevice = devices[(currentIndex + 1) % devices.length];
    if (nextDevice) {
      await startScanning(nextDevice.deviceId);
    }
  };

  const handleStop = () => {
    stopCamera();
    setStatus("idle");
  };

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs">
          <p className="font-semibold text-[#04264A]">
            Camera Barcode Scanner (Code 128)
          </p>
          <p className="text-muted-foreground">
            {status === "idle" &&
              "Click Start Camera Scan to open your device camera inside this page."}
            {status === "starting" && "Requesting camera access..."}
            {status === "scanning" &&
              "Point the camera at the physical Code 128 barcode label."}
            {status === "paused" &&
              `Barcode decoded (${lastScanned ?? "—"}). Camera paused — review the verified asset below.`}
            {status === "error" && "Camera scanning unavailable."}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {status === "idle" || status === "error" ? (
            <Button
              type="button"
              size="sm"
              disabled={disabled}
              onClick={() => void startScanning(selectedDeviceId)}
            >
              <Camera className="mr-1.5 size-3.5" />
              Start Camera Scan
            </Button>
          ) : null}

          {status === "paused" ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={disabled}
              onClick={() => void startScanning(selectedDeviceId)}
            >
              <RefreshCw className="mr-1.5 size-3.5" />
              Scan Another Asset
            </Button>
          ) : null}

          {status === "scanning" || status === "starting" ? (
            <>
              {devices.length > 1 ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void handleSwitchCamera()}
                >
                  <SwitchCamera className="mr-1.5 size-3.5" />
                  Switch Camera
                </Button>
              ) : null}
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleStop}
              >
                <CameraOff className="mr-1.5 size-3.5" />
                Stop Camera
              </Button>
            </>
          ) : null}
        </div>
      </div>

      {errorMessage ? (
        <div className="space-y-2">
          <FeedbackBanner
            tone="warning"
            title="Camera scan unavailable"
            description={errorMessage}
          />
          {onSwitchToManual ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onSwitchToManual}
            >
              Use Manual Entry
            </Button>
          ) : null}
        </div>
      ) : null}

      <div
        className={`relative overflow-hidden rounded-lg border bg-black ${
          status === "scanning" || status === "starting"
            ? "block aspect-video max-h-72 w-full"
            : "hidden"
        }`}
      >
        <video
          ref={videoRef}
          muted
          playsInline
          autoPlay
          className="h-full w-full object-cover"
        />
        {status === "scanning" ? (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="h-24 w-3/4 max-w-sm rounded-lg border-2 border-[#F58220] shadow-[0_0_0_9999px_rgba(4,38,74,0.35)]" />
          </div>
        ) : null}
      </div>
    </div>
  );
}

