// Club identifiers are shared by the school directory and the database.
const directory = [
  ['fencing', 'Fencing', '', 'Sports', 'Swords', 'Footwork, blade drills and friendly bouts for first-timers and experienced fencers.', 'training competitions equipment'],
  ['basketball', 'Basketball & Badminton Club', '篮羽社团', 'Sports', 'Medal', 'Find a doubles partner, practise your shots or organize a game after school.', 'games training highlights'],
  ['math', 'Math', '数学', 'Academic', 'Ruler', 'Work through a tricky problem together and swap different ways to solve it.', 'homework resources competitions'],
  ['mun', 'MUN', '模拟联合国', 'Academic', 'Globe2', 'Represent a country, write resolutions and practise debating with other delegates.', 'meetings resources'],
  ['jewelry', 'Jewelry Creation Club', '首饰创作社', 'Creative', 'Gem', 'Sketch designs and turn chains, beads and wire into pieces you can wear.', 'meetings resources'],
  ['board-games', 'Board Games', '桌游', 'Social', 'Dices', 'Find a seat at the next game, learn the rules and share your favourite strategies.', 'meetings resources'],
  ['weiqi', 'Weiqi Club', '围棋', 'Academic', 'CircleDot', 'Play Go, review a close match and learn how to read the board.', 'meetings resources'],
  ['perler-beads', 'Perler Beads & Creative Handcraft Club', '拼豆/创意手工', 'Creative', 'Shapes', 'Build a pixel design one bead at a time and trade patterns for your next craft.', 'meetings resources'],
  ['flyball', 'Flyball', '飞球', 'Sports', 'Zap', 'Plan relay practice and sharpen your timing, speed and teamwork.', 'meetings resources'],
  ['enigma', 'Enigma puzzle club', '', 'Academic', 'Lightbulb', 'Bring your toughest riddles, team up on logic puzzles and design new challenges.', 'meetings resources'],
  ['bear-meow', 'Bear Meow Club', '熊喵喵社团', 'Social', 'Heart', 'Meet the Bear Meow crew, share ideas and plan your next club project.', 'meetings resources'],
  ['happy-team', 'Happy team-enjoy & play', '', 'Social', 'PartyPopper', 'Suggest a new group activity and get everyone together for a game.', 'meetings resources']
];
export const clubs = directory.map(([id,name,zh,category,icon,about,topics],index) =>
  ({id,name,zh,category,icon,about,index,channels:['general', ...topics.split(' ')]}));
export const clubById = id => clubs.find(c=>c.id===id);
export const reactions = ['❤️'];
export const slots = ['Nameplates', 'Name colors', 'Page skins', 'Lettering'];
export const lookKeys = ['plate','color','skin','style'];
const catalog = [
  ['night-atlas','Night Atlas',30], ['paper-peaks','Paper Peaks',30], ['tidal-relay','Tidal Relay',30], ['rally-court','Rally Court',30], ['aurora','Northern lights',10], ['sunset','Sunset terrace',10],
  ['cobalt','Cobalt',10],['ember','Burnt orange',10],['lagoon','Lagoon',10],['mulberry','Mulberry',10],['jade','Jade',10],['iris','Iris',10],
  ['blueprint','Drafting table',20],['weave','Cross-stitch',20],['courtline','Court lines',20],['ripple','Wave study',20],['grid','Graph paper',10],['dots','Dot journal',10],
  ['press','Press mono',20],['folio','Book italic',20],['caps','Small caps',20],['double','Double rule',20],['ink','Ink italic',10],['serif','Editorial serif',10]
];
export const goodsList = catalog.map(([id,name,price],index)=>({id,name,price,slot:Math.floor(index/6)}));
export const findGood = id => goodsList.find(item=>item.id===id);
export const oneDay = 86400000;
export const originalChannels=new Map(clubs.map(c=>[c.id,[...c.channels]]));

const originalAbout=new Map(clubs.map(c=>[c.id,c.about]));
const labels={SPORTS:'Sports',ACADEMIC:'Academic',CREATIVE:'Creative',OTHER:'Social',TECHNOLOGY:'Technology'};
// Keep the illustrated school entry. Never alias a legacy permission or post to a different ID.
const legacyMun=new Set();
export const isMunName=name=>['mun','modelunitednations','modelunitednationsmun','mun模拟联合国','模拟联合国']
  .includes(String(name).normalize('NFKC').toLowerCase().replace(/[\s()_.-]/g,''));
export const directoryId=id=>legacyMun.has(id)?'mun':id;
export function loadClubDirectory(rows){
  legacyMun.clear();
  clubs.splice(originalChannels.size);
  for(const c of clubs){c.channels=[...originalChannels.get(c.id)];c.about=originalAbout.get(c.id);}
  for(const row of rows){
    const data=row.data(),id=row.id;
    if(!/^[a-zA-Z0-9_-]{1,128}$/.test(id))continue;
    if(!originalChannels.has(id)&&isMunName(data.name)){legacyMun.add(id);continue;}
    const channels=Array.isArray(data.channels)?data.channels.map(ch=>ch?.id).filter(ch=>typeof ch==='string'&&/^[\p{L}\d_-]{1,30}$/u.test(ch)):[];
    const c=clubById(id);
    if(c){
      if(channels.length)c.channels=channels;
      if(typeof data.description==='string'&&data.description.trim())c.about=data.description;
    }else if(typeof data.name==='string'&&data.name.trim()){
      clubs.push({id,name:data.name,zh:'',category:Object.hasOwn(labels,data.category)?labels[data.category]:'Social',icon:'Sparkles',
        about:String(data.description||''),channels:channels.length?channels:['general'],mark:String(data.icon||'✦'),index:clubs.length,custom:true});
    }
  }
}
