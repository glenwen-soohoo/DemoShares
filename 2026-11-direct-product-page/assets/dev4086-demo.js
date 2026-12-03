(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const scenario = $('#kpScenario').value;
  const sheet = $('#mobile-buy-sheet');
  const launch = $('#mobile-buy-btn');
  const submit = $('.mbs-submit');
  const checkout = $('#mobile-checkout-btn');
  const qtyText = $('.mbs-qty-num');
  const minus = $('.mbs-qty-minus');
  const plus = $('.mbs-qty-plus');
  const specs = $$('.mbs-spec');
  const desktopSpecs = $$('.spec-btn');
  const dialog = $('#kpDialog');
  const title = $('#kpDialogTitle');
  const body = $('#kpDialogBody');
  const cart = new Map();
  const blocked = ['soldout', 'not-started'].includes(scenario);
  const fast = ['fast', 'cross-year', 'year-round', 'hidden', 'empty'].includes(scenario);
  let current;
  let quantity = 1;
  let toastTimer;

  function openDialog(heading, content) {
    title.textContent = heading;
    body.replaceChildren(content);
    if (!dialog.open) dialog.showModal();
  }

  function paragraph(text) {
    const node = document.createElement('p');
    node.textContent = text;
    return node;
  }

  function setSheet(open) {
    sheet.classList.toggle('is-open', open);
    document.body.classList.toggle('mbs-open', open);
    sheet.setAttribute('aria-hidden', String(!open));
    sheet.inert = !open;
    if (open) $('.mbs-close').focus();
    else launch.focus();
  }

  function quantityLimit() {
    return current ? Number(current.dataset.max) : 0;
  }

  function paintQuantity() {
    qtyText.textContent = quantity;
    minus.disabled = quantity <= 1;
    plus.disabled = quantity >= quantityLimit();
    submit.disabled = !current || quantity > quantityLimit();
    const select = current && $('#amount_74987_' + current.dataset.pdid);
    if (select) select.value = quantity;
  }

  function choose(spec) {
    if (!spec || spec.disabled) return;
    current = spec;
    quantity = 1;
    const data = spec.dataset;
    specs.forEach(item => item.classList.toggle('is-active', item === spec));
    desktopSpecs.forEach(item => item.classList.toggle('active', item.id === 'spec-pd-' + data.pdid));
    $$('.pd-frame').forEach(frame => {
      if (/\bshow-\d+\b/.test(frame.className)) frame.classList.toggle('hide', !frame.classList.contains('show-' + data.pdid));
    });
    $('.mbs-stock-num').textContent = data.stock;
    $('.mbs-stock-unit').textContent = data.unit;
    $('.mbs-price').textContent = '$' + data.price;
    $('.mbs-price-origin').textContent = data.hasDiscount === '1' ? '$' + data.origin : '';
    $('.mbs-ship-text').textContent = data.ship;
    const deadline = $('#kpPaymentDeadline');
    deadline.hidden = !data.deadline;
    deadline.textContent = data.deadline ? '最後付款期限 ' + data.deadline : '';
    paintQuantity();
  }

  function paintCart() {
    const total = Array.from(cart.values()).reduce((sum, item) => sum + item.count, 0);
    const badge = $('.mbb-count', checkout);
    badge.textContent = total;
    badge.style.display = total ? '' : 'none';
    checkout.classList.toggle('is-empty', !total);
    checkout.setAttribute('aria-disabled', String(!total));
  }

  function add() {
    if (!current) return;
    const data = current.dataset;
    const count = (cart.get(data.pdid)?.count || 0) + quantity;
    const notice = $('#addCartSuccess');
    clearTimeout(toastTimer);
    if (count > quantityLimit()) {
      openDialog('數量超過庫存', paragraph('此規格目前最多可加入 ' + quantityLimit() + ' ' + data.unit + '。'));
      return;
    }
    const label = current.firstChild.textContent.trim();
    cart.set(data.pdid, { label, count, unit: data.unit });
    paintCart();
    if (sheet.classList.contains('is-open')) setSheet(false);
    $('#alert_text').textContent = '已加入購物車：' + label + ' × ' + quantity;
    notice.classList.add('kp-cart-notice');
    notice.style.opacity = '1';
    notice.setAttribute('role', 'status');
    toastTimer = setTimeout(() => { notice.style.opacity = '0'; }, 2400);
  }

  specs.forEach((spec, index) => {
    const id = spec.dataset.pdid;
    const soldout = blocked || (scenario === 'preorder' && index === 4);
    if (soldout) {
      spec.disabled = desktopSpecs[index].disabled = true;
      spec.classList.add('is-soldout');
      desktopSpecs[index].append(scenario === 'not-started' ? '・產季未到' : '・售完');
      spec.append('・售完');
    }
    const fastSpec = fast || (scenario === 'mixed' && index % 2 === 0);
    if (!fastSpec) {
      spec.dataset.ship = scenario === 'preorder' ? '12/18–12/22 依規格批次出貨' : '付款後 4 個工作天內出貨';
      spec.dataset.deadline = scenario === 'preorder' ? '12/' + (14 + index) + ' 23:59' : '';
      $$('.fast-ship-btn-tag', spec).concat($$('.fast-ship-btn-tag', desktopSpecs[index])).forEach(tag => { tag.hidden = true; });
      const shipping = $('.kp-ship .show-' + id);
      if (shipping) {
        shipping.replaceChildren(paragraph('出貨日期'), paragraph(spec.dataset.ship));
      }
    }
    spec.addEventListener('click', () => choose(spec));
    desktopSpecs[index].addEventListener('click', () => choose(spec));
    const select = $('#amount_74987_' + id);
    select?.addEventListener('change', () => {
      quantity = Number(select.value);
      paintQuantity();
    });
  });
  choose(specs.find(spec => !spec.disabled));
  if (blocked) {
    $$('.pd-frame').filter(el => !el.closest('.kp-ship')).forEach(el => { el.hidden = true; });
    const reminder = document.createElement('button');
    reminder.type = 'button';
    reminder.className = 'btn btn-default kp-status-action';
    reminder.textContent = scenario === 'not-started' ? '開賣通知' : '到貨通知';
    $('.spec-frame').after(reminder);
    reminder.addEventListener('click', showRestock);
  }
  launch.textContent = blocked ? (scenario === 'not-started' ? '開賣通知' : '到貨通知') : '加入購物車';
  submit.textContent = '加入購物車';
  sheet.inert = true;
  paintCart();

  function showRestock() {
    const heading = scenario === 'not-started' ? '開賣通知' : '到貨通知';
    const content = document.createElement('div');
    const confirm = document.createElement('button');
    confirm.type = 'button';
    confirm.className = 'btn btn-default';
    confirm.textContent = '登記通知';
    confirm.addEventListener('click', () => {
      launch.textContent = '已登記';
      $$('.kp-status-action').forEach(button => { button.textContent = '已登記'; button.disabled = true; });
      launch.disabled = true;
      openDialog(heading, paragraph('已登記此商品通知'));
    });
    content.append(paragraph('登記此商品的' + heading + '。'), confirm);
    openDialog(heading, content);
  }

  launch.addEventListener('click', () => blocked ? showRestock() : setSheet(true));
  $('.mbs-close').addEventListener('click', () => setSheet(false));
  $('.mbs-backdrop').addEventListener('click', () => setSheet(false));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && sheet.classList.contains('is-open')) setSheet(false);
  });
  minus.addEventListener('click', () => { if (quantity > 1) quantity -= 1; paintQuantity(); });
  plus.addEventListener('click', () => { if (quantity < quantityLimit()) quantity += 1; paintQuantity(); });
  submit.addEventListener('click', add);
  $$('.buybutton[data-firstbuy]').forEach(button => button.addEventListener('click', event => {
    event.preventDefault();
    add();
  }));
  function showCart(event) {
    event.preventDefault();
    if (!cart.size) {
      openDialog('購物車', paragraph('購物車目前沒有商品。'));
      return;
    }
    const list = document.createElement('ul');
    cart.forEach(item => { const li = document.createElement('li'); li.textContent = item.label + ' × ' + item.count + ' ' + item.unit; list.append(li); });
    openDialog('購物車', list);
  }
  [checkout, ...$$('#cartbtn, #web-cart-btn, #groupCartBtn')].forEach(link => link.addEventListener('click', showCart));
  $$('.phonebuttonWeb[href^="javascript"]').forEach(link => {
    link.href = 'tel:0227712900';
    link.setAttribute('aria-label', '電話訂購 02-27712900');
  });
  function connectLink(selector, heading, content) {
    $$(selector).forEach(link => {
      link.href = '#kpDialog';
      link.addEventListener('click', event => { event.preventDefault(); openDialog(heading, paragraph(content)); });
    });
  }
  connectLink('a[href*="show_reports()"]', '檢驗報告', '此商品示例未附檢驗報告檔案。');
  connectLink('a[href*="callFeedbackModal"]', '商品評價', '商品評價 4.87 / 5，共 52 則。');
  connectLink('a[href="javascript:login()"]', '會員登入／註冊', '登入後可查看會員專屬服務。');
  $('#kpDialogClose').addEventListener('click', () => dialog.close());

  const gallery = $('.img-slick');
  if (gallery && !gallery.classList.contains('slick-initialized')) {
    const images = $$('.fruit_item', gallery);
    const thumbs = $$('.img-nav-slick .fruit_item');
    if (images.length) {
      let index = 0;
      function show(next) {
        index = (next + images.length) % images.length;
        images.forEach((image, n) => { image.hidden = n !== index; });
        thumbs.forEach((thumb, n) => thumb.classList.toggle('slick-current', n === index));
      }
      thumbs.forEach((thumb, n) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.setAttribute('aria-label', '查看第 ' + (n + 1) + ' 張商品圖');
        button.append(thumb.firstElementChild);
        thumb.append(button);
        button.addEventListener('click', () => show(n));
      });
      [[-1, '上一張', '‹'], [1, '下一張', '›']].forEach(([step, label, icon]) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'kp-gallery-arrow' + (step === 1 ? ' kp-gallery-next' : '');
        button.setAttribute('aria-label', label);
        button.textContent = icon;
        button.addEventListener('click', () => show(index + step));
        gallery.append(button);
      });
      gallery.classList.add('kp-gallery');
      show(0);
    }
  }
})();