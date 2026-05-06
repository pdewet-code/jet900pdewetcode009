// Jet main script — consolidated and cleaned
// Features: conversations, facts, TF-IDF local semantic search, optional OpenAI embeddings, offline dictionary import, LLM integration, voice, TTS

// --- DOM refs ---
const chatEl = document.getElementById('chat');
const form = document.getElementById('composer');
const input = document.getElementById('input');
const voiceBtn = document.getElementById('voiceBtn');
const clearBtn = document.getElementById('clear');
const ttsToggle = document.getElementById('tts');
const learnInput = document.getElementById('learnInput');
const learnBtn = document.getElementById('learnBtn');
const exportBtn = document.getElementById('exportBtn');
const importInput = document.getElementById('importInput');
const manageFactsBtn = document.getElementById('manageFacts');
const factsModal = document.getElementById('factsModal');
const factSearch = document.getElementById('factSearch');
const factsListEl = document.getElementById('factsList');
const factEditor = document.getElementById('factEditor');
const editSubject = document.getElementById('editSubject');
const editObject = document.getElementById('editObject');
const saveFactBtn = document.getElementById('saveFact');
const deleteFactBtn = document.getElementById('deleteFact');
const sessionListEl = document.getElementById('sessionList');
const newSessionBtn = document.getElementById('newSession');
const contactsListEl = document.getElementById('contactsList');
const broadcastBtn = document.getElementById('broadcastBtn');
const importDictInput = document.getElementById('importDict');
const buildEmbBtn = document.getElementById('buildEmbeddings');
const embProviderEl = document.getElementById('embProvider');
const embKeyEl = document.getElementById('embKey');
const embEnableEl = document.getElementById('embEnable');
const llmEnable = document.getElementById('llmEnable');
const llmKey = document.getElementById('llmKey');
const llmProvider = document.getElementById('llmProvider');
const smartEnableEl = document.getElementById('smartEnable');
const langSelect = document.getElementById('langSelect');

// --- State & persistence ---
const STORAGE_KEY = 'jet_state_v1';
let state = {knowledge:[], sessions:[], contacts:[], dictionary:{}, dictionaryOffline:{}, _tfidf:null, embeddings:{vectors:{}}, emb:{enabled:false,provider:'local',key:''}, llm:{enabled:false,key:'',provider:'openai'}, smart:{enabled:true}, lang:'en'};
let currentSessionId = null;

function saveState(){ try{ localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }catch(e){console.warn('save failed',e);} }
function loadState(){ try{ const raw = localStorage.getItem(STORAGE_KEY); if(raw) state = JSON.parse(raw); }catch(e){console.warn('load failed',e);} }
loadState();

// ensure structures
if(!state.sessions || !state.sessions.length){ state.sessions = [{id:'default',name:'Default',messages: state.sessions && state.sessions.length?[]:[]}]; }
if(!state.contacts || !state.contacts.length) state.contacts = [{id:'c1',name:'Alice'},{id:'c2',name:'Bob'}];
if(!state.knowledge) state.knowledge = [];
if(!state.dictionary) state.dictionary = {};
if(!state.dictionaryOffline) state.dictionaryOffline = {};
if(!state.embeddings) state.embeddings = {vectors:{}};
if(!state.smart) state.smart = {enabled:true};
currentSessionId = state.currentSessionId || state.sessions[0].id; state.currentSessionId = currentSessionId;
// build TF-IDF index if we have knowledge loaded
try{ if(state.knowledge && state.knowledge.length) buildTFIDFForKnowledge(); }catch(e){}

// --- Utilities ---
function cryptoId(){ return 'id-' + Math.random().toString(36).slice(2,9); }
function appendMessage(text, cls='Jet', meta={}){
  const d = document.createElement('div'); d.className = 'msg ' + cls; d.textContent = text;
  if(meta.timestamp){ const ts = document.createElement('div'); ts.style.fontSize='11px'; ts.style.opacity=0.6; ts.textContent = new Date(meta.timestamp).toLocaleTimeString(); d.appendChild(ts); }
  chatEl.appendChild(d); chatEl.scrollTop = chatEl.scrollHeight; return d;
}
function appendTyping(){ const d = document.createElement('div'); d.className='msg Jet typing'; d.textContent=getText('typing'); chatEl.appendChild(d); chatEl.scrollTop = chatEl.scrollHeight; return d; }

// speak helper (overridden later to set locale)
function speak(text){ if(!ttsToggle || !ttsToggle.checked) return; if('speechSynthesis' in window){ const u = new SpeechSynthesisUtterance(text); speechSynthesis.cancel(); speechSynthesis.speak(u); } }

