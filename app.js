
const STORAGE='traVoiceBoardV6';
const DEFAULTS={
  station:'板橋', timetableVersion:'auto', displayLanguage:'zh', languageInterval:5, filter:'all', liveMode:true, simTime:'11:00', rowCount:4,
  southPlatform:'1',southSide:'A',northPlatform:'2',northSide:'B',
  autoVoice:false,leadMinutes:5,voiceZh:true,voiceEn:true,voiceRate:.9,voicePitch:1,voiceVolume:1,voiceZhName:'',voiceEnName:'',
  fontScale:1,brightness:1,compactMode:false,
  tickerMode:'next',tickerSpeed:65,tickerPause:2,
  southNotice:'歡迎搭乘臺灣鐵路，請提早候車。',
  northNotice:'請留意月台廣播及列車動態。',
  zhTemplate:'各位旅客您好，第{platform}月台{side}側，即將進站的是{time}，開往{destination}{trainNoSpoken}次{trainType}的列車快要開了，還沒上車的旅客，請趕快上車。',
  enTemplate:'Attention please. The train departing from Platform {platform}{side} at {time}, bound for {destinationEn}, is {trainTypeEn}, train number {trainNoSpoken}. The train will depart shortly. Passengers who have not boarded, please board immediately.',
  overrides:{}, customTrains:[]
};
let cfg=loadCfg(),baseTrains=[],datasets={},activeDataset=null,voiceReady=false,announced=new Set(),activeLanguage='zh',languageTimer=null,tickerControllers={};

