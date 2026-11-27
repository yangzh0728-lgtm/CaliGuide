import {useEffect, useMemo, useRef, useState} from 'react';
import type {LanguageCode} from '../i18n/translations';
import {resolveApiUrl} from '../lib/apiUrl';
import type {DailyResource} from '../lib/dailyResources';
import {dailyTexts, knownTranslation, translateDailyRow, type DailyDictionary} from '../lib/dailyTranslation';

export function useDailyTranslation(source: DailyResource, language: LanguageCode) {
  const ref = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [original, setOriginal] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{key: string; dictionary?: DailyDictionary}>();
  const scope = expanded ? 'details' : 'title';
  const key = JSON.stringify([source.id, source.checkedAt, language, scope]);
  const texts = useMemo(() => dailyTexts(source, expanded), [source, expanded]);
  const missing = texts.some(text => knownTranslation(text,language) === undefined);
  useEffect(() => {
    if (!ref.current || visible) return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) setVisible(true);
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [visible]);
  useEffect(() => {
    if (!visible || original || !missing) return;
    const controller = new AbortController();
    const query = new URLSearchParams({id:source.id, lang:language, scope});
    async function load() {
      try {
        const response = await fetch(resolveApiUrl('/api/daily-resources?' + query), {signal:controller.signal});
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (data.checkedAt !== source.checkedAt || !texts.every(text => typeof data.dictionary?.[text] === 'string')) throw new Error();
        if (!controller.signal.aborted) setResult({key,dictionary:data.dictionary});
      } catch {
        if (!controller.signal.aborted) setResult({key});
      }
    }
    void load();
    return () => controller.abort();
  }, [visible, original, missing, key, attempt, texts, source.id, source.checkedAt, language, scope]);
  const dictionary = result?.key === key ? result.dictionary : undefined;
  const row = useMemo(() => original ? source : translateDailyRow(source, language, dictionary), [source, original, language, dictionary]);
  return {ref, row, machineTranslated: Boolean(dictionary) && !original && missing, original, setOriginal, setExpanded, failed: missing && result?.key === key && !dictionary,
    pending: visible && !original && missing && result?.key !== key,
    retry: () => {setResult(undefined); setAttempt(n => n + 1);}};
}
