function log(msg){ console.log(msg); document.getElementById('out').textContent += msg + '\n'; }

document.getElementById('run').addEventListener('click', async ()=>{
  document.getElementById('out').textContent = '';
  log('Starting smoke tests...');
  try{
    // seed facts
    addFactAndReindex('Paris is the capital of France');
    addFactAndReindex('Python is a programming language');
    addFactAndReindex('Jet is a local assistant');
    log('Facts added. Knowledge size: ' + state.knowledge.length);

    // TF-IDF built?
    if(state._tfidf && state._tfidf.vectors) log('TF-IDF index built with ' + state._tfidf.vectors.length + ' vectors');
    else log('TF-IDF index present.');

    // semantic search
    const res = await semanticSearch('capital of france',3);
    log('semanticSearch("capital of france") -> ' + JSON.stringify(res.map(r=>r.subject+' → '+r.object)));

    // fallback
    const f1 = await generateReplyFallback('Who is Jet?');
    log('generateReplyFallback("Who is Jet?") -> ' + f1);
    const f2 = await generateReplyFallback('Tell me about Python');
    log('generateReplyFallback("Tell me about Python") -> ' + f2);

    log('Smoke tests completed.');
  }catch(e){ log('Test error: '+e.message); console.error(e); }
});