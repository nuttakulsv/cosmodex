export const styles = `
:root{color-scheme:light dark;--bg:#f6f6fb;--paper:#fff;--ink:#1f2036;--muted:#545773;--line:#d6dfe4;--edge:#777a92;--brand:#5341b3;--link:#4938a1;--wash:#f0eefb;--warn:#854400;--bad:#a52c27;--good:#196649}
*{box-sizing:border-box}
[hidden]{display:none!important}
body{margin:0;font:16px/1.55 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:var(--ink);background:var(--bg);overflow-wrap:anywhere}
.wrap{width:min(1104px,100% - 48px);margin:auto}
header,footer{background:var(--paper);border-bottom:1px solid var(--line)}
.bar,.brand,nav,.line,.actions,#examples,footer .wrap{display:flex;align-items:center;gap:16px;flex-wrap:wrap}
.bar{padding:16px 0;gap:8px}
.brand,.brand:hover{gap:8px;font-weight:750;letter-spacing:-.8px;font-size:22px;color:var(--ink);text-decoration:none}
.mark{display:grid;place-items:center;color:white;background:var(--brand);border-radius:10px;width:36px;height:36px}
.version,#current{font-size:13px;font-weight:500;color:var(--muted);letter-spacing:0}
nav{margin-inline-start:auto;gap:24px}
a{color:var(--link);text-underline-offset:4px}
nav a{color:var(--muted);font-size:14px;font-weight:550;text-decoration:none}
nav a:hover{text-decoration:underline;color:var(--link)}
.repo{display:inline-flex;align-items:center;gap:8px;padding:8px 16px;min-height:40px;border-radius:24px;background:var(--ink);color:var(--paper);font-size:14px;font-weight:650;text-decoration:none}
.repo:hover{background:var(--brand);color:white}
.repo svg{fill:currentColor}
.intro{padding:40px 0 24px}
h1,h2,h3,h4,p{margin:0}
h1,h2,h3{line-height:1.2;letter-spacing:-.035em}
h1{font-size:clamp(32px,4vw,48px);font-weight:720}
h2{font-size:26px}
p{color:var(--muted);margin-top:8px}
.intro p{font-size:18px}
.tool,.notes section,#sources,.endpoint{background:var(--paper);border:1px solid var(--line);border-radius:16px}
.tool{box-shadow:0 4px 16px #12232c06}
.tabs{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));border-bottom:1px solid var(--line);padding:0 16px}
button,input,select{font:inherit;color:inherit;border:1px solid var(--edge);border-radius:8px;background:var(--paper);min-width:0;padding:8px 12px;min-height:44px}
button,summary,select{cursor:pointer}
button{font-size:14px;font-weight:600;transition:background-color .15s}
button:hover{background:var(--wash);border-color:var(--brand)}
button:disabled{cursor:default;opacity:.55}
.tabs button{padding:16px 8px;background:transparent;color:var(--muted);border:none;border-bottom:3px solid transparent;border-radius:0;font-size:15px}
button[aria-pressed=true],.tabs button:hover{color:var(--link);border-color:var(--brand)}
:focus-visible{outline:3px solid var(--link);outline-offset:3px}
.workspace{display:grid;grid-template-columns:minmax(0,1.12fr) minmax(0,1fr);gap:32px;padding:32px}
form,.workspace>*{min-width:0}
form>div:not(.actions),#rows,fieldset,.result,#answer{display:grid;gap:16px;align-content:start;grid-template-columns:minmax(0,1fr)}
label,legend,h4{font-size:14px;font-weight:630}
input,select{display:block;font-size:16px;font-weight:400;width:100%;margin-top:6px}
input::placeholder{color:var(--muted)}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:end;grid-template-columns:repeat(2,minmax(0,1fr))}
.hint,small,.credit,.desc,#feedback{font-size:14px;color:var(--muted)}
.hint{margin-top:-8px}
.actions{gap:8px;margin-top:24px}
.primary{color:white;background:var(--brand);border-color:var(--brand);padding-inline:24px;flex:1}
.primary:hover{background:#4938a1}
summary{font-weight:600;color:var(--link);padding:16px 0}
.result{border-radius:12px;background:var(--wash);padding:24px;align-content:start;gap:24px}
.result h2{font-size:clamp(22px,2.2vw,28px);line-height:1.25}
.result p{margin-top:0}
.result button{text-align:start}
.eyebrow,.method{color:var(--link);font-size:12px;letter-spacing:.08em;text-transform:uppercase;font-weight:750}
.skip{position:absolute;inset-block-start:-120px;inset-inline-start:8px;background:var(--paper);padding:12px;z-index:5}
.skip:focus{inset-block-start:8px}
a,summary{min-height:24px;min-width:24px}
a{display:inline-block;max-width:100%;vertical-align:top}
[aria-invalid=true]{border:2px solid var(--bad)}
#form-error:not(:empty){color:var(--bad);font-weight:600;margin-top:16px}
#form-error:empty{margin:0}
#sources h3{margin-top:16px;font-size:16px}
pre,code{direction:ltr;unicode-bidi:isolate}
label,.lookup,.line>*,details,button,summary,pre,.pair>*,.tabs>*{min-width:0;max-width:100%}
button{overflow-wrap:anywhere}
@media(prefers-reduced-motion:reduce){*{transition:none!important;scroll-behavior:auto!important}}
@media(forced-colors:active){:focus-visible{outline-color:Highlight}button[aria-pressed=true]{border-color:Highlight}}
#examples,#raw{border-top:1px solid var(--line);padding:16px 32px;font-size:14px;gap:8px}
#examples strong{margin-inline-end:8px}
.chip{border:1px solid var(--line);border-radius:24px;min-height:36px;font-weight:500;font-size:13px}
#raw summary{padding:0}
#raw .inside{padding:16px 0 0}
#feedback:not(:empty){display:block;padding:8px 32px 16px}
#endpoints{margin:56px 0 32px}
#endpoints>p{max-width:88ch;margin-bottom:16px}
#endpoints>h3{margin:32px 0 8px}
.line,footer .wrap{justify-content:space-between}
.endpoint{margin-top:8px;border-radius:10px}
.endpoint summary{padding:16px 24px;color:var(--ink)}
.method{display:inline-block;width:56px}
.desc{font-weight:400;margin-inline-start:16px}
.inside{padding:0 24px 16px}
.scroll{overflow:auto}
table{width:100%;border-collapse:collapse;font-size:14px}
th,td{padding:12px 8px;text-align:start;border-bottom:1px solid var(--line);vertical-align:top}
th{font-weight:600}
code,pre{font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:.9em}
pre{background:var(--bg);padding:16px;white-space:pre-wrap;max-height:360px;overflow:auto;border-radius:8px}
h4{margin-top:16px}
.notes{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.notes section,#sources{padding:24px}
.notes h2,#sources h2{font-size:20px}
#sources{margin:16px 0 48px}
footer{border-top:1px solid var(--line);padding:24px 0;font-size:14px}
@media(max-width:920px){.workspace{gap:16px;padding:24px}nav{gap:16px}.tabs button{font-size:14px}.desc{display:block;margin:4px 0 0 16px}}
@media(max-width:760px){.wrap{width:calc(100% - 32px)}.workspace,.notes{grid-template-columns:minmax(0,1fr)}.workspace,.result,.inside,#examples,#raw,.notes section,#sources{padding:16px}.tabs{grid-template-columns:1fr 1fr;padding:0 8px}nav{width:100%;margin:8px 0 0;gap:8px 16px;order:1}.repo{margin-inline-start:auto}.intro{padding:24px 0 16px}.intro p{font-size:16px}.pair{gap:8px}.endpoint summary{padding:16px}#endpoints{margin:32px 0 24px}.method{width:auto;margin-inline-end:8px}#examples strong{width:100%}.chip{font-size:14px}.line{gap:8px}input,select{padding-inline:8px}fieldset{padding:8px}th,td{min-width:0;overflow-wrap:anywhere}.result .pair{grid-template-columns:minmax(0,1fr)}}
@media(max-width:440px){
.pair,.tabs{grid-template-columns:minmax(0,1fr)}
.tabs{padding:0}
.tabs button{padding:12px}
.actions,.actions button{width:100%}
th,td{padding:8px 4px}
table{table-layout:fixed}
}
@media(prefers-color-scheme:dark){:root{--bg:#10101f;--paper:#1a1b2d;--ink:#f0f6f9;--muted:#b8c8d2;--line:#344956;--edge:#9894ba;--wash:#272442;--link:#c4bbff;--warn:#ffcc89;--bad:#ffaba5;--good:#8fe3c1}button[aria-pressed=true]{border-color:var(--link)}}

.result{gap:12px}
#answer{max-height:360px;overflow:auto;padding:4px;gap:8px}
#answer button{display:flex;align-items:center;justify-content:space-between;gap:12px}
#answer small{font-weight:400}
#request{font-size:14px}
#answer p{color:var(--ink)}
.tool .tabs button:focus-visible{outline-offset:-4px}
#raw summary{min-height:32px}
nav a,.chip{display:inline-flex;align-items:center}
a.chip{text-decoration:none;padding:6px 12px}
a.chip:hover{background:var(--wash)}
#sources a{display:inline}
@media(max-width:440px){.tabs{grid-template-columns:1fr 1fr}}
`;
