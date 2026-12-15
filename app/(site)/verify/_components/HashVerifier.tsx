'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { FileCheck, LoaderCircle, Upload } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Stamp } from '@/components/dossier/Stamp';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/components/ui/cn';

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

/** 哈希只展示前若干位：够人眼比对，又不至于把整屏铺满。 */
const HASH_PREVIEW_LENGTH = 12;

/** 试跑时取的清单条目数：够说明问题，又不会让访客等太久。 */
const SAMPLE_SIZE = 5;

/** 与 Worker 里的上限保持一致：超过就直接拒绝，不读进内存。 */
const MAX_BYTES = 64 * 1024 * 1024;

/** 拖拽区与文件输入的固定 id：label 靠它拿到可见的关联。 */
const FILE_INPUT_ID = 'verify-file-input';
const DROP_HINT_ID = 'verify-drop-hint';
/** 「清空」按钮会随结果一起卸载；清空前把焦点交给示例按钮，避免掉到 body。 */
const SAMPLE_BUTTON_ID = 'verify-sample-button';

export interface ManifestEntry {
  path: string;
  sha256: string;
  /** 落地文件哈希与源文件哈希的差别必须在 UI 上说清楚。 */
  origin: 'source' | 'landed';
}

export interface HashVerifierLabels {
  drop: string;
  dropHint: string;
  /** 可见的 label 文案：键盘用户靠它定位文件输入。 */
  chooseFile: string;
  checking: string;
  pass: string;
  fail: string;
  mismatch: string;
  sample: string;
  reset: string;
  manifest: string;
  done: string;
  expected: string;
  actual: string;
  noFile: string;
  privacy: string;
  tooLarge: string;
  allPass: string;
  originSource: string;
  originLanded: string;
  sampleFailed: string;
  /** 取不到某个文件（例如示例清单的请求失败）——与「清单里没有」不是一回事。 */
  fetchFailed: string;
  /** 行内状态的朗读前缀，例如「状态」。 */
  statusLabel: string;
  /** 「共 {total} 个文件，{pass} 个一致，{fail} 个不一致」。 */
  summaryTemplate: string;
  /** 追加在摘要后面：「，{count} 个清单里没有」。 */
  summaryUnknown: string;
  /** 追加在摘要后面：「，{count} 个文件过大」。 */
  summaryTooLarge: string;
  /** 追加在摘要后面：「，{count} 个文件取不到」。 */
  summaryUnreadable: string;
}

export interface HashVerifierProps {
  entries: ManifestEntry[];
  labels: HashVerifierLabels;
}

type RowStatus = 'pending' | 'hashing' | 'pass' | 'fail' | 'unknown' | 'unreadable' | 'too-large';

interface Row {
  name: string;
  expected: string | null;
  actual: string | null;
  origin: 'source' | 'landed' | null;
  status: RowStatus;
  /**
   * 同名候选条目。浏览器的 File 只有 basename、没有目录，而清单里的路径带目录
   * （/figures/main/…、/data/gland_masks/…）；且 gland 与 eyelid 掩膜**同 basename**
   * （不同目录、不同哈希）。所以按 basename 找到候选集合后，要用「算出来的哈希命中哪一个」来定。
   */
  candidates?: readonly ManifestEntry[];
}

type Phase = 'idle' | 'hashing' | 'done' | 'error';

function preview(hash: string | null): string {
  if (hash === null) {
    return '—';
  }

  return hash.length <= HASH_PREVIEW_LENGTH ? hash : `${hash.slice(0, HASH_PREVIEW_LENGTH)}…`;
}

