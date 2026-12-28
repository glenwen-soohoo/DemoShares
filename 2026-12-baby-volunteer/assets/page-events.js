/* 由 _src/events.jsx 產生，請改那一份再執行 node _src/build.js */
/* 活動列表 */
(function () {
  const D = window.H4bData,
    U = window.H4bUI;
  const {
    useState,
    useMemo
  } = React;
  const {
    Table,
    Button,
    Input,
    Segmented
  } = antd;
  const {
    StatusTag,
    ProjectTag,
    FilterSelect,
    EmptyState,
    WhenCell,
    MoreMenu,
    detailUrl
  } = U;
  const UPCOMING = 'upcoming';
  const BLANK = {
    project: '',
    status: '',
    month: UPCOMING,
    q: ''
  };

  /* 這一列現在最該做的事；沒有事要做就是「查看」 */
  function rowAction(db, ev) {
    const s = D.summary(db, ev),
      a = D.attendanceStatus(db, ev);
    if (ev.EventStatus === 'Draft') return ['編輯草稿', 'settings'];
    if (ev.EventStatus === 'Cancelled') return ['查看', '', true];
    if (s.pendingLeave && !['Ended'].includes(D.eventStatus(db, ev))) return ['審核請假 ' + s.pendingLeave, 'leave'];
    if (a === 'TodayTodo') return ['登記出勤', 'attendance'];
    if (a === 'Overdue') return ['補登出勤', 'attendance'];
    if (D.invitable(db, ev)) return ['邀請候補', 'waitlist'];
    return ['查看', '', true];
  }
  function QuotaCell({
    db,
    ev
  }) {
    const s = D.summary(db, ev),
      st = D.eventStatus(db, ev);
    if (st === 'Draft') return /*#__PURE__*/React.createElement("span", {
      className: "soft"
    }, "名額 ", s.capacity);
    const sub = ['正取 ' + s.registered + '／' + s.capacity, s.held && '邀請中 ' + s.held, s.waiting && '候補 ' + s.waiting].filter(Boolean).join('　');
    if (st === 'Ended' || st === 'Cancelled') return /*#__PURE__*/React.createElement("span", {
      className: "soft"
    }, sub);
    return /*#__PURE__*/React.createElement("div", {
      className: "nowrap"
    }, /*#__PURE__*/React.createElement("div", {
      className: s.vacancy ? 'short' : 'strong'
    }, s.vacancy ? '還缺 ' + s.vacancy + ' 人' : '額滿'), /*#__PURE__*/React.createElement("div", {
      className: "cell-sub"
    }, sub));
  }
  function Calendar({
    db,
    events,
    month
  }) {
    const first = D.parse(month + '-01'),
      start = D.addDays(month + '-01', -first.getDay());
    const last = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    const cells = Math.ceil((first.getDay() + last) / 7) * 7;
    const byDay = {};
    events.forEach(e => {
      (byDay[D.eventDate(e)] = byDay[D.eventDate(e)] || []).push(e);
    });
    return /*#__PURE__*/React.createElement("div", {
      className: "cal"
    }, /*#__PURE__*/React.createElement("div", {
      className: "cal-grid"
    }, '日一二三四五六'.split('').map(w => /*#__PURE__*/React.createElement("div", {
      className: "cal-week",
      key: w
    }, w)), Array.from({
      length: cells
    }, (_, i) => {
      const date = D.addDays(start, i),
        out = D.monthOf(date) !== month;
      return /*#__PURE__*/React.createElement("div", {
        key: date,
        className: 'cal-day' + (out ? ' out' : '') + (date === D.TODAY ? ' today' : '')
      }, /*#__PURE__*/React.createElement("span", {
        className: "cal-date"
      }, Number(date.slice(8))), (byDay[date] || []).map(ev => {
        const s = D.summary(db, ev),
          st = D.eventStatus(db, ev),
          p = D.project(ev.ProjectId);
        const right = st === 'Open' || st === 'Closed' ? s.vacancy ? /*#__PURE__*/React.createElement("span", {
          className: "short"
        }, "缺 ", s.vacancy) : '額滿' : U.STATUS.event[st][0];
        return /*#__PURE__*/React.createElement("a", {
          key: ev.EventId,
          className: 'cal-event' + (st === 'Cancelled' ? ' off' : ''),
          href: detailUrl(ev.EventId),
          "aria-label": [D.shortDate(date), ev.EventName, p.ProjectName, U.STATUS.event[st][0]].join(' ')
        }, /*#__PURE__*/React.createElement("span", {
          className: "cal-event-name"
        }, /*#__PURE__*/React.createElement("i", {
          className: "swatch",
          style: {
            '--c': p.TagColor
          }
        }), /*#__PURE__*/React.createElement("span", null, ev.EventName)), /*#__PURE__*/React.createElement("span", {
          className: "cal-event-sub"
        }, /*#__PURE__*/React.createElement("span", null, ev.ServiceStartTime.slice(11)), /*#__PURE__*/React.createElement("span", null, right)));
      }));
    })));
  }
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
    const [f, setF] = useState(BLANK);
    const [view, setView] = useState('list');
    const [calMonth, setCalMonth] = useState(D.monthOf(D.TODAY));
    const [create, setCreate] = useState(null); // null 沒開；{} 新增；{source} 複製
    const [cancel, setCancel] = useState(null);
    const patch = p => setF(Object.assign({}, f, p));
    const months = useMemo(() => Array.from(new Set(db.Events.map(e => D.monthOf(D.eventDate(e))))).sort(), [db]);
    const matched = db.Events.filter(e => (!f.project || e.ProjectId === f.project) && (!f.status || D.eventStatus(db, e) === f.status) && (!f.q.trim() || (e.EventName + e.Location).includes(f.q.trim()))).sort((a, b) => a.ServiceStartTime < b.ServiceStartTime ? -1 : 1);
    const rows = matched.filter(e => f.month === UPCOMING ? D.eventDate(e) >= D.TODAY : !f.month || D.monthOf(D.eventDate(e)) === f.month);
    const changeView = v => {
      if (v === 'calendar') setCalMonth(/^\d/.test(f.month) ? f.month : D.monthOf(D.TODAY));
      setView(v);
    };
    const stepMonth = n => {
      const d = D.parse(calMonth + '-01');
      d.setMonth(d.getMonth() + n);
      setCalMonth(D.monthOf(D.fmtDate(d)));
    };
    function moreItems(ev) {
      const s = D.summary(db, ev),
        st = D.eventStatus(db, ev);
      const items = [];
      if (['Open', 'Full', 'Closed', 'Today'].includes(st)) items.push({
        key: 'edit',
        label: '修改設定',
        onClick: () => {
          location.href = detailUrl(ev.EventId, 'settings');
        }
      });
      items.push({
        key: 'copy',
        label: '複製活動',
        onClick: () => setCreate({
          source: ev
        })
      });
      if (['Open', 'Full', 'Closed', 'Today'].includes(st)) items.push({
        key: 'cancel',
        label: '取消活動',
        danger: true,
        onClick: () => setCancel(ev)
      });
      if (st === 'Draft' && !s.people) items.push({
        key: 'delete',
        label: '刪除草稿',
        danger: true,
        onClick: () => modal.confirm({
          title: '刪除 ' + D.shortDate(ev.ServiceStartTime) + ' ' + ev.EventName + ' 的草稿',
          content: '還沒有人報名。刪除後不能復原。',
          icon: null,
          okText: '刪除草稿',
          okButtonProps: {
            danger: true
          },
          onOk: () => {
            run('deleteEvent', ev.EventId);
            message.success('已刪除草稿');
          }
        })
      });
      return items;
    }
    const columns = [{
      title: '日期時間',
      width: 144,
      render: (_, ev) => /*#__PURE__*/React.createElement(WhenCell, {
        ev: ev
      })
    }, {
      title: '活動',
      render: (_, ev) => /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("a", {
        className: "cell-main",
        href: detailUrl(ev.EventId)
      }, ev.EventName), /*#__PURE__*/React.createElement("div", {
        className: "cell-sub"
      }, ev.Location))
    }, {
      title: '專案',
      width: 152,
      render: (_, ev) => /*#__PURE__*/React.createElement(ProjectTag, {
        id: ev.ProjectId
      })
    }, {
      title: '狀態',
      width: 96,
      render: (_, ev) => /*#__PURE__*/React.createElement(StatusTag, {
        type: "event",
        value: D.eventStatus(db, ev)
      })
    }, {
      title: '名額',
      width: 176,
      render: (_, ev) => /*#__PURE__*/React.createElement(QuotaCell, {
        db: db,
        ev: ev
      })
    }, {
      title: '操作',
      width: 192,
      align: 'right',
      render: (_, ev) => {
        const [label, tab, quiet] = rowAction(db, ev);
        return /*#__PURE__*/React.createElement("div", {
          className: "row-actions"
        }, /*#__PURE__*/React.createElement(Button, {
          type: quiet ? 'text' : 'default',
          href: detailUrl(ev.EventId, tab)
        }, label), /*#__PURE__*/React.createElement(MoreMenu, {
          items: moreItems(ev)
        }));
      }
    }];
    const reset = name => {
      setDb(D.scenario(name));
      setF(BLANK);
    };
    const none = db.Events.length === 0;
    const statusOptions = [{
      value: '',
      label: '全部狀態'
    }].concat(Object.keys(U.STATUS.event).map(k => ({
      value: k,
      label: U.STATUS.event[k][0]
    })));
    const monthOptions = [{
      value: UPCOMING,
      label: '今天以後'
    }, {
      value: '',
      label: '全部月份'
    }].concat(months.map(m => ({
      value: m,
      label: D.monthLabel(m)
    })));
    return /*#__PURE__*/React.createElement(U.Shell, {
      active: "events",
      crumb: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", null, "活動"), /*#__PURE__*/React.createElement("span", null, "／"), /*#__PURE__*/React.createElement("span", {
        "aria-current": "page"
      }, "活動列表"))
    }, /*#__PURE__*/React.createElement("div", {
      className: "page-title"
    }, /*#__PURE__*/React.createElement("h1", null, "活動列表"), /*#__PURE__*/React.createElement("div", {
      className: "page-actions"
    }, !none && /*#__PURE__*/React.createElement(Button, {
      type: "primary",
      onClick: () => setCreate({})
    }, "新增活動"))), /*#__PURE__*/React.createElement("section", {
      className: "card"
    }, none ? /*#__PURE__*/React.createElement("div", {
      className: "empty"
    }, /*#__PURE__*/React.createElement("p", null, "還沒有活動"), /*#__PURE__*/React.createElement(Button, {
      type: "primary",
      onClick: () => setCreate({})
    }, "新增活動")) : /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
      className: "filters"
    }, /*#__PURE__*/React.createElement("div", {
      className: "filters-left"
    }, view === 'list' ? /*#__PURE__*/React.createElement(FilterSelect, {
      label: "月份",
      value: f.month,
      onChange: month => patch({
        month
      }),
      options: monthOptions
    }) : /*#__PURE__*/React.createElement("div", {
      className: "cal-pager"
    }, /*#__PURE__*/React.createElement(Button, {
      onClick: () => stepMonth(-1),
      "aria-label": "上個月"
    }, "‹"), /*#__PURE__*/React.createElement("strong", null, D.monthLabel(calMonth)), /*#__PURE__*/React.createElement(Button, {
      onClick: () => stepMonth(1),
      "aria-label": "下個月"
    }, "›")), /*#__PURE__*/React.createElement(FilterSelect, {
      label: "專案",
      value: f.project,
      onChange: project => patch({
        project
      }),
      options: U.projectOptions,
      width: 144
    }), /*#__PURE__*/React.createElement(FilterSelect, {
      label: "狀態",
      value: f.status,
      onChange: status => patch({
        status
      }),
      options: statusOptions,
      width: 112
    }), /*#__PURE__*/React.createElement(Input, {
      "aria-label": "搜尋活動",
      placeholder: "活動名稱或地點",
      value: f.q,
      onChange: e => patch({
        q: e.target.value
      }),
      allowClear: true,
      style: {
        width: 176
      }
    })), /*#__PURE__*/React.createElement(Segmented, {
      value: view,
      onChange: changeView,
      options: [{
        value: 'list',
        label: '列表'
      }, {
        value: 'calendar',
        label: '月曆'
      }]
    })), view === 'calendar' ? /*#__PURE__*/React.createElement(Calendar, {
      db: db,
      events: matched,
      month: calMonth
    }) : rows.length === 0 ? /*#__PURE__*/React.createElement(EmptyState, {
      text: "沒有符合條件的活動",
      action: "清除篩選",
      onAction: () => setF(db.Events.some(e => D.eventDate(e) >= D.TODAY) ? BLANK : Object.assign({}, BLANK, {
        month: ''
      }))
    }) : /*#__PURE__*/React.createElement(Table, {
      rowKey: "EventId",
      columns: columns,
      dataSource: rows,
      tableLayout: "fixed",
      pagination: {
        pageSize: 20,
        hideOnSinglePage: true,
        showSizeChanger: false
      }
    }))), /*#__PURE__*/React.createElement(U.CreateModal, {
      open: !!create,
      source: create && create.source,
      onClose: () => setCreate(null),
      onOk: v => {
        location.href = detailUrl(run('saveEvent', v), 'settings');
      }
    }), /*#__PURE__*/React.createElement(U.CancelModal, {
      db: db,
      ev: cancel,
      onClose: () => setCancel(null),
      onOk: (reason, notify) => {
        run('cancelEvent', cancel.EventId, reason, notify);
        setCancel(null);
        message.success('已取消活動' + (notify ? '，並發送通知' : ''));
      }
    }), /*#__PURE__*/React.createElement(U.DevPanel, null, /*#__PURE__*/React.createElement(U.DevButtons, {
      items: [['有資料', () => {
        reset('normal');
        setView('list');
      }, !none && view === 'list'], ['空白', () => reset('empty'), none], ['月曆檢視', () => {
        if (none) reset('normal');
        changeView('calendar');
      }, !none && view === 'calendar', true]]
    })));
  }
  U.mount(Page);
})();