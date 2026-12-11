import { Camera, CameraOff } from 'lucide-react';
import { Html5Qrcode } from 'html5-qrcode';
import { useEffect, useId, useRef, useState } from 'react';

interface QrCameraScannerProps {
  onScanSuccess: (decodedText: string) => void;
  onError: (message: string) => void;
  disabled?: boolean;
}

export function QrCameraScanner({
  onScanSuccess,
  onError,
  disabled = false,
}: QrCameraScannerProps) {
  const containerId = useId().replace(/:/g, '_');
  const regionId = `qr_scanner_${containerId}`;
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const lastScannedRef = useRef<{ token: string; at: number } | null>(null);
  const [active, setActive] = useState(false);
  const [starting, setStarting] = useState(false);

  const stopScanner = async () => {
    const instance = scannerRef.current;
    scannerRef.current = null;
    if (instance) {
      try {
        await instance.stop();
      } catch {
        // Ignore stop errors if already stopped
      }
      try {
        instance.clear();
      } catch {
        // Ignore clear errors
      }
    }
    setActive(false);
  };

  useEffect(() => {
    return () => {
      void stopScanner();
    };
  }, []);

  const startScanner = async () => {
    if (starting || active || disabled) return;
    setStarting(true);

    try {
      const cameras = await Html5Qrcode.getCameras();
      if (!cameras || cameras.length === 0) {
        onError('No camera device was detected on this device. Use manual token verification.');
        setStarting(false);
        return;
      }

      const scanner = new Html5Qrcode(regionId);
      scannerRef.current = scanner;

      const handleDecoded = (decodedText: string) => {
        const now = Date.now();
        if (
          lastScannedRef.current &&
          lastScannedRef.current.token === decodedText &&
          now - lastScannedRef.current.at < 3000
        ) {
          return;
        }
        lastScannedRef.current = { token: decodedText, at: now };
        onScanSuccess(decodedText);
      };

      try {
        await scanner.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 240, height: 240 } },
          handleDecoded,
          () => {
            // Ignore per-frame decode misses
          }
        );
      } catch {
        await scanner.start(
          cameras[0].id,
          { fps: 10, qrbox: { width: 240, height: 240 } },
          handleDecoded,
          () => {
            // Ignore per-frame decode misses
          }
        );
      }

      setActive(true);
    } catch (err) {
      await stopScanner();
      const rawMsg = err instanceof Error ? err.message : String(err);
      if (/permission|notallowed|denied/i.test(rawMsg)) {
        onError(
          'Camera permission was denied. Please allow camera access in your browser settings or use manual token entry.'
        );
      } else {
        onError(`Unable to start camera scanner: ${rawMsg}`);
      }
    } finally {
      setStarting(false);
    }
  };

  return (
    <div className="space-y-3">
      <div
        id={regionId}
        className="min-h-[260px] w-full overflow-hidden rounded-2xl border border-dashed border-slate-300 bg-slate-950/95 flex items-center justify-center text-slate-400"
      >
        {!active ? (
          <div className="px-6 py-10 text-center space-y-2">
            <Camera className="mx-auto h-9 w-9 text-slate-500" />
            <p className="text-sm font-medium text-slate-300">
              {starting ? 'Requesting camera permission...' : 'Camera scanner is paused'}
            </p>
            <p className="text-xs text-slate-400">
              Click Start Camera Scanner to scan attendee QR passes on desktop or mobile.
            </p>
          </div>
        ) : null}
      </div>

      <div className="flex items-center gap-3">
        {!active ? (
          <button
            type="button"
            disabled={starting || disabled}
            onClick={() => void startScanner()}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Camera className="h-4 w-4" />
            {starting ? 'Starting Camera...' : 'Start Camera Scanner'}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void stopScanner()}
            className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-100"
          >
            <CameraOff className="h-4 w-4" />
            Stop Camera
          </button>
        )}
      </div>
    </div>
  );
}
