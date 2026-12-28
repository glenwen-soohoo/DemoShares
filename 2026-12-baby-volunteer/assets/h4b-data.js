/* 由 _src/data.js 產生，請改那一份再執行 node _src/build.js */
/*
  等家志工系統 demo：三頁共用的假資料與業務規則。只有這一份，各頁不另寫。

  資料表（正式站都還沒有，全部新建，用 H4b 前綴；主站的 Volunteers 是會員表，不能撞名）
    H4bProject            專案
    H4bEvent              活動，一場一筆
    H4bVolunteer          志工
    H4bEventRegistration  報名，一位志工對一場活動一筆
    H4bLeaveRequest       請假
    H4bNotificationLog    通知紀錄，一次發送一筆

  欄位名照 baby-volunteer-rebuild 的欄位表。欄位表沒有、這個 demo 先提案的：
    H4bProject.TagColor
    H4bEvent.EventStatus（Draft／Published／Cancelled）、Location、CancelReason
    H4bEventRegistration.RegistrationStatus 多出 Invited、Interested、OnLeave、Declined、Expired
    H4bEventRegistration.InvitedAt、InviteExpiresAt、CheckInTime、CheckOutTime、ServiceHours
    H4bEventRegistration.CheckInStatus 的值 None／CheckedIn／CheckedOut／Absent
    H4bLeaveRequest.ReviewStatus 多出 Pending、SameDay，以及 Reason、RejectReason、ReviewedAt
    H4bNotificationLog 全部欄位
*/
(function (root) {
  'use strict';

  var KEY = 'h4b-volunteer-demo-v1';
  var TODAY = '2026-12-28';
  var NOW = '2026-12-28 10:20';
  var INVITE_HOURS = 48;

  /* ---------- 日期 ---------- */
  var WEEK = ['日', '一', '二', '三', '四', '五', '六'];
  function parse(s) {
    var p = s.split(/[- :]/).map(Number);
    return new Date(p[0], p[1] - 1, p[2], p[3] || 0, p[4] || 0);
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function fmtDate(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function fmt(d) { return fmtDate(d) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function addHours(s, h) { var d = parse(s); d.setTime(d.getTime() + h * 3600000); return fmt(d); }
  function addDays(date, n) { var d = parse(date); d.setDate(d.getDate() + n); return fmtDate(d); }
  function dayDiff(date) { return Math.round((parse(date) - parse(TODAY)) / 86400000); }
  function shortDate(s) { var d = parse(s); return (d.getMonth() + 1) + '/' + d.getDate() + '（' + WEEK[d.getDay()] + '）'; }
  function longDate(s) { return s.slice(0, 4) + '/' + shortDate(s); }
  function shortTime(s) { var d = parse(s); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + s.slice(11, 16); }
  function relativeDay(date) {
    var n = dayDiff(date);
    if (n === 0) return '今天';
    if (n === 1) return '明天';
    if (n < 0) return '';
    var dow = (parse(TODAY).getDay() + 6) % 7;             // 星期一當一週的開始
    var week = Math.floor((n + dow) / 7);
    var name = WEEK[parse(date).getDay()];
    return week === 0 ? '這週' + name : week === 1 ? '下週' + name : '';
  }
  function monthOf(date) { return date.slice(0, 7); }
  function monthLabel(m) { return m.slice(0, 4) + ' 年 ' + Number(m.slice(5)) + ' 月'; }

  /* ---------- 固定資料 ---------- */
  var PROJECTS = [
    { ProjectId: 'veg', ProjectName: '安心蔬果計畫', TagColor: '#6B9E3F' },
    { ProjectId: 'talk', ProjectName: '議題工作坊', TagColor: '#7B5EA7' },
    { ProjectId: 'rice', ProjectName: '愛心稻田', TagColor: '#D4A017' },
    { ProjectId: 'dream', ProjectName: '圓夢計畫', TagColor: '#2F7FC1' },
    { ProjectId: 'xmas', ProjectName: '聖誕傳情', TagColor: '#C2410C' },
    { ProjectId: 'meet', ProjectName: '志工交流', TagColor: '#1F9E94' },
    { ProjectId: 'interview', ProjectName: '志工面談', TagColor: '#8A6A4F' },
    { ProjectId: 'other', ProjectName: '其他活動', TagColor: '#8D99A8' }
  ];
  var LEVELS = ['實習', '正式', 'VIP'];

  function buildVolunteers() {
    var last = '陳林黃張李王吳劉', given = ['示範', '範例', '測試', '樣本', '虛構', '假名'];
    var out = [], n = 0;
    given.forEach(function (g) {
      last.split('').forEach(function (l) {
        n += 1;
        out.push({
          LineUserId: 'U-demo-' + pad(n), FullName: l + g,
          VolunteerLevel: n % 9 === 0 ? 'VIP' : n % 3 === 0 ? '實習' : '正式',
          MobilePhone: '0900-000-' + ('00' + n).slice(-3), Approved: true
        });
      });
    });
    ['趙示範', '錢範例', '孫測試', '周樣本'].forEach(function (name) {
      n += 1;
      out.push({ LineUserId: 'U-demo-' + pad(n), FullName: name, VolunteerLevel: '', MobilePhone: '0900-000-' + ('00' + n).slice(-3), Approved: false });
    });
    return out;
  }
  var VOLUNTEERS = buildVolunteers();
  var volunteerMap = {};
  VOLUNTEERS.forEach(function (v) { volunteerMap[v.LineUserId] = v; });

  var OFFICE = '等家辦公室', PACK = '示範包裝場', CENTER = '示範活動中心', FARM = '示範農場';
  var NOTICE = '請穿著方便活動的衣服，自備水壺。';

  /* id, 日期, 起, 迄, 專案, 名稱, 地點, 名額, 候補上限, 其他（n 正取、w 候補、i 意願、todo 未登記人數、absent 缺席人數） */
  var SEEDS = [
    ['1022', '2026-10-22', '09:00', '12:00', 'veg', '蔬果包裝場', PACK, 10, 5, { n: 10, absent: 1 }],
    ['1025', '2026-10-25', '14:00', '17:00', 'talk', '認識安置與收養', CENTER, 16, 5, { n: 13 }],
    ['1105', '2026-11-05', '09:00', '12:00', 'veg', '蔬果包裝場', PACK, 10, 5, { n: 9 }],
    ['1107', '2026-11-07', '09:00', '12:00', 'veg', '蔬果包裝場', PACK, 12, 5, { n: 12, todo: 3, absent: 1 }],
    ['1114', '2026-11-14', '14:00', '17:00', 'talk', '寄養家庭分享會', CENTER, 16, 5, { n: 14, absent: 2 }],
    ['1115', '2026-11-15', '08:30', '12:30', 'rice', '秋收割稻', FARM, 15, 5, { n: 15, todo: 2 }],
    ['1121', '2026-11-21', '09:00', '12:00', 'veg', '蔬果包裝場', PACK, 12, 5, { n: 11 }],
    ['1122', '2026-11-22', '13:30', '16:30', 'dream', '圓夢禮物整理', OFFICE, 8, 3, { n: 8, todo: 1 }],
    ['1128', '2026-11-28', '14:00', '16:00', 'meet', '秋季志工茶會', OFFICE, 20, 0, { n: 17, absent: 1 }],
    ['1129', '2026-11-29', '10:00', '12:00', 'interview', '正式志工面談', OFFICE, 6, 0, { n: 3, cancel: '面談人員臨時無法出席' }],
    ['1203', '2026-12-03', '09:00', '12:00', 'veg', '蔬果包裝場', PACK, 10, 5, { n: 10 }],
    ['1205', '2026-12-05', '14:00', '17:00', 'talk', '陪伴孩子說故事', CENTER, 16, 5, { n: 15, absent: 1 }],
    ['1212', '2026-12-12', '13:30', '16:30', 'xmas', '聖誕卡片書寫', OFFICE, 14, 5, { n: 14 }],
    ['1219', '2026-12-19', '09:00', '12:00', 'xmas', '聖誕禮物包裝', OFFICE, 18, 6, { n: 18, todo: 4, absent: 1 }],
    ['1220', '2026-12-20', '10:00', '12:00', 'interview', '正式志工面談', OFFICE, 6, 0, { n: 5 }],
    ['1224', '2026-12-24', '13:30', '17:00', 'xmas', '聖誕送暖', CENTER, 12, 4, { n: 12, w: 1, cancel: '場地設備故障，無法如期舉行' }],
    ['1226', '2026-12-26', '09:00', '12:00', 'veg', '蔬果包裝場', PACK, 12, 5, { n: 11, todo: 6 }],
    ['1228a', '2026-12-28', '09:30', '12:00', 'veg', '蔬果包裝場', PACK, 10, 5, { n: 10, onsite: 6, sameDay: 1 }],
    ['1228b', '2026-12-28', '14:00', '16:00', 'interview', '正式志工面談', OFFICE, 5, 0, { n: 4 }],
    ['1230', '2026-12-30', '10:00', '12:00', 'other', '辦公室資料整理', OFFICE, 4, 2, { n: 3, deadline: '2026-12-27' }],
    ['0102', '2027-01-02', '09:00', '12:00', 'veg', '蔬果包裝場', PACK, 12, 5, { n: 9, i: 2, leave: 1, deadline: '2026-12-31', fail: 2 }],
    ['0103', '2027-01-03', '14:00', '17:00', 'dream', '圓夢願望訪談', CENTER, 8, 3, { n: 8, deadline: '2026-12-30' }],
    ['0109', '2027-01-09', '14:00', '17:00', 'talk', '新手爸媽照顧課', CENTER, 12, 6, { n: 12, w: 4, i: 1, leave: 2, deadline: '2027-01-06' }],
    ['0110', '2027-01-10', '13:30', '16:30', 'dream', '圓夢禮物整理', OFFICE, 8, 3, { n: 5, deadline: '2027-01-07' }],
    ['0116', '2027-01-16', '09:00', '12:00', 'veg', '蔬果包裝場', PACK, 12, 5, { n: 7, deadline: '2027-01-13' }],
    ['0117', '2027-01-17', '09:00', '11:30', 'other', '示範海灘淨灘', '示範海灘', 20, 5, { n: 8, deadline: '2027-01-14', cancel: '海灘整修封閉' }],
    ['0123', '2027-01-23', '11:00', '14:00', 'meet', '歲末圍爐', OFFICE, 30, 0, { n: 22, deadline: '2027-01-18' }],
    ['0124', '2027-01-24', '10:00', '12:00', 'interview', '正式志工面談', OFFICE, 6, 0, { n: 2, levels: ['實習'], deadline: '2027-01-20' }],
    ['0130', '2027-01-30', '09:00', '12:00', 'veg', '蔬果包裝場', PACK, 12, 5, { draft: true, deadline: '2027-01-27' }],
    ['0227', '2027-02-27', '08:30', '12:30', 'rice', '春耕插秧', FARM, 15, 5, { draft: true, deadline: '2027-02-20' }]
  ];

  function buildSeed() {
    var db = { Scenario: 'normal', Events: [], Registrations: [], Leaves: [], Logs: [], Seq: 1000 };
    SEEDS.forEach(function (s, idx) { seedEvent(db, s, idx); });
    return db;
  }

  function seedEvent(db, s, idx) {
    var o = s[9], id = 'E' + s[0], date = s[1];
    var levels = o.levels || LEVELS.slice();
    var ev = {
      EventId: id, ProjectId: s[4], EventName: s[5], Location: s[6],
      ServiceStartTime: date + ' ' + s[2], ServiceEndTime: date + ' ' + s[3],
      Capacity: s[7], WaitlistCapacity: s[8],
      RegistrationDeadline: o.deadline || addDays(date, -3),
      TargetLevels: levels, RegistrationNotice: NOTICE,
      EventStatus: o.draft ? 'Draft' : o.cancel ? 'Cancelled' : 'Published',
      CancelReason: o.cancel || ''
    };
    db.Events.push(ev);
    if (o.draft) return;

    var pool = VOLUNTEERS.filter(function (v) { return v.Approved && levels.indexOf(v.VolunteerLevel) > -1; });
    var people = [], start = (idx * 11) % pool.length;
    for (var k = 0; k < (o.n || 0) + (o.w || 0); k++) people.push(pool[(start + k * 5) % pool.length]);
    var uniq = {}; people = people.map(function (p) { while (uniq[p.LineUserId]) p = pool[(pool.indexOf(p) + 1) % pool.length]; uniq[p.LineUserId] = 1; return p; });

    var openAt = addDays(date < TODAY ? date : TODAY, -12);
    var past = ev.ServiceEndTime < NOW, today = date === TODAY;
    var hours = (parse(ev.ServiceEndTime) - parse(ev.ServiceStartTime)) / 3600000;
    people.forEach(function (p, i) {
      var waiting = i >= o.n;
      var r = {
        RegistrationId: id + '-' + pad(i + 1), EventId: id, LineUserId: p.LineUserId,
        SubmittedAt: addDays(openAt, Math.floor(i / 3)) + ' ' + pad(9 + (i % 3) * 5) + ':' + pad((i * 17 + idx * 7) % 60),
        RegistrationStatus: waiting ? 'Waitlisted' : 'Registered',
        InvitedAt: '', InviteExpiresAt: '',
        CheckInStatus: 'None', CheckInTime: '', CheckOutTime: '', ServiceHours: 0
      };
      if (!waiting && !o.cancel && past) {
        if (i < (o.absent || 0)) r.CheckInStatus = 'Absent';
        else if (i >= o.n - (o.todo || 0)) r.CheckInStatus = 'None';
        else { r.CheckInStatus = 'CheckedOut'; r.CheckInTime = ev.ServiceStartTime; r.CheckOutTime = ev.ServiceEndTime; r.ServiceHours = hours; }
      }
      if (!waiting && today && o.onsite) {
        if (i < o.onsite) { r.CheckInStatus = 'CheckedIn'; r.CheckInTime = date + ' 09:' + pad(18 + i * 3); }
        if (i === o.n - 1 && o.sameDay) {
          r.CheckInStatus = 'Absent';
          db.Leaves.push({ LeaveRequestId: 'L' + id + '-S', RegistrationId: r.RegistrationId, EventId: id, SubmittedAt: date + ' 07:46', Reason: '早上發燒，需要就醫', ReviewStatus: 'SameDay', RejectReason: '', ReviewedAt: '' });
        }
      }
      db.Registrations.push(r);
      if (!waiting && o.leave && i >= 2 && i < 2 + o.leave) {
        db.Leaves.push({
          LeaveRequestId: 'L' + id + '-' + i, RegistrationId: r.RegistrationId, EventId: id,
          SubmittedAt: addHours('2026-12-26 10:14', i * 4), Reason: i % 2 ? '當天要陪家人回診' : '公司臨時排班', ReviewStatus: 'Pending', RejectReason: '', ReviewedAt: ''
        });
      }
    });
    VOLUNTEERS.filter(function (v) { return !v.Approved; }).slice(0, o.i || 0).forEach(function (p, i) {
      db.Registrations.push({
        RegistrationId: id + '-I' + (i + 1), EventId: id, LineUserId: p.LineUserId, SubmittedAt: addHours('2026-12-24 19:30', i * 9),
        RegistrationStatus: 'Interested', InvitedAt: '', InviteExpiresAt: '', CheckInStatus: 'None', CheckInTime: '', CheckOutTime: '', ServiceHours: 0
      });
    });

    var recruit = pool.length;
    log(db, id, '活動招募', '符合級別的志工', recruit - (o.fail || 0), o.fail || 0, openAt + ' 09:00');
    if (o.cancel) log(db, id, '活動取消', '正取與候補', (o.n || 0) + (o.w || 0), 0, addHours(openAt + ' 15:30', 24 * 8));
    else if (past || today) log(db, id, '行前通知', '正取', o.n, 0, addDays(date, -3) + ' 10:00');
  }

  function log(db, eventId, type, target, sent, fail, at) {
    db.Seq += 1;
    db.Logs.push({ NotificationLogId: 'N' + db.Seq, EventId: eventId, NotificationType: type, Target: target, SentCount: sent, FailCount: fail, SentAt: at || NOW });
  }

  /* ---------- 儲存：同一個分頁換頁不會掉，關掉就還原 ---------- */
  function load() {
    try { var s = root.sessionStorage.getItem(KEY); if (s) return JSON.parse(s); } catch (e) { /* 無痕模式等情況退回初始資料 */ }
    return buildSeed();
  }
  function save(db) { try { root.sessionStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* 同上 */ } }

  /* ---------- 查詢 ---------- */
  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function project(id) { return PROJECTS.filter(function (p) { return p.ProjectId === id; })[0]; }
  function volunteer(id) { return volunteerMap[id]; }
  function maskPhone(p) { return p.slice(0, 5) + '***' + p.slice(-4); }
  function eventDate(ev) { return ev.ServiceStartTime.slice(0, 10); }
  function timeRange(ev) { return ev.ServiceStartTime.slice(11) + '–' + ev.ServiceEndTime.slice(11); }
  function serviceHours(ev) { return (parse(ev.ServiceEndTime) - parse(ev.ServiceStartTime)) / 3600000; }
  function findEvent(db, id) { return db.Events.filter(function (e) { return e.EventId === id; })[0]; }
  function regsOf(db, id) { return db.Registrations.filter(function (r) { return r.EventId === id; }); }
  function leavesOf(db, id) { return db.Leaves.filter(function (l) { return l.EventId === id; }); }
  function logsOf(db, id) { return db.Logs.filter(function (l) { return l.EventId === id; }).slice().sort(function (a, b) { return a.SentAt === b.SentAt ? (a.NotificationLogId < b.NotificationLogId ? 1 : -1) : a.SentAt < b.SentAt ? 1 : -1; }); }
  function waitingOf(db, id) {
    return regsOf(db, id).filter(function (r) { return r.RegistrationStatus === 'Waitlisted'; })
      .sort(function (a, b) { return a.SubmittedAt < b.SubmittedAt ? -1 : 1; });
  }

  /* 名額的唯一算法：名額 = 正取 + 邀請中保留 + 還缺。候補、意願、請假都不占名額。 */
  function summary(db, ev) {
    var c = { Registered: 0, Invited: 0, Waitlisted: 0, Interested: 0, OnLeave: 0, Declined: 0, Expired: 0 };
    var done = 0, todo = 0;
    regsOf(db, ev.EventId).forEach(function (r) {
      c[r.RegistrationStatus] += 1;
      if (r.RegistrationStatus === 'Registered') { if (r.CheckInStatus === 'CheckedOut' || r.CheckInStatus === 'Absent') done += 1; else todo += 1; }
    });
    var pending = leavesOf(db, ev.EventId).filter(function (l) { return l.ReviewStatus === 'Pending'; }).length;
    return {
      capacity: ev.Capacity, registered: c.Registered, held: c.Invited, waiting: c.Waitlisted, interested: c.Interested, onLeave: c.OnLeave,
      vacancy: Math.max(0, ev.Capacity - c.Registered - c.Invited), pendingLeave: pending,
      attendDone: done, attendTodo: todo, attendTotal: done + todo, people: regsOf(db, ev.EventId).length
    };
  }

  function eventStatus(db, ev) {
    if (ev.EventStatus === 'Cancelled') return 'Cancelled';
    if (ev.EventStatus === 'Draft') return 'Draft';
    if (ev.ServiceEndTime < NOW) return 'Ended';
    if (eventDate(ev) === TODAY) return 'Today';
    if (ev.RegistrationDeadline < TODAY) return 'Closed';
    return summary(db, ev).vacancy === 0 ? 'Full' : 'Open';
  }

  /* 場次登記：草稿、已取消、還沒到的活動不進出勤 */
  function attendanceStatus(db, ev) {
    if (ev.EventStatus !== 'Published' || eventDate(ev) > TODAY) return null;
    if (summary(db, ev).attendTodo === 0) return 'Done';
    return eventDate(ev) === TODAY ? 'TodayTodo' : 'Overdue';
  }

  function targetVolunteers(ev) { return VOLUNTEERS.filter(function (v) { return v.Approved && ev.TargetLevels.indexOf(v.VolunteerLevel) > -1; }); }

  /* ---------- 動作：一律吃 db、回傳新的 db，不改原本那份 ---------- */
  function act(fn) {
    return function (db) {
      var next = clone(db), args = Array.prototype.slice.call(arguments, 1);
      var result = fn.apply(null, [next].concat(args));
      return { db: next, result: result };
    };
  }
  function byId(list, key, id) { return list.filter(function (x) { return x[key] === id; })[0]; }
  function nameOf(reg) { return volunteer(reg.LineUserId).FullName; }

  /* 能不能邀請候補：要還沒到活動當天，而且有空位、有人在等 */
  function invitable(db, ev) {
    if (ev.EventStatus !== 'Published' || eventDate(ev) <= TODAY) return 0;
    var s = summary(db, ev);
    return Math.min(s.vacancy, s.waiting);
  }
  function inviteExpiry(ev) {
    var t = addHours(NOW, INVITE_HOURS);
    return t < ev.ServiceStartTime ? t : ev.ServiceStartTime;
  }
  function doInvite(db, eventId, count) {
    var ev = findEvent(db, eventId), names = [];
    for (var i = 0; i < count && invitable(db, ev) > 0; i++) {
      var r = waitingOf(db, eventId)[0];
      r.RegistrationStatus = 'Invited'; r.InvitedAt = NOW; r.InviteExpiresAt = inviteExpiry(ev);
      names.push(nameOf(r));
      log(db, eventId, '候補邀請', nameOf(r), 1, 0);
    }
    return names;
  }

  var actions = {
    invite: act(doInvite),

    approveLeave: act(function (db, leaveId, inviteNext) {
      var l = byId(db.Leaves, 'LeaveRequestId', leaveId), r = byId(db.Registrations, 'RegistrationId', l.RegistrationId);
      if (l.ReviewStatus !== 'Pending') return { name: nameOf(r), invited: [] };
      l.ReviewStatus = 'Approved'; l.ReviewedAt = NOW;
      r.RegistrationStatus = 'OnLeave';
      log(db, l.EventId, '請假結果', nameOf(r), 1, 0);
      return { name: nameOf(r), invited: inviteNext ? doInvite(db, l.EventId, 1) : [] };
    }),

    rejectLeave: act(function (db, leaveId, reason) {
      var l = byId(db.Leaves, 'LeaveRequestId', leaveId), r = byId(db.Registrations, 'RegistrationId', l.RegistrationId);
      l.ReviewStatus = 'Rejected'; l.RejectReason = reason; l.ReviewedAt = NOW;
      log(db, l.EventId, '請假結果', nameOf(r), 1, 0);
      return nameOf(r);
    }),

    /* 志工在 LINE 回覆候補邀請：接受就轉正取；婉拒或逾時就釋出，接著邀請下一位 */
    replyInvite: act(function (db, regId, reply) {
      var r = byId(db.Registrations, 'RegistrationId', regId);
      r.RegistrationStatus = reply === 'accept' ? 'Registered' : reply === 'decline' ? 'Declined' : 'Expired';
      r.InviteExpiresAt = '';
      if (reply === 'accept') { log(db, r.EventId, '報名成功', nameOf(r), 1, 0); return { name: nameOf(r), invited: [] }; }
      return { name: nameOf(r), invited: doInvite(db, r.EventId, 1) };
    }),

    /* mark：in 簽到、out 簽退、full 補登出席、absent 缺席、clear 清除登記 */
    attendance: act(function (db, regIds, mark) {
      regIds.forEach(function (id) {
        var r = byId(db.Registrations, 'RegistrationId', id), ev = findEvent(db, r.EventId);
        if (mark === 'in') { r.CheckInStatus = 'CheckedIn'; r.CheckInTime = NOW; }
        if (mark === 'out') { r.CheckInStatus = 'CheckedOut'; r.CheckOutTime = NOW < ev.ServiceEndTime ? NOW : ev.ServiceEndTime; r.ServiceHours = serviceHours(ev); }
        if (mark === 'full') { r.CheckInStatus = 'CheckedOut'; r.CheckInTime = r.CheckInTime || ev.ServiceStartTime; r.CheckOutTime = ev.ServiceEndTime; r.ServiceHours = serviceHours(ev); }
        if (mark === 'absent' || mark === 'clear') { r.CheckInStatus = mark === 'absent' ? 'Absent' : 'None'; r.CheckInTime = ''; r.CheckOutTime = ''; r.ServiceHours = 0; }
      });
      return regIds.length;
    }),
    setHours: act(function (db, regId, hours) { byId(db.Registrations, 'RegistrationId', regId).ServiceHours = hours; }),

    saveEvent: act(function (db, values) {
      var ev = values.EventId && findEvent(db, values.EventId);
      if (ev) { Object.keys(values).forEach(function (k) { ev[k] = values[k]; }); return ev.EventId; }
      db.Seq += 1;
      var fresh = Object.assign({ EventStatus: 'Draft', CancelReason: '' }, values, { EventId: 'E' + db.Seq });
      db.Events.push(fresh);
      return fresh.EventId;
    }),
    publish: act(function (db, eventId, notify) {
      var ev = findEvent(db, eventId); ev.EventStatus = 'Published';
      if (notify) log(db, eventId, '活動招募', '符合級別的志工', targetVolunteers(ev).length, 0);
    }),
    cancelEvent: act(function (db, eventId, reason, notify) {
      var ev = findEvent(db, eventId), s = summary(db, ev);
      ev.EventStatus = 'Cancelled'; ev.CancelReason = reason;
      db.Registrations.forEach(function (r) { if (r.EventId === eventId && r.RegistrationStatus === 'Invited') { r.RegistrationStatus = 'Waitlisted'; r.InvitedAt = ''; r.InviteExpiresAt = ''; } });
      if (notify && s.registered + s.held + s.waiting) log(db, eventId, '活動取消', '正取與候補', s.registered + s.held + s.waiting, 0);
    }),
    /* 有任何報名紀錄就不能刪除，只能取消 */
    deleteEvent: act(function (db, eventId) {
      if (regsOf(db, eventId).length) return false;
      db.Events = db.Events.filter(function (e) { return e.EventId !== eventId; });
      db.Logs = db.Logs.filter(function (l) { return l.EventId !== eventId; });
      return true;
    }),

    notify: act(function (db, eventId, type, target, count) { log(db, eventId, type, target, count, 0); }),
    resend: act(function (db, logId) {
      var l = byId(db.Logs, 'NotificationLogId', logId), n = l.FailCount;
      l.SentCount += n; l.FailCount = 0; l.SentAt = NOW;
      return n;
    })
  };

  /* ---------- 情境（開發者面板用） ---------- */
  function scenario(name) {
    var db = buildSeed(); db.Scenario = name;
    if (name === 'empty') { db.Events = []; db.Registrations = []; db.Leaves = []; db.Logs = []; }
    if (name === 'backlog' || name === 'allDone') {
      var ids = db.Events.filter(function (e) { return eventDate(e) === TODAY; }).map(function (e) { return e.EventId; });
      ['Events', 'Registrations', 'Leaves', 'Logs'].forEach(function (k) { db[k] = db[k].filter(function (x) { return ids.indexOf(x.EventId) < 0; }); });
    }
    if (name === 'allDone') {
      db.Events.forEach(function (ev) {
        if (attendanceStatus(db, ev) !== 'Overdue') return;
        var todo = regsOf(db, ev.EventId).filter(function (r) { return r.RegistrationStatus === 'Registered' && r.CheckInStatus === 'None'; }).map(function (r) { return r.RegistrationId; });
        db = actions.attendance(db, todo, 'full').db;
      });
      db.Scenario = name;
    }
    return db;
  }
  /* 把單場活動還原成初始資料，其他場次的操作保留 */
  function restoreEvent(db, eventId) {
    var next = clone(db), seed = buildSeed();
    if (!next.Events.length) return seed;
    ['Events', 'Registrations', 'Leaves', 'Logs'].forEach(function (k) {
      next[k] = next[k].filter(function (x) { return x.EventId !== eventId; }).concat(seed[k].filter(function (x) { return x.EventId === eventId; }));
    });
    return next;
  }

  root.H4bData = {
    TODAY: TODAY, NOW: NOW, INVITE_HOURS: INVITE_HOURS, PROJECTS: PROJECTS, LEVELS: LEVELS, VOLUNTEERS: VOLUNTEERS, KEY: KEY,
    parse: parse, fmtDate: fmtDate, addDays: addDays, shortDate: shortDate, longDate: longDate, shortTime: shortTime, relativeDay: relativeDay,
    monthOf: monthOf, monthLabel: monthLabel, dayDiff: dayDiff,
    load: load, save: save, project: project, volunteer: volunteer, maskPhone: maskPhone, eventDate: eventDate, timeRange: timeRange, serviceHours: serviceHours,
    findEvent: findEvent, regsOf: regsOf, leavesOf: leavesOf, logsOf: logsOf, waitingOf: waitingOf, summary: summary, eventStatus: eventStatus, attendanceStatus: attendanceStatus,
    targetVolunteers: targetVolunteers, invitable: invitable, inviteExpiry: inviteExpiry, actions: actions, scenario: scenario, restoreEvent: restoreEvent
  };
})(typeof window !== 'undefined' ? window : globalThis);
