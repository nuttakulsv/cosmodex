// Starts the explorer from the configuration the Godot export writes into index.html.
const config = JSON.parse(document.getElementById('godot-config').textContent);
const overlay = document.getElementById('status');
const bar = document.getElementById('bar');
const note = document.getElementById('note');
const amount = document.getElementById('amount');
// User arguments follow "--": the page's origin for fetching surface maps, reduced motion,
// and a body to open from a link such as /explore/#saturn.
const extra = ['origin=' + location.origin];
if (matchMedia('(prefers-reduced-motion: reduce)').matches) extra.push('reduced-motion');
let linked = '';
try {
  linked = decodeURIComponent(location.hash.slice(1)).toLowerCase();
} catch {}
if (/^[a-z0-9][a-z0-9-]{0,80}$/.test(linked)) extra.push('open=' + linked);
config.args = [...(config.args || []), '--', ...extra];
function fail(text) {
  overlay.classList.add('failed');
  note.textContent = text;
}
const missing = Engine.getMissingFeatures({ threads: false });
if (missing.length) {
  fail('This browser lacks ' + missing.join(', ') + '. Try the latest Chrome, Edge, Firefox or Safari.');
} else {
  try {
    await new Engine(config).startGame({
      onProgress(current, total) {
        if (total > 0) {
          bar.value = current / total;
          amount.textContent = Math.round((100 * current) / total) + '%';
        }
      },
    });
    overlay.classList.add('gone');
    setTimeout(() => overlay.remove(), 700);
  } catch (error) {
    console.error(error);
    fail('The explorer could not start. Reload the page to try again (' + (error?.message ?? error) + ').');
  }
}
