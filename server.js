const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const rawQuestions = JSON.parse(fs.readFileSync(path.join(__dirname, 'data/questions.json'), 'utf8'));
const categoryInfo = {
  math: ['গণিত', 'Mathematics', 'calculate', '#1D4ED8'],
  science: ['বিজ্ঞান', 'Science', 'science', '#059669'],
  bangla: ['বাংলা', 'Bangla', 'menu_book', '#B45309'],
  english: ['ইংরেজি', 'English', 'translate', '#7C3AED'],
  ict: ['তথ্য ও যোগাযোগ প্রযুক্তি', 'ICT', 'computer', '#0369A1'],
};
const chapterInfo = {
  algebra: ['বীজগণিত', 'Algebra'], geometry: ['জ্যামিতি', 'Geometry'], calculus: ['ক্যালকুলাস', 'Calculus'],
  physics: ['পদার্থবিজ্ঞান', 'Physics'], chemistry: ['রসায়ন', 'Chemistry'], biology: ['জীববিজ্ঞান', 'Biology'],
  grammar: ['ব্যাকরণ', 'Grammar'], literature: ['সাহিত্য', 'Literature'], vocabulary: ['শব্দভান্ডার', 'Vocabulary'],
  computer: ['কম্পিউটার', 'Computer'], internet: ['ইন্টারনেট', 'Internet'],
};
const updatedAt = '2026-12-24T00:00:00Z';
const categories = Object.entries(categoryInfo).map(([id, [name_bn, name_en, icon, color_hex]], i) => ({
  id: `cat_${id}`, name_bn, name_en, icon, color_hex, sort_order: i + 1, updated_at: updatedAt, is_deleted: false,
}));
const chapterKeys = [...new Set(rawQuestions.map(q => q.chapter))];
const chapters = chapterKeys.map((key, i) => ({
  id: `chap_${key}`, category_id: `cat_${rawQuestions.find(q => q.chapter === key).category}`,
  name_bn: chapterInfo[key][0], name_en: chapterInfo[key][1], sort_order: i + 1, updated_at: updatedAt, is_deleted: false,
}));
const questions = rawQuestions.map((q, i) => ({
  id: `q_${String(i + 1).padStart(3, '0')}`, category_id: `cat_${q.category}`, chapter_id: `chap_${q.chapter}`,
  question_text: q.q.trim(), options: q.o, correct_index: q.a, explanation: q.e,
  difficulty: q.d, language: /[\u0980-\u09FF]/.test(q.q) ? 'bn' : 'en', updated_at: updatedAt, is_deleted: false,
}));

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (req.method !== 'GET' || url.pathname !== '/api/v1/sync') {
    res.writeHead(404, { 'content-type': 'application/json; charset=utf-8' });
    return res.end(JSON.stringify({ error: 'not_found' }));
  }
  const sinceValue = url.searchParams.get('since');
  const since = sinceValue ? Date.parse(sinceValue) : 0;
  if (sinceValue && !Number.isFinite(since)) {
    res.writeHead(400, { 'content-type': 'application/json; charset=utf-8' });
    return res.end(JSON.stringify({ error: 'since_must_be_iso8601' }));
  }
  const limit = Math.min(200, Math.max(1, Number.parseInt(url.searchParams.get('limit') || '200', 10) || 200));
  const changedQuestions = questions.filter(q => Date.parse(q.updated_at) > since);
  const page = changedQuestions.slice(0, limit);
  const hasMore = changedQuestions.length > page.length;
  const stamp = hasMore && page.length ? page[page.length - 1].updated_at : new Date().toISOString();
  const changed = items => items.filter(item => Date.parse(item.updated_at) > since);
  const payload = {
    server_version: 2,
    synced_at: stamp,
    has_more: hasMore,
    categories: changed(categories),
    chapters: changed(chapters),
    questions: page,
  };
  res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(payload));
});
const port = Number(process.env.PORT || 10000);
server.listen(port, '0.0.0.0', () => console.log(`MCQ Master sync API listening on ${port}`));
