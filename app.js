/* ==========================================================================
   Smart Online Attendance System - Shared Data, Storage & Export Engine
   ========================================================================== */

const STORAGE_KEY = 'school_attendance_system_v1';

const CLASSES = [
  { id: 'play', name: 'প্লে শ্রেণি (Play)', short: 'Play' },
  { id: 'nursery', name: 'নার্সারি (Nursery)', short: 'Nursery' },
  { id: 'class_1', name: 'প্রথম শ্রেণি (Class 1)', short: 'Class 1' },
  { id: 'class_2', name: 'দ্বিতীয় শ্রেণি (Class 2)', short: 'Class 2' },
  { id: 'class_3', name: 'তৃতীয় শ্রেণি (Class 3)', short: 'Class 3' },
  { id: 'class_4', name: 'চতুর্থ শ্রেণি (Class 4)', short: 'Class 4' },
  { id: 'class_5', name: 'পঞ্চম শ্রেণি (Class 5)', short: 'Class 5' },
  { id: 'class_6', name: 'ষষ্ঠ শ্রেণি (Class 6)', short: 'Class 6' },
  { id: 'class_7', name: 'সপ্তম শ্রেণি (Class 7)', short: 'Class 7' },
  { id: 'class_8', name: 'অষ্টম শ্রেণি (Class 8)', short: 'Class 8' },
  { id: 'class_9', name: 'নবম শ্রেণি (Class 9)', short: 'Class 9' },
  { id: 'class_10', name: 'দশম শ্রেণি (Class 10)', short: 'Class 10' }
];

// Default initial data with sample students so user can test immediately
function getDefaultData() {
  const students = {};
  CLASSES.forEach(c => {
    students[c.id] = [];
  });

  // Sample students in Play, Class 1, Class 6, Class 10
  students['play'] = [
    { id: 'st_101', roll: '01', name: 'আরিয়ান আহমেদ', phone: '01711000001', manualPresent: 0, manualAbsent: 0 },
    { id: 'st_102', roll: '02', name: 'তাসনিম জান্নাত', phone: '01711000002', manualPresent: 0, manualAbsent: 0 }
  ];
  students['class_1'] = [
    { id: 'st_201', roll: '01', name: 'রাফিুল ইসলাম', phone: '01812000001', manualPresent: 0, manualAbsent: 0 },
    { id: 'st_202', roll: '02', name: 'সুমাইয়া আক্তার', phone: '', manualPresent: 0, manualAbsent: 0 }
  ];
  students['class_6'] = [
    { id: 'st_301', roll: '01', name: 'তানভীর হাসান', phone: '01913000001', manualPresent: 0, manualAbsent: 0 },
    { id: 'st_302', roll: '02', name: 'নুসরাত জাহান', phone: '01913000002', manualPresent: 0, manualAbsent: 0 },
    { id: 'st_303', roll: '03', name: 'সাকিব আল হাসান', phone: '', manualPresent: 0, manualAbsent: 0 }
  ];
  students['class_10'] = [
    { id: 'st_401', roll: '01', name: 'মাহমুদুল হাসান', phone: '01614000001', manualPresent: 0, manualAbsent: 0 },
    { id: 'st_402', roll: '02', name: 'ফারিয়া সুলতানা', phone: '01614000002', manualPresent: 0, manualAbsent: 0 }
  ];

  return {
    schoolName: 'বার আউলিয়া আইডিয়াল কিন্ডারগার্টেন এন্ড হাই স্কুল (Attendance Sheet)',
    students: students,
    // attendance[dateStr][classId][studentId] = 'P' | 'A'
    attendance: {},
    // offDayOverrides[dateStr] = true (force open on Fri/Sat) | false (force off day on Sun-Thu)
    offDayOverrides: {}
  };
}

function loadDB() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const def = getDefaultData();
      saveDB(def);
      return def;
    }
    const parsed = JSON.parse(raw);
    CLASSES.forEach(c => {
      if (!parsed.students[c.id]) parsed.students[c.id] = [];
    });
    if (!parsed.attendance) parsed.attendance = {};
    if (!parsed.offDayOverrides) parsed.offDayOverrides = {};
    return parsed;
  } catch (e) {
    console.error('Storage error:', e);
    return getDefaultData();
  }
}

