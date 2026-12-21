PAGES.options = {
  grid: Array(36).fill('[ ]'.repeat(28)),
  rowColor: {0:'#ea3323',14:'#ea3323',20:'#75fbfd',24:'#75fbfd',28:'#75fbfd'},
  links: []
};

const displayPrefs = (() => {
  const prefs = {stars:true, twinkle:true, blink:true};
  const page = PAGES.options;
  function line(row, label, start=Math.floor((28-label.length)/2)){
    page.grid[row]='['+[...(' '.repeat(start)+label).padEnd(28)].join('][')+']';
  }
  page.grid[0]=PAGES.home.grid[0];
  line(1,'OPTIONS');
  line(14,'-- DISPLAY --');
  line(35,'BACK',1);
  for(const [setting,row,label] of [['stars',20,'FALLING STARS'],['twinkle',24,'BLINKING STARS'],['blink',28,'BLINKING !!!']]){
    const key='joshcerv.display.'+setting;
    try {prefs[setting]=localStorage.getItem(key)!=='off';}catch{}
    function apply(){
      line(row,label.padEnd(16)+(prefs[setting]?' ON':'OFF'),4);
    }
    apply();
    page.links.push({row,startCol:prefs[setting]?21:20,endCol:22,label,setting,
      action(){
        prefs[setting]=!prefs[setting];
        try{localStorage.setItem(key,prefs[setting]?'on':'off');}catch{}
        apply();
        this.startCol=prefs[setting]?21:20;
        linkNodes[page.links.indexOf(this)].setAttribute('aria-pressed',String(prefs[setting]));
        GRID_CELLS=cellsFor('options');
        renderGrid();
      }
    });
  }
  page.links.push({row:35,startCol:1,endCol:4,to:'home',label:'Back'});
  return prefs;
})();
