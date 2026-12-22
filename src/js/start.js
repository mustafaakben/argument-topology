function addStarter(firstOpen = false) {
  if (!firstOpen) {
    finishEdit();
    commit();
    $('gallery').close();
    if (connecting) endConnect();
  }
  const empty = !nodes.length;
  if (empty && (!$('name').value || $('name').value === 'Untitled argument')) $('name').value = 'AI feedback in class';
  const left = empty ? 0 : Math.max(...nodes.map(n => n.x + (n.w || 188))) + 145;
  const vertical = empty && canvas.clientWidth < 720 && canvas.clientHeight > canvas.clientWidth;
  const positions = vertical
    ? [
        [0, 0],
        [230, 0],
        [115, 228],
        [115, 450]
      ]
    : [
        [0, 0],
        [0, 224],
        [355, 112],
        [710, 112]
      ];
  const argument = argumentNames().length ? uniqueArgument('AI feedback in class') : undefined;
  const ids = [
    ['Premise', 'AI can flag an unclear sentence while a student is still drafting.'],
    ['Counterargument', 'Students may accept a rewrite without understanding what was unclear.'],
    ['Claim', 'Students should be able to use AI feedback on first drafts.'],
    ['Conclusion', 'Allow AI feedback, but ask students to explain one suggestion they accepted or rejected.']
  ].map(([type, text], i) => {
    const id = uid(),
      [x, y] = positions[i];
    nodes.push({ id, argument, type, text, w: vertical ? 202 : 232, x: left + x, y });
    return id;
  });
  for (const [a, b, type] of [
    [0, 2, 'Supports'],
    [1, 2, 'Qualifies'],
    [2, 3, 'Leads to']
  ]) {
    edges.push({ id: eid(), from: ids[a], to: ids[b], type, label: '' });
  }
  selection.clear();
  selected = null;
  picked = null;
  render();
  fit();
  after();
}
$('starter').onclick = () => addStarter();
