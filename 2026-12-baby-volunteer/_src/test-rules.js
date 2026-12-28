/* 業務規則檢查：node _src/test-rules.js */
require('./data.js');
const D = globalThis.H4bData, assert = require('assert');
let db = D.scenario('normal'); const A = D.actions;
const ev = id => D.findEvent(db, id), sum = id => D.summary(db, ev(id));
db.Events.forEach(e => {
  const s = D.summary(db, e), ids = D.regsOf(db, e.EventId).map(r => r.LineUserId);
  assert.equal(new Set(ids).size, ids.length, '重複報名 ' + e.EventId);
  assert(s.registered + s.held + s.vacancy === s.capacity, '名額不平 ' + e.EventId);
  assert(s.waiting <= e.WaitlistCapacity, '候補超過上限 ' + e.EventId);
  D.regsOf(db, e.EventId).forEach(r => assert(r.SubmittedAt <= D.NOW, '報名時間在未來 ' + r.RegistrationId + r.SubmittedAt));
  D.leavesOf(db, e.EventId).forEach(l => assert(l.SubmittedAt <= D.NOW, '請假時間在未來'));
  D.logsOf(db, e.EventId).forEach(l => assert(l.SentAt <= D.NOW, '通知時間在未來 ' + e.EventId + l.SentAt));
});
// 連續核准兩位
const [l1, l2] = D.leavesOf(db, 'E0109').map(l => l.LeaveRequestId), order = D.waitingOf(db, 'E0109').map(r => D.volunteer(r.LineUserId).FullName);
let o = A.approveLeave(db, l1, true); db = o.db; assert.deepEqual(o.result.invited, [order[0]]);
let s = sum('E0109'); assert.deepEqual([s.registered, s.held, s.waiting, s.vacancy, s.pendingLeave, s.onLeave], [11, 1, 3, 0, 1, 1]);
o = A.approveLeave(db, l2, true); db = o.db; assert.deepEqual(o.result.invited, [order[1]]);
s = sum('E0109'); assert.deepEqual([s.registered, s.held, s.waiting, s.vacancy, s.pendingLeave, s.onLeave], [10, 2, 2, 0, 0, 2]);
assert.equal(D.volunteer(D.waitingOf(db, 'E0109')[0].LineUserId).FullName, order[2]);
// 接受與婉拒
const inv = D.regsOf(db, 'E0109').filter(r => r.RegistrationStatus === 'Invited');
db = A.replyInvite(db, inv[0].RegistrationId, 'accept').db; s = sum('E0109'); assert.deepEqual([s.registered, s.held, s.waiting], [11, 1, 2]);
o = A.replyInvite(db, inv[1].RegistrationId, 'decline'); db = o.db; assert.deepEqual(o.result.invited, [order[2]]); s = sum('E0109'); assert.deepEqual([s.registered, s.held, s.waiting, s.vacancy], [11, 1, 1, 0]);
// 有報名不能刪；草稿可刪
assert.equal(A.deleteEvent(db, 'E0102').result, false); assert.equal(A.deleteEvent(db, 'E0130').result, true);
// 當天請假算缺席、時數 0、不占未登記
const sd = db.Leaves.find(l => l.ReviewStatus === 'SameDay'), sr = db.Registrations.find(r => r.RegistrationId === sd.RegistrationId);
assert.deepEqual([sr.CheckInStatus, sr.ServiceHours, sr.RegistrationStatus], ['Absent', 0, 'Registered']);
// 出勤情境
const by = d => d.Events.map(e => [e.EventId, D.attendanceStatus(d, e)]).filter(x => x[1] && x[1] !== 'Done');
console.log(by(D.scenario('normal')).join(' | ')); console.log('backlog', by(D.scenario('backlog')).length, 'allDone', by(D.scenario('allDone')).length);
console.log(db.Events.map(e => e.EventId + D.eventStatus(db, e)).join(' '));
console.log('全部通過');
