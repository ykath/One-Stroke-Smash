import { useState } from 'react';
import type { GameSettings } from '../game/storage';
import { triggerHaptic } from '../platform/ios';

type Props = {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onResetSave: () => void;
  onClose: () => void;
};

function ToggleRow({
  label,
  sub,
  checked,
  onToggle,
}: {
  label: string;
  sub: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <div>
        <div className="text-[15px] font-semibold text-ink">{label}</div>
        <div className="text-xs text-stone-500">{sub}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => {
          triggerHaptic('selection');
          onToggle();
        }}
        className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${
          checked ? 'bg-moss' : 'bg-stone-300'
        }`}
      >
        <span
          className={`absolute top-1 left-1 h-6 w-6 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-6' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}

export function SettingsModal({ settings, onChange, onResetSave, onClose }: Props) {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1e1b18]/40 px-5 backdrop-blur-[3px]">
      <div
        role="dialog"
        aria-label="游戏设置"
        className="w-full max-w-sm rounded-3xl bg-paper px-6 py-6 shadow-2xl border border-[#dfd5c7]"
      >
        <div className="flex items-center justify-between border-b border-stone-200/80 pb-3">
          <div>
            <div className="text-[10px] font-semibold tracking-[0.22em] text-stone-400">SETTINGS</div>
            <h2 className="font-serif text-xl font-bold text-ink">文房偏好</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-white/80 text-stone-600 shadow-sm active:scale-95"
            aria-label="关闭设置"
          >
            ✕
          </button>
        </div>

        <div className="divide-y divide-stone-200/70 py-1">
          <ToggleRow
            label="拟音音效"
            sub="落笔摩擦、木石碰撞、琉璃碎裂与爆竹声"
            checked={settings.sfx}
            onToggle={() => onChange({ ...settings, sfx: !settings.sfx })}
          />
          <ToggleRow
            label="五声雅乐"
            sub="舒缓东方五声音阶氛围背景音"
            checked={settings.bgm}
            onToggle={() => onChange({ ...settings, bgm: !settings.bgm })}
          />
          <ToggleRow
            label="触觉反馈"
            sub="iOS Taptic Engine 撞击与过关震动"
            checked={settings.haptics}
            onToggle={() => onChange({ ...settings, haptics: !settings.haptics })}
          />
          <ToggleRow
            label="减少动态效果"
            sub="关闭震屏、顿帧与强闪光，画面更柔和"
            checked={settings.reducedMotion}
            onToggle={() => onChange({ ...settings, reducedMotion: !settings.reducedMotion })}
          />
        </div>

        <div className="mt-4 border-t border-stone-200/80 pt-4">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="min-h-[44px] w-full rounded-2xl border border-stone-300/80 bg-white/60 text-sm font-semibold text-stone-600 transition active:scale-[0.98]"
            >
              重置全部关卡进度
            </button>
          ) : (
            <div className="rounded-2xl bg-cinnabar/10 p-3 text-center">
              <div className="text-xs font-semibold text-cinnabar">确认清空全部 20 关星数与纪录？</div>
              <div className="mt-2.5 flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="min-h-[44px] flex-1 rounded-xl bg-white text-sm font-semibold text-ink shadow-sm"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('warning');
                    onResetSave();
                    setConfirmReset(false);
                    onClose();
                  }}
                  className="min-h-[44px] flex-1 rounded-xl bg-cinnabar text-sm font-semibold text-white shadow-sm"
                >
                  确认清空
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
