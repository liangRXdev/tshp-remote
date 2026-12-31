/* 主題分類規則：由上而下，第一個命中的主題即採用。疾病／專科主題優先於年會、教學等形式類。
   要調整分類，只改這個檔案。 */
(function (root) {
  'use strict';
  const CATS = [
    { id: 'all', name: '全部', tone: '#2447b0' },
    { id: 'id', name: '感染', tone: '#1c6b3a', re: /感染|抗生素|抗微生物|抗菌|抗黴|抗病毒|細菌|敗血|肺炎|結核|愛滋|疫苗|新冠|COVID|\bHIV\b|\bHCV\b|\bHBV\b|\bMRSA\b|\bCRE\b|\bAMS\b|antibiotic|antimicrob|antifung|antivir|infect|sepsis|vaccin/i },
    { id: 'onc', name: '腫瘤', tone: '#a03568', re: /癌|腫瘤|化療|化學治療|標靶|免疫檢查點|淋巴瘤|白血病|骨髓瘤|血液腫瘤|cancer|oncolog|tumou?r|chemotherap|leukemia|lymphoma|myeloma|\bADC\b|CAR-?T/i },
    { id: 'icu', name: '重症', tone: '#8f1f1f', re: /重症|加護|急診|休克|鎮靜|急救|中毒|解毒|營養|\bTPN\b|\bICU\b|\bECMO\b|\bCRRT\b|critical care|intensive care|shock|sedation|emergency|toxicol/i },
    { id: 'cv', name: '心血管', tone: '#8c3a1c', re: /心臟|心衰|心房|心血管|心律|冠心|高血壓|血脂|膽固醇|抗凝|抗血小板|血栓|中風|warfarin|\bN?DOACs?\b|\bNOACs?\b|anticoag|heart|cardi|hypertens|lipid|stroke|thromb/i },
    { id: 'meta', name: '代謝腎臟', tone: '#066a8f', re: /糖尿|血糖|胰島素|肥胖|減重|甲狀腺|內分泌|代謝|骨質疏鬆|腎|透析|電解質|\bCKD\b|\bGLP-?1\b|\bSGLT-?2i?\b|diabet|insulin|obes|renal|kidney|dialys|osteopor|thyroid/i },
    { id: 'neuro', name: '神經精神', tone: '#5a32a0', re: /神經|精神|癲癇|失智|巴金森|帕金森|憂鬱|思覺|躁鬱|失眠|安眠|疼痛|止痛|鴉片|偏頭痛|epilep|dement|alzheimer|parkinson|depress|psychi|insomnia|opioid|pain\b|migraine|neuro/i },
    { id: 'imm', name: '免疫呼吸', tone: '#0b776c', re: /風濕|類風濕|紅斑性狼瘡|自體免疫|免疫|移植|氣喘|肺阻塞|呼吸|過敏|生物製劑|異位性|乾癬|\bCOPD\b|asthma|rheumat|lupus|transplant|immun|biologic|allerg/i },
    { id: 'pop', name: '特殊族群', tone: '#b2401a', re: /高齡|老年|老人|長者|長照|兒童|兒科|小兒|新生兒|早產|孕|哺乳|婦|多重用藥|geriatr|older adult|elderly|pediatr|paediatr|neonat|pregnan|lactat|polypharm|deprescrib/i },
    { id: 'pk', name: '藥動監測', tone: '#3d4296', re: /藥動|藥物動力|藥效學|血中濃度|濃度監測|治療藥物監測|基因|精準|交互作用|劑量調整|\bTDM\b|\bPK\b|PK\/PD|pharmacokinet|pharmacogen|interaction/i },
    { id: 'ebm', name: '實證研究', tone: '#2447b0', re: /實證|文獻|統計|統合分析|系統性回顧|研究|論文|投稿|真實世界|大數據|健保資料庫|人工智慧|藥物經濟|\bEBM\b|\bAI\b|\bRCT\b|ChatGPT|meta-?analys|evidence|statistic|real.?world|research|machine learning/i },
    { id: 'edu', name: '教學認證', tone: '#1c6b3a', re: /教學|師資|教師|\bPGY\b|\bOSCE\b|\bEPAs?\b|\bCBME\b|\bBCPS\b|實習|專科藥師|認證|甄審|考試|培訓|訓練|preceptor|residen|curricul|teaching/i },
    { id: 'svc', name: '藥事照護', tone: '#a03568', re: /藥事|照護|用藥安全|藥物安全|不良反應|用藥整合|門診|居家|衛教|調劑|處方|藥局|藥師.*(角色|服務|價值)|法規|健保|中藥|medication safety|reconciliation|adverse|clinic\b|pharmaceutical care/i },
    { id: 'conf', name: '年會活動', tone: '#8c3a1c', re: /年會|年度|研討會|大會|會員|論壇|頒獎|雙月會|理事長|座談|致詞|開幕|閉幕|花絮|活動|直播|conference|congress|symposium|annual|forum|\bFIP\b|\bACCP\b|\bASHP\b/i },
    { id: 'misc', name: '其他', tone: '#4c4470' }
  ];
  function classify(title, playlists) {
    // 先看影片標題，標題無法判定時才參考所屬播放清單名稱
    for (const text of [title || '', (playlists || []).join(' ')]) {
      const hit = CATS.find(c => c.re && c.re.test(text));
      if (hit) return hit.id;
    }
    return 'misc';
  }
  // 匯出遮罩：身分證／居留證號、手機、病歷號
  function mask(s) {
    return String(s)
      .replace(/(^|[^A-Za-z0-9])([A-Za-z][A-Da-d1289])\d{8}(?!\d)/g, '$1$2********')
      .replace(/(^|\D)09\d{2}[- ]?\d{3}[- ]?\d{3}(?!\d)/g, '$109**-***-***')
      .replace(/((?:病歷號碼?|病歷|MRN|chart ?no\.?)\s*[:：#]?\s*)[A-Za-z]?\d{5,12}/gi, '$1********');
  }
  const api = { CATS, classify, mask };
  if (typeof module !== 'undefined') module.exports = api; else root.TSHP = api;
})(this);
