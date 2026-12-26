import { Fragment, useEffect, useId, useMemo, useRef, useState } from 'react';
import { CheckCircle2, ArrowRight, RotateCcw, CornerDownLeft, Keyboard, Blocks } from 'lucide-react';
import { sfx } from '../lib/sound';
import { usePrefs } from '../lib/prefs';

const GROUP_META = [
  { kind: 'val', label: 'Nilai / Sel' },
  { kind: 'range', label: 'Range Tabel' },
  { kind: 'num', label: 'Angka' },
  { kind: 'bool', label: 'TRUE/FALSE' },
];

const SLOT_HELP = {
  lookup_value: 'Pilih nilai yang mau dicari (teks pakai "..." atau alamat sel kuning)',
  table_array: 'Pilih range tabel datanya (mulai kolom/baris kunci sampai target)',
  col_index_num: 'Pilih nomor urut kolom dari kiri range (hitung mulai 1)',
  row_index_num: 'Pilih nomor urut baris dari atas range (hitung mulai 1)',
  range_lookup: 'Pilih FALSE (cari persis sama) atau TRUE (rentang nilai)',
  lookup_array: 'Pilih range 1 kolom atau 1 baris daftarnya',
  match_type: 'Pilih 0 untuk mencari posisi yang persis sama',
  array: 'Pilih range area tabel atau peta',
  row_num: 'Pilih nomor baris di dalam range (mulai 1)',
  column_num: 'Pilih nomor kolom di dalam range (mulai 1)',
  index_num: 'Pilih nomor urutan pilihan (1, 2, 3...) atau sel nomornya',
  range: 'Pilih kolom/range tempat syarat dicek',
  criteria: 'Pilih syarat pencocokan (contoh "Alat Tulis" atau ">=80")',
  sum_range: 'Pilih kolom angka yang ingin dijumlahkan',
  criteria_range1: 'Pilih kolom tempat syarat ke-1 dicek',
  criteria1: 'Pilih isi syarat ke-1 (harus cocok dengan kolomnya)',
  criteria_range2: 'Pilih kolom tempat syarat ke-2 dicek',
  criteria2: 'Pilih isi syarat ke-2 (harus cocok dengan kolomnya)',
  value1: 'Pilih pilihan ke-1 atau range angka',
  value2: 'Pilih pilihan ke-2 (atau opsional)',
  value3: 'Pilih pilihan ke-3 (atau opsional)',
  value4: 'Pilih pilihan ke-4 (atau opsional)',
};

const SHORT_PH = {
  lookup_value: 'nilai_dicari',
  table_array: 'range_tabel',
  col_index_num: 'no_kolom',
  row_index_num: 'no_baris',
  range_lookup: 'FALSE/TRUE',
  lookup_array: 'range_daftar',
  match_type: '0 (persis)',
  array: 'range_tabel',
  row_num: 'baris_ke',
  column_num: 'kolom_ke',
  index_num: 'urutan_ke',
  range: 'kolom_syarat',
  criteria: 'syarat',
  sum_range: 'kolom_jumlah',
  criteria_range1: 'kolom_syarat1',
  criteria1: 'syarat1',
  criteria_range2: 'kolom_syarat2',
  criteria2: 'syarat2',
};

/**
 * Penyusun rumus ala formula bar Excel, ramah layar sentuh & terpandu.
 */
