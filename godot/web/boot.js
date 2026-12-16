// Starts the explorer from the configuration the Godot export writes into index.html.
const config = JSON.parse(document.getElementById('godot-config').textContent);
const overlay = document.getElementById('status');
const bar = document.getElementById('bar');
const note = document.getElementById('note');
const amount = document.getElementById('amount');
if (matchMedia('(prefers-reduced-motion: reduce)').matches) config.args = [...(config.args || []), '--', 'reduced-motion'];
function fail(text) {
  overlay.classList.add('failed');
  note.textContent = text;
}
const missing = Engine.getMissingFeatures({ threads: false });
if (missing.length) {
  fail('เบราว์เซอร์นี้ยังขาด ' + missing.join(', ') + ' ลองเปิดด้วย Chrome, Edge, Firefox หรือ Safari รุ่นล่าสุด');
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
    fail('เปิดยานสำรวจไม่สำเร็จ ลองโหลดหน้านี้ใหม่ (' + (error?.message ?? error) + ')');
  }
}
