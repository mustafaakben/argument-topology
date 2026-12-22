// ---- share: this same page, with the map inside ----
function localStorageHas(k) {
  try {
    return localStorage.getItem(k) !== null;
  } catch {
    return false;
  }
}
function buildShare(mode, answers) {
  const map = JSON.parse(JSON.stringify(data()));
  if (!answers) map.nodes.forEach(n => delete n.answer);
  const pack = JSON.stringify({
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    mode,
    map,
    ...(mine.length && $('withMine').checked ? { templates: mine } : {})
  }).replace(/</g, '\\u003c');
  const open = '<script id="embeddedMap" type="application/json">',
    at = SOURCE.indexOf(open) + open.length,
    end = SOURCE.indexOf('</' + 'script>', at);
  const title = document.createElement('i');
  title.textContent = map.title;
  return (
    '<!doctype html>\n' +
    (SOURCE.slice(0, at) + pack + SOURCE.slice(end)).replace(
      /<title>[^<]*<\/title>/,
      () => '<title>' + title.innerHTML + '</title>'
    )
  );
}
function openShare() {
  finishEdit();
  if (!nodes.length) {
    status('Add a note first, then share.');
    return;
  }
  $('shareAnswers').hidden = !nodes.some(n => n.answer);
  $('shareReading').hidden = !reading;
  $('shareMine').hidden = !mine.length;
  $('sharePuzzle').hidden = !puzzle;
  $('shareDialog').showModal();
}
$('shareGo').onclick = () => {
  const mode = document.querySelector('[name=shareMode]:checked').value;
  saveBlob(new Blob([buildShare(mode, $('keepAnswers').checked)], { type: 'text/html' }), fileName('.html'));
  $('shareDialog').close();
  status('Page saved to your downloads. Send that one file.');
};
async function restoreShared() {
  if (
    await ask({ title: 'Restore the shared original?', message: 'Your current map is saved as a version first.', ok: 'Restore' })
  )
    loadMap(valid(EMBED.map));
}
// ---- print ----
function printMap() {
  const image = exportSVG();
  if (!image) return;
  const sheet = $('printSheet'),
    pic = document.createElement('img');
  sheet.replaceChildren(uiText('h1', $('name').value), pic, outlineSheet());
  pic.onload = () => window.print();
  pic.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(image.svg);
}
window.addEventListener('afterprint', () => $('printSheet').replaceChildren());