export default function FormulaBuilder({ fn, slots, chips, onSubmit, disabled, size = 'md', resetKey, color, optional = 0 }) {
  const { sep, inputMode, setInputMode } = usePrefs();
  const [filled, setFilled] = useState(() => slots.map(() => null));
  const [focusSlot, setFocusSlot] = useState(null);
  const [typedText, setTypedText] = useState(() => `=${fn}(`);
  const [drag, setDrag] = useState(null);
  const dragRef = useRef(null);
  const inputRef = useRef(null);
  const bid = useId();

  useEffect(() => {
    setFilled(slots.map(() => null));
    setFocusSlot(null);
    setTypedText(`=${fn}(`);
  }, [resetKey, fn, slots.length]);

  const groups = useMemo(
    () =>
      GROUP_META.map((g) => ({
        ...g,
        items: chips.filter((c) => c.kind === g.kind),
      })).filter((g) => g.items.length > 0),
    [chips]
  );

  const byId = (id) => chips.find((c) => c.id === id);
  const used = new Set(filled.filter(Boolean));

  const firstEmpty = filled.indexOf(null);
  const activeIdx = focusSlot != null && !filled[focusSlot] ? focusSlot : firstEmpty;

  const place = (chipId, idx) => {
    setFilled((f) => {
      const n = [...f];
      const prev = n.indexOf(chipId);
      if (prev >= 0) n[prev] = null;
      let target = idx;
      if (target == null) {
        target = focusSlot != null && !n[focusSlot] ? focusSlot : n.indexOf(null);
        if (target < 0) return f;
      }
      n[target] = chipId;
      return n;
    });
    setFocusSlot(null);
    sfx.click();
  };

  const clearSlot = (i) => {
    if (disabled) return;
    setFilled((f) => f.map((x, j) => (j === i ? null : x)));
    setFocusSlot(i);
    sfx.pop();
  };

  const down = (e, chip) => {
    if (disabled || used.has(chip.id)) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = { chipId: chip.id, sx: e.clientX, sy: e.clientY, moved: false, pid: e.pointerId };
  };
  const move = (e) => {
    const d = dragRef.current;
    if (!d || d.pid !== e.pointerId) return;
    if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 12) d.moved = true;
    if (d.moved) setDrag({ chipId: d.chipId, x: e.clientX, y: e.clientY });
  };
  const up = (e) => {
    const d = dragRef.current;
    if (!d || d.pid !== e.pointerId) return;
    dragRef.current = null;
    setDrag(null);
    if (!d.moved) return place(d.chipId, null);
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-slot]');
    if (el && el.dataset.builder === bid) place(d.chipId, Number(el.dataset.slot));
  };
  const cancel = () => {
    dragRef.current = null;
    setDrag(null);
  };

  const required = slots.length - optional;
  const ready = inputMode === 'type' ? typedText.trim().length > 2 : filled.slice(0, required).every(Boolean);
  const submit = () => {
    if (!ready || disabled) return;
    if (inputMode === 'type') {
      onSubmit({ typedText });
      return;
    }
    let args = filled.map((id) => (id ? byId(id)?.tok : undefined));
    while (args.length && args[args.length - 1] === undefined) args.pop();
    onSubmit(args);
  };

  const insertToken = (snippet) => {
    if (disabled) return;
    sfx.click();
    const el = inputRef.current;
    if (!el) {
      setTypedText((t) => `${t}${snippet}`);
      return;
    }
    const start = el.selectionStart ?? typedText.length;
    const end = el.selectionEnd ?? typedText.length;
    const next = typedText.slice(0, start) + snippet + typedText.slice(end);
    setTypedText(next);
    requestAnimationFrame(() => {
      el.focus();
      const caret = snippet === '""' ? start + 1 : start + snippet.length;
      el.setSelectionRange(caret, caret);
    });
  };

  const clearAll = () => {
    if (disabled) return;
    setFilled(slots.map(() => null));
    setFocusSlot(null);
    setTypedText(`=${fn}(`);
    sfx.pop();
  };

  const handleSlotActivate = (i, hasChip) => {
    if (disabled) return;
    if (hasChip) clearSlot(i);
    else setFocusSlot(i);
  };

  const onEnterKey = (fnToRun) => (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fnToRun();
    }
  };

  const syntaxSig = `=${fn}(${slots.map((s) => SHORT_PH[s] || s).join(`${sep} `)})`;
  const activeSlotName = activeIdx >= 0 ? slots[activeIdx] : null;
  const guideText =
    inputMode === 'type'
      ? `Ketik rumus Excel lengkap (${syntaxSig})`
      : activeSlotName
        ? `Langkah ${activeIdx + 1}/${slots.length}: ${SLOT_HELP[activeSlotName] || activeSlotName}`
        : 'Semua slot terisi — tekan tombol ENTER untuk cek jawaban!';

  const QUICK_KEYS = ['""', sep, ':', ')', 'FALSE', 'TRUE'];

  return (
    <div className={`fbuilder fb-${size} ${disabled ? 'is-disabled' : ''}`} style={color ? { '--team': color } : undefined}>
      <div className={`fb-guide ${inputMode === 'chip' && ready && activeIdx < 0 ? 'ready' : ''}`}>
        {inputMode === 'chip' && ready && activeIdx < 0 ? (
          <CheckCircle2 size={17} strokeWidth={2.4} />
        ) : (
          <ArrowRight size={17} strokeWidth={2.4} />
        )}
        <span className="fb-guide-text">{guideText}</span>
        {size !== 'sm' && (
          <button
            type="button"
            className="fb-mode-switch"
            title={inputMode === 'type' ? 'Pindah ke Mode Kepingan (IFP)' : 'Pindah ke Mode Ketik Rumus'}
            onPointerDown={(e) => {
              e.preventDefault();
              sfx.click();
              setInputMode(inputMode === 'type' ? 'chip' : 'type');
            }}
            onKeyDown={onEnterKey(() => setInputMode(inputMode === 'type' ? 'chip' : 'type'))}
          >
            {inputMode === 'type' ? <Blocks size={14} strokeWidth={2.3} /> : <Keyboard size={14} strokeWidth={2.3} />}
            <span>{inputMode === 'type' ? 'Kepingan' : 'Ketik'}</span>
          </button>
        )}
      </div>

      <div className="fbar">
        <span className="fx">fx</span>
        {inputMode === 'type' ? (
          <input
            ref={inputRef}
            type="text"
            className="ftyped-input"
            value={typedText}
            disabled={disabled}
            spellCheck={false}
            autoComplete="off"
            placeholder={syntaxSig}
            onChange={(e) => setTypedText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                submit();
              }
            }}
          />
        ) : (
          <div className="ftext">
            <span className="fname">={fn}(</span>
            {slots.map((s, i) => {
              const chip = filled[i] ? byId(filled[i]) : null;
              const isActive = !disabled && i === activeIdx;
              return (
                <Fragment key={i}>
                  {i > 0 && <span className="comma">{sep}</span>}
                  <button
                    type="button"
                    data-slot={i}
                    data-builder={bid}
                    className={`slot ${chip ? `filled k-${chip.kind}` : ''} ${isActive ? 'active' : ''} ${drag ? 'droppable' : ''} ${i >= required ? 'opt' : ''}`}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      handleSlotActivate(i, Boolean(chip));
                    }}
                    onKeyDown={onEnterKey(() => handleSlotActivate(i, Boolean(chip)))}
                  >
                    {chip ? chip.label : <span className="ph">{SHORT_PH[s] || s}</span>}
                  </button>
                </Fragment>
              );
            })}
            <span className="fname">)</span>
          </div>
        )}
      </div>

      {inputMode === 'type' ? (
        <div className="type-helpers">
          <span className="chip-grp-lbl">Sisip Cepat</span>
          <div className="chips">
            {QUICK_KEYS.map((k) => (
              <button
                key={k}
                type="button"
                className="chip k-key"
                disabled={disabled}
                onPointerDown={(e) => {
                  e.preventDefault();
                  insertToken(k);
                }}
                onKeyDown={onEnterKey(() => insertToken(k))}
              >
                {k === '""' ? '"…"' : k}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="chip-groups">
          {groups.map((g) => (
            <div key={g.kind} className="chip-group">
              <span className="chip-grp-lbl">{g.label}</span>
              <div className="chips">
                {g.items.map((c) => (
                  <div
                    key={c.id}
                    className={`chip k-${c.kind} ${used.has(c.id) ? 'used' : ''} ${drag?.chipId === c.id ? 'dragging' : ''}`}
                    onPointerDown={(e) => down(e, c)}
                    onPointerMove={move}
                    onPointerUp={up}
                    onPointerCancel={cancel}
                  >
                    {c.label}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="factions">
        <button
          type="button"
          className="btn ghost"
          disabled={disabled}
          onPointerDown={(e) => {
            e.preventDefault();
            clearAll();
          }}
          onKeyDown={onEnterKey(clearAll)}
        >
          <RotateCcw size={17} strokeWidth={2.3} />
          <span>Hapus</span>
        </button>
        <button
          type="button"
          className="btn enter"
          disabled={!ready || disabled}
          onPointerDown={(e) => {
            e.preventDefault();
            submit();
          }}
          onKeyDown={onEnterKey(submit)}
        >
          <CornerDownLeft size={18} strokeWidth={2.4} />
          <span>ENTER</span>
        </button>
      </div>

      {drag && (
        <div className={`chip ghost-chip k-${byId(drag.chipId)?.kind}`} style={{ left: drag.x, top: drag.y }}>
          {byId(drag.chipId)?.label}
        </div>
      )}
    </div>
  );
}
