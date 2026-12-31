import { createRequire } from 'node:module';
import assert from 'node:assert';
const { classify, mask } = createRequire(import.meta.url)('../site/classify.js');
for (const [t, c] of [['年度學術研討會', 'conf'], ['Vancomycin TDM 指引更新', 'pk'], ['抗生素管理計畫 AMS', 'id'], ['免疫檢查點抑制劑不良反應', 'onc'], ['糖尿病腎病變用藥 SGLT2i', 'meta'], ['心房顫動抗凝血 DOAC', 'cv'], ['高齡多重用藥整合', 'pop'], ['PGY 藥師教學', 'edu'], ['Painting', 'misc'], ['Email 通知', 'misc']]) assert.equal(classify(t), c, t);
assert.equal(classify('EP3', ['抗生素專題']), 'id');
assert.equal(mask('A123456789 0912-345-678 病歷號:1234567 1500 mg PMID 12345678'), 'A1******** 09**-***-*** 病歷號:******** 1500 mg PMID 12345678');
console.log('ok');
