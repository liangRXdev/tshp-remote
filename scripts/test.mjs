import { createRequire } from 'node:module';
import assert from 'node:assert';
const { classify, mask, series, dateOf } = createRequire(import.meta.url)('../site/classify.js');
for (const [t, c] of [['Ischemic stroke｜2024 TSHP 重症照護系列課程｜2024.05.28', 'neuro'], ['Pneumonia｜2025 TSHP 重症照護系列課程｜2025.03.11', 'id'], ['GI bleeding and stress ulcer prophylaxis in critical care｜2024 TSHP 重症照護系列課程', 'icu'], ['20230808 Vancomycin 療劑監測討論會', 'pk'], ['專科認證(1)：癌症專科認證｜A02・2026 TSHP 年會', 'edu'], ['潛力獎  三軍總醫院 守護化療調劑的點點滴滴', 'film'], ['20240305 抗凝血門診藥事照護系列課程 Warfarin於心房顫動', 'cv'], ['20220525 再生醫療管理藥師繼續教育訓練課程 P2S2', 'drug'], ['Painting', 'misc'], ['Email 通知', 'misc']]) assert.equal(classify(t), c, t);
assert.equal(classify('EP3', ['抗生素專題']), 'id');
assert.equal(mask('A123456789 0912-345-678 病歷號:1234567 1500 mg PMID 12345678'), 'A1******** 09**-***-*** 病歷號:******** 1500 mg PMID 12345678');
assert.equal(series('Pneumonia｜2025 TSHP 重症照護系列課程'), '重症照護課程'); assert.equal(series('A03 Refining'), 'TSHP 年會');
assert.equal(dateOf('x｜2025.03.27'), '2025-03-27'); assert.equal(dateOf('20240814「心腎'), '2024-08-14'); assert.equal(dateOf('2026 TSHP'), '');
console.log('ok');
