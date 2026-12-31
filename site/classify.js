/* 主題分類規則：由上而下，第一個命中的主題即採用。規則依 2026-12-31 頻道最新 200 支影片的實際標題校正。
   要調整分類，只改這個檔案。 */
(function (root) {
  'use strict';
  const CATS = [
    { id: 'all', name: '全部', tone: '#2447b0' },
    { id: 'id', name: '感染', tone: '#1c6b3a', re: /感染|抗生素|抗微生物|抗菌|黴菌|麴菌|抗病毒|細菌|敗血|膿瘍|肺炎|結核|愛滋|疫苗|\bHIV\b|\bAMS\b|antibiotic|antimicrob|fung|virus|infect|sep(sis|tic)|pneumonia|febrile neutropenia|drug resistant|RECARBRIO/i },
    { id: 'onc', name: '腫瘤', tone: '#a03568', re: /癌|腫瘤|化療|標靶|免疫檢查點|淋巴瘤|白血病|骨髓瘤|HER2|CRPC|cancer|oncolog|tumou?r|chemotherap|leukemia|lymphoma|myeloma|neutropenia/i },
    { id: 'icu', name: '重症', tone: '#8f1f1f', re: /重症|加護|急診|休克|鎮靜|營養|葉克膜|\bTPN\b|\bICU\b|\bECMO\b|PADIS|agitation|critical care|shock|sedation|nutrition/i },
    { id: 'cv', name: '心血管', tone: '#8c3a1c', re: /心臟|心衰|心房|心血管|心律|冠心|高血壓|血脂|膽固醇|心腎|抗凝|血栓|栓塞|動脈疾病|warfarin|DOAC|heart|cardiac|coronary|arrhythm|valvular|aortic|artery|hypertension|embolism|thromb/i },
    { id: 'meta', name: '腎臟代謝', tone: '#066a8f', re: /糖尿|血糖|胰島素|肥胖|甲狀腺|內分泌|骨質疏鬆|腎|透析|電解質|\bCKD\b|ESRD|GLP-?1|SGLT|\bDKA\b|diabet|insulin|kidney|renal|electrolyte|dialys/i },
    { id: 'neuro', name: '神經精神', tone: '#5a32a0', re: /神經|精神科|癲癇|失智|巴金森|憂鬱|思覺|失眠|疼痛|偏頭痛|中風|stroke|h(a)?emorrhage|brain|spinal|guillain|epilep|dement|parkinson|depress|migraine|neuro/i },
    { id: 'imm', name: '免疫呼吸', tone: '#0b776c', re: /風濕|狼瘡|自體免疫|血管炎|移植|氣喘|肺阻塞|呼吸|過敏|乾癬|蕁麻疹|\bCOPD\b|\bPsA\b|secukinumab|asthma|respiratory|rheumat|lupus|transplant/i },
    { id: 'pk', name: '藥動監測', tone: '#3d4296', re: /療劑監測|藥動|藥物動力|血中濃度|濃度監測|藥物基因|\bTDM\b|\bAUC\b|pharmacokinet|pharmacogen/i },
    { id: 'ebm', name: 'AI研究', tone: '#2447b0', re: /實證|文獻|統計|論文|研究|發表|模擬臨床|大數據|人工智慧|智慧|智働|數位|儀表板|資訊科技|AI|\bRCT\b|meta-?analys|evidence/ },
    { id: 'edu', name: '教學專科', tone: '#1c6b3a', re: /教學|教育|教師|師培|回饋|實習|專科|認證|訓練|\bPGY\b|\bOSCE\b|\bEPAs?\b|CBME|coaching|preceptor|residen/i },
    { id: 'drug', name: '藥品管理', tone: '#066a8f', re: /生物相似|再生醫療|供應韌性|藥品|無菌|靜脈輸液|臨床試驗|中藥/ },
    { id: 'svc', name: '藥事照護', tone: '#a03568', re: /藥事|照護|高齡|銀髮|老人|用藥安全|不良反應|用藥整合|順從性|門診|衛教|調劑|社區藥師|團隊/ },
    { id: 'conf', name: '職涯論壇', tone: '#8c3a1c', re: /職涯|多元|斜槓|熱情|影響力|潛能|運動藥師|未來|年會|研討會|論壇|T\.E\.D\.|passion|purpose|\bFIP\b|hospital pharmacy|conference|congress|symposium/i },
    { id: 'film', name: '微電影', tone: '#5a32a0', re: /微電影|得獎|第[一二三]名|潛力獎|佳作|\bPrize\b/i },
    { id: 'misc', name: '其他', tone: '#4c4470' }
  ];
  // 形式明確的影片先判定，避免「專科認證：癌症」被歸到腫瘤、「TDM vancomycin」被歸到感染
  const FIRST = [['imm', /asthma/i], ['svc', /專科界線/], ['film', /微電影|得獎|第[一二三]名|潛力獎|佳作|\bPrize\b/i], ['edu', /專科認證|訪談會/], ['drug', /再生醫療/], ['pk', /療劑監測/]];
  // 系列（清單上的第二層篩選）
  const SERIES = [
    ['TSHP 年會', /TSHP 年會|年度學術研討會|^[A-G]\d{2} ?/],
    ['重症照護課程', /重症(照護)?(系列)?課程/], ['重症藥學秋季會', /重症藥學秋季會/],
    ['藥物治療學課程', /藥物治療學線上課程/], ['臨床藥事案例', /臨床藥事案例分享會/], ['療劑監測', /療劑監測/],
    ['抗凝血門診', /抗凝血門診/], ['抗黴菌治療', /抗黴菌治療課程/], ['心腎課程', /心腎無間|保腎護心/],
    ['再生醫療訓練', /再生醫療管理/], ['A到Z藥學論壇', /從A到Z/], ['專科藥師訪談', /訪談會/],
    ['多元執業', /多元執業/], ['臨床小秘訣', /臨床小秘訣/], ['微電影競賽', /微電影|得獎|第[一二三]名|潛力獎|佳作|\bPrize\b/i]
  ];
  // 主題只看內容，先去掉系列名稱（例：重症系列裡的 stroke 歸神經）
  const BRAND = /20\d\d TSHP (年會|重症藥學秋季會|重症照護(系列)?課程)|重症(照護)?系列課程|臨床藥事案例分享會|抗凝血門診藥事照護系列課程|in critical care|in the ICU|in ICU/gi;
  function classify(title, playlists) {
    title = title || '';
    const f = FIRST.find(x => x[1].test(title)); if (f) return f[0];
    // 依序：標題內容、完整標題（含系列名）、播放清單名
    for (const text of [title.replace(BRAND, ' '), title, (playlists || []).join(' ')]) {
      const hit = CATS.find(c => c.re && c.re.test(text));
      if (hit) return hit.id;
    }
    return 'misc';
  }
  const series = title => (SERIES.find(x => x[1].test(title || '')) || [''])[0];
  function dateOf(title) { // 標題內的日期，如 2025.03.27 或 20240814
    const m = /(20\d\d)[.]?(0[1-9]|1[0-2])[.]?([0-2]\d|3[01])(?!\d)/.exec(title || '');
    return m ? `${m[1]}-${m[2]}-${m[3]}` : '';
  }
  // 匯出遮罩：身分證／居留證號、手機、病歷號
  function mask(s) {
    return String(s)
      .replace(/(^|[^A-Za-z0-9])([A-Za-z][A-Da-d1289])\d{8}(?!\d)/g, '$1$2********')
      .replace(/(^|\D)09\d{2}[- ]?\d{3}[- ]?\d{3}(?!\d)/g, '$109**-***-***')
      .replace(/((?:病歷號碼?|病歷|MRN|chart ?no\.?)\s*[:：#]?\s*)[A-Za-z]?\d{5,12}/gi, '$1********');
  }
  const api = { CATS, SERIES, classify, series, dateOf, mask };
  if (typeof module !== 'undefined') module.exports = api; else root.TSHP = api;
})(this);