const $=s=>document.querySelector(s);
const stationEn={
 '基隆':'Keelung','七堵':'Qidu','南港':'Nangang','松山':'Songshan','臺北':'Taipei','台北':'Taipei',
 '板橋':'Banqiao','樹林':'Shulin','桃園':'Taoyuan','中壢':'Zhongli','新竹':'Hsinchu','竹南':'Zhunan',
 '苗栗':'Miaoli','臺中':'Taichung','台中':'Taichung','彰化':'Changhua','嘉義':'Chiayi','臺南':'Tainan',
 '台南':'Tainan','高雄':'Kaohsiung','新左營':'Xinzuoying','潮州':'Chaozhou','屏東':'Pingtung',
 '花蓮':'Hualien','臺東':'Taitung','台東':'Taitung','宜蘭':'Yilan','蘇澳':'Su’ao','和平':'Heping',
 '瑞芳':'Ruifang','斗六':'Douliu','員林':'Yuanlin','沙鹿':'Shalu','后里':'Houli'
};
const typeEn=t=>t.includes('普悠瑪')?'Puyuma Express':t.includes('太魯閣')?'Taroko Express':t.includes('自強')?'Tze-Chiang Limited Express':t.includes('莒光')?'Chu-Kuang Express':t.includes('區間快')?'Fast Local Train':t.includes('區間')?'Local Train':t;
const LANGS=['zh','en','ja','ko'];
const uiText={
 zh:{
  stationSuffix:'站 LED 發車資訊',southTitle:'南下列車資訊',southSubtitle:'Southbound',
  northTitle:'北上列車資訊',northSubtitle:'Northbound',
  trainNo:'車次',trainType:'車種',departure:'開車',destination:'終點',platform:'月台',status:'狀態',
  onTime:'準點',departing:'即將發車',minutes:m=>`${m}分`,
  southNotice:'歡迎搭乘臺灣鐵路，請提早候車。',northNotice:'請留意月台廣播及列車動態。'
 },
 en:{
  stationSuffix:' Station LED Departures',southTitle:'Southbound Trains',southSubtitle:'Southbound',
  northTitle:'Northbound Trains',northSubtitle:'Northbound',
  trainNo:'Train No.',trainType:'Service',departure:'Departure',destination:'Destination',platform:'Platform',status:'Status',
  onTime:'On time',departing:'Departing',minutes:m=>`${m} min`,
  southNotice:'Welcome aboard Taiwan Railway. Please arrive at the platform early.',
  northNotice:'Please pay attention to platform announcements and train information.'
 },
 ja:{
  stationSuffix:'駅 LED 発車案内',southTitle:'南行列車案内',southSubtitle:'Southbound',
  northTitle:'北行列車案内',northSubtitle:'Northbound',
  trainNo:'列車番号',trainType:'種別',departure:'発車',destination:'行先',platform:'番線',status:'状態',
  onTime:'定刻',departing:'まもなく発車',minutes:m=>`${m}分`,
  southNotice:'台湾鉄道をご利用いただきありがとうございます。お早めにホームへお越しください。',
  northNotice:'ホームの放送と列車運行情報にご注意ください。'
 },
 ko:{
  stationSuffix:'역 LED 출발 안내',southTitle:'남행 열차 안내',southSubtitle:'Southbound',
  northTitle:'북행 열차 안내',northSubtitle:'Northbound',
  trainNo:'열차 번호',trainType:'열차 종류',departure:'출발',destination:'행선지',platform:'승강장',status:'상태',
  onTime:'정시',departing:'곧 출발',minutes:m=>`${m}분`,
  southNotice:'타이완 철도를 이용해 주셔서 감사합니다. 미리 승강장으로 이동해 주세요.',
  northNotice:'승강장 안내 방송과 열차 운행 정보를 확인해 주세요.'
 }
};
const stationNames={
 '板橋':{en:'Banqiao',ja:'板橋',ko:'반차오'},
 '基隆':{en:'Keelung',ja:'基隆',ko:'지룽'},
 '七堵':{en:'Qidu',ja:'七堵',ko:'치두'},
 '南港':{en:'Nangang',ja:'南港',ko:'난강'},
 '松山':{en:'Songshan',ja:'松山',ko:'쑹산'},
 '臺北':{en:'Taipei',ja:'台北',ko:'타이베이'},'台北':{en:'Taipei',ja:'台北',ko:'타이베이'},
 '萬華':{en:'Wanhua',ja:'万華',ko:'완화'},
 '樹林':{en:'Shulin',ja:'樹林',ko:'수린'},
 '桃園':{en:'Taoyuan',ja:'桃園',ko:'타오위안'},
 '中壢':{en:'Zhongli',ja:'中壢',ko:'중리'},
 '新竹':{en:'Hsinchu',ja:'新竹',ko:'신주'},
 '竹南':{en:'Zhunan',ja:'竹南',ko:'주난'},
 '苗栗':{en:'Miaoli',ja:'苗栗',ko:'먀오리'},
 '臺中':{en:'Taichung',ja:'台中',ko:'타이중'},'台中':{en:'Taichung',ja:'台中',ko:'타이중'},
 '彰化':{en:'Changhua',ja:'彰化',ko:'장화'},
 '嘉義':{en:'Chiayi',ja:'嘉義',ko:'자이'},
 '臺南':{en:'Tainan',ja:'台南',ko:'타이난'},'台南':{en:'Tainan',ja:'台南',ko:'타이난'},
 '高雄':{en:'Kaohsiung',ja:'高雄',ko:'가오슝'},
 '新左營':{en:'Xinzuoying',ja:'新左営',ko:'신쭤잉'},
 '屏東':{en:'Pingtung',ja:'屏東',ko:'핑둥'},
 '潮州':{en:'Chaozhou',ja:'潮州',ko:'차오저우'},
 '花蓮':{en:'Hualien',ja:'花蓮',ko:'화롄'},
 '臺東':{en:'Taitung',ja:'台東',ko:'타이둥'},'台東':{en:'Taitung',ja:'台東',ko:'타이둥'},
 '宜蘭':{en:'Yilan',ja:'宜蘭',ko:'이란'},
 '蘇澳':{en:'Su’ao',ja:'蘇澳',ko:'쑤아오'},
 '瑞芳':{en:'Ruifang',ja:'瑞芳',ko:'루이팡'},
 '斗六':{en:'Douliu',ja:'斗六',ko:'더우류'},
 '員林':{en:'Yuanlin',ja:'員林',ko:'위안린'},
 '沙鹿':{en:'Shalu',ja:'沙鹿',ko:'사루'},
 '后里':{en:'Houli',ja:'后里',ko:'허우리'},
 '北湖':{en:'Beihu',ja:'北湖',ko:'베이후'},
 '壽豐':{en:'Shoufeng',ja:'寿豊',ko:'서우펑'}
};
const trainTypeNames={
 '自強3000':{en:'Tze-Chiang 3000',ja:'自強3000',ko:'쯔창 3000'},
 '自強':{en:'Tze-Chiang',ja:'自強号',ko:'쯔창호'},
 '普悠瑪':{en:'Puyuma',ja:'プユマ号',ko:'푸유마호'},
 '太魯閣':{en:'Taroko',ja:'タロコ号',ko:'타로코호'},
 '莒光':{en:'Chu-Kuang',ja:'莒光号',ko:'쥐광호'},
 '區間快':{en:'Fast Local',ja:'区間快速',ko:'구간쾌속'},
 '區間車':{en:'Local',ja:'区間車',ko:'구간차'}
};
function langName(lang){return {zh:'中文',en:'English',ja:'日本語',ko:'한국어'}[lang]||lang}
function translatedStation(name,lang){
  if(lang==='zh')return name;
  return stationNames[name]?.[lang]||name;
}
function translatedType(type,lang){
  if(lang==='zh')return type;
  if(trainTypeNames[type]?.[lang])return trainTypeNames[type][lang];
  const hit=Object.keys(trainTypeNames).find(k=>type.includes(k));
  return hit?trainTypeNames[hit][lang]||type:type;
}
function applyPanelLanguage(lang){
  activeLanguage=lang;
  const t=uiText[lang];
  $('#stationTitle').textContent=translatedStation(cfg.station,lang);
  const h1=$('h1');
  if(h1)h1.childNodes[h1.childNodes.length-1].textContent=t.stationSuffix;
  $('#southTitle').textContent=t.southTitle;
  $('#southSubtitle').textContent=t.southSubtitle;
  $('#northTitle').textContent=t.northTitle;
  $('#northSubtitle').textContent=t.northSubtitle;
  document.querySelectorAll('[data-i18n]').forEach(el=>{
    const key=el.dataset.i18n;
    if(t[key])el.textContent=t[key];
  });
  $('#languageBadge').textContent=langName(lang);
  renderBoards();
  updateTickers(true);
}
function setupLanguageRotation(){
  if(languageTimer){clearInterval(languageTimer);languageTimer=null}
  if(cfg.displayLanguage==='auto'){
    let idx=0;
    applyPanelLanguage(LANGS[idx]);
    languageTimer=setInterval(()=>{
      idx=(idx+1)%LANGS.length;
      applyPanelLanguage(LANGS[idx]);
    },Math.max(1,+cfg.languageInterval)*1000);
  }else{
    applyPanelLanguage(cfg.displayLanguage||'zh');
  }
}


