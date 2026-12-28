/* 由 _src/ui.jsx 產生，請改那一份再執行 node _src/build.js */
/* 三頁共用的外框與元件：主題、狀態標籤、專案標籤、選單、篩選、空白畫面、活動表單 */
(function () {
  const D = window.H4bData;
  const {
    useState,
    useEffect,
    useMemo,
    useCallback
  } = React;
  const {
    ConfigProvider,
    App,
    Button,
    Dropdown,
    Select,
    Modal,
    Form,
    Input,
    InputNumber,
    DatePicker,
    TimePicker,
    Checkbox
  } = antd;
  const PAGES = {
    events: 'volunteer-events(new).html',
    detail: 'volunteer-event-detail(new).html',
    attendance: 'volunteer-attendance(new).html'
  };
  /* from=attendance：從出勤場次進來的，路徑列與選單要指回出勤場次 */
  const detailUrl = (id, tab, from) => PAGES.detail + '?id=' + id + (tab ? '&tab=' + tab : '') + (from ? '&from=' + from : '');

  /* ---------- 主題：顏色只在這裡與 h4b-admin.css 出現 ---------- */
  const theme = {
    token: {
      colorBgMask: 'rgba(64, 51, 46, 0.4)',
      colorPrimary: '#E25B72',
      colorLink: '#40332E',
      colorInfo: '#E25B72',
      colorSuccess: '#265D35',
      colorWarning: '#6A4801',
      colorError: '#B01E2E',
      colorText: '#40332E',
      colorTextSecondary: '#77675E',
      colorTextTertiary: '#77675E',
      colorTextDescription: '#77675E',
      colorTextPlaceholder: '#85756B',
      colorTextDisabled: '#85756B',
      colorBorder: '#D9CBB8',
      colorBorderSecondary: '#EDE4D6',
      colorSplit: '#EDE4D6',
      controlItemBgHover: '#FCEFE3',
      controlItemBgActive: '#FCEFE3',
      controlItemBgActiveHover: '#FCEFE3',
      borderRadius: 4,
      borderRadiusXS: 4,
      borderRadiusSM: 4,
      borderRadiusLG: 8,
      borderRadiusOuter: 4,
      fontFamily: "'Noto Sans TC', 'Microsoft JhengHei', sans-serif",
      fontSize: 14,
      fontSizeSM: 12,
      fontSizeLG: 16,
      fontSizeXL: 20,
      fontSizeHeading1: 24,
      fontSizeHeading2: 24,
      fontSizeHeading3: 20,
      fontSizeHeading4: 20,
      fontSizeHeading5: 16
    },
    components: {
      Table: {
        headerBg: '#FFFFFF',
        headerColor: '#77675E',
        rowHoverBg: '#FFFAF1',
        cellPaddingBlock: 12,
        cellPaddingInline: 12,
        borderColor: '#EDE4D6',
        headerBorderRadius: 0
      },
      Tabs: {
        inkBarColor: '#F96F85',
        titleFontSize: 14,
        itemSelectedColor: '#40332E',
        itemHoverColor: '#40332E',
        itemColor: '#77675E'
      },
      Button: {
        primaryShadow: 'none',
        defaultShadow: 'none',
        dangerShadow: 'none',
        contentFontSizeLG: 14
      },
      Segmented: {
        trackBg: '#F3EDE4',
        itemColor: '#77675E',
        itemSelectedColor: '#40332E'
      },
      Select: {
        optionSelectedBg: '#FCEFE3'
      },
      Form: {
        itemMarginBottom: 28,
        verticalLabelPadding: '0 0 4px'
      }
    }
  };

  /* antd 單檔版沒有附中文語系，這裡補用到的部分 */
  dayjs.locale({
    name: 'zh-tw',
    weekdays: '星期日_星期一_星期二_星期三_星期四_星期五_星期六'.split('_'),
    weekdaysShort: '週日_週一_週二_週三_週四_週五_週六'.split('_'),
    weekdaysMin: '日_一_二_三_四_五_六'.split('_'),
    months: '1月_2月_3月_4月_5月_6月_7月_8月_9月_10月_11月_12月'.split('_'),
    monthsShort: '1月_2月_3月_4月_5月_6月_7月_8月_9月_10月_11月_12月'.split('_'),
    formats: {},
    relativeTime: {},
    ordinal: n => n
  });
  const pickerLang = {
    locale: 'zh_TW',
    yearFormat: 'YYYY年',
    monthFormat: 'M月',
    cellMeridiemFormat: 'A',
    monthBeforeYear: false,
    today: '今天',
    now: '現在',
    ok: '確定',
    month: '月',
    year: '年',
    shortWeekDays: '日_一_二_三_四_五_六'.split('_'),
    shortMonths: '1月_2月_3月_4月_5月_6月_7月_8月_9月_10月_11月_12月'.split('_')
  };
  const zhTW = {
    locale: 'zh-tw',
    Modal: {
      okText: '確定',
      cancelText: '返回',
      justOkText: '知道了'
    },
    Table: {
      emptyText: '沒有資料'
    },
    Empty: {
      description: '沒有資料'
    },
    Select: {
      notFoundContent: '沒有資料'
    },
    Pagination: {
      items_per_page: '筆／頁',
      page: '頁',
      prev_page: '上一頁',
      next_page: '下一頁'
    },
    DatePicker: {
      lang: pickerLang,
      timePickerLocale: {
        placeholder: '選擇時間'
      }
    },
    TimePicker: {
      placeholder: '選擇時間'
    },
    Form: {
      defaultValidateMessages: {
        required: '請填寫${label}'
      }
    }
  };

  /* ---------- 狀態標籤：全系統唯一的對照表 ---------- */
  const STATUS = {
    event: {
      Draft: ['草稿', 'idle'],
      Open: ['報名中', 'ok'],
      Full: ['額滿', 'full'],
      Closed: ['報名截止', 'idle'],
      Today: ['今天', 'warn'],
      Ended: ['已結束', 'idle'],
      Cancelled: ['已取消', 'error']
    },
    registration: {
      Registered: ['正取', 'ok'],
      Invited: ['邀請中', 'full'],
      Waitlisted: ['候補', 'idle'],
      Interested: ['意願', 'idle'],
      OnLeave: ['已請假', 'idle'],
      Declined: ['已婉拒', 'idle'],
      Expired: ['已逾時', 'idle']
    },
    leave: {
      Pending: ['待審核', 'warn'],
      Approved: ['已核准', 'ok'],
      Rejected: ['已退回', 'error'],
      SameDay: ['當天請假', 'error']
    },
    checkin: {
      None: ['未登記', 'warn'],
      CheckedIn: ['已簽到', 'ok'],
      CheckedOut: ['已簽退', 'idle'],
      Absent: ['缺席', 'error']
    },
    attendance: {
      TodayTodo: ['待登記', 'warn'],
      Overdue: ['待補登', 'warn'],
      Done: ['登記完成', 'ok']
    },
    notification: {
      Sent: ['已發送', 'ok'],
      Failed: ['有人沒收到', 'error']
    }
  };
  function StatusTag({
    type,
    value
  }) {
    const [text, tone] = STATUS[type][value];
    return /*#__PURE__*/React.createElement("span", {
      className: 'tag tag-' + tone
    }, text);
  }
  function ProjectTag({
    id
  }) {
    const p = D.project(id);
    return /*#__PURE__*/React.createElement("span", {
      className: "tag tag-project"
    }, /*#__PURE__*/React.createElement("i", {
      className: "swatch",
      style: {
        '--c': p.TagColor
      }
    }), p.ProjectName);
  }

  /* ---------- 共用狀態：資料放 sessionStorage，三頁讀寫同一份 ---------- */
  function useStore() {
    const [db, setDb] = useState(D.load);
    useEffect(() => {
      D.save(db);
    }, [db]);
    /* 從別頁按「上一頁」回來時，瀏覽器可能直接還原舊畫面，要重讀一次 */
    useEffect(() => {
      const onShow = e => {
        if (e.persisted) setDb(D.load());
      };
      window.addEventListener('pageshow', onShow);
      return () => window.removeEventListener('pageshow', onShow);
    }, []);
    const run = useCallback((name, ...args) => {
      const out = D.actions[name](db, ...args);
      D.save(out.db);
      setDb(out.db);
      return out.result;
    }, [db]);
    return {
      db,
      setDb,
      run
    };
  }

  /* ---------- 外框 ---------- */
  const MENU = [['', [['待辦首頁']]], ['活動', [['活動列表', 'events'], ['出勤場次', 'attendance']]], ['志工', [['志工名單'], ['入團審核'], ['年度審核']]], ['系統', [['通知紀錄'], ['專案設定'], ['管理權限']]]];
  function Shell({
    active,
    crumb,
    children
  }) {
    return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("nav", {
      className: "side",
      "aria-label": "主選單"
    }, /*#__PURE__*/React.createElement("div", {
      className: "side-brand"
    }, /*#__PURE__*/React.createElement("img", {
      src: "https://greenboxcdn.azureedge.net/pagematerials/baby/layout/baby-logo.png",
      alt: "等家寶寶"
    })), MENU.map(([group, items]) => /*#__PURE__*/React.createElement("div", {
      className: "side-group",
      key: group || 'home'
    }, group && /*#__PURE__*/React.createElement("h2", null, group), items.map(([label, key]) => key ? /*#__PURE__*/React.createElement("a", {
      key: label,
      className: "side-item",
      href: PAGES[key],
      "aria-current": active === key ? 'page' : undefined
    }, label) : /*#__PURE__*/React.createElement("span", {
      key: label,
      className: "side-item"
    }, label))))), /*#__PURE__*/React.createElement("header", {
      className: "head"
    }, /*#__PURE__*/React.createElement("div", {
      className: "crumb"
    }, crumb), /*#__PURE__*/React.createElement("div", {
      className: "head-right"
    }, /*#__PURE__*/React.createElement("span", {
      className: "num"
    }, D.longDate(D.TODAY)), /*#__PURE__*/React.createElement("span", null, "承辦 林示範"))), /*#__PURE__*/React.createElement("main", {
      className: "main"
    }, children));
  }
  function DevPanel({
    children
  }) {
    const [open, setOpen] = useState(true);
    return /*#__PURE__*/React.createElement("div", {
      className: "dev"
    }, /*#__PURE__*/React.createElement("button", {
      className: "dev-toggle",
      onClick: () => setOpen(!open),
      "aria-expanded": open
    }, /*#__PURE__*/React.createElement("span", null, "切換狀態"), /*#__PURE__*/React.createElement("span", null, open ? '收合' : '展開')), open && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("p", null, "此面板僅供預覽，正式頁不會有"), children));
  }
  function DevButtons({
    items
  }) {
    return /*#__PURE__*/React.createElement("div", {
      className: "dev-btns"
    }, items.map(([label, onClick, on, full]) => /*#__PURE__*/React.createElement("button", {
      key: label,
      className: full ? 'full' : '',
      "aria-pressed": on === undefined ? undefined : !!on,
      onClick: onClick
    }, label)));
  }

  /* ---------- 小元件 ---------- */
  function MoreMenu({
    items,
    label = '更多',
    type = 'text'
  }) {
    return /*#__PURE__*/React.createElement(Dropdown, {
      trigger: ['click'],
      placement: "bottomRight",
      menu: {
        items: items.map(({
          onClick,
          ...rest
        }) => rest),
        onClick: e => {
          e.domEvent.stopPropagation();
          items.find(i => i.key === e.key).onClick();
        }
      }
    }, /*#__PURE__*/React.createElement(Button, {
      type: type
    }, label));
  }
  function EmptyState({
    text,
    action,
    onAction
  }) {
    return /*#__PURE__*/React.createElement("div", {
      className: "empty"
    }, /*#__PURE__*/React.createElement("p", null, text), action && /*#__PURE__*/React.createElement(Button, {
      onClick: onAction
    }, action));
  }
  function FilterSelect({
    label,
    value,
    onChange,
    options,
    width = 136
  }) {
    return /*#__PURE__*/React.createElement(Select, {
      "aria-label": label,
      value: value,
      onChange: onChange,
      options: options,
      style: {
        width
      },
      popupMatchSelectWidth: false,
      listHeight: 320
    });
  }
  const projectOptions = [{
    value: '',
    label: '全部專案'
  }].concat(D.PROJECTS.map(p => ({
    value: p.ProjectId,
    label: /*#__PURE__*/React.createElement("span", {
      style: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: 8
      }
    }, /*#__PURE__*/React.createElement("i", {
      className: "swatch",
      style: {
        '--c': p.TagColor
      }
    }), p.ProjectName)
  })));

  /* 日期時間欄：三頁同一個樣子 */
  function WhenCell({
    ev
  }) {
    const date = D.eventDate(ev),
      rel = D.relativeDay(date);
    return /*#__PURE__*/React.createElement("div", {
      className: "nowrap"
    }, /*#__PURE__*/React.createElement("div", {
      className: "strong"
    }, D.shortDate(date), rel && /*#__PURE__*/React.createElement("span", {
      className: "small soft",
      style: {
        marginLeft: 8,
        fontWeight: 400
      }
    }, rel)), /*#__PURE__*/React.createElement("div", {
      className: "cell-sub"
    }, D.timeRange(ev)));
  }

  /* 原因必填的確認視窗：退回請假、取消活動共用 */
  function ReasonModal({
    open,
    title,
    okText,
    label,
    danger,
    children,
    onOk,
    onCancel
  }) {
    const [reason, setReason] = useState(''),
      [error, setError] = useState(false);
    useEffect(() => {
      if (open) {
        setReason('');
        setError(false);
      }
    }, [open]);
    return /*#__PURE__*/React.createElement(Modal, {
      open: open,
      title: title,
      okText: okText,
      okButtonProps: {
        danger
      },
      onCancel: onCancel,
      width: 480,
      destroyOnClose: true,
      onOk: () => reason.trim() ? onOk(reason.trim()) : setError(true)
    }, children, /*#__PURE__*/React.createElement("label", {
      className: "field-label",
      htmlFor: "reason"
    }, /*#__PURE__*/React.createElement("b", null, "* "), label), /*#__PURE__*/React.createElement(Input.TextArea, {
      id: "reason",
      rows: 3,
      value: reason,
      status: error ? 'error' : '',
      onChange: e => {
        setReason(e.target.value);
        setError(false);
      }
    }), error && /*#__PURE__*/React.createElement("div", {
      style: {
        color: 'var(--h4b-error)',
        marginTop: 4
      }
    }, "請填寫", label));
  }

  /* 取消活動：列表與單場活動共用 */
  function CancelModal({
    db,
    ev,
    onOk,
    onClose
  }) {
    const [notify, setNotify] = useState(true);
    const s = ev && D.summary(db, ev);
    const count = s ? s.registered + s.held + s.waiting : 0;
    useEffect(() => {
      setNotify(true);
    }, [ev && ev.EventId]);
    return /*#__PURE__*/React.createElement(ReasonModal, {
      open: !!ev,
      title: ev ? '取消 ' + D.shortDate(ev.ServiceStartTime) + ' ' + ev.EventName : '',
      okText: "取消活動",
      label: "取消原因",
      danger: true,
      onCancel: onClose,
      onOk: reason => onOk(reason, notify && count > 0)
    }, /*#__PURE__*/React.createElement("p", null, "活動不能再報名，報名紀錄會保留。取消後不能恢復。"), count > 0 && /*#__PURE__*/React.createElement(Checkbox, {
      style: {
        marginTop: 12
      },
      checked: notify,
      onChange: e => setNotify(e.target.checked)
    }, "用 LINE 通知正取與候補共 ", count, " 位"));
  }

  /* ---------- 活動表單：新增、複製、修改共用 ---------- */
  function toForm(ev) {
    if (!ev) return {
      TargetLevels: D.LEVELS.slice(),
      Capacity: 12,
      WaitlistCapacity: 5
    };
    return {
      EventName: ev.EventName,
      ProjectId: ev.ProjectId,
      Location: ev.Location,
      Capacity: ev.Capacity,
      WaitlistCapacity: ev.WaitlistCapacity,
      TargetLevels: ev.TargetLevels,
      RegistrationNotice: ev.RegistrationNotice,
      Date: dayjs(D.eventDate(ev)),
      Start: dayjs(ev.ServiceStartTime.replace(' ', 'T')),
      End: dayjs(ev.ServiceEndTime.replace(' ', 'T')),
      RegistrationDeadline: dayjs(ev.RegistrationDeadline)
    };
  }
  function fromForm(v) {
    const date = v.Date.format('YYYY-MM-DD');
    return {
      EventName: v.EventName.trim(),
      ProjectId: v.ProjectId,
      Location: v.Location.trim(),
      Capacity: v.Capacity,
      WaitlistCapacity: v.WaitlistCapacity,
      TargetLevels: D.LEVELS.filter(l => v.TargetLevels.includes(l)),
      RegistrationNotice: (v.RegistrationNotice || '').trim(),
      ServiceStartTime: date + ' ' + v.Start.format('HH:mm'),
      ServiceEndTime: date + ' ' + v.End.format('HH:mm'),
      RegistrationDeadline: v.RegistrationDeadline.format('YYYY-MM-DD')
    };
  }
  function EventFields({
    taken = 0,
    waiting = 0,
    lockPast = true
  }) {
    const past = d => lockPast && d && d.isBefore(dayjs(D.TODAY), 'day');
    return /*#__PURE__*/React.createElement("div", {
      className: "form-grid"
    }, /*#__PURE__*/React.createElement(Form.Item, {
      name: "EventName",
      label: "活動名稱",
      rules: [{
        required: true,
        whitespace: true,
        message: '請填寫活動名稱'
      }]
    }, /*#__PURE__*/React.createElement(Input, {
      maxLength: 30
    })), /*#__PURE__*/React.createElement(Form.Item, {
      name: "ProjectId",
      label: "專案",
      rules: [{
        required: true,
        message: '請選擇專案'
      }]
    }, /*#__PURE__*/React.createElement(Select, {
      placeholder: "選擇專案",
      options: projectOptions.slice(1),
      listHeight: 320
    })), /*#__PURE__*/React.createElement(Form.Item, {
      name: "Date",
      label: "服務日期",
      rules: [{
        required: true,
        message: '請選擇服務日期'
      }]
    }, /*#__PURE__*/React.createElement(DatePicker, {
      style: {
        width: '100%'
      },
      format: "YYYY/MM/DD",
      placeholder: "選擇日期",
      allowClear: false,
      disabledDate: past,
      showNow: false
    })), /*#__PURE__*/React.createElement(Form.Item, {
      label: "服務時間",
      required: true,
      style: {
        marginBottom: 0
      }
    }, /*#__PURE__*/React.createElement("div", {
      className: "form-grid",
      style: {
        gap: '0 8px'
      }
    }, /*#__PURE__*/React.createElement(Form.Item, {
      name: "Start",
      rules: [{
        required: true,
        message: '請選擇開始時間'
      }]
    }, /*#__PURE__*/React.createElement(TimePicker, {
      "aria-label": "開始時間",
      style: {
        width: '100%'
      },
      format: "HH:mm",
      minuteStep: 30,
      placeholder: "開始",
      allowClear: false,
      showNow: false,
      needConfirm: false
    })), /*#__PURE__*/React.createElement(Form.Item, {
      name: "End",
      dependencies: ['Start'],
      rules: [{
        required: true,
        message: '請選擇結束時間'
      }, ({
        getFieldValue
      }) => ({
        validator: (_, v) => !v || !getFieldValue('Start') || v.format('HH:mm') > getFieldValue('Start').format('HH:mm') ? Promise.resolve() : Promise.reject(new Error('要晚於開始時間'))
      })]
    }, /*#__PURE__*/React.createElement(TimePicker, {
      "aria-label": "結束時間",
      style: {
        width: '100%'
      },
      format: "HH:mm",
      minuteStep: 30,
      placeholder: "結束",
      allowClear: false,
      showNow: false,
      needConfirm: false
    })))), /*#__PURE__*/React.createElement(Form.Item, {
      name: "Location",
      label: "地點",
      rules: [{
        required: true,
        whitespace: true,
        message: '請填寫地點'
      }]
    }, /*#__PURE__*/React.createElement(Input, {
      maxLength: 40
    })), /*#__PURE__*/React.createElement(Form.Item, {
      name: "RegistrationDeadline",
      label: "報名期限",
      dependencies: ['Date'],
      rules: [{
        required: true,
        message: '請選擇報名期限'
      }, ({
        getFieldValue
      }) => ({
        validator: (_, v) => !v || !getFieldValue('Date') || !v.isAfter(getFieldValue('Date'), 'day') ? Promise.resolve() : Promise.reject(new Error('不能晚於服務日期'))
      })]
    }, /*#__PURE__*/React.createElement(DatePicker, {
      style: {
        width: '100%'
      },
      format: "YYYY/MM/DD",
      placeholder: "選擇日期",
      allowClear: false,
      disabledDate: past,
      showNow: false
    })), /*#__PURE__*/React.createElement(Form.Item, {
      name: "Capacity",
      label: "名額",
      rules: [{
        required: true,
        message: '請填寫名額'
      }, {
        validator: (_, v) => v == null || v >= taken ? Promise.resolve() : Promise.reject(new Error('已經有 ' + taken + ' 個名額被占用，不能少於這個數字'))
      }]
    }, /*#__PURE__*/React.createElement(InputNumber, {
      min: 1,
      max: 200,
      precision: 0,
      style: {
        width: '100%'
      },
      addonAfter: "人"
    })), /*#__PURE__*/React.createElement(Form.Item, {
      name: "WaitlistCapacity",
      label: "候補上限",
      rules: [{
        required: true,
        message: '請填寫候補上限，不開放候補填 0'
      }, {
        validator: (_, v) => v == null || v >= waiting ? Promise.resolve() : Promise.reject(new Error('已經有 ' + waiting + ' 位候補，不能少於這個數字'))
      }]
    }, /*#__PURE__*/React.createElement(InputNumber, {
      min: 0,
      max: 50,
      precision: 0,
      style: {
        width: '100%'
      },
      addonAfter: "人"
    })), /*#__PURE__*/React.createElement(Form.Item, {
      className: "wide",
      name: "TargetLevels",
      label: "開放給哪些志工級別",
      rules: [{
        required: true,
        message: '至少選一個級別'
      }]
    }, /*#__PURE__*/React.createElement(Checkbox.Group, {
      options: D.LEVELS
    })), /*#__PURE__*/React.createElement(Form.Item, {
      className: "wide",
      name: "RegistrationNotice",
      label: "注意事項"
    }, /*#__PURE__*/React.createElement(Input.TextArea, {
      rows: 3,
      maxLength: 300
    })));
  }
  /* source 有給就是複製，日期往後一週 */
  function CreateModal({
    open,
    source,
    onOk,
    onClose
  }) {
    const [form] = Form.useForm();
    const initial = useMemo(() => {
      if (!source) return toForm();
      let shift = 7;
      while (D.addDays(D.eventDate(source), shift) <= D.TODAY) shift += 7;
      const move = s => D.addDays(s.slice(0, 10), shift) + s.slice(10);
      const deadline = move(source.RegistrationDeadline);
      return toForm(Object.assign({}, source, {
        ServiceStartTime: move(source.ServiceStartTime),
        ServiceEndTime: move(source.ServiceEndTime),
        RegistrationDeadline: deadline < D.TODAY ? D.TODAY : deadline
      }));
    }, [open, source]);
    return /*#__PURE__*/React.createElement(Modal, {
      open: open,
      title: source ? '複製活動：' + source.EventName : '新增活動',
      okText: "存成草稿",
      width: 720,
      destroyOnClose: true,
      onCancel: onClose,
      onOk: () => form.submit()
    }, /*#__PURE__*/React.createElement(Form, {
      form: form,
      layout: "vertical",
      preserve: false,
      initialValues: initial,
      onFinish: v => onOk(fromForm(v)),
      style: {
        marginTop: 16
      }
    }, /*#__PURE__*/React.createElement(EventFields, null)));
  }
  function mount(Page) {
    ReactDOM.createRoot(document.getElementById('app')).render(/*#__PURE__*/React.createElement(ConfigProvider, {
      theme: theme,
      locale: zhTW,
      button: {
        autoInsertSpace: false
      },
      wave: {
        disabled: true
      }
    }, /*#__PURE__*/React.createElement(App, {
      message: {
        maxCount: 2,
        duration: 4
      }
    }, /*#__PURE__*/React.createElement(Page, null))));
  }
  window.H4bUI = {
    PAGES,
    detailUrl,
    STATUS,
    StatusTag,
    ProjectTag,
    useStore,
    Shell,
    DevPanel,
    DevButtons,
    MoreMenu,
    EmptyState,
    FilterSelect,
    projectOptions,
    WhenCell,
    ReasonModal,
    CancelModal,
    EventFields,
    CreateModal,
    toForm,
    fromForm,
    mount
  };
})();