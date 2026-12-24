import glob,os,json
from PIL import Image,ImageOps
from concurrent.futures import ProcessPoolExecutor
def f(p):
    i=ImageOps.exif_transpose(Image.open(p)).convert('RGB');s=i.size;i.thumbnail((1280,1280),Image.LANCZOS);n=os.path.basename(p)[:4]
    open(f'/tmp/hf/raw/{n}_{i.width}x{i.height}.rgba','wb').write(i.convert('RGBA').tobytes());j=i.copy();j.thumbnail((190,190));j.save(f'/tmp/hf/th/{n}.jpg');return n,s,Image.open(p).getexif().get(306)
if __name__=='__main__':
    os.makedirs('/tmp/hf/raw',exist_ok=True);os.makedirs('/tmp/hf/th',exist_ok=True)
    with ProcessPoolExecutor(4) as e:r=list(e.map(f,sorted(glob.glob('/tmp/hf/x/data/images/*.jpg'))))
    import collections;print(collections.Counter(x[1] for x in r));print([x[2] for x in r][:5])
    S=Image.new('RGB',(14*140,11*140))
    from PIL import ImageDraw
    for k,x in enumerate(r):
        i=Image.open(f'/tmp/hf/th/{x[0]}.jpg');i.thumbnail((140,140));ImageDraw.Draw(i).text((2,2),x[0],fill=(255,255,0));S.paste(i,(k%14*140,k//14*140))
    S.save('/tmp/hf/sheet.jpg')
