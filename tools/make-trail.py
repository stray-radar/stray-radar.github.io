# 由根目錄 index.html 產生足跡版 trail/index.html（每次改 index.html 後執行）
import os,re
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
h=open(os.path.join(root,'index.html'),encoding='utf-8').read()
def rep(a,b):
    global h
    assert a in h,a; h=h.replace(a,b)
rep('<title>浪浪雷達</title>','<title>浪浪雷達 足跡版</title>')
rep('href="manifest.webmanifest"','href="manifest.webmanifest"')
h=re.sub(r'href="icons/','href="../icons/',h)
h=re.sub(r'src="(app\.js|firebase-config\.js)\?v=(\d+)"',r'src="../\1?v=\2"',h)
rep('<script src="../firebase-config.js','<script>window.APP_MODE="trail"</script>\n<script src="../firebase-config.js')
# 名冊改成「最近出沒」、拿掉登記狗狗
rep('<div class="row"><h2>狗狗名冊</h2><button class="btn sm ghost" data-act="toggleAdd">＋ 登記狗狗</button></div>','<div class="row" id="trailListHd" hidden><h2>我的回報</h2></div>')
h=re.sub(r'<div class="legend">.*?</div>','<div class="legend"><span><i class="dot" style="background:#ff5a36"></i>24 小時內</span><span><i class="dot" style="background:#ff9f43"></i>7 天內</span><span><i class="dot" style="background:#8a9099"></i>更早</span></div></div>',h,count=1,flags=re.S)
rep('<h2>浪浪雷達地圖</h2>','<div class="mapcard"><div class="mchd"><div><div class="kick">LIVE MAP / 中正校園・周邊</div><h2>浪浪出沒地圖</h2></div><div class="seg" role="tablist"><button data-tview="map" class="on">地圖</button><button data-tview="list">我的回報</button></div></div><div class="mzone"><i></i>中正校園與周邊 · 民雄鄉</div>')
os.makedirs(os.path.join(root,'trail'),exist_ok=True)
open(os.path.join(root,'trail','index.html'),'w',encoding='utf-8').write(h)
m='''{
  "name": "浪浪雷達 足跡版",
  "short_name": "浪浪足跡",
  "lang": "zh-Hant",
  "start_url": "./",
  "scope": "./",
  "display": "standalone",
  "background_color": "#ffffff",
  "theme_color": "#ff5a36",
  "icons": [
    { "src": "../icons/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any maskable" },
    { "src": "../icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any maskable" }
  ]
}
'''
open(os.path.join(root,'trail','manifest.webmanifest'),'w',encoding='utf-8').write(m)
print('trail/index.html updated')