function saveDB(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

// Get today's date in YYYY-MM-DD (English Calendar)
function getTodayStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// Check if a date (YYYY-MM-DD) is Friday (5) or Saturday (6)
function isWeekendFriSat(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const day = dt.getDay(); // 0=Sun, 5=Fri, 6=Sat
  return day === 5 || day === 6;
}

function getDayNameEnglish(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', { weekday: 'long' });
}

// Determine effective Off-Day status for a given date
function isEffectiveOffDay(db, dateStr) {
  if (db.offDayOverrides && typeof db.offDayOverrides[dateStr] === 'boolean') {
    return db.offDayOverrides[dateStr];
  }
  return isWeekendFriSat(dateStr);
}

// Calculate total Present and Absent days for a student (including manual working/absent days + recorded dates)
function getStudentStats(db, classId, student, monthPrefix = null) {
  let recordedP = 0;
  let recordedA = 0;

  Object.keys(db.attendance).forEach(dateStr => {
    if (monthPrefix && !dateStr.startsWith(monthPrefix)) return;
    const dayRec = db.attendance[dateStr]?.[classId];
    if (dayRec && dayRec[student.id]) {
      if (dayRec[student.id] === 'P') recordedP++;
      if (dayRec[student.id] === 'A') recordedA++;
    }
  });

  const manualP = monthPrefix ? 0 : (Number(student.manualPresent) || 0);
  const manualA = monthPrefix ? 0 : (Number(student.manualAbsent) || 0);

  const totalP = recordedP + manualP;
  const totalA = recordedA + manualA;
  const totalDays = totalP + totalA;
  const percent = totalDays > 0 ? Math.round((totalP / totalDays) * 100) : 0;

  return { recordedP, recordedA, manualP, manualA, totalP, totalA, totalDays, percent };
}

// Toast helper
function showToast(msg) {
  let toast = document.getElementById('app-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'app-toast';
    toast.className = 'toast';
    document.body.appendChild(toast);
  }
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
}

// Export Class Attendance as CSV (Daily or Monthly)
function exportClassCSV(classId, dateStr, mode = 'daily') {
  const db = loadDB();
  const cls = CLASSES.find(c => c.id === classId);
  const students = [...(db.students[classId] || [])].sort((a, b) => Number(a.roll) - Number(b.roll));

  if (students.length === 0) {
    showToast('এই শ্রেণিতে কোনো শিক্ষার্থী নেই!');
    return;
  }

  let csvRows = [];
  if (mode === 'daily') {
    csvRows.push(['Class', 'Date', 'Roll', 'Student Name', 'Phone', 'Today Status', 'Total Working/Present Days', 'Total Absent Days', 'Attendance %'].join(','));
    students.forEach(st => {
      const todayStatus = db.attendance[dateStr]?.[classId]?.[st.id] || 'Not Marked';
      const stats = getStudentStats(db, classId, st);
      csvRows.push([
        `"${cls.short}"`,
        `"${dateStr}"`,
        `"${st.roll}"`,
        `"${st.name.replace(/"/g, '""')}"`,
        `"${st.phone || ''}"`,
        `"${todayStatus}"`,
        stats.totalP,
        stats.totalA,
        `${stats.percent}%`
      ].join(','));
    });
  } else {
    // Monthly report (YYYY-MM)
    const monthPrefix = dateStr.slice(0, 7);
    const datesInMonth = Object.keys(db.attendance).filter(d => d.startsWith(monthPrefix)).sort();
    const header = ['Class', 'Month', 'Roll', 'Student Name', 'Phone', ...datesInMonth, 'Month Present', 'Month Absent', 'Overall Present (With Manual)', 'Overall Absent (With Manual)', 'Attendance %'];
    csvRows.push(header.join(','));

    students.forEach(st => {
      const mStats = getStudentStats(db, classId, st, monthPrefix);
      const allStats = getStudentStats(db, classId, st, null);
      const dailyCols = datesInMonth.map(d => db.attendance[d]?.[classId]?.[st.id] || '-');
      csvRows.push([
        `"${cls.short}"`,
        `"${monthPrefix}"`,
        `"${st.roll}"`,
        `"${st.name.replace(/"/g, '""')}"`,
        `"${st.phone || ''}"`,
        ...dailyCols,
        mStats.recordedP,
        mStats.recordedA,
        allStats.totalP,
        allStats.totalA,
        `${allStats.percent}%`
      ].join(','));
    });
  }

  // Add UTF-8 BOM for proper Bangla display in Excel
  const blob = new Blob(['\uFEFF' + csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Attendance_${cls.short.replace(/\s+/g, '_')}_${mode === 'monthly' ? dateStr.slice(0, 7) : dateStr}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('CSV ফাইল ডাউনলোড সম্পন্ন হয়েছে!');
}

// Export All Classes Daily Summary CSV (For Admin)
function exportAllClassesCSV(dateStr) {
  const db = loadDB();
  const rows = [['Date', 'Class', 'Total Students', 'Present (P)', 'Absent (A)', 'Not Marked', 'Attendance Rate %'].join(',')];

  CLASSES.forEach(cls => {
    const students = db.students[cls.id] || [];
    let p = 0, a = 0, nm = 0;
    students.forEach(st => {
      const status = db.attendance[dateStr]?.[cls.id]?.[st.id];
      if (status === 'P') p++;
      else if (status === 'A') a++;
      else nm++;
    });
    const rate = students.length > 0 ? Math.round((p / students.length) * 100) : 0;
    rows.push([`"${dateStr}"`, `"${cls.short}"`, students.length, p, a, nm, `${rate}%`].join(','));
  });

  const blob = new Blob(['\uFEFF' + rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `All_Classes_Attendance_${dateStr}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('সকল শ্রেণির CSV রিপোর্ট ডাউনলোড হয়েছে!');
}

// Generate Clean Printable PDF Report (Opens dedicated print-ready window for instant Save as PDF)
function downloadPDFReport(classId, dateStr, mode = 'daily') {
  const db = loadDB();
  const cls = CLASSES.find(c => c.id === classId);
  const students = [...(db.students[classId] || [])].sort((a, b) => Number(a.roll) - Number(b.roll));
  const monthPrefix = dateStr.slice(0, 7);

  let rowsHtml = '';
  students.forEach(st => {
    const todayStatus = db.attendance[dateStr]?.[classId]?.[st.id] || '-';
    const mStats = getStudentStats(db, classId, st, monthPrefix);
    const allStats = getStudentStats(db, classId, st, null);

    rowsHtml += `
      <tr>
        <td style="text-align:center;">${st.roll}</td>
        <td>${st.name}</td>
        <td>${st.phone || '-'}</td>
        <td style="text-align:center; font-weight:bold; color:${todayStatus === 'P' ? '#16a34a' : (todayStatus === 'A' ? '#dc2626' : '#64748b')};">${todayStatus}</td>
        <td style="text-align:center;">${mStats.recordedP}</td>
        <td style="text-align:center;">${mStats.recordedA}</td>
        <td style="text-align:center; font-weight:bold;">${allStats.totalP}</td>
        <td style="text-align:center; font-weight:bold;">${allStats.totalA}</td>
        <td style="text-align:center;">${allStats.percent}%</td>
      </tr>
    `;
  });

  const printWin = window.open('', '_blank');
  printWin.document.write(`
    <!DOCTYPE html>
    <html lang="bn">
    <head>
      <meta charset="UTF-8">
      <title>Attendance Report - ${cls.short}</title>
      <style>
        body { font-family: 'Segoe UI', Arial, sans-serif; padding: 24px; color: #0f172a; }
        h2, h4 { text-align: center; margin: 4px 0; }
        .meta { text-align: center; font-size: 13px; color: #475569; margin-bottom: 16px; }
        table { width: 100%; border-collapse: collapse; font-size: 12px; }
        th, td { border: 1px solid #94a3b8; padding: 7px 8px; }
        th { background: #f1f5f9; }
      </style>
    </head>
    <body>
      <h2>${db.schoolName}</h2>
      <h4>হাজিরা রিপোর্ট — ${cls.name}</h4>
      <div class="meta">তারিখ: ${dateStr} | মাস: ${monthPrefix} | মোট শিক্ষার্থী: ${students.length} জন</div>
      <table>
        <thead>
          <tr>
            <th>রোল</th>
            <th>শিক্ষার্থীর নাম</th>
            <th>ফোন নম্বর</th>
            <th>আজকের হাজিরা (${dateStr})</th>
            <th>চলতি মাসে উপস্থিত (P)</th>
            <th>চলতি মাসে অনুপস্থিত (A)</th>
            <th>মোট কার্যদিবস উপস্থিত</th>
            <th>মোট অনুপস্থিত</th>
            <th>উপস্থিতির হার</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml || '<tr><td colspan="9" style="text-align:center;">কোনো শিক্ষার্থী পাওয়া যায়নি</td></tr>'}
        </tbody>
      </table>
      <script>
        window.onload = function() { window.print(); };
      </script>
    </body>
    </html>
  `);
  printWin.document.close();
}

// Backup & Restore Functions
function downloadBackupJSON() {
  const db = loadDB();
  const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Attendance_Backup_${getTodayStr()}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('ব্যাকআপ ফাইল সংরক্ষণ করা হয়েছে!');
}

function restoreBackupJSON(file, callback) {
  const reader = new FileReader();
  reader.onload = function(e) {
    try {
      const data = JSON.parse(e.target.result);
      if (!data.students || !data.attendance) {
        alert('সঠিক ব্যাকআপ ফাইল নির্বাচন করুন!');
        return;
      }
      saveDB(data);
      showToast('ব্যাকআপ সফলভাবে রিস্টোর হয়েছে!');
      if (callback) callback();
    } catch (err) {
      alert('ফাইলটি পড়া যাচ্ছে না। সঠিক JSON ব্যাকআপ ফাইল দিন।');
    }
  };
  reader.readAsText(file);
}
