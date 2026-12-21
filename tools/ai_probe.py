# 用《狗狗圖鑑》測 Gemini 兩階段辨識：把某隻狗的參考照左右翻轉、裁切後當「新照片」，看 AI 能不能認出來
import json, base64, io, urllib.request, sys, re, time
from PIL import Image, ImageOps
KEY=re.search(r'AIza[A-Za-z0-9_-]+',open('firebase-config.js').read()).group(0)
dogs=[d for d in json.load(open('dogs/seed.json'))['dogs'] if d['active']]
b64=lambda u:u.split(',')[1]
def call(model,parts):
    for k in range(4):
        req=urllib.request.Request(f"https://firebasevertexai.googleapis.com/v1beta/projects/stray-radar-ce63e/models/{model}:generateContent",
            data=json.dumps({"contents":[{"role":"user","parts":parts}]}).encode(),
            headers={"x-goog-api-key":KEY,"Referer":"https://stray-radar.github.io/trail/","Content-Type":"application/json"})
        try:
            r=json.load(urllib.request.urlopen(req,timeout=200));t=r['candidates'][0]['content']['parts'][-1]['text']
            return json.JSONDecoder().raw_decode(t[t.index('{'):])[0]
        except urllib.error.HTTPError as e:
            if e.code in (429,503): time.sleep(20*(k+1)); continue
            raise
    raise RuntimeError('Gemini 一直忙碌')
def probe(target, model):
    d=next(x for x in dogs if x['id']==target)
    im=Image.open(io.BytesIO(base64.b64decode(b64(d['refs'][0])))).convert('RGB')
    w,h=im.size; im=ImageOps.mirror(im.crop((int(w*.08),int(h*.08),int(w*.92),int(h*.92))))
    b=io.BytesIO(); im.save(b,'JPEG',quality=85); photo={"inlineData":{"mimeType":"image/jpeg","data":base64.b64encode(b.getvalue()).decode()}}
    lst="\n".join(f"【{x['id']}】{x['name']}：{x['looks']}" for x in dogs)
    v1=call(model,[{"text":"判斷照片中是否有狗，25 字內描述外觀，並從《狗狗圖鑑》文字中挑出外觀可能相符的候選最多 6 隻（最像的排前面，毛色明顯不同的不要選）。\n《狗狗圖鑑》\n"+lst+"\n只回覆 JSON：{\"isDog\":true,\"features\":\"外觀\",\"candidates\":[\"id\"]}"},photo])
    cand=[x for c in v1.get('candidates',[]) for x in dogs if x['id']==c][:6]
    parts=[{"text":f"第一張是新照片，狗的外觀：{v1.get('features','')}。之後是候選狗的文字與參考照。判斷最可能是哪一隻，給 0 到 1 信心。只回覆 JSON：{{\"top\":[{{\"id\":\"候選id\",\"conf\":0.9}}],\"reason\":\"一句話\"}}"},photo]
    for x in cand: parts+= [{"text":f"【{x['id']}】{x['name']} 外觀：{x['looks']}"},{"inlineData":{"mimeType":"image/jpeg","data":b64(x['refs'][0])}}]
    v2=call(model,parts) if cand else {}
    name=lambda i:next((y['name'] for y in dogs if y['id']==i),i)
    top=[(name(z.get('id')),z.get('conf')) for z in v2.get('top',[])]
    ok='✅' if top and name(v2['top'][0]['id'])==d['name'] else '❌'
    print(f"{ok} {model} | 正確：{d['name']} | 候選：{[x['name'] for x in cand]} | 結果：{top} | {v2.get('reason','')}")
for model in sys.argv[1:] or ['gemini-3.5-flash','gemini-3-flash-preview']:
    for t in ['diandian','hadi','jiaohei','xiaobai','baozi','zhizhi','naicha']:
        try: probe(t,model)
        except Exception as e: print('⚠️',model,t,repr(e)[:150])