function toHex(digest: ArrayBuffer): string {
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

function fill(template: string, values: Record<string, number>): string {
  return Object.entries(values).reduce(
    (text, [key, value]) => text.replace(`{${key}}`, String(value)),
    template,
  );
}

/** 主线程兜底：Worker 起不来时功能不能挂。 */
async function digestInMainThread(buffer: ArrayBuffer): Promise<string> {
  return toHex(await crypto.subtle.digest('SHA-256', buffer));
}

export function HashVerifier({ entries, labels }: HashVerifierProps): ReactNode {
  const [phase, setPhase] = useState<Phase>('idle');
  const [rows, setRows] = useState<Row[]>([]);
  const [dragging, setDragging] = useState(false);
  const [sampleError, setSampleError] = useState(false);
  const workerRef = useRef<Worker | null>(null);
  const workerBrokenRef = useRef(false);
  /** 结果摘要：校验完成后把焦点送到这里，而不是让焦点留在「看起来被禁用」的控件上或掉到 body。 */
  const summaryRef = useRef<HTMLDivElement | null>(null);
  /** 启动校验时的焦点元素：完成时据此判断焦点是否仍停在触发控件上。 */
  const runOriginRef = useRef<Element | null>(null);
  const rememberRunOrigin = useCallback((): void => {
    runOriginRef.current = document.activeElement;
  }, []);

  useEffect(
    () => () => {
      workerRef.current?.terminate();
      workerRef.current = null;
    },
    [],
  );

  useEffect(() => {
    if (phase !== 'done') {
      return;
    }

    /*
     * 校验中不再用原生 disabled（那会把焦点丢到 body）。正常路径焦点会留在触发控件上，
     * 浏览器/文件选择器仍可能把焦点落到 body。两种情况下都把焦点送到结果摘要：
     * 读屏用户直接落在结果上，下一次 Tab 从结果之后继续，而不是「焦点没了」。
     * 如果用户已经主动把焦点移到别处（例如 Tab 到了「清空」），不抢焦点。
     */
    const active = document.activeElement;
    const origin = runOriginRef.current;
    const focusLost = active === null || active === document.body;
    const stillOnTrigger = origin !== null && active === origin;
    if (focusLost || stillOnTrigger) {
      summaryRef.current?.focus();
    }
    runOriginRef.current = null;
  }, [phase]);

  const ensureWorker = useCallback((): Worker | null => {
    if (workerBrokenRef.current) {
      return null;
    }
    if (workerRef.current !== null) {
      return workerRef.current;
    }

    try {
      const created = new Worker(new URL('./hash-worker.ts', import.meta.url), { type: 'module' });
      created.addEventListener('error', () => {
        // Worker 加载成功但运行出错：标记失效并让本次及后续回退主线程。
        workerBrokenRef.current = true;
        workerRef.current?.terminate();
        workerRef.current = null;
      });
      workerRef.current = created;

      return created;
    } catch {
      workerBrokenRef.current = true;

      return null;
    }
  }, []);

  const hashBuffer = useCallback(
    async (buffer: ArrayBuffer): Promise<string | null> => {
      if (buffer.byteLength > MAX_BYTES) {
        return null;
      }

      const worker = ensureWorker();
      if (worker === null) {
        return digestInMainThread(buffer);
      }

      const id = Date.now() + Math.floor(Math.random() * 1000);

      return new Promise<string | null>((resolve) => {
        const onMessage = (event: MessageEvent<{ id: number; sha256?: string; error?: string }>): void => {
          if (event.data.id !== id) {
            return;
          }
          worker.removeEventListener('message', onMessage);
          resolve(event.data.error === undefined ? (event.data.sha256 ?? null) : null);
        };

        worker.addEventListener('message', onMessage);
        worker.postMessage({ id, buffer }, [buffer]);
      });
    },
    [ensureWorker],
  );

  const runFiles = useCallback(
    async (files: File[]): Promise<void> => {
      if (files.length === 0) {
        return;
      }

      const byPath = new Map(entries.map((entry) => [entry.path, entry]));
      // 真实站内素材在清单里的 path 带目录（/figures/main/…），而拖进来的 File 只有 basename。
      // 只按 /name 查会全部 miss —— 实测拖 fig01_four_reversals.png 会被判「清单里没有」。
      const byName = new Map<string, ManifestEntry[]>();
      for (const entry of entries) {
        const base = entry.path.split('/').pop();
        if (base === undefined || base.length === 0) {
          continue;
        }
        const list = byName.get(base) ?? [];
        list.push(entry);
        byName.set(base, list);
      }

      const initial: Row[] = files.map((file) => {
        const direct = byPath.get(`/${file.name}`) ?? byPath.get(file.name) ?? null;
        // 没有全路径命中时按 basename 找候选（gland 与 eyelid 掩膜同 basename、不同目录不同哈希，
        // 所以留候选集合，等算完哈希再决定命中哪一条）。
        const candidates = direct === null ? (byName.get(file.name) ?? []) : [direct];
        const first = candidates[0];

        return {
          name: file.name,
          expected: first?.sha256 ?? null,
          actual: null,
          origin: first?.origin ?? null,
          status: 'pending',
          candidates,
        };
      });

      setRows(initial);
      setPhase('hashing');
      setSampleError(false);

      const next = [...initial];

      for (let index = 0; index < files.length; index += 1) {
        const file = files[index];
        const row = next[index];
        if (file === undefined || row === undefined) {
          continue;
        }

        row.status = 'hashing';
        setRows([...next]);

        const digest = await hashBuffer(await file.arrayBuffer());
        row.actual = digest;
        const candidates = row.candidates ?? [];
        const hit = digest === null ? undefined : candidates.find((candidate) => candidate.sha256 === digest);
        if (digest === null) {
          row.status = 'too-large';
        } else if (hit !== undefined) {
          // 命中：把展示用的清单值/来源对齐到真正匹配的那一条（同名多条目时很关键）。
          row.expected = hit.sha256;
          row.origin = hit.origin;
          row.status = 'pass';
        } else {
          row.status = candidates.length === 0 ? 'unknown' : 'fail';
        }
        setRows([...next]);
      }

      setPhase('done');
    },
    [entries, hashBuffer],
  );

  const runSample = useCallback(async (): Promise<void> => {
    const sample = entries.slice(0, SAMPLE_SIZE);
    if (sample.length === 0) {
      setSampleError(true);
      return;
    }

    setSampleError(false);
    const initial: Row[] = sample.map((entry) => ({
      name: entry.path,
      expected: entry.sha256,
      actual: null,
      origin: entry.origin,
      status: 'pending',
    }));
    setRows(initial);
    setPhase('hashing');

    const next = [...initial];

    for (let index = 0; index < sample.length; index += 1) {
      const entry = sample[index];
      const row = next[index];
      if (entry === undefined || row === undefined) {
        continue;
      }

      row.status = 'hashing';
      setRows([...next]);

      try {
        const response = await fetch(entry.path);
        if (!response.ok) {
          throw new Error(`fetch failed: ${String(response.status)}`);
        }
        const digest = await hashBuffer(await response.arrayBuffer());
        row.actual = digest;
        row.status = digest === null ? 'too-large' : digest === entry.sha256 ? 'pass' : 'fail';
      } catch {
        row.status = 'unreadable';
        setSampleError(true);
      }

      setRows([...next]);
    }

    setPhase('done');
  }, [entries, hashBuffer]);

  const handleFiles = useCallback(
    (list: FileList | null): void => {
      // 校验进行中不接受新文件：并发跑两批会让清单行互相覆盖。
      if (list === null || phase === 'hashing') {
        return;
      }
      rememberRunOrigin();
      void runFiles(Array.from(list));
    },
    [phase, rememberRunOrigin, runFiles],
  );

  const handleDrop = useCallback(
    (event: DragEvent<HTMLDivElement>): void => {
      event.preventDefault();
      setDragging(false);
      handleFiles(event.dataTransfer.files);
    },
    [handleFiles],
  );

  const handleChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>): void => {
      handleFiles(event.currentTarget.files);
      // 清空 value：同一个文件再选一次也要能触发 change。
      event.currentTarget.value = '';
    },
    [handleFiles],
  );

  const handleReset = useCallback((): void => {
    // 校验中不接受清空：runFiles / runSample 的循环还在跑，清掉后会被下一轮写回。
    if (phase === 'hashing') {
      return;
    }
    setRows([]);
    setPhase('idle');
    setSampleError(false);
    /*
     * 「清空」按钮会随 rows 清空而卸载；在同一次点击里先把焦点交给始终存在的示例按钮，
     * 否则按钮消失后焦点会掉到 body。先聚焦、再等 React 重渲染，按钮不会丢焦点。
     */
    document.getElementById(SAMPLE_BUTTON_ID)?.focus();
  }, [phase]);

  const allPass = phase === 'done' && rows.length > 0 && rows.every((row) => row.status === 'pass');

  /**
   * 结果摘要：屏幕阅读器在结果变化时得到一句可以直接理解的话，
   * 而不是逐行图标变化。数量全部从 rows 里数出来，没有写死的数字。
   */
  const summary = useMemo((): string => {
    if (phase !== 'done' || rows.length === 0) {
      return '';
    }

    const pass = rows.filter((row) => row.status === 'pass').length;
    const fail = rows.filter((row) => row.status === 'fail').length;
    const unknown = rows.filter((row) => row.status === 'unknown').length;
    const tooLarge = rows.filter((row) => row.status === 'too-large').length;
    const unreadable = rows.filter((row) => row.status === 'unreadable').length;

    let text = fill(labels.summaryTemplate, { total: rows.length, pass, fail });

    if (unknown > 0) {
      text += fill(labels.summaryUnknown, { count: unknown });
    }
    if (tooLarge > 0) {
      text += fill(labels.summaryTooLarge, { count: tooLarge });
    }
    if (unreadable > 0) {
      text += fill(labels.summaryUnreadable, { count: unreadable });
    }

    return text;
  }, [labels, phase, rows]);

  const pendingCount = rows.filter((row) => row.status === 'pending' || row.status === 'hashing').length;

  return (
    <div className="flex flex-col gap-6">
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => {
          setDragging(false);
        }}
        onDrop={handleDrop}
        aria-busy={phase === 'hashing' || undefined}
        className={cn(
          'surface-card relative flex flex-col items-center gap-4 border-2 border-dashed p-8 text-center transition-colors duration-base sm:p-10',
          dragging ? 'border-brand bg-brand-soft' : 'border-line',
        )}
      >
        <Upload aria-hidden="true" className="size-8 text-fg-subtle" />
        <div className="flex flex-col gap-1">
          <p className="text-base font-medium text-fg">{labels.drop}</p>
          <p id={DROP_HINT_ID} className="text-sm text-fg-muted">
            {labels.dropHint}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          {/*
            文件输入的可见 label：键盘 Tab 会落在 input 上（sr-only 但仍可聚焦），
            回车/空格由浏览器原生打开文件选择器；:has(:focus-visible) 让焦点环长在 label 上。
          */}
          <label
            htmlFor={FILE_INPUT_ID}
            className={cn(
              buttonVariants({ variant: 'primary', size: 'md' }),
              'cursor-pointer',
              'has-[:focus-visible]:[outline:2px_solid_var(--brand)] has-[:focus-visible]:[outline-offset:2px]',
              // 校验中不用原生 disabled（焦点会掉到 body）：aria-disabled 保留可聚焦语义，
              // 视觉与指针拦截在这里按状态给；键盘触发选择器由 input 的 onClick 守卫拦住。
              phase === 'hashing' && 'pointer-events-none opacity-50',
            )}
          >
            <input
              id={FILE_INPUT_ID}
              type="file"
              multiple
              onChange={handleChange}
              onClick={(event) => {
                if (phase === 'hashing') {
                  event.preventDefault();
                }
              }}
              aria-disabled={phase === 'hashing' || undefined}
              aria-busy={phase === 'hashing' || undefined}
              aria-describedby={DROP_HINT_ID}
              className="sr-only"
            />
            {labels.chooseFile}
          </label>

          <Button
            id={SAMPLE_BUTTON_ID}
            type="button"
            variant="secondary"
            aria-disabled={phase === 'hashing' || undefined}
            aria-busy={phase === 'hashing' || undefined}
            onClick={() => {
              // aria-disabled 只拦指针（pointer-events-none）；回车/空格仍会触发 click，这里再守一道。
              if (phase === 'hashing') {
                return;
              }
              rememberRunOrigin();
              void runSample();
            }}
          >
            {labels.sample}
          </Button>

          {rows.length > 0 ? (
            <Button
              type="button"
              variant="ghost"
              aria-disabled={phase === 'hashing' || undefined}
              onClick={handleReset}
            >
              {labels.reset}
            </Button>
          ) : null}
        </div>

        <p className="font-mono text-xs text-fg-subtle">{labels.privacy}</p>
      </div>

      {/*
        结果摘要的 live region 常驻在 DOM 里：条件渲染的 live region 在部分读屏器里不会被播报。
        视觉上它就是结果条，没有额外装饰；tabIndex=-1 让它可被程序化聚焦（校验完成后落焦于此）。
      */}
      <div
        ref={summaryRef}
        role="status"
        aria-live="polite"
        aria-atomic="true"
        tabIndex={-1}
        className="min-h-6 rounded-sm"
      >
        {summary.length > 0 ? (
          <p className="flex flex-wrap items-center gap-2 text-sm text-fg">
            <Stamp label={labels.done} tone={allPass ? 'pass' : 'neutral'} />
            <span>{summary}</span>
            {allPass ? <Stamp label={labels.allPass} tone="pass" /> : null}
          </p>
        ) : phase === 'hashing' ? (
          <p className="flex items-center gap-2 text-sm text-fg-muted">
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
            {labels.checking}
            {pendingCount > 0 ? <span className="label-num text-fg-subtle">{pendingCount}</span> : null}
          </p>
        ) : null}
      </div>

      {sampleError ? (
        <p role="status" className="text-sm text-danger">
          {labels.sampleFailed}
        </p>
      ) : null}

      {rows.length === 0 ? (
        <p className="text-sm text-fg-muted">{labels.noFile}</p>
      ) : (
        <Card className="relative overflow-hidden">
          <CardContent className="flex flex-col gap-4 pt-5">
            <span className="eyebrow text-fg-subtle">{labels.manifest}</span>

            <ul className="flex flex-col divide-y divide-line">
              {rows.map((row, index) => (
                <motion.li
                  key={`${row.name}-${String(index)}`}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, ease: EASE, delay: index * 0.06 }}
                  className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="flex items-center gap-2">
                      <FileCheck aria-hidden="true" className="size-4 shrink-0 text-fg-subtle" />
                      <span className="truncate font-mono text-sm text-fg">{row.name}</span>
                      {row.origin === null ? null : (
                        <Badge variant="outline">
                          {row.origin === 'source' ? labels.originSource : labels.originLanded}
                        </Badge>
                      )}
                    </span>
                    <span className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs text-fg-subtle">
                      <span>
                        {labels.expected}: {preview(row.expected)}
                      </span>
                      <span>
                        {labels.actual}: {preview(row.actual)}
                      </span>
                    </span>
                  </span>

                  {/* 状态一律有文字：图标只是辅助，不是唯一的信号源。 */}
                  <span className="flex shrink-0 items-center gap-2">
                    <span className="sr-only">{labels.statusLabel}</span>
                    <AnimatePresence mode="wait" initial={false}>
                      {row.status === 'pass' ? (
                        <motion.span
                          key="pass"
                          initial={{ opacity: 0, scale: 0.7 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.7 }}
                        >
                          <Stamp label={labels.pass} tone="pass" />
                        </motion.span>
                      ) : row.status === 'fail' ? (
                        <motion.span
                          key="fail"
                          initial={{ opacity: 0, scale: 0.7 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.7 }}
                        >
                          <Stamp label={labels.fail} tone="fail" />
                        </motion.span>
                      ) : row.status === 'unknown' ? (
                        <motion.span
                          key="unknown"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                        >
                          <Stamp label={labels.mismatch} tone="neutral" />
                        </motion.span>
                      ) : row.status === 'too-large' ? (
                        <motion.span
                          key="large"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          className="text-sm text-warn"
                        >
                          {labels.tooLarge}
                        </motion.span>
                      ) : row.status === 'unreadable' ? (
                        <motion.span
                          key="unreadable"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          className="text-sm text-warn"
                        >
                          {labels.fetchFailed}
                        </motion.span>
                      ) : (
                        <motion.span
                          key="pending"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          className="flex items-center gap-2 text-sm text-fg-muted"
                        >
                          <LoaderCircle aria-hidden="true" className="size-4 animate-spin text-fg-subtle" />
                          {labels.checking}
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </span>
                </motion.li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
HashVerifier.displayName = 'HashVerifier';
