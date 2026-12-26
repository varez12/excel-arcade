import { useState } from 'react';
import { X, Plus, Trash2, BookOpenCheck, Download, Upload } from 'lucide-react';
import { getTeacherQuestions, saveTeacherQuestions } from '../lib/progress';
import { uid } from '../lib/random';
import { sfx } from '../lib/sound';

const FN_CHOICES = ['VLOOKUP', 'HLOOKUP', 'INDEX', 'MATCH', 'CHOOSE', 'COUNT', 'COUNTIF', 'COUNTIFS', 'SUMIF', 'SUMIFS', 'EXCEL'];

const BLANK = {
  fn: 'COUNTIF',
  question: '',
  formula: '',
  options: ['', '', '', ''],
  answerIndex: 0,
  explanation: '',
};

export default function TeacherModal({ onClose }) {
  const [list, setList] = useState(() => getTeacherQuestions());
  const [form, setForm] = useState(BLANK);
  const [msg, setMsg] = useState('');

  const addQuestion = (e) => {
    e.preventDefault();
    if (!form.question.trim() || form.options.some((o) => !o.trim())) {
      setMsg('Lengkapi pertanyaan dan keempat pilihan jawaban (A–D).');
      return;
    }
    const next = [
      {
        id: uid(),
        fn: form.fn,
        question: form.question.trim(),
        formula: form.formula.trim() || null,
        options: form.options.map((o) => o.trim()),
        answerIndex: form.answerIndex,
        explanation: form.explanation.trim() || `Jawaban yang benar adalah ${form.options[form.answerIndex].trim()}.`,
      },
      ...list,
    ];
    saveTeacherQuestions(next);
    setList(next);
    setForm(BLANK);
    setMsg('Soal berhasil ditambahkan ke Bank Soal Guru (otomatis masuk ke Excel Quiz Battle).');
    sfx.correct();
  };

  const removeQuestion = (id) => {
    const next = list.filter((q) => q.id !== id);
    saveTeacherQuestions(next);
    setList(next);
    sfx.pop();
  };

  const exportJson = () => {
    const payload = JSON.stringify({ questions: list }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'soal.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const importJson = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        const arr = Array.isArray(parsed) ? parsed : Array.isArray(parsed.questions) ? parsed.questions : [];
        const valid = arr
          .filter((q) => q && typeof q.question === 'string' && Array.isArray(q.options) && q.options.length === 4)
          .map((q) => ({ ...q, id: q.id || uid() }));
        if (!valid.length) {
          setMsg('File JSON tidak berisi soal valid (format: { "questions": [...] }).');
          return;
        }
        const merged = [...valid, ...list];
        saveTeacherQuestions(merged);
        setList(merged);
        setMsg(`Berhasil mengimpor ${valid.length} soal!`);
        sfx.correct();
      } catch {
        setMsg('Gagal membaca file JSON.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div className="modal-title-wrap">
            <span className="modal-icon indigo">
              <BookOpenCheck size={22} strokeWidth={2.3} />
            </span>
            <div>
              <h2>Bank Soal Guru</h2>
              <p>Soal kustom otomatis digabungkan ke dalam permainan Excel Quiz Battle.</p>
            </div>
          </div>
          <button type="button" className="btn icon" onClick={onClose} aria-label="Tutup">
            <X size={20} />
          </button>
        </div>

        <div className="teacher-grid">
          <form className="teacher-form" onSubmit={addQuestion}>
            <div className="tf-row">
              <label>
                Fungsi
                <select value={form.fn} onChange={(e) => setForm({ ...form, fn: e.target.value })}>
                  {FN_CHOICES.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </label>
              <label style={{ flex: 1 }}>
                Rumus (opsional)
                <input
                  type="text"
                  placeholder='Contoh: =COUNTIF(B2:B10,"8A")'
                  value={form.formula}
                  onChange={(e) => setForm({ ...form, formula: e.target.value })}
                />
              </label>
            </div>

            <label>
              Pertanyaan
              <input
                type="text"
                placeholder="Contoh: Apa hasil rumus COUNTIF untuk kelas 8A di atas?"
                value={form.question}
                onChange={(e) => setForm({ ...form, question: e.target.value })}
              />
            </label>

            <div className="tf-opts">
              {['A', 'B', 'C', 'D'].map((ltr, i) => (
                <div key={ltr} className={`tf-opt ${form.answerIndex === i ? 'is-ans' : ''}`}>
                  <input
                    type="radio"
                    name="ansIdx"
                    checked={form.answerIndex === i}
                    onChange={() => setForm({ ...form, answerIndex: i })}
                    title={`Tandai ${ltr} sebagai jawaban benar`}
                  />
                  <span>{ltr}.</span>
                  <input
                    type="text"
                    placeholder={`Pilihan ${ltr}`}
                    value={form.options[i]}
                    onChange={(e) => {
                      const opts = [...form.options];
                      opts[i] = e.target.value;
                      setForm({ ...form, options: opts });
                    }}
                  />
                </div>
              ))}
            </div>

            <label>
              Pembahasan singkat (opsional)
              <input
                type="text"
                placeholder="Penjelasan kenapa pilihan tersebut benar"
                value={form.explanation}
                onChange={(e) => setForm({ ...form, explanation: e.target.value })}
              />
            </label>

            {msg && <div className="tf-msg">{msg}</div>}

            <button type="submit" className="btn enter" style={{ width: '100%' }}>
              <Plus size={18} strokeWidth={2.5} />
              <span>Simpan ke Bank Soal</span>
            </button>
          </form>

          <div className="teacher-list-wrap">
            <div className="tl-head">
              <b>Daftar Soal Tersimpan ({list.length})</b>
              <div className="tl-io">
                <label className="btn ghost tl-btn">
                  <Upload size={15} />
                  <span>Impor</span>
                  <input type="file" accept=".json,application/json" hidden onChange={importJson} />
                </label>
                <button type="button" className="btn ghost tl-btn" disabled={!list.length} onClick={exportJson}>
                  <Download size={15} />
                  <span>Ekspor</span>
                </button>
              </div>
            </div>
            <div className="teacher-list">
              {list.length === 0 ? (
                <div className="tl-empty">
                  Belum ada soal guru tersimpan. Tambahkan lewat formulir di samping atau impor file <code>soal.json</code>.
                </div>
              ) : (
                list.map((q) => (
                  <div key={q.id} className="tl-item">
                    <div className="tl-item-top">
                      <span className="fn-tag" style={{ '--c': '#4f46e5' }}>
                        {q.fn || 'EXCEL'}
                      </span>
                      <button
                        type="button"
                        className="tl-del"
                        title="Hapus soal"
                        onClick={() => removeQuestion(q.id)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                    <div className="tl-q">{q.question}</div>
                    {q.formula && <code className="tl-f">{q.formula}</code>}
                    <div className="tl-ans">Jawaban: {q.options?.[q.answerIndex]}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
