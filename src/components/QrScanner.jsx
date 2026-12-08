import { useEffect, useRef, useState } from 'react';
import { Camera, Image as ImageIcon, X } from 'lucide-react';
import { usePrefs } from '../lib/prefs.jsx';

export function canScanQr() {
  return typeof window !== 'undefined' && 'BarcodeDetector' in window;
}

export function QrScanControls({ onCode }) {
  const { t } = usePrefs();
  const [scanning, setScanning] = useState(false);
  const [err, setErr] = useState('');
  const videoRef = useRef(null);
  const fileRef = useRef(null);

  useEffect(() => {
    if (!scanning) return undefined;
    let active = true;
    let stream = null;
    let timer = null;

    const stop = () => {
      active = false;
      if (timer) clearInterval(timer);
      stream?.getTracks().forEach((tr) => tr.stop());
    };

    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('no-camera');
        const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (!active) { stop(); return; }
        const video = videoRef.current;
        if (!video) { stop(); return; }
        video.srcObject = stream;
        await video.play();
        timer = setInterval(async () => {
          if (!active || video.readyState < 2) return;
          try {
            const codes = await detector.detect(video);
            const hit = codes.find((c) => c.rawValue?.trim().startsWith('ebondhu:pair:'));
            if (hit) {
              stop();
              setScanning(false);
              onCode(hit.rawValue.trim());
            }
          } catch { /* keep scanning */ }
        }, 250);
      } catch {
        if (active) {
          setErr(t('Couldn’t open the camera. You can choose a QR image or paste the code instead.'));
          setScanning(false);
        }
        stop();
      }
    })();

    return stop;
  }, [scanning, onCode, t]);

  if (!canScanQr()) return null;

  const scanFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErr('');
    try {
      const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
      const bitmap = await createImageBitmap(file);
      try {
        const codes = await detector.detect(bitmap);
        const hit = codes.find((c) => c.rawValue?.trim().startsWith('ebondhu:pair:'));
        if (hit) onCode(hit.rawValue.trim());
        else setErr(t('No eBondhu QR code found in that image.'));
      } finally {
        bitmap.close?.();
      }
    } catch {
      setErr(t('Couldn’t read a QR code from that image.'));
    }
  };

  return (
    <div className="stack" style={{ gap: 10 }}>
      {!scanning ? (
        <div className="row wrap" style={{ gap: 8 }}>
          {navigator.mediaDevices?.getUserMedia && (
            <button type="button" className="btn" onClick={() => { setErr(''); setScanning(true); }}>
              <Camera size={16} strokeWidth={1.5} />{t('Scan QR code')}
            </button>
          )}
          <button type="button" className="btn ghost" onClick={() => fileRef.current?.click()}>
            <ImageIcon size={16} strokeWidth={1.5} />{t('Scan from image')}
          </button>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={scanFile} />
        </div>
      ) : (
        <div className="qr-scan-box">
          <video ref={videoRef} playsInline muted className="qr-video" />
          <div className="row between" style={{ marginTop: 8 }}>
            <span className="xs muted">{t('Point the camera at the QR code on your other device')}</span>
            <button type="button" className="btn ghost sm" onClick={() => setScanning(false)}>
              <X size={14} strokeWidth={1.5} />{t('Stop')}
            </button>
          </div>
        </div>
      )}
      {err && <p className="xs" style={{ color: 'var(--negative)' }}>{err}</p>}
    </div>
  );
}