// language and translations
const LANG_NAMES = {en:'English', es:'Spanish', ja:'Japanese', af:'Afrikaans', it:'Italian', pt:'Portuguese', zu:'Zulu'};
const LOCALES = {en:'en-US', es:'es-ES', ja:'ja-JP', af:'af-ZA', it:'it-IT', pt:'pt-PT', zu:'zu-ZA'};
const TRANSLATIONS = {
  en: {
    typing: 'Jet is typing…', learned: 'Learned', definitions_for: 'Definitions for {word}:', couldnt_find: 'I couldn\'t find a definition for "{word}".', dict_failed: 'Dictionary lookup failed.', import_complete: 'Import complete. Merged data into memory.', import_failed: 'Import failed: invalid file.', welcome: "Hello — I'm Jet. Try saying 'hello', 'time', 'tell me a joke', teach me something, or ask simple math.", say_something: "Say something — I'm listening.", greeting: "Hey — I'm Jet. How can I help today?", time_prefix: 'Current time:', result_prefix: 'Result:', nice_question: "Nice question — I'm still learning but I'll try my best.", dictionaries_imported_alert: 'Imported dictionary entries: {count}', jokes: ['Why did the developer go broke? Because he used up all his cache.','I told a computer I needed a break — it said: "No problem, I\'ll go to sleep."','Why do programmers prefer dark mode? Because light attracts bugs.']
  },
  es: {
    typing: 'Jet está escribiendo…', learned: 'Aprendido', definitions_for: 'Definiciones para {word}:', couldnt_find: 'No pude encontrar una definición para "{word}".', dict_failed: 'La búsqueda en el diccionario falló.', import_complete: 'Importación completa. Datos fusionados en memoria.', import_failed: 'Importación fallida: archivo inválido.', welcome: 'Hola — soy Jet. Di "hola", "hora", "cuéntame un chiste", enséñame algo, o pregunta matemáticas simples.', say_something: 'Di algo — te escucho.', greeting: 'Hola — soy Jet. ¿Cómo puedo ayudar?', time_prefix: 'Hora actual:', result_prefix: 'Resultado:', nice_question: 'Buena pregunta — todavía estoy aprendiendo pero haré mi mejor esfuerzo.', dictionaries_imported_alert: 'Entradas de diccionario importadas: {count}', jokes: ['¿Por qué el desarrollador se quedó sin dinero? Porque gastó toda su caché.','Le dije a una computadora que necesitaba un descanso — dijo: "No hay problema, me voy a dormir."','¿Por qué los programadores prefieren el modo oscuro? Porque la luz atrae errores.']
  },
  ja: {
    typing: 'ジェットが入力しています…', learned: '学習しました', definitions_for: '{word} の定義:', couldnt_find: '「{word}」の定義が見つかりませんでした。', dict_failed: '辞書検索に失敗しました。', import_complete: 'インポート完了。データをメモリに統合しました。', import_failed: 'インポート失敗：無効なファイル。', welcome: 'こんにちは — 私はJetです."hello"、"time"、"joke"と言ってみてください。何か教えてください、簡単な計算も可能です。', say_something: '何か言ってください — 聞いています。', greeting: 'やあ — 私はJetです。どうお手伝いしましょうか？', time_prefix: '現在の時刻:', result_prefix: '結果:', nice_question: '良い質問です — 私はまだ学習中ですが、最善を尽くします。', dictionaries_imported_alert: '辞書のエントリがインポートされました: {count}', jokes: ['なぜ開発者は破産したのか？キャッシュを使い果たしたからです。','コンピュータに休憩が必要だと言ったら：「問題ありません。寝ます」と言われました。','なぜプログラマはダークモードを好むのか？光はバグを引き寄せるからです。']
  },
  af: {
    typing: 'Jet tik tiktip…', learned: 'Geleer', definitions_for: 'Definisies vir {word}:', couldnt_find: 'Ek kon nie \"{word}\" se definisie kry nie.', dict_failed: 'Woordeboekopsoek het misluk.', import_complete: 'Invoer voltooi. Gegewens saamgevoeg in geheue.', import_failed: 'Invoer het misluk: ongeldig lêer.', welcome: 'Hallo — ek is Jet. Probeer sê "hello", "time", "tell me a joke", leer my iets, of vra eenvoudige wiskunde.', say_something: 'Sê iets — ek luister.', greeting: 'Haai — ek is Jet. Hoe kan ek help?', time_prefix: 'Huidige tyd:', result_prefix: 'Resultaat:', nice_question: 'Goeie vraag — ek leer nog, maar ek sal my bes doen.', dictionaries_imported_alert: 'Geïmporteerde woordeboekinskrywings: {count}', jokes: ['Hoekom het die ontwikkelaar bankrot geraak? Omdat hy al sy kas opgebruik het.','Ek het aan `n rekenaar gesê ek het `n breek nodig` — dit sê: "Geen probleem nie, ek gaan slaap."','Hoekom verkies programmeerders donker modus? Omdat lig foutjies lok.']
  },
  it: {
    typing: 'Jet sta scrivendo…', learned: 'Imparato', definitions_for: 'Definizioni per {word}:', couldnt_find: 'Non ho trovato una definizione per "{word}".', dict_failed: 'Ricerca dizionario fallita.', import_complete: 'Importazione completata. Dati uniti in memoria.', import_failed: 'Importazione non riuscita: file non valido.', welcome: 'Ciao — sono Jet. Prova a dire "hello", "time", "tell me a joke", insegnami qualcosa, o fai semplici calcoli.', say_something: 'Di qualcosa — ti sto ascoltando.', greeting: 'Ehi — sono Jet. Come posso aiutare?', time_prefix: 'Ora corrente:', result_prefix: 'Risultato:', nice_question: 'Bella domanda — sto ancora imparando ma farò del mio meglio.', dictionaries_imported_alert: 'Voci del dizionario importate: {count}', jokes: ['Perché lo sviluppatore è finito in rovina? Perché ha usato tutta la cache.','Ho detto a un computer che avevo bisogno di una pausa — ha risposto: "Nessun problema, vado a dormire."','Perché i programmatori preferiscono la modalità scura? Perché la luce attira i bug.']
  },
  pt: {
    typing: 'Jet está digitando…', learned: 'Aprendido', definitions_for: 'Definições para {word}:', couldnt_find: 'Não consegui encontrar uma definição para "{word}".', dict_failed: 'Pesquisa de dicionário falhou.', import_complete: 'Importação concluída. Dados mesclados na memória.', import_failed: 'Falha na importação: arquivo inválido.', welcome: 'Olá — sou Jet. Tente dizer "hello", "time", "tell me a joke", ensine algo, ou pergunte matemática simples.', say_something: 'Diga algo — estou ouvindo.', greeting: 'Oi — sou Jet. Como posso ajudar?', time_prefix: 'Hora atual:', result_prefix: 'Resultado:', nice_question: 'Boa pergunta — ainda estou aprendendo, mas farei o meu melhor.', dictionaries_imported_alert: 'Entradas de dicionário importadas: {count}', jokes: ['Por que o desenvolvedor ficou sem dinheiro? Porque usou todo o seu cache.','Disse a um computador que precisava de uma pausa — ele disse: "Sem problema, vou dormir."','Por que os programadores preferem o modo escuro? Porque a luz atrai bugs.']
  },
  zu: {
    typing: 'U-Jet ubhala…', learned: 'Kufundwe', definitions_for: 'Incazelo ka {word}:', couldnt_find: 'Angikwazanga ukuthola incazelo ye "{word}".', dict_failed: 'Ukusesha kwedictionary kwehlulekile.', import_complete: 'Ukungenisa kuqediwe. Idatha ihlanganisiwe kwimemori.', import_failed: 'Ukungenisa kwehlulekile: ifayela elingavumelekile.', welcome: 'Sawubona — nginguJet. Zama ukusho "hello", "time", "tell me a joke", fundisa okuthile, noma ubuze izibalo ezilula.', say_something: 'Khuluma okuthile — ngiyakuzwa.', greeting: 'Sawubona — nginguJet. Ngingakusiza kanjani?', time_prefix: 'Isikhathi samanje:', result_prefix: 'Umphumela:', nice_question: 'Umbuzo omuhle — ngisafunda kodwa ngizozama.', dictionaries_imported_alert: 'Amajajazo edathabheyisi afakiwe: {count}', jokes: ['Kungani umthuthukisi weqa ibhange? Ngoba usebenzise yonke i-cache yakhe.','Ngatshela ikhompyutha ukuthi ngidinga ikhefu — yathi: "Akukho nkinga, ngiyothatha ubuthongo."','Kungani abahleli bethanda imodi emnyama? Ngoba ukukhanya kudonsa amaphutha.']
  }
};

