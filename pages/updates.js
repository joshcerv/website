PAGES.updates = {
  grid: Array(36).fill('[ ]'.repeat(28)),
  rowColor: {0:'#ea3323'},
  links: [{row:35,startCol:1,endCol:4,to:'home'}]
};

(() => {
  const entries = [
    {date:"12/23/26", text:["MERRY CHRISTMAS"]},
    {date:"12/21/26", text:["ADDED A MYSTERY COUNTDOWN TO THE HOME PAGE."]},
    {date:"12/21/26", text:["ADDED DISPLAY OPTIONS AND MOBILE IMPROVEMENTS."]},
    {date:"12/20/26", text:["THE LOGBOOK IS NOW OPEN. LEAVE YOUR INITIALS!"]},
    {date:"12/19/26", text:["REDESIGNED THE HOME PAGE AND UPDATED NAVIGATION."]},
    {date:"9/1/26", text:["UPDATED THE WEBSITE AND", "CLEANED UP BUGS."]},
    {date:"8/31/26", text:["ADDED MORE BUTTONS."]},
  ];

  const page = PAGES.updates;
  const top = 5, bottom = 29;
  const height = bottom - top + 1;
  const line = text => '[' + [...text.padEnd(28)].join('][') + ']';
  page.grid[0] = PAGES.home.grid[0];
  page.grid[1] = line('          UPDATES');
  page.grid[35] = line(' BACK');

  // Keep spacing and colors attached to the content as it moves.
  const rows = [];
  for (const entry of entries) {
    rows.push({text:' ' + entry.date, color:'#ffff54'}, {});
    // Reserve two columns on each side of the 28-column grid.
    const width = 28 - 4;
    let text = '';
    for (let word of entry.text.join(' ').split(/\s+/)) {
      if (text && text.length + 1 + word.length > width) {
        rows.push({text:'  ' + text});
        text = '';
      }
      while (word.length > width) {
        rows.push({text:'  ' + word.slice(0, width)});
        word = word.slice(width);
      }
      text = text ? text + ' ' + word : word;
    }
    if (text) rows.push({text:'  ' + text});
    rows.push({}, {});
  }
  while (rows.length < height - 1) rows.push({});
  rows.push({text:'     NO FURTHER UPDATES', color:'#75fbfd'});

  const maxOffset = Math.max(0, rows.length - height);
  let offset = 0;
  let hintRow = null;
  const down={holdScroll:true,row:bottom+1,startCol:13,endCol:14,label:'Scroll down one line',action:()=>move(1)};
  page.links.push(down);
  page.paint = () => {
    const button=linkNodes[page.links.indexOf(down)];
    if(button)button.hidden=hintRow===null;
    if (hintRow === null) return;
    gridCtx.fillStyle = (touchPress?.link||hoveredLink)===down ? LINK_YELLOW : '#75fbfd';
    for (let i = 0; i < 4; i++) {
      gridCtx.fillRect(108 + i, hintRow * 8 + 2 + i, 8 - 2 * i, 1);
    }
  };
  function draw() {
    const showHint = offset < maxOffset;
    hintRow = showHint ? down.row : null;
    for (let i = 0; i < height; i++) {
      const row = showHint && i === height - 1 ? null : rows[offset + i];
      page.grid[top + i] = line(row?.text || '');
      page.rowColor[top + i] = row?.color;
    }
  }
  draw();

  function move(count) {
    const next = Math.max(0, Math.min(maxOffset, offset + count));
    if (next === offset) return;
    offset = next;
    draw();
    GRID_CELLS = cellsFor('updates');
    renderGrid();
  }

  // Accumulate fine trackpad movements before advancing a whole row.
  let remainder = 0, lastWheel = 0;
  window.addEventListener('wheel', event => {
    if (currentPage !== 'updates' || event.ctrlKey || !event.deltaY) return;
    event.preventDefault();
    if (event.timeStamp - lastWheel > 180 || remainder * event.deltaY < 0) remainder = 0;
    lastWheel = event.timeStamp;
    if (event.deltaMode || Math.abs(event.deltaY) >= 40) {
      remainder = 0;
      move(Math.sign(event.deltaY));
      return;
    }
    remainder += event.deltaY;
    if (Math.abs(remainder) >= 40) {
      const step = Math.sign(remainder);
      remainder -= step * 40;
      move(step);
    }
  }, {passive:false});

  let touchY;
  window.addEventListener('touchstart', event => {
    touchY = currentPage === 'updates' && event.touches.length === 1
      ? event.touches[0].clientY : undefined;
  }, {passive:true});
  window.addEventListener('touchmove', event => {
    if (currentPage !== 'updates' || touchY === undefined || event.touches.length !== 1) return;
    event.preventDefault();
    const rowHeight = tileH / page.grid.length;
    const steps = Math.trunc((touchY - event.touches[0].clientY) / rowHeight);
    touchY -= steps * rowHeight;
    move(steps);
  }, {passive:false});

  window.addEventListener('keydown', event => {
    if (currentPage !== 'updates' || event.altKey || event.ctrlKey || event.metaKey) return;
    const steps = {ArrowUp:-1, ArrowDown:1, Home:-maxOffset, End:maxOffset,
      PageUp:-height, PageDown:height}[event.key];
    if (steps === undefined) return;
    event.preventDefault();
    move(steps);
  });
})();
