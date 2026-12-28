/* 由 _src/attendance.jsx 產生，請改那一份再執行 node _src/build.js */
/* 出勤場次列表 */
(function () {
  const D = window.H4bData,
    U = window.H4bUI;
  const {
    useState,
    useMemo
  } = React;
  const {
    Table,
    Button
  } = antd;
  const {
    StatusTag,
    ProjectTag,
    FilterSelect,
    EmptyState,
    WhenCell,
    detailUrl
  } = U;
  const BLANK = {
    state: 'todo',
    month: '',
    project: ''
  };
  function Progress({
    db,
    ev
  }) {
    const s = D.summary(db, ev);
    return /*#__PURE__*/React.createElement("div", {
      className: "nowrap"
    }, /*#__PURE__*/React.createElement("div", {
      className: s.attendTodo ? 'short' : 'strong'
    }, s.attendTodo ? '還有 ' + s.attendTodo + ' 人' : '全部登記'), /*#__PURE__*/React.createElement("div", {
      className: "cell-sub"
    }, "已登記 ", s.attendDone, "／", s.attendTotal));
  }
  function Page() {
    const {
      db,
      setDb
    } = U.useStore();
    const [f, setF] = useState(BLANK);
    const patch = p => setF(Object.assign({}, f, p));
    const all = useMemo(() => db.Events.filter(e => D.attendanceStatus(db, e)).sort((a, b) => a.ServiceStartTime < b.ServiceStartTime ? 1 : -1), [db]);
    const today = all.filter(e => D.eventDate(e) === D.TODAY).reverse();
    const past = all.filter(e => D.eventDate(e) !== D.TODAY);
    const months = Array.from(new Set(past.map(e => D.monthOf(D.eventDate(e)))));
    const match = past.filter(e => (!f.project || e.ProjectId === f.project) && (!f.month || D.monthOf(D.eventDate(e)) === f.month));
    const rows = match.filter(e => !f.state || f.state === 'todo' === (D.attendanceStatus(db, e) === 'Overdue'));
    const backlog = past.filter(e => D.attendanceStatus(db, e) === 'Overdue').length;

    /* 依月份分組：每個月前面插一列小標 */
    const grouped = [];
    months.forEach(m => {
      const list = rows.filter(e => D.monthOf(D.eventDate(e)) === m);
      if (list.length) grouped.push({
        EventId: 'g' + m,
        group: D.monthLabel(m),
        count: list.length
      }, ...list);
    });
    const cell = first => r => r.group ? {
      colSpan: first ? 6 : 0
    } : {};
    const columns = [{
      title: '日期時間',
      width: 144,
      onCell: cell(true),
      render: (_, r) => r.group ? /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("span", {
        className: "strong"
      }, r.group), /*#__PURE__*/React.createElement("span", {
        className: "soft",
        style: {
          marginLeft: 8
        }
      }, r.count, " 場")) : /*#__PURE__*/React.createElement(WhenCell, {
        ev: r
      })
    }, {
      title: '活動',
      onCell: cell(),
      render: (_, r) => r.group ? null : /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("a", {
        className: "cell-main",
        href: detailUrl(r.EventId, 'attendance', 'attendance')
      }, r.EventName), /*#__PURE__*/React.createElement("div", {
        className: "cell-sub"
      }, r.Location))
    }, {
      title: '專案',
      width: 152,
      onCell: cell(),
      render: (_, r) => r.group ? null : /*#__PURE__*/React.createElement(ProjectTag, {
        id: r.ProjectId
      })
    }, {
      title: '狀態',
      width: 104,
      onCell: cell(),
      render: (_, r) => r.group ? null : /*#__PURE__*/React.createElement(StatusTag, {
        type: "attendance",
        value: D.attendanceStatus(db, r)
      })
    }, {
      title: '登記進度',
      width: 144,
      onCell: cell(),
      render: (_, r) => r.group ? null : /*#__PURE__*/React.createElement(Progress, {
        db: db,
        ev: r
      })
    }, {
      title: '操作',
      width: 120,
      align: 'right',
      onCell: cell(),
      render: (_, r) => {
        if (r.group) return null;
        const todo = D.attendanceStatus(db, r) === 'Overdue';
        return /*#__PURE__*/React.createElement(Button, {
          type: todo ? 'default' : 'text',
          href: detailUrl(r.EventId, 'attendance', 'attendance')
        }, todo ? '補登出勤' : '查看');
      }
    }];
    const next = db.Events.filter(e => e.EventStatus === 'Published' && D.eventDate(e) > D.TODAY).sort((a, b) => a.ServiceStartTime < b.ServiceStartTime ? -1 : 1)[0];
    const filtered = f.month || f.project;
    const empty = all.length === 0 ? /*#__PURE__*/React.createElement(EmptyState, {
      text: "還沒有可以登記的場次"
    }) : f.state === 'todo' && !backlog ? /*#__PURE__*/React.createElement(EmptyState, {
      text: "所有場次都登記完了",
      action: "看全部場次",
      onAction: () => setF(Object.assign({}, BLANK, {
        state: ''
      }))
    }) : f.state === 'todo' && filtered && match.length ? /*#__PURE__*/React.createElement(EmptyState, {
      text: "符合條件的場次都登記完了",
      action: "看這些場次",
      onAction: () => patch({
        state: ''
      })
    }) : /*#__PURE__*/React.createElement(EmptyState, {
      text: "沒有符合條件的場次",
      action: "清除篩選",
      onAction: () => setF(BLANK)
    });
    const go = name => {
      setDb(D.scenario(name));
      setF(BLANK);
    };
    return /*#__PURE__*/React.createElement(U.Shell, {
      active: "attendance",
      crumb: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", null, "活動"), /*#__PURE__*/React.createElement("span", null, "／"), /*#__PURE__*/React.createElement("span", {
        "aria-current": "page"
      }, "出勤場次"))
    }, /*#__PURE__*/React.createElement("div", {
      className: "page-title"
    }, /*#__PURE__*/React.createElement("h1", null, "出勤場次")), /*#__PURE__*/React.createElement("section", {
      className: "card"
    }, /*#__PURE__*/React.createElement("div", {
      className: "card-head"
    }, /*#__PURE__*/React.createElement("h2", null, "今天")), /*#__PURE__*/React.createElement("div", {
      className: "today-list"
    }, today.map(ev => {
      const st = D.attendanceStatus(db, ev);
      return /*#__PURE__*/React.createElement("div", {
        className: "today-row",
        key: ev.EventId
      }, /*#__PURE__*/React.createElement("div", {
        className: "strong num"
      }, D.timeRange(ev)), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("a", {
        className: "cell-main",
        href: detailUrl(ev.EventId, 'attendance', 'attendance')
      }, ev.EventName), /*#__PURE__*/React.createElement("div", {
        className: "cell-sub"
      }, ev.Location)), /*#__PURE__*/React.createElement(ProjectTag, {
        id: ev.ProjectId
      }), /*#__PURE__*/React.createElement("div", {
        style: {
          display: 'flex',
          alignItems: 'center',
          gap: 16
        }
      }, /*#__PURE__*/React.createElement(StatusTag, {
        type: "attendance",
        value: st
      }), /*#__PURE__*/React.createElement(Progress, {
        db: db,
        ev: ev
      })), /*#__PURE__*/React.createElement("div", {
        className: "row-actions"
      }, /*#__PURE__*/React.createElement(Button, {
        type: st === 'Done' ? 'text' : 'default',
        href: detailUrl(ev.EventId, 'attendance', 'attendance')
      }, st === 'Done' ? '查看' : '登記出勤')));
    }), !today.length && /*#__PURE__*/React.createElement("div", {
      className: "empty",
      style: {
        padding: 24
      }
    }, /*#__PURE__*/React.createElement("p", null, "今天沒有場次", next && '，下一場是 ' + D.shortDate(next.ServiceStartTime) + ' ' + next.EventName)))), /*#__PURE__*/React.createElement("section", {
      className: "card"
    }, /*#__PURE__*/React.createElement("div", {
      className: "card-head"
    }, /*#__PURE__*/React.createElement("h2", null, "過去場次")), past.length > 0 && /*#__PURE__*/React.createElement("div", {
      className: "filters"
    }, /*#__PURE__*/React.createElement("div", {
      className: "filters-left"
    }, /*#__PURE__*/React.createElement(FilterSelect, {
      label: "登記狀態",
      value: f.state,
      onChange: state => patch({
        state
      }),
      options: [{
        value: '',
        label: '全部狀態'
      }, {
        value: 'todo',
        label: '待補登'
      }, {
        value: 'done',
        label: '登記完成'
      }],
      width: 112
    }), /*#__PURE__*/React.createElement(FilterSelect, {
      label: "月份",
      value: f.month,
      onChange: month => patch({
        month
      }),
      options: [{
        value: '',
        label: '全部月份'
      }].concat(months.map(m => ({
        value: m,
        label: D.monthLabel(m)
      })))
    }), /*#__PURE__*/React.createElement(FilterSelect, {
      label: "專案",
      value: f.project,
      onChange: project => patch({
        project
      }),
      options: U.projectOptions,
      width: 144
    }))), grouped.length ? /*#__PURE__*/React.createElement(Table, {
      rowKey: "EventId",
      columns: columns,
      dataSource: grouped,
      tableLayout: "fixed",
      pagination: false,
      rowClassName: r => r.group ? 'group-row' : ''
    }) : empty), /*#__PURE__*/React.createElement(U.DevPanel, null, /*#__PURE__*/React.createElement(U.DevButtons, {
      items: [['今天有場次', () => go('normal'), today.length > 0, true], ['有待補登', () => go('backlog'), !today.length && backlog > 0], ['全部完成', () => go('allDone'), !today.length && !backlog && past.length > 0]]
    })));
  }
  U.mount(Page);
})();