function loadCfg(){try{return {...DEFAULTS,...JSON.parse(localStorage.getItem(STORAGE)||'{}')}}catch{return structuredClone(DEFAULTS)}}
function saveCfg(){localStorage.setItem(STORAGE,JSON.stringify(cfg))}
function keyOf(t){return `${t.direction}|${t.time}|${t.trainNo}`}
function allTrains(){
  return [...baseTrains,...cfg.customTrains].map(t=>({...t,...(cfg.overrides[keyOf(t)]||{})}));
}
function mins(t){let [h,m]=String(t).split(':').map(Number);return h*60+m}
function nowHHMM(){let d=new Date();return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`}
function selectedVersion(){
  if(cfg.timetableVersion==='current')return 'current';
  if(cfg.timetableVersion==='future')return 'future';
  return new Date() >= new Date('2026-07-01T00:00:00+08:00') ? 'future' : 'current';
}
function applyDataset(){
  const key=selectedVersion();
  activeDataset=datasets[key];
  baseTrains=activeDataset?.trains||[];
  const badge=$('#versionBadge');
  if(badge){
    badge.textContent=activeDataset
      ? `${activeDataset.versionLabel}｜${baseTrains.length} 班`
      : '資料未載入';
  }
  announced.clear();
  renderBoards();
  renderEditTable();
}
function currentHHMM(){return cfg.liveMode?nowHHMM():cfg.simTime}
function delta(t){return (mins(t)-mins(currentHHMM())+1440)%1440}
function passFilter(t){return cfg.filter==='all'||(cfg.filter==='reserved'?t.category==='對號快車':t.category!=='對號快車')}
function upcoming(dir){return allTrains().filter(t=>t.direction===dir&&passFilter(t)).map(t=>({...t,_d:delta(t.time)})).sort((a,b)=>a._d-b._d||a.time.localeCompare(b.time)).slice(0,+cfg.rowCount)}
function platformOf(t){return t.platform|| (t.direction==='南下'?cfg.southPlatform:cfg.northPlatform)}
function sideOf(t){return t.side!==undefined?t.side:(t.direction==='南下'?cfg.southSide:cfg.northSide)}
function typeClass(t){return t.includes('普悠瑪')||t.includes('太魯閣')?'puyuma':t.includes('區間快')?'localfast':t.includes('區間')?'local':''}
function status(t){
  const d=delta(t.time);
  const u=uiText[activeLanguage] || uiText.zh;

  if(d===0) return [u.departing,'boarding'];
  if(d<=3) return [u.minutes(d),'boarding'];
  if(d<=10) return [u.minutes(d),'soon'];
  return [u.onTime,'normal'];
}
function esc(s){return String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')}
function row(t){let [st,cl]=status(t),p=`${platformOf(t)}${sideOf(t)||''}`,displayType=translatedType(t.type,activeLanguage),displayDest=translatedStation(t.destination,activeLanguage);return `<div class="trainRow">
<span class="led trainNo" data-text="${esc(t.trainNo)}">${esc(t.trainNo)}</span>
<span class="led trainType ${typeClass(t.type)}" data-text="${esc(displayType)}">${esc(displayType)}</span>
<span class="led departure" data-text="${esc(t.time)}">${esc(t.time)}</span>
<span class="led destination" data-text="${esc(displayDest)}">${esc(displayDest)}</span>
<span class="led platform" data-text="${esc(p)}">${esc(p)}</span>
<span class="led status ${cl}" data-text="${st}">${st}</span></div>`}

function nextTrainText(direction){
  const t=upcoming(direction)[0];
  const u=uiText[activeLanguage];
  if(!t){
    return {
      zh:'目前無下一班列車',
      en:'No upcoming train',
      ja:'次の列車はありません',
      ko:'다음 열차가 없습니다'
    }[activeLanguage];
  }
  const type=translatedType(t.type,activeLanguage);
  const dest=translatedStation(t.destination,activeLanguage);
  const p=`${platformOf(t)}${sideOf(t)||''}`;
  const templates={
    zh:`下一班：${t.time}　${t.trainNo}次 ${type}　開往${dest}　第${p}月台`,
    en:`Next train: ${t.time}  No.${t.trainNo} ${type}  for ${dest}  Platform ${p}`,
    ja:`次の列車：${t.time}　${t.trainNo}列車 ${type}　${dest}行き　${p}番線`,
    ko:`다음 열차: ${t.time}  ${t.trainNo}번 ${type}  ${dest}행  ${p}번 승강장`
  };
  return templates[activeLanguage];
}

function tickerIdentity(direction){
  if(cfg.tickerMode==='custom'){
    return `${activeLanguage}|custom|${direction}|${direction==='南下'?cfg.southNotice:cfg.northNotice}`;
  }
  const t=upcoming(direction)[0];
  return t
    ? `${activeLanguage}|next|${direction}|${t.time}|${t.trainNo}|${t.type}|${t.destination}|${platformOf(t)}|${sideOf(t)||''}`
    : `${activeLanguage}|next|${direction}|none`;
}

function tickerContent(direction){
  return cfg.tickerMode==='custom'
    ? (direction==='南下'?cfg.southNotice:cfg.northNotice)
    : nextTrainText(direction);
}

function createTickerController(element){
  const state={
    element,
    currentKey:'',
    currentText:'',
    pendingKey:'',
    pendingText:'',
    runTimer:null,
    pauseTimer:null,
    running:false
  };

  function clearTimers(){
    clearTimeout(state.runTimer);
    clearTimeout(state.pauseTimer);
  }

  function beginPass(){
    if(!state.element?.isConnected) return;
    clearTimers();
    state.running=true;

    state.element.style.transition='none';
    state.element.style.left='100%';
    state.element.style.transform='translate(0,-50%)';

    requestAnimationFrame(()=>{
      requestAnimationFrame(()=>{
        const containerWidth=state.element.parentElement.getBoundingClientRect().width;
        const textWidth=state.element.getBoundingClientRect().width;
        const distance=containerWidth + textWidth + 40;
        const pxPerSecond=Math.max(20, Number(cfg.tickerSpeed)||65);
        const durationSeconds=distance / pxPerSecond;

        state.element.style.transition=`transform ${durationSeconds}s linear`;
        state.element.style.transform=`translate(${-distance}px,-50%)`;

        state.runTimer=setTimeout(()=>{
          state.running=false;

          // Only replace content after one complete pass.
          if(state.pendingKey && state.pendingKey!==state.currentKey){
            state.currentKey=state.pendingKey;
            state.currentText=state.pendingText;
            state.pendingKey='';
            state.pendingText='';
            state.element.textContent=state.currentText;
          }

          state.element.style.transition='none';
          state.element.style.left='100%';
          state.element.style.transform='translate(0,-50%)';

          state.pauseTimer=setTimeout(
            beginPass,
            Math.max(0,Number(cfg.tickerPause)||2)*1000
          );
        }, durationSeconds*1000 + 120);
      });
    });
  }

  state.set=(key,text,force=false)=>{
    if(force || !state.currentKey){
      clearTimers();
      state.currentKey=key;
      state.currentText=text;
      state.pendingKey='';
      state.pendingText='';
      state.element.textContent=text;
      beginPass();
      return;
    }

    if(key===state.currentKey || key===state.pendingKey) return;

    // Queue new content; do not interrupt current pass.
    state.pendingKey=key;
    state.pendingText=text;
  };

  state.restart=()=>{
    clearTimers();
    beginPass();
  };

  return state;
}

function initTickerControllers(){
  if(!tickerControllers.south){
    const el=$('#southTickerText');
    if(el) tickerControllers.south=createTickerController(el);
  }
  if(!tickerControllers.north){
    const el=$('#northTickerText');
    if(el) tickerControllers.north=createTickerController(el);
  }
}

function updateTickers(force=false){
  initTickerControllers();
  tickerControllers.south?.set(
    tickerIdentity('南下'),
    tickerContent('南下'),
    force
  );
  tickerControllers.north?.set(
    tickerIdentity('北上'),
    tickerContent('北上'),
    force
  );
}

function renderBoards(){
  $('#southRows').innerHTML=upcoming('南下').map(row).join('');
  $('#northRows').innerHTML=upcoming('北上').map(row).join('');
  updateTickers();
  document.documentElement.style.setProperty('--scale',cfg.fontScale);
  document.documentElement.style.setProperty('--brightness',cfg.brightness);
  document.body.classList.toggle('compact',cfg.compactMode);
}
function digitZh(n){return String(n).split('').map(x=>'零一二三四五六七八九'[+x]).join('、')}
function timeZh(t){let [h,m]=t.split(':').map(Number);const z=n=>{if(n<10)return '零'+'零一二三四五六七八九'[n];if(n<20)return '十'+(n%10?'零一二三四五六七八九'[n%10]:'');return '零一二三四五六七八九'[Math.floor(n/10)]+'十'+(n%10?'零一二三四五六七八九'[n%10]:'')};return z(h)+'點'+z(m)+'分'}
function fillTemplate(t,lang){
  const vals={platform:platformOf(t),side:sideOf(t)||'',time:lang==='zh'?timeZh(t.time):t.time,destination:t.destination,
    destinationEn:t.destinationEn||stationEn[t.destination]||t.destination,trainNo:t.trainNo,
    trainNoSpoken:lang==='zh'?digitZh(t.trainNo):String(t.trainNo).split('').join(' '),
    trainType:t.type.endsWith('號')?t.type:t.type+'號',trainTypeEn:typeEn(t.type)};
  let s=lang==='zh'?cfg.zhTemplate:cfg.enTemplate;
  Object.entries(vals).forEach(([k,v])=>s=s.replaceAll(`{${k}}`,v));
  return s.replace('月台側','月台').replace('Platform  ','Platform ');
}
function getVoiceList(){
  return speechSynthesis.getVoices().slice().sort((a,b)=>
    a.lang.localeCompare(b.lang) || a.name.localeCompare(b.name)
  );
}
function pickVoice(lang){
  const voices=getVoiceList();
  const preferredName=lang==='zh'?cfg.voiceZhName:cfg.voiceEnName;
  if(preferredName){
    const chosen=voices.find(v=>v.name===preferredName);
    if(chosen)return chosen;
  }
  const prefix=lang==='zh'?'zh':'en';
  const exact=lang==='zh'?'zh-TW':'en-US';
  return voices.find(v=>v.lang===exact)||voices.find(v=>v.lang.startsWith(prefix))||null;
}
function populateVoiceSelectors(){
  const voices=getVoiceList();
  const zh=$('#voiceZhSelect'), en=$('#voiceEnSelect');
  zh.innerHTML='<option value="">自動選擇</option>';
  en.innerHTML='<option value="">自動選擇</option>';
  voices.filter(v=>v.lang.toLowerCase().startsWith('zh')).forEach(v=>{
    zh.insertAdjacentHTML('beforeend',`<option value="${esc(v.name)}">${esc(v.name)} — ${esc(v.lang)}</option>`);
  });
  voices.filter(v=>v.lang.toLowerCase().startsWith('en')).forEach(v=>{
    en.insertAdjacentHTML('beforeend',`<option value="${esc(v.name)}">${esc(v.name)} — ${esc(v.lang)}</option>`);
  });
  zh.value=cfg.voiceZhName||'';
  en.value=cfg.voiceEnName||'';
}
function speakText(text,lang){
  return new Promise(resolve=>{
    let u=new SpeechSynthesisUtterance(text);
    u.lang=lang==='zh'?'zh-TW':'en-US';
    u.rate=+cfg.voiceRate;
    u.pitch=+cfg.voicePitch;
    u.volume=+cfg.voiceVolume;
    let v=pickVoice(lang);
    if(v)u.voice=v;
    u.onend=resolve;
    u.onerror=resolve;
    speechSynthesis.speak(u);
  });
}
async function announce(t){
  if(!t)return toast('目前沒有可播報的列車');
  if(!voiceReady){toast('請先按「啟用語音」');return}
  speechSynthesis.cancel();
  if(cfg.voiceZh)await speakText(fillTemplate(t,'zh'),'zh');
  if(cfg.voiceEn)await speakText(fillTemplate(t,'en'),'en');
}
function checkAuto(){
  if(!cfg.autoVoice||!voiceReady)return;
  for(const t of [...upcoming('南下'),...upcoming('北上')]){
    let d=delta(t.time),k=`${new Date().toDateString()}|${keyOf(t)}`;
    if(d<=+cfg.leadMinutes&&!announced.has(k)){announced.add(k);announce(t);break}
  }
}
function bindInputs(){
 $('#displayLanguage').value=cfg.displayLanguage;
 $('#languageInterval').value=cfg.languageInterval;
 $('#displayLanguage').onchange=e=>{cfg.displayLanguage=e.target.value;saveCfg();setupLanguageRotation()};
 $('#languageInterval').onchange=e=>{cfg.languageInterval=+e.target.value;saveCfg();setupLanguageRotation()};
 const timetableSelect=$('#timetableVersion');
 if(timetableSelect){
   timetableSelect.value=cfg.timetableVersion;
   timetableSelect.onchange=e=>{
     cfg.timetableVersion=e.target.value;
     saveCfg();
     applyDataset();
     toast('已切換時刻表版本');
   };
 }
 $('#tickerMode').value=cfg.tickerMode;
 $('#tickerSpeed').value=cfg.tickerSpeed;
 $('#tickerPause').value=cfg.tickerPause;
 $('#tickerMode').onchange=e=>{cfg.tickerMode=e.target.value;saveCfg();updateTickers(true)};
 $('#tickerSpeed').onchange=e=>{cfg.tickerSpeed=+e.target.value;saveCfg();tickerControllers.south?.restart();tickerControllers.north?.restart()};
 $('#tickerPause').onchange=e=>{cfg.tickerPause=+e.target.value;saveCfg()};
 const map={filterType:'filter',simTime:'simTime',rowCount:'rowCount',southPlatform:'southPlatform',southSide:'southSide',northPlatform:'northPlatform',northSide:'northSide',leadMinutes:'leadMinutes',zhTemplate:'zhTemplate',enTemplate:'enTemplate',southNotice:'southNotice',northNotice:'northNotice'};
 Object.entries(map).forEach(([id,k])=>{$('#'+id).value=cfg[k];$('#'+id).addEventListener('input',e=>{cfg[k]=e.target.value;saveCfg();renderBoards();if(k==='filter'||k==='rowCount')renderEditTable();if(k==='southNotice'||k==='northNotice')updateTickers(true)})});
 const checks={autoVoice:'autoVoice',voiceZh:'voiceZh',voiceEn:'voiceEn',compactMode:'compactMode'};
 Object.entries(checks).forEach(([id,k])=>{$('#'+id).checked=!!cfg[k];$('#'+id).onchange=e=>{cfg[k]=e.target.checked;saveCfg();renderBoards()}});
 const ranges={voiceRate:'voiceRate',voicePitch:'voicePitch',voiceVolume:'voiceVolume',fontScale:'fontScale',brightness:'brightness'};
 Object.entries(ranges).forEach(([id,k])=>{$('#'+id).value=cfg[k];let out=id==='voiceRate'?'rateOut':id==='voicePitch'?'pitchOut':id==='voiceVolume'?'volumeOut':id==='fontScale'?'fontOut':'brightOut';$('#'+out).value=(+cfg[k]).toFixed(2);$('#'+id).oninput=e=>{cfg[k]=+e.target.value;$('#'+out).value=(+cfg[k]).toFixed(2);saveCfg();renderBoards()}});
 $('#voiceZhSelect').onchange=e=>{cfg.voiceZhName=e.target.value;saveCfg()};
 $('#voiceEnSelect').onchange=e=>{cfg.voiceEnName=e.target.value;saveCfg()};
}
function renderEditTable(){
 const data=[...upcoming('南下'),...upcoming('北上')].sort((a,b)=>a.direction.localeCompare(b.direction)||a.time.localeCompare(b.time));
 $('#editTable').innerHTML=data.map(t=>`<tr><td>${t.direction}</td><td>${t.time}</td><td>${t.trainNo}</td><td>${t.type}</td><td>${t.destination}</td><td>${platformOf(t)}</td><td>${sideOf(t)||''}</td><td><button onclick='editTrain(${JSON.stringify(keyOf(t))})'>調整</button></td></tr>`).join('')
}
window.editTrain=function(k){
 const t=allTrains().find(x=>keyOf(x)===k);if(!t)return;
 $('#dialogTitle').textContent='調整列車';$('#editKey').value=k;$('#editDirection').value=t.direction;$('#editTime').value=t.time;$('#editNo').value=t.trainNo;$('#editType').value=t.type;$('#editDest').value=t.destination;$('#editDestEn').value=t.destinationEn||stationEn[t.destination]||'';$('#editPlatform').value=platformOf(t);$('#editSide').value=sideOf(t)||'';$('#trainDialog').showModal()
}
function openNew(){['editKey','editTime','editNo','editType','editDest','editDestEn','editPlatform'].forEach(id=>$('#'+id).value='');$('#editDirection').value='南下';$('#editSide').value='';$('#dialogTitle').textContent='新增臨時列車';$('#trainDialog').showModal()}
function saveTrain(){
 let obj={direction:$('#editDirection').value,time:$('#editTime').value,trainNo:$('#editNo').value,type:$('#editType').value,destination:$('#editDest').value,destinationEn:$('#editDestEn').value,platform:$('#editPlatform').value,side:$('#editSide').value,category:$('#editType').value.includes('區間')?'非對號快車':'對號快車',source:'自訂'};
 if(!obj.time||!obj.trainNo||!obj.type||!obj.destination){toast('請填完必要欄位');return false}
 let k=$('#editKey').value;if(k)cfg.overrides[k]=obj;else cfg.customTrains.push(obj);saveCfg();renderBoards();renderEditTable();return true
}
function toast(s){let x=$('#toast');x.textContent=s;x.classList.add('show');setTimeout(()=>x.classList.remove('show'),2200)}
function exportCfg(){let b=new Blob([JSON.stringify(cfg,null,2)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='TRA-Voice-Board-settings.json';a.click();URL.revokeObjectURL(a.href)}
function updateClock(){let d=new Date();$('#dateText').textContent=d.toLocaleDateString('zh-TW',{year:'numeric',month:'2-digit',day:'2-digit',weekday:'short'});$('#clockText').textContent=cfg.liveMode?d.toLocaleTimeString('zh-TW',{hour12:false}):cfg.simTime+':00';$('#modeText').textContent=cfg.liveMode?'目前時間模式':'模擬時間模式';if(cfg.liveMode)renderBoards();checkAuto()}
async function init(){
 populateVoiceSelectors();
 speechSynthesis.onvoiceschanged=populateVoiceSelectors;
 const [current,future]=await Promise.all([
   fetch('data/current.json').then(r=>r.json()),
   fetch('data/future-20260701.json').then(r=>r.json())
 ]);
 datasets={current,future};
 cfg.station=current.station||cfg.station;
 $('#stationTitle').textContent=cfg.station;
 bindInputs();
 applyDataset();
 setupLanguageRotation();
 updateClock();
}
$('#liveModeBtn').onclick=()=>{cfg.liveMode=true;saveCfg();renderBoards();updateClock();toast('已切換至目前時間')};
$('#simModeBtn').onclick=()=>{cfg.liveMode=false;cfg.simTime=$('#simTime').value;saveCfg();announced.clear();renderBoards();updateClock();toast('已套用模擬時間')};
$('#enableVoiceBtn').onclick=async()=>{voiceReady=true;await speakText('語音系統已啟用','zh');toast('語音已啟用')};
$('#announceSouthBtn').onclick=()=>announce(upcoming('南下')[0]);$('#announceNorthBtn').onclick=()=>announce(upcoming('北上')[0]);
$('#stopVoiceBtn').onclick=()=>speechSynthesis.cancel();
$('#testZhBtn').onclick=async()=>{voiceReady=true;speechSynthesis.cancel();await speakText('各位旅客您好，這是中文語音試聽。','zh')};
$('#testEnBtn').onclick=async()=>{voiceReady=true;speechSynthesis.cancel();await speakText('Attention please. This is an English voice test.','en')};
$('#refreshVoicesBtn').onclick=()=>{populateVoiceSelectors();toast('已重新讀取系統語音')};
$('#fullscreenBtn').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
$('#addTrainBtn').onclick=openNew;$('#saveTrainBtn').onclick=e=>{e.preventDefault();if(saveTrain())$('#trainDialog').close()};
$('#clearOverridesBtn').onclick=()=>{if(confirm('確定清除所有列車調整與臨時列車？')){cfg.overrides={};cfg.customTrains=[];saveCfg();renderBoards();renderEditTable()}};
$('#exportBtn').onclick=exportCfg;
$('#importInput').onchange=e=>{let f=e.target.files[0];if(!f)return;let r=new FileReader();r.onload=()=>{try{cfg={...DEFAULTS,...JSON.parse(r.result)};saveCfg();location.reload()}catch{toast('設定檔格式錯誤')}};r.readAsText(f)};
$('#resetBtn').onclick=()=>{if(confirm('確定恢復所有預設值？')){localStorage.removeItem(STORAGE);location.reload()}};
setInterval(updateClock,1000);
init().catch(e=>{console.error(e);toast('資料載入失敗，請使用 Live Server 開啟')});
