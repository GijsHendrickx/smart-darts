import sys,glob,os
from PIL import Image,ImageOps
os.makedirs('/tmp/w/raw',exist_ok=True)
K='/home/user/konstantin-gn/darts_score_detection/images/';V='/home/user/v1perzerofy/steeldart-detection/'
for f in glob.glob(K+'multi_cam/*.jpg')+glob.glob(K+'*.jpg')+glob.glob(V+'OpenCV/input/*.jpeg')+glob.glob(V+'deepLearning/dataset/*/images/*-[0-9].jpg'):
    i=ImageOps.exif_transpose(Image.open(f)).convert('RGB');i.thumbnail((1280,1280),Image.LANCZOS)
    n=os.path.basename(f).rsplit('.',1)[0];open(f'/tmp/w/raw/{n}_{i.width}x{i.height}.rgba','wb').write(i.convert('RGBA').tobytes())
