// 定时信息ING 2.0 · QQ 设置页（展示账号 / 群聊多选 / 模板展示与编辑 / 多发送组定时）
(function () {
  'use strict';
  if (window.__tiiSettingsUiMounted_v1p1final) return;
  window.__tiiSettingsUiMounted_v1p1final = true;
  if (location.hash.indexOf('#/setting') !== 0) return;
  if (!window.timedInfoIng && !window.timedInfoIngV1p1 && !window.timedInfoIngV6 && !window.timedInfoIngV5 && !window.timedInfoIngStable && !window.timedInfoIngV3) return;
  // Prefer the stable final handle: older in-memory development runtimes may overwrite generic window.timedInfoIng.
  const api = new Proxy({}, { get(_target, prop) { return (...args) => { const inst = window.timedInfoIngV1p1 || window.timedInfoIngV6 || window.timedInfoIngV5 || window.timedInfoIngStable || window.timedInfoIngV3 || window.timedInfoIng; if (!inst || typeof inst[prop] !== 'function') return Promise.reject(new Error('定时信息ING 接口尚未就绪')); return inst[prop](...args); }; } });
  const WEEKDAYS = ['', '周一', '周二', '周三', '周四', '周五', '周六', '周日'];
  const MODES = [{ id: 'once', label: '单次' }, { id: 'daily', label: '每天' }, { id: 'weekdays', label: '工作日' }, { id: 'weekly', label: '每周' }, { id: 'interval', label: '间隔' }];
  const CLOCK_SVG = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
  const NAV_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';

  const CSS = `
.tii-view{box-sizing:border-box;display:none;width:100%;height:100%;overflow-y:auto;overflow-x:hidden;padding:0;color-scheme:light dark}
.tii-view.tii-active{display:block}
.tii-view,.tii-root{--tii-text:#172033;--tii-muted:#66728a;--tii-faint:#99a3b6;--tii-card:#fff;--tii-soft:#f4f6fb;--tii-soft2:#eef2fa;--tii-border:#e2e7f1;--tii-accent:#4f6bf6;--tii-accent2:#7b5cf0;--tii-accent-soft:#eef1ff;--tii-ok:#15965b;--tii-ok-soft:#e9f9f1;--tii-warn:#b87507;--tii-warn-soft:#fff6e5;--tii-err:#d84249;--tii-err-soft:#ffeff0;--tii-shadow:0 10px 34px rgba(31,44,86,.075);box-sizing:border-box;max-width:980px;margin:0 auto;padding:16px 26px 44px;font-family:"Segoe UI","Microsoft YaHei UI","Microsoft YaHei",sans-serif;font-size:13px;line-height:1.55;color:var(--tii-text)}
.tii-view,.tii-view *{box-sizing:border-box}
@media (prefers-color-scheme:dark){.tii-view,.tii-root{--tii-text:#eef2ff;--tii-muted:#a2adc4;--tii-faint:#74809a;--tii-card:#1b2130;--tii-soft:#222a3b;--tii-soft2:#283247;--tii-border:#303b51;--tii-accent:#8ba0ff;--tii-accent2:#a68cff;--tii-accent-soft:#252f52;--tii-ok:#53d58f;--tii-ok-soft:#193b2d;--tii-warn:#f0b758;--tii-warn-soft:#3b3020;--tii-err:#ff8a90;--tii-err-soft:#44242b;--tii-shadow:0 12px 36px rgba(0,0,0,.28)}}
.tii-root *{box-sizing:border-box}.tii-root button,.tii-root input,.tii-root select,.tii-root textarea{font:inherit}.tii-root button{cursor:pointer}.tii-root button:disabled{cursor:default;opacity:.5}.tii-root [hidden]{display:none!important}
.tii-hero{position:relative;overflow:hidden;display:flex;align-items:center;gap:14px;padding:15px 20px;margin:2px 0 12px;border-radius:22px;background:radial-gradient(110% 150% at 0% 0%,rgba(255,255,255,.20),transparent 55%),linear-gradient(125deg,#4657e8 0%,#5c5bf0 40%,#1d9edd 100%);color:#fff;box-shadow:0 16px 38px rgba(74,89,239,.25)}
.tii-hero::after{content:"";position:absolute;right:-70px;top:-110px;width:260px;height:260px;border-radius:50%;background:rgba(255,255,255,.1);box-shadow:-110px 170px 0 -30px rgba(255,255,255,.07);pointer-events:none}
.tii-hero-avatar{position:relative;z-index:1;flex:0 0 auto;width:58px;height:58px;border-radius:50%;object-fit:cover;background:rgba(255,255,255,.2);border:2px solid rgba(255,255,255,.65);box-shadow:0 4px 14px rgba(13,22,70,.24)}
.tii-hero-main{position:relative;z-index:1;min-width:0;flex:1}.tii-hero-kicker{font-size:11px;letter-spacing:.1em;font-weight:650;color:rgba(255,255,255,.76);text-transform:uppercase}
.tii-hero-name{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;margin:1px 0 1px;font-size:22px;line-height:1.3;font-weight:720;letter-spacing:.2px}
.tii-hero-name small{font-size:11px;font-weight:600;opacity:.85;padding:2px 8px;border-radius:999px;background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.16)}
.tii-hero-sub{font-size:12.5px;line-height:1.65;color:rgba(255,255,255,.88)}.tii-hero-sub b{font-weight:650;color:#fff}
.tii-global-box{position:relative;z-index:1;flex:0 0 auto;display:flex;align-items:center;gap:10px;padding:8px 10px 8px 13px;border-radius:15px;background:rgba(15,23,60,.23);border:1px solid rgba(255,255,255,.18)}
.tii-global-copy{text-align:right;line-height:1.4}.tii-global-title{font-size:12px;font-weight:650}.tii-global-desc{font-size:10.5px;color:rgba(255,255,255,.73);margin-top:1px}
.tii-big-switch{position:relative;flex:0 0 auto;width:48px;height:27px;padding:0;border:0;border-radius:999px;background:rgba(255,255,255,.25);transition:background .2s}
.tii-big-switch::after{content:"";position:absolute;left:3px;top:3px;width:21px;height:21px;border-radius:50%;background:#fff;box-shadow:0 1px 4px rgba(0,0,0,.28);transition:transform .22s cubic-bezier(.25,1.3,.5,1)}
.tii-big-switch.is-on{background:#52d894}.tii-big-switch.is-on::after{transform:translateX(21px)}
.tii-global-note{display:flex;align-items:flex-start;gap:8px;padding:8px 12px;margin:0 0 12px;border-radius:11px;background:var(--tii-soft);color:var(--tii-muted);font-size:11.5px;line-height:1.65;border:1px solid var(--tii-border)}
.tii-global-note.is-warn{background:var(--tii-warn-soft);color:var(--tii-warn);border-color:transparent}.tii-global-note.is-ok{background:var(--tii-ok-soft);color:var(--tii-ok);border-color:transparent}
.tii-card{background:var(--tii-card);border:1px solid var(--tii-border);border-radius:19px;padding:19px 21px 20px;margin:0 0 13px;box-shadow:var(--tii-shadow)}
.tii-section-head{display:flex;align-items:flex-start;gap:11px;margin:0 0 13px}.tii-step{flex:0 0 auto;display:grid;place-items:center;width:27px;height:27px;margin-top:1px;border-radius:9px;background:var(--tii-accent-soft);color:var(--tii-accent);font-size:12px;font-weight:700}
.tii-section-title{flex:1;min-width:0}.tii-section-title h2{margin:0;font-size:15px;line-height:1.4;font-weight:680;letter-spacing:.2px}.tii-section-title p{margin:3px 0 0;color:var(--tii-muted);font-size:12px;line-height:1.6}
.tii-main-tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;padding:5px;margin:0 0 12px;border-radius:17px;border:1px solid var(--tii-border);background:var(--tii-soft)}
.tii-main-tab{display:flex;align-items:center;justify-content:center;min-width:0;min-height:42px;padding:8px 10px;border:1px solid transparent;border-radius:12px;background:transparent;color:var(--tii-muted);font-size:14px;font-weight:680;letter-spacing:.1px;white-space:nowrap;transition:background .16s,color .16s,border-color .16s}
.tii-main-tab:hover{color:var(--tii-text);background:color-mix(in srgb,var(--tii-card) 62%,transparent)}
.tii-main-tab[aria-selected="true"]{color:var(--tii-accent);background:color-mix(in srgb,var(--tii-accent) 13%,var(--tii-card));border-color:color-mix(in srgb,var(--tii-accent) 34%,var(--tii-border));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--tii-accent) 8%,transparent)}
.tii-main-tab:focus-visible{outline:2px solid var(--tii-accent);outline-offset:1px}
.tii-main-pane{margin-bottom:13px}
.tii-pill{display:inline-flex;align-items:center;gap:5px;padding:2px 9px;border-radius:999px;background:var(--tii-soft);color:var(--tii-muted);font-size:11px;white-space:nowrap;border:1px solid var(--tii-border)}.tii-pill.is-ok{background:var(--tii-ok-soft);color:var(--tii-ok);border-color:transparent}.tii-pill.is-warn{background:var(--tii-warn-soft);color:var(--tii-warn);border-color:transparent}.tii-pill.is-err{background:var(--tii-err-soft);color:var(--tii-err);border-color:transparent}
.tii-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:32px;padding:5px 13px;border-radius:9px;border:1px solid var(--tii-border);background:var(--tii-soft);color:var(--tii-text);font-size:12.5px;font-weight:600;line-height:1.2;white-space:nowrap;transition:filter .15s,transform .1s,background .15s,border-color .15s;user-select:none}.tii-btn:hover:not(:disabled){background:var(--tii-soft2);border-color:color-mix(in srgb,var(--tii-accent) 30%,var(--tii-border))}.tii-btn:active:not(:disabled){transform:scale(.98)}
.tii-btn-primary{color:#fff;border-color:transparent;background:linear-gradient(135deg,var(--tii-accent),var(--tii-accent2));box-shadow:0 6px 16px color-mix(in srgb,var(--tii-accent) 25%,transparent)}.tii-btn-primary:hover:not(:disabled){background:linear-gradient(135deg,var(--tii-accent),var(--tii-accent2));filter:brightness(1.06)}
.tii-btn-danger{color:var(--tii-err);border-color:color-mix(in srgb,var(--tii-err) 30%,var(--tii-border));background:var(--tii-err-soft)}
.tii-btn-sm{min-height:27px;padding:4px 10px;font-size:11.5px;border-radius:8px}.tii-btn-ghost{background:transparent}.tii-btn-soft{color:var(--tii-accent);border-color:transparent;background:var(--tii-accent-soft)}
.tii-root button:focus-visible,.tii-root textarea:focus-visible,.tii-root input:focus-visible{outline:2px solid var(--tii-accent);outline-offset:2px}
.tii-label{display:block;font-size:12px;font-weight:600;color:var(--tii-text);margin:0 0 6px}.tii-help{margin:5px 0 0;color:var(--tii-muted);font-size:11.5px;line-height:1.65}
.tii-input{width:100%;height:35px;padding:6px 10px;border-radius:9px;border:1px solid var(--tii-border);background:var(--tii-soft);color:var(--tii-text);outline:none;color-scheme:light dark}.tii-input:focus{border-color:var(--tii-accent);background:var(--tii-card);box-shadow:0 0 0 3px color-mix(in srgb,var(--tii-accent) 14%,transparent)}.tii-input::placeholder{color:var(--tii-faint)}
.tii-inline{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.tii-grow{flex:1;min-width:130px}
.tii-group-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin:0 0 10px}.tii-group-head p{margin:0;color:var(--tii-muted);font-size:12px;line-height:1.65}
.tii-selected{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:8px}.tii-selected-empty{display:flex;align-items:center;gap:10px;padding:14px;border-radius:12px;border:1px dashed var(--tii-border);color:var(--tii-muted);font-size:12px;background:var(--tii-soft)}
.tii-selected-chip{display:flex;align-items:center;gap:8px;min-width:0;padding:8px 9px;border-radius:12px;background:var(--tii-soft);border:1px solid var(--tii-border)}
.tii-selected-chip .tii-avatar-sm{flex:0 0 auto}.tii-chip-text{min-width:0;flex:1;line-height:1.45}.tii-chip-name{font-size:12px;font-weight:650;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.tii-chip-code{font-size:10.5px;color:var(--tii-muted);font-variant-numeric:tabular-nums}.tii-chip-x{flex:0 0 auto;width:22px;height:22px;border:0;border-radius:50%;background:transparent;color:var(--tii-faint);font-size:15px;line-height:1;display:grid;place-items:center}.tii-chip-x:hover{background:color-mix(in srgb,var(--tii-text) 8%,transparent);color:var(--tii-err)}
.tii-avatar-sm{width:32px;height:32px;border-radius:50%;object-fit:cover;background:var(--tii-soft2);color:var(--tii-accent);display:grid;place-items:center;font-size:12px;font-weight:700;overflow:hidden}
.tii-dirty-bar{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:10px 13px;margin:0 0 12px;border-radius:12px;border:1px solid var(--tii-border);background:var(--tii-card);box-shadow:var(--tii-shadow)}
.tii-dirty-text{font-size:12px;color:var(--tii-muted)}.tii-dirty-text.is-dirty{color:var(--tii-warn);font-weight:650}
.tii-template-tabs{display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin:0 0 12px;padding:4px;width:fit-content;border-radius:11px;border:1px solid var(--tii-border);background:var(--tii-soft)}
.tii-tab{border:0;background:transparent;color:var(--tii-muted);border-radius:8px;padding:5px 14px;min-height:29px;font-size:12px;font-weight:650}.tii-tab[aria-selected="true"]{color:var(--tii-accent);background:var(--tii-card);box-shadow:0 2px 7px rgba(29,42,78,.1)}
.tii-chat-preview{position:relative;border-radius:16px;border:1px solid var(--tii-border);background:linear-gradient(180deg,var(--tii-soft) 0%,var(--tii-soft2) 100%);padding:15px 15px 17px;min-height:150px}
.tii-chat-top{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin:0 0 8px;color:var(--tii-muted);font-size:11px}.tii-chat-top b{color:var(--tii-text);font-weight:650}
.tii-msg-row{display:flex;justify-content:flex-end;align-items:flex-start;gap:8px;margin:0 0 12px}.tii-msg-row:last-child{margin-bottom:0}
.tii-msg-avatar{flex:0 0 auto;width:34px;height:34px;border-radius:50%;object-fit:cover;background:#fff;border:1.5px solid rgba(255,255,255,.8);box-shadow:0 1px 4px rgba(29,42,78,.12);margin-top:1px}
.tii-msg-body{min-width:0;display:flex;flex-direction:column;align-items:flex-end;max-width:76%}
.tii-qq-bubble{background:#cfe6ff;color:#13243c;border-radius:16px 5px 16px 16px;padding:10px 13px;font-size:13px;line-height:1.7;white-space:pre-wrap;word-break:break-word;overflow-wrap:anywhere;box-shadow:0 2px 7px rgba(39,92,158,.08)}
@media (prefers-color-scheme:dark){.tii-qq-bubble{background:#2a5687;color:#f3f8ff}}
.tii-qq-image{display:block;max-width:min(100%,270px);max-height:300px;border-radius:13px;object-fit:contain;background:rgba(255,255,255,.72);box-shadow:0 3px 12px rgba(28,52,88,.13)}
.tii-qq-bubble .tii-qq-image{margin-top:8px;border-radius:10px;box-shadow:none;background:rgba(255,255,255,.55)}
.tii-qq-gallery{display:grid;width:306px;max-width:100%;gap:5px;justify-content:end}.tii-qq-gallery.cols-2{grid-template-columns:repeat(2,minmax(0,1fr))}.tii-qq-gallery.cols-3{grid-template-columns:repeat(3,minmax(0,1fr))}
.tii-qq-gallery img,.tii-qq-gallery .tii-gallery-missing{display:block;width:100%;aspect-ratio:1/1;max-height:210px;object-fit:cover;border-radius:11px;background:rgba(255,255,255,.72);box-shadow:0 3px 12px rgba(28,52,88,.13)}
.tii-qq-gallery .tii-gallery-missing{display:grid;place-items:center;text-align:center;color:var(--tii-faint);font-size:10.5px;padding:4px;border:1px dashed var(--tii-border);box-shadow:none}
.tii-qq-bubble .tii-qq-gallery{margin-top:8px}.tii-qq-bubble .tii-qq-gallery img,.tii-qq-bubble .tii-qq-gallery .tii-gallery-missing{border-radius:8px;box-shadow:none;background:rgba(255,255,255,.55)}
.tii-qq-bubble-text{white-space:pre-wrap;word-break:break-word;overflow-wrap:anywhere}
.tii-preview-placeholder{border:1px dashed var(--tii-border);border-radius:12px;color:var(--tii-faint);padding:24px 14px;text-align:center;font-size:12px;line-height:1.7}
.tii-edit-intro{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;flex-wrap:wrap;margin:0 0 11px}.tii-edit-intro p{margin:0;color:var(--tii-muted);font-size:11.5px;line-height:1.65}
.tii-tpl-card{border:1px solid var(--tii-border);border-radius:14px;background:var(--tii-soft);padding:12px 13px 13px;margin:0 0 10px}
.tii-tpl-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0 0 8px}.tii-tpl-index{display:grid;place-items:center;min-width:26px;height:24px;padding:0 8px;border-radius:8px;background:var(--tii-accent);color:#fff;font-size:11px;font-weight:700}.tii-tpl-type{font-size:10.5px;padding:1px 8px;border-radius:999px;background:var(--tii-card);border:1px solid var(--tii-border);color:var(--tii-muted)}.tii-tpl-head .tii-grow{flex:1}
.tii-textarea{display:block;width:100%;min-height:78px;resize:vertical;line-height:1.65;padding:8px 10px;border-radius:9px;border:1px solid var(--tii-border);background:var(--tii-card);color:var(--tii-text);outline:none;white-space:pre-wrap}
.tii-textarea:focus{border-color:var(--tii-accent);box-shadow:0 0 0 3px color-mix(in srgb,var(--tii-accent) 14%,transparent)}
.tii-tpl-image-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:9px}.tii-tpl-gallery{display:flex;flex-wrap:wrap;gap:8px;width:100%}.tii-edit-image{position:relative;flex:0 0 auto}.tii-edit-thumb{display:block;width:72px;height:72px;border-radius:10px;object-fit:cover;border:1px solid var(--tii-border);background:var(--tii-card)}.tii-thumb-x{position:absolute;right:-5px;top:-5px;width:20px;height:20px;border:2px solid var(--tii-soft);border-radius:50%;background:#1d2942;color:#fff;font-size:13px;line-height:1;display:grid;place-items:center;padding:0;box-shadow:0 1px 4px rgba(0,0,0,.22)}.tii-thumb-x:hover{background:var(--tii-err)}.tii-image-meta{flex:1;min-width:120px;font-size:11px;color:var(--tii-muted);line-height:1.55}
.tii-image-warning{flex:0 0 100%;color:var(--tii-err);font-size:11.5px;font-weight:650;line-height:1.55;margin-top:-2px}
.tii-add-tpl{margin-top:3px}
.tii-sg-card{border:1px solid var(--tii-border);border-radius:15px;background:var(--tii-soft);padding:13px 14px 14px;margin:0 0 12px}
.tii-sg-card.is-collapsed{padding-bottom:12px}.tii-sg-card.is-collapsed .tii-sg-head{margin-bottom:0;flex-wrap:nowrap}
.tii-sg-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0 0 10px}.tii-sg-head .tii-grow{flex:1 1 8px;min-width:0}.tii-sg-badge{flex:0 0 auto;display:grid;place-items:center;width:25px;height:25px;border-radius:8px;background:var(--tii-accent-soft);color:var(--tii-accent);font-size:11px;font-weight:700}.tii-sg-name{height:31px;width:150px;min-width:90px;font-size:12.5px;font-weight:650}
.tii-sg-summary{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--tii-muted);font-size:11px;padding:2px 8px;border-radius:999px;background:var(--tii-card);border:1px solid var(--tii-border)}
.tii-sg-collapse{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;gap:3px;min-height:27px;padding:4px 9px;border-radius:8px;border:1px solid var(--tii-border);background:var(--tii-card);color:var(--tii-muted);font-size:11px;font-weight:650;white-space:nowrap}
.tii-sg-collapse:hover{color:var(--tii-accent);border-color:color-mix(in srgb,var(--tii-accent) 35%,var(--tii-border))}.tii-sg-collapse .tii-chevron{display:inline-block;font-size:12px;line-height:1;transition:transform .16s}.tii-sg-collapse[aria-expanded="true"] .tii-chevron{transform:rotate(90deg)}
.tii-sg-body[hidden]{display:none!important}
.tii-sg-targets{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px}.tii-target{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--tii-border);border-radius:10px;background:var(--tii-card);padding:5px 8px 5px 6px;cursor:pointer;font-size:11.5px;line-height:1.4;user-select:none;max-width:100%}
.tii-root .tii-target input[type="checkbox"],.tii-root .tii-group-row input[type="checkbox"]{appearance:none!important;-webkit-appearance:none!important;position:relative;margin:0;width:17px;height:17px;flex:0 0 auto;display:inline-block;border:1.6px solid var(--tii-faint)!important;border-radius:5px!important;background:var(--tii-card)!important;cursor:pointer;transition:background .15s,border-color .15s;opacity:1!important}.tii-root .tii-target input[type="checkbox"]:checked,.tii-root .tii-group-row input[type="checkbox"]:checked{background:var(--tii-accent)!important;border-color:var(--tii-accent)!important}.tii-root .tii-target input[type="checkbox"]:checked::after,.tii-root .tii-group-row input[type="checkbox"]:checked::after{content:"";position:absolute;left:4.6px;top:1.5px;width:4.8px;height:8.5px;border:solid #fff;border-width:0 2px 2px 0;transform:rotate(45deg)}.tii-target .tii-avatar-sm{width:24px;height:24px;font-size:10px}.tii-target-text{min-width:0}.tii-target-name{font-weight:600;display:block;max-width:190px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.tii-target-code{font-size:10px;color:var(--tii-muted)}
.tii-target:has(input:checked){border-color:color-mix(in srgb,var(--tii-accent) 52%,var(--tii-border));background:var(--tii-accent-soft)}
.tii-sg-target-empty{font-size:11.5px;color:var(--tii-faint);padding:7px 9px;border:1px dashed var(--tii-border);border-radius:9px;margin:0 0 10px}
.tii-switch-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:8px 10px;border-radius:10px;border:1px solid var(--tii-border);background:var(--tii-card);margin:0 0 10px}.tii-switch-title{font-size:12px;font-weight:650}.tii-switch-desc{font-size:10.5px;color:var(--tii-muted);margin-top:1px}
.tii-switch{position:relative;flex:0 0 auto;width:39px;height:22px;padding:0;border:0;border-radius:999px;background:color-mix(in srgb,var(--tii-text) 17%,transparent);transition:background .2s}.tii-switch::after{content:"";position:absolute;left:3px;top:3px;width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 1px 4px rgba(0,0,0,.28);transition:transform .22s}.tii-switch[aria-checked="true"]{background:var(--tii-accent)}.tii-switch[aria-checked="true"]::after{transform:translateX(17px)}
.tii-mode-tabs{display:flex;gap:4px;flex-wrap:wrap;padding:3px;border-radius:10px;background:var(--tii-card);border:1px solid var(--tii-border);width:fit-content;max-width:100%;margin:0 0 10px}.tii-mode{border:0;background:transparent;color:var(--tii-muted);border-radius:7px;padding:4px 11px;min-height:26px;font-size:11.5px;font-weight:600}.tii-mode[aria-selected="true"]{color:var(--tii-accent);background:var(--tii-accent-soft)}
.tii-fields{display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap}.tii-field{min-width:130px;flex:1 1 160px}.tii-field-narrow{min-width:106px;flex:0 1 128px}.tii-field .tii-label{margin-bottom:4px;font-size:11px}
.tii-weekdays{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px;max-width:390px}.tii-day{border:1px solid var(--tii-border);background:var(--tii-card);color:var(--tii-muted);border-radius:8px;min-height:28px;font-size:11px;font-weight:600;padding:3px 1px}.tii-day[aria-pressed="true"]{color:#fff;background:var(--tii-accent);border-color:transparent}
.tii-interval-wrap{display:flex;align-items:center;gap:6px;color:var(--tii-muted);font-size:11.5px}.tii-interval-wrap .tii-input{width:105px}
.tii-sg-runtime{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:10px;padding:8px 10px;border-radius:10px;border:1px solid var(--tii-border);background:var(--tii-card)}.tii-sg-next{font-size:11.5px;font-weight:600;font-variant-numeric:tabular-nums;line-height:1.55}.tii-sg-next-sub{font-size:10.5px;color:var(--tii-muted);margin-top:1px;line-height:1.55;max-width:420px;overflow-wrap:anywhere}.tii-sg-last{text-align:right;font-size:10.5px;color:var(--tii-muted);line-height:1.6;min-width:120px;max-width:210px;overflow-wrap:anywhere}
.tii-sg-actions{display:flex;align-items:center;gap:7px;flex-wrap:wrap;margin-top:9px}.tii-sg-actions .tii-spacer{flex:1}
.tii-log-list{display:flex;flex-direction:column;border:1px solid var(--tii-border);border-radius:12px;background:var(--tii-soft);max-height:240px;overflow:auto}.tii-log{display:flex;gap:9px;align-items:flex-start;padding:7px 11px;font-size:11.5px;line-height:1.6}.tii-log+.tii-log{border-top:1px solid var(--tii-border)}.tii-log-dot{flex:0 0 auto;width:6px;height:6px;border-radius:50%;margin-top:6px;background:var(--tii-faint)}.tii-log.is-success .tii-log-dot{background:var(--tii-ok)}.tii-log.is-error .tii-log-dot{background:var(--tii-err)}.tii-log.is-missed .tii-log-dot{background:var(--tii-warn)}.tii-log-body{flex:1;min-width:0}.tii-log-title{font-weight:600}.tii-log-detail{color:var(--tii-muted);white-space:pre-wrap;overflow-wrap:anywhere}.tii-log-time{flex:0 0 auto;color:var(--tii-faint);font-variant-numeric:tabular-nums;white-space:nowrap}.tii-logs-empty{padding:15px;text-align:center;color:var(--tii-faint);font-size:12px}
.tii-foot{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:3px;color:var(--tii-faint);font-size:11px;line-height:1.7}.tii-link{border:0;background:transparent;color:var(--tii-accent);font-size:11px;font-weight:600;padding:0}.tii-link:hover{text-decoration:underline}
.tii-toast{position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:10050;display:block;width:fit-content;max-width:min(520px,88vw);padding:9px 15px;border-radius:11px;background:#1c2942;color:#fff;font-size:12.5px;line-height:1.6;box-shadow:0 10px 28px rgba(0,0,0,.24);word-break:break-word}.tii-toast.is-ok{background:#166b4b}.tii-toast.is-err{background:#9e3038}
.tii-modal-backdrop{position:fixed;inset:0;z-index:10000;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(12,19,40,.48);backdrop-filter:blur(3px)}
.tii-modal{width:min(560px,100%);max-height:min(690px,88vh);display:flex;flex-direction:column;border-radius:19px;background:var(--tii-card);color:var(--tii-text);box-shadow:0 24px 70px rgba(6,13,38,.36);border:1px solid var(--tii-border);overflow:hidden}
.tii-modal-head{display:flex;align-items:center;gap:10px;padding:15px 17px 11px}.tii-modal-head h3{margin:0;font-size:16px;font-weight:700;flex:1}.tii-modal-close{width:29px;height:29px;border:0;border-radius:50%;background:var(--tii-soft);color:var(--tii-muted);font-size:18px;line-height:1;display:grid;place-items:center}.tii-modal-close:hover{background:var(--tii-soft2)}
.tii-modal-tools{padding:0 17px 10px}.tii-modal-desc{color:var(--tii-muted);font-size:11.5px;margin:0 0 8px;line-height:1.65}.tii-modal-list{flex:1;min-height:170px;max-height:405px;overflow-y:auto;margin:0 17px;border:1px solid var(--tii-border);border-radius:12px;background:var(--tii-soft)}
.tii-group-row{display:flex;align-items:center;gap:10px;padding:9px 11px;cursor:pointer;border-bottom:1px solid var(--tii-border)}.tii-group-row:last-child{border-bottom:0}.tii-group-row:hover{background:var(--tii-soft2)}.tii-group-row.is-checked{background:var(--tii-accent-soft)}.tii-group-row .tii-avatar-sm{width:37px;height:37px;flex:0 0 auto}.tii-group-row-text{min-width:0;flex:1;line-height:1.5}.tii-group-row-name{font-size:12.5px;font-weight:650;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.tii-group-row-code{font-size:11px;color:var(--tii-muted);font-variant-numeric:tabular-nums}.tii-group-row-meta{font-size:10.5px;color:var(--tii-faint);flex:0 0 auto}
.tii-modal-state{padding:28px 18px;text-align:center;color:var(--tii-muted);font-size:12.5px;line-height:1.7}.tii-modal-spinner{display:inline-block;width:15px;height:15px;border-radius:50%;border:2px solid var(--tii-accent-soft);border-top-color:var(--tii-accent);vertical-align:-2px;margin-right:6px;animation:tii-spin .8s linear infinite}@keyframes tii-spin{to{transform:rotate(360deg)}}
.tii-modal-foot{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:11px 17px 14px}.tii-modal-count{font-size:11.5px;color:var(--tii-muted)}.tii-modal-actions{display:flex;gap:7px;margin-left:auto}
.tii-nav .tii-nav-item .name{font-size:14px}.tii-view [hidden]{display:none!important}
 @media (max-width:660px){.tii-root{padding:10px 13px 28px}.tii-hero{padding:15px;gap:10px;flex-wrap:wrap}.tii-hero-avatar{width:52px;height:52px}.tii-hero-name{font-size:19px}.tii-global-box{margin-left:auto}.tii-card{padding:15px 14px 16px}.tii-main-tab{min-height:38px;padding:7px 4px;font-size:12px}.tii-selected{grid-template-columns:1fr}.tii-msg-body{max-width:82%}}
@media (prefers-reduced-motion:reduce){.tii-root *{transition:none!important;animation:none!important}}
`;

  function el(tag, attrs, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs || {})) {
      if (value === undefined || value === null || value === false) continue;
      if (key === 'class') node.className = value;
      else if (key === 'text') node.textContent = value;
      else if (key === 'html') node.innerHTML = value;
      else if (key === 'value') node.value = value;
      else if (key === 'checked') node.checked = !!value;
      else if (key === 'disabled') node.disabled = !!value;
      else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2), value);
      else node.setAttribute(key, value === true ? '' : value);
    }
    for (const child of children.flat()) { if (child === null || child === undefined || child === false) continue; node.appendChild(typeof child === 'string' || typeof child === 'number' ? document.createTextNode(String(child)) : child); }
    return node;
  }
  let style = document.getElementById('tii-settings-style-v2');
  if (!style) { style = document.createElement('style'); style.id = 'tii-settings-style-v2'; style.textContent = CSS; (document.head || document.documentElement).appendChild(style); }

  const deepClone = v => JSON.parse(JSON.stringify(v));
  const cleanDraftConfig = config => deepClone({
    selectedGroups: (config.selectedGroups || []).map(g => ({ groupCode: g.groupCode, groupName: g.groupName, avatarUrl: g.avatarUrl || '', memberCount: g.memberCount || 0 })),
    templates: config.templates || [], scheduleGroups: config.scheduleGroups || [],
  });
  function pad2(n) { return String(n).padStart(2, '0'); }
  function formatDateTime(ms) { if (!ms) return '—'; const d = new Date(Number(ms)); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds()); }
  function formatShort(ms) { if (!ms) return ''; const d = new Date(Number(ms)); const n = new Date(); return d.toDateString() === n.toDateString() ? pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds()) : (d.getMonth() + 1) + '/' + d.getDate() + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function formatRemain(ms) { if (ms <= 0) return '即将执行'; let sec = Math.ceil(ms / 1000); const d = Math.floor(sec / 86400); sec %= 86400; const h = Math.floor(sec / 3600); sec %= 3600; const m = Math.floor(sec / 60); sec %= 60; const p = []; if (d) p.push(d + ' 天'); if (h) p.push(h + ' 小时'); if (m) p.push(m + ' 分'); if (!d) p.push(sec + ' 秒'); return p.join(' '); }
  function localInputValue(ms) { const d = new Date(ms); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + 'T' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function suggestedOnce() { return localInputValue(Date.now() + 12 * 60 * 1000); }
  function localId(prefix) { return prefix + '-ui-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 0xffffff).toString(16); }
  function checkboxStyle(checked) {
    return 'appearance:none!important;-webkit-appearance:none!important;width:17px!important;height:17px!important;flex:0 0 auto!important;display:inline-block!important;border-radius:5px!important;opacity:1!important;' +
      'background-color:' + (checked ? 'var(--tii-accent)' : 'var(--tii-card)') + '!important;border:1.6px solid ' + (checked ? 'var(--tii-accent)' : 'var(--tii-faint)') + '!important;';
  }

  let stateNow = null; let saved = null; let draft = null; let revision = 0; let dirty = false; let initialized = false;
  let templateTab = 'display'; let modal = { open: false, groups: [], selected: new Set(), search: '', loading: false, error: '' };
  let armedTest = { id: '', timer: null }; let busyAction = ''; let pollBusy = false; let active = false; let toastTimer = null;
  let ui = null; let avatarCache = new Map(); let lastRuntime = null;
  let collapsedGroups = new Set(); let collapseInitialized = false;

  function showToast(text, kind) { if (!ui) return; ui.toast.textContent = text; ui.toast.className = 'tii-toast' + (kind ? ' is-' + kind : ''); ui.toast.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { ui.toast.hidden = true; }, kind === 'err' ? 6500 : 3400); }
  function setDirty(flag) { dirty = !!flag; updateDirtyUI(); }
  function markDirty() { setDirty(true); }
  function updateDirtyUI() {
    if (!ui) return;
    ui.dirtyText.textContent = dirty ? '有尚未保存的修改' : '当前修改已保存'; ui.dirtyText.classList.toggle('is-dirty', dirty);
    ui.dirtyBar.classList.toggle('is-dirty', dirty);
    ui.saveBtn.disabled = !dirty || busyAction === 'save';
  }
  function rememberAvatars(list) { for (const g of list || []) { if (g && g.groupCode && g.avatarDataUrl) avatarCache.set(String(g.groupCode), g.avatarDataUrl); } }
  function avatarNode(group, cls) {
    const src = avatarCache.get(String(group.groupCode)) || group.avatarDataUrl || group.avatarUrl || '';
    if (src) return el('img', { class: cls + ' tii-avatar-sm', src, alt: '', draggable: 'false' });
    return el('span', { class: cls + ' tii-avatar-sm', text: String(group.groupName || group.groupCode || '群').slice(0, 1) });
  }

  /* ───────── 当前账号和独立开关 ───────── */
  function renderIdentity() {
    if (!stateNow || !ui) return;
    const self = stateNow.self; const activeNow = !!stateNow.global.isActive;
    const enabledUins = Array.isArray(stateNow.global.enabledUins) ? stateNow.global.enabledUins.map(String) : [];
    const otherCount = enabledUins.filter(uin => uin !== String(self.uin)).length;
    ui.identity.innerHTML = '';
    const avatar = self.avatarDataUrl ? el('img', { class: 'tii-hero-avatar', src: self.avatarDataUrl, alt: '', draggable: 'false' }) : el('div', { class: 'tii-hero-avatar', text: (self.nickname || 'Q').slice(0, 1) });
    const toggle = el('button', { class: 'tii-big-switch' + (activeNow ? ' is-on' : ''), type: 'button', role: 'switch', 'aria-checked': String(activeNow), 'aria-label': '当前 QQ 的本账号插件开关', disabled: busyAction === 'global', onclick: onGlobalToggle });
    ui.identity.append(avatar,
      el('div', { class: 'tii-hero-main' },
        el('div', { class: 'tii-hero-kicker', text: '定时信息ING  ·  当前 QQ' }),
        el('div', { class: 'tii-hero-name' }, el('span', { text: self.nickname || 'QQ 用户' }), el('small', { text: 'QQ ' + self.uin }))
      ),
      el('div', { class: 'tii-global-box' }, el('div', { class: 'tii-global-copy' }, el('div', { class: 'tii-global-title', text: '本账号插件' }), el('div', { class: 'tii-global-desc', text: activeNow ? '已开启' : '已关闭' })), toggle)
    );
    ui.globalNote.className = 'tii-global-note' + (activeNow ? ' is-ok' : '');
    ui.globalNote.textContent = activeNow
      ? '本账号已开启' + (otherCount ? '，同时还有 ' + otherCount + ' 个 QQ 已开启' : '') + '；各 QQ 的开关互不影响。'
      : otherCount ? '当前另有 ' + otherCount + ' 个 QQ 已开启；本账号未开启，打开右上角开关即可独立加入运行。'
      : '本账号未开启；打开右上角开关后才会执行本账号的定时发送。';
  }
  async function onGlobalToggle() {
    if (busyAction) return; if (dirty) { showToast('有尚未保存的修改。请先点击「保存全部修改」，再切换本账号开关。', 'err'); return; }
    const want = !(stateNow && stateNow.global.isActive); busyAction = 'global'; renderIdentity();
    try { const res = await api.setGlobalEnabled(want); if (!res || !res.ok) throw new Error((res && res.error) || '切换失败'); applyFullState(res.state, true); showToast(want ? '本账号插件已开启；其他 QQ 的开关不受影响' : '本账号插件已关闭；不会执行本账号的定时发送', 'ok'); }
    catch (e) { showToast((e && e.message) || String(e), 'err'); }
    finally { busyAction = ''; renderIdentity(); }
  }

  /* ───────── 第1步：群聊多选弹窗 ───────── */
  function renderSelectedGroups() {
    if (!ui || !draft) return; const selected = draft.selectedGroups || []; ui.selected.innerHTML = '';
    if (!selected.length) { ui.selected.append(el('div', { class: 'tii-selected-empty' }, '还没有选择群聊。点击右上角「选择群聊」，从当前 QQ 的全部群聊中勾选一个或多个群。')); return; }
    for (const g of selected) {
      ui.selected.append(el('div', { class: 'tii-selected-chip' }, avatarNode(g, 'tii-chip-avatar'), el('div', { class: 'tii-chip-text' }, el('div', { class: 'tii-chip-name', text: g.groupName || g.groupCode, title: g.groupName || '' }), el('div', { class: 'tii-chip-code', text: '群号 ' + g.groupCode })), el('button', { class: 'tii-chip-x', type: 'button', title: '移除这个群', 'aria-label': '移除群 ' + g.groupCode, text: '×', onclick: () => removeSelectedGroup(g.groupCode) })));
    }
  }
  function removeSelectedGroup(code) {
    draft.selectedGroups = draft.selectedGroups.filter(g => String(g.groupCode) !== String(code));
    for (const sg of draft.scheduleGroups) sg.groupCodes = sg.groupCodes.filter(c => String(c) !== String(code));
    markDirty(); renderSelectedGroups(); renderSchedule();
  }
  function openGroupModal() {
    if (!modal.groups.length && modal.loading) return;
    modal.open = true; modal.selected = new Set((draft.selectedGroups || []).map(g => String(g.groupCode))); modal.search = ''; modal.error = ''; modal.loading = true;
    ui.modalOverlay.hidden = false; renderGroupModal();
    api.listGroups().then(res => {
      if (!res || !res.ok) throw new Error((res && res.error) || '读取群聊列表失败');
      modal.groups = res.groups || []; rememberAvatars(modal.groups); modal.loading = false; renderGroupModal();
    }).catch(e => { modal.loading = false; modal.error = (e && e.message) || String(e); renderGroupModal(); });
  }
  function closeGroupModal() { modal.open = false; ui.modalOverlay.hidden = true; }
  function renderGroupModal() {
    if (!modal.open) return; ui.modalList.innerHTML = ''; ui.modalCount.textContent = '已选 ' + modal.selected.size + ' 个群';
    if (modal.loading) { ui.modalList.append(el('div', { class: 'tii-modal-state' }, el('span', { class: 'tii-modal-spinner' }), '正在读取当前 QQ 的群聊列表和头像…')); return; }
    if (modal.error) { ui.modalList.append(el('div', { class: 'tii-modal-state' }, '读取群聊失败：' + modal.error)); return; }
    const q = modal.search.trim().toLowerCase();
    const list = modal.groups.filter(g => !q || String(g.groupName || '').toLowerCase().includes(q) || String(g.groupCode).includes(q));
    if (!list.length) { ui.modalList.append(el('div', { class: 'tii-modal-state', text: modal.groups.length ? '没有匹配的群聊，换个关键词试试。' : '当前 QQ 没有读取到群聊。' })); return; }
    for (const g of list) {
      const code = String(g.groupCode); const checked = modal.selected.has(code);
      const input = el('input', { type: 'checkbox', checked, 'aria-label': '选择群 ' + g.groupName, style: checkboxStyle(checked) });
      input.addEventListener('change', () => { if (input.checked) modal.selected.add(code); else modal.selected.delete(code); renderGroupModal(); });
      ui.modalList.append(el('label', { class: 'tii-group-row' + (checked ? ' is-checked' : '') }, input, avatarNode(g, 'tii-group-avatar'), el('div', { class: 'tii-group-row-text' }, el('div', { class: 'tii-group-row-name', text: g.groupName || code, title: g.groupName || '' }), el('div', { class: 'tii-group-row-code', text: '群号 ' + code })), el('div', { class: 'tii-group-row-meta', text: g.memberCount ? g.memberCount + ' 人' : '' })));
    }
  }
  function confirmGroupSelection() {
    if (modal.loading || modal.error) { showToast('群聊列表还没有准备好，请稍候再确认。', 'err'); return; }
    const chosen = []; for (const g of modal.groups) if (modal.selected.has(String(g.groupCode))) chosen.push({ groupCode: String(g.groupCode), groupName: String(g.groupName || g.groupCode), memberCount: Number(g.memberCount) || 0, avatarUrl: g.avatarUrl || '' });
    draft.selectedGroups = chosen;
    const codes = new Set(chosen.map(g => g.groupCode));
    if (!draft.scheduleGroups.length) draft.scheduleGroups.push(newBlankScheduleGroup('发送组1'));
    for (const sg of draft.scheduleGroups) sg.groupCodes = sg.groupCodes.filter(c => codes.has(String(c)));
    const assigned = new Set(draft.scheduleGroups.flatMap(sg => sg.groupCodes.map(String)));
    for (const c of codes) if (!assigned.has(c)) draft.scheduleGroups[0].groupCodes.push(c);
    closeGroupModal(); markDirty(); renderSelectedGroups(); renderSchedule();
  }
  function newBlankScheduleGroup(name) { return { id: localId('sg'), name, groupCodes: [], schedule: { enabled: false, mode: 'once', time: '09:00', weekdays: [1, 2, 3, 4, 5], intervalMinutes: 60, onceAt: suggestedOnce() } }; }

  /* ───────── 第2步：模板展示页 / 编辑页 ───────── */
  function renderTemplateTabs() {
    if (!ui) return; for (const b of ui.templateTabButtons) b.setAttribute('aria-selected', String(b.dataset.tab === templateTab));
    ui.displayPane.hidden = templateTab !== 'display'; ui.editPane.hidden = templateTab !== 'edit';
  }
  const MAX_TEMPLATE_IMAGES = 9;
  function templateImages(t) { return Array.isArray(t && t.images) ? t.images : []; }
  function templateKind(t) {
    const h = !!String(t.text || '').trim(); const n = templateImages(t).length;
    if (h && n) return '文本+图片';
    if (h) return '仅文本';
    if (n) return '仅图片';
    return '未填写';
  }
  function galleryColumns(n) { return n === 2 || n === 4 ? 2 : (n >= 3 ? 3 : 1); }
  function galleryNode(images, insideBubble) {
    if (images.length === 1) {
      const img = images[0];
      if (img.previewUrl) return el('img', { class: 'tii-qq-image', src: img.previewUrl, alt: '模板图片', draggable: 'false', loading: 'lazy', decoding: 'async' });
      return insideBubble ? el('div', { class: 'tii-help', text: '[图片预览不可用]' }) : el('div', { class: 'tii-preview-placeholder', text: '图片预览不可用' });
    }
    return el('div', { class: 'tii-qq-gallery cols-' + galleryColumns(images.length) },
      images.map(img => img.previewUrl ? el('img', { src: img.previewUrl, alt: '模板图片', draggable: 'false', loading: 'lazy', decoding: 'async' }) : el('div', { class: 'tii-gallery-missing', text: '图片不可用' })));
  }
  function renderTemplateDisplay() {
    if (!ui || !draft) return; const box = ui.displayPane; box.innerHTML = '';
    const targets = [...new Set(draft.scheduleGroups.flatMap(sg => sg.groupCodes || []))];
    const names = targets.map(code => { const g = draft.selectedGroups.find(x => String(x.groupCode) === String(code)); return g ? g.groupName : code; });
    const rows = [];
    const avatarSrc = stateNow.self.avatarDataUrl || stateNow.self.avatarUrl || '';
    draft.templates.forEach((tpl, i) => {
      const text = String(tpl.text || ''); const hasText = !!text.trim(); const images = templateImages(tpl);
      if (!hasText && !images.length) { rows.push(el('div', { class: 'tii-preview-placeholder', text: '模板' + (i + 1) + '：还没有内容。切到「编辑页」填写文字或添加本地图片。' })); return; }
      const body = el('div', { class: 'tii-msg-body' });
      if (hasText && images.length) {
        const bubble = el('div', { class: 'tii-qq-bubble' }, el('div', { class: 'tii-qq-bubble-text', text }));
        bubble.append(galleryNode(images, true)); body.append(bubble);
      } else if (hasText) {
        body.append(el('div', { class: 'tii-qq-bubble' }, text));
      } else {
        body.append(galleryNode(images, false));
      }
      const avatar = avatarSrc ? el('img', { class: 'tii-msg-avatar', src: avatarSrc, alt: '', draggable: 'false' }) : el('div', { class: 'tii-msg-avatar' });
      rows.push(el('div', { class: 'tii-msg-row' }, body, avatar));
    });
    box.append(el('div', { class: 'tii-chat-preview' },
      el('div', { class: 'tii-chat-top' }, el('span', {}, '发送效果预览 · ', el('b', { text: stateNow.self.nickname || '当前 QQ' })), el('span', { text: targets.length ? '目标：' + names.join('、') : '尚未指定目标群，先在下方发送组里分配' })),
      ...rows
    ));
    box.append(el('p', { class: 'tii-help', text: '预览按真实发送顺序展示：每条模板对应一条独立的 QQ 消息；同一条模板里的多张图片会随文字放在同一个聊天气泡中（纯图片模板则独立成组展示）。' }));
  }
  async function handleTemplateFiles(index, fileList) {
    const files = Array.from(fileList || []); const i = Number(index);
    if (!files.length) return;
    const tpl = draft && draft.templates[i]; if (!tpl) { showToast('模板已变化，请重新选择图片', 'err'); return; }
    if (!Array.isArray(tpl.images)) tpl.images = [];
    const room = MAX_TEMPLATE_IMAGES - tpl.images.length;
    if (room <= 0) { showToast('多余9张可能会提高风控概率；每条模板最多 ' + MAX_TEMPLATE_IMAGES + ' 张图片。', 'err'); return; }
    const chosen = files.slice(0, room); const errors = []; let overflow = files.length > room;
    busyAction = 'upload'; showToast('正在读取 ' + chosen.length + ' 张本地图片…');
    let added = 0;
    try {
      for (const file of chosen) {
        if (!/^image\/(png|jpeg|gif|webp)$/i.test(file.type || '')) { errors.push((file.name || '图片') + '：格式不支持'); continue; }
        if (file.size > 10 * 1024 * 1024) { errors.push((file.name || '图片') + '：超过10MB'); continue; }
        try {
          const dataUrl = await new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(String(r.result || '')); r.onerror = () => reject(new Error('读取失败')); r.readAsDataURL(file); });
          const res = await api.importImage({ fileName: file.name || '本地图片', mime: file.type || '', dataBase64: dataUrl });
          if (!res || !res.ok) throw new Error((res && res.error) || '图片导入失败');
          const current = draft.templates[i]; if (!current) throw new Error('模板已变化'); if (!Array.isArray(current.images)) current.images = [];
          if (current.images.length >= MAX_TEMPLATE_IMAGES) { overflow = true; break; }
          current.images.push(res.image); added++;
        } catch (e) { errors.push((file.name || '图片') + '：' + ((e && e.message) || String(e))); }
      }
    } finally { busyAction = ''; }
    if (added > 0) { markDirty(); renderTemplateEdit(); renderTemplateDisplay(); }
    if (overflow) showToast((added > 0 ? '已添加 ' + added + ' 张；' : '') + '多余9张可能会提高风控概率', 'err');
    else if (errors.length && added > 0) showToast('已添加 ' + added + ' 张；' + errors[0], 'ok');
    else if (errors.length) showToast(errors[0], 'err');
    else showToast('已添加 ' + added + ' 张图片到模板' + (i + 1), 'ok');
  }
  function updateTemplateTypeBadge(card, tpl) { const badge = card.querySelector('[data-tpl-type]'); if (badge) badge.textContent = templateKind(tpl); }
  function renderTemplateEdit() {
    if (!ui || !draft) return; const box = ui.editPane; box.innerHTML = '';
    box.append(el('div', { class: 'tii-edit-intro' }, el('p', { text: '按发送顺序排列，每条模板会作为一条独立 QQ 消息发送。每条模板最多可添加 ' + MAX_TEMPLATE_IMAGES + ' 张本地图片：只填文字为「仅文本」，只加图片为「仅图片」，两者都有为图文；多张图片会按添加顺序随该模板一起发送。' })));
    draft.templates.forEach((tpl, i) => {
      const images = templateImages(tpl);
      const card = el('div', { class: 'tii-tpl-card', 'data-tpl-index': i });
      const badge = el('span', { class: 'tii-tpl-type', 'data-tpl-type': '1', text: templateKind(tpl) });
      const head = el('div', { class: 'tii-tpl-head' }, el('span', { class: 'tii-tpl-index', text: '模板' + (i + 1) }), badge, el('span', { class: 'tii-grow' }));
      if (i > 0) head.append(el('button', { class: 'tii-btn tii-btn-sm tii-btn-danger', type: 'button', text: '删除模板' + (i + 1), onclick: () => { draft.templates.splice(i, 1); markDirty(); renderTemplateEdit(); renderTemplateDisplay(); } }));
      const ta = el('textarea', { class: 'tii-textarea', placeholder: i === 0 ? '输入模板1的文字…（仅图片模板可留空）' : '输入模板' + (i + 1) + '的文字…（仅图片模板可留空）', maxlength: '12000' });
      ta.value = tpl.text || '';
      ta.addEventListener('input', () => { draft.templates[i].text = ta.value; updateTemplateTypeBadge(card, draft.templates[i]); markDirty(); });
      const row = el('div', { class: 'tii-tpl-image-row' });
      const gallery = el('div', { class: 'tii-tpl-gallery' });
      if (images.length) {
        images.forEach((img, k) => {
          const thumb = img.previewUrl ? el('img', { class: 'tii-edit-thumb', src: img.previewUrl, alt: '模板图片', loading: 'lazy', decoding: 'async' }) : el('div', { class: 'tii-edit-thumb', style: 'display:grid;place-items:center;font-size:10px', text: '预览不可用' });
          gallery.append(el('div', { class: 'tii-edit-image', title: (img.name || ('图片' + (k + 1))) + ' · ' + (img.width || '?') + '×' + (img.height || '?') }, thumb,
            el('button', { class: 'tii-thumb-x', type: 'button', title: '移除第 ' + (k + 1) + ' 张图片', 'aria-label': '移除模板' + (i + 1) + '的第' + (k + 1) + '张图片', text: '×', onclick: () => { const current = draft.templates[i]; if (!current || !Array.isArray(current.images)) return; current.images.splice(k, 1); markDirty(); renderTemplateEdit(); renderTemplateDisplay(); } })
          ));
        });
        row.append(gallery);
      }
      const metaText = images.length
        ? '已添加 ' + images.length + ' 张图片：' + images.map((x, k) => x.name || ('图片' + (k + 1))).join('、')
        : '没有图片。可一次选择多张 PNG / JPG / GIF / WebP 图片（每张不超过 10MB），也可以只发送文字。';
      row.append(el('div', { class: 'tii-image-meta', text: metaText }));
      if (images.length >= MAX_TEMPLATE_IMAGES) row.append(el('div', { class: 'tii-image-warning', role: 'alert', text: '多余9张可能会提高风控概率' }));
      const fileInput = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/gif,image/webp', multiple: true, hidden: true });
      fileInput.addEventListener('change', () => { const files = Array.from(fileInput.files || []); fileInput.value = ''; if (files.length) handleTemplateFiles(i, files); });
      const pickWrap = el('div', { class: 'tii-inline' });
      const full = images.length >= MAX_TEMPLATE_IMAGES;
      pickWrap.append(el('button', { class: 'tii-btn tii-btn-sm tii-btn-soft', type: 'button', text: full ? '已达 ' + MAX_TEMPLATE_IMAGES + ' 张上限' : images.length ? '＋ 继续添加图片' : '＋ 选择本地图片', disabled: full, onclick: () => fileInput.click() }));
      pickWrap.append(fileInput); row.append(pickWrap); card.append(head, ta, row); box.append(card);
    });
    box.append(el('button', { class: 'tii-btn tii-btn-soft tii-add-tpl', type: 'button', text: '＋ 增加模板' + (draft.templates.length + 1), onclick: () => { draft.templates.push({ id: localId('tpl'), text: '', images: [] }); markDirty(); renderTemplateEdit(); renderTemplateDisplay(); } }));
  }
  function renderTemplatePane() { renderTemplateTabs(); if (templateTab === 'display') renderTemplateDisplay(); else renderTemplateEdit(); }

  /* ───────── 第3步：发送组和每组的定时策略 ───────── */
  function scheduleModeHint(mode) { return mode === 'once' ? '在指定的本地日期和时间发送一次；发送成功或错过后本组自动关闭。' : mode === 'daily' ? '每天在所选时间发送。' : mode === 'weekdays' ? '只在周一至周五的所选时间发送。' : mode === 'weekly' ? '在下方勾选的星期几的所选时间发送。' : '保存并开启本账号插件后从当前时间起算，每 N 分钟发送一次；错过较久的间隔不集中补发。'; }
  function runtimeInfo(sg) {
    const st = (stateNow && stateNow.runtime && stateNow.runtime.states && stateNow.runtime.states[sg.id]) || {}; const enabled = !!sg.schedule.enabled; const global = !!(stateNow && stateNow.global.isActive);
    let next = '本组定时已关闭', nextSub = '打开「启用本组定时」后，该组才会按策略自动发送。';
    if (enabled) {
      if (!global) { next = '本账号插件未开启'; nextSub = '打开顶部本账号开关后才会执行本组定时。'; }
      else if (st.nextRunAt) { next = formatDateTime(st.nextRunAt); nextSub = '下次执行 · 还有 ' + formatRemain(Number(st.nextRunAt) - Date.now()) + ' · ' + describeMode(sg.schedule); }
      else { next = '保存后计算下次执行时间'; nextSub = '若刚刚修改过定时策略，请点击保存。'; }
    }
    let last = st.lastRunMessage || '暂无发送记录'; let status = st.lastStatus || 'idle';
    return { next, nextSub, last, status, statusText: status === 'success' ? '上次成功' : status === 'failed' ? '上次失败' : status === 'missed' ? '上次错过' : status === 'sending' ? '正在发送…' : '尚未执行' };
  }
  function describeMode(sc) { if (!sc) return ''; if (sc.mode === 'once') return sc.onceAt ? sc.onceAt.replace('T', ' ') : '未设置时间'; if (sc.mode === 'interval') return '每 ' + sc.intervalMinutes + ' 分钟'; if (sc.mode === 'daily') return '每天 ' + sc.time; if (sc.mode === 'weekdays') return '周一至周五 ' + sc.time; return (sc.weekdays || []).map(d => WEEKDAYS[d]).join('、') + ' ' + sc.time; }
  function groupSummary(sg) { return (sg.groupCodes.length ? sg.groupCodes.length + '个群' : '未选群') + ' · ' + (sg.schedule.enabled ? describeMode(sg.schedule) : '未启用'); }
  function renderSchedule() {
    if (!ui || !draft) return; const box = ui.scheduleList; box.innerHTML = '';
    draft.scheduleGroups.forEach((sg, gi) => {
      const collapsed = collapsedGroups.has(sg.id);
      const card = el('div', { class: 'tii-sg-card' + (collapsed ? ' is-collapsed' : ''), 'data-sg-id': sg.id });
      const nameInput = el('input', { class: 'tii-input tii-sg-name', type: 'text', value: sg.name || ('发送组' + (gi + 1)), maxlength: '30', placeholder: '发送组名称', 'aria-label': '发送组名称' });
      nameInput.addEventListener('input', () => { sg.name = nameInput.value; markDirty(); });
      const toggle = el('button', { class: 'tii-switch', type: 'button', role: 'switch', 'aria-checked': String(!!sg.schedule.enabled), 'aria-label': '启用' + (sg.name || ('发送组' + (gi + 1))) + '定时' });
      toggle.addEventListener('click', () => { const next = !sg.schedule.enabled; sg.schedule.enabled = next; if (next && sg.schedule.mode === 'once' && !sg.schedule.onceAt) sg.schedule.onceAt = suggestedOnce(); markDirty(); renderSchedule(); });
      const head = el('div', { class: 'tii-sg-head' }, el('span', { class: 'tii-sg-badge', text: String(gi + 1) }), nameInput, el('span', { class: 'tii-grow' }));
      if (collapsed) head.append(el('span', { class: 'tii-sg-summary', text: groupSummary(sg), title: groupSummary(sg) }));
      head.append(el('button', { class: 'tii-btn tii-btn-sm tii-sg-collapse', type: 'button', 'aria-expanded': String(!collapsed), title: collapsed ? '展开发送组' : '折叠发送组', onclick: () => { if (collapsed) collapsedGroups.delete(sg.id); else collapsedGroups.add(sg.id); renderSchedule(); } }, el('span', { class: 'tii-chevron', text: '▸' }), collapsed ? '展开' : '收起'));
      if (draft.scheduleGroups.length > 1) head.append(el('button', { class: 'tii-btn tii-btn-sm', type: 'button', text: '删除本组', onclick: () => { const removed = draft.scheduleGroups.splice(gi, 1)[0]; collapsedGroups.delete(removed.id); if (draft.scheduleGroups[0] && removed.groupCodes.length) { for (const code of removed.groupCodes) if (!draft.scheduleGroups.some(g => g.groupCodes.includes(code))) draft.scheduleGroups[0].groupCodes.push(code); } markDirty(); renderSchedule(); } }));
      const body = el('div', { class: 'tii-sg-body', hidden: collapsed });
      card.append(head, body);
      // Target groups assigned to this send group.
      const targets = el('div', { class: 'tii-sg-targets' });
      if (!draft.selectedGroups.length) body.append(el('div', { class: 'tii-sg-target-empty', text: '还没有可选群聊，请先在上方「选择群聊」中勾选。' }));
      else {
        for (const g of draft.selectedGroups) {
          const code = String(g.groupCode); const checked = sg.groupCodes.map(String).includes(code);
          const input = el('input', { type: 'checkbox', checked, style: checkboxStyle(checked) });
          input.addEventListener('change', () => assignTargetGroup(gi, code, input.checked));
          targets.append(el('label', { class: 'tii-target' }, input, avatarNode(g, 'tii-target-avatar'), el('span', { class: 'tii-target-text' }, el('span', { class: 'tii-target-name', text: g.groupName || code }), el('span', { class: 'tii-target-code', text: '群号 ' + code }))));
        }
        body.append(targets);
      }
      if (draft.selectedGroups.length && !sg.groupCodes.length) body.append(el('div', { class: 'tii-sg-target-empty', text: '请从上面勾选属于「' + (sg.name || ('发送组' + (gi + 1))) + '」的目标群；同一个群只能归属一个发送组。' }));
      const sc = sg.schedule;
      body.append(el('div', { class: 'tii-switch-row' }, el('div', {}, el('div', { class: 'tii-switch-title', text: '启用本组定时' }), el('div', { class: 'tii-switch-desc', text: '本组独立定时；不同发送组可以设置不同策略。本账号插件关闭时，本组不会执行。' })), toggle));
      const modeTabs = el('div', { class: 'tii-mode-tabs', role: 'tablist' });
      for (const m of MODES) modeTabs.append(el('button', { class: 'tii-mode', type: 'button', role: 'tab', 'aria-selected': String(sc.mode === m.id), text: m.label, onclick: () => { sc.mode = m.id; if (m.id === 'once' && !sc.onceAt) sc.onceAt = suggestedOnce(); markDirty(); renderSchedule(); } }));
      const fields = el('div', { class: 'tii-fields' });
      if (sc.mode === 'once') {
        const inp = el('input', { class: 'tii-input', type: 'datetime-local', step: '60', value: sc.onceAt || suggestedOnce(), min: localInputValue(Date.now() - 60000) });
        inp.addEventListener('input', () => { sc.onceAt = inp.value; markDirty(); });
        fields.append(el('div', { class: 'tii-field', style: 'max-width:250px' }, el('label', { class: 'tii-label', text: '单次发送日期和时间（本机时间）' }), inp));
      } else if (sc.mode === 'interval') {
        const inp = el('input', { class: 'tii-input', type: 'number', min: '1', max: '100000', step: '1', value: String(sc.intervalMinutes || 60) });
        inp.addEventListener('input', () => { sc.intervalMinutes = Math.max(1, Number(inp.value) || 1); markDirty(); });
        fields.append(el('div', { class: 'tii-field' }, el('label', { class: 'tii-label', text: '发送间隔' }), el('div', { class: 'tii-interval-wrap' }, el('span', { text: '每' }), inp, el('span', { text: '分钟发送一次' }))));
      } else {
        const inp = el('input', { class: 'tii-input', type: 'time', value: sc.time || '09:00' });
        inp.addEventListener('input', () => { sc.time = inp.value || '09:00'; markDirty(); });
        fields.append(el('div', { class: 'tii-field tii-field-narrow' }, el('label', { class: 'tii-label', text: '发送时间' }), inp));
        if (sc.mode === 'weekly') {
          const wd = el('div', { class: 'tii-weekdays' });
          for (let d = 1; d <= 7; d++) wd.append(el('button', { class: 'tii-day', type: 'button', 'aria-pressed': String((sc.weekdays || [1, 2, 3, 4, 5]).includes(d)), text: WEEKDAYS[d], onclick: () => { const set = new Set(sc.weekdays || [1, 2, 3, 4, 5]); if (set.has(d)) { if (set.size === 1) { showToast('每周模式至少需要选择一天', 'err'); return; } set.delete(d); } else set.add(d); sc.weekdays = [...set].sort((a, b) => a - b); markDirty(); renderSchedule(); } }));
          fields.append(el('div', { class: 'tii-field', style: 'flex-basis:100%' }, el('label', { class: 'tii-label', text: '每周哪几天（可多选，至少选择一天）' }), wd));
        }
      }
      body.append(modeTabs, fields, el('p', { class: 'tii-help', style: 'margin-top:7px', text: scheduleModeHint(sc.mode) }));
      const info = runtimeInfo(sg);
      const runtimeBox = el('div', { class: 'tii-sg-runtime' },
        el('div', {}, el('div', { class: 'tii-sg-next', 'data-sg-next': sg.id, text: info.next }), el('div', { class: 'tii-sg-next-sub', 'data-sg-next-sub': sg.id, text: info.nextSub })),
        el('div', { class: 'tii-sg-last' }, el('div', { 'data-sg-status': sg.id, text: '状态：' + info.statusText }), el('div', { 'data-sg-last': sg.id, text: info.last }))
      );
      body.append(runtimeBox);
      const armed = armedTest.id === sg.id; const testing = busyAction === 'test:' + sg.id;
      const actions = el('div', { class: 'tii-sg-actions' }, el('span', { class: 'tii-help', style: 'margin:0', text: '测试会按已保存的模板向本组目标群发送。' }), el('span', { class: 'tii-spacer' }),
        el('button', { class: 'tii-btn tii-btn-sm' + (armed ? ' tii-btn-danger' : ''), type: 'button', text: testing ? '正在发送…' : armed ? '确认测试发送' : '立即测试本组', disabled: testing, onclick: () => onTestGroup(sg.id) }));
      body.append(actions); box.append(card);
    });
    box.append(el('button', { class: 'tii-btn tii-btn-soft', type: 'button', text: '＋ 新增发送组', onclick: () => { draft.scheduleGroups.push(newBlankScheduleGroup('发送组' + (draft.scheduleGroups.length + 1))); markDirty(); renderSchedule(); } }));
  }
  function assignTargetGroup(sgIndex, code, checked) {
    if (checked) { for (const sg of draft.scheduleGroups) sg.groupCodes = sg.groupCodes.filter(c => String(c) !== String(code)); const target = draft.scheduleGroups[sgIndex]; if (!target.groupCodes.includes(code)) target.groupCodes.push(code); }
    else draft.scheduleGroups[sgIndex].groupCodes = draft.scheduleGroups[sgIndex].groupCodes.filter(c => String(c) !== String(code));
    markDirty(); renderSchedule();
  }
  function updateRuntimeUI() {
    if (!ui || !stateNow) return;
    for (const sg of (draft ? draft.scheduleGroups : [])) {
      const info = runtimeInfo(sg);
      const next = ui.scheduleList.querySelector('[data-sg-next="' + sg.id + '"]'); if (next) next.textContent = info.next;
      const sub = ui.scheduleList.querySelector('[data-sg-next-sub="' + sg.id + '"]'); if (sub) sub.textContent = info.nextSub;
      const st = ui.scheduleList.querySelector('[data-sg-status="' + sg.id + '"]'); if (st) st.textContent = '状态：' + info.statusText;
      const last = ui.scheduleList.querySelector('[data-sg-last="' + sg.id + '"]'); if (last) last.textContent = info.last;
    }
  }
  function resetArmedTest() { if (armedTest.timer) clearTimeout(armedTest.timer); armedTest.id = ''; armedTest.timer = null; }
  async function onTestGroup(id) {
    if (busyAction) return; if (dirty) { showToast('有尚未保存的修改。请先点击「保存全部修改」，再测试本组。', 'err'); return; }
    if (armedTest.id !== id) {
      resetArmedTest(); armedTest.id = id; renderSchedule(); showToast('将按已保存的模板向本组目标群发送，再次点击即可确认。');
      armedTest.timer = setTimeout(() => { if (armedTest.id === id) { resetArmedTest(); renderSchedule(); } }, 5000); return;
    }
    resetArmedTest(); const sgz = draft.scheduleGroups.find(g => g.id === id); if (!sgz) return; busyAction = 'test:' + id; renderSchedule();
    try {
      const res = await api.testScheduleGroup(id); if (res && res.state) applyFullState(res.state, false); if (!res || !res.ok) throw new Error((res && res.error) || (res.state && res.state.runtime && '发送失败')); showToast('测试发送成功，详见下方运行记录。', 'ok'); }
    catch (e) { showToast('测试发送失败：' + ((e && e.message) || e), 'err'); }
    finally { busyAction = ''; renderSchedule(); updateRuntimeUI(); }
  }

  /* ───────── 运行记录与保存 ───────── */
  function renderLogs() {
    if (!ui || !stateNow) return; const logs = ((stateNow.runtime && stateNow.runtime.logs) || []).slice(-60).reverse(); ui.logsList.innerHTML = '';
    if (!logs.length) { ui.logsList.append(el('div', { class: 'tii-logs-empty', text: '这里会记录设置保存、测试发送、定时发送成功或失败等事件。' })); return; }
    for (const x of logs) ui.logsList.append(el('div', { class: 'tii-log is-' + (x.kind || 'info') }, el('span', { class: 'tii-log-dot' }), el('div', { class: 'tii-log-body' }, el('div', { class: 'tii-log-title', text: x.title || '' }), x.detail ? el('div', { class: 'tii-log-detail', text: x.detail }) : null), el('span', { class: 'tii-log-time', text: formatShort(x.at) })));
  }
  function applyFullState(st, resetDraft) {
    if (!st || !st.ok) return; stateNow = st; revision = st.revision; rememberAvatars(st.config.selectedGroups);
    if (resetDraft !== false || !draft) {
      saved = cleanDraftConfig(st.config); draft = deepClone(saved); dirty = false;
      const ids = new Set(draft.scheduleGroups.map(g => g.id));
      collapsedGroups = new Set([...collapsedGroups].filter(id => ids.has(id)));
      if (!collapseInitialized) {
        // 默认展开第一组，其余发送组折叠为单行摘要，避免多组页面过长。
        draft.scheduleGroups.forEach((g, i) => { if (i > 0) collapsedGroups.add(g.id); });
        collapseInitialized = true;
      }
    }
    renderIdentity(); renderSelectedGroups(); renderTemplateTabs(); if (templateTab === 'display') renderTemplateDisplay(); else renderTemplateEdit(); renderSchedule(); renderLogs(); updateDirtyUI(); renderIdentity();
  }
  async function reloadFull() { try { const st = await api.getState(); if (!st || !st.ok) throw new Error('读取状态失败'); applyFullState(st, true); } catch (e) { showToast((e && e.message) || String(e), 'err'); } }
  async function onSaveAll() {
    if (busyAction) return; busyAction = 'save'; updateDirtyUI(); ui.saveBtn.disabled = true; ui.saveBtn.textContent = '正在保存…'; updateDirtyUI();
    try {
      const payload = deepClone(draft); // previewUrls/avatarDataUrls in the draft are stripped by the backend before persistence
      const res = await api.saveSettings(payload); if (!res || !res.ok) throw new Error((res && res.error) || '保存失败'); applyFullState(res.state, true); showToast('全部设置已保存', 'ok');
    } catch (e) { showToast((e && e.message) || String(e), 'err'); }
    finally { busyAction = ''; ui.saveBtn.disabled = false; ui.saveBtn.textContent = '保存全部修改'; updateDirtyUI(); }
  }
  async function pollStatus() {
    if (!initialized || pollBusy || !active || !stateNow) return; pollBusy = true;
    try {
      const st = await api.getStatus(); if (!st || !st.ok) return;
      const forceReload = st.revision !== revision && !dirty;
      stateNow.global = st.global; stateNow.runtime = st.runtime; stateNow.now = st.now;
      if (forceReload) { const full = await api.getState(); applyFullState(full, true); return; }
      renderIdentity(); updateRuntimeUI(); renderLogs();
    } catch (_) {} finally { pollBusy = false; }
  }

  /* ───────── 设置页挂载 ───────── */
  function mount(tab, navBar, main, original, title, sample) {
    const nav = sample.cloneNode(true); nav.classList.remove('nav-item-active'); nav.classList.add('tii-nav-item'); nav.removeAttribute('data-slug');
    const name = nav.querySelector('.name'); if (name) name.textContent = '定时信息ING'; else nav.textContent = '定时信息ING';
    const oldIcon = nav.querySelector('svg'); if (oldIcon) { const holder = document.createElement('span'); holder.innerHTML = NAV_SVG; const icon = holder.firstElementChild; for (const attr of ['class', 'style']) if (oldIcon.getAttribute(attr)) icon.setAttribute(attr, oldIcon.getAttribute(attr)); oldIcon.replaceWith(icon); }
    const group = document.createElement('div'); group.className = 'nav-bar tii-nav'; group.append(nav); const plusNav = tab.querySelector('.llp-navbar'); if (plusNav && plusNav.parentNode === tab) plusNav.insertAdjacentElement('afterend', group); else tab.append(group);
    const view = el('div', { class: 'q-scroll-view scroll-view--show-scrollbar tii-view' }); main.append(view);
    ui = buildUi(view);
    let titleNode = null; let titleSaved = null;
    nav.addEventListener('click', () => {
      active = true;
      for (const child of main.children) if (child.classList && child.classList.contains('q-scroll-view') && child !== view) child.style.display = 'none';
      view.classList.add('tii-active'); view.style.display = 'block';
      const titleText = [...title.childNodes].find(n => n.nodeType === 3 && n.nodeValue.trim()); if (titleText) { if (titleSaved === null) titleSaved = titleText.nodeValue; titleNode = titleText; titleText.nodeValue = ' 定时信息ING'; }
      tab.querySelectorAll('.nav-item').forEach(item => item.classList.remove('nav-item-active')); nav.classList.add('nav-item-active');
      if (!initialized) { initialized = true; reloadFull(); } else { pollStatus(); }
    });
    tab.addEventListener('click', e => { const item = e.target.closest && e.target.closest('.nav-item'); if (item && item !== nav && active) { active = false; view.classList.remove('tii-active'); view.style.display = 'none'; original.style.display = 'block'; if (titleNode && titleSaved !== null && titleNode.isConnected) titleNode.nodeValue = titleSaved; titleNode = null; titleSaved = null; resetArmedTest(); } }, true);
    setInterval(pollStatus, 1200); setInterval(() => { if (active) updateRuntimeUI(); }, 1000);
  }

  function buildUi(view) {
    const toast = el('div', { class: 'tii-toast', role: 'status', hidden: true });
    const root = el('div', { class: 'tii-root' }); view.append(root, toast);
    const identity = el('header', { class: 'tii-hero' }); const globalNote = el('div', { class: 'tii-global-note' }); root.append(identity, globalNote);

    // 三个主功能区：横版分栏切换；运行记录始终独立显示在下方
    const selected = el('div', { class: 'tii-selected' });
    const groupCard = el('section', { class: 'tii-card tii-main-pane', id: 'tii-pane-groups', role: 'tabpanel', 'aria-labelledby': 'tii-main-tab-groups', 'data-main-pane': 'groups' },
      el('div', { class: 'tii-section-head' }, el('div', { class: 'tii-section-title' }, el('h2', { text: '选择要发送的群聊' }), el('p', { text: '点击「选择群聊」会弹出当前 QQ 的全部群聊，带头像、群昵称和群号，可一次勾选多个群。不需要手动输入群号。' }))),
      el('div', { class: 'tii-group-head' }, el('p', { text: '已选群聊可以分到下方不同的发送组，每组单独设置时间。' }), el('button', { class: 'tii-btn tii-btn-soft', type: 'button', text: '选择群聊', onclick: openGroupModal })), selected);

    const displayPane = el('div', { 'data-pane': 'display' }); const editPane = el('div', { 'data-pane': 'edit', hidden: true });
    const tabsBar = el('div', { class: 'tii-template-tabs', role: 'tablist' });
    const tabDisplay = el('button', { class: 'tii-tab', type: 'button', role: 'tab', 'data-tab': 'display', text: '模板展示页', onclick: () => { templateTab = 'display'; renderTemplatePane(); } });
    const tabEdit = el('button', { class: 'tii-tab', type: 'button', role: 'tab', 'data-tab': 'edit', text: '模板编辑页', onclick: () => { templateTab = 'edit'; renderTemplatePane(); } });
    tabsBar.append(tabDisplay, tabEdit);
    const templateCard = el('section', { class: 'tii-card tii-main-pane', id: 'tii-pane-templates', role: 'tabpanel', 'aria-labelledby': 'tii-main-tab-templates', 'data-main-pane': 'templates', hidden: true },
      el('div', { class: 'tii-section-head' }, el('div', { class: 'tii-section-title' }, el('h2', { text: '图文模板 · 展示与编辑' }), el('p', { text: '展示页仿 QQ 聊天预览发送效果；编辑页可编辑模板1，并按需增加模板2、模板3……每条模板支持仅文本、仅图片或文本+多图；可一次选择多张本地图片，最多 9 张。' }))),
      tabsBar, displayPane, editPane);

    const scheduleList = el('div');
    const scheduleCard = el('section', { class: 'tii-card tii-main-pane', id: 'tii-pane-schedule', role: 'tabpanel', 'aria-labelledby': 'tii-main-tab-schedule', 'data-main-pane': 'schedule', hidden: true },
      el('div', { class: 'tii-section-head' }, el('div', { class: 'tii-section-title' }, el('h2', { text: '发送组与独立定时策略' }), el('p', { text: '把第1步选中的群聊编成一个或多个发送组；每个群只能归属一个发送组，每个发送组都可以单独设置自己的定时模式和时间。' }))),
      scheduleList);

    const mainTabDefs = [{ key: 'groups', label: '选择群聊' }, { key: 'templates', label: '图文模板' }, { key: 'schedule', label: '发送组与定时' }];
    const mainCardMap = { groups: groupCard, templates: templateCard, schedule: scheduleCard };
    const mainTabButtons = {};
    const mainTabs = el('div', { class: 'tii-main-tabs', role: 'tablist', 'aria-label': '插件功能分区' },
      mainTabDefs.map(item => { const button = el('button', { class: 'tii-main-tab', type: 'button', role: 'tab', id: 'tii-main-tab-' + item.key, 'aria-controls': 'tii-pane-' + item.key, 'aria-selected': 'false', text: item.label, onclick: () => setMainPane(item.key) }); mainTabButtons[item.key] = button; return button; }));
    function setMainPane(activeKey) { for (const item of mainTabDefs) { const on = item.key === activeKey; mainTabButtons[item.key].setAttribute('aria-selected', String(on)); mainTabButtons[item.key].setAttribute('tabindex', on ? '0' : '-1'); mainCardMap[item.key].hidden = !on; } }
    setMainPane('groups');
    root.append(mainTabs, groupCard, templateCard, scheduleCard);

    // 4 · 日志
    const logsList = el('div', { class: 'tii-log-list' });
    const clearLogs = el('button', { class: 'tii-link', type: 'button', text: '清空记录', onclick: async () => { try { const res = await api.clearLogs(); if (res && res.ok) stateNow = res.state; renderLogs(); } catch (_) {} } });
    root.append(el('section', { class: 'tii-card' },
      el('div', { class: 'tii-section-head' }, el('div', { class: 'tii-section-title' }, el('h2', { text: '运行记录' }), el('p', { text: '显示最近的保存、测试和定时发送结果。' })), clearLogs), logsList));

    const footerMeta = el('span', { text: 'QQ 9.9.36 · SnowLora 0.3.0 · 定时信息ING v1.1 · 本机运行' }); const openDir = el('button', { class: 'tii-link', type: 'button', text: '打开数据目录', onclick: () => { api.openDataDir().catch(() => {}); } });
    root.append(el('div', { class: 'tii-foot' }, footerMeta, openDir));

    // Modal overlay
    const modalSearch = el('input', { class: 'tii-input', type: 'search', placeholder: '搜索群昵称或群号…', autocomplete: 'off' });
    modalSearch.addEventListener('input', () => { modal.search = modalSearch.value; renderGroupModal(); });
    const modalOverlay = el('div', { class: 'tii-modal-backdrop', hidden: true });
    const modalDialog = el('div', { class: 'tii-modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': '选择群聊' },
      el('div', { class: 'tii-modal-head' }, el('h3', { text: '选择群聊' }), el('button', { class: 'tii-modal-close', type: 'button', text: '×', 'aria-label': '关闭', onclick: closeGroupModal })),
      el('div', { class: 'tii-modal-tools' }, el('p', { class: 'tii-modal-desc', text: '以下是当前 QQ 的全部群聊。点击整行即可勾选，支持同时多选；头像和群聊信息来自本机 QQ，未选中的群不会被发送。' }), modalSearch),
      el('div', { class: 'tii-modal-list' }),
      el('div', { class: 'tii-modal-foot' }, el('span', { class: 'tii-modal-count', text: '已选 0 个群' }), el('div', { class: 'tii-modal-actions' }, el('button', { class: 'tii-btn', type: 'button', text: '取消', onclick: closeGroupModal }), el('button', { class: 'tii-btn tii-btn-primary', type: 'button', text: '确定选择', onclick: confirmGroupSelection })))
    );
    modalOverlay.append(modalDialog); modalOverlay.addEventListener('click', e => { if (e.target === modalOverlay) closeGroupModal(); });
    view.append(modalOverlay);

    // Save bar (dirty tracking)
    const dirtyText = el('span', { class: 'tii-dirty-text', text: '当前修改已保存' }); const saveBtn = el('button', { class: 'tii-btn tii-btn-primary', type: 'button', text: '保存全部修改', disabled: true });
    saveBtn.addEventListener('click', onSaveAll);
    const dirtyBar = el('div', { class: 'tii-dirty-bar', style: 'position:sticky;top:0;z-index:20' }, dirtyText, saveBtn);
    root.insertBefore(dirtyBar, globalNote.nextSibling);

    return { toast, identity, globalNote, selected, displayPane, editPane, tabDisplay, tabEdit, templateTabButtons: [tabDisplay, tabEdit], scheduleList, logsList, modalOverlay, modalList: modalDialog.querySelector('.tii-modal-list'), modalCount: modalDialog.querySelector('.tii-modal-count'), modalSearch, dirtyBar, dirtyText, saveBtn };
  }

  async function waitForMount() {
    for (let i = 0; i < 180; i++) {
      const tab = document.querySelector('.setting-tab'); const navBar = tab && tab.querySelector('.nav-bar'); const main = document.querySelector('.setting-main .setting-main__content'); const original = document.querySelector('.setting-main .q-scroll-view'); const title = document.querySelector('.setting-main .setting-title'); const sample = navBar && navBar.querySelector('.nav-item');
      if (tab && navBar && main && original && title && sample) { if (tab.querySelector('.tii-nav-item')) return; mount(tab, navBar, main, original, title, sample); return; }
      await new Promise(resolve => setTimeout(resolve, 250));
    }
  }
  waitForMount();
})();
