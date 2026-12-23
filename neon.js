function makeQuiz(docs) {
  if (!Array.isArray(docs) || !docs.length) return [];
  const stop = new Set('ve ile bir bu şu o da de ki için gibi daha en çok az her ama fakat ancak veya ya hem ne nasıl neden niçin kim hangi kadar göre karşı sonra önce üzere olarak olan olur oldu olmak ise mi mı mu mü ben sen biz siz onlar var yok tüm bütün bazı diğer ayrıca çünkü eğer yani sadece yalnız bile artık hâlâ hala zaten hep hiç'.split(' '));
  const tr = s => String(s || '').toLocaleLowerCase('tr');
  const rx = /[a-zçğıöşüâîûA-ZÇĞİÖŞÜÂÎÛ]+/g;
  const shuf = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
  const wordMap = new Map(), df = new Map(), titles = [];
  for (const d of docs) {
    const t = String(d && d.title || '').trim();
    if (t && !titles.some(x => tr(x) === tr(t))) titles.push(t);
    const seen = new Set();
    for (const m of String(d && d.plain || '').matchAll(rx)) {
      const k = tr(m[0]);
      if (k.length < 4 || stop.has(k)) continue;
      if (!wordMap.has(k)) wordMap.set(k, m[0]);
      if (!seen.has(k)) { seen.add(k); df.set(k, (df.get(k) || 0) + 1); }
    }
  }
  const pool = [...wordMap.values()], fallback = ['Kavram', 'Yöntem', 'İlke', 'Süreç'];
  const pickChoices = (ans, src) => {
    const out = [ans], used = new Set([tr(ans)]);
    for (const c of shuf(src).concat(shuf(pool), fallback)) {
      const k = tr(c);
      if (out.length >= 4) break;
      if (k && !used.has(k)) { used.add(k); out.push(c); }
    }
    return shuf(out);
  };
  const quiz = [], usedAns = new Set(), usedP = new Set();
  for (const d of docs) {
    const title = String(d && d.title || '').trim();
    for (const s of String(d && d.plain || '').split(/[.!?\n]+/).map(x => x.trim()).filter(Boolean)) {
      if (quiz.length >= 10) break;
      const cands = [...s.matchAll(rx)].filter(m => { const k = tr(m[0]); return k.length >= 4 && !stop.has(k) && !usedAns.has(k); })
        .sort((x, y) => (df.get(tr(x[0])) || 1) - (df.get(tr(y[0])) || 1) || y[0].length - x[0].length);
      if (!cands.length || s.split(/\s+/).length<3) continue;
      const p = cands[0], ans = p[0], k = tr(ans);
      const blank = s.slice(0, p.index) + '_____' + s.slice(p.index + ans.length);
      const prompt = title && !tr(title).includes(k) ? title + ': ' + blank : blank;
      if (usedP.has(prompt)) continue;
      usedAns.add(k); usedP.add(prompt);
      quiz.push({ prompt, choices: pickChoices(ans, pool), answer: ans });
    }
  }
  for (const d of docs) {
    if (quiz.length >= 10) break;
    const title = String(d && d.title || '').trim();
    if (!title || usedAns.has('t:' + tr(title))) continue;
    const plain = String(d && d.plain || '').trim(), folder = String(d && d.folder || '').trim();
    const snip = plain.replace(new RegExp(title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '_____').slice(0, 140).trim();
    const prompt = snip ? 'Bu açıklama hangi başlığa aittir? "' + snip + '"' : folder ? '"' + folder + '" klasöründeki başlık hangisidir?' : '';
    if (!snip || !prompt || usedP.has(prompt)) continue;
    usedAns.add('t:' + tr(title)); usedP.add(prompt);
    quiz.push({ prompt, choices: pickChoices(title, titles), answer: title });
  }
  return quiz;
}

function knowledgeEdges(docs) {
  if (!Array.isArray(docs) || docs.length < 2) return [];
  const stop = new Set('ve ile bir bu şu o da de ki için gibi daha en çok az her ama fakat ancak veya ya hem ne nasıl neden niçin kim hangi kadar göre karşı sonra önce üzere olarak olan olur oldu olmak ise mi mı mu mü ben sen biz siz onlar var yok tüm bütün bazı diğer ayrıca çünkü eğer yani sadece yalnız bile artık hâlâ hala zaten hep hiç'.split(' '));
  const tr = s => String(s || '').toLocaleLowerCase('tr');
  const rx = /[a-zçğıöşüâîûA-ZÇĞİÖŞÜÂÎÛ]+/g;
  const df = new Map();
  const parsed = docs.map(d => {
    const tf = new Map();
    const add = (txt, w) => { for (const m of String(txt || '').matchAll(rx)) { const k = tr(m[0]); if (k.length >= 4 && !stop.has(k)) tf.set(k, (tf.get(k) || 0) + w); } };
    add(d && d.title, 2); add(d && d.plain, 1);
    for (const k of tf.keys()) df.set(k, (df.get(k) || 0) + 1);
    return { id: String(d && d.id || ''), folder: String(d && d.folder || '').trim(), tf };
  });
  const edges = [], n = parsed.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const x = parsed[i], y = parsed[j];
      if (!x.id || !y.id || x.id === y.id) continue;
      let best = '', bestScore = 0;
      for (const [k, vx] of x.tf) {
        const vy = y.tf.get(k);
        if (!vy) continue;
        const score = (vx + vy) * Math.log((n + 1) / ((df.get(k) || 1) + 0.5));
        if (score > bestScore || (score === bestScore && k.length > best.length)) { bestScore = score; best = k; }
      }
      if (best) edges.push({ a: x.id, b: y.id, label: best });
      else if (x.folder && tr(x.folder) === tr(y.folder)) edges.push({ a: x.id, b: y.id, label: x.folder });
    }
  }
  return edges;
}
