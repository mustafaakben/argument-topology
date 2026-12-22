// ---- Help me choose: two or three plain questions ----
let galQuiz = null;
const QUIZ = {
  q: 'What does your argument need to do?',
  a: [
    [
      'Take people through a line of reasoning',
      {
        q: 'How do the steps connect?',
        a: [
          [
            'Each idea leads to the next',
            {
              q: 'How many steps does it take?',
              a: [
                ['A few', 'Simple sequential'],
                ['Many', 'Extended sequential']
              ]
            }
          ],
          ['Every step must happen, or it fails', 'Necessary-condition chain'],
          ['From a problem to a solution', 'Problem-gap-mechanism-resolution']
        ]
      }
    ],
    [
      'Give reasons for one point',
      {
        q: 'How strong is each reason?',
        a: [
          [
            'Each one can stand alone',
            {
              q: 'What kind of reasons are they?',
              a: [
                ['Two separate reasons', 'Independent double support'],
                ['Three separate reasons', 'Independent triple support'],
                ['Different routes to the same result', 'Sufficient-pathway structure']
              ]
            }
          ],
          ['They only work together', 'Joint support'],
          ['Each is small, but they add up', 'Accumulative support'],
          ['They establish one shared point first', 'Convergent support']
        ]
      }
    ],
    [
      'Follow one idea in several directions',
      {
        q: 'What happens along the way?',
        a: [
          ['It splits into two separate lines', 'Bifurcated'],
          [
            'It splits and comes back together',
            {
              q: 'How does it split?',
              a: [
                ['Into two paths', 'Bifurcate-and-merge'],
                ['Into three paths', 'Three-branch convergence'],
                ['It happens twice', 'Multi-stage branch-and-merge']
              ]
            }
          ],
          ['One cause works in several ways', 'Parallel mechanisms'],
          ['I need to set the scene first', 'Sequential with branches'],
          ['The answer depends on conditions', 'Conditional branch']
        ]
      }
    ],
    [
      'Handle doubt or detail',
      {
        q: 'What do you need to add?',
        a: [
          ['A reply to an objection', 'Counterargument-and-resolution'],
          ['Extra support for one step', 'Nested argument'],
          ['Reasons, an objection and a reply', 'Integrated multi-chain']
        ]
      }
    ]
  ]
};
function drawQuiz(body) {
  let at = QUIZ;
  const said = [];
  for (const i of galQuiz) {
    said.push(at.a[i][0]);
    at = at.a[i][1];
  }
  const box = uiText('div', '', 'quiz'),
    nav = uiText('div', '', 'reviewRow');
  if (said.length) box.append(uiText('p', said.join('  ›  '), 'quizPath'));
  if (typeof at === 'string') {
    const [title, , when] = TINFO[at];
    box.append(
      uiText('p', 'A good fit'),
      uiText('h3', title),
      uiText('p', when + '. See the preview, or go back and change an answer.')
    );
  } else {
    box.append(uiText('h3', at.q));
    at.a.forEach(([label, next], i) => {
      const b = uiAction(label, () => {
        galQuiz = [...galQuiz, i];
        if (typeof next === 'string') {
          galPick = next;
          galEx = 0;
        }
        drawGallery();
        ($('galBody').querySelector('.quizA') || $('galView').querySelector('.primary'))?.focus();
      });
      b.className = 'quizA';
      box.append(b);
    });
  }
  if (said.length)
    nav.append(
      uiAction('← Back', () => {
        galQuiz = galQuiz.slice(0, -1);
        drawGallery();
      })
    );
  nav.append(
    uiAction('See all templates', () => {
      galQuiz = null;
      galGroup = 'all';
      drawGallery();
      document.querySelector('.tplCard[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' });
    })
  );
  box.append(nav);
  body.append(box);
}
