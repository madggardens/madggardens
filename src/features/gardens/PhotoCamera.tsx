import { useEffect, useRef, useState } from 'react';

export function PhotoCamera({
  onCapture,
  onClose,
}: {
  onCapture: (file: File) => void;
  onClose: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    let stream: MediaStream | undefined;
    void navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'environment' } })
      .then((camera) => {
        if (!active || !videoRef.current) {
          camera.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = camera;
        videoRef.current.srcObject = camera;
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  function capture() {
    const video = videoRef.current;
    if (!video?.videoWidth || !video.videoHeight) return;
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 2000 / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (blob && videoRef.current) {
          onCapture(new File([blob], `foto-${Date.now()}.jpg`, { type: 'image/jpeg' }));
          onClose();
        }
      },
      'image/jpeg',
      0.9,
    );
  }

  return (
    <div className="mt-4 space-y-3">
      {error ? (
        <p role="alert">
          No se ha podido abrir la cámara. Revisa los permisos o añade una fotografía.
        </p>
      ) : (
        <video
          aria-label="Vista de la cámara"
          autoPlay
          className="max-h-80 w-full rounded-xl bg-black"
          muted
          onPlaying={() => setReady(true)}
          playsInline
          ref={videoRef}
        />
      )}
      <div className="flex gap-3">
        {!error && (
          <button
            className="rounded-lg border px-3 py-2 disabled:opacity-50"
            disabled={!ready}
            onClick={capture}
            type="button"
          >
            Capturar foto
          </button>
        )}
        <button className="rounded-lg border px-3 py-2" onClick={onClose} type="button">
          Cerrar cámara
        </button>
      </div>
    </div>
  );
}
