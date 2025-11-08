// NOEXCUSES — upgraded
(() => {
    // Elements
    const taskInput = document.getElementById('taskInput');
    const categorySelect = document.getElementById('categorySelect');
    const timeInput = document.getElementById('timeInput');
    const addBtn = document.getElementById('addBtn');
  
    const wantList = document.getElementById('wantList');
    const needList = document.getElementById('needList');
    const laterList = document.getElementById('laterList');
    const doneList = document.getElementById('doneList');
  
    const progressBar = document.getElementById('progressBar');
    const progressPercent = document.getElementById('progressPercent');
  
    const quoteEl = document.getElementById('quote');
    const inpageNotify = document.getElementById('inpageNotify');
  
    const notifyToggle = document.getElementById('notifyToggle');
    const notifyIntervalInput = document.getElementById('notifyInterval');
    const bannerToggle = document.getElementById('bannerToggle');
    const clearDoneBtn = document.getElementById('clearDone');
    const restoreAllBtn = document.getElementById('restoreAll');
    const themeToggle = document.getElementById('themeToggle');
    const yearSpan = document.getElementById('year');
  
    const exportBtn = document.getElementById('exportBtn');
    const importFile = document.getElementById('importFile');
    const autoThemeToggle = document.getElementById('autoThemeToggle');
  
    const TASK_TMPL = document.getElementById('taskTemplate');
  
    const LOCAL_KEY = 'noexcuses_tasks_v2';
    const SETTINGS_KEY = 'noexcuses_settings_v2';
  
    yearSpan.textContent = new Date().getFullYear();
  
    // Quotes
    const quotes = [
      "Лучший день, чтобы начать — сегодня.",
      "Не откладывай на завтра то, что приблизит тебя к мечте.",
      "Маленький шаг сегодня — большой результат завтра.",
      "Действуй сейчас и поблагодари себя позже.",
      "Лень — временное чувство, достижение — навсегда.",
      "Сделай 5 минут — и это может привести к началу.",
      "Каждое выполненное дело — маленькая победа."
    ];
  
    // State
    let tasks = [];
    let timers = {}; // per-task reminder timers (in-memory)
    let settings = {
      notifyEnabled: false,
      notifyIntervalMin: 60,
      bannerNotify: true,
      theme: 'dark',
      autoTheme: true
    };
  
    // Utils
    function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2,7); }
    function nowISO() { return new Date().toISOString(); }
    function parseLocalDateTime(str) {
      if (!str) return null;
      const d = new Date(str);
      return isNaN(d.getTime()) ? null : d;
    }
  
    // Load / Save
    function load() {
      const raw = localStorage.getItem(LOCAL_KEY);
      const sRaw = localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        try { tasks = JSON.parse(raw); } catch(e){ tasks = []; }
      }
      if (sRaw) {
        try { settings = Object.assign(settings, JSON.parse(sRaw)); } catch(e){}
      }
  
      notifyIntervalInput.value = settings.notifyIntervalMin;
      bannerToggle.checked = settings.bannerNotify;
      autoThemeToggle.checked = settings.autoTheme;
  
      if (settings.theme === 'light') document.documentElement.classList.add('light');
      else document.documentElement.classList.remove('light');
  
      renderAll();
      pickQuote();
      scheduleAllReminders();
    }
  
    function save() {
      localStorage.setItem(LOCAL_KEY, JSON.stringify(tasks));
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    }
  
    // Create task DOM
    function createTaskElement(task) {
      const tpl = TASK_TMPL.content.firstElementChild.cloneNode(true);
      tpl.dataset.id = task.id;
      tpl.querySelector('.text').textContent = task.text;
      tpl.querySelector('.meta').textContent = prettyMeta(task);
      const chk = tpl.querySelector('.chk');
      chk.checked = !!task.done;
      chk.addEventListener('change', () => toggleDone(task.id, chk.checked));
  
      // buttons
      tpl.querySelector('.edit').addEventListener('click', ()=> editTask(task.id));
      tpl.querySelector('.del').addEventListener('click', ()=> deleteTask(task.id));
      tpl.querySelector('.time').addEventListener('click', ()=> setTaskTime(task.id));
      tpl.querySelector('.share').addEventListener('click', ()=> shareTask(task.id));
  
      // drag & drop
      tpl.draggable = true;
      tpl.addEventListener('dragstart', (e) => {
        tpl.classList.add('dragging');
        e.dataTransfer.setData('text/plain', task.id);
        e.dataTransfer.effectAllowed = 'move';
      });
      tpl.addEventListener('dragend', ()=> tpl.classList.remove('dragging'));
  
      // double click edit
      tpl.addEventListener('dblclick', ()=> editTask(task.id));
      return tpl;
    }
  
    function prettyMeta(task) {
      const created = new Date(task.created);
      const createdStr = created.toLocaleString();
      const timeReminder = task.remindAt ? ` • напомнить ${new Date(task.remindAt).toLocaleString()}` : '';
      return createdStr + timeReminder;
    }
  
    function clearNode(node){ while(node.firstChild) node.removeChild(node.firstChild); }
  
    // Render
    function renderAll(){
      clearNode(wantList); clearNode(needList); clearNode(laterList); clearNode(doneList);
      tasks.forEach(t => {
        const el = createTaskElement(t);
        if (t.done) doneList.appendChild(el);
        else if (t.category === 'want') wantList.appendChild(el);
        else if (t.category === 'need') needList.appendChild(el);
        else laterList.appendChild(el);
      });
      makeDropTargets(); // attach drop handlers
      updateProgress();
      save();
    }
  
    function updateProgress(){
      const total = tasks.length;
      const done = tasks.filter(t=>t.done).length;
      const percent = total === 0 ? 0 : Math.round((done/total)*100);
      progressBar.style.width = percent + '%';
      progressPercent.textContent = percent + '%';
      if (percent === 100 && total > 0) celebrate();
    }
  
    // CRUD
    function addTask(text, category='want', remindAt=null){
      if (!text || !text.trim()) return;
      const t = {
        id: uid(),
        text: text.trim(),
        category,
        done: false,
        created: Date.now(),
        remindAt: remindAt ? new Date(remindAt).toISOString() : null
      };
      tasks.unshift(t);
      taskInput.value = '';
      timeInput.value = '';
      renderAll();
      scheduleReminder(t);
      flash('Задача добавлена');
    }
  
    function editTask(id){
      const t = tasks.find(x=>x.id===id);
      if (!t) return;
      const newText = prompt('Изменить задачу:', t.text);
      if (newText === null) return;
      t.text = newText.trim();
      renderAll();
      flash('Задача обновлена');
    }
  
    function deleteTask(id){
      if (!confirm('Удалить задачу?')) return;
      cancelReminder(id);
      tasks = tasks.filter(x=>x.id !== id);
      renderAll();
    }
  
    function toggleDone(id, value){
      const t = tasks.find(x=>x.id===id);
      if (!t) return;
      t.done = !!value;
      // if done — cancel scheduled reminder
      if (t.done) cancelReminder(id);
      renderAll();
    }
  
    // Move via drag/drop or programmatic
    function moveTaskToCategory(id, category){
      const t = tasks.find(x=>x.id===id);
      if (!t) return;
      t.category = category;
      renderAll();
    }
  
    // Drag & Drop: mark column as drop target and drop handler
    function makeDropTargets(){
      const cols = document.querySelectorAll('.list-column');
      cols.forEach(col => {
        col.ondrop = (e) => {
          e.preventDefault();
          const id = e.dataTransfer.getData('text/plain');
          const cat = col.dataset.category;
          if (!id || !cat) return;
          if (cat === 'done') {
            const t = tasks.find(x=>x.id===id);
            if (t) t.done = true;
          } else {
            moveTaskToCategory(id, cat);
          }
          renderAll();
        };
        col.ondragover = (e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; };
      });
    }
  
    // Scheduling reminders (per-task, only works while page open)
    function scheduleReminder(task) {
      cancelReminder(task.id);
      if (!task.remindAt) return;
      const tms = new Date(task.remindAt).getTime();
      const now = Date.now();
      const delay = tms - now;
      if (delay <= 0) {
        // time already passed — show immediate notification
        checkAndNotify(true, task);
        return;
      }
      const to = setTimeout(()=> {
        checkAndNotify(true, task);
        timers[task.id] = null;
      }, delay);
      timers[task.id] = to;
    }
  
    function cancelReminder(id){
      if (timers[id]) {
        clearTimeout(timers[id]);
        delete timers[id];
      }
    }
  
    function scheduleAllReminders(){
      Object.keys(timers).forEach(k => { clearTimeout(timers[k]); delete timers[k]; });
      tasks.forEach(t => {
        if (!t.done && t.remindAt) scheduleReminder(t);
      });
    }
  
    // Check & notify: if task provided → remind specifically, else general check
    function checkAndNotify(force=false, singleTask=null){
      const incomplete = tasks.filter(t=>!t.done);
      if (singleTask) {
        // notify about specific task
        const t = singleTask;
        if (settings.bannerNotify) flash(`Напоминание: ${t.text}`);
        if (settings.notifyEnabled && Notification.permission === 'granted') {
          new Notification('NOEXCUSES — напоминание', { body: t.text.substring(0,140), silent:true });
        }
        return;
      }
      if (incomplete.length === 0) { hideInpage(); return; }
      if (settings.bannerNotify) {
        flash(`У тебя осталось ${incomplete.length} дел — сделай хотя бы одно!`);
      }
      if (settings.notifyEnabled && Notification.permission === 'granted') {
        new Notification(`NOEXCUSES — осталось ${incomplete.length}`, { body: incomplete[0].text.substring(0,140), silent:true });
      }
    }
  
    // UI helpers
    function flash(msg, duration=6000){
      inpageNotify.textContent = msg;
      inpageNotify.classList.remove('hidden');
      setTimeout(()=> { inpageNotify.classList.add('hidden'); }, duration);
    }
    function hideInpage(){ inpageNotify.classList.add('hidden'); }
  
    // Set per-task reminder via prompt (uses datetime-local format)
    function setTaskTime(id){
      const t = tasks.find(x=>x.id===id);
      if (!t) return;
      const curr = t.remindAt ? new Date(t.remindAt).toISOString().slice(0,16) : '';
      const val = prompt('Введите дату и время напоминания (формат: YYYY-MM-DDTHH:MM). Оставьте пустым чтобы удалить.', curr);
      if (val === null) return;
      const parsed = parseLocalDateTime(val);
      if (val.trim() === '') {
        t.remindAt = null;
        cancelReminder(id);
      } else if (!parsed) {
        alert('Неверный формат даты/времени.');
        return;
      } else {
        t.remindAt = parsed.toISOString();
        scheduleReminder(t);
      }
      renderAll();
    }
  
    // share (copy text)
    function shareTask(id){
      const t = tasks.find(x=>x.id===id);
      if (!t) return;
      const payload = `${t.text} — NOEXCUSES`;
      navigator.clipboard?.writeText(payload).then(()=> flash('Скопировано в буфер'), ()=> flash('Не удалось скопировать'));
    }
  
    // Export / Import
    exportBtn.addEventListener('click', () => {
      const data = { exportedAt: new Date().toISOString(), tasks, settings };
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `noexcuses_export_${new Date().toISOString().slice(0,19).replace(/:/g,'-')}.json`;
      document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
    });
  
    importFile.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const data = JSON.parse(reader.result);
          if (Array.isArray(data.tasks)) {
            tasks = data.tasks.concat(tasks); // merge (newer on top)
            renderAll();
            scheduleAllReminders();
            flash('Импортировано успешно');
          } else alert('Файл не содержит корректный список задач.');
        } catch(e) {
          alert('Ошибка при чтении файла');
        }
      };
      reader.readAsText(file);
      importFile.value = '';
    });
  
    // Clear / restore
    clearDoneBtn.addEventListener('click', ()=> {
      if (!confirm('Очистить все завершённые?')) return;
      tasks.forEach(t => { if (t.done) cancelReminder(t.id); });
      tasks = tasks.filter(t=>!t.done);
      renderAll();
    });
    restoreAllBtn.addEventListener('click', ()=> {
      tasks.forEach(t => { if (t.done) t.done = false; });
      renderAll();
    });
  
    // Add handlers
    addBtn.addEventListener('click', ()=> addTask(taskInput.value, categorySelect.value, timeInput.value));
    taskInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') addTask(taskInput.value, categorySelect.value, timeInput.value); });
  
    // notifications toggle
    notifyToggle.addEventListener('click', async () => {
      if (settings.notifyEnabled) {
        settings.notifyEnabled = false; notifyToggle.textContent = 'Уведомления';
        startNotifyTimer(false);
        save();
        flash('Браузерные уведомления отключены');
        return;
      }
      if (Notification && Notification.permission !== 'granted') {
        try {
          const perm = await Notification.requestPermission();
          if (perm !== 'granted') { settings.notifyEnabled = false; flash('Разрешение не дано'); save(); return; }
        } catch(e){}
      }
      settings.notifyEnabled = Notification.permission === 'granted';
      notifyToggle.textContent = settings.notifyEnabled ? 'Уведомления ✓' : 'Уведомления';
      startNotifyTimer(true);
      save();
      flash('Уведомления включены');
    });
  
    // interval & banner toggle
    notifyIntervalInput.addEventListener('change', () => {
      settings.notifyIntervalMin = parseInt(notifyIntervalInput.value)||settings.notifyIntervalMin;
      startNotifyTimer(settings.notifyEnabled);
      save();
    });
    bannerToggle.addEventListener('change', (e) => { settings.bannerNotify = e.target.checked; save(); });
  
    // theme & auto-theme
    themeToggle.addEventListener('click', ()=> {
      const isLight = document.documentElement.classList.toggle('light');
      settings.theme = isLight ? 'light' : 'dark';
      settings.autoTheme = false;
      autoThemeToggle.checked = false;
      save();
    });
    autoThemeToggle.addEventListener('change', (e) => {
      settings.autoTheme = e.target.checked;
      if (settings.autoTheme) applyAutoTheme();
      save();
    });
  
    function applyAutoTheme(){
      const hr = new Date().getHours();
      const preferLight = (hr >= 7 && hr < 19);
      if (preferLight) document.documentElement.classList.add('light');
      else document.documentElement.classList.remove('light');
      settings.theme = preferLight ? 'light' : 'dark';
      save();
    }
  
    // periodic notify timer
    let notifyTimer = null;
    function startNotifyTimer(enable) {
      if (notifyTimer) clearInterval(notifyTimer);
      if (!enable) return;
      const min = Math.max(1, parseInt(notifyIntervalInput.value)||settings.notifyIntervalMin);
      notifyTimer = setInterval(()=> checkAndNotify(), min*60*1000);
    }
  
    // On visibility change: check reminders
    document.addEventListener('visibilitychange', ()=> { if (!document.hidden) scheduleAllReminders(); });
  
    // keyboard shortcut Ctrl+Enter to add
    document.addEventListener('keydown', (e) => { if (e.ctrlKey && e.key === 'Enter') addTask(taskInput.value, categorySelect.value, timeInput.value); });
  
    // schedule existing reminders
    function scheduleAllReminders(){
      Object.keys(timers).forEach(k=> { clearTimeout(timers[k]); delete timers[k]; });
      tasks.forEach(t => { if (!t.done && t.remindAt) scheduleReminder(t); });
    }
  
    // schedule per-task reminder
    function scheduleReminder(task) {
      cancelReminder(task.id);
      if (!task.remindAt) return;
      const tms = new Date(task.remindAt).getTime();
      const now = Date.now();
      const delay = tms - now;
      if (delay <= 0) { checkAndNotify(true, task); return; }
      timers[task.id] = setTimeout(()=> { checkAndNotify(true, task); delete timers[task.id]; }, delay);
    }
  
    // Toggle banner helper
    function showInpage(msg, t=8000) { flash(msg,t); }
  
    // Confetti (simple emoji burst) when all done
    function celebrate(){
      // create a few emoji floats
      for (let i=0;i<25;i++){
        const el = document.createElement('div');
        el.textContent = ['🎉','✨','💪','🔥'][Math.floor(Math.random()*4)];
        el.style.position='fixed';
        el.style.left = (30 + Math.random()*60) + '%';
        el.style.top = (10 + Math.random()*60) + '%';
        el.style.fontSize = (12 + Math.random()*28) + 'px';
        el.style.opacity = '0.95';
        el.style.pointerEvents='none';
        el.style.transform = `translateY(${ -50 - Math.random()*200 }px)`;
        document.body.appendChild(el);
        setTimeout(()=> el.style.opacity='0', 1200 + Math.random()*400);
        setTimeout(()=> el.remove(), 2000 + Math.random()*800);
      }
    }
  
    // share / copy etc implemented above
  
    // initial UI setup
    function pickQuote(){ quoteEl.textContent = quotes[Math.floor(Math.random()*quotes.length)]; }
  
    // flash small message on start if empty
    function firstRunHint(){
      if (tasks.length === 0) {
        flash('Добро пожаловать! Добавь первое дело — и начни побеждать прокрастинацию 💪', 8000);
      }
    }
  
    // Load saved data
    load();
    firstRunHint();
  
    // Start timers & set UI state
    notifyToggle.textContent = settings.notifyEnabled ? 'Уведомления ✓' : 'Уведомления';
    startNotifyTimer(settings.notifyEnabled);
    if (settings.autoTheme) applyAutoTheme();
  
    // quick check immediately
    setTimeout(()=> checkAndNotify(), 800);
  
    // Periodic save
    setInterval(()=> save(), 5000);
  
    // ----- Service Worker registration skeleton (optional) -----
    // NOTE: To enable push notifications that arrive when site is closed,
    // you must implement Push API with a server that sends push messages,
    // use a valid VAPID key, and register a Service Worker that handles 'push' events.
    // I include a minimal sw.js file in the package. To register it:
    // if ('serviceWorker' in navigator) {
    //   navigator.serviceWorker.register('/sw.js').then(reg => {
    //     console.log('SW registered', reg);
    //     // then subscribe to push with reg.pushManager.subscribe({...}) on server
    //   }).catch(console.error);
    // }
    // -----------------------------------------------------------
  
    // expose some API for console
    window.NOEXCUSES = {
      tasks, addTask: (t,c,r)=> addTask(t,c,r), getTasks: ()=> tasks
    };
  
  })();
  // Регистрация Service Worker
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js')
        .then(reg => console.log('Service Worker зарегистрирован:', reg))
        .catch(err => console.log('Ошибка регистрации SW:', err));
    });
  }
  