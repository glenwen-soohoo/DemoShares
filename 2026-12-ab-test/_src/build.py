# -*- coding: utf-8 -*-
"""把三頁 content 片段包進 GoX 後台殼（antd 內嵌，可離線開），輸出到上一層 demo/。"""
import os
import sys

SHELL = r'D:\Obsidian\AILibrary\線上研發部\Skills\套後台樣式-GoX\程式碼與樣式'
sys.path.insert(0, SHELL)
from build_prototype import build_prototype  # noqa: E402

SRC = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(SRC)

# 正式站左側選單：「網頁管理」是單一一項，A/B 實驗從網頁管理頁的連結進去
MENU = [
    {'label': '帳號管理', 'disabled': True},
    {'label': '會員管理', 'disabled': True},
    {'label': '待辦事項', 'disabled': True},
    {'label': '產品管理', 'disabled': True},
    {'label': '訂單管理', 'disabled': True},
    {'label': '網頁管理', 'href': 'ab-experiment-list(new).html', 'active': True},
    {'label': '留言管理', 'disabled': True},
    {'label': '售後服務', 'disabled': True},
]
LIST = 'ab-experiment-list(new).html'
PAGES = [
    ('list.html', LIST, 'A/B 實驗 — 後台 demo', [('網頁管理', None), ('A/B 實驗', None)]),
    ('edit.html', 'ab-experiment-edit(new).html', 'A/B 實驗設定 — 後台 demo',
     [('網頁管理', None), ('A/B 實驗', LIST), ('實驗設定', None)]),
    ('lookup.html', 'ab-member-lookup(new).html', 'A/B 會員查詢 — 後台 demo',
     [('網頁管理', None), ('A/B 實驗', LIST), ('會員查詢', None)]),
]

with open(os.path.join(SRC, 'data.js'), encoding='utf-8') as f:
    DATA = '<script>\n' + f.read() + '\n</script>\n'

for src_name, out_name, title, crumb in PAGES:
    with open(os.path.join(SRC, src_name), encoding='utf-8') as f:
        content = f.read()
    head_comment = content.split('-->')[0] + '-->'
    body = content[len(head_comment):]
    html = build_prototype(
        title=title,
        breadcrumb=crumb,
        menu=MENU,
        content_html=DATA + body,
        user_name='Glen Wen',
        antd='vendored',
    )
    # 套殼會把 content 包進模板，檔頭註解要放回 <head> 最上方
    html = html.replace('<head>', '<head>\n' + head_comment, 1)
    out_path = os.path.join(OUT, out_name)
    with open(out_path, 'w', encoding='utf-8') as f:
        f.write(html)
    print('OK', out_name, os.path.getsize(out_path), 'bytes')
