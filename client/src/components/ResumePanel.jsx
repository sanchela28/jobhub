import { useState } from 'react';
import { detectSkills } from '../util.js';

// Extract plain text from a PDF file in the browser (pdfjs loaded lazily).
async function extractPdfText(file) {
  const pdfjs = await import('pdfjs-dist');
  const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

  const data = new Uint8Array(await file.arrayBuffer());
  const pdf = await pdfjs.getDocument({ data }).promise;
  let text = '';
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    text += content.items.map((it) => it.str).join(' ') + '\n';
  }
  return text.trim();
}

export default function ResumePanel({ initialText, onSave, onClose }) {
  const [text, setText] = useState(initialText || '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const detected = detectSkills(text);

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMsg('');
    if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) {
      setMsg('Please upload a PDF, or paste your résumé text below.');
      return;
    }
    setBusy(true);
    try {
      const t = await extractPdfText(file);
      if (!t) setMsg('Could not read text from that PDF (it may be a scanned image). Paste the text instead.');
      else setText(t);
    } catch {
      setMsg('Could not read that PDF. Paste your résumé text below instead.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const save = () => {
    onSave(text.trim(), detected);
    setMsg(
      detected.length >= 3
        ? `✅ Saved. Detected ${detected.length} skills — job match % now reflects your résumé.`
        : '⚠ Saved, but few skills were detected. Add more résumé text or edit skills in ⚙ Skills.'
    );
  };

  return (
    <div className="usage-panel resume-panel">
      <div className="up-head">
        <strong>📄 Your résumé</strong>
        <button className="link" onClick={onClose}>Close</button>
      </div>

      <p className="up-muted">
        Upload your résumé (PDF) or paste its text. We read your skills from it and use them to score how
        well each job matches you — and to show what each job wants that your résumé is missing.
      </p>

      <div className="rz-upload">
        <label className="rz-file">
          {busy ? 'Reading PDF…' : 'Upload PDF'}
          <input type="file" accept="application/pdf,.pdf" onChange={onFile} disabled={busy} hidden />
        </label>
        <span className="up-muted">or paste below</span>
      </div>

      <textarea
        className="rz-text"
        rows={9}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Paste your résumé text here…"
      />

      {text.trim() && (
        <div className="rz-detected">
          <span className="up-muted">Detected skills ({detected.length}):</span>
          <div className="skill-tags">
            {detected.length ? (
              detected.map((s) => <span className="skill-hit" key={s}>{s}</span>)
            ) : (
              <span className="up-muted">none yet — paste more of your résumé</span>
            )}
          </div>
        </div>
      )}

      <div className="rz-actions">
        <button className="primary" onClick={save} disabled={busy}>Save résumé</button>
        <button onClick={onClose}>Done</button>
      </div>
      {msg && <div className="rz-msg">{msg}</div>}
    </div>
  );
}
