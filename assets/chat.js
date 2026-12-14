/* Anfrage-Assistent – Alexander's GaLaBau
   Fragt die Anfrage Schritt für Schritt ab und übergibt sie per WhatsApp
   (wa.me, vom Kunden abgeschickt) und/oder per E-Mail (Formspree). */
(function () {
  var WA_NUMBER = '4915565010926';
  var FORMSPREE = 'https://formspree.io/f/mkoenqwq';

  var steps = [
    { key: 'leistung', q: 'Hallo! 👋 Ich nehme deine Anfrage für Alexander auf. Worum geht es?', type: 'chips',
      options: ['Gartenpflege & Garten-Rettung', 'Hecken-, Strauch- & Efeuentfernung', 'Terrassen-, Hof- & Zaunreinigung', 'Saisonpflege & regelmäßige Gartenbetreuung', 'Etwas anderes'] },
    { key: 'beschreibung', q: 'Beschreib kurz, was gemacht werden soll – z. B. Größe der Fläche oder Zustand.', type: 'text', multiline: true, placeholder: 'z. B. ca. 20 m Hecke, stark zugewachsen', optional: true },
    { key: 'ort', q: 'Wo befindet sich der Garten? (PLZ oder Stadtteil)', type: 'text', placeholder: 'z. B. 50767 Köln' },
    { key: 'tag', q: 'An welchem Tag passt dir eine Rückmeldung am besten?', type: 'chips',
      options: ['Heute', 'Morgen', 'Diese Woche', 'Egal – so bald wie möglich'] },
    { key: 'uhrzeit', q: 'Und zu welcher Uhrzeit?', type: 'chips',
      options: ['Vormittags (7–12 Uhr)', 'Mittags (12–15 Uhr)', 'Nachmittags (15–18 Uhr)', 'Abends (18–20 Uhr)', 'Egal'] },
    { key: 'name', q: 'Wie heißt du?', type: 'text', placeholder: 'Vor- und Nachname', autocomplete: 'name' },
    { key: 'telefon', q: 'Unter welcher Nummer erreicht Alexander dich?', type: 'tel', placeholder: 'z. B. 0170 1234567', autocomplete: 'tel' },
    { key: 'kanal', q: 'Wie soll sich Alexander bei dir melden?', type: 'chips', options: ['Per WhatsApp', 'Per Anruf'] }
  ];

  var labels = { leistung: 'Leistung', beschreibung: 'Beschreibung', ort: 'Ort', tag: 'Wunschtag', uhrzeit: 'Uhrzeit', name: 'Name', telefon: 'Telefon', kanal: 'Rückmeldung' };
  var data = {}, i = 0, built = false, panel, log, inputArea, launcher;

  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function build() {
    if (built) return; built = true;
    panel = el('div', 'chat'); panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Anfrage-Assistent'); panel.hidden = true;
    panel.innerHTML =
      '<div class="chat-head"><span class="chat-av"><img src="/assets/img/alexander-avatar.webp" alt=""></span>' +
      '<div><strong>Anfrage an Alexander</strong><span>Antwort meist am selben Tag</span></div>' +
      '<button type="button" class="chat-x" aria-label="Schließen">×</button></div>' +
      '<div class="chat-log" aria-live="polite"></div><div class="chat-in"></div>';
    document.body.appendChild(panel);
    log = panel.querySelector('.chat-log'); inputArea = panel.querySelector('.chat-in');
    panel.querySelector('.chat-x').addEventListener('click', close);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden) close(); });
    ask();
  }

  function bot(html) { var m = el('div', 'msg bot', html); log.appendChild(m); scroll(); return m; }
  function me(text) { var m = el('div', 'msg me'); m.textContent = text; log.appendChild(m); scroll(); }
  function scroll() { log.scrollTop = log.scrollHeight; }

  function ask() {
    inputArea.innerHTML = '';
    if (i >= steps.length) return summary();
    var s = steps[i];
    var typing = bot('<span class="dots"><i></i><i></i><i></i></span>');
    setTimeout(function () { typing.innerHTML = esc(s.q); render(s); }, 450);
  }

  function render(s) {
    inputArea.innerHTML = '';
    if (s.type === 'chips') {
      var wrap = el('div', 'chips');
      s.options.forEach(function (o) {
        var b = el('button', 'chip'); b.type = 'button'; b.textContent = o;
        b.addEventListener('click', function () { answer(s, o); });
        wrap.appendChild(b);
      });
      inputArea.appendChild(wrap);
      wrap.querySelector('button').focus({ preventScroll: true });
    } else {
      var f = el('form', 'chat-form');
      var inp = s.multiline ? el('textarea') : el('input');
      if (!s.multiline) inp.type = s.type === 'tel' ? 'tel' : 'text';
      if (s.multiline) inp.rows = 2;
      inp.placeholder = s.placeholder || ''; if (s.autocomplete) inp.autocomplete = s.autocomplete;
      inp.setAttribute('aria-label', s.q);
      var send = el('button', 'chat-send', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12l16-8-6 16-2-6z" fill="currentColor"/></svg>');
      send.type = 'submit'; send.setAttribute('aria-label', 'Senden');
      f.appendChild(inp); f.appendChild(send);
      var err = el('p', 'chat-err');
      inputArea.appendChild(f); inputArea.appendChild(err);
      if (s.optional) {
        var skip = el('button', 'chat-skip', 'Überspringen'); skip.type = 'button';
        skip.addEventListener('click', function () { answer(s, ''); });
        inputArea.appendChild(skip);
      }
      if (s.multiline) inp.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); f.requestSubmit(); } });
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var v = inp.value.trim();
        if (!v && !s.optional) { err.textContent = 'Bitte kurz ausfüllen.'; return; }
        if (s.type === 'tel' && v.replace(/[^\d]/g, '').length < 6) { err.textContent = 'Bitte eine gültige Telefonnummer eingeben.'; return; }
        answer(s, v);
      });
      inp.focus({ preventScroll: true });
    }
  }

  function answer(s, v) {
    data[s.key] = v;
    me(v || '– übersprungen –');
    i++; ask();
  }

  function text() {
    var tag = { 'Heute': 'heute', 'Morgen': 'morgen', 'Diese Woche': 'diese Woche', 'Egal – so bald wie möglich': 'so bald wie möglich' }[data.tag] || data.tag;
    var zeit = data.uhrzeit && data.uhrzeit !== 'Egal' ? ', am besten ' + data.uhrzeit.replace(/^(\w+) \((.*)\)$/, function (m, a, b) { return a.toLowerCase() + ' (' + b + ')'; }) : '';
    var lines = ['Hallo Alexander 👋', ''];
    lines.push(data.leistung === 'Etwas anderes'
      ? 'ich habe eine Anfrage für meinen Außenbereich.'
      : 'ich interessiere mich für *' + data.leistung + '*.');
    lines.push('');
    if (data.beschreibung) lines.push('📝 ' + data.beschreibung);
    lines.push('📍 ' + data.ort);
    lines.push('📅 Rückmeldung: ' + tag + zeit);
    lines.push(data.kanal === 'Per Anruf'
      ? '📞 Ruf mich gern an: ' + data.telefon
      : '💬 Melde dich gern hier per WhatsApp (Tel. ' + data.telefon + ')');
    lines.push('', 'Viele Grüße', data.name, '', '— gesendet über alexander-galabau.de');
    return lines.join('\n');
  }

  function summary() {
    var rows = steps.filter(function (s) { return data[s.key]; }).map(function (s) {
      return '<tr><th>' + labels[s.key] + '</th><td>' + esc(data[s.key]) + '</td></tr>';
    }).join('');
    bot('Danke, ' + esc(data.name.split(' ')[0]) + '! Hier ist deine Anfrage:<table class="sum">' + rows + '</table>');
    var box = el('div', 'chat-final');
    var wa = el('a', 'btn btn-wa btn-block', '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.2 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.5-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.8s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.3 0 .5l-.3.5-.4.4c-.1.1-.3.3-.1.6.2.3.7 1.2 1.6 1.9 1.1 1 2 1.3 2.3 1.4.3.1.5.1.6-.1l.9-1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.2.1.7-.2 1.3z"/></svg>Per WhatsApp senden');
    wa.href = 'https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(text());
    wa.target = '_blank'; wa.rel = 'noopener';
    wa.addEventListener('click', function () { mail(true); });
    var em = el('button', 'btn btn-line btn-block', 'Ohne WhatsApp absenden'); em.type = 'button';
    em.addEventListener('click', function () { mail(false, em); });
    var note = el('p', 'chat-note', 'Deine Angaben werden nur zur Bearbeitung der Anfrage verwendet. Mehr in der <a href="/datenschutz">Datenschutzerklärung</a>.');
    box.appendChild(wa); box.appendChild(em); box.appendChild(note);
    inputArea.appendChild(box);
  }

  var mailed = false;
  function mail(viaWa, btn) {
    if (mailed) { if (!viaWa) done(); return; }
    mailed = true;
    var fd = new FormData();
    steps.forEach(function (s) { fd.append(labels[s.key], data[s.key] || ''); });
    fd.append('_subject', 'Neue Anfrage: ' + data.leistung + ' – ' + data.name);
    fd.append('Gesendet über', viaWa ? 'WhatsApp + E-Mail-Kopie' : 'E-Mail');
    if (btn) { btn.disabled = true; btn.textContent = 'Wird gesendet …'; }
    fetch(FORMSPREE, { method: 'POST', body: fd, headers: { Accept: 'application/json' } })
      .then(function (r) { if (!r.ok) throw 0; if (!viaWa) done(); })
      .catch(function () {
        mailed = false;
        if (!viaWa) { btn.disabled = false; btn.textContent = 'Ohne WhatsApp absenden'; bot('Das hat leider nicht geklappt. Bitte ruf direkt an: <a href="tel:+4915565010926">0155 65010926</a>'); }
      });
    if (viaWa) setTimeout(function () { bot('WhatsApp wurde geöffnet – bitte dort noch auf <b>Senden</b> tippen. Alexander meldet sich dann ' + (data.kanal === 'Per Anruf' ? 'telefonisch' : 'per WhatsApp') + ' bei dir.'); }, 600);
  }
  function done() {
    inputArea.innerHTML = '';
    bot('✅ Deine Anfrage ist bei Alexander angekommen. Er meldet sich ' + (data.kanal === 'Per Anruf' ? 'telefonisch' : 'per WhatsApp') + ' zur gewünschten Zeit bei dir.');
  }

  function open() { build(); panel.hidden = false; document.body.classList.add('chat-open'); launcher.setAttribute('aria-expanded', 'true'); }
  function close() { panel.hidden = true; document.body.classList.remove('chat-open'); launcher.setAttribute('aria-expanded', 'false'); launcher.focus(); }

  launcher = el('button', 'chat-launch', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg><span>Anfrage starten</span>');
  launcher.type = 'button'; launcher.setAttribute('aria-expanded', 'false');
  launcher.addEventListener('click', function () { panel && !panel.hidden ? close() : open(); });
  document.body.appendChild(launcher);
  document.querySelectorAll('[data-chat-open]').forEach(function (b) { b.addEventListener('click', open); });
})();
