import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';
import FormulaBuilder from './FormulaBuilder';
import { judge } from '../lib/judge';
import { sfx } from '../lib/sound';
import { FN_SLOTS, parseFormulaInput } from '../lib/excel';
import { recordRoundMistake, recordRoundSolved } from '../lib/progress';

/** Banner umpan balik (benar / error Excel / peringatan) */
export function Feedback({ fb, size = 'md' }) {
  return (
    <div className={`feedback-wrap fbk-${size}`}>
      <AnimatePresence mode="wait">
        {fb && (
          <motion.div
            key={fb.key || fb.title + fb.formula}
            className={`feedback ${fb.type}`}
            initial={{ opacity: 0, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6 }}
          >
            {fb.formula && <code className="fb-formula">{fb.formula}</code>}
            <div className="fb-title">
              {fb.type === 'ok' ? (
                <CheckCircle2 size={20} strokeWidth={2.5} />
              ) : fb.type === 'warn' ? (
                <AlertTriangle size={20} strokeWidth={2.5} />
              ) : (
                <XCircle size={20} strokeWidth={2.5} />
              )}
              <span>{fb.title}</span>
            </div>
            {fb.msg && <div className="fb-msg">{fb.msg}</div>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * Panel tugas: FormulaBuilder + penilaian otomatis.
 */
export default function TaskPanel({ task, grid, onSolved, onWrong, onHighlight, size = 'md', disabled, color, delay = 1400 }) {
  const [fb, setFb] = useState(null);
  const [busy, setBusy] = useState(false);
  const attempts = useRef(0);

  useEffect(() => {
    setFb(null);
    setBusy(false);
    attempts.current = 0;
  }, [task.id]);

  const isCompatibleFn = (typedFn, expectedFn) => {
    if (!typedFn || typedFn === expectedFn) return true;
    if (task.allowAnyFn) return true;
    if (['COUNTIF', 'COUNTIFS'].includes(typedFn) && ['COUNTIF', 'COUNTIFS'].includes(expectedFn)) return true;
    if (['SUMIF', 'SUMIFS'].includes(typedFn) && ['SUMIF', 'SUMIFS'].includes(expectedFn)) return true;
    return false;
  };

  const submit = (payload) => {
    let args = payload;
    let evalFn = task.fn;

    if (payload && typeof payload === 'object' && !Array.isArray(payload) && 'typedText' in payload) {
      const parsed = parseFormulaInput(payload.typedText, task.fn);
      if (!parsed.ok) {
        sfx.wrong();
        attempts.current += 1;
        recordRoundMistake('sintaks');
        setFb({ type: 'err', title: 'Format Rumus', msg: parsed.errorMsg, formula: payload.typedText, key: Date.now() });
        onWrong?.({ ok: false, mistakeTag: 'sintaks' });
        return;
      }
      if (!isCompatibleFn(parsed.fn, task.fn)) {
        sfx.wrong();
        attempts.current += 1;
        recordRoundMistake('sintaks');
        setFb({
          type: 'warn',
          title: `Gunakan ${task.fn}`,
          msg: `Misi ini melatih fungsi ${task.fn}, bukan ${parsed.fn}.`,
          formula: payload.typedText,
          key: Date.now(),
        });
        onWrong?.({ ok: false, mistakeTag: 'sintaks' });
        return;
      }
      args = parsed.args;
      evalFn = parsed.fn;
    }

    const j = judge(task, args, grid, evalFn);
    onHighlight?.({ ...(j.res.trace || {}), kind: j.ok ? 'ok' : 'err' });
    setFb({ ...j.fb, formula: j.text, key: Date.now() });
    if (j.ok) {
      sfx.correct();
      recordRoundSolved();
      setBusy(true);
      setTimeout(() => onSolved?.({ attempts: attempts.current, result: j.res }), delay);
    } else {
      sfx.wrong();
      attempts.current += 1;
      recordRoundMistake(j.mistakeTag);
      onWrong?.(j);
    }
  };

  return (
    <div className={`taskpanel tp-${size}`}>
      <FormulaBuilder
        fn={task.fn}
        slots={task.slots || FN_SLOTS[task.fn]}
        chips={task.chips}
        onSubmit={submit}
        disabled={disabled || busy}
        size={size}
        resetKey={task.id}
        color={color}
        optional={task.optional || 0}
      />
      <Feedback fb={fb} size={size} />
    </div>
  );
}
