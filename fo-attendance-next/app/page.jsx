'use client';

import { useEffect, useRef, useState } from 'react';

// Resize the photo to max 640px JPEG so the upload is small and fast
function resizePhoto(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 640 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      resolve(c.toDataURL('image/jpeg', 0.7));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

function getPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Location not supported on this phone.'));
    navigator.geolocation.getCurrentPosition(resolve, (err) => {
      reject(new Error(
        err.code === 1
          ? 'Location permission denied. Allow location for this site and retry.'
          : 'Could not get location. Try again.'
      ));
    }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
  });
}

export default function Home() {
  const [names, setNames] = useState([]);
  const [name, setName] = useState('');
  const [pin, setPin] = useState('');
  const [photo, setPhoto] = useState(null);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState(null);
  const camRef = useRef(null);

  useEffect(() => {
    fetch('/api/fos').then((r) => r.json()).then((d) => setNames(d.names || [])).catch(() => {});
    try { const s = localStorage.getItem('fo'); if (s) setName(s); } catch {}
  }, []);

  async function onPhoto(e) {
    const file = e.target.files?.[0];
    if (file) setPhoto(await resizePhoto(file));
  }

  async function mark() {
    setMsg(null);
    if (!name || !pin) return setMsg({ ok: false, text: 'Select your name and enter PIN.' });
    if (!photo) return setMsg({ ok: false, text: 'Please take a selfie first.' });

    try {
      setBusy('Getting location…');
      const pos = await getPosition();
      setBusy('Uploading…');
      const res = await fetch('/api/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name, pin, photo,
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        }),
      });
      const data = await res.json();
      setMsg({ ok: data.ok, text: data.msg });
      if (data.ok) {
        try { localStorage.setItem('fo', name); } catch {}
        setPhoto(null);
        if (camRef.current) camRef.current.value = '';
      }
    } catch (e) {
      setMsg({ ok: false, text: e.message || 'Something went wrong.' });
    } finally {
      setBusy('');
    }
  }

  return (
    <div className="card">
      <h1>FO Attendance</h1>

      <select value={name} onChange={(e) => setName(e.target.value)}>
        <option value="">{names.length ? 'Select your name' : 'Loading names…'}</option>
        {names.map((n) => <option key={n}>{n}</option>)}
      </select>

      <input type="password" inputMode="numeric" placeholder="Your PIN" value={pin} onChange={(e) => setPin(e.target.value)} />

      {photo && <img className="preview" src={photo} alt="selfie" />}
      <button type="button" className="secondary" onClick={() => camRef.current?.click()}>
        {photo ? '📷 Retake selfie' : '📷 Take selfie'}
      </button>
      <input ref={camRef} type="file" accept="image/*" capture="user" style={{ display: 'none' }} onChange={onPhoto} />

      <button type="button" onClick={mark} disabled={!!busy}>{busy || 'Mark attendance'}</button>

      {msg && <div className={`msg ${msg.ok ? 'ok' : 'err'}`}>{msg.text}</div>}
    </div>
  );
}
