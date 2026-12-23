import React, { useRef, useState } from 'react';
import { Upload, X, CheckCircle2, AlertCircle, RotateCcw } from 'lucide-react';
import { detectImportedJsonKind, type ImportedJsonResult } from '../utils/activityAnalytics';

interface ImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportPayload: (result: Exclude<ImportedJsonResult, { kind: 'unknown' }>, filename: string) => void;
  onResetToSample: () => void;
  importedSources: string[];
}

const KIND_LABELS: Record<'weekly' | 'dual' | 'mac' | 'route', string> = {
  weekly: '多日总览 (weekly_overview.json)',
  dual: '双机与健康日报 (dual_fused_*.json)',
  mac: 'Mac 融合报告 (mac_fused_*.json)',
  route: '运动轨迹样本 (route_*.json)',
};

export const ImportModal: React.FC<ImportModalProps> = ({
  isOpen,
  onClose,
  onImportPayload,
  onResetToSample,
  importedSources,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [messages, setMessages] = useState<{ type: 'ok' | 'error'; text: string }[]>([]);

  if (!isOpen) return null;

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const nextMessages: { type: 'ok' | 'error'; text: string }[] = [];

    for (const file of Array.from(fileList)) {
      try {
        const text = await file.text();
        const parsed: unknown = JSON.parse(text);
        const result = detectImportedJsonKind(parsed);
        if (result.kind === 'unknown') {
          nextMessages.push({
            type: 'error',
            text: `${file.name}：${result.error}`,
          });
          continue;
        }
        onImportPayload(result, file.name);
        nextMessages.push({
          type: 'ok',
          text: `${file.name} → 已载入「${KIND_LABELS[result.kind]}」`,
        });
      } catch {
        nextMessages.push({
          type: 'error',
          text: `${file.name}：JSON 解析失败，请检查文件完整性。`,
        });
      }
    }
    setMessages((prev) => [...nextMessages, ...prev].slice(0, 8));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/25 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-[28px] bg-white/95 backdrop-blur-xl border border-white shadow-[0_24px_64px_-12px_rgba(24,24,27,0.22)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-5 border-b border-zinc-100">
          <div>
            <h2 id="import-modal-title" className="text-[16px] font-semibold text-zinc-900">
              导入本地活动 JSON 数据
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              纯浏览器本地解析，自动识别 4 类数据契约并即时刷新全站图表
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭导入窗口"
            className="p-2 rounded-full text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              void handleFiles(e.dataTransfer.files);
            }}
            onClick={() => inputRef.current?.click()}
            className={`rounded-[22px] border-2 border-dashed p-8 text-center cursor-pointer transition-all ${
              dragging
                ? 'border-sky-400 bg-sky-50/70'
                : 'border-zinc-200 bg-[#F9F8F5] hover:border-zinc-400 hover:bg-white'
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".json,application/json"
              multiple
              className="hidden"
              onChange={(e) => {
                void handleFiles(e.target.files);
                e.target.value = '';
              }}
            />
            <div className="h-11 w-11 mx-auto rounded-2xl bg-zinc-900 text-white flex items-center justify-center mb-3 shadow-md">
              <Upload className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="text-sm font-medium text-zinc-900">
              拖拽 JSON 文件到此处，或点击选择文件
            </p>
            <p className="text-xs text-zinc-500 mt-1 font-mono">
              weekly_overview · dual_fused · mac_fused · route
            </p>
          </div>

          {messages.length > 0 && (
            <div className="space-y-1.5 max-h-36 overflow-y-auto pt-1">
              {messages.map((m, idx) => (
                <div
                  key={`${m.text}-${idx}`}
                  className={`flex items-start gap-2 text-xs px-3 py-2 rounded-xl ${
                    m.type === 'ok'
                      ? 'bg-emerald-50 text-emerald-800'
                      : 'bg-rose-50 text-rose-700'
                  }`}
                >
                  {m.type === 'ok' ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                  ) : (
                    <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                  )}
                  <span>{m.text}</span>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between pt-3 border-t border-zinc-100 text-xs">
            <span className="text-zinc-500">
              {importedSources.length > 0
                ? `已载入 ${importedSources.length} 份自定义文件`
                : '当前展示内置脱敏样本数据'}
            </span>
            <button
              type="button"
              onClick={() => {
                onResetToSample();
                setMessages([{ type: 'ok', text: '已恢复内置脱敏样本数据。' }]);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-zinc-100 text-zinc-800 hover:bg-zinc-200 transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>恢复默认样本</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
