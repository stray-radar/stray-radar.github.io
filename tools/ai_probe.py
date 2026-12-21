# 用《狗狗圖鑑》測 Gemini 辨識：把某隻狗的參考照左右翻轉、裁切後當「新照片」，看 AI 能不能認出來
import json, base64, io, urllib.request, sys, re, os
from PIL import Image, ImageOps
KEY=re.search(r'AIza[A-Za-z0-9_-]+',open('firebase-config.js').read()).group(0)
dogs=[d for d in json.load(open('dogs/seed.json'))['dogs'] if d['active']]
def b64img(u): return u.split(',')[1]
def probe(target, model):
    d=next(x for x in dogs if x['id']==target)
    im=Image.open(io.BytesIO(base64.b64decode(b64img(d['refs'][0])))).convert('RGB')
    w,h=im.size; im=ImageOps.mirror(im.crop((int(w*.08),int(h*.08),int(w*.92),int(h*.92))))
    b=io.BytesIO(); im.save(b,'JPEG',quality=85)
    parts=[{"text":"你是中正大學校園流浪狗的辨識助手。第一張照片是剛回報的「新照片」。之後是《狗狗圖鑑》，每隻狗先有一行文字【id】名字與特徵，接著是牠的參考照片。比對圖鑑，選出最像的前三名並給 0 到 1 信心分數。只回覆 JSON：{\"isDog\":true,\"features\":\"外觀\",\"top\":[{\"id\":\"圖鑑id\",\"conf\":0.9}],\"reason\":\"一句話\"}"},
           {"inlineData":{"mimeType":"image/jpeg","data":base64.b64encode(b.getvalue()).decode()}}]
    for x in dogs:
        parts.append({"text":f"【{x['id']}】{x['name']}（{x['sex']}）外觀：{x['looks']}"})
        parts.append({"inlineData":{"mimeType":"image/jpeg","data":b64img(x['refs'][0])}})
    req=urllib.request.Request(f"https://firebasevertexai.googleapis.com/v1beta/projects/stray-radar-ce63e/models/{model}:generateContent",
        data=json.dumps({"contents":[{"role":"user","parts":parts}]}).encode(),
        headers={"x-goog-api-key":KEY,"Referer":"https://stray-radar.github.io/trail/","Content-Type":"application/json"})
    try:
        r=json.load(urllib.request.urlopen(req,timeout=280))
        t=r['candidates'][0]['content']['parts'][-1]['text']
        v=json.JSONDecoder().raw_decode(t[t.index('{'):])[0]
        top=[(next((y['name'] for y in dogs if y['id']==z.get('id')),z.get('id')),z.get('conf')) for z in v.get('top',[])]
        print(f"{model} | 正確答案：{d['name']} | AI 前三名：{top} | {v.get('reason','')}")
    except urllib.error.HTTPError as e:
        if e.code in (429,503): raise
        print(model,'錯誤',e.code,e.read()[:200].decode('utf8','ignore').replace(chr(10),' '))
    except Exception as e:
        print(model,'錯誤',repr(e)[:200])
for model in sys.argv[1:] or ['gemini-3.5-flash','gemini-3-flash-preview']:
    for t in ['diandian','hadi','jiaohei','xiaobai','baozi','zhizhi','naicha']:
        for k in range(3):
            try:
                probe(t,model);break
            except Exception as e:
                print('忙碌，等 30 秒重試',getattr(e,'code',e));import time;time.sleep(30)
