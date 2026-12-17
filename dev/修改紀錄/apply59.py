from PIL import Image,ImageDraw
import os,io,base64,re,json
base=os.path.expanduser("~/workspace/goals/three-person-final-project/files/art-direction-v59/v59-sheets/")
out=os.path.expanduser("~/workspace/goals/three-person-final-project/files/art-direction-v59/v59-assets/")
os.makedirs(out,exist_ok=True)
def cells(fn,cols,rows):
 im=Image.open(base+fn).convert('RGB'); w,h=im.size
 return [im.crop((c*w//cols,r*h//rows,(c+1)*w//cols,(r+1)*h//rows)) for r in range(rows) for c in range(cols)]
A=cells("v59-A1-portraits.webp",3,2)+cells("v59-A2-portraits.webp",3,2)
B=cells("v59-sheet-B-npc-guardians.webp",3,3)
C1=cells("v59-C1-regions.webp",3,2); C2=cells("v59-C2-events.webp",3,2); C3=cells("v59-C3-events.webp",3,2)
cover=Image.open(base+"v59-cover.webp").convert('RGB')
desk=Image.open(base+"v59-desk.webp").convert('RGB')
end=Image.open(base+"v59-endLost.webp").convert('RGB')
# crop excessive top fog
end=end.crop((0,int(end.height*0.28),end.width,end.height))
items=[]
regions=["forest","ruins","market","lake","mountain","city"]
items+=[("bg-"+k,v,520) for k,v in zip(regions,C1)]
items+=[("guardian-"+k,v,440) for k,v in zip(regions,B[3:9])]
chars=["student","knight","mage","merchant","swordswoman","apothecary","bard","rogue","priestess","smith","hunter","masked"]
items+=[("char-"+k,v,440) for k,v in zip(chars,A)]
items+=[("npc-"+k,v,440) for k,v in zip(["nova","rim","kain"],B[0:3])]
evs=["monster","stall","trap","campfire","rift","altar","door","disaster","crossroad","lostpack","runes","traveler"]
items+=[("ev-"+k,v,440) for k,v in zip(evs,C2+C3)]
items+=[("cover",cover,1280),("desk",desk,1280),("endLost",end,640)]
assert len(items)==42, len(items)
uris=[]; total=0
for name,im,width in items:
 if im.width>width: im=im.resize((width,int(im.height*width/im.width)),Image.LANCZOS)
 im.save(out+name+".webp",quality=74,method=6)
 buf=io.BytesIO(); im.save(buf,"WEBP",quality=74,method=6)
 total+=len(buf.getvalue()); uris.append("data:image/webp;base64,"+base64.b64encode(buf.getvalue()).decode())
 print(name,im.size,len(buf.getvalue())//1024)
print("total KB",total//1024)
json.dump(uris,open("/tmp/uris59.json","w"))
# contact sheet labeled
cols=7; cw,ch=260,290; rows=(len(items)+cols-1)//cols
sheet=Image.new('RGB',(cols*cw,rows*ch),'white'); d=ImageDraw.Draw(sheet)
for i,(name,im,_) in enumerate(items):
 thumb=Image.open(out+name+".webp"); thumb.thumbnail((cw-8,ch-28))
 x,y=(i%cols)*cw,(i//cols)*ch; sheet.paste(thumb,(x+4,y+22)); d.text((x+6,y+5),name,fill='black')
sheet.save(os.path.expanduser("~/workspace/goals/three-person-final-project/files/art-direction-v59/v59-聯絡表.jpg"),quality=85)
print("contact",sheet.size)