function getText(key, vars={}){ const lang = (state.lang||'en'); const set = TRANSLATIONS[lang] || TRANSLATIONS.en; let t = set[key] || TRANSLATIONS.en[key] || ''; Object.keys(vars).forEach(k=>{ t = t.replace(new RegExp('\{'+k+'\}','g'), vars[k]); }); return t; }

function speak(text){ if(!ttsToggle || !ttsToggle.checked) return; if('speechSynthesis' in window){ const u = new SpeechSynthesisUtterance(text); const locale = LOCALES[state.lang] || LOCALES.en; u.lang = locale; speechSynthesis.cancel(); speechSynthesis.speak(u); } }

// --- NLU helpers ---
const STOPWORDS = new Set(['the','is','at','which','on','and','a','an','of','to','in','for','with','that','this','it','by','from','as','are','be','was','were','been','has','have','had','do','does','did','will','would','shall','should','can','could','i','you','he','she','they','we','me','him','her','them','us','not','but','or','so']);
function tokenize(text){ if(!text) return []; return text.toLowerCase().replace(/["'`]/g,'').replace(/[^a-z0-9\s-]/g,' ').split(/\s+/).map(s=>s.trim()).filter(s=>s && !STOPWORDS.has(s)); }

function levenshtein(a,b){ a=a||''; b=b||''; const m=a.length,n=b.length; if(m===0) return n; if(n===0) return m; const dp=Array.from({length:m+1},()=>new Array(n+1)); for(let i=0;i<=m;i++)dp[i][0]=i; for(let j=0;j<=n;j++)dp[0][j]=j; for(let i=1;i<=m;i++)for(let j=1;j<=n;j++){ const cost = a[i-1]===b[j-1]?0:1; dp[i][j]=Math.min(dp[i-1][j]+1,dp[i][j-1]+1,dp[i-1][j-1]+cost);} return dp[m][n]; }

// --- Knowledge management ---
function addFact(raw){ raw = (raw||'').trim(); if(!raw) return null; const m = raw.match(/^(.+?)\s+is\s+(.+)$/i) || raw.match(/^(.+?)\s*:\s*(.+)$/); if(m){ const subj=m[1].trim(), obj=m[2].trim(); const item={id:cryptoId(), subject:subj, object:obj, raw, created:Date.now()}; state.knowledge.push(item); saveState(); renderFactsList(); return item; } const item={id:cryptoId(), subject: raw.slice(0,40), object: raw, raw, created:Date.now()}; state.knowledge.push(item); saveState(); renderFactsList(); return item; }
// Rebuild TF-IDF after adding facts so semantic search stays current
function addFactAndReindex(raw){ const f = addFact(raw); try{ if(state.knowledge && state.knowledge.length) buildTFIDFForKnowledge(); // mark embeddings stale
  if(state.embeddings && state.embeddings.vectors) state.embeddings.vectors = {}; saveState(); }catch(e){console.warn('reindex failed',e);} return f; }


function renderFactsList(filter=''){ if(!factsListEl) return; factsListEl.innerHTML=''; const items = state.knowledge.slice().reverse(); for(const f of items){ if(filter && !(f.subject.toLowerCase().includes(filter) || f.object.toLowerCase().includes(filter))) continue; const li=document.createElement('li'); const left=document.createElement('div'); left.style.flex='1'; left.textContent=`${f.subject} → ${f.object}`; const edit=document.createElement('button'); edit.textContent='Edit'; edit.style.marginLeft='8px'; edit.addEventListener('click', ()=>{ editingFactId=f.id; editSubject.value=f.subject; editObject.value=f.object; factEditor.classList.remove('hidden'); }); li.appendChild(left); li.appendChild(edit); factsListEl.appendChild(li); } }
let editingFactId = null;

factSearch && factSearch.addEventListener('input', (e)=>{ renderFactsList(e.target.value.trim().toLowerCase()); });
saveFactBtn && saveFactBtn.addEventListener('click', ()=>{ if(!editingFactId) return; const s=editSubject.value.trim(), o=editObject.value.trim(); const idx=state.knowledge.findIndex(x=>x.id===editingFactId); if(idx<0) return; state.knowledge[idx].subject=s; state.knowledge[idx].object=o; state.knowledge[idx].raw=`${s} is ${o}`; saveState(); renderFactsList(); try{ buildTFIDFForKnowledge(); if(state.embeddings && state.embeddings.vectors) state.embeddings.vectors = {}; }catch(e){} factsModal.setAttribute('aria-hidden','true'); editingFactId=null; });
deleteFactBtn && deleteFactBtn.addEventListener('click', ()=>{ if(!editingFactId) return; state.knowledge = state.knowledge.filter(x=>x.id!==editingFactId); saveState(); renderFactsList(); try{ buildTFIDFForKnowledge(); if(state.embeddings && state.embeddings.vectors) state.embeddings.vectors = {}; }catch(e){} factsModal.setAttribute('aria-hidden','true'); editingFactId=null; });

manageFactsBtn && manageFactsBtn.addEventListener('click', ()=>{ factsModal.setAttribute('aria-hidden','false'); renderFactsList(); });
document.getElementById('closeFacts') && document.getElementById('closeFacts').addEventListener('click', ()=>{ factsModal.setAttribute('aria-hidden','true'); });

// --- TF-IDF local semantic vectors ---
function buildTFIDFForKnowledge(){ const docs = state.knowledge.map(f=>((f.subject||'')+' '+(f.object||'')).toLowerCase()); const tokDocs = docs.map(d=>tokenize(d)); const vocab={}; tokDocs.forEach(tokens=>tokens.forEach(t=>{ vocab[t]=(vocab[t]||0)+1; })); const terms=Object.keys(vocab); const idf={}; for(const t of terms){ let df=0; for(const tokens of tokDocs) if(tokens.includes(t)) df++; idf[t]=Math.log(1 + (docs.length / (1 + df))); } const vectors=tokDocs.map(tokens=>{ const tf={}; for(const t of tokens) tf[t]=(tf[t]||0)+1; const vec={}; for(const t in tf) vec[t]=(tf[t]/tokens.length)*(idf[t]||1); return vec; }); state._tfidf={terms,idf,vectors}; saveState(); }
function queryTFIDFVector(query){ const tokens=tokenize(query.toLowerCase()); const tf={}; for(const t of tokens) tf[t]=(tf[t]||0)+1; const vec={}; for(const t in tf) vec[t]= state._tfidf && state._tfidf.idf[t] ? (tf[t]/tokens.length)*state._tfidf.idf[t] : (tf[t]/tokens.length); return vec; }
function cosineVec(a,b){ let dot=0, na=0, nb=0; for(const k in a){ dot+=(a[k]||0)*(b[k]||0); na+=(a[k]||0)*(a[k]||0); } for(const k in b){ nb+=(b[k]||0)*(b[k]||0); } if(na===0||nb===0) return 0; return dot/(Math.sqrt(na)*Math.sqrt(nb)); }

// --- OpenAI embeddings wrapper (optional) ---
async function callEmbeddingAPI(text){ const key = (state.emb && state.emb.key) || (state.llm && state.llm.key); if(!key) throw new Error('No embedding API key'); const url='https://api.openai.com/v1/embeddings'; const body={model:'text-embedding-3-small',input:text}; const res = await fetch(url,{method:'POST',headers:{'Authorization':`Bearer ${key}`,'Content-Type':'application/json'},body:JSON.stringify(body)}); if(!res.ok){ const txt=await res.text(); throw new Error('Embedding API error: '+txt); } const data=await res.json(); return data.data && data.data[0] && data.data[0].embedding; }


async function buildEmbeddingsForKnowledge(){ if(!state.knowledge.length) return; const provider = (embProviderEl && embProviderEl.value) || (state.emb && state.emb.provider) || 'local'; const key = (state.emb && state.emb.key) || (state.llm && state.llm.key);
  if(provider==='openai' && key){ state.embeddings = state.embeddings || {vectors:{}}; for(const f of state.knowledge){ try{ const text = `${f.subject} — ${f.object}`; const vec = await callEmbeddingAPI(text); if(vec) state.embeddings.vectors[f.id]=vec; }catch(e){ console.warn('embed error',e); } } saveState(); alert('Built OpenAI embeddings (cached).'); } else { buildTFIDFForKnowledge(); alert('Built local TF-IDF vectors.'); } }

function cosineArray(a,b){ let dot=0, na=0, nb=0; for(let i=0;i<a.length;i++){ dot += (a[i]||0)*(b[i]||0); na += (a[i]||0)*(a[i]||0); } for(let i=0;i<b.length;i++) nb += (b[i]||0)*(b[i]||0); if(na===0||nb===0) return 0; return dot/(Math.sqrt(na)*Math.sqrt(nb)); }

async function semanticSearch(query, topK=3){ if(!query) return []; const provider=embProviderEl?embProviderEl.value:'local'; if(provider==='openai' && state.embeddings && state.embeddings.vectors && state.llm && state.llm.key){ try{ const qvec = await callEmbeddingAPI(query); const scored=[]; for(const f of state.knowledge){ const v = state.embeddings.vectors[f.id]; if(!v) continue; const sim = cosineArray(qvec,v); scored.push({f,score:sim}); } scored.sort((a,b)=>b.score-a.score); return scored.slice(0,topK).map(s=>s.f); }catch(e){ console.warn('embedding query failed',e); } } if(!state._tfidf) buildTFIDFForKnowledge(); const qv = queryTFIDFVector(query); const scored=[]; for(let i=0;i<state.knowledge.length;i++){ const f=state.knowledge[i]; const vec = state._tfidf.vectors[i]||{}; const sim = cosineVec(qv, vec); scored.push({f,score:sim}); } scored.sort((a,b)=>b.score-a.score); return scored.slice(0,topK).filter(s=>s.score>0.02).map(s=>s.f); }

async function semanticSearch(query, topK=3){ if(!query) return []; const qLower = query.toLowerCase().trim(); const provider=embProviderEl?embProviderEl.value:'local';
  // Use OpenAI embeddings if configured
  if(provider==='openai' && state.embeddings && state.embeddings.vectors && state.llm && state.llm.key){ try{ const qvec = await callEmbeddingAPI(query); const scored=[]; for(const f of state.knowledge){ const v = state.embeddings.vectors[f.id]; if(!v) continue; const sim = cosineArray(qvec,v); scored.push({f,score:sim}); } scored.sort((a,b)=>b.score-a.score); return scored.slice(0,topK).map(s=>s.f); }catch(e){ console.warn('embedding query failed',e); }
  }

  // Local TF-IDF path with fuzzy subject boosting
  if(!state._tfidf) buildTFIDFForKnowledge(); const qv = queryTFIDFVector(query); const scored=[];
  for(let i=0;i<state.knowledge.length;i++){ const f=state.knowledge[i]; const vec = (state._tfidf && state._tfidf.vectors && state._tfidf.vectors[i]) || {}; let sim = cosineVec(qv, vec);
    // subject fuzzy match boost
    const subj = (f.subject||'').toLowerCase(); if(subj){ const lev = levenshtein(qLower, subj); const maxLen = Math.max(qLower.length, subj.length, 1); const nameSim = 1 - (lev / maxLen); if(nameSim>0.45) sim += nameSim * 0.6; }
    // token overlap small boost
    const qTokens = tokenize(qLower); const subjTokens = tokenize(subj); let overlap=0; for(const t of qTokens) if(subjTokens.includes(t)) overlap++; if(overlap>0) sim += (overlap / Math.max(qTokens.length,1)) * 0.15;
    scored.push({f,score:sim}); }
  scored.sort((a,b)=>b.score-a.score);
  // return results above a lower threshold but keep at least one if close match
  const results = scored.filter(s=>s.score>0.02).slice(0,topK).map(s=>s.f);
  if(results.length===0 && scored.length>0 && scored[0].score>0) return [scored[0].f];
  return results; }

// --- Dictionary lookup (offline preferred, fallback to dictionaryapi.dev) ---
async function lookupDictionary(word){ word=(word||'').trim().toLowerCase(); if(!word) return null; if(state.dictionary && state.dictionary[word]) return state.dictionary[word]; if(state.dictionaryOffline && state.dictionaryOffline[word]){ const defs = state.dictionaryOffline[word]; const out={word,defs:defs.map(d=>({part:'',definition:d})),raw:defs,fetched:Date.now(),source:'offline'}; state.dictionary[word]=out; saveState(); return out; } try{ const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`); if(!res.ok) return null; const data = await res.json(); const defs=[]; for(const entry of data){ if(entry.meanings){ for(const m of entry.meanings){ const part=m.partOfSpeech||''; for(const d of m.definitions||[]){ const example = d.example ? ` — e.g. ${d.example}` : ''; defs.push({part,definition: d.definition + example}); } } } } const out={word,defs,raw:data,fetched:Date.now()}; state.dictionary[word]=out; saveState(); return out; }catch(err){ console.warn('dict failed',err); return null; } }

// Import dictionary JSON (file input)
if(importDictInput){
  importDictInput.addEventListener('change', (e)=>{
    const f = e.target.files && e.target.files[0]; if(!f) return;
    const r = new FileReader();
    r.onload = () => {
      try{
        const obj = JSON.parse(r.result);
        const map = {};
        if(Array.isArray(obj)){
          for(const entry of obj){ if(entry.word && entry.meanings){ map[entry.word] = (map[entry.word]||[]).concat(entry.meanings.flatMap(m=> (m.definitions||[]).map(d=>d.definition))); } }
        } else if(typeof obj === 'object'){
          Object.assign(map, obj);
        }
        state.dictionaryOffline = state.dictionaryOffline || {};
        Object.assign(state.dictionaryOffline, map);
        saveState();
        alert(getText('dictionaries_imported_alert',{count: Object.keys(map).length}));
      }catch(err){
        alert(getText('import_failed'));
      }
    };
    r.readAsText(f);
  });
}

// --- Sessions & UI ---
function renderSessions(){ if(!sessionListEl) return; sessionListEl.innerHTML=''; for(const s of state.sessions){ const li=document.createElement('li'); li.textContent=s.name; li.dataset.id=s.id; if(s.id===currentSessionId) li.classList.add('active'); li.addEventListener('click', ()=>{ switchSession(s.id); }); sessionListEl.appendChild(li); } }
function switchSession(id){ currentSessionId=id; state.currentSessionId=id; saveState(); renderSessions(); loadCurrentConversation(); }
function newSession(){ const name='Session '+(state.sessions.length+1); const s={id:cryptoId(),name,messages:[]}; state.sessions.push(s); saveState(); renderSessions(); switchSession(s.id); }
newSessionBtn && newSessionBtn.addEventListener('click', newSession);
function loadCurrentConversation(){ chatEl.innerHTML=''; const s=state.sessions.find(x=>x.id===currentSessionId); if(!s) return; for(const m of s.messages.slice(-500)) appendMessage(m.text, m.role==='user'?'user':'Jet',{timestamp:m.timestamp}); }
renderSessions(); loadCurrentConversation();

// contacts
function renderContacts(){ if(!contactsListEl) return; contactsListEl.innerHTML=''; for(const c of state.contacts){ const li=document.createElement('li'); li.textContent=c.name; contactsListEl.appendChild(li); } }
renderContacts();

broadcastBtn && broadcastBtn.addEventListener('click', ()=>{ const text = prompt('Message to send to everyone:'); if(!text) return; const session = state.sessions.find(x=>x.id===currentSessionId); for(const c of state.contacts){ const note={role:'system', text:`Sent to ${c.name}: ${text}`, timestamp:Date.now()}; session.messages.push(note); appendMessage(note.text,'Jet',{timestamp:note.timestamp}); } saveState(); });

// Build embeddings UI
buildEmbBtn && buildEmbBtn.addEventListener('click', ()=>{ buildEmbeddingsForKnowledge(); });

// Clear chat button: clear current session messages and DOM
clearBtn && clearBtn.addEventListener('click', ()=>{
  const s = state.sessions.find(x=>x.id===currentSessionId);
  if(s){ s.messages = []; saveState(); }
  if(chatEl) chatEl.innerHTML='';
});

// wire LLM UI
if(state.llm){ llmEnable && (llmEnable.checked = !!state.llm.enabled); llmKey && (llmKey.value = state.llm.key || ''); llmProvider && (llmProvider.value = state.llm.provider || 'openai'); }
llmEnable && llmEnable.addEventListener('change',(e)=>{ state.llm.enabled = !!e.target.checked; saveState(); });
llmKey && llmKey.addEventListener('input',(e)=>{ state.llm.key = e.target.value.trim(); saveState(); });
llmProvider && llmProvider.addEventListener('change',(e)=>{ state.llm.provider = e.target.value; saveState(); });

// wire Smart AI toggle (built-in cloud AI via Netlify AI Gateway)
if(smartEnableEl){ smartEnableEl.checked = state.smart && state.smart.enabled !== false; smartEnableEl.addEventListener('change',(e)=>{ state.smart = state.smart || {}; state.smart.enabled = !!e.target.checked; saveState(); }); }

// wire embeddings UI (persist provider/key/enable)
if(state.emb){ embEnableEl && (embEnableEl.checked = !!state.emb.enabled); embProviderEl && (embProviderEl.value = state.emb.provider || 'local'); embKeyEl && (embKeyEl.value = state.emb.key || ''); }
embEnableEl && embEnableEl.addEventListener('change',(e)=>{ state.emb.enabled = !!e.target.checked; saveState(); });
embProviderEl && embProviderEl.addEventListener('change',(e)=>{ state.emb.provider = e.target.value; saveState(); });
embKeyEl && embKeyEl.addEventListener('input',(e)=>{ state.emb.key = e.target.value.trim(); saveState(); });

// language selector wiring
if(langSelect){ try{ langSelect.value = state.lang || 'en'; }catch(e){} langSelect.addEventListener('change',(e)=>{ state.lang = e.target.value || 'en'; saveState(); // update TTS locale and speech recognition
    if(window.speechSynthesis && speechSynthesis.speaking){ /* no-op */ }
    if(typeof recog !== 'undefined' && recog && recog.lang){ try{ recog.lang = LOCALES[state.lang] || 'en-US'; }catch(e){} }
  }); }

// Import/export data
exportBtn && exportBtn.addEventListener('click', ()=>{ const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'}); const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='jet-data.json'; a.click(); URL.revokeObjectURL(url); });
  importInput && importInput.addEventListener('change',(e)=>{ const f=e.target.files&&e.target.files[0]; if(!f) return; const r=new FileReader(); r.onload=()=>{ try{ const obj=JSON.parse(r.result); if(obj.knowledge) state.knowledge = state.knowledge.concat(obj.knowledge); if(obj.sessions) state.sessions = state.sessions.concat(obj.sessions); saveState(); appendMessage(getText('import_complete'),'Jet',{timestamp:Date.now()}); try{ if(state.knowledge && state.knowledge.length) buildTFIDFForKnowledge(); }catch(err){} renderSessions(); }catch(err){ appendMessage(getText('import_failed'),'Jet'); } }; r.readAsText(f); });

// Learn button
learnBtn && learnBtn.addEventListener('click', ()=>{ const v=learnInput.value.trim(); if(!v) return; const f=addFactAndReindex(v); learnInput.value=''; appendMessage(`${getText('learned')}: ${f.subject} -> ${f.object}`,'Jet',{timestamp:Date.now()}); });

// Voice input
let recog=null; if('webkitSpeechRecognition' in window || 'SpeechRecognition' in window){ const SR = window.SpeechRecognition || window.webkitSpeechRecognition; recog = new SR(); recog.lang = LOCALES[state.lang] || 'en-US'; recog.interimResults=false; recog.maxAlternatives=1; recog.addEventListener('result', (ev)=>{ const t=ev.results[0][0].transcript; input.value=t; form.dispatchEvent(new Event('submit')); }); recog.addEventListener('end', ()=>{ voiceBtn.classList.remove('listening'); }); voiceBtn && voiceBtn.addEventListener('click', ()=>{ if(!recog) return; try{ recog.start(); voiceBtn.classList.add('listening'); }catch(e){console.warn(e);} }); } else { if(voiceBtn){ voiceBtn.style.opacity=0.35; voiceBtn.title='Voice not supported'; } }

// --- LLM call wrapper (OpenAI simple) ---
async function callLLM(prompt, sessionCtx=[]){ if(!state.llm || !state.llm.enabled || !state.llm.key) throw new Error('LLM not configured'); if(state.llm.provider==='openai'){ const url='https://api.openai.com/v1/chat/completions';
    // safety/system prompt and context trimming
    let systemContent = 'You are Jet, a concise, helpful assistant. Refuse to provide illegal, harmful, or unsafe instructions.';
    try{ const langName = LANG_NAMES[state.lang] || LANG_NAMES.en; systemContent += ` Respond in ${langName}.`; }catch(e){}
    const systemMsg = {role:'system', content: systemContent};
    const safeCtx = sessionCtx.slice(-8).map(m=>({role: m.role==='user'?'user':'assistant', content: (m.text||'').toString().slice(0,1200)}));
    const userPrompt = (prompt||'').toString().slice(0,2000);
    const messages = [systemMsg].concat(safeCtx);
    messages.push({role:'user', content:userPrompt});
    const body={model:'gpt-3.5-turbo', messages, max_tokens:400};
    const res = await fetch(url,{method:'POST', headers:{'Authorization':`Bearer ${state.llm.key}`,'Content-Type':'application/json'}, body: JSON.stringify(body)});
    if(!res.ok){ const txt=await res.text(); throw new Error('LLM error: '+txt); }
    const data = await res.json(); const out = data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content; return out || null; }
  throw new Error('Unsupported provider'); }

// --- Smart AI via Netlify Function (Claude) ---
async function callSmartAI(prompt, sessionCtx=[]){
  const history = sessionCtx.slice(-8).map(m=>({role: m.role==='user'?'user':'assistant', text:(m.text||'').toString()}));
  const res = await fetch('/api/chat', {
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body: JSON.stringify({prompt, history, lang: state.lang||'en'})
  });
  if(!res.ok){ const txt=await res.text().catch(()=>''); throw new Error('Smart AI error: '+(txt||res.status)); }
  const data = await res.json();
  if(data && data.error) throw new Error(data.error);
  return (data && data.reply) || null;
}


// --- submit handler: dictionary, smart AI (primary), BYO LLM, semantic search, local fallback ---
form && form.addEventListener('submit', async (e)=>{
  e.preventDefault(); const v = input.value.trim(); if(!v) return; const session = state.sessions.find(x=>x.id===currentSessionId); const userMsg = {role:'user', text:v, timestamp:Date.now()}; session.messages.push(userMsg); saveState(); appendMessage(v,'user',{timestamp:userMsg.timestamp}); input.value='';

  // detect dictionary queries
  const dictMatch = v.match(/^(?:what does|what's|what is|define|meaning of|meaning for)\s+"?([a-zA-Z'-]+)"?\??$/i) || v.match(/^([a-zA-Z'-]+)\s+meaning\??$/i);
  if(dictMatch){ const word = dictMatch[1]; const typing = appendTyping(); try{ const out = await lookupDictionary(word); typing.remove(); if(!out || !out.defs || out.defs.length===0){ const reply = getText('couldnt_find',{word}); const replyMsg={role:'Jet', text:reply, timestamp:Date.now()}; session.messages.push(replyMsg); saveState(); appendMessage(reply,'Jet',{timestamp:replyMsg.timestamp}); speak(reply); } else { const parts = {}; for(const d of out.defs){ parts[d.part||''] = parts[d.part||'']||[]; parts[d.part||''].push(d.definition); } let text = getText('definitions_for',{word: out.word}) + '\n'; for(const p in parts){ text += `(${p||'def'}) ${parts[p].slice(0,3).join(' ; ')}\n`; } const replyMsg={role:'Jet', text, timestamp:Date.now()}; session.messages.push(replyMsg); saveState(); appendMessage(text,'Jet',{timestamp:replyMsg.timestamp}); speak(text); } }catch(err){ typing.remove(); appendMessage(getText('dict_failed'),'Jet'); } return; }

  const sessionCtx = session.messages.slice(-10);

  // BYO LLM override (user-supplied OpenAI key)
  if(state.llm && state.llm.enabled && state.llm.key){
    const typingNode = appendTyping();
    try{ const llmReply = await callLLM(v, sessionCtx); typingNode.remove(); const replyText = llmReply || 'LLM returned empty.'; const replyMsg={role:'Jet', text:replyText, timestamp:Date.now()}; session.messages.push(replyMsg); saveState(); appendMessage(replyText,'Jet',{timestamp:replyMsg.timestamp}); speak(replyText); return; }
    catch(err){ typingNode.remove(); console.warn('BYO LLM error',err); }
  }

  // Primary path: built-in Smart AI (Claude via Netlify AI Gateway)
  if(state.smart && state.smart.enabled !== false){
    const typingNode = appendTyping();
    try{
      const reply = await callSmartAI(v, sessionCtx);
      typingNode.remove();
      if(reply){ const replyMsg={role:'Jet', text:reply, timestamp:Date.now()}; session.messages.push(replyMsg); saveState(); appendMessage(reply,'Jet',{timestamp:replyMsg.timestamp}); speak(reply); return; }
    }catch(err){ typingNode.remove(); console.warn('Smart AI unavailable, falling back',err); }
  }

  // Fallback: rule-based generator (greetings, time, jokes, math) when cloud AI is off/unreachable
  const typingNode = appendTyping();
  setTimeout(async ()=>{ typingNode.remove(); const r = await generateReplyFallback(v); const replyMsg={role:'Jet', text:r, timestamp:Date.now()}; session.messages.push(replyMsg); saveState(); appendMessage(r,'Jet',{timestamp:replyMsg.timestamp}); speak(r); }, 300 + Math.min(900, v.length*15));
});

// simple fallback generator (greetings, time, jokes, math)

async function generateReplyFallback(text){ const t=text.toLowerCase().trim(); if(!t) return getText('say_something');
  if(/^(hi|hello|hey)\b/.test(t)) return getText('greeting');
  if(t.includes('time')) return `${getText('time_prefix')} ${new Date().toLocaleString()}`;
  if(t.includes('joke')){ const jokes = (TRANSLATIONS[state.lang] && TRANSLATIONS[state.lang].jokes) || TRANSLATIONS.en.jokes || ['Why did the developer go broke? Because he used up all his cache.']; return jokes[Math.floor(Math.random()*jokes.length)]; }

  // math
  const mathMatch = text.match(/(?:what is|calculate|compute)?\s*([0-9\s+\-*/().%]+)\s*\??$/i); if(mathMatch){ const val = sanitizeMath(mathMatch[1]); if(val!==null) return `${getText('result_prefix')} ${val}`; }
  return getText('nice_question'); }

// speak helper already defined

// sanitize math
function sanitizeMath(expr){ if(!/^[0-9+\-*/(). %]+$/.test(expr)) return null; try{ return Function(`return (${expr})`)(); }catch(e){return null} }

// --- Porter stemmer (small implementation) ---
// Light-weight Porter stemmer (minimal)
function stem(word){ return word.replace(/(ing|ed|ly|s)$/,''); }

// --- initial welcome/load ---
if(state.sessions && state.sessions.length){ loadCurrentConversation(); } else { appendMessage(getText('welcome'),'Jet'); }

// --- end of script ---
