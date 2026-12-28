/* 由 _src/detail.jsx 產生，請改那一份再執行 node _src/build.js */
/* 單場活動 */
(function () {
  const D = window.H4bData,
    U = window.H4bUI;
  const {
    useState,
    useEffect
  } = React;
  const {
    Table,
    Tabs,
    Button,
    Input,
    InputNumber,
    Modal,
    Checkbox,
    Radio,
    Form
  } = antd;
  const {
    StatusTag,
    ProjectTag,
    FilterSelect,
    EmptyState,
    MoreMenu,
    detailUrl
  } = U;

  /* 開發者面板的六種狀態，各對應一場活動 */
  const STATES = [['草稿', 'E0130', 'Draft'], ['報名中', 'E0102', 'Open'], ['額滿有候補', 'E0109', 'Full'], ['當天簽到', 'E1228a', 'Today'], ['已結束', 'E1107', 'Ended'], ['已取消', 'E1224', 'Cancelled']];
  const TABS = ['roster', 'waitlist', 'leave', 'attendance', 'notice', 'settings'];
  const defaultTab = st => st === 'Draft' ? 'settings' : st === 'Today' || st === 'Ended' ? 'attendance' : 'roster';
  const personOf = r => D.volunteer(r.LineUserId);
  const nameCol = {
    title: '姓名',
    width: 144,
    render: (_, r) => /*#__PURE__*/React.createElement("span", {
      className: "cell-main"
    }, personOf(r).FullName)
  };
  const levelCol = {
    title: '志工級別',
    width: 112,
    render: (_, r) => personOf(r).VolunteerLevel || /*#__PURE__*/React.createElement("span", {
      className: "soft"
    }, "入團審核中")
  };
  const phoneCol = {
    title: '手機',
    width: 160,
    render: (_, r) => D.maskPhone(personOf(r).MobilePhone)
  };
  const table = (columns, dataSource, rowKey = 'RegistrationId') => /*#__PURE__*/React.createElement(Table, {
    rowKey: rowKey,
    columns: columns,
    dataSource: dataSource,
    tableLayout: "fixed",
    pagination: false
  });

  /* ---------- 名單 ---------- */
  const ORDER = ['Registered', 'Invited', 'Waitlisted', 'Interested', 'OnLeave', 'Declined', 'Expired'];
  function Roster({
    db,
    ev
  }) {
    const [status, setStatus] = useState(''),
      [q, setQ] = useState('');
    const regs = D.regsOf(db, ev.EventId);
    if (!regs.length) return /*#__PURE__*/React.createElement(EmptyState, {
      text: ev.EventStatus === 'Draft' ? '發布後志工才能報名' : '還沒有人報名'
    });
    const count = k => regs.filter(r => r.RegistrationStatus === k).length;
    const rows = regs.filter(r => (!status || r.RegistrationStatus === status) && personOf(r).FullName.includes(q.trim())).sort((a, b) => ORDER.indexOf(a.RegistrationStatus) - ORDER.indexOf(b.RegistrationStatus) || (a.SubmittedAt < b.SubmittedAt ? -1 : 1));
    const options = [{
      value: '',
      label: '全部 ' + regs.length
    }].concat(ORDER.filter(count).map(k => ({
      value: k,
      label: U.STATUS.registration[k][0] + ' ' + count(k)
    })));
    return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
      className: "toolbar"
    }, /*#__PURE__*/React.createElement("div", {
      className: "filters-left"
    }, /*#__PURE__*/React.createElement(FilterSelect, {
      label: "報名狀態",
      value: status,
      onChange: setStatus,
      options: options,
      width: 128
    }), /*#__PURE__*/React.createElement(Input, {
      "aria-label": "搜尋姓名",
      placeholder: "姓名",
      value: q,
      onChange: e => setQ(e.target.value),
      allowClear: true,
      style: {
        width: 160
      }
    }))), rows.length ? table([nameCol, {
      title: '狀態',
      width: 112,
      render: (_, r) => /*#__PURE__*/React.createElement(StatusTag, {
        type: "registration",
        value: r.RegistrationStatus
      })
    }, levelCol, phoneCol, {
      title: '報名時間',
      render: (_, r) => D.shortTime(r.SubmittedAt)
    }], rows) : /*#__PURE__*/React.createElement(EmptyState, {
      text: "沒有符合條件的志工",
      action: "清除篩選",
      onAction: () => {
        setStatus('');
        setQ('');
      }
    }));
  }

  /* ---------- 候補 ---------- */
  function Waitlist({
    db,
    ev,
    run,
    message
  }) {
    const waiting = D.waitingOf(db, ev.EventId),
      invited = D.regsOf(db, ev.EventId).filter(r => r.RegistrationStatus === 'Invited').sort((a, b) => a.SubmittedAt < b.SubmittedAt ? -1 : 1);
    const s = D.summary(db, ev),
      n = D.invitable(db, ev),
      live = ['Open', 'Full', 'Closed'].includes(D.eventStatus(db, ev));
    if (!waiting.length && !invited.length) return /*#__PURE__*/React.createElement(EmptyState, {
      text: ev.WaitlistCapacity === 0 && ev.EventStatus === 'Published' ? '這場不開放候補' : '沒有候補'
    });
    const invite = () => {
      const names = run('invite', ev.EventId, n);
      message.success('已邀請' + names.join('、') + '，名額保留 ' + D.INVITE_HOURS + ' 小時');
    };
    return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
      className: "toolbar"
    }, /*#__PURE__*/React.createElement("span", null, s.vacancy ? '還缺 ' + s.vacancy + ' 人' : '目前沒有空名額', "，候補 ", waiting.length, " 位", ev.WaitlistCapacity > 0 && /*#__PURE__*/React.createElement("span", {
      className: "soft"
    }, "（上限 ", ev.WaitlistCapacity, "）")), live && n > 0 && /*#__PURE__*/React.createElement(Button, {
      type: "primary",
      onClick: invite
    }, n === 1 ? '邀請第 1 順位' : '依序邀請前 ' + n + ' 位')), table([{
      title: '順位',
      width: 80,
      render: (_, r) => r.RegistrationStatus === 'Invited' ? /*#__PURE__*/React.createElement("span", {
        className: "soft"
      }, "－") : /*#__PURE__*/React.createElement("span", {
        className: "cell-main"
      }, waiting.indexOf(r) + 1)
    }, nameCol, {
      title: '狀態',
      width: 112,
      render: (_, r) => /*#__PURE__*/React.createElement(StatusTag, {
        type: "registration",
        value: r.RegistrationStatus
      })
    }, levelCol, phoneCol, {
      title: '登記候補',
      width: 128,
      render: (_, r) => D.shortTime(r.SubmittedAt)
    }, {
      title: '名額保留到',
      render: (_, r) => r.InviteExpiresAt ? D.shortTime(r.InviteExpiresAt) : ''
    }], invited.concat(waiting)));
  }

  /* ---------- 請假 ---------- */
  function Leaves({
    db,
    ev,
    run,
    message
  }) {
    const [approve, setApprove] = useState(null),
      [reject, setReject] = useState(null),
      [inviteNext, setInviteNext] = useState(true);
    const rank = {
      Pending: 0,
      SameDay: 1,
      Approved: 2,
      Rejected: 2
    };
    const rows = D.leavesOf(db, ev.EventId).slice().sort((a, b) => rank[a.ReviewStatus] - rank[b.ReviewStatus] || (a.SubmittedAt < b.SubmittedAt ? -1 : 1));
    const regOf = l => db.Registrations.find(r => r.RegistrationId === l.RegistrationId);
    const nm = l => l ? personOf(regOf(l)).FullName : '';
    const canReview = ['Open', 'Full', 'Closed'].includes(D.eventStatus(db, ev));
    if (!rows.length) return /*#__PURE__*/React.createElement(EmptyState, {
      text: "沒有人請假"
    });
    const s = D.summary(db, ev),
      next = D.waitingOf(db, ev.EventId)[0];
    const canInvite = !!next && D.eventDate(ev) > D.TODAY;
    const willInvite = canInvite && inviteNext;
    const after = {
      registered: s.registered - 1,
      held: s.held + (willInvite ? 1 : 0),
      vacancy: s.vacancy + (willInvite ? 0 : 1)
    };
    const doApprove = () => {
      const out = run('approveLeave', approve.LeaveRequestId, willInvite);
      setApprove(null);
      message.success('已核准' + out.name + '請假' + (out.invited.length ? '，並邀請' + out.invited[0] + '遞補' : ''));
    };
    return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
      style: {
        height: 16
      }
    }), table([{
      title: '姓名',
      width: 128,
      render: (_, l) => /*#__PURE__*/React.createElement("span", {
        className: "cell-main"
      }, nm(l))
    }, {
      title: '狀態',
      width: 104,
      render: (_, l) => /*#__PURE__*/React.createElement(StatusTag, {
        type: "leave",
        value: l.ReviewStatus
      })
    }, {
      title: '請假原因',
      render: (_, l) => /*#__PURE__*/React.createElement("div", null, l.Reason, l.RejectReason && /*#__PURE__*/React.createElement("div", {
        className: "cell-sub"
      }, "退回原因：", l.RejectReason), l.ReviewStatus === 'SameDay' && /*#__PURE__*/React.createElement("div", {
        className: "cell-sub"
      }, "算缺席，時數 0"))
    }, {
      title: '送出時間',
      width: 128,
      render: (_, l) => D.shortTime(l.SubmittedAt)
    }, {
      title: '操作',
      width: 160,
      align: 'right',
      render: (_, l) => l.ReviewStatus === 'Pending' && canReview ? /*#__PURE__*/React.createElement("div", {
        className: "row-actions"
      }, /*#__PURE__*/React.createElement(Button, {
        onClick: () => {
          setInviteNext(true);
          setApprove(l);
        }
      }, "核准"), /*#__PURE__*/React.createElement(Button, {
        type: "text",
        onClick: () => setReject(l)
      }, "退回")) : null
    }], rows, 'LeaveRequestId'), /*#__PURE__*/React.createElement(Modal, {
      open: !!approve,
      title: '核准' + nm(approve) + '的請假',
      okText: willInvite ? '核准並邀請' : '核准請假',
      width: 480,
      onCancel: () => setApprove(null),
      onOk: doApprove
    }, /*#__PURE__*/React.createElement("dl", {
      className: "change"
    }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("dt", null, "正取"), /*#__PURE__*/React.createElement("dd", null, /*#__PURE__*/React.createElement("i", null, s.registered, " → "), after.registered)), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("dt", null, "邀請中"), /*#__PURE__*/React.createElement("dd", null, after.held !== s.held && /*#__PURE__*/React.createElement("i", null, s.held, " → "), after.held)), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("dt", null, "還缺"), /*#__PURE__*/React.createElement("dd", null, after.vacancy !== s.vacancy && /*#__PURE__*/React.createElement("i", null, s.vacancy, " → "), after.vacancy))), canInvite ? /*#__PURE__*/React.createElement(Checkbox, {
      checked: inviteNext,
      onChange: e => setInviteNext(e.target.checked)
    }, "邀請候補第 1 順位 ", personOf(next).FullName, "，名額保留到 ", D.shortTime(D.inviteExpiry(ev))) : /*#__PURE__*/React.createElement("p", null, "目前沒有候補可以遞補。")), /*#__PURE__*/React.createElement(U.ReasonModal, {
      open: !!reject,
      title: '退回' + nm(reject) + '的請假',
      okText: "退回請假",
      label: "退回原因",
      onCancel: () => setReject(null),
      onOk: reason => {
        const name = run('rejectLeave', reject.LeaveRequestId, reason);
        setReject(null);
        message.success('已退回' + name + '的請假');
      }
    }, /*#__PURE__*/React.createElement("p", null, nm(reject), "維持正取。")));
  }

  /* ---------- 出勤 ---------- */
  const TODO_FIRST = {
    None: 0,
    CheckedIn: 1,
    CheckedOut: 2,
    Absent: 2
  }; // 還沒登記完的排前面
  function Attendance({
    db,
    ev,
    run,
    message,
    modal
  }) {
    const st = D.eventStatus(db, ev);
    if (st === 'Cancelled') return /*#__PURE__*/React.createElement(EmptyState, {
      text: "活動已取消，不需要登記出勤"
    });
    if (st !== 'Today' && st !== 'Ended') return /*#__PURE__*/React.createElement(EmptyState, {
      text: D.shortDate(ev.ServiceStartTime) + '活動當天開放登記'
    });
    const regs = D.regsOf(db, ev.EventId).filter(r => r.RegistrationStatus === 'Registered').sort((a, b) => TODO_FIRST[a.CheckInStatus] - TODO_FIRST[b.CheckInStatus] || (a.SubmittedAt < b.SubmittedAt ? -1 : 1));
    const none = regs.filter(r => r.CheckInStatus === 'None'),
      onsite = regs.filter(r => r.CheckInStatus === 'CheckedIn');
    const sameDay = new Set(D.leavesOf(db, ev.EventId).filter(l => l.ReviewStatus === 'SameDay').map(l => l.RegistrationId));
    const s = D.summary(db, ev),
      today = st === 'Today',
      hours = D.serviceHours(ev);
    const mark = (r, how, text) => {
      run('attendance', [r.RegistrationId], how);
      message.success(personOf(r).FullName + text);
    };
    const batch = (list, how, verb, note) => modal.confirm({
      title: verb + ' ' + list.length + ' 人',
      icon: null,
      content: note,
      okText: verb,
      onOk: () => {
        run('attendance', list.map(r => r.RegistrationId), how);
        message.success('已' + verb + ' ' + list.length + ' 人');
      }
    });
    const inBtn = none.length > 0 && (today ? /*#__PURE__*/React.createElement(Button, {
      type: "primary",
      onClick: () => batch(none, 'in', '全部簽到', '還沒登記的人都記成已簽到，沒到的可以再改成缺席。')
    }, "未登記的 ", none.length, " 人全部簽到") : /*#__PURE__*/React.createElement(Button, {
      type: "primary",
      onClick: () => batch(none, 'full', '全部補登出席', '還沒登記的人都記 ' + hours + ' 小時，沒到的可以再改成缺席。')
    }, "未登記的 ", none.length, " 人全部補登出席"));
    const outBtn = onsite.length > 0 && /*#__PURE__*/React.createElement(Button, {
      type: none.length ? 'default' : 'primary',
      onClick: () => batch(onsite, 'out', '全部簽退', '每人記 ' + hours + ' 小時。')
    }, "已簽到的 ", onsite.length, " 人全部簽退");
    return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
      className: "toolbar"
    }, /*#__PURE__*/React.createElement("span", null, "已登記 ", s.attendDone, "／", s.attendTotal, s.attendTodo > 0 ? /*#__PURE__*/React.createElement("span", {
      className: "short",
      style: {
        marginLeft: 16
      }
    }, "還有 ", s.attendTodo, " 人") : /*#__PURE__*/React.createElement("span", {
      style: {
        marginLeft: 16
      }
    }, /*#__PURE__*/React.createElement(StatusTag, {
      type: "attendance",
      value: "Done"
    }))), /*#__PURE__*/React.createElement("div", {
      className: "toolbar-right"
    }, outBtn, inBtn)), regs.length ? table([nameCol, {
      title: '出勤',
      width: 112,
      render: (_, r) => /*#__PURE__*/React.createElement(StatusTag, {
        type: "checkin",
        value: r.CheckInStatus
      })
    }, {
      title: '簽到',
      width: 96,
      render: (_, r) => r.CheckInTime.slice(11)
    }, {
      title: '簽退',
      width: 96,
      render: (_, r) => r.CheckOutTime.slice(11)
    }, {
      title: '時數',
      render: (_, r) => r.CheckInStatus === 'CheckedOut' ? /*#__PURE__*/React.createElement(InputNumber, {
        "aria-label": personOf(r).FullName + '的時數',
        min: 0,
        max: hours,
        step: 0.5,
        value: r.ServiceHours,
        onChange: v => v != null && run('setHours', r.RegistrationId, v),
        style: {
          width: 88
        }
      }) : r.CheckInStatus === 'Absent' ? /*#__PURE__*/React.createElement("span", null, "0", sameDay.has(r.RegistrationId) && /*#__PURE__*/React.createElement("span", {
        className: "soft",
        style: {
          marginLeft: 8
        }
      }, "當天請假")) : ''
    }, {
      title: '操作',
      width: 184,
      align: 'right',
      render: (_, r) => {
        const c = r.CheckInStatus,
          more = [];
        if (c !== 'Absent') more.push({
          key: 'absent',
          label: '改成缺席',
          onClick: () => mark(r, 'absent', '記為缺席')
        });
        if (c === 'Absent' && !sameDay.has(r.RegistrationId)) more.push({
          key: 'full',
          label: today ? '改成已簽到' : '改成出席',
          onClick: () => mark(r, today ? 'in' : 'full', today ? '已簽到' : '已補登出席')
        });
        if (c !== 'None' && !sameDay.has(r.RegistrationId)) more.push({
          key: 'clear',
          label: '清除登記',
          onClick: () => mark(r, 'clear', '的登記已清除')
        });
        return /*#__PURE__*/React.createElement("div", {
          className: "row-actions is-plain"
        }, c === 'None' && /*#__PURE__*/React.createElement(Button, {
          onClick: () => mark(r, today ? 'in' : 'full', today ? '已簽到' : '已補登出席')
        }, today ? '簽到' : '補登出席'), c === 'CheckedIn' && /*#__PURE__*/React.createElement(Button, {
          onClick: () => mark(r, 'out', '已簽退')
        }, "簽退"), more.length > 0 && /*#__PURE__*/React.createElement(MoreMenu, {
          items: more
        }));
      }
    }], regs) : /*#__PURE__*/React.createElement(EmptyState, {
      text: "這場沒有正取志工"
    }));
  }

  /* ---------- 通知 ---------- */
  function Notices({
    db,
    ev,
    run,
    message
  }) {
    const rows = D.logsOf(db, ev.EventId);
    if (!rows.length) return /*#__PURE__*/React.createElement(EmptyState, {
      text: "還沒有發過通知"
    });
    return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
      style: {
        height: 16
      }
    }), table([{
      title: '發送時間',
      width: 128,
      render: (_, l) => D.shortTime(l.SentAt)
    }, {
      title: '通知',
      width: 128,
      render: (_, l) => /*#__PURE__*/React.createElement("span", {
        className: "strong"
      }, l.NotificationType)
    }, {
      title: '結果',
      width: 120,
      render: (_, l) => /*#__PURE__*/React.createElement(StatusTag, {
        type: "notification",
        value: l.FailCount ? 'Failed' : 'Sent'
      })
    }, {
      title: '對象',
      render: (_, l) => /*#__PURE__*/React.createElement("span", null, l.Target, l.SentCount + l.FailCount > 1 && ' ' + (l.SentCount + l.FailCount) + ' 位', l.FailCount > 0 && /*#__PURE__*/React.createElement("span", {
        style: {
          color: 'var(--h4b-error)',
          marginLeft: 8
        }
      }, l.FailCount, " 位沒收到"))
    }, {
      title: '操作',
      width: 176,
      align: 'right',
      render: (_, l) => l.FailCount ? /*#__PURE__*/React.createElement(Button, {
        onClick: () => {
          const n = run('resend', l.NotificationLogId);
          message.success('已重新發送給 ' + n + ' 位');
        }
      }, "重新發送給 ", l.FailCount, " 位") : null
    }], rows, 'NotificationLogId'));
  }
  function NotifyModal({
    db,
    ev,
    open,
    onClose,
    onSend
  }) {
    const s = D.summary(db, ev),
      st = D.eventStatus(db, ev);
    const when = D.shortDate(ev.ServiceStartTime) + ' ' + D.timeRange(ev);
    const kinds = [['行前通知', '正取', s.registered, ev.EventName + '\n' + when + '\n地點：' + ev.Location + (ev.RegistrationNotice ? '\n' + ev.RegistrationNotice : '')], ['活動變更', '正取與候補', s.registered + s.held + s.waiting, ev.EventName + '的活動資訊有更新\n' + when + '\n地點：' + ev.Location], ['活動招募', '符合級別的志工', D.targetVolunteers(ev).length, ev.EventName + '開放報名\n' + when + '\n報名期限：' + D.shortDate(ev.RegistrationDeadline)]].filter(k => k[2] > 0 && (k[0] !== '活動招募' || st === 'Open' || st === 'Full'));
    const [kind, setKind] = useState(''),
      [text, setText] = useState('');
    const pick = name => {
      const k = kinds.find(x => x[0] === name);
      setKind(name);
      setText(k ? k[3] : '');
    };
    useEffect(() => {
      if (open) pick(kinds[0] && kinds[0][0]);
    }, [open]);
    const cur = kinds.find(k => k[0] === kind);
    return /*#__PURE__*/React.createElement(Modal, {
      open: open,
      title: "發送通知",
      width: 480,
      onCancel: onClose,
      okText: cur ? '發送給 ' + cur[2] + ' 位' : '發送',
      okButtonProps: {
        disabled: !cur || !text.trim()
      },
      onOk: () => onSend(cur[0], cur[1], cur[2])
    }, /*#__PURE__*/React.createElement(Radio.Group, {
      value: kind,
      onChange: e => pick(e.target.value),
      style: {
        display: 'grid',
        gap: 12,
        margin: '16px 0'
      },
      options: kinds.map(k => ({
        value: k[0],
        label: /*#__PURE__*/React.createElement("span", null, k[0], /*#__PURE__*/React.createElement("span", {
          className: "soft",
          style: {
            marginLeft: 8
          }
        }, k[1], " ", k[2], " 位"))
      }))
    }), /*#__PURE__*/React.createElement("label", {
      className: "field-label",
      htmlFor: "notice-text"
    }, "LINE 訊息"), /*#__PURE__*/React.createElement(Input.TextArea, {
      id: "notice-text",
      rows: 5,
      value: text,
      onChange: e => setText(e.target.value)
    }));
  }

  /* ---------- 設定 ---------- */
  function Settings({
    db,
    ev,
    run,
    message,
    form,
    dirty,
    setDirty
  }) {
    const s = D.summary(db, ev),
      st = D.eventStatus(db, ev),
      locked = st === 'Ended' || st === 'Cancelled';
    useEffect(() => {
      form.setFieldsValue(U.toForm(ev));
      setDirty(false);
    }, [ev.EventId]);
    return /*#__PURE__*/React.createElement("div", {
      className: "form"
    }, /*#__PURE__*/React.createElement(Form, {
      form: form,
      layout: "vertical",
      disabled: locked,
      initialValues: U.toForm(ev),
      onValuesChange: () => setDirty(true),
      onFinish: v => {
        run('saveEvent', Object.assign({
          EventId: ev.EventId
        }, U.fromForm(v)));
        setDirty(false);
        message.success('已儲存');
      }
    }, /*#__PURE__*/React.createElement(U.EventFields, {
      taken: s.registered + s.held,
      waiting: s.waiting,
      lockPast: !locked
    }), !locked && /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        gap: 8
      }
    }, /*#__PURE__*/React.createElement(Button, {
      type: st === 'Draft' ? 'default' : 'primary',
      htmlType: "submit",
      disabled: !dirty
    }, "儲存"), dirty && /*#__PURE__*/React.createElement(Button, {
      type: "text",
      onClick: () => {
        form.resetFields();
        form.setFieldsValue(U.toForm(ev));
        setDirty(false);
      }
    }, "放棄修改"))));
  }

  /* ---------- 頁面 ---------- */
  function Page() {
    const {
      message,
      modal
    } = antd.App.useApp();
    const {
      db,
      setDb,
      run
    } = U.useStore();
    const [params, setParams] = useState(() => {
      const p = new URLSearchParams(location.search);
      return {
        id: p.get('id') || 'E0102',
        tab: p.get('tab') || '',
        from: p.get('from') === 'attendance' ? 'attendance' : ''
      };
    });
    const [notify, setNotify] = useState(false),
      [cancel, setCancel] = useState(false),
      [publish, setPublish] = useState(false),
      [recruit, setRecruit] = useState(true),
      [copy, setCopy] = useState(false);
    const [form] = Form.useForm(),
      [dirty, setDirty] = useState(false);
    const ev = D.findEvent(db, params.id);
    useEffect(() => {
      if (!dirty) return undefined;
      const warn = e => {
        e.preventDefault();
      };
      window.addEventListener('beforeunload', warn);
      return () => window.removeEventListener('beforeunload', warn);
    }, [dirty]);
    const home = params.from || 'events';
    const crumb = /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("a", {
      href: U.PAGES[home]
    }, home === 'attendance' ? '出勤場次' : '活動列表'), /*#__PURE__*/React.createElement("span", null, "／"), /*#__PURE__*/React.createElement("span", {
      "aria-current": "page"
    }, ev ? ev.EventName : '找不到活動'));
    const go = (id, tab) => {
      setParams({
        id,
        tab: tab || '',
        from: params.from
      });
      history.replaceState(null, '', detailUrl(id, tab, params.from));
    };
    const panelState = id => {
      setDb(D.restoreEvent(db, id));
      setDirty(false);
      setNotify(false);
      setCancel(false);
      setPublish(false);
      go(id);
    };
    const shell = (body, extra) => /*#__PURE__*/React.createElement(U.Shell, {
      active: home,
      crumb: crumb
    }, body, /*#__PURE__*/React.createElement(U.DevPanel, null, /*#__PURE__*/React.createElement(U.DevButtons, {
      items: STATES.map(([label, id, status]) => [label, () => panelState(id), !!ev && ev.EventId === id && D.eventStatus(db, ev) === status])
    }), extra));
    if (!ev) return shell(/*#__PURE__*/React.createElement("section", {
      className: "card"
    }, /*#__PURE__*/React.createElement("div", {
      className: "empty"
    }, /*#__PURE__*/React.createElement("p", null, "找不到這場活動"), /*#__PURE__*/React.createElement(Button, {
      href: U.PAGES.events
    }, "回活動列表"))));
    const s = D.summary(db, ev),
      st = D.eventStatus(db, ev),
      live = ['Open', 'Full', 'Closed', 'Today'].includes(st);
    const tab = TABS.includes(params.tab) ? params.tab : defaultTab(st);
    const ctx = {
      db,
      ev,
      run,
      message,
      modal
    };
    const badge = (n, warn) => n ? /*#__PURE__*/React.createElement("span", {
      className: 'tab-n num' + (warn ? ' is-warn' : '')
    }, n) : null;
    const needAttend = D.attendanceStatus(db, ev) && s.attendTodo;
    const failed = D.logsOf(db, ev.EventId).filter(l => l.FailCount).length;
    const items = [['roster', '名單', badge(s.people)], ['waitlist', '候補', badge(s.waiting, D.invitable(db, ev) > 0)], ['leave', '請假', badge(s.pendingLeave || D.leavesOf(db, ev.EventId).length, s.pendingLeave > 0)], ['attendance', '出勤', badge(needAttend, true)], ['notice', '通知', badge(failed, true)], ['settings', '設定', null]].map(([key, label, n]) => ({
      key,
      label: /*#__PURE__*/React.createElement("span", null, label, n)
    }));
    const openPublish = async () => {
      try {
        await form.validateFields();
      } catch (e) {
        go(ev.EventId, 'settings');
        message.error('設定還沒填完');
        return;
      }
      if (dirty) {
        run('saveEvent', Object.assign({
          EventId: ev.EventId
        }, U.fromForm(form.getFieldsValue(true))));
        setDirty(false);
      }
      setRecruit(true);
      setPublish(true);
    };
    const more = [{
      key: 'copy',
      label: '複製活動',
      onClick: () => setCopy(true)
    }];
    if (live) more.push({
      key: 'cancel',
      label: '取消活動',
      danger: true,
      onClick: () => setCancel(true)
    });
    if (st === 'Draft') more.push({
      key: 'delete',
      label: '刪除草稿',
      danger: true,
      onClick: () => modal.confirm({
        title: '刪除 ' + D.shortDate(ev.ServiceStartTime) + ' ' + ev.EventName + ' 的草稿',
        icon: null,
        content: '還沒有人報名。刪除後不能復原。',
        okText: '刪除草稿',
        okButtonProps: {
          danger: true
        },
        onOk: () => {
          run('deleteEvent', ev.EventId);
          location.href = U.PAGES.events;
        }
      })
    });
    const invited = D.regsOf(db, ev.EventId).filter(r => r.RegistrationStatus === 'Invited').sort((a, b) => a.SubmittedAt < b.SubmittedAt ? -1 : 1)[0];
    const reply = how => {
      const out = run('replyInvite', invited.RegistrationId, how);
      message.info(out.name + {
        accept: '接受邀請，轉為正取',
        decline: '婉拒邀請',
        expire: '48 小時內沒有回覆'
      }[how] + (out.invited.length ? '，已改邀請' + out.invited[0] : ''));
    };
    const devExtra = invited && st !== 'Cancelled' && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("p", {
      style: {
        marginTop: 4
      }
    }, "模擬 ", personOf(invited).FullName, " 在 LINE 回覆"), /*#__PURE__*/React.createElement(U.DevButtons, {
      items: [['接受', () => reply('accept')], ['婉拒', () => reply('decline')], ['48 小時沒回', () => reply('expire'), undefined, true]]
    }));
    return shell(/*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
      className: "page-title"
    }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
      className: "page-title-row"
    }, /*#__PURE__*/React.createElement("h1", null, ev.EventName), /*#__PURE__*/React.createElement(StatusTag, {
      type: "event",
      value: st
    }), /*#__PURE__*/React.createElement(ProjectTag, {
      id: ev.ProjectId
    })), /*#__PURE__*/React.createElement("div", {
      className: "page-meta"
    }, /*#__PURE__*/React.createElement("span", {
      className: "num"
    }, D.longDate(ev.ServiceStartTime), " ", D.timeRange(ev)), /*#__PURE__*/React.createElement("span", null, ev.Location), /*#__PURE__*/React.createElement("span", null, ev.TargetLevels.length === D.LEVELS.length ? '不限級別' : '限' + ev.TargetLevels.join('、') + '志工'), ['Draft', 'Open', 'Full', 'Closed'].includes(st) && /*#__PURE__*/React.createElement("span", {
      className: "num"
    }, "報名到 ", D.shortDate(ev.RegistrationDeadline)), st === 'Cancelled' && /*#__PURE__*/React.createElement("span", null, "取消原因：", ev.CancelReason))), /*#__PURE__*/React.createElement("div", {
      className: "page-actions"
    }, st === 'Draft' && /*#__PURE__*/React.createElement(Button, {
      type: "primary",
      onClick: openPublish
    }, "發布活動"), live && /*#__PURE__*/React.createElement(Button, {
      onClick: () => setNotify(true)
    }, "發送通知"), /*#__PURE__*/React.createElement(MoreMenu, {
      type: "default",
      items: more
    }))), st !== 'Draft' && /*#__PURE__*/React.createElement("section", {
      className: "card figures",
      "aria-label": "名額"
    }, /*#__PURE__*/React.createElement("dl", null, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("dt", null, "名額"), /*#__PURE__*/React.createElement("dd", null, s.capacity)), /*#__PURE__*/React.createElement("span", {
      className: "op"
    }, "="), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("dt", null, "正取"), /*#__PURE__*/React.createElement("dd", null, s.registered)), /*#__PURE__*/React.createElement("span", {
      className: "op"
    }, "+"), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("dt", null, "邀請中"), /*#__PURE__*/React.createElement("dd", null, s.held)), /*#__PURE__*/React.createElement("span", {
      className: "op"
    }, "+"), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("dt", null, live ? '還缺' : '空著'), /*#__PURE__*/React.createElement("dd", {
      className: live && s.vacancy ? 'is-warn' : ''
    }, s.vacancy))), /*#__PURE__*/React.createElement("dl", {
      className: "aside"
    }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("dt", null, "候補"), /*#__PURE__*/React.createElement("dd", null, s.waiting)), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("dt", null, "意願"), /*#__PURE__*/React.createElement("dd", null, s.interested)), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("dt", null, "請假待審"), /*#__PURE__*/React.createElement("dd", {
      className: live && s.pendingLeave ? 'is-warn' : ''
    }, s.pendingLeave)), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("dt", null, "已請假"), /*#__PURE__*/React.createElement("dd", null, s.onLeave)))), /*#__PURE__*/React.createElement("section", {
      className: "card"
    }, /*#__PURE__*/React.createElement(Tabs, {
      activeKey: tab,
      onChange: k => go(ev.EventId, k),
      items: items
    }), tab === 'roster' && /*#__PURE__*/React.createElement(Roster, {
      key: ev.EventId,
      ...ctx
    }), tab === 'waitlist' && /*#__PURE__*/React.createElement(Waitlist, ctx), tab === 'leave' && /*#__PURE__*/React.createElement(Leaves, ctx), tab === 'attendance' && /*#__PURE__*/React.createElement(Attendance, ctx), tab === 'notice' && /*#__PURE__*/React.createElement(Notices, ctx), /*#__PURE__*/React.createElement("div", {
      hidden: tab !== 'settings'
    }, /*#__PURE__*/React.createElement(Settings, {
      ...ctx,
      form: form,
      dirty: dirty,
      setDirty: setDirty
    }))), /*#__PURE__*/React.createElement(NotifyModal, {
      db: db,
      ev: ev,
      open: notify,
      onClose: () => setNotify(false),
      onSend: (type, target, n) => {
        run('notify', ev.EventId, type, target, n);
        setNotify(false);
        go(ev.EventId, 'notice');
        message.success('已發送' + type + '給 ' + n + ' 位');
      }
    }), /*#__PURE__*/React.createElement(U.CancelModal, {
      db: db,
      ev: cancel ? ev : null,
      onClose: () => setCancel(false),
      onOk: (reason, tell) => {
        run('cancelEvent', ev.EventId, reason, tell);
        setCancel(false);
        go(ev.EventId);
        message.success('已取消活動' + (tell ? '，並發送通知' : ''));
      }
    }), /*#__PURE__*/React.createElement(Modal, {
      open: publish,
      title: '發布 ' + D.shortDate(ev.ServiceStartTime) + ' ' + ev.EventName,
      okText: "發布活動",
      width: 480,
      onCancel: () => setPublish(false),
      onOk: () => {
        run('publish', ev.EventId, recruit);
        setPublish(false);
        go(ev.EventId);
        message.success('已發布' + (recruit ? '，並發送招募通知' : ''));
      }
    }, /*#__PURE__*/React.createElement("p", null, "志工可以開始在 LINE 上報名，名額 ", ev.Capacity, " 人，報名到 ", D.shortDate(ev.RegistrationDeadline), "。"), /*#__PURE__*/React.createElement(Checkbox, {
      style: {
        marginTop: 12
      },
      checked: recruit,
      onChange: e => setRecruit(e.target.checked)
    }, "用 LINE 通知符合級別的志工共 ", D.targetVolunteers(ev).length, " 位")), /*#__PURE__*/React.createElement(U.CreateModal, {
      open: copy,
      source: ev,
      onClose: () => setCopy(false),
      onOk: v => {
        const id = run('saveEvent', v);
        setCopy(false);
        go(id, 'settings');
        message.success('已複製成草稿');
      }
    })), devExtra);
  }
  U.mount(Page);
})();