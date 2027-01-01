import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const { mockDecodeFromStream, mockListVideoInputDevices, mockControlsStop } =
  vi.hoisted(() => ({
    mockDecodeFromStream: vi.fn(),
    mockListVideoInputDevices: vi.fn(),
    mockControlsStop: vi.fn(),
  }));

vi.mock("@zxing/browser", () => {
  return {
    BrowserMultiFormatReader: class {
      decodeFromStream = mockDecodeFromStream;
      static listVideoInputDevices = mockListVideoInputDevices;
    },
  };
});

import { CameraBarcodeScanner } from "@/features/asset-checkin/camera-barcode-scanner";

function makeFakeStream() {
  const trackStop = vi.fn();
  const track = {
    stop: trackStop,
    getSettings: () => ({ deviceId: "cam-1" }),
  };
  return {
    stream: {
      getTracks: () => [track],
      getVideoTracks: () => [track],
    } as unknown as MediaStream,
    trackStop,
  };
}

describe("CameraBarcodeScanner", () => {
  const originalMediaDevices = navigator.mediaDevices;

  beforeEach(() => {
    vi.clearAllMocks();
    mockListVideoInputDevices.mockResolvedValue([
      { deviceId: "cam-1", label: "Rear Camera", kind: "videoinput" },
    ]);
  });

  afterEach(() => {
    Object.defineProperty(navigator, "mediaDevices", {
      value: originalMediaDevices,
      configurable: true,
    });
  });

  it("reports unsupported browser and allows switching to manual entry", async () => {
    Object.defineProperty(navigator, "mediaDevices", {
      value: undefined,
      configurable: true,
    });
    const onSwitch = vi.fn();

    render(
      <CameraBarcodeScanner
        onDetected={vi.fn()}
        onSwitchToManual={onSwitch}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: /Start Camera Scan/i }),
    );
    expect(
      await screen.findByText(/not supported in this browser/i),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Use Manual Entry/i }));
    expect(onSwitch).toHaveBeenCalledTimes(1);
  });

  it("handles camera permission denial cleanly", async () => {
    const err = new Error("Permission denied");
    err.name = "NotAllowedError";
    Object.defineProperty(navigator, "mediaDevices", {
      value: { getUserMedia: vi.fn().mockRejectedValue(err) },
      configurable: true,
    });

    render(<CameraBarcodeScanner onDetected={vi.fn()} />);
    fireEvent.click(
      screen.getByRole("button", { name: /Start Camera Scan/i }),
    );

    expect(
      await screen.findByText(/Camera permission was denied/i),
    ).toBeInTheDocument();
  });

  it("handles missing camera device cleanly", async () => {
    const err = new Error("No camera");
    err.name = "NotFoundError";
    Object.defineProperty(navigator, "mediaDevices", {
      value: { getUserMedia: vi.fn().mockRejectedValue(err) },
      configurable: true,
    });

    render(<CameraBarcodeScanner onDetected={vi.fn()} />);
    fireEvent.click(
      screen.getByRole("button", { name: /Start Camera Scan/i }),
    );

    expect(
      await screen.findByText(/No camera device was detected/i),
    ).toBeInTheDocument();
  });

  it("decodes a Code 128 barcode once, stops camera tracks, and calls onDetected", async () => {
    const { stream, trackStop } = makeFakeStream();
    Object.defineProperty(navigator, "mediaDevices", {
      value: { getUserMedia: vi.fn().mockResolvedValue(stream) },
      configurable: true,
    });

    let captureCb: ((result: { getText: () => string } | undefined) => void) | undefined;
    mockDecodeFromStream.mockImplementation(async (_stream, _el, cb) => {
      captureCb = cb;
      return { stop: mockControlsStop };
    });

    const onDetected = vi.fn();
    render(<CameraBarcodeScanner onDetected={onDetected} />);

    fireEvent.click(
      screen.getByRole("button", { name: /Start Camera Scan/i }),
    );
    await waitFor(() => {
      expect(mockDecodeFromStream).toHaveBeenCalledTimes(1);
    });

    // Simulate duplicate consecutive decodes
    captureCb?.({ getText: () => " AST-0025 " });
    captureCb?.({ getText: () => "AST-0025" });

    expect(onDetected).toHaveBeenCalledTimes(1);
    expect(onDetected).toHaveBeenCalledWith("AST-0025");
    expect(mockControlsStop).toHaveBeenCalledTimes(1);
    expect(trackStop).toHaveBeenCalled();
    expect(
      await screen.findByRole("button", { name: /Scan Another Asset/i }),
    ).toBeInTheDocument();
  });

  it("stops active camera stream on unmount", async () => {
    const { stream, trackStop } = makeFakeStream();
    Object.defineProperty(navigator, "mediaDevices", {
      value: { getUserMedia: vi.fn().mockResolvedValue(stream) },
      configurable: true,
    });
    mockDecodeFromStream.mockResolvedValue({ stop: mockControlsStop });

    const { unmount } = render(<CameraBarcodeScanner onDetected={vi.fn()} />);
    fireEvent.click(
      screen.getByRole("button", { name: /Start Camera Scan/i }),
    );
    await waitFor(() => {
      expect(mockDecodeFromStream).toHaveBeenCalledTimes(1);
    });

    unmount();
    expect(mockControlsStop).toHaveBeenCalledTimes(1);
    expect(trackStop).toHaveBeenCalled();
  });
});

