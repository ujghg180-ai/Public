'use strict';
const $ = id => document.getElementById(id);
let currentPlan = null;
const STORAGE_KEY = 'appforge_projects_v1';

function readProjects() {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(value) ? value : [];
  } catch (error) {
    console.error('تعذر قراءة المشاريع:', error);
    return [];
  }
}
function writeProjects(projects) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(projects)); return true; }
  catch (error) { console.error(error); toast('تعذر الحفظ. قد تكون مساحة التخزين ممتلئة.'); return false; }
}
function toast(message) {
  const node = $('toast');
  node.textContent = message;
  node.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => node.classList.remove('show'), 2400);
}
function makePlan(name, type, idea) {
  const features = idea.split(/[،,؛;\n]/).map(x => x.trim()).filter(x => x.length > 3).slice(0, 10);
  return {
    id: (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())),
    name, type, idea, createdAt: new Date().toISOString(),
    screens: ['الشاشة الرئيسية', 'تسجيل الدخول والملف الشخصي (عند الحاجة)', 'الشاشة الأساسية للوظيفة الرئيسية', 'الإعدادات والمساعدة'],
    features,
    phases: ['تحليل المتطلبات وتحديد المستخدمين', 'تصميم تجربة المستخدم والواجهات', 'بناء الواجهة وربط الوظائف', 'اختبار الحالات الطبيعية والاستثنائية', 'إصلاح الأخطاء وتجهيز الإصدار']
  };
}
function planText(p) {
  return `APP FORGE AI - مخطط المشروع\nاسم المشروع: ${p.name}\nالنوع: ${p.type}\n\nوصف الفكرة:\n${p.idea}\n\nالشاشات المقترحة:\n${p.screens.map((x,i)=>`${i+1}. ${x}`).join('\n')}\n\nمتطلبات مستخلصة:\n${(p.features.length ? p.features : ['تحديد الوظائف الأساسية بالتفصيل']).map(x=>'- '+x).join('\n')}\n\nمراحل التنفيذ:\n${p.phases.map((x,i)=>`${i+1}. ${x}`).join('\n')}\n\nمعايير الاختبار:\n- التحقق من الوظائف الأساسية.\n- التحقق من صحة المدخلات ورسائل الخطأ.\n- اختبار العرض على الهاتف والتابلت.\n- عدم وضع مفاتيح الخدمات السرية داخل كود الواجهة.\n\nتنبيه: هذا مخطط أولي وليس تطبيقًا مولدًا أو مختبرًا.`;
}
function addText(parent, tag, text, className) {
  const el = document.createElement(tag);
  el.textContent = text;
  if (className) el.className = className;
  parent.appendChild(el);
  return el;
}
function renderPlan(plan) {
  currentPlan = plan;
  const target = $('resultContent');
  target.replaceChildren();
  const sections = [
    ['ملخص الفكرة', plan.idea],
    ['الشاشات المقترحة', plan.screens],
    ['المتطلبات المستخلصة', plan.features.length ? plan.features : ['أضف تفاصيل أكثر للحصول على قائمة أدق.']],
    ['مراحل التنفيذ', plan.phases]
  ];
  sections.forEach(([heading, items]) => {
    const block = document.createElement('div');
    block.className = 'plan-block';
    addText(block, 'h3', heading);
    if (Array.isArray(items)) {
      const list = document.createElement('ul');
      items.forEach(item => addText(list, 'li', item));
      block.appendChild(list);
    } else addText(block, 'p', items);
    target.appendChild(block);
  });
  $('resultPanel').hidden = false;
  $('resultPanel').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function renderProjects() {
  const projects = readProjects();
  $('projectCount').textContent = `${projects.length} PROJECTS`;
  const list = $('projectsList');
  list.replaceChildren();
  if (!projects.length) {
    list.className = 'projects-empty';
    list.textContent = 'لا توجد مشاريع محفوظة بعد. ابدأ بإنشاء مشروعك الأول.';
    return;
  }
  list.className = '';
  projects.forEach(project => {
    const card = document.createElement('div'); card.className = 'project-card';
    const info = document.createElement('div');
    addText(info, 'b', project.name);
    addText(info, 'small', project.type);
    const actions = document.createElement('div');
    const open = addText(actions, 'button', 'فتح'); open.className = 'ghost'; open.type = 'button';
    open.addEventListener('click', () => renderPlan(project));
    const del = addText(actions, 'button', 'حذف'); del.className = 'delete'; del.type = 'button';
    del.addEventListener('click', () => {
      const updated = readProjects().filter(p => p.id !== project.id);
      if (writeProjects(updated)) { renderProjects(); toast('تم حذف المشروع'); }
    });
    card.append(info, actions); list.appendChild(card);
  });
}
$('generateBtn').addEventListener('click', () => {
  const name = $('projectName').value.trim();
  const idea = $('idea').value.trim();
  if (!name || !idea) { toast('اكتب اسم المشروع ووصف فكرته أولًا'); return; }
  renderPlan(makePlan(name, $('projectType').value, idea));
});
$('clearBtn').addEventListener('click', () => {
  $('projectName').value = ''; $('idea').value = ''; $('resultPanel').hidden = true; currentPlan = null;
});
$('saveBtn').addEventListener('click', () => {
  if (!currentPlan) return;
  const projects = readProjects();
  const index = projects.findIndex(p => p.id === currentPlan.id || p.name === currentPlan.name);
  if (index >= 0) projects[index] = currentPlan; else projects.unshift(currentPlan);
  if (writeProjects(projects)) { renderProjects(); toast('تم حفظ المشروع على جهازك'); }
});
$('copyBtn').addEventListener('click', async () => {
  if (!currentPlan) return;
  try {
    await navigator.clipboard.writeText(planText(currentPlan));
    toast('تم نسخ المخطط');
  } catch (error) { toast('تعذر النسخ من المتصفح؛ استخدم التصدير'); }
});
$('downloadBtn').addEventListener('click', () => {
  if (!currentPlan) return;
  const blob = new Blob([planText(currentPlan)], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = (currentPlan.name.replace(/[^\w\u0600-\u06FF-]/g, '_') || 'project') + '.txt';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
renderProjects();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(err => console.warn('SW registration failed:', err)));
}
let deferredInstallPrompt = null;
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault(); deferredInstallPrompt = event; $('installBtn').hidden = false;
});
$('installBtn').addEventListener('click', async () => {
  if (!deferredInstallPrompt) { toast('من قائمة المتصفح اختر إضافة إلى الشاشة الرئيسية'); return; }
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  $('installBtn').hidden = true;
